// The picture on the café photobooth page (/cafe), uploaded on the admin page. Stored in Cloudflare R2 (not Supabase):
// the picture under a new name each time, plus a tiny note saying which one is current.
import { tagStorage } from "./tagStorage";

const POINTER = "site/cafe-photo.json";
const photoKey = (id: string) => `site/cafe-photo-${id}.jpg`;
export const CAFE_PHOTO_ID_RE = /^[0-9a-f-]{36}$/;

function storage() {
  const s = tagStorage();
  if (!s) throw new Error("File storage (Cloudflare R2) isn't set up yet.");
  return s;
}

/** The current picture's id, or null if none has been uploaded. */
export async function currentCafePhoto(): Promise<string | null> {
  const s = tagStorage();
  if (!s) return null;
  const raw = await s.get(POINTER).catch(() => null);
  if (!raw) return null;
  try {
    const id = String((JSON.parse(new TextDecoder().decode(raw)) as { id?: unknown }).id ?? "");
    return CAFE_PHOTO_ID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

export async function setCafePhoto(bytes: Uint8Array): Promise<string> {
  const s = storage();
  const previous = await currentCafePhoto();
  const id = crypto.randomUUID();
  await s.put(photoKey(id), bytes, "image/jpeg");
  await s.put(POINTER, new TextEncoder().encode(JSON.stringify({ id })), "application/json");
  if (previous) await s.remove([photoKey(previous)]).catch(() => {});
  return id;
}

export async function removeCafePhoto() {
  const s = storage();
  const previous = await currentCafePhoto();
  await s.remove([POINTER, ...(previous ? [photoKey(previous)] : [])]);
}

export async function cafePhotoFile(id: string) {
  if (!CAFE_PHOTO_ID_RE.test(id)) return null;
  return storage().get(photoKey(id));
}
