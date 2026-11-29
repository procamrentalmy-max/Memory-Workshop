import { revalidatePath } from "next/cache";
import { isAdminAuthorized } from "@/lib/adminAuth";
import { addBackground, deleteBackground, renameBackground, setBackgroundHidden } from "@/lib/backgrounds";
import { readJpegInfo } from "@/lib/jpeg";
import { BG_ID_RE, BG_PX } from "@/lib/strips";

const MAX_BYTES = 4 * 1024 * 1024; // the live site (Vercel) refuses uploads above 4.5 MB in all

const denied = () => Response.json({ error: "Not authorised" }, { status: 401 });
const fail = (e: unknown) => {
  console.error(e);
  return Response.json({ error: (e as Error).message || "Something went wrong." }, { status: 500 });
};

/** Adds a background picture: the admin page has already cut it to the strip's size (a JPEG at 400 dpi) and made a preview. */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return denied();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const thumb = form?.get("thumb");
  if (!(file instanceof File) || !(thumb instanceof File)) return Response.json({ error: "Please choose a picture." }, { status: 400 });
  if (file.size + thumb.size > MAX_BYTES) return Response.json({ error: "That picture is too large. Please try again." }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = readJpegInfo(bytes);
  if (!info || info.width !== BG_PX.w || info.height !== BG_PX.h) {
    return Response.json({ error: `The picture must be cut to ${BG_PX.w} × ${BG_PX.h} pixels first.` }, { status: 400 });
  }
  const small = new Uint8Array(await thumb.arrayBuffer());
  if (!readJpegInfo(small)) return Response.json({ error: "The preview isn't a JPEG." }, { status: 400 });
  const label = String(form?.get("label") ?? "").trim().slice(0, 60);
  try {
    const id = crypto.randomUUID();
    await addBackground(id, label, bytes, small);
    revalidatePath("/admin");
    return Response.json({ ok: true, id });
  } catch (e) {
    return fail(e);
  }
}

/** Shows or hides a background in the strip designer, or renames it. Body: { id, hidden?, label? }. */
export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return denied();
  const body = (await request.json().catch(() => null)) as { id?: unknown; hidden?: unknown; label?: unknown } | null;
  const id = String(body?.id ?? "");
  if (!BG_ID_RE.test(id)) return Response.json({ error: "Unknown background." }, { status: 400 });
  try {
    if (typeof body?.hidden === "boolean") await setBackgroundHidden(id, body.hidden);
    if (typeof body?.label === "string") await renameBackground(id, body.label.trim());
    revalidatePath("/admin");
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

/** Deletes a background for good. Body: { id }. Strips already designed with it print without it. */
export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return denied();
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = String(body?.id ?? "");
  if (!BG_ID_RE.test(id)) return Response.json({ error: "Unknown background." }, { status: 400 });
  try {
    await deleteBackground(id);
    revalidatePath("/admin");
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
