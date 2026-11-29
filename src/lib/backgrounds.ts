// Studio background pictures for photo strips: uploaded on the admin page, already cut to the strip's size.
// The list is in the database; the pictures are in Cloudflare R2 (see tagStorage.ts).
import { db } from "./supabase";
import { BG_ID_RE } from "./strips";
import { tagStorage } from "./tagStorage";

export type StripBackground = { id: string; label: string; hidden: boolean; createdAt: string };

export const bgKey = (id: string, thumb = false) => `backgrounds/${id}${thumb ? "-thumb" : ""}.jpg`;

function storage() {
  const s = tagStorage();
  if (!s) throw new Error("File storage (Cloudflare R2) isn't set up yet.");
  return s;
}

export async function listBackgrounds({ includeHidden = false } = {}): Promise<StripBackground[]> {
  let q = db().from("strip_backgrounds").select("id,label,hidden,created_at").order("created_at", { ascending: false }).limit(500);
  if (!includeHidden) q = q.eq("hidden", false);
  const { data, error } = await q;
  if (error) throw new Error(`Could not load the backgrounds: ${error.message}`);
  return (data ?? []).map((r) => ({ id: r.id, label: r.label, hidden: r.hidden, createdAt: r.created_at }));
}

export async function addBackground(id: string, label: string, picture: Uint8Array, thumb: Uint8Array) {
  if (!BG_ID_RE.test(id)) throw new Error("Bad background id.");
  const s = storage();
  await s.put(bgKey(id), picture, "image/jpeg");
  await s.put(bgKey(id, true), thumb, "image/jpeg");
  const { error } = await db().from("strip_backgrounds").insert({ id, label: label.slice(0, 60) });
  if (error) {
    await s.remove([bgKey(id), bgKey(id, true)]).catch(() => {});
    throw new Error(`Could not save the background: ${error.message}`);
  }
}

export async function setBackgroundHidden(id: string, hidden: boolean) {
  const { error } = await db().from("strip_backgrounds").update({ hidden }).eq("id", id);
  if (error) throw new Error(`Could not update the background: ${error.message}`);
}

export async function renameBackground(id: string, label: string) {
  const { error } = await db().from("strip_backgrounds").update({ label: label.slice(0, 60) }).eq("id", id);
  if (error) throw new Error(`Could not rename the background: ${error.message}`);
}

export async function deleteBackground(id: string) {
  const { error } = await db().from("strip_backgrounds").delete().eq("id", id);
  if (error) throw new Error(`Could not delete the background: ${error.message}`);
  await storage().remove([bgKey(id), bgKey(id, true)]);
}

/** The picture's bytes (or its small preview), or null. */
export async function backgroundFile(id: string, thumb: boolean) {
  if (!BG_ID_RE.test(id)) return null;
  return storage().get(bgKey(id, thumb));
}
