// Cut-outs for the sticker maker: masks, brush fixes, trimming and the white sticker outline. All on canvases.
import type { Mask } from "./segment";

export const WORK_PX = 1200; // pictures are cut out at up to this size (plenty for stickers up to ~10 cm)

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const ctx = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

/** A photo from the customer's device, the right way up, at most WORK_PX on its long side. */
export async function photoCanvas(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  const s = Math.min(1, WORK_PX / Math.max(bmp.width, bmp.height));
  const c = canvas(bmp.width * s, bmp.height * s);
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** A mask the size of the picture: alpha 255 = keep. Soft at the edges so cut-outs don't look jagged. */
export function maskFrom(m: Mask, w: number, h: number): HTMLCanvasElement {
  const small = canvas(m.w, m.h);
  const sx = ctx(small);
  const img = sx.createImageData(m.w, m.h);
  for (let i = 0; i < m.data.length; i++) img.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, m.data[i])) * 255);
  sx.putImageData(img, 0, 0);
  const out = canvas(w, h);
  const ox = ctx(out);
  ox.imageSmoothingQuality = "high";
  ox.drawImage(small, 0, 0, w, h);
  const d = ox.getImageData(0, 0, w, h);
  for (let i = 3; i < d.data.length; i += 4) {
    const v = d.data[i] / 255;
    const t = Math.min(1, Math.max(0, (v - 0.35) / 0.3));
    d.data[i] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  ox.putImageData(d, 0, 0);
  return out;
}

/** Keep everything (the whole photo as a sticker). */
export function fullMask(w: number, h: number) {
  const c = canvas(w, h);
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.beginPath();
  x.roundRect(0, 0, w, h, Math.min(w, h) * 0.06);
  x.fill();
  return c;
}

/** Paints on the mask: erase (cut away) or restore (bring back), with a soft round brush. */
export function brush(mask: HTMLCanvasElement, x: number, y: number, r: number, erase: boolean) {
  const m = mask.getContext("2d")!;
  const g = m.createRadialGradient(x, y, r * 0.6, x, y, r);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  m.save();
  m.globalCompositeOperation = erase ? "destination-out" : "source-over";
  m.fillStyle = g;
  m.beginPath();
  m.arc(x, y, r, 0, Math.PI * 2);
  m.fill();
  m.restore();
}

/** The photo with the mask applied (see-through where cut away). */
export function applyMask(photo: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const c = canvas(photo.width, photo.height);
  const x = c.getContext("2d")!;
  x.drawImage(photo, 0, 0);
  x.globalCompositeOperation = "destination-in";
  x.drawImage(mask, 0, 0);
  return c;
}

/** Crops away the empty, see-through border. Null if nothing is left. */
export function trim(c: HTMLCanvasElement): HTMLCanvasElement | null {
  const d = ctx(c).getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const out = canvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** The cut-out filled with one colour (its shape). */
function silhouette(c: HTMLCanvasElement, colour: string) {
  const s = canvas(c.width, c.height);
  const x = s.getContext("2d")!;
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = colour;
  x.fillRect(0, 0, s.width, s.height);
  return s;
}

/** Draws `shape` grown by `r` px in every direction, at (ox, oy). */
function grown(target: CanvasRenderingContext2D, shape: HTMLCanvasElement, ox: number, oy: number, r: number) {
  if (r <= 0) return void target.drawImage(shape, ox, oy);
  const steps = Math.max(16, Math.min(48, Math.round(r * 1.5)));
  for (const k of [0.35, 0.7, 1]) {
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      target.drawImage(shape, ox + Math.cos(a) * r * k, oy + Math.sin(a) * r * k);
    }
  }
}

export type OutlineStyle = { width: number; colour: string; cutLine: boolean }; // width: share of the sticker's long side

/** The sticker: the cut-out with a solid outline around it and (optionally) a thin grey line to cut along. */
export function outlined(cut: HTMLCanvasElement, o: OutlineStyle): HTMLCanvasElement {
  const r = Math.round(Math.max(cut.width, cut.height) * o.width);
  const line = o.cutLine ? Math.max(2, Math.round(Math.max(cut.width, cut.height) * 0.006)) : 0;
  const pad = r + line + 2;
  const out = canvas(cut.width + pad * 2, cut.height + pad * 2);
  const x = out.getContext("2d")!;
  if (line) grown(x, silhouette(cut, "#b9b9b9"), pad, pad, r + line);
  if (r) grown(x, silhouette(cut, o.colour), pad, pad, r);
  x.drawImage(cut, pad, pad);
  return out;
}

/** A canvas as a PNG link for <img> tags. */
export const pngUrl = (c: HTMLCanvasElement) =>
  new Promise<string>((resolve, reject) => c.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("no image"))), "image/png"));
