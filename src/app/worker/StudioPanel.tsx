import { connection } from "next/server";
import { VISIT_KINDS, formatRM } from "@/lib/data";
import { formatPhone } from "@/lib/accounts";
import { minutesLabel } from "@/lib/visit";
import { boothBoard, studioVisits, visitBill } from "@/lib/visits";
import { BoothButtons, VisitButtons } from "./StudioButtons";

const KL = "Asia/Kuala_Lumpur";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-MY", { timeZone: KL, hour: "numeric", minute: "2-digit" });
/** "12 min left" or "3 min over" for someone in a photobooth room. */
function roomTimeLeft(startedAt: string, minutes: number) {
  const left = Math.ceil((new Date(startedAt).getTime() + minutes * 60000 - Date.now()) / 60000);
  return left > 0 ? `${left} min left` : `${-left} min over`;
}

/** Option C: who's in the studio (with their bill so far), who's waiting to pay, and the two photobooth rooms. */
export async function StudioPanel({ checkin }: { checkin?: string }) {
  await connection(); // live data: times and bills change every minute
  const [{ open, toPay }, rooms] = await Promise.all([studioVisits(), boothBoard()]);
  const bills = await Promise.all([...open, ...toPay].map((v) => visitBill(v)));
  const billOf = (i: number) => bills[i];
  return (
    <div className="mt-6 space-y-6">
      {checkin === "done" && <p role="status" className="rounded-xl bg-sage/20 px-4 py-3 text-sm font-semibold text-[#3f5e41]">Checked in. Their time has started.</p>}
      {checkin === "expired" && <p role="alert" className="rounded-xl bg-accent/10 px-4 py-3 text-sm font-semibold text-accent">That check-in QR was too old. Ask them to open their page again.</p>}

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl font-semibold">Photobooth rooms</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {rooms.map((r) => (
            <div key={r.room} className="rounded-xl bg-paper-2 p-3 text-sm">
              <p className="font-semibold">Room {r.room}</p>
              {r.now ? (
                <div className="mt-1 rounded-lg bg-white p-2">
                  <p><strong>{r.now.name}</strong> · {r.now.minutes} min · in since {time(r.now.startedAt!)}</p>
                  <p className="text-xs text-ink-soft">
                    {roomTimeLeft(r.now.startedAt!, r.now.minutes)}
                  </p>
                  <BoothButtons id={r.now.id} status="in_room" />
                </div>
              ) : (
                <p className="mt-1 text-xs text-ink-soft">Free now</p>
              )}
              {r.next.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {r.next.map((b) => (
                    <li key={b.id} className="rounded-lg border border-dashed border-line bg-white/60 p-2">
                      <p>{time(b.startsAt)} · <strong>{b.name}</strong> · {b.minutes} min{b.queued ? " · queue" : " · booked"}</p>
                      <BoothButtons id={b.id} status="booked" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl font-semibold">In the studio <span className="text-base font-normal text-ink-soft">· {open.length}</span></h2>
        {open.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">Nobody checked in. Scan a customer&apos;s check-in QR on their page to start their visit.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {open.map((v, i) => {
              const b = billOf(i);
              return (
                <li key={v.id} className="rounded-xl bg-paper-2 p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p><strong>{v.name}</strong> <span className="text-xs text-ink-soft">{formatPhone(v.phone)}</span></p>
                    <p className="font-semibold">{minutesLabel(b.minutesIn)} in · {formatRM(b.total)} so far</p>
                  </div>
                  <p className="text-xs text-ink-soft">
                    In at {time(v.startedAt)} · {VISIT_KINDS.find((k) => k.id === v.kind)!.name}
                    {b.boothMinutes ? ` · photobooth ${b.boothMinutes} min taken off` : ""} · {b.lines.map((l) => `${l.label} ${l.amount < 0 ? "−" : ""}${formatRM(Math.abs(l.amount))}`).join(" · ")}
                  </p>
                  <VisitButtons visitId={v.id} customerId={v.customerId} kind={v.kind} state="open" />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {toPay.length > 0 && (
        <section className="rounded-2xl border border-mustard bg-card p-4 sm:p-5">
          <h2 className="font-display text-xl font-semibold">Waiting to pay <span className="text-base font-normal text-ink-soft">· {toPay.length}</span></h2>
          <ul className="mt-3 space-y-3">
            {toPay.map((v, i) => {
              const b = billOf(open.length + i);
              return (
                <li key={v.id} className="rounded-xl bg-paper-2 p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p><strong>{v.name}</strong> <span className="text-xs text-ink-soft">{formatPhone(v.phone)}</span></p>
                    <p className="font-display text-xl font-semibold">{formatRM(b.total)}</p>
                  </div>
                  <p className="text-xs text-ink-soft">{time(v.startedAt)}–{time(v.endedAt!)} ({minutesLabel(b.minutesIn)})</p>
                  <ul className="mt-1 text-xs">
                    {b.lines.map((l, k) => <li key={k} className="flex justify-between gap-3"><span>{l.label}</span><span>{l.amount < 0 ? "−" : ""}{formatRM(Math.abs(l.amount))}</span></li>)}
                  </ul>
                  <p className="mt-1 text-xs text-ink-soft">Add badges, NFC tags, bracelets and café items at the till.</p>
                  <VisitButtons visitId={v.id} customerId={v.customerId} kind={v.kind} state="toPay" />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
