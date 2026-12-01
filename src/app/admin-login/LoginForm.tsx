"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { adminLogin, type AdminLoginState } from "./actions";

export function AdminLoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action, pending] = useActionState<AdminLoginState, FormData>(adminLogin, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-semibold">
        Username
        <input name="username" defaultValue={state.username} key={`u${state.username ?? ""}`} required autoComplete="username" autoCapitalize="none" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" />
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input name="stay" type="checkbox" defaultChecked={state.stay ?? true} key={`s${String(state.stay)}`} className="h-4 w-4 accent-[var(--color-accent,#b8492f)]" />
        Stay logged in
      </label>
      {state.error && <p className="text-sm font-semibold text-accent" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
