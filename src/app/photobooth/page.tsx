import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getSession } from "@/lib/accounts";
import { PHOTOBOOTH, formatRM } from "@/lib/data";
import { boothHours, customerBooth, freeSlots, klDate, type BoothBooking } from "@/lib/visits";
import { AutoRefresh } from "../worker/AutoRefresh";
import { bookTime, cancelMine, queueUp } from "./actions";

export const metadata: Metadata = {
  title: "Photobooth",
  description: "Book a photobooth or join the queue: 15 minutes RM10, 30 minutes RM20.",
};

const KL = "Asia/Kuala_Lumpur";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-MY", { timeZone: KL, hour: "numeric", minute: "2-digit" });
const dayName = (date: string) => new Date(`${date}T12:00:00+08:00`).toLocaleDateString("en-MY", { timeZone: KL, weekday: "short", day: "numeric", month: "short" });
/** The next week's days (today first) when the photobooth is open. */
const nextOpenDays = () => Array.from({ length: 8 }, (_, i) => klDate(new Date(Date.now() + i * 86400000))).filter((d) => boothHours(d));

/** "It's your turn" once the booking's time has come (or is a couple of minutes away). */
const isTurn = (b: BoothBooking) => b.status === "booked" && new Date(b.startsAt).getTime() - Date.now() < 2 * 60000;

const MESSAGES: Record<string, string> = {
  queued: "You're in the queue. We'll show your photobooth and time below.",
  booked: "Booked! Your photobooth and time are below.",
  cancelled: "Cancelled.",
};

export default function PhotoboothPage(props: PageProps<"/photobooth">) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6">
      <p className="font-hand text-2xl text-accent">smile!</p>
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Photobooth</h1>
      <p className="mt-2 text-ink-soft">
        {PHOTOBOOTH.options.map((o) => `${o.minutes} minutes ${formatRM(o.price)}`).join(" · ")}. Join the queue for the next free photobooth, or book a
        time. Photobooth time is taken off your studio time and added to your visit bill.
      </p>
      <Suspense fallback={<p className="mt-6 text-ink-soft">Loading…</p>}>
        <Booth searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Booth({ searchParams }: { searchParams: PageProps<"/photobooth">["searchParams"] }) {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login?next=/photobooth");
  const sp = await searchParams;
  const mine = (await customerBooth(session.customer.id)).filter((b) => b.status === "booked" || b.status === "in_room");
  const today = klDate();
  const days = nextOpenDays();
  const date = typeof sp.date === "string" && days.includes(sp.date) ? sp.date : days[0];
  const minutes = sp.len === "30" ? 30 : 15;
  const slots = date ? await freeSlots(date, minutes) : [];
  const msg = typeof sp.msg === "string" ? MESSAGES[sp.msg] ?? sp.msg : "";
  const openToday = !!boothHours(today);

  return (
    <>
      <AutoRefresh seconds={20} />
      {msg && <p role="status" className="mt-6 rounded-xl bg-sage/15 px-4 py-3 text-sm font-semibold">{msg}</p>}

      <section id="mine" className="mt-6">
        <h2 className="font-display text-xl font-semibold">Your photobooth</h2>
        {mine.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">Nothing booked yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">{mine.map((b) => <MyBooking key={b.id} b={b} />)}</ul>
        )}
      </section>

      <section className="mt-8 rounded-2xl bg-card p-5 shadow-sm">
        <h2 className="font-display text-xl font-semibold">Join the queue</h2>
        <p className="mt-1 text-sm text-ink-soft">{openToday ? "We'll give you the next free photobooth today." : "The photobooth is closed today."}</p>
        {openToday && (
          <form action={queueUp} className="mt-3 flex flex-wrap gap-2">
            {PHOTOBOOTH.options.map((o) => (
              <button key={o.minutes} type="submit" name="minutes" value={o.minutes} className="btn btn-primary !py-2">
                {o.minutes} minutes · {formatRM(o.price)}
              </button>
            ))}
          </form>
        )}
      </section>

      <section className="mt-6 rounded-2xl bg-card p-5 shadow-sm">
        <h2 className="font-display text-xl font-semibold">Book a time</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3 text-sm" action="/photobooth">
          <label className="font-semibold">Day
            <select name="date" defaultValue={date} className="mt-1 block rounded-lg border border-line bg-white px-3 py-2 font-normal">
              {days.map((d) => <option key={d} value={d}>{d === today ? "Today" : dayName(d)}</option>)}
            </select>
          </label>
          <label className="font-semibold">How long
            <select name="len" defaultValue={String(minutes)} className="mt-1 block rounded-lg border border-line bg-white px-3 py-2 font-normal">
              {PHOTOBOOTH.options.map((o) => <option key={o.minutes} value={o.minutes}>{o.minutes} minutes · {formatRM(o.price)}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-ghost !py-2">Show times</button>
        </form>
        {slots.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No free times left that day. Try another day, or join the queue.</p>
        ) : (
          <form action={bookTime} className="mt-4">
            <input type="hidden" name="minutes" value={minutes} />
            <p className="mb-2 text-sm text-ink-soft">{dayName(date!)} · tap a time to book it</p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {slots.map((s) => (
                <button key={s.startsAt} type="submit" name="startsAt" value={s.startsAt}
                  className="rounded-lg border border-line bg-white px-2 py-2 text-sm font-semibold hover:border-ink">
                  {time(s.startsAt)}
                </button>
              ))}
            </div>
          </form>
        )}
      </section>
      <p className="mt-6 text-center text-sm"><Link href="/me" className="underline">My page and visit</Link></p>
    </>
  );
}

function MyBooking({ b }: { b: BoothBooking }) {
  const day = klDate(new Date(b.startsAt));
  return (
    <li className={`rounded-xl p-4 text-sm shadow-sm ${b.status === "in_room" ? "bg-sage/20" : "bg-card"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <strong className="text-base">Photobooth {b.room}</strong> · {b.minutes} minutes ·{" "}
          {b.status === "in_room" ? "you're in the photobooth now" : `${day === klDate() ? "today" : dayName(day)} at ${time(b.startsAt)}`}
        </p>
        {b.status === "booked" && (
          <form action={cancelMine}>
            <input type="hidden" name="id" value={b.id} />
            <button type="submit" className="text-xs font-semibold text-accent underline">Cancel</button>
          </form>
        )}
      </div>
      {isTurn(b) ? (
        <p className="mt-2 rounded-lg bg-accent px-3 py-2 text-center font-semibold text-white">It&apos;s your turn: please go to Photobooth {b.room} now</p>
      ) : b.status === "booked" ? (
        <p className="mt-1 text-xs text-ink-soft">{b.queued ? "From the queue: " : ""}please be at Photobooth {b.room} a minute before your time. This page updates by itself.</p>
      ) : null}
    </li>
  );
}
