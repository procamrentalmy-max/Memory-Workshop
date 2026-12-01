// The picture on the café photobooth page (/cafe), uploaded on the admin page at full size, straight from the
// browser to Cloudflare R2 (not Supabase, and not through the website, which can't take files over 4.5 MB).
// Each upload gets a new name; a tiny note in R2 says which one is current.
import { tagStorage } from "./tagStorage";

const POINTER = "site/cafe-photo.json";
export const CAFE_PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
};
export const CAFE_PHOTO_MAX_BYTES = 60 * 1024 * 1024;
const ID_RE = /^[0-9a-f-]{36}$/;
const photoKey = (id: string, ext: string) => `site/cafe-photo-${id}.${ext}`;

function storage() {
  const s = tagStorage();
  if (!s) throw new Error("File storage (Cloudflare R2) isn't set up yet.");
  return s;
}

type Pointer = { id: string; ext: string };

async function readPointer(): Promise<Pointer | null> {
  const s = tagStorage();
  if (!s) return null;
  const raw = await s.get(POINTER).catch(() => null);
  if (!raw) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(raw)) as Partial<Pointer>;
    const ext = p.ext ?? "jpg";
    return p.id && ID_RE.test(p.id) && Object.values(CAFE_PHOTO_TYPES).includes(ext) ? { id: p.id, ext } : null;
  } catch {
    return null;
  }
}

/** Where the current picture loads from, or null if none has been uploaded. */
export async function currentCafePhoto(): Promise<string | null> {
  const p = await readPointer();
  return p ? storage().publicUrl(photoKey(p.id, p.ext)) : null;
}

/** Step 1: a one-time link the admin's browser uploads the original picture to. */
export async function startCafePhotoUpload(type: string) {
  const ext = CAFE_PHOTO_TYPES[type];
  if (!ext) throw new Error("Please choose a JPG, PNG, WebP, GIF or AVIF picture.");
  const id = crypto.randomUUID();
  return { id, ext, url: await storage().uploadUrl(photoKey(id, ext)) };
}

/** Step 2: once uploaded, make it the page's picture (and delete the old one). */
export async function finishCafePhotoUpload(id: string, ext: string) {
  if (!ID_RE.test(id) || !Object.values(CAFE_PHOTO_TYPES).includes(ext)) throw new Error("Unknown upload.");
  const s = storage();
  const size = await s.size(photoKey(id, ext));
  if (!size) throw new Error("The picture didn't arrive. Please try again.");
  if (size > CAFE_PHOTO_MAX_BYTES) {
    await s.remove([photoKey(id, ext)]).catch(() => {});
    throw new Error("That picture is too large.");
  }
  const previous = await readPointer();
  await s.put(POINTER, new TextEncoder().encode(JSON.stringify({ id, ext })), "application/json");
  if (previous && previous.id !== id) await s.remove([photoKey(previous.id, previous.ext)]).catch(() => {});
}

export async function removeCafePhoto() {
  const s = storage();
  const previous = await readPointer();
  await s.remove([POINTER, ...(previous ? [photoKey(previous.id, previous.ext)] : [])]);
}
