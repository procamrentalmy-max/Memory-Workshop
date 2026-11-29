"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dpiQuality, photoPlacement } from "@/lib/printing";
import { BG_PX, STRIP_MM, backgroundSrc } from "@/lib/strips";
import type { StripBackground } from "@/lib/backgrounds";

type Crop = { zoom: number; x: number; y: number };
type Current = { file: File; url: string; img: HTMLImageElement; label: string; crop: Crop };
const THUMB = { w: 120, h: Math.round((120 * STRIP_MM.h) / STRIP_MM.w) };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const labelFrom = (name: string) => name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 60);
const fill = (img: HTMLImageElement, c: Crop) => ({ file: "", w: img.naturalWidth, h: img.naturalHeight, ...c });

/** Zoom at which the picture prints at 300 dpi (its "actual size" for printables), or 1 if it's too small for that. */
function actualSizeZoom(img: HTMLImageElement) {
  const r = img.naturalWidth / img.naturalHeight;
  const cover = Math.max(STRIP_MM.w, STRIP_MM.h * r);
  return clamp((img.naturalWidth * 25.4) / 300 / cover, 1, 8);
}
const dpiOf = (img: HTMLImageElement, c: Crop) => Math.round((img.naturalWidth * 25.4) / photoPlacement(fill(img, c), STRIP_MM.w, STRIP_MM.h).width);

function loadPicture(file: File): Promise<{ url: string; img: HTMLImageElement }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ url, img });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} isn't a picture this browser can open.`)); };
    img.src = url;
  });
}

const toJpeg = (canvas: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture."))), "image/jpeg", q));

/** Cuts the picture to the strip at exactly 400 dpi, makes a small preview, and uploads both. */
async function uploadCropped(img: HTMLImageElement, crop: Crop, label: string) {
  const out = document.createElement("canvas");
  out.width = BG_PX.w;
  out.height = BG_PX.h;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  const s = BG_PX.w / STRIP_MM.w; // px per mm
  const pl = photoPlacement(fill(img, crop), STRIP_MM.w, STRIP_MM.h);
  ctx.drawImage(img, pl.left * s, pl.top * s, pl.width * s, pl.height * s);
  const small = document.createElement("canvas");
  small.width = THUMB.w;
  small.height = THUMB.h;
  const sctx = small.getContext("2d")!;
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(out, 0, 0, THUMB.w, THUMB.h);
  let picture = await toJpeg(out, 0.92);
  if (picture.size > 3.5 * 1024 * 1024) picture = await toJpeg(out, 0.82); // very detailed pictures: keep under the upload limit
  const data = new FormData();
  data.set("file", picture, "background.jpg");
  data.set("thumb", await toJpeg(small, 0.85), "thumb.jpg");
  data.set("label", label);
  const res = await fetch("/api/admin/backgrounds", { method: "POST", body: data });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Upload failed.");
}

/** Admin: add background pictures for the photo strip designer (cut to size here), and show, hide or delete them. */
export function BackgroundManager({ backgrounds }: { backgrounds: StripBackground[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [current, setCurrent] = useState<Current | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function open(next: File[]) {
    setQueue(next.slice(1));
    if (!next.length) { setCurrent(null); router.refresh(); return; }
    try {
      const { url, img } = await loadPicture(next[0]);
      setCurrent({ file: next[0], url, img, label: labelFrom(next[0].name), crop: { zoom: actualSizeZoom(img), x: 50, y: 50 } });
    } catch (e) {
      setError((e as Error).message);
      open(next.slice(1));
    }
  }
  const closeCurrent = () => { if (current) URL.revokeObjectURL(current.url); };

  async function save() {
    if (!current) return;
    setBusy("Uploading…");
    setError("");
    try {
      await uploadCropped(current.img, current.crop, current.label);
      closeCurrent();
      await open(queue);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  function skip() { closeCurrent(); open(queue); }

  /** The rest of the chosen files: centred, at actual size where they're big enough. */
  async function addRest() {
    if (!current) return;
    const files = [current.file, ...queue];
    closeCurrent();
    setCurrent(null);
    setQueue([]);
    setError("");
    for (const [i, f] of files.entries()) {
      setBusy(`Adding ${i + 1} of ${files.length}…`);
      try {
        const { url, img } = await loadPicture(f);
        const crop = i === 0 && current ? current.crop : { zoom: actualSizeZoom(img), x: 50, y: 50 };
        await uploadCropped(img, crop, i === 0 && current ? current.label : labelFrom(f.name));
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy("");
    router.refresh();
  }

  async function act(method: "PATCH" | "DELETE", body: object, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setError("");
    const res = await fetch("/api/admin/backgrounds", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "That didn't work.");
    router.refresh();
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Background pictures"
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) open(files); }} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} disabled={!!busy} className="btn btn-primary disabled:opacity-60">
          {busy || "＋ Add background pictures"}
        </button>
        <span className="text-xs text-ink-soft">Choose one or many. Each one is cut to a strip ({STRIP_MM.w / 10} × {STRIP_MM.h / 10} cm) and saved at print quality.</span>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-accent" role="alert">{error}</p>}

      {backgrounds.length > 0 ? (
        <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3">
          {backgrounds.map((b) => (
            <li key={b.id} className={`rounded-xl bg-card p-2 text-xs shadow-sm ${b.hidden ? "opacity-60" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={backgroundSrc(b.id, true)} alt="" className="mx-auto w-full rounded-sm ring-1 ring-black/10" style={{ aspectRatio: `${STRIP_MM.w} / ${STRIP_MM.h}` }} loading="lazy" />
              <button type="button" className="mt-1 block w-full truncate text-left font-semibold hover:underline" title="Rename"
                onClick={() => { const l = prompt("Name for this background", b.label); if (l !== null) act("PATCH", { id: b.id, label: l }); }}>
                {b.label || "Untitled"}
              </button>
              {b.hidden && <span className="font-semibold text-accent">Hidden</span>}
              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                <button type="button" onClick={() => act("PATCH", { id: b.id, hidden: !b.hidden })} className="font-semibold hover:underline">{b.hidden ? "Show" : "Hide"}</button>
                <button type="button" className="font-semibold text-accent hover:underline"
                  onClick={() => act("DELETE", { id: b.id }, "Delete this background for good? Strips already designed with it will print with a plain colour instead. To just stop offering it, press Hide.")}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">No background pictures yet. Customers can still use the colours, gradients and patterns.</p>
      )}

      {current && <Cropper current={current} onChange={setCurrent} onSave={save} onSkip={skip} onAddRest={queue.length ? addRest : null} busy={busy} left={queue.length} />}
    </div>
  );
}

/** Choose which part of the picture goes on the strip: drag to move, slider / wheel / pinch to zoom. */
function Cropper({ current, onChange, onSave, onSkip, onAddRest, busy, left }: {
  current: Current; onChange: (c: Current) => void; onSave: () => void; onSkip: () => void; onAddRest: (() => void) | null; busy: string; left: number;
}) {
  const { img, crop } = current;
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ kind: "pan"; sx: number; sy: number; c: Crop } | { kind: "pinch"; d0: number; c: Crop } | null>(null);
  const set = (c: Crop) => onChange({ ...current, crop: { zoom: clamp(c.zoom, 1, 8), x: clamp(c.x, 0, 100), y: clamp(c.y, 0, 100) } });
  const dpi = dpiOf(img, crop);
  const q = dpiQuality(dpi);
  const actual = actualSizeZoom(img);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const dist = () => { const [a, b] = [...pointers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  function down(e: React.PointerEvent) {
    box.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = pointers.current.size >= 2 ? { kind: "pinch", d0: dist(), c: crop } : { kind: "pan", sx: e.clientX, sy: e.clientY, c: crop };
  }
  function move(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g || !box.current) return;
    if (g.kind === "pinch" && pointers.current.size >= 2) return set({ ...g.c, zoom: (g.c.zoom * dist()) / Math.max(1, g.d0) });
    if (g.kind !== "pan") return;
    const r = box.current.getBoundingClientRect();
    const pl = photoPlacement(fill(img, g.c), r.width, r.height);
    const spareX = pl.width - r.width, spareY = pl.height - r.height;
    set({ ...g.c, x: spareX > 0 ? g.c.x - ((e.clientX - g.sx) / spareX) * 100 : 50, y: spareY > 0 ? g.c.y - ((e.clientY - g.sy) / spareY) * 100 : 50 });
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    gesture.current = pointers.current.size === 1 ? { kind: "pan", sx: [...pointers.current.values()][0].x, sy: [...pointers.current.values()][0].y, c: crop } : null;
  }

  const r = img.naturalWidth / img.naturalHeight;
  const W = `(max(100cqw, 100cqh * ${r}) * ${crop.zoom})`;
  const Hh = `(${W} / ${r})`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-label="Cut the picture to a strip">
      <div className="flex max-h-full w-full max-w-3xl flex-col gap-4 overflow-auto rounded-2xl bg-paper p-4 sm:flex-row sm:p-6">
        <div
          ref={box}
          className="relative mx-auto h-[min(65vh,34rem)] shrink-0 cursor-grab touch-none overflow-hidden rounded-sm bg-white shadow ring-1 ring-black/10 active:cursor-grabbing"
          style={{ aspectRatio: `${STRIP_MM.w} / ${STRIP_MM.h}`, containerType: "size" }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => set({ ...crop, zoom: crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.url} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none"
            style={{ width: `calc${W}`, height: `calc${Hh}`, left: `calc((100cqw - ${W}) * ${crop.x / 100})`, top: `calc((100cqh - ${Hh}) * ${crop.y / 100})` }} />
        </div>
        <div className="min-w-0 flex-1 space-y-4 text-sm">
          <div>
            <h3 className="font-display text-xl font-semibold">Cut to a strip</h3>
            <p className="mt-1 text-xs text-ink-soft">
              Drag the picture to choose the part that shows, and zoom to make the pattern bigger or smaller. It&apos;s saved at exactly
              {" "}{STRIP_MM.w / 10} × {STRIP_MM.h / 10} cm ({BG_PX.w} × {BG_PX.h} px).
            </p>
          </div>
          <label className="block text-xs font-semibold">
            Name
            <input value={current.label} maxLength={60} onChange={(e) => onChange({ ...current, label: e.target.value })}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal" />
          </label>
          <div>
            <label className="block text-xs font-semibold" htmlFor="bg-zoom">Zoom</label>
            <input id="bg-zoom" type="range" min={1} max={8} step={0.01} value={crop.zoom} onChange={(e) => set({ ...crop, zoom: Number(e.target.value) })} className="w-full" />
            <div className="mt-1 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => set({ zoom: 1, x: crop.x, y: crop.y })} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold">Fill the strip</button>
              {actual > 1 && (
                <button type="button" onClick={() => set({ ...crop, zoom: actual })} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold">Actual size (300 dpi)</button>
              )}
              <button type="button" onClick={() => set({ ...crop, x: 50, y: 50 })} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold">Centre</button>
            </div>
          </div>
          <p className={`text-xs font-semibold ${q === "Low" ? "text-accent" : "text-[#3f5e41]"}`}>
            Print quality: {q} ({dpi} dpi){q === "Low" ? ". This picture is small for a strip and may print blurry; zoom out or use a bigger picture." : ""}
          </p>
          <p className="text-xs text-ink-soft">{img.naturalWidth} × {img.naturalHeight} px · {current.file.name}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onSave} disabled={!!busy} className="btn btn-primary !py-2 disabled:opacity-60">{busy || "Save background"}</button>
            <button type="button" onClick={onSkip} disabled={!!busy} className="btn btn-ghost !py-2">{left ? "Skip" : "Cancel"}</button>
          </div>
          {onAddRest && (
            <div className="rounded-xl bg-card p-3 text-xs">
              <p>{left} more picture{left === 1 ? "" : "s"} to go.</p>
              <button type="button" onClick={onAddRest} disabled={!!busy} className="mt-1 font-semibold text-accent underline">
                Add this and the rest automatically (centred, actual size)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
