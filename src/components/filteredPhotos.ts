// Customer photos with a filter on, for the screen and for printing. Photos are fetched (they're served from
// the storage service on another address), so canvases that draw them can still be saved as print files.
import type { FilterId } from "@/lib/filters";
import { photoSrc } from "./photoSource";
import { filtered } from "./photoFilters";

const SCREEN_PX = 1200; // long side of the copy shown on screen

const originals = new Map<string, Promise<HTMLImageElement>>();
const screens = new Map<string, Promise<HTMLCanvasElement>>();
const urls = new Map<string, Promise<string>>();

function decode(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("A photo couldn't be loaded."));
    img.src = url;
  });
}

/** The full-size photo. */
export function originalPhoto(file: string): Promise<HTMLImageElement> {
  let p = originals.get(file);
  if (!p) {
    p = (async () => {
      const res = await fetch(photoSrc(file));
      if (!res.ok) throw new Error("A photo couldn't be loaded. It may already have been deleted.");
      const url = URL.createObjectURL(await res.blob());
      try {
        return await decode(url);
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    })();
    p.catch(() => originals.delete(file));
    originals.set(file, p);
    if (originals.size > 40) originals.delete(originals.keys().next().value!);
  }
  return p;
}

const fit = (w: number, h: number, max: number) => {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
};

/** The photo at screen size (at most 1200 px), with the filter on if there is one. */
export function screenPhoto(file: string, filter?: FilterId): Promise<HTMLCanvasElement> {
  const key = `${file}|${filter ?? ""}`;
  let p = screens.get(key);
  if (!p) {
    p = originalPhoto(file).then((img) => {
      const { w, h } = fit(img.naturalWidth, img.naturalHeight, SCREEN_PX);
      if (filter) return filtered(img, w, h, filter);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      return c;
    });
    p.catch(() => screens.delete(key));
    screens.set(key, p);
    if (screens.size > 80) screens.delete(screens.keys().next().value!);
  }
  return p;
}

/** A link to the filtered screen copy, for <img> tags. */
export function filteredPhotoUrl(file: string, filter: FilterId): Promise<string> {
  const key = `${file}|${filter}`;
  let p = urls.get(key);
  if (!p) {
    p = screenPhoto(file, filter).then(
      (c) => new Promise<string>((resolve, reject) => c.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("no image"))), "image/jpeg", 0.9)),
    );
    p.catch(() => urls.delete(key));
    urls.set(key, p);
  }
  return p;
}

/** The full-size photo with the filter on, for printing (not kept: these are large). */
export async function printPhoto(file: string, filter: FilterId): Promise<HTMLCanvasElement> {
  const img = await originalPhoto(file);
  return filtered(img, img.naturalWidth, img.naturalHeight, filter);
}
