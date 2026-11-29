import { backgroundFile } from "@/lib/backgrounds";

/**
 * A background picture (or ?size=thumb for its preview), served from this site's address so the strip
 * designer and the print file can draw it. Pictures never change once uploaded, so browsers and the CDN keep them.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/backgrounds/[id]">) {
  const { id } = await ctx.params;
  const thumb = new URL(request.url).searchParams.get("size") === "thumb";
  const bytes = await backgroundFile(id, thumb).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(bytes as BodyInit, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
