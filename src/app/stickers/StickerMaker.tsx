"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PALETTE } from "@/lib/strips";
import { PRICING, formatRM } from "@/lib/data";
import { newId, setOrder } from "../book/orderStore";
import { uploadPhoto } from "../book/photos";
import { StickerPanel } from "../strips/StickerPanel";
import { stickerSvg, svgDataUrl } from "../strips/render";
import { applyMask, brush, fullMask, maskFrom, outlined, photoCanvas, pngUrl, trim, type OutlineStyle } from "./cutout";
import { cutAtPoint, findPeople, preloadSegmenters } from "./segment";

type Size = "a5" | "a4";
const SHEETS: Record<Size, { w: number; h: number; label: string }> = {
  a5: { w: 148, h: 210, label: `A5 · ${formatRM(PRICING.stickerA5)}` },
  a4: { w: 210, h: 297, label: `A4 · ${formatRM(PRICING.stickerA4)}` },
};
const OUTLINES: [string, number][] = [["None", 0], ["Thin", 0.03], ["Medium", 0.055], ["Thick", 0.085]];
const MAX_STICKERS = 40;
const PRINT_DPI = 300;

type Item = { id: string; src: string; x: number; y: number; w: number; rot: number }; // mm, centre
type Look = { url: string; aspect: number; canvas: HTMLCanvasElement };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Make stickers: cut people or things out of photos, add a white outline, arrange them on a sheet and print. */
export function StickerMaker() {
  const router = useRouter();
  const [size, setSize] = useState<Size>("a5");
  const [style, setStyle] = useState<OutlineStyle>({ width: 0.055, colour: "#ffffff", cutLine: true });
  const cuts = useRef(new Map<string, HTMLCanvasElement>()); // the cut-outs (no outline), by source id
  const [looks, setLooks] = useState<Record<string, Look>>({}); // each cut-out with the current outline
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [tab, setTab] = useState<"photos" | "library">("photos");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sheet = SHEETS[size];

  useEffect(() => { preloadSegmenters(); }, []);

  const makeLook = useCallback(async (src: string, s: OutlineStyle) => {
    const cut = cuts.current.get(src);
    if (!cut) return;
    const c = outlined(cut, s);
    const url = await pngUrl(c);
    setLooks((l) => {
      if (l[src]) URL.revokeObjectURL(l[src].url);
      return { ...l, [src]: { url, aspect: c.width / c.height, canvas: c } };
    });
  }, []);

  // A new outline: redraw every sticker.
  const styleKey = JSON.stringify(style);
  useEffect(() => {
    const s = JSON.parse(styleKey) as OutlineStyle;
    for (const src of cuts.current.keys()) makeLook(src, s);
  }, [styleKey, makeLook]);

  async function addCut(cut: HTMLCanvasElement) {
    if (items.length >= MAX_STICKERS) return setError(`A sheet holds up to ${MAX_STICKERS} stickers.`);
    const src = newId();
    cuts.current.set(src, cut);
    await makeLook(src, style);
    const w = size === "a5" ? 48 : 64;
    const n = items.length;
    const item: Item = { id: newId(), src, w, rot: 0, x: clamp(sheet.w / 2 + ((n % 3) - 1) * w * 0.6, w / 2, sheet.w - w / 2), y: clamp(30 + (n % 5) * 30, 20, sheet.h - 20) };
    setItems((list) => [...list, item]);
    setSelected(item.id);
  }

  async function addLibrary(src: string) {
    const svg = await stickerSvg(src, undefined, 800);
    if (!svg) return;
    const img = new Image();
    img.src = svgDataUrl(svg);
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0);
    const cut = trim(c);
    if (cut) await addCut(cut);
  }

  const sel = items.find((i) => i.id === selected) ?? null;
  const update = (id: string, fn: (i: Item) => Item) => setItems((list) => list.map((i) => (i.id === id ? fn(i) : i)));

  /** Lays the stickers out in rows (keeping their order), shrinking them all if they don't fit. */
  function arrange() {
    const gap = 3, margin = 6;
    for (let scale = 1; scale > 0.2; scale *= 0.92) {
      let x = margin, y = margin, row = 0;
      const placed: Item[] = [];
      let ok = true;
      for (const it of items) {
        const look = looks[it.src];
        const w = it.w * scale, h = w / (look?.aspect ?? 1);
        if (x + w > sheet.w - margin) { x = margin; y += row + gap; row = 0; }
        if (y + h > sheet.h - margin) { ok = false; break; }
        placed.push({ ...it, w, rot: 0, x: x + w / 2, y: y + h / 2 });
        x += w + gap;
        row = Math.max(row, h);
      }
      if (ok) return setItems(placed);
    }
  }

  async function sendToPrint() {
    if (!items.length) return;
    setBusy("Making your sticker sheet…");
    setError("");
    try {
      const k = PRINT_DPI / 25.4;
      const c = document.createElement("canvas");
      c.width = Math.round(sheet.w * k);
      c.height = Math.round(sheet.h * k);
      const x = c.getContext("2d")!;
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, c.width, c.height);
      x.imageSmoothingQuality = "high";
      for (const it of items) {
        const look = looks[it.src];
        if (!look) continue;
        const h = it.w / look.aspect;
        x.save();
        x.translate(it.x * k, it.y * k);
        x.rotate((it.rot * Math.PI) / 180);
        x.drawImage(look.canvas, (-it.w / 2) * k, (-h / 2) * k, it.w * k, h * k);
        x.restore();
      }
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
      if (!blob) throw new Error("Couldn't make the sheet. Please try again.");
      setBusy("Uploading…");
      const photo = await uploadPhoto(new File([blob], "stickers.jpg", { type: "image/jpeg" }));
      setOrder((o) => ({ ...o, pages: [...o.pages, { kind: "stickers", id: newId(), size, photo }] }));
      router.push("/print");
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
      <div className="md:sticky md:top-20">
        <Sheet sheet={sheet} items={items} looks={looks} selected={selected} onSelect={setSelected} onChange={update} />
        <p className="mt-2 text-center text-xs text-ink-soft">
          {SHEETS[size].label} sticker paper · {items.length} sticker{items.length === 1 ? "" : "s"} · drag to move, ↻ to resize and turn
        </p>
      </div>

      <div className="min-w-0 space-y-4">
        {sel && (
          <div className="rounded-xl bg-card p-3 shadow-sm ring-1 ring-accent/40">
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <button type="button" onClick={() => { const c = { ...sel, id: newId(), x: clamp(sel.x + 6, 0, sheet.w), y: clamp(sel.y + 6, 0, sheet.h) }; setItems((l) => [...l, c]); setSelected(c.id); }}
                className="rounded-full border border-line bg-white px-3 py-1">Duplicate</button>
              <button type="button" onClick={() => setItems((l) => [...l.filter((i) => i.id !== sel.id), sel])} className="rounded-full border border-line bg-white px-3 py-1">To front</button>
              {sel.rot !== 0 && <button type="button" onClick={() => update(sel.id, (i) => ({ ...i, rot: 0 }))} className="rounded-full border border-line bg-white px-3 py-1">Straighten</button>}
              <button type="button" onClick={() => { setItems((l) => l.filter((i) => i.id !== sel.id)); setSelected(null); }} className="rounded-full border border-accent/40 bg-white px-3 py-1 text-accent">Delete</button>
              <button type="button" onClick={() => setSelected(null)} className="ml-auto px-2 text-ink-soft">Done</button>
            </div>
          </div>
        )}

        <section className="rounded-2xl bg-card p-4 shadow-sm">
          <div className="flex gap-1.5" role="tablist">
            {([["photos", "From your photos"], ["library", "Emoji & doodles"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === k ? "bg-ink text-paper" : "bg-paper-2 text-ink-soft"}`}>{l}</button>
            ))}
          </div>
          {tab === "photos" ? (
            <div className="mt-3">
              <button type="button" onClick={() => input.current?.click()} className="btn btn-primary w-full">＋ Add a photo</button>
              <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              <p className="mt-2 text-xs text-ink-soft">
                We find people for you and cut them out. For anything else (a pet, a cake, a ticket), just tap it. Everything happens on your phone.
              </p>
            </div>
          ) : (
            <div className="mt-3"><StickerPanel onPick={(src) => { addLibrary(src); }} /></div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl bg-card p-4 text-sm shadow-sm">
          <div>
            <h2 className="mb-1 text-xs font-semibold">Sheet</h2>
            <div className="flex gap-1.5">
              {(Object.keys(SHEETS) as Size[]).map((s) => (
                <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${size === s ? "bg-ink text-paper" : "bg-paper-2"}`}>{SHEETS[s].label}</button>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-1 text-xs font-semibold">Outline</h2>
            <div className="flex flex-wrap gap-1.5">
              {OUTLINES.map(([l, w]) => (
                <button key={l} type="button" aria-pressed={style.width === w} onClick={() => setStyle((s) => ({ ...s, width: w }))}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${style.width === w ? "bg-ink text-paper" : "bg-paper-2"}`}>{l}</button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Outline colour">
              {PALETTE.slice(0, 16).map((c) => (
                <button key={c} type="button" aria-label={c} aria-pressed={style.colour === c} onClick={() => setStyle((s) => ({ ...s, colour: c }))}
                  className={`h-6 w-6 rounded-full border ${style.colour === c ? "ring-2 ring-accent ring-offset-1" : "border-black/15"}`} style={{ background: c }} />
              ))}
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={style.cutLine} onChange={(e) => setStyle((s) => ({ ...s, cutLine: e.target.checked }))} />
              Thin grey line to cut along (helps with white outlines)
            </label>
          </div>
          <button type="button" onClick={arrange} disabled={!items.length} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50">
            Tidy up: arrange in rows
          </button>
        </section>

        <section className="rounded-2xl bg-card p-4 shadow-sm">
          <button type="button" onClick={sendToPrint} disabled={!items.length || !!busy} className="btn btn-primary w-full disabled:opacity-50">
            {busy || `Print this sheet · ${formatRM(size === "a4" ? PRICING.stickerA4 : PRICING.stickerA5)}`}
          </button>
          <p className="mt-2 text-xs text-ink-soft">
            Goes on your visit bill (one A5 sticker sheet comes with the Full Memory Package). Keep this page open while you work: stickers
            aren&apos;t saved until you print. <Link href="/print" className="underline">Pages waiting to print</Link>
          </p>
          {error && <p className="mt-2 text-sm font-semibold text-accent" role="alert">{error}</p>}
        </section>
      </div>

      {file && <CutoutDialog file={file} onClose={() => setFile(null)} onDone={async (cut) => { setFile(null); await addCut(cut); }} />}
    </div>
  );
}

/* ───────────── the sheet ───────────── */

type Gesture =
  | { kind: "move"; id: string; sx: number; sy: number; start: Item }
  | { kind: "turn"; id: string; cx: number; cy: number; d0: number; a0: number; start: Item }
  | { kind: "pinch"; id: string; d0: number; a0: number; start: Item };

function Sheet({ sheet, items, looks, selected, onSelect, onChange }: {
  sheet: { w: number; h: number }; items: Item[]; looks: Record<string, Look>; selected: string | null;
  onSelect: (id: string | null) => void; onChange: (id: string, fn: (i: Item) => Item) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const g = useRef<Gesture | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const mmPerPx = () => sheet.w / ref.current!.getBoundingClientRect().width;
  const pair = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };

  function down(e: React.PointerEvent, it: Item | null, handle = false) {
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!it) { onSelect(null); return; }
    onSelect(it.id);
    if (pts.current.size === 2 && g.current) { const p = pair(); g.current = { kind: "pinch", id: it.id, d0: p.d, a0: p.a, start: it }; return; }
    if (handle) {
      const r = ref.current!.getBoundingClientRect();
      const cx = r.left + (it.x / sheet.w) * r.width, cy = r.top + (it.y / sheet.h) * r.height;
      g.current = { kind: "turn", id: it.id, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx), start: it };
    } else g.current = { kind: "move", id: it.id, sx: e.clientX, sy: e.clientY, start: it };
  }
  function move(e: React.PointerEvent) {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current;
    if (!s) return;
    if (s.kind === "move") {
      const k = mmPerPx();
      onChange(s.id, (i) => ({ ...i, x: clamp(s.start.x + (e.clientX - s.sx) * k, 0, sheet.w), y: clamp(s.start.y + (e.clientY - s.sy) * k, 0, sheet.h) }));
    } else if (s.kind === "turn") {
      const d = Math.hypot(e.clientX - s.cx, e.clientY - s.cy), a = Math.atan2(e.clientY - s.cy, e.clientX - s.cx);
      onChange(s.id, (i) => ({ ...i, w: clamp((s.start.w * d) / Math.max(1, s.d0), 8, sheet.w), rot: s.start.rot + ((a - s.a0) * 180) / Math.PI }));
    } else if (pts.current.size >= 2) {
      const p = pair();
      onChange(s.id, (i) => ({ ...i, w: clamp((s.start.w * p.d) / Math.max(1, s.d0), 8, sheet.w), rot: s.start.rot + ((p.a - s.a0) * 180) / Math.PI }));
    }
  }
  function up(e: React.PointerEvent) {
    pts.current.delete(e.pointerId);
    if (pts.current.size === 0) g.current = null;
  }

  return (
    <div ref={ref} className="relative w-full touch-none select-none overflow-hidden rounded-sm bg-white shadow-lg ring-1 ring-black/10"
      style={{ aspectRatio: `${sheet.w} / ${sheet.h}` }}
      onPointerDown={(e) => down(e, null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Your sticker sheet">
      {items.length === 0 && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-ink-soft">Add a photo to make your first sticker</p>}
      {items.map((it) => {
        const look = looks[it.src];
        if (!look) return null;
        const h = it.w / look.aspect;
        const on = it.id === selected;
        return (
          <div key={it.id} onPointerDown={(e) => down(e, it)}
            className={`absolute cursor-move ${on ? "outline outline-1 outline-dashed outline-accent" : ""}`}
            style={{ left: `${((it.x - it.w / 2) / sheet.w) * 100}%`, top: `${((it.y - h / 2) / sheet.h) * 100}%`, width: `${(it.w / sheet.w) * 100}%`, height: `${(h / sheet.h) * 100}%`, transform: `rotate(${it.rot}deg)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={look.url} alt="" draggable={false} className="pointer-events-none h-full w-full drop-shadow-sm" />
            {on && (
              <button type="button" aria-label="Resize and turn" onPointerDown={(e) => down(e, it, true)}
                className="absolute -bottom-3.5 -right-3.5 grid h-7 w-7 place-items-center rounded-full bg-accent text-sm text-white shadow">↻</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── cutting out ───────────── */

type Tool = "tap" | "erase" | "restore";

function CutoutDialog({ file, onClose, onDone }: { file: File; onClose: () => void; onDone: (cut: HTMLCanvasElement) => void }) {
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const mask = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>("tap");
  const [size, setSize] = useState(0.05);
  const [status, setStatus] = useState("Opening your photo…");
  const [working, setWorking] = useState(true);
  const [, redraw] = useState(0);
  const painting = useRef(false);

  const draw = useCallback(() => {
    const c = view.current, p = photo, m = mask.current;
    if (!c || !p || !m) return;
    c.width = p.width;
    c.height = p.height;
    const x = c.getContext("2d")!;
    const cell = Math.max(8, Math.round(p.width / 40));
    for (let yy = 0; yy < c.height; yy += cell) for (let xx = 0; xx < c.width; xx += cell) {
      x.fillStyle = ((xx + yy) / cell) % 2 ? "#e9e6e1" : "#ffffff";
      x.fillRect(xx, yy, cell, cell);
    }
    x.globalAlpha = 0.22;
    x.drawImage(p, 0, 0);
    x.globalAlpha = 1;
    x.drawImage(applyMask(p, m), 0, 0);
  }, [photo]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const p = await photoCanvas(file);
        if (!alive) return;
        mask.current = fullMask(p.width, p.height);
        setPhoto(p);
        setStatus("Looking for people…");
        const people = await findPeople(p).catch(() => null);
        if (!alive) return;
        if (people) {
          mask.current = maskFrom(people, p.width, p.height);
          setStatus("Cut out! Tap something else to cut that out instead, or fix the edges with the eraser.");
        } else {
          setStatus("Tap what you want to keep (a pet, a cake, a ticket…), or keep the whole photo.");
        }
      } catch {
        if (alive) setStatus("This photo couldn't be opened. Please try another.");
      } finally {
        if (alive) { setWorking(false); redraw((n) => n + 1); }
      }
    })();
    return () => { alive = false; };
  }, [file]);
  useEffect(() => { draw(); });

  const at = (e: React.PointerEvent) => {
    const r = view.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  async function down(e: React.PointerEvent) {
    if (!photo || working) return;
    const p = at(e);
    if (tool === "tap") {
      setWorking(true);
      setStatus("Cutting out…");
      const m = await cutAtPoint(photo, p.x, p.y).catch(() => null);
      if (m) { mask.current = maskFrom(m, photo.width, photo.height); setStatus("Cut out! Fix the edges with the eraser if you need to."); }
      else setStatus("Couldn't find anything there. Try tapping the middle of it.");
      setWorking(false);
      redraw((n) => n + 1);
      return;
    }
    view.current?.setPointerCapture(e.pointerId);
    painting.current = true;
    paint(p);
  }
  function paint(p: { x: number; y: number }) {
    if (!photo || !mask.current) return;
    brush(mask.current, p.x * photo.width, p.y * photo.height, size * Math.max(photo.width, photo.height), tool === "erase");
    draw();
  }

  function done() {
    if (!photo || !mask.current) return;
    const cut = trim(applyMask(photo, mask.current));
    if (!cut) return setStatus("Nothing is left to keep. Use Restore, or tap what you want.");
    onDone(cut);
  }

  const tools: [Tool, string][] = [["tap", "Tap to cut out"], ["erase", "Eraser"], ["restore", "Restore"]];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Cut out a sticker">
      <div className="flex max-h-[96vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-card shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-semibold">Cut out a sticker</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-xl hover:bg-paper-2">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-4 pt-3">
          <canvas ref={view} className={`mx-auto block max-h-[52vh] max-w-full touch-none rounded-lg ${tool === "tap" ? "cursor-crosshair" : "cursor-cell"}`}
            onPointerDown={down}
            onPointerMove={(e) => painting.current && paint(at(e))}
            onPointerUp={() => { painting.current = false; }} onPointerCancel={() => { painting.current = false; }} />
          <p className="mt-2 text-center text-sm text-ink-soft" role="status">{status}</p>
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <div className="flex flex-wrap gap-1.5">
            {tools.map(([t, l]) => (
              <button key={t} type="button" aria-pressed={tool === t} onClick={() => setTool(t)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tool === t ? "bg-ink text-paper" : "bg-paper-2"}`}>{l}</button>
            ))}
            <button type="button" disabled={!photo} onClick={() => { if (photo) { mask.current = fullMask(photo.width, photo.height); setStatus("Keeping the whole photo."); redraw((n) => n + 1); } }}
              className="rounded-full bg-paper-2 px-3 py-1.5 text-xs font-semibold">Whole photo</button>
          </div>
          {tool !== "tap" && (
            <label className="flex items-center gap-3 text-xs font-semibold">
              Brush
              <input type="range" min={0.01} max={0.12} step={0.005} value={size} onChange={(e) => setSize(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn btn-ghost !px-4 !py-2">Cancel</button>
            <button type="button" onClick={done} disabled={!photo || working} className="btn btn-primary !px-5 !py-2 disabled:opacity-50">Add sticker</button>
          </div>
        </div>
      </div>
    </div>
  );
}
