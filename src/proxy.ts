import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, cookieOptions } from "@/lib/accountCookie";
import { ADMIN_COOKIE, adminAllowed, staffAllowed } from "@/lib/adminAuth";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Customers stay logged in: each visit to their page renews the login cookie for another 400 days.
  if (path === "/me") {
    const res = NextResponse.next();
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (token) res.cookies.set(SESSION_COOKIE, token, cookieOptions());
    return res;
  }

  const auth = request.headers.get("authorization");
  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
  const worker = path.startsWith("/worker");
  if (await (worker ? staffAllowed(auth, cookie) : adminAllowed(auth, cookie))) return NextResponse.next();
  // Pages go to the login page; the admin API answers "not authorised".
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const login = new URL("/admin-login", request.url);
  login.searchParams.set("next", path + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/worker/:path*", "/me"],
};
