"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { DESIGN_TOOLS_OPEN_TO_ALL, type VisitKind } from "@/lib/data";

export type VisitState = { loggedIn: boolean; name?: string; visit: { id: string; kind: VisitKind; startedAt: string } | null };

// One check per page load, shared by every component that asks (re-checked when the tab comes back into view).
let state: VisitState | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
function refresh() {
  pending ??= fetch("/api/visit", { cache: "no-store" })
    .then((r) => r.json() as Promise<VisitState>)
    .catch(() => ({ loggedIn: false, visit: null }) as VisitState)
    .then((s) => { state = s; listeners.forEach((l) => l()); })
    .finally(() => { pending = null; });
  return pending;
}

/** The customer's visit, or null while checking. `active` = checked in and the clock is running. */
export function useVisit(): VisitState | null {
  const s = useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
    () => null,
  );
  useEffect(() => {
    if (!state) refresh();
    const onShow = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);
  return s;
}
export const visitActive = (s: VisitState | null) => DESIGN_TOOLS_OPEN_TO_ALL || !!s?.visit;

/** Shows the design tools only during a visit; otherwise explains how to start one. */
export function VisitGate({ children, tool }: { children: React.ReactNode; tool: string }) {
  const v = useVisit();
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(t); }, []);
  if (DESIGN_TOOLS_OPEN_TO_ALL) return <>{children}</>;
  if (!v) return <p className="text-ink-soft">{slow ? "Still checking… make sure you're online." : "Loading…"}</p>;
  if (v.visit) return <>{children}</>;
  return (
    <div className="mx-auto max-w-xl rounded-2xl bg-card p-6 text-center shadow-sm">
      <p className="text-4xl" aria-hidden>🔒</p>
      <h2 className="mt-2 font-display text-2xl font-semibold">{tool} opens during your visit</h2>
      <p className="mt-2 text-ink-soft">
        {v.loggedIn
          ? "Show the check-in QR on your page to our staff at the front desk. Once they scan it, your time starts and the design tools open."
          : "Log in or create your account, then show the check-in QR on your page to our staff at the front desk."}
      </p>
      <Link href={v.loggedIn ? "/me" : "/login?next=/me"} className="btn btn-primary mt-5">{v.loggedIn ? "Show my check-in QR" : "Log in"}</Link>
      {!v.loggedIn && <p className="mt-3 text-sm"><Link href="/join" className="underline">New here? Create your account</Link></p>}
    </div>
  );
}
