import Link from "next/link";
import { connection } from "next/server";
import { FULL_MEMORY_PACKAGE, VISIT_KINDS, formatRM } from "@/lib/data";
import { qrSvg, siteBase } from "@/lib/siteUrl";
import type { Bill } from "@/lib/visit";
import { checkinCode, customerBooth, latestVisit, visitBill, type BoothBooking } from "@/lib/visits";
import { AutoRefresh } from "../worker/AutoRefresh";
import { LeaveButton, VisitClock } from "./VisitClock";

const KL = "Asia/Kuala_Lumpur";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-MY", { timeZone: KL, hour: "numeric", minute: "2-digit" });

const TOOLS = [
  { href: "/strips", title: "Photo strips", text: "Design your photobooth strips" },
  { href: "/collage", title: "A4 photo prints", text: "Collages and photo shapes" },
  { href: "/stickers", title: "Stickers", text: "Cut out photos, print stickers" },
  { href: "/photobooth", title: "Photobooth", text: "Book a room or join the queue" },
];

/** The visit on the customer's page: the check-in QR, the visit going on, or the bill to pay. */
export async function VisitCard({ customerId }: { customerId: string }) {
  await connection();
  const visit = await latestVisit(customerId);
  if (!visit || visit.paidAt) return <CheckIn customerId={customerId} thanks={!!visit?.paidAt} />;
  const bill = await visitBill(visit);
  if (visit.endedAt) return <ToPay bill={bill} />;
  const booth = await customerBooth(customerId);
  const kind = VISIT_KINDS.find((k) => k.id === visit.kind)!;
  return (
    <section id="visit" className="mt-6 rounded-2xl bg-card p-5 shadow-sm ring-2 ring-sage/50 sm:p-6">
      <AutoRefresh seconds={30} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#3f5e41]">Your visit · {kind.name}</p>
          <p className="mt-1 text-sm text-ink-soft">Checked in at {time(visit.startedAt)}</p>
        </div>
        <VisitClock startedAt={visit.startedAt} kind={visit.kind} boothMinutes={bill.boothMinutes} />
      </div>
      {visit.kind === "package" && (
        <p className="mt-3 text-xs text-ink-soft">Your {FULL_MEMORY_PACKAGE.name}: {FULL_MEMORY_PACKAGE.includes.join(" · ")}.</p>
      )}
      <BoothList booth={booth} />
      <nav aria-label="Design tools" className="mt-4 grid grid-cols-2 gap-2">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="rounded-xl bg-paper-2 p-3 transition-colors hover:bg-[#ebe4d8]">
            <span className="block text-sm font-semibold">{t.title}</span>
            <span className="block text-xs text-ink-soft">{t.text}</span>
          </Link>
        ))}
      </nav>
      <BillLines bill={bill} title="So far" />
      <LeaveButton />
    </section>
  );
}

async function CheckIn({ customerId, thanks }: { customerId: string; thanks: boolean }) {
  const url = `${await siteBase()}/worker/checkin/${checkinCode(customerId)}`;
  const svg = await qrSvg(url);
  return (
    <section id="visit" className="mt-6 rounded-2xl bg-card p-5 text-center shadow-sm ring-2 ring-accent/30 sm:p-6">
      <AutoRefresh seconds={5} />
      {thanks && <p className="mb-3 text-sm font-semibold text-[#3f5e41]">Thanks for visiting! Come back soon.</p>}
      <p className="text-xs font-bold uppercase tracking-wide text-accent">Start your visit</p>
      <h2 className="mt-1 font-display text-2xl font-semibold">Show this to our staff</h2>
      <div className="mx-auto mt-4 w-56 max-w-full rounded-xl bg-white p-3 [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="Your check-in QR code" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-3 text-sm text-ink-soft">
        Once they scan it your time starts, and photo strips, photo prints and stickers open. This page updates by itself.
      </p>
    </section>
  );
}

function ToPay({ bill }: { bill: Bill }) {
  return (
    <section id="visit" className="mt-6 rounded-2xl bg-card p-5 shadow-sm ring-2 ring-mustard/60 sm:p-6">
      <AutoRefresh seconds={15} />
      <p className="text-xs font-bold uppercase tracking-wide text-accent">Your bill</p>
      <h2 className="mt-1 font-display text-2xl font-semibold">Please pay at the counter</h2>
      <BillLines bill={bill} title={`Your visit: ${Math.floor(bill.minutesIn / 60) ? `${Math.floor(bill.minutesIn / 60)} h ` : ""}${bill.minutesIn % 60} min`} />
      <p className="mt-3 text-xs text-ink-soft">Badges, NFC tags, bracelets and café items are added at the counter.</p>
    </section>
  );
}

function BillLines({ bill, title }: { bill: Bill; title: string }) {
  return (
    <div className="mt-4 rounded-xl bg-paper-2 p-4 text-sm">
      <p className="font-semibold">{title}</p>
      {bill.boothMinutes > 0 && <p className="text-xs text-ink-soft">Photobooth time ({bill.boothMinutes} min) is taken off your studio time.</p>}
      <dl className="mt-2 space-y-1">
        {bill.lines.map((l, i) => (
          <div key={i} className="flex justify-between gap-4">
            <dt>{l.label}{l.note && <span className="block text-xs text-ink-soft">{l.note}</span>}</dt>
            <dd className="shrink-0 font-semibold">{l.amount < 0 ? `−${formatRM(-l.amount)}` : formatRM(l.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-2 text-base">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-xl font-semibold">{formatRM(bill.total)}</dd>
        </div>
      </dl>
    </div>
  );
}

function BoothList({ booth }: { booth: BoothBooking[] }) {
  const live = booth.filter((b) => b.status === "booked" || b.status === "in_room");
  if (!live.length) return null;
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {live.map((b) => (
        <li key={b.id} className="rounded-lg bg-mustard/15 px-3 py-2">
          <strong>Photobooth Room {b.room}</strong> · {b.minutes} min · {b.status === "in_room" ? "you're in now" : `at ${time(b.startsAt)}`}
        </li>
      ))}
    </ul>
  );
}
