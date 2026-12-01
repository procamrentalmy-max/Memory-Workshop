// Checks for server actions and route handlers: reads the request's Basic Auth header and login cookie itself.
import { cookies, headers } from "next/headers";
import { ADMIN_COOKIE, adminAllowed, staffAllowed } from "./adminAuth";

async function creds() {
  const [h, c] = await Promise.all([headers(), cookies()]);
  return [h.get("authorization"), c.get(ADMIN_COOKIE)?.value] as const;
}

export async function isAdmin() {
  return adminAllowed(...(await creds()));
}

export async function isStaff() {
  return staffAllowed(...(await creds()));
}
