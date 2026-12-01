import { cafePhotoFile } from "@/lib/cafePhoto";

/** The café photobooth page's picture. Each upload gets a new id, so a picture never changes and can be cached for good. */
export async function GET(_request: Request, ctx: RouteContext<"/api/cafe-photo/[id]">) {
  const { id } = await ctx.params;
  const bytes = await cafePhotoFile(id).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(bytes as BodyInit, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
