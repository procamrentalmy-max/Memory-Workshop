// Draws photo strips on a canvas: the same code draws the editor's preview, the thumbnails and the print
// file, so what customers see is exactly what prints. Sizes are in mm; `k` is pixels per mm.
import { photoSrc } from "@/components/PhotoImg";
import { photoPlacement } from "@/lib/printing";
import { decorationById, decorationSvg } from "@/lib/stripDecor";
import { STRIP_MM, backgroundSrc, type FontId, type Strip, type StripBg, type StripElement, type StripText } from "@/lib/strips";
import { canvasFont, loadFonts } from "./fonts";
import { drawPattern } from "./patterns";

/* ───────────── sticker library ───────────── */

export type StickerChunk = { w: number; h: number; items: Record<string, string>; sizes?: Record<string, [number, number]> };
export type StickerIndex = {
  sets: { id: string; label: string; licence: string; recolour?: boolean; groups: { id: string; label: string; count: number }[] }[];
  names: Record<string, string[]>;
};
const chunkCache = new Map<string, Promise<StickerChunk>>();
let indexCache: Promise<StickerIndex> | null = null;

export function loadStickerIndex() {
  indexCache ??= fetch("/stickers/index.json").then((r) => {
    if (!r.ok) throw new Error("Stickers couldn't load.");
    return r.json() as Promise<StickerIndex>;
  });
  indexCache.catch(() => { indexCache = null; });
  return indexCache;
}

export function loadChunk(id: string): Promise<StickerChunk> {
  let p = chunkCache.get(id);
  if (!p) {
    p = fetch(`/stickers/${id}.json`).then((r) => {
      if (!r.ok) throw new Error("Stickers couldn't load.");
      return r.json() as Promise<StickerChunk>;
    });
    p.catch(() => chunkCache.delete(id));
    chunkCache.set(id, p);
  }
  return p;
}

/** Library sets drawn in a single colour that customers can change. */
export const isRecolourable = (src: string) => src.startsWith("ph.") || (src.startsWith("deco:") && decorationById(src.slice(5))?.recolour !== false);

/** Width ÷ height of a sticker. */
export async function stickerAspect(src: string): Promise<number> {
  if (src.startsWith("deco:")) {
    const d = decorationById(src.slice(5));
    return d ? d.w / d.h : 1;
  }
  const [chunkId, name] = src.split(":");
  const chunk = await loadChunk(chunkId);
  const [w, h] = chunk.sizes?.[name] ?? [chunk.w, chunk.h];
  return w / h;
}

/** The sticker as an SVG document, `px` wide. */
export async function stickerSvg(src: string, c: string | undefined, px: number): Promise<string | null> {
  if (src.startsWith("deco:")) {
    const d = decorationById(src.slice(5));
    return d ? decorationSvg(d, c, px) : null;
  }
  const [chunkId, name] = src.split(":");
  const chunk = await loadChunk(chunkId);
  const body = chunk.items[name];
  if (!body) return null;
  const [w, h] = chunk.sizes?.[name] ?? [chunk.w, chunk.h];
  const colour = chunkId.startsWith("ph.") ? ` color="${c ?? "#1b1b1b"}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${px}" height="${Math.round((px * h) / w)}"${colour}>${body}</svg>`;
}

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/* ───────────── image cache ───────────── */

type Img = HTMLImageElement | HTMLCanvasElement;
type Entry = { img: Img | null; ready: boolean; p: Promise<Img | null> };
const images = new Map<string, Entry>();

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image failed"));
    img.src = url;
  });
}

function image(key: string, make: () => Promise<Img | null>, onReady?: () => void): Img | null | undefined {
  let e = images.get(key);
  if (!e) {
    const entry: Entry = { img: null, ready: false, p: make().catch(() => null) };
    entry.p.then((img) => { entry.img = img; entry.ready = true; });
    images.set(key, (e = entry));
    if (images.size > 600) images.delete(images.keys().next().value!); // keep memory in check
  }
  if (!e.ready && onReady) e.p.then(() => onReady());
  return e.ready ? e.img : undefined;
}

/** Sticker images are made at a power-of-two width, so zooming in a little doesn't make a new one. */
const bucket = (px: number) => Math.min(4096, Math.max(64, 2 ** Math.ceil(Math.log2(px))));

function stickerImage(src: string, c: string | undefined, px: number, onReady?: () => void) {
  const w = bucket(px);
  return image(`s|${src}|${c ?? ""}|${w}`, async () => {
    const svg = await stickerSvg(src, c, w);
    return svg ? loadImage(svgDataUrl(svg)) : null;
  }, onReady);
}

/**
 * Loads a customer photo through fetch (photos are served from the storage service on another address), so
 * canvases that draw it can still be saved as the print file.
 */
async function loadPhoto(file: string) {
  const res = await fetch(photoSrc(file));
  if (!res.ok) throw new Error("photo missing");
  const url = URL.createObjectURL(await res.blob());
  try {
    return await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Customer photos: the full original for printing, or a copy at most 1200 px for the screen (fast to redraw while dragging). */
function photoImage(file: string, full: boolean, onReady?: () => void) {
  if (full) return image(`p|${file}`, () => loadPhoto(file), onReady);
  return image(`pv|${file}`, async () => {
    const img = await loadPhoto(file);
    const s = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    if (s === 1) return img;
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }, onReady);
}

/* ───────────── drawing ───────────── */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (r > 0) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
}

/** Studio background pictures (already cut to the strip's size at 400 dpi), served by the site. */
const backgroundImage = (id: string, onReady?: () => void) => image(`bg|${id}`, () => loadImage(backgroundSrc(id)), onReady);

function drawBackground(ctx: CanvasRenderingContext2D, bg: StripBg, k: number, opts: DrawOptions) {
  const W = STRIP_MM.w * k, H = STRIP_MM.h * k;
  if (bg.kind === "gradient") {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bg.c);
    g.addColorStop(1, bg.c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  ctx.fillStyle = bg.c;
  ctx.fillRect(0, 0, W, H);
  if (bg.kind === "pattern") drawPattern(ctx, bg.pattern, bg.c, bg.c2, k);
  if (bg.kind === "image") {
    const img = backgroundImage(bg.id, opts.onAssetLoad);
    if (img) ctx.drawImage(img, 0, 0, W, H);
  }
}

const LINE_HEIGHT = 1.18;
let measureCtx: CanvasRenderingContext2D | null = null;

/** Size of a text element's box, in mm. */
export function measureText(el: Pick<StripText, "text" | "font" | "size" | "outline">): { w: number; h: number } {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  const px = 100;
  const lines = el.text.split("\n");
  if (!measureCtx) return { w: el.size * 4, h: el.size * lines.length };
  measureCtx.font = canvasFont(el.font, px);
  const widest = Math.max(...lines.map((l) => measureCtx!.measureText(l || " ").width));
  const pad = el.outline ? 0.18 : 0.04;
  return { w: ((widest / px) * 1.02 + pad) * el.size, h: (lines.length * LINE_HEIGHT + pad) * el.size };
}

export type DrawOptions = { placeholders?: boolean; onAssetLoad?: () => void; fullPhotos?: boolean };

/** Draws one strip with its top-left corner at the canvas origin. Assets still loading are skipped (onAssetLoad fires when they arrive). */
export function drawStrip(ctx: CanvasRenderingContext2D, strip: Strip, k: number, opts: DrawOptions = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, STRIP_MM.w * k, STRIP_MM.h * k);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  drawBackground(ctx, strip.bg, k, opts);
  for (const el of strip.els) drawElement(ctx, el, k, opts);
  ctx.restore();
}

function drawElement(ctx: CanvasRenderingContext2D, el: StripElement, k: number, opts: DrawOptions) {
  const w = el.w * k, h = el.h * k;
  ctx.save();
  ctx.translate(el.x * k, el.y * k);
  ctx.rotate((el.rot * Math.PI) / 180);
  if (el.kind === "photo") {
    roundRect(ctx, -w / 2, -h / 2, w, h, el.radius * k);
    ctx.save();
    ctx.clip();
    const img = el.photo ? photoImage(el.photo.file, !!opts.fullPhotos, opts.onAssetLoad) : null;
    if (el.photo && img) {
      const pl = photoPlacement(el.photo, el.w, el.h);
      ctx.drawImage(img, -w / 2 + pl.left * k, -h / 2 + pl.top * k, pl.width * k, pl.height * k);
    } else if (opts.placeholders || el.photo) {
      ctx.fillStyle = "rgba(120,110,100,0.18)";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      if (!el.photo) {
        ctx.fillStyle = "rgba(60,50,40,0.55)";
        ctx.font = `600 ${Math.min(w, h) * 0.13}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("＋ photo", 0, 0);
      }
    }
    ctx.restore();
    if (el.border) {
      const bw = 1.1 * k;
      roundRect(ctx, -w / 2 + bw / 2, -h / 2 + bw / 2, w - bw, h - bw, Math.max(0, el.radius * k - bw / 2));
      ctx.lineWidth = bw;
      ctx.strokeStyle = el.border;
      ctx.stroke();
    }
  } else if (el.kind === "sticker") {
    const img = stickerImage(el.src, el.c, w, opts.onAssetLoad);
    if (img) {
      if (el.flip) ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
  } else {
    const px = el.size * k;
    ctx.font = canvasFont(el.font, px);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = el.text.split("\n");
    const lh = px * LINE_HEIGHT;
    lines.forEach((l, i) => {
      const y = (i - (lines.length - 1) / 2) * lh;
      if (el.outline) {
        ctx.lineWidth = px * 0.18;
        ctx.lineJoin = "round";
        ctx.strokeStyle = el.outline;
        ctx.strokeText(l, 0, y);
      }
      ctx.fillStyle = el.c;
      ctx.fillText(l, 0, y);
    });
  }
  ctx.restore();
}

/** Loads every photo, sticker and font a strip needs at this scale (for printing). */
export async function prepareStrip(strip: Strip, k: number) {
  await loadFonts(strip.els.flatMap((e) => (e.kind === "text" ? [e.font as FontId] : [])));
  await Promise.all(
    strip.els.map((el) => {
      if (el.kind === "photo" && el.photo) return new Promise<void>((r) => { if (photoImage(el.photo!.file, true, () => r()) !== undefined) r(); });
      if (el.kind === "sticker") return new Promise<void>((r) => { if (stickerImage(el.src, el.c, el.w * k, () => r()) !== undefined) r(); });
      return null;
    }),
  );
  if (strip.bg.kind === "image") {
    const id = strip.bg.id;
    await new Promise<void>((r) => { if (backgroundImage(id, () => r()) !== undefined) r(); });
    // A picture deleted on the admin page prints as its plain background colour.
  }
  const missing = strip.els.filter((el) => el.kind === "photo" && el.photo && !images.get(`p|${el.photo.file}`)?.img);
  if (missing.length) throw new Error("A photo couldn't be loaded. It may already have been deleted.");
}

/** A strip drawn on its own canvas at `k` pixels per mm, ready to print. */
export async function renderStrip(strip: Strip, k: number): Promise<HTMLCanvasElement> {
  await prepareStrip(strip, k);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(STRIP_MM.w * k);
  canvas.height = Math.round(STRIP_MM.h * k);
  const ctx = canvas.getContext("2d")!;
  drawStrip(ctx, strip, k, { fullPhotos: true });
  return canvas;
}
