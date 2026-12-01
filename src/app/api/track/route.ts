import { cookies } from "next/headers";
import { ADMIN_COOKIE, readAdminToken } from "@/lib/adminAuth";
import { db } from "@/lib/supabase";

// Visitor counting. Each page opened sends { visitor, path }. "visitor" is a random id kept in that browser,
// not a name or account; the country comes from Vercel's own lookup (x-vercel-ip-country). No IP address is stored.
// Not counted: staff pages, anyone logged in as admin or staff, automated test browsers and search-engine bots,
// and anything but the live site (so tests on a computer never count).
const SKIP = /^\/(admin|admin-login|worker|api)(\/|$)/;
const ROBOT = /HeadlessChrome|Playwright|Puppeteer|Lighthouse|bot\b|crawler|spider|preview|curl|wget|python|node-fetch|undici/i;

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV !== "production" && process.env.TRACK_ANYWHERE !== "1") return new Response(null, { status: 204 });
  if (ROBOT.test(request.headers.get("user-agent") ?? "")) return new Response(null, { status: 204 });
  if (await readAdminToken((await cookies()).get(ADMIN_COOKIE)?.value)) return new Response(null, { status: 204 });
  const body = (await request.json().catch(() => null)) as { visitor?: unknown; path?: unknown } | null;
  const visitor = String(body?.visitor ?? "");
  const path = String(body?.path ?? "").split("?")[0].slice(0, 200);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(visitor) || !path.startsWith("/") || SKIP.test(path)) return new Response(null, { status: 204 });
  // Pages with a code in the address (NFC tags) count as one page.
  const page = path.replace(/^\/v\/[^/]+/, "/v/[tag]").replace(/^\/worker\/checkin\/.+/, "/worker/checkin");
  const country = (request.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  await db().from("site_visits").insert({ visitor, path: page, country: /^[A-Z]{2}$/.test(country) ? country : null })
    .then(({ error }) => error && console.error("track", error.message));
  return new Response(null, { status: 204 });
}
