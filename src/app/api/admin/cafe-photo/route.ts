import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/adminGuard";
import { CAFE_PHOTO_MAX_BYTES, finishCafePhotoUpload, removeCafePhoto, startCafePhotoUpload } from "@/lib/cafePhoto";

const denied = () => Response.json({ error: "Please log in again." }, { status: 401 });
const fail = (e: unknown, status = 500) => {
  if (status === 500) console.error(e);
  return Response.json({ error: (e as Error).message || "Something went wrong." }, { status });
};

/**
 * The café photobooth page's picture, uploaded at full size straight to storage.
 * { step: "start", type, bytes } → { id, ext, url } (the browser PUTs the file to url), then { step: "done", id, ext }.
 */
export async function POST(request: Request) {
  if (!(await isAdmin())) return denied();
  const body = (await request.json().catch(() => null)) as { step?: string; type?: string; bytes?: number; id?: string; ext?: string } | null;
  try {
    if (body?.step === "start") {
      if (!(Number(body.bytes) > 0) || Number(body.bytes) > CAFE_PHOTO_MAX_BYTES) return fail(new Error("That picture is too large (60 MB at most)."), 400);
      return Response.json(await startCafePhotoUpload(String(body.type ?? "")));
    }
    if (body?.step === "done") {
      await finishCafePhotoUpload(String(body.id ?? ""), String(body.ext ?? ""));
      revalidatePath("/admin");
      revalidatePath("/cafe");
      return Response.json({ ok: true });
    }
    return fail(new Error("Unknown step."), 400);
  } catch (e) {
    return fail(e);
  }
}

/** Removes the picture (the page then shows a placeholder). */
export async function DELETE() {
  if (!(await isAdmin())) return denied();
  try {
    await removeCafePhoto();
    revalidatePath("/admin");
    revalidatePath("/cafe");
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
