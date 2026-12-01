// Admin accounts (username + password), for the admin login page. Passwords are stored as scrypt hashes.
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./supabase";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number }) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32, { N: 16384, r: 8, p: 1 });
  return ["scrypt", "16384", salt.toString("base64"), hash.toString("base64")].join("$");
}

async function passwordOk(password: string, stored: string) {
  const [kind, n, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await scrypt(password, Buffer.from(salt, "base64"), want.length, { N: Number(n), r: 8, p: 1 });
  return got.length === want.length && timingSafeEqual(got, want);
}

/** The account's display name if the username and password match, else null. Usernames ignore capitals. */
export async function checkAdminLogin(username: string, password: string): Promise<string | null> {
  const name = username.trim().toLowerCase();
  if (!name || !password) return null;
  const { data } = await db().from("admin_accounts").select("username,display_name,password_hash").eq("username", name).maybeSingle();
  if (!data || !(await passwordOk(password, data.password_hash))) return null;
  await db().from("admin_accounts").update({ last_login_at: new Date().toISOString() }).eq("username", name);
  return data.display_name;
}
