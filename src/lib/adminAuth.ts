// Who may open the admin area and the worker page.
//
// 1. Admin accounts (table admin_accounts) log in on /admin-login and get a signed cookie. "Stay logged in"
//    keeps it for 400 days; otherwise it lasts until the browser closes (and at most 12 hours).
// 2. Still accepted: HTTP Basic Auth with ADMIN_PASSWORD (admin + worker) or WORKER_PASSWORD (worker page only).
// The same password typed on the login page also works (any username), so nobody is locked out.
// This file has no Node-only imports: the proxy uses it too.

export const ADMIN_COOKIE = "mw_admin";
export const ADMIN_STAY_DAYS = 400;
const SHORT_HOURS = 12;

export type StaffRole = "admin" | "staff";

/** Basic Auth: the admin password. */
export function isAdminAuthorized(authHeader: string | null): boolean {
  return passwordMatches(authHeader, process.env.ADMIN_PASSWORD);
}

/** Basic Auth: the staff password or the admin password. */
export function isStaffAuthorized(authHeader: string | null): boolean {
  return passwordMatches(authHeader, process.env.WORKER_PASSWORD) || passwordMatches(authHeader, process.env.ADMIN_PASSWORD);
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function passwordMatches(authHeader: string | null, password: string | undefined): boolean {
  if (!password || !authHeader?.startsWith("Basic ")) return false;
  try {
    const decoded = atob(authHeader.slice(6));
    return sameText(decoded.slice(decoded.indexOf(":") + 1), password);
  } catch {
    return false;
  }
}

/** The plain passwords from the settings, if one matches (for the login page's fallback). */
export function envPasswordRole(password: string): StaffRole | null {
  if (process.env.ADMIN_PASSWORD && sameText(password, process.env.ADMIN_PASSWORD)) return "admin";
  if (process.env.WORKER_PASSWORD && sameText(password, process.env.WORKER_PASSWORD)) return "staff";
  return null;
}

/* ── the login cookie: role.user.expiry.signature ── */

const secret = () => process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SECRET_KEY || "";
const b64url = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function sign(text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`admin-login:${secret()}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}

/** A new login token, and how long the cookie should last (undefined = until the browser closes). */
export async function makeAdminToken(role: StaffRole, user: string, stay: boolean) {
  if (!secret()) throw new Error("Login isn't set up (no secret key).");
  const expires = Date.now() + (stay ? ADMIN_STAY_DAYS * 24 : SHORT_HOURS) * 3600_000;
  const body = `${role}.${encodeURIComponent(user)}.${expires}`;
  return { token: `${body}.${await sign(body)}`, maxAge: stay ? ADMIN_STAY_DAYS * 24 * 3600 : undefined };
}

/** Who a login token belongs to, or null if it's missing, forged or expired. */
export async function readAdminToken(token: string | undefined): Promise<{ role: StaffRole; user: string } | null> {
  if (!token || !secret()) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [role, user, expires, sig] = parts;
  if ((role !== "admin" && role !== "staff") || !(Number(expires) > Date.now())) return null;
  if (!sameText(sig, await sign(`${role}.${user}.${expires}`))) return null;
  try {
    return { role, user: decodeURIComponent(user) };
  } catch {
    return null;
  }
}

/** Admin area: a Basic Auth admin password or an admin login cookie. */
export async function adminAllowed(authHeader: string | null, cookie: string | undefined) {
  return isAdminAuthorized(authHeader) || (await readAdminToken(cookie))?.role === "admin";
}

/** Worker page: any staff or admin login. */
export async function staffAllowed(authHeader: string | null, cookie: string | undefined) {
  return isStaffAuthorized(authHeader) || !!(await readAdminToken(cookie));
}
