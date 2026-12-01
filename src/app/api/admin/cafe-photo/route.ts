import { revalidatePath } from "next/cache";
import { isAdminAuthorized } from "@/lib/adminAuth";
import { removeCafePhoto, setCafePhoto } from "@/lib/cafePhoto";
import { readJpegInfo } from "@/lib/jpeg";

const MAX_BYTES = 4 * 1024 * 1024; // the live site (Vercel) refuses uploads above 4.5 MB

const denied = () => Response.json({ error: "Not authorised" }, { status: 401 });
const fail = (e: unknown) => {
  console.error(e);
  return Response.json({ error: (e as Error).message || "Something went wrong." }, { status: 500 });
};

/** Replaces the picture on the café photobooth page. The admin page has already made it a JPEG of at most 2000 px. */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return denied();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Please choose a picture." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "That picture is too large. Please try another one." }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!readJpegInfo(bytes)) return Response.json({ error: "The picture isn't a JPEG." }, { status: 400 });
  try {
    const id = await setCafePhoto(bytes);
    revalidatePath("/admin");
    revalidatePath("/cafe");
    return Response.json({ ok: true, id });
  } catch (e) {
    return fail(e);
  }
}

/** Removes the picture (the page then shows a placeholder). */
export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return denied();
  try {
    await removeCafePhoto();
    revalidatePath("/admin");
    revalidatePath("/cafe");
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
