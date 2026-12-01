"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, envPasswordRole, makeAdminToken, type StaffRole } from "@/lib/adminAuth";
import { checkAdminLogin } from "@/lib/adminAccounts";

export type AdminLoginState = { error?: string; username?: string; stay?: boolean };

const safeNext = (n: string, role: StaffRole) => (/^\/(admin|worker)(\/|\?|$)/.test(n) && (role === "admin" || n.startsWith("/worker")) ? n : role === "admin" ? "/admin" : "/worker");

export async function adminLogin(_prev: AdminLoginState, form: FormData): Promise<AdminLoginState> {
  const username = String(form.get("username") ?? "").slice(0, 40);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const stay = form.get("stay") === "on";
  let role: StaffRole | null = null;
  let user = "";
  try {
    const name = await checkAdminLogin(username, password);
    if (name) { role = "admin"; user = name; }
  } catch (e) {
    console.error(e);
  }
  if (!role) {
    // The studio's shared passwords still work (any username).
    role = envPasswordRole(password);
    user = username.trim() || (role === "admin" ? "admin" : "staff");
  }
  if (!role) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "That username or password isn't right.", username, stay };
  }
  const { token, maxAge } = await makeAdminToken(role, user, stay);
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", ...(maxAge ? { maxAge } : {}),
  });
  redirect(safeNext(String(form.get("next") ?? ""), role));
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin-login");
}
