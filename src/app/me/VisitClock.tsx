"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { PRICING, type VisitKind } from "@/lib/data";
import { minutesLabel, nextChargeAt } from "@/lib/visit";
import { leaveVisit } from "./actions";

/** Time in the studio, ticking, and when the next half hour starts counting. */
export function VisitClock({ startedAt, kind, boothMinutes }: { startedAt: string; kind: VisitKind; boothMinutes: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const mins = Math.max(0, (now - new Date(startedAt).getTime()) / 60000);
  const next = nextChargeAt(kind, boothMinutes, mins);
  const left = Math.max(0, Math.ceil(next - mins));
  return (
    <div className="text-right">
      <p className="font-display text-3xl font-semibold tabular-nums">{minutesLabel(mins)}</p>
      <p className="text-xs text-ink-soft">
        {kind === "jewellery" ? "No studio time charged for jewellery making" : kind === "package" && mins < 60 ? `${left} min until your hour's up (+${PRICING.graceMinutes} min grace)` : `next half hour starts counting in ${left} min`}
      </p>
    </div>
  );
}

export function LeaveButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="mt-4">
      <button
        type="button" disabled={pending}
        onClick={() => {
          if (!confirm("Leaving now? Your time stops and your bill is ready to pay at the counter.")) return;
          start(async () => {
            const r = await leaveVisit();
            if (r?.error) setError(r.error);
            router.refresh();
          });
        }}
        className="btn btn-primary w-full disabled:opacity-60"
      >
        {pending ? "Working out your bill…" : "I'm leaving"}
      </button>
      {error && <p className="mt-2 text-sm font-semibold text-accent" role="alert">{error}</p>}
    </div>
  );
}
