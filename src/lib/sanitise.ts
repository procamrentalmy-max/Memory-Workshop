// Rebuilds customer data that comes from the browser using trusted values only (server side).
import { MAX_COLLAGE_NODES, type CollageNode, type Orientation } from "./collage";
import { MAX_FREE_POINTS, MAX_SHAPES, SHAPE_KIND_IDS, fitOnPage, type PhotoShape, type Pt, type ShapeKind } from "./shapes";
import {
  BG_ID_RE, FONT_IDS, FRAME_IDS, MAX_STRIP_ELEMENTS, MAX_TEXT_LENGTH, PATTERN_IDS, STICKER_SRC_RE, STRIPS_PER_SHEET, STRIP_MM, isColour,
  type FontId, type FrameId, type PatternId, type Strip, type StripBg, type StripElement,
} from "./strips";
import { FILTER_IDS, type FilterId } from "./filters";
import { PHOTO_FILE_RE, type OrderPage, type PhotoFill } from "./types";

export const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
/** A customer photo placed in a frame, or null if it isn't valid. */
export function cleanFill(raw: unknown): PhotoFill | null {
  const f = raw as Partial<PhotoFill> | null;
  if (!f || typeof f.file !== "string" || !PHOTO_FILE_RE.test(f.file)) return null;
  // Full-size originals: up to 20000 px a side (the same limit as /api/photos/confirm).
  const w = Math.round(num(f.w, 0, 20000));
  const h = Math.round(num(f.h, 0, 20000));
  if (!w || !h) return null;
  const filter = typeof f.filter === "string" && FILTER_IDS.includes(f.filter) ? { filter: f.filter as FilterId } : {};
  return { file: f.file, w, h, zoom: num(f.zoom, 1, 4), x: num(f.x, 0, 100), y: num(f.y, 0, 100), ...filter };
}

/** Rebuilds a collage layout from trusted values only (bounded size and depth). */
function cleanCollageNode(raw: unknown, depth: number, budget: { count: number }): CollageNode | null {
  const n = raw as Record<string, unknown> | null;
  if (!n || typeof n !== "object" || depth > 10 || ++budget.count > MAX_COLLAGE_NODES) return null;
  const id = String(n.id ?? "").slice(0, 20) || "n";
  if (n.kind === "leaf") {
    const photo = cleanFill(n.photo);
    return { id, kind: "leaf", ...(photo ? { photo } : {}) };
  }
  if (n.kind === "split" && (n.dir === "v" || n.dir === "h")) {
    const a = cleanCollageNode(n.a, depth + 1, budget);
    const b = cleanCollageNode(n.b, depth + 1, budget);
    if (!a || !b) return null;
    return { id, kind: "split", dir: n.dir, at: num(n.at, 3, 97), a, b };
  }
  return null;
}

/** Rebuilds the shapes on a photo shapes sheet; shapes without a photo aren't printed, so they're dropped. */
function cleanShapes(raw: unknown, orientation: Orientation): PhotoShape[] {
  const out: PhotoShape[] = [];
  for (const r of Array.isArray(raw) ? raw.slice(0, MAX_SHAPES) : []) {
    const s = r as Record<string, unknown> | null;
    const photo = cleanFill(s?.photo);
    if (!s || !photo || !SHAPE_KIND_IDS.includes(s.kind as ShapeKind)) continue;
    const kind = s.kind as ShapeKind;
    let points: Pt[] | undefined;
    if (kind === "free") {
      const pts = Array.isArray(s.points) ? s.points.slice(0, MAX_FREE_POINTS) : [];
      points = pts.filter((p): p is [unknown, unknown] => Array.isArray(p) && p.length === 2).map(([x, y]) => [num(x, 0, 100), num(y, 0, 100)] as Pt);
      if (points.length < 3) continue;
    }
    const box = fitOnPage({ x: num(s.x, 0, 100), y: num(s.y, 0, 100), w: num(s.w, 0, 100), h: num(s.h, 0, 100) }, orientation);
    out.push({ id: String(s.id ?? "").slice(0, 20) || "s", kind, ...box, ...(points ? { points } : {}), photo });
  }
  return out;
}

const colour = (v: unknown, fallback: string) => (isColour(v) ? v.toLowerCase() : fallback);

function cleanBg(raw: unknown): StripBg {
  const b = raw as Record<string, unknown> | null;
  if (b?.kind === "gradient") return { kind: "gradient", c: colour(b.c, "#ffffff"), c2: colour(b.c2, "#ffffff") };
  if (b?.kind === "image" && typeof b.id === "string" && BG_ID_RE.test(b.id)) return { kind: "image", id: b.id, c: colour(b.c, "#ffffff") };
  if (b?.kind === "pattern" && PATTERN_IDS.includes(b.pattern as PatternId)) {
    return { kind: "pattern", pattern: b.pattern as PatternId, c: colour(b.c, "#ffffff"), c2: colour(b.c2, "#000000") };
  }
  return { kind: "solid", c: colour(b?.c, "#ffffff") };
}

/** One element on a strip, or null if it isn't valid. Positions are kept on (or just off) the strip. */
function cleanStripElement(raw: unknown, i: number): StripElement | null {
  const e = raw as Record<string, unknown> | null;
  if (!e || typeof e !== "object") return null;
  const id = String(e.id ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 20) || `e${i}`;
  const base = {
    id, x: num(e.x, 0, STRIP_MM.w), y: num(e.y, 0, STRIP_MM.h), w: num(e.w, 1, 200), h: num(e.h, 1, 200), rot: num(e.rot, -360, 360),
  };
  if (e.kind === "photo") {
    const photo = cleanFill(e.photo);
    return { kind: "photo", ...base, radius: num(e.radius, 0, 100), ...(isColour(e.border) ? { border: e.border.toLowerCase() } : {}), ...(photo ? { photo } : {}) };
  }
  if (e.kind === "sticker" && typeof e.src === "string" && STICKER_SRC_RE.test(e.src)) {
    return { kind: "sticker", ...base, src: e.src, ...(isColour(e.c) ? { c: e.c.toLowerCase() } : {}), ...(e.flip === true ? { flip: true } : {}) };
  }
  if (e.kind === "text" && typeof e.text === "string") {
    const text = e.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").split("\n").slice(0, 4).join("\n").slice(0, MAX_TEXT_LENGTH).trim();
    if (!text) return null;
    const font = (FONT_IDS.includes(String(e.font)) ? e.font : "caveat") as FontId;
    return { kind: "text", ...base, text, font, c: colour(e.c, "#1b1b1b"), size: num(e.size, 1, 60), ...(isColour(e.outline) ? { outline: e.outline.toLowerCase() } : {}) };
  }
  return null;
}

/** A photo strips sheet: always four strips; empty frames are kept (they print as background). */
function cleanStrips(raw: unknown): Strip[] | null {
  const list = Array.isArray(raw) ? raw.slice(0, STRIPS_PER_SHEET) : [];
  if (list.length !== STRIPS_PER_SHEET) return null;
  return list.map((s) => {
    const st = s as { bg?: unknown; frame?: { id?: unknown; c?: unknown }; els?: unknown } | null;
    const els = (Array.isArray(st?.els) ? st.els.slice(0, MAX_STRIP_ELEMENTS) : []).flatMap((e, i) => cleanStripElement(e, i) ?? []);
    const f = st?.frame;
    const frame = f && FRAME_IDS.includes(String(f.id)) ? { frame: { id: f.id as FrameId, c: colour(f.c, "#ffffff") } } : {};
    return { bg: cleanBg(st?.bg), ...frame, els };
  });
}

/** A photo collage, photo shapes or photo strips page, rebuilt from trusted values; null if it isn't valid or has no photos. */
export function cleanPhotoPage(raw: unknown, id: string): OrderPage | null {
  const p = raw as { kind?: unknown; collage?: { orientation?: unknown; root?: unknown }; sheet?: { orientation?: unknown; shapes?: unknown; strips?: unknown } } | null;
  if (p?.kind === "collage") {
    const root = cleanCollageNode(p.collage?.root, 0, { count: 0 });
    const orientation = p.collage?.orientation === "landscape" ? "landscape" : "portrait";
    return root ? { kind: "collage", id, collage: { orientation, root } } : null;
  }
  if (p?.kind === "shapes") {
    const orientation = p.sheet?.orientation === "landscape" ? "landscape" : "portrait";
    const shapes = cleanShapes(p.sheet?.shapes, orientation);
    return shapes.length ? { kind: "shapes", id, sheet: { orientation, shapes } } : null;
  }
  if (p?.kind === "stickers") {
    const s = raw as { size?: unknown; photo?: unknown };
    const photo = cleanFill(s.photo);
    return photo ? { kind: "stickers", id, size: s.size === "a4" ? "a4" : "a5", photo: { ...photo, zoom: 1, x: 50, y: 50 } } : null;
  }
  if (p?.kind === "strips") {
    const strips = cleanStrips((p.sheet as { strips?: unknown } | undefined)?.strips);
    const hasPhoto = strips?.some((s) => s.els.some((e) => e.kind === "photo" && e.photo));
    return strips && hasPhoto ? { kind: "strips", id, sheet: { strips } } : null;
  }
  return null;
}
