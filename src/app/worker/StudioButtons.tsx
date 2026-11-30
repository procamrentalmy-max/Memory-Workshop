"use client";

import { useState, useTransition } from "react";
import { PHOTOBOOTH, VISIT_KINDS, type VisitKind } from "@/lib/data";
import { addBoothTime, boothAction, changeVisitKind, finishVisit, markVisitPaid } from "./actions";

const btn = "rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold hover:border-ink disabled:opacity-50";

export function VisitButtons({ visitId, customerId, kind, state }: { visitId: string; customerId: string; kind: VisitKind; state: "open" | "toPay" }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const run = (f: () => Promise<unknown>) => start(async () => { setMsg(""); try { await f(); } catch (e) { setMsg((e as Error).message); } });
  if (state === "toPay") {
    return (
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => markVisitPaid(visitId, true))} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper disabled:opacity-50">Paid</button>
        {msg && <span className="text-xs text-accent">{msg}</span>}
      </div>
    );
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <select value={kind} disabled={pending} onChange={(e) => run(() => changeVisitKind(visitId, e.target.value as VisitKind))}
        className="rounded-full border border-line bg-white px-2 py-1 text-xs" aria-label="How this visit is charged">
        {VISIT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
      </select>
      {PHOTOBOOTH.options.map((o) => (
        <button key={o.minutes} type="button" disabled={pending} className={btn}
          onClick={() => run(async () => {
            const r = await addBoothTime(customerId, visitId, o.minutes);
            setMsg(r.error ?? `Queued: Room ${r.room} at ${new Date(r.at!).toLocaleTimeString("en-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", minute: "2-digit" })}`);
          })}>
          ＋ {o.minutes} min photobooth
        </button>
      ))}
      <button type="button" disabled={pending} className={`${btn} !border-accent/40 text-accent`}
        onClick={() => confirm("End this visit now? The bill is worked out from now.") && run(() => finishVisit(visitId))}>End visit</button>
      {msg && <span className="text-xs text-ink-soft">{msg}</span>}
    </div>
  );
}

export function BoothButtons({ id, status }: { id: string; status: "booked" | "in_room" }) {
  const [pending, start] = useTransition();
  const run = (a: "start" | "done" | "no_show" | "cancel") => start(async () => { await boothAction(id, a); });
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {status === "booked" ? (
        <>
          <button type="button" disabled={pending} onClick={() => run("start")} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper disabled:opacity-50">They&apos;re in</button>
          <button type="button" disabled={pending} onClick={() => run("no_show")} className={btn}>No-show</button>
          <button type="button" disabled={pending} onClick={() => confirm("Cancel this booking?") && run("cancel")} className={btn}>Cancel</button>
        </>
      ) : (
        <button type="button" disabled={pending} onClick={() => run("done")} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper disabled:opacity-50">Done, room free</button>
      )}
    </div>
  );
}
