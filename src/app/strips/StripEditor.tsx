"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { PRICING, formatRM } from "@/lib/data";
import { dpiQuality, photoDpi } from "@/lib/printing";
import {
  FONTS, FRAMES, LAYOUTS, MAX_STRIP_ELEMENTS, MAX_TEXT_LENGTH, PALETTE, PALETTES, PATTERNS, STRIPS_PER_SHEET, STRIP_MM, TEMPLATES,
  applyLayout, backgroundSrc, captionY, cloneStrip, frameColour, newElId, newStripSheet, stripPhotos,
  type FontId, type LayoutId, type PatternId, type Strip, type StripBg, type StripFrame, type StripElement, type StripPhoto, type StripSheet, type StripText,
} from "@/lib/strips";
import { decorationById } from "@/lib/stripDecor";
import type { FilterId } from "@/lib/filters";
import type { Order, PhotoFill } from "@/lib/types";
import { FilterPicker } from "@/components/FilterPicker";
import { PhotoEditor } from "../book/PhotoEditor";
import { STRIPS_DRAFT_KEY, releaseUnusedPhotos, usePhotoCleanup } from "../book/devicePhotos";
import { newId, setOrder, useOrder } from "../book/orderStore";
import { uploadPhoto } from "../book/photos";
import { useVisit, visitActive } from "@/components/VisitGate";
import { useKiosk } from "@/components/Kiosk";
import { fontStyle, loadFonts } from "./fonts";
import { isRecolourable, measureText, stickerAspect } from "./render";
import { StickerPanel } from "./StickerPanel";
import { StripCanvas } from "./StripCanvas";

type Draft = { sheet: StripSheet; editingId: string | null; active: number };
const freshDraft = (): Draft => ({ sheet: newStripSheet(), editingId: null, active: 0 });

function loadDraft(): Draft {
  try {
    const raw = window.localStorage.getItem(STRIPS_DRAFT_KEY);
    const d = raw ? (JSON.parse(raw) as Draft) : null;
    if (d?.sheet?.strips?.length === STRIPS_PER_SHEET) return { ...d, editingId: null, active: Math.min(3, Math.max(0, d.active | 0)) };
  } catch { /* fall through */ }
  return freshDraft();
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const GRADIENTS: [string, string][] = [
  ["#fde2e4", "#f9c6d3"], ["#fff59d", "#ffb74d"], ["#b2ebf2", "#d1c4e9"], ["#dcedc8", "#81d4fa"],
  ["#283593", "#7e57c2"], ["#f48fb1", "#7e57c2"], ["#ffe082", "#f48fb1"], ["#1b1b1b", "#424242"],
  ["#fff1e8", "#ffc3a0"], ["#e0c3fc", "#8ec5fc"], ["#fbc2eb", "#a6c1ee"], ["#fdfcfb", "#e2d1c3"],
  ["#a1c4fd", "#c2e9fb"], ["#ffecd2", "#fcb69f"], ["#d4fc79", "#96e6a1"], ["#f6d365", "#fda085"],
  ["#89f7fe", "#66a6ff"], ["#ff9a9e", "#fecfef"], ["#c1dfc4", "#deecdd"], ["#e6dada", "#274046"],
  ["#141e30", "#243b55"], ["#ff758c", "#ff7eb3"], ["#f5efef", "#feada6"], ["#cfd9df", "#e2ebf0"],
];

/** The photo strip designer: the URL can open a page from the order (?edit=<id>) or switch to studio mode (?studio=CODE). */
export function StripEditor() {
  const order = useOrder();
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("edit");
  // Old table QR codes added ?studio=CODE; visits now decide what's open, so just tidy the address.
  const studioParam = params.get("studio");
  useEffect(() => {
    if (studioParam) router.replace("/strips", { scroll: false });
  }, [studioParam, router]);
  if (!order) return <p className="text-ink-soft">Loading…</p>;
  return <Editor key={editId ?? "new"} order={order} editId={editId} />;
}

function Editor({ order, editId }: { order: Order; editId: string | null }) {
  const kiosk = useKiosk(); // the café photobooth: stays on its own pages
  const visit = useVisit();
  const studio = kiosk || visitActive(visit); // during a visit: pages go straight to print
  const printHref = kiosk ? "/cafe/print" : studio ? "/print" : "/book";
  const router = useRouter();
  const [draft, setDraftState] = useState<Draft>(() => {
    const page = editId ? order.pages.find((p) => p.id === editId && p.kind === "strips") : null;
    return page && page.kind === "strips" ? { sheet: page.sheet, editingId: page.id, active: 0 } : loadDraft();
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const [tab, setTab] = useState<"templates" | "photos" | "background" | "stickers" | "text">("photos");
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // ── state, saving and undo
  const draftRef = useRef(draft);
  useEffect(() => { draftRef.current = draft; }, [draft]);
  const history = useRef<StripSheet[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const snapshot = useCallback(() => {
    history.current = [...history.current.slice(-59), draftRef.current.sheet];
    setCanUndo(true);
  }, []);
  const setDraft = useCallback((fn: (d: Draft) => Draft) => {
    setDraftState((d) => {
      const next = fn(d);
      if (!next.editingId) {
        try { window.localStorage.setItem(STRIPS_DRAFT_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
      }
      return next;
    });
    setAdded(false);
  }, []);
  const undo = () => {
    const prev = history.current.pop();
    if (!prev) return;
    setDraft((d) => ({ ...d, sheet: prev }));
    setCanUndo(history.current.length > 0);
  };

  const active = draft.active;
  const strip = draft.sheet.strips[active];
  const setStrip = useCallback((fn: (s: Strip) => Strip, { record = true } = {}) => {
    if (record) snapshot();
    setDraft((d) => ({ ...d, sheet: { strips: d.sheet.strips.map((s, i) => (i === d.active ? fn(s) : s)) } }));
  }, [snapshot, setDraft]);
  /** Changes one element, wherever it is (photos can finish uploading after the customer moved to another strip). */
  const updateEl = useCallback((id: string, fn: (e: StripElement) => StripElement, { record = true } = {}) => {
    if (record) snapshot();
    setDraft((d) => ({
      ...d,
      sheet: { strips: d.sheet.strips.map((s) => (s.els.some((e) => e.id === id) ? { ...s, els: s.els.map((e) => (e.id === id ? fn(e) : e)) } : s)) },
    }));
  }, [snapshot, setDraft]);

  const sel = strip.els.find((e) => e.id === selected) ?? null;
  const allPhotos = stripPhotos(draft.sheet);
  usePhotoCleanup(allPhotos.map((p) => p.file));

  // Fonts: load the ones in use, then fix the measured size of text (fallback fonts measure differently).
  const fontsKey = [...new Set(draft.sheet.strips.flatMap((s) => s.els.flatMap((e) => (e.kind === "text" ? [e.font] : []))))].sort().join(",");
  useEffect(() => {
    if (!fontsKey) return;
    let alive = true;
    loadFonts(fontsKey.split(",") as FontId[]).then(() => {
      if (!alive) return;
      setDraftState((d) => ({
        ...d,
        sheet: { strips: d.sheet.strips.map((s) => ({ ...s, els: s.els.map((e) => (e.kind === "text" ? { ...e, ...measureText(e) } : e)) })) },
      }));
    });
    return () => { alive = false; };
  }, [fontsKey]);

  // ── adding things
  const addElement = useCallback((el: StripElement) => {
    if (draftRef.current.sheet.strips[draftRef.current.active].els.length >= MAX_STRIP_ELEMENTS) {
      setError(`A strip can hold up to ${MAX_STRIP_ELEMENTS} things. Remove some to add more.`);
      return;
    }
    setError("");
    setStrip((s) => ({ ...s, els: [...s.els, el] }));
    setSelected(el.id);
  }, [setStrip]);

  const addSticker = useCallback(async (src: string) => {
    const aspect = await stickerAspect(src).catch(() => 1);
    const d = src.startsWith("deco:") ? decorationById(src.slice(5)) : null;
    const long = d && Math.max(d.w, d.h) / Math.min(d.w, d.h) > 2.5 ? STRIP_MM.w * 0.8 : 14;
    const w = aspect >= 1 ? long : long * aspect;
    const h = w / aspect;
    // Somewhere new on the strip each time (not on top of the caption), so it's easy to spot and drag into place.
    const x = w > STRIP_MM.w * 0.6 ? STRIP_MM.w / 2 : STRIP_MM.w / 2 + (Math.random() - 0.5) * 24;
    addElement({ kind: "sticker", id: newElId(), src, x, y: 20 + Math.random() * 90, w, h, rot: 0 });
  }, [addElement]);

  const addText = (text: string, font: FontId, c: string, outline?: string) => {
    const t = text.trim().slice(0, MAX_TEXT_LENGTH);
    if (!t) return;
    const base = { kind: "text" as const, text: t, font, c, size: 7, ...(outline ? { outline } : {}) };
    addElement({ ...base, id: newElId(), x: STRIP_MM.w / 2, y: captionY(strip), rot: 0, ...measureText(base) });
  };

  function savePhoto(fill: PhotoFill | null) {
    const id = photoFor!;
    updateEl(id, (e) => {
      if (e.kind !== "photo") return e;
      const { photo: _old, ...rest } = e;
      void _old;
      return fill ? { ...rest, photo: fill } : rest;
    });
    setPhotoFor(null);
  }

  /** Several photos at once: fill the empty frames on this strip, top to bottom. */
  async function addPhotos(files: FileList | null) {
    const list = [...(files ?? [])];
    if (!list.length) return;
    const empty = strip.els.filter((e): e is StripPhoto => e.kind === "photo" && !e.photo).sort((a, b) => a.y - b.y);
    const targets = empty.length ? empty : strip.els.filter((e): e is StripPhoto => e.kind === "photo").sort((a, b) => a.y - b.y);
    if (!targets.length) { setError("Pick a photo layout first, then add your photos."); return; }
    setError("");
    snapshot();
    let done = 0;
    for (const [i, file] of list.slice(0, targets.length).entries()) {
      setBusy(`Uploading photo ${i + 1} of ${Math.min(list.length, targets.length)}…`);
      try {
        const fill = await uploadPhoto(file);
        const id = targets[i].id;
        updateEl(id, (e) => (e.kind === "photo" ? { ...e, photo: fill } : e), { record: false });
        done++;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed. Please try again.");
        break;
      }
    }
    setBusy("");
    if (list.length > targets.length && done === targets.length) setError(`Added ${done}. This layout has ${targets.length} frame${targets.length === 1 ? "" : "s"}.`);
  }

  // ── selected element actions
  function removeSelected() {
    if (!sel) return;
    setStrip((s) => ({ ...s, els: s.els.filter((e) => e.id !== sel.id) }));
    setSelected(null);
  }
  function duplicateSelected() {
    if (!sel) return;
    addElement({ ...sel, id: newElId(), x: clamp(sel.x + 4, 0, STRIP_MM.w), y: clamp(sel.y + 4, 0, STRIP_MM.h) });
  }
  function reorder(where: "front" | "back") {
    if (!sel) return;
    setStrip((s) => {
      const rest = s.els.filter((e) => e.id !== sel.id);
      return { ...s, els: where === "front" ? [...rest, sel] : [sel, ...rest] };
    });
  }

  // ── strips
  const selectStrip = (i: number) => { setSelected(null); setDraft((d) => ({ ...d, active: i })); };
  function copyToAll() {
    if (!confirm(`Copy strip ${active + 1} onto all ${STRIPS_PER_SHEET} strips? The other strips' designs will be replaced.`)) return;
    snapshot();
    setDraft((d) => ({ ...d, sheet: { strips: d.sheet.strips.map((s, i) => (i === d.active ? s : cloneStrip(d.sheet.strips[d.active]))) } }));
  }
  function startOver() {
    if (!confirm("Start over? This clears all four strips and their photos.")) return;
    history.current = [];
    setCanUndo(false);
    setSelected(null);
    setDraft(() => freshDraft());
    setTimeout(() => releaseUnusedPhotos());
  }

  // ── order
  const framesEmpty = draft.sheet.strips.reduce((n, s) => n + s.els.filter((e) => e.kind === "photo" && !e.photo).length, 0);
  function addToOrder() {
    if (allPhotos.length === 0) return;
    if (framesEmpty > 0 && !confirm(`${framesEmpty} photo frame${framesEmpty === 1 ? " is" : "s are"} still empty and will print as plain background. Add to your order anyway?`)) return;
    const page = { kind: "strips" as const, id: draft.editingId ?? newId(), sheet: draft.sheet };
    setOrder((o) => ({
      ...o,
      pages: draft.editingId && o.pages.some((p) => p.id === draft.editingId) ? o.pages.map((p) => (p.id === draft.editingId ? page : p)) : [...o.pages, page],
    }));
    if (draft.editingId) {
      releaseUnusedPhotos();
      return router.push(printHref);
    }
    if (kiosk) {
      try { window.localStorage.removeItem(STRIPS_DRAFT_KEY); } catch { /* storage blocked */ }
      return router.push(printHref);
    }
    setAdded(true);
    setSelected(null);
    history.current = [];
    setCanUndo(false);
    setDraft(() => freshDraft());
    setTimeout(() => releaseUnusedPhotos());
  }

  // ── keyboard: undo, delete, nudge, let go
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName) || photoFor) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (!sel) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeSelected(); }
      else if (e.key === "Escape") setSelected(null);
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 2 : 0.5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateEl(sel.id, (el) => ({ ...el, x: clamp(el.x + dx, 0, STRIP_MM.w), y: clamp(el.y + dy, 0, STRIP_MM.h) }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const photoEl = strip.els.find((e): e is StripPhoto => e.id === photoFor && e.kind === "photo");
  const onStageTap = useCallback((el: StripElement) => {
    if (el.kind === "photo") setPhotoFor(el.id);
    if (el.kind === "text") setTab("text");
  }, []);
  const onCommit = useCallback((el: StripElement) => updateEl(el.id, () => el, { record: false }), [updateEl]);

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:gap-6">
      {/* ── the strip */}
      <div className="sticky top-[4.5rem] flex flex-col items-center gap-2 sm:top-20">
        <Stage strip={strip} selectedId={selected} onSelect={setSelected} onGestureStart={snapshot} onCommit={onCommit} onTapSelected={onStageTap} />
        <div className="flex gap-1.5" role="tablist" aria-label="Strips on the sheet">
          {draft.sheet.strips.map((s, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === active} aria-label={`Strip ${i + 1}`} onClick={() => selectStrip(i)}
              className={`rounded-md p-0.5 ${i === active ? "ring-2 ring-accent" : "ring-1 ring-line"}`}>
              <StripCanvas strip={s} px={40} className="block w-[1.15rem] rounded-sm sm:w-6" />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-1.5 text-xs">
          <button type="button" onClick={undo} disabled={!canUndo} className="rounded-full border border-line bg-white px-2.5 py-1 disabled:opacity-40">↶ Undo</button>
          <button type="button" onClick={copyToAll} className="rounded-full border border-line bg-white px-2.5 py-1">Copy to all 4</button>
        </div>
      </div>

      {/* ── tools */}
      <div className="min-w-0 space-y-3">
        {sel ? (
          <SelectedTools
            el={sel}
            onChange={(fn) => updateEl(sel.id, fn)}
            onPhoto={() => setPhotoFor(sel.id)}
            onDelete={removeSelected}
            onDuplicate={duplicateSelected}
            onReorder={reorder}
            onDone={() => setSelected(null)}
          />
        ) : (
          <p className="rounded-xl bg-card px-3 py-2 text-xs text-ink-soft shadow-sm">
            Strip {active + 1} of {STRIPS_PER_SHEET}. Tap a frame to add a photo, or anything on the strip to move, resize or turn it.
          </p>
        )}

        <nav className="flex flex-wrap gap-1" aria-label="Tools">
          {([["photos", "Photos"], ["templates", "Templates"], ["background", "Background"], ["stickers", "Stickers"], ["text", "Text"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm ${tab === k ? "bg-ink text-paper" : "bg-card text-ink-soft ring-1 ring-line"}`}>
              {l}
            </button>
          ))}
        </nav>

        <section className="rounded-2xl bg-card p-3 shadow-sm sm:p-4">
          {tab === "photos" && (
            <PhotosTab strip={strip} busy={busy} onAddPhotos={addPhotos}
              onFilter={(f) => setStrip((s) => ({ ...s, els: s.els.map((e) => (e.kind === "photo" && e.photo ? { ...e, photo: withFilter(e.photo, f) } : e)) }))}
              onLayout={(id) => setStrip((s) => applyLayout(s, id))}
              onFrameStyle={(style) => setStrip((s) => ({ ...s, els: s.els.map((e) => (e.kind === "photo" ? { ...withoutBorder(e), ...style } : e)) }))}
              onAddFrame={() => addElement({ kind: "photo", id: newElId(), x: STRIP_MM.w / 2, y: STRIP_MM.h / 2, w: 30, h: 24, rot: 0, radius: 0 })} />
          )}
          {tab === "templates" && (
            <TemplatesTab onPick={(t) => setStrip((s) => {
              const photos = s.els.filter((e): e is StripPhoto => e.kind === "photo" && !!e.photo).sort((a, b) => a.y - b.y);
              const next = cloneStrip(t);
              let i = 0;
              next.els = next.els.map((e) => (e.kind === "photo" && photos[i] ? { ...e, photo: photos[i++].photo } : e));
              return next;
            })} />
          )}
          {tab === "background" && (
            <BackgroundTab bg={strip.bg} frame={strip.frame} onChange={(bg) => setStrip((s) => ({ ...s, bg }))}
              onFrame={(frame) => setStrip((s) => { const { frame: _f, ...rest } = s; void _f; return frame ? { ...rest, frame } : rest; })} />
          )}
          {tab === "stickers" && <StickerPanel onPick={addSticker} />}
          {tab === "text" && (
            <TextTab
              selected={sel?.kind === "text" ? sel : null}
              onAdd={addText}
              onChange={(fn) => sel?.kind === "text" && updateEl(sel.id, (e) => (e.kind === "text" ? { ...fn(e), ...measureText(fn(e)) } : e))}
            />
          )}
          {error && <p className="mt-2 text-xs font-semibold text-accent" role="alert">{error}</p>}
        </section>

        <section className="rounded-2xl bg-card p-3 shadow-sm sm:p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">Your strips</h2>
            <span className="font-display text-lg font-semibold">{allPhotos.length} photo{allPhotos.length === 1 ? "" : "s"}</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            4 strips of 5.25 × 14.8 cm on one A5 photo print. Your first sheet after a photobooth session is free; extra sheets are {formatRM(PRICING.a5Print)}.
          </p>
          {added ? (
            <div className="mt-3 rounded-xl bg-sage/15 p-3 text-sm">
              <p className="font-semibold text-[#3f5e41]">✓ Strips added to your order</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link href={printHref} className="btn btn-primary !px-4 !py-2 text-sm">{studio ? "Send to print" : "View order"}</Link>
                <button type="button" onClick={() => setAdded(false)} className="btn btn-ghost !px-4 !py-2 text-sm">Make another</button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" onClick={addToOrder} disabled={allPhotos.length === 0 || !!busy} className="btn btn-primary mt-3 w-full disabled:opacity-50">
                {draft.editingId ? "Save changes" : kiosk ? "Done: send to print" : studio ? "Add to my prints" : "Add to my order"}
              </button>
              {allPhotos.length === 0 && <p className="mt-1 text-center text-xs text-ink-soft">Add at least one photo first.</p>}
              {draft.editingId && <Link href={printHref} className="mt-2 block text-center text-sm text-ink-soft hover:text-accent">Cancel editing</Link>}
            </>
          )}
          {order.pages.length > 0 && !added && (
            <p className="mt-2 text-center text-xs text-ink-soft">
              {order.pages.length} page{order.pages.length === 1 ? "" : "s"} in your order · <Link href={printHref} className="underline">{studio ? "send to print" : "view"}</Link>
            </p>
          )}
          {!draft.editingId && <button type="button" onClick={startOver} className="mt-2 text-xs font-semibold text-accent hover:underline">Start over</button>}
        </section>
      </div>

      {photoEl && (
        <PhotoEditor
          aspect={photoEl.w / photoEl.h}
          fill={photoEl.photo}
          printMm={{ w: photoEl.w, h: photoEl.h }}
          label="Photo for this frame"
          onClose={() => setPhotoFor(null)}
          onSave={savePhoto}
        />
      )}
    </div>
  );
}

const withFilter = (p: PhotoFill, f: FilterId | undefined): PhotoFill => {
  const { filter: _old, ...rest } = p;
  void _old;
  return f ? { ...rest, filter: f } : rest;
};

const withoutBorder = (e: StripPhoto): StripPhoto => {
  const { border: _b, ...rest } = e;
  void _b;
  return rest;
};

/* ───────────── the strip you work on ───────────── */

type Gesture =
  | { kind: "move"; el: StripElement; sx: number; sy: number; moved: boolean; wasSelected: boolean }
  | { kind: "turn"; el: StripElement; cx: number; cy: number; d0: number; a0: number }
  | { kind: "stretch"; el: StripPhoto; axis: "w" | "h"; sx: number; sy: number }
  | { kind: "pinch"; el: StripElement; d0: number; a0: number; mx: number; my: number };

const hit = (el: StripElement, x: number, y: number) => {
  const a = (-el.rot * Math.PI) / 180;
  const dx = x - el.x, dy = y - el.y;
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  const pad = 1.5; // mm: small things are easier to grab
  return Math.abs(lx) <= el.w / 2 + pad && Math.abs(ly) <= el.h / 2 + pad;
};

function scaled(el: StripElement, s: number): StripElement {
  const min = 3 / Math.min(el.w, el.h), max = 170 / Math.max(el.w, el.h);
  const f = clamp(s, min, max);
  if (el.kind === "text") return { ...el, size: clamp(el.size * f, 1.5, 60), w: el.w * f, h: el.h * f };
  return { ...el, w: el.w * f, h: el.h * f };
}
const snapRot = (r: number) => {
  const n = ((r % 360) + 360) % 360;
  const near = Math.round(n / 90) * 90;
  return Math.abs(n - near) < 4 ? near % 360 : n;
};

const Stage = memo(function Stage({ strip, selectedId, onSelect, onGestureStart, onCommit, onTapSelected }: {
  strip: Strip; selectedId: string | null; onSelect: (id: string | null) => void; onGestureStart: () => void;
  onCommit: (el: StripElement) => void; onTapSelected: (el: StripElement) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<StripElement | null>(null);
  const [guide, setGuide] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const liveRef = useRef<StripElement | null>(null);
  const recorded = useRef(false); // undo point saved for this gesture
  const setLiveBoth = (el: StripElement | null) => {
    if (el && !recorded.current) {
      recorded.current = true;
      onGestureStart();
    }
    liveRef.current = el;
    setLive(el);
  };
  const shown = live ? { ...strip, els: strip.els.map((e) => (e.id === live.id ? live : e)) } : strip;
  const sel = shown.els.find((e) => e.id === selectedId) ?? null;

  const toMm = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * STRIP_MM.w, y: ((e.clientY - r.top) / r.height) * STRIP_MM.h, scale: r.width / STRIP_MM.w };
  };
  const pair = () => {
    const [a, b] = [...pointers.current.values()];
    return { d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    ref.current?.setPointerCapture(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size === 2 && g && (g.kind === "move" || g.kind === "turn")) {
      const p = pair();
      gesture.current = { kind: "pinch", el: liveRef.current ?? g.el, d0: p.d, a0: p.a, mx: p.mx, my: p.my };
      return;
    }
    if (pointers.current.size > 1) return;
    const { x, y } = toMm(e);
    const target = [...strip.els].reverse().find((el) => hit(el, x, y));
    if (!target) { onSelect(null); return; }
    recorded.current = false;
    gesture.current = { kind: "move", el: target, sx: x, sy: y, moved: false, wasSelected: target.id === selectedId };
    onSelect(target.id);
  }

  function startHandle(e: React.PointerEvent, kind: "turn" | "w" | "h") {
    e.stopPropagation();
    if (!sel) return;
    ref.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    recorded.current = false;
    const r = ref.current!.getBoundingClientRect();
    const k = r.width / STRIP_MM.w;
    if (kind === "turn") {
      const cx = r.left + sel.x * k, cy = r.top + sel.y * k;
      gesture.current = { kind: "turn", el: sel, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx) };
    } else if (sel.kind === "photo") {
      const p = toMm(e);
      gesture.current = { kind: "stretch", el: sel, axis: kind, sx: p.x, sy: p.y };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "move") {
      const { x, y, scale } = toMm(e);
      const dx = x - g.sx, dy = y - g.sy;
      if (!g.moved && Math.hypot(dx * scale, dy * scale) < 4) return;
      g.moved = true;
      let nx = clamp(g.el.x + dx, 0, STRIP_MM.w);
      const snap = Math.abs(nx - STRIP_MM.w / 2) < 1.2;
      if (snap) nx = STRIP_MM.w / 2;
      setGuide(snap);
      setLiveBoth({ ...g.el, x: nx, y: clamp(g.el.y + dy, 0, STRIP_MM.h) });
    } else if (g.kind === "turn") {
      const d = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
      const a = Math.atan2(e.clientY - g.cy, e.clientX - g.cx);
      setLiveBoth({ ...scaled(g.el, d / Math.max(1, g.d0)), rot: snapRot(g.el.rot + ((a - g.a0) * 180) / Math.PI) });
    } else if (g.kind === "stretch") {
      const { x, y } = toMm(e);
      const a = (g.el.rot * Math.PI) / 180;
      const dx = x - g.sx, dy = y - g.sy;
      const along = g.axis === "w" ? dx * Math.cos(a) + dy * Math.sin(a) : -dx * Math.sin(a) + dy * Math.cos(a);
      const size = clamp(g.el[g.axis] + along * 2, 8, g.axis === "w" ? STRIP_MM.w * 1.2 : STRIP_MM.h);
      setLiveBoth({ ...g.el, [g.axis]: size });
    } else if (g.kind === "pinch" && pointers.current.size >= 2) {
      const p = pair();
      const r = ref.current!.getBoundingClientRect();
      const k = r.width / STRIP_MM.w;
      const s = scaled(g.el, p.d / Math.max(1, g.d0));
      setLiveBoth({
        ...s,
        x: clamp(g.el.x + (p.mx - g.mx) / k, 0, STRIP_MM.w),
        y: clamp(g.el.y + (p.my - g.my) / k, 0, STRIP_MM.h),
        rot: snapRot(g.el.rot + ((p.a - g.a0) * 180) / Math.PI),
      });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch" && pointers.current.size > 0) return; // wait for the last finger
    gesture.current = null;
    setGuide(false);
    const result = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (result) onCommit(result);
    else if (g.kind === "move" && !g.moved && g.wasSelected) onTapSelected(g.el);
  }

  return (
    <div
      ref={ref}
      className="relative h-[min(62vh,36rem)] touch-none select-none rounded-sm shadow-lg ring-1 ring-black/10 sm:h-[min(72vh,40rem)]"
      style={{ aspectRatio: `${STRIP_MM.w} / ${STRIP_MM.h}` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-label="Your photo strip"
    >
      <StripCanvas strip={shown} px={680} placeholders className="absolute inset-0 h-full w-full" />
      {guide && <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-accent" />}
      {sel && (
        <div
          className="pointer-events-none absolute border border-dashed border-accent"
          style={{
            left: `${((sel.x - sel.w / 2) / STRIP_MM.w) * 100}%`,
            top: `${((sel.y - sel.h / 2) / STRIP_MM.h) * 100}%`,
            width: `${(sel.w / STRIP_MM.w) * 100}%`,
            height: `${(sel.h / STRIP_MM.h) * 100}%`,
            transform: `rotate(${sel.rot}deg)`,
            boxShadow: "0 0 0 1px rgba(255,255,255,.7)",
          }}
        >
          <button type="button" aria-label="Resize and turn" title="Drag to resize and turn"
            onPointerDown={(e) => startHandle(e, "turn")}
            className="pointer-events-auto absolute -bottom-3.5 -right-3.5 grid h-7 w-7 cursor-nwse-resize place-items-center rounded-full bg-accent text-sm text-white shadow">
            ↻
          </button>
          {sel.kind === "photo" && (
            <>
              <span onPointerDown={(e) => startHandle(e, "w")} title="Drag to change the width"
                className="pointer-events-auto absolute -right-2 top-1/2 h-6 w-3 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-accent bg-white" />
              <span onPointerDown={(e) => startHandle(e, "h")} title="Drag to change the height"
                className="pointer-events-auto absolute -bottom-2 left-1/2 h-3 w-6 -translate-x-1/2 cursor-ns-resize rounded-full border-2 border-accent bg-white" />
            </>
          )}
        </div>
      )}
    </div>
  );
});

/* ───────────── tool panels ───────────── */

function Swatches({ value, onPick, label, none }: { value?: string; onPick: (c: string | undefined) => void; label: string; none?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {none && (
        <button type="button" onClick={() => onPick(undefined)} aria-pressed={!value} title={none}
          className={`h-6 rounded-full border px-2 text-[10px] font-semibold ${!value ? "border-ink" : "border-line"}`}>{none}</button>
      )}
      {PALETTE.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-label={c} aria-pressed={value?.toLowerCase() === c}
          className={`h-6 w-6 rounded-full border ${value?.toLowerCase() === c ? "ring-2 ring-accent ring-offset-1" : "border-black/15"}`} style={{ background: c }} />
      ))}
      <label className="relative grid h-6 w-6 cursor-pointer place-items-center overflow-hidden rounded-full border border-black/15 text-[10px]"
        style={{ background: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)" }} title="Any colour">
        <input type="color" value={value ?? "#000000"} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 opacity-0" aria-label={`${label}: any colour`} />
      </label>
    </div>
  );
}

function SelectedTools({ el, onChange, onPhoto, onDelete, onDuplicate, onReorder, onDone }: {
  el: StripElement; onChange: (fn: (e: StripElement) => StripElement) => void; onPhoto: () => void; onDelete: () => void;
  onDuplicate: () => void; onReorder: (w: "front" | "back") => void; onDone: () => void;
}) {
  const name = el.kind === "photo" ? "Photo frame" : el.kind === "text" ? "Text" : "Sticker";
  const btn = "rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold hover:border-ink";
  return (
    <div className="rounded-xl bg-card p-3 shadow-sm ring-1 ring-accent/40">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{name}</h2>
        <button type="button" onClick={onDone} className="text-xs font-semibold text-ink-soft hover:text-ink">Done</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {el.kind === "photo" && (
          <button type="button" onClick={onPhoto} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper">{el.photo ? "Change / crop photo" : "＋ Add photo"}</button>
        )}
        {el.kind === "sticker" && <button type="button" onClick={() => onChange((e) => (e.kind === "sticker" ? { ...e, flip: !e.flip } : e))} className={btn}>Flip</button>}
        {el.rot !== 0 && <button type="button" onClick={() => onChange((e) => ({ ...e, rot: 0 }))} className={btn}>Straighten</button>}
        <button type="button" onClick={onDuplicate} className={btn}>Duplicate</button>
        <button type="button" onClick={() => onReorder("front")} className={btn}>To front</button>
        <button type="button" onClick={() => onReorder("back")} className={btn}>To back</button>
        <button type="button" onClick={onDelete} className="rounded-full border border-accent/40 bg-white px-2.5 py-1 text-xs font-semibold text-accent">Delete</button>
      </div>
      {el.kind === "sticker" && isRecolourable(el.src) && (
        <div className="mt-2">
          <p className="mb-1 text-xs text-ink-soft">Colour</p>
          <Swatches label="Sticker colour" value={el.c ?? (el.src.startsWith("deco:") ? decorationById(el.src.slice(5))?.c : "#1b1b1b")}
            onPick={(c) => onChange((e) => (e.kind === "sticker" ? { ...e, c } : e))} />
        </div>
      )}
      {el.kind === "photo" && el.photo && <PhotoQuality el={el} />}
      <p className="mt-2 text-[11px] text-ink-soft">Drag to move · drag ↻ (or pinch) to resize and turn{el.kind === "photo" ? " · side dots stretch the frame" : ""}.</p>
    </div>
  );
}

function PhotoQuality({ el }: { el: StripPhoto }) {
  const dpi = photoDpi(el.photo!, el.w, el.h);
  const q = dpiQuality(dpi);
  return <p className={`mt-2 text-xs font-semibold ${q === "Low" ? "text-accent" : "text-[#3f5e41]"}`}>Print quality: {q}{q === "Low" ? " (this photo is small; it may look soft)" : ""}</p>;
}

function PhotosTab({ strip, busy, onAddPhotos, onFilter, onLayout, onFrameStyle, onAddFrame }: {
  strip: Strip; busy: string; onAddPhotos: (f: FileList | null) => void; onFilter: (f: FilterId | undefined) => void; onLayout: (id: LayoutId) => void;
  onFrameStyle: (s: Partial<StripPhoto>) => void; onAddFrame: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const frames = strip.els.filter((e): e is StripPhoto => e.kind === "photo");
  const style = frames[0];
  const filled = frames.filter((f) => f.photo).sort((a, b) => a.y - b.y);
  const common = filled.every((f) => f.photo!.filter === filled[0]?.photo!.filter) ? filled[0]?.photo!.filter : undefined;
  return (
    <div className="space-y-4">
      {filled.length > 0 && (
        <div>
          <h3 className="mb-1 text-xs font-semibold">Filter for every photo on this strip</h3>
          <FilterPicker file={filled[0].photo!.file} value={common} onChange={onFilter} />
          <p className="mt-1 text-[11px] text-ink-soft">To give one photo its own filter, tap it on the strip, then &ldquo;Change / crop photo&rdquo;.</p>
        </div>
      )}
      <div>
        <button type="button" onClick={() => input.current?.click()} disabled={!!busy} className="btn btn-primary w-full !py-2 text-sm disabled:opacity-60">
          {busy || "＋ Add photos"}
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { onAddPhotos(e.target.files); e.target.value = ""; }} />
        <p className="mt-1 text-xs text-ink-soft">Pick several at once: they fill the empty frames from the top. Or tap a frame on the strip.</p>
      </div>
      <div>
        <h3 className="text-xs font-semibold">Layout</h3>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {LAYOUTS.map((l) => (
            <button key={l.id} type="button" onClick={() => onLayout(l.id)} title={l.label} aria-label={l.label}
              className="flex flex-col items-center gap-1 rounded-lg bg-paper-2 p-1.5 text-[10px] leading-tight hover:ring-1 hover:ring-ink">
              <span className="relative block h-14 w-5 bg-white ring-1 ring-line">
                {l.frames.map((f, i) => (
                  <span key={i} className="absolute bg-ink/25" style={{ left: `${((f.x - f.w / 2) / STRIP_MM.w) * 100}%`, top: `${((f.y - f.h / 2) / STRIP_MM.h) * 100}%`, width: `${(f.w / STRIP_MM.w) * 100}%`, height: `${(f.h / STRIP_MM.h) * 100}%` }} />
                ))}
              </span>
              {l.label}
            </button>
          ))}
        </div>
      </div>
      {frames.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold">Frame corners</h3>
          <div className="flex flex-wrap gap-1.5">
            {([["Square", 0], ["Soft", 1.5], ["Round", 4], ["Extra round", 9]] as const).map(([l, r]) => (
              <button key={l} type="button" onClick={() => onFrameStyle({ radius: r, ...(style?.border ? { border: style.border } : {}) })} aria-pressed={style?.radius === r}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style?.radius === r ? "bg-ink text-paper" : "bg-paper-2"}`}>{l}</button>
            ))}
          </div>
          <h3 className="text-xs font-semibold">Frame border</h3>
          <Swatches label="Frame border" none="None" value={style?.border} onPick={(c) => onFrameStyle({ radius: style?.radius ?? 0, ...(c ? { border: c } : {}) })} />
        </div>
      )}
      <button type="button" onClick={onAddFrame} className="text-xs font-semibold text-accent hover:underline">＋ Add another photo frame</button>
    </div>
  );
}

function TemplatesTab({ onPick }: { onPick: (s: Strip) => void }) {
  return (
    <div>
      <p className="text-xs text-ink-soft">Start from a design. Your photos stay; you can change everything after.</p>
      <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onPick(t.strip)} className="w-full rounded-md text-[10px] leading-tight hover:opacity-90" title={t.label}>
              <StripCanvas strip={t.strip} px={70} placeholders className="block w-full rounded-sm shadow ring-1 ring-black/10" />
              <span className="mt-1 block">{t.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Studio background pictures, loaded once per visit. */
let studioBgs: Promise<{ id: string; label: string }[]> | null = null;
const loadStudioBgs = () => {
  studioBgs ??= fetch("/api/backgrounds").then((r) => (r.ok ? r.json() : [])).catch(() => []);
  return studioBgs;
};

const BackgroundTab = memo(function BackgroundTab({ bg, frame, onChange, onFrame }: {
  bg: StripBg; frame?: StripFrame; onChange: (bg: StripBg) => void; onFrame: (f: StripFrame | undefined) => void;
}) {
  const [pictures, setPictures] = useState<{ id: string; label: string }[] | null>(null);
  const [palette, setPalette] = useState(0);
  const [showPics, setShowPics] = useState(24);
  useEffect(() => { loadStudioBgs().then(setPictures); }, []);
  const [, pc, pc2] = PALETTES[palette];
  const colours = (id: PatternId) => (id === "film" ? { c: pc2, c2: pc } : { c: pc, c2: pc2 });
  const c = bg.c;
  const c2 = bg.kind === "pattern" || bg.kind === "gradient" ? bg.c2 : "#ffffff";
  return (
    <div className="space-y-4">
      <div>
        <h3 className="mb-1 text-xs font-semibold">Frames &amp; borders</h3>
        <p className="mb-2 text-[11px] text-ink-soft">Goes on top of any background below.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-1.5">
          <button type="button" onClick={() => onFrame(undefined)} aria-pressed={!frame} title="No frame"
            className={`grid h-16 place-items-center rounded bg-white text-[10px] font-semibold text-ink-soft ${!frame ? "ring-2 ring-accent" : "ring-1 ring-black/15"}`}>
            None
          </button>
          {FRAMES.map((f) => {
            // shown on the background's own colour (patterns and pictures would hide the frame's details)
            const backdrop: StripBg = bg.kind === "solid" || bg.kind === "gradient" ? bg : { kind: "solid", c: bg.kind === "image" ? "#bdb2a5" : bg.c };
            const on = frame?.id === f.id;
            const look: StripFrame = { id: f.id, c: on ? frame.c : frameColour(f.id, bg) };
            return (
              <button key={f.id} type="button" title={f.label} aria-label={`Frame: ${f.label}`} aria-pressed={on}
                onClick={() => onFrame(look)}
                className={`relative h-16 overflow-hidden rounded ${on ? "ring-2 ring-accent" : "ring-1 ring-black/15"}`}>
                {/* the top-left corner, zoomed in, so the frame's details show */}
                <StripCanvas strip={{ bg: backdrop, frame: look, els: [] }} px={120} className="absolute left-0 top-0 block h-auto w-[200%] max-w-none" />
              </button>
            );
          })}
        </div>
        {frame && (
          <div className="mt-2">
            <p className="mb-1 text-xs text-ink-soft">Frame colour</p>
            <Swatches label="Frame colour" value={frame.c} onPick={(v) => v && onFrame({ ...frame, c: v })} />
          </div>
        )}
      </div>
      {pictures && pictures.length > 0 && (
        <div>
          <h3 className="mb-1 text-xs font-semibold">Studio backgrounds</h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-1.5">
            {pictures.slice(0, showPics).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onChange({ kind: "image", id: p.id, c: "#ffffff" })} title={p.label} aria-label={`Background: ${p.label || "picture"}`}
                  className={`block w-full overflow-hidden rounded ${bg.kind === "image" && bg.id === p.id ? "ring-2 ring-accent" : "ring-1 ring-black/15"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={backgroundSrc(p.id, true)} alt="" loading="lazy" className="block h-16 w-full object-cover object-top" />
                </button>
              </li>
            ))}
          </ul>
          {pictures.length > showPics && (
            <button type="button" onClick={() => setShowPics((n) => n + 48)} className="mt-2 w-full rounded-full border border-line bg-white py-1.5 text-xs font-semibold">
              Show more ({pictures.length - showPics})
            </button>
          )}
        </div>
      )}
      <div>
        <h3 className="mb-1 text-xs font-semibold">Patterns</h3>
        <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Pattern colours">
          {PALETTES.map(([name, a, b], i) => (
            <button key={name} type="button" onClick={() => setPalette(i)} aria-pressed={i === palette} title={name}
              className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-[11px] ${i === palette ? "bg-ink text-paper" : "bg-paper-2 text-ink-soft"}`}>
              <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }} />
              {name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-1.5">
          {PATTERNS.map((p) => {
            const col = colours(p.id);
            const on = bg.kind === "pattern" && bg.pattern === p.id && bg.c === col.c && bg.c2 === col.c2;
            return (
              <button key={p.id} type="button" title={p.label} aria-label={`${p.label}, ${PALETTES[palette][0]}`} aria-pressed={on}
                onClick={() => onChange({ kind: "pattern", pattern: p.id, ...col })}
                className={`overflow-hidden rounded ${on ? "ring-2 ring-accent" : "ring-1 ring-black/15"}`}>
                <StripCanvas strip={{ bg: { kind: "pattern", pattern: p.id, ...col }, els: [] }} px={60} className="block h-12 w-full object-cover object-top" style={{ aspectRatio: "auto" }} />
              </button>
            );
          })}
        </div>
        {bg.kind === "pattern" && (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-ink-soft">Your own pattern colour</p>
            <Swatches label="Pattern colour" value={c2} onPick={(v) => v && onChange({ ...bg, c2: v })} />
            <p className="text-xs text-ink-soft">Background behind the pattern</p>
            <Swatches label="Background behind the pattern" value={c} onPick={(v) => v && onChange({ ...bg, c: v })} />
          </div>
        )}
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold">Gradients</h3>
        <div className="flex flex-wrap gap-1.5">
          {GRADIENTS.map(([a, b]) => (
            <button key={a + b} type="button" onClick={() => onChange({ kind: "gradient", c: a, c2: b })} aria-label={`Gradient ${a} to ${b}`}
              className={`h-9 w-5 rounded ring-1 ${bg.kind === "gradient" && bg.c === a && bg.c2 === b ? "ring-2 ring-accent" : "ring-black/15"}`}
              style={{ background: `linear-gradient(${a}, ${b})` }} />
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold">Plain colour</h3>
        <Swatches label="Background colour" value={bg.kind === "solid" ? c : undefined} onPick={(v) => v && onChange({ kind: "solid", c: v })} />
      </div>
    </div>
  );
});

function TextTab({ selected, onAdd, onChange }: {
  selected: StripText | null; onAdd: (t: string, font: FontId, c: string, outline?: string) => void; onChange: (fn: (e: StripText) => StripText) => void;
}) {
  const [text, setText] = useState("");
  const [font, setFont] = useState<FontId>("caveat");
  const [colour, setColour] = useState("#1b1b1b");
  const [outline, setOutline] = useState<string | undefined>(undefined);
  const cur = selected ?? { text, font, c: colour, outline };
  useEffect(() => { loadFonts(FONTS.map((f) => f.id)); }, []);
  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold">
        {selected ? "Edit text" : "Your text"}
        <textarea
          value={cur.text} rows={2} maxLength={MAX_TEXT_LENGTH} placeholder="e.g. besties 2026 ♡"
          onChange={(e) => (selected ? e.target.value.trim() && onChange((t) => ({ ...t, text: e.target.value })) : setText(e.target.value))}
          className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-base font-normal" style={fontStyle(cur.font)}
        />
      </label>
      {!selected && (
        <button type="button" onClick={() => { onAdd(text, font, colour, outline); setText(""); }} disabled={!text.trim()} className="btn btn-primary w-full !py-2 text-sm disabled:opacity-50">
          ＋ Add text
        </button>
      )}
      <div>
        <h3 className="mb-1 text-xs font-semibold">Font</h3>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {FONTS.map((f) => (
            <button key={f.id} type="button" onClick={() => (selected ? onChange((t) => ({ ...t, font: f.id })) : setFont(f.id))} aria-pressed={cur.font === f.id}
              className={`truncate rounded-lg px-2 py-1.5 text-left text-base ${cur.font === f.id ? "bg-ink text-paper" : "bg-paper-2"}`} style={fontStyle(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold">Colour</h3>
        <Swatches label="Text colour" value={cur.c} onPick={(c) => c && (selected ? onChange((t) => ({ ...t, c })) : setColour(c))} />
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold">Outline</h3>
        <Swatches label="Text outline" none="None" value={cur.outline}
          onPick={(c) => (selected ? onChange((t) => { const { outline: _o, ...rest } = t; void _o; return c ? { ...rest, outline: c } : rest; }) : setOutline(c))} />
      </div>
    </div>
  );
}
