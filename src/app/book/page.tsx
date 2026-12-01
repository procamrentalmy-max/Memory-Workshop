import type { Metadata } from "next";
import Link from "next/link";
import { BRACELETS, FULL_MEMORY_PACKAGE, PHOTOBOOTH, STUDIO, TIME_RATES, formatRM } from "@/lib/data";

export const metadata: Metadata = {
  title: "Visit us",
  description: "No booking needed: walk in, check in at the front desk and pay for your time. Book the photobooth online.",
};

/** Walk-in only for now: how a visit works, and where to book the photobooth. */
export default function BookPage() {
  return (
    <>
      <p className="font-hand text-2xl text-accent">no booking needed</p>
      <h1 className="font-display text-4xl font-semibold">Just walk in</h1>
      <p className="mt-3 text-ink-soft">
        We&apos;re open {STUDIO.hours}. Come in, check in at the front desk, and pay for the time you spend with us. Only the
        photobooth can be booked ahead.
      </p>
      <ol className="mt-8 space-y-3">
        {[
          ["Create your account", "On your phone, if it's your first time. It keeps your photos, NFC videos and visits together."],
          ["Check in", "Show the QR on your page at the front desk. Your time starts and the design tools open."],
          ["Make your keepsakes", `${FULL_MEMORY_PACKAGE.name} ${formatRM(FULL_MEMORY_PACKAGE.price)} with the first hour, scrapbook time ${formatRM(TIME_RATES.scrapbook.halfHour)} per half hour, or jewellery making with no time charge (bracelet ${formatRM(BRACELETS[0].price)}, necklace ${formatRM(BRACELETS[1].price)}, both ${formatRM(BRACELETS[2].price)}).`],
          ["Leave when you like", "Tap “I'm leaving” on your page: it adds up your time (photobooth time taken off). Pay at the counter."],
        ].map(([t, d], i) => (
          <li key={t} className="flex gap-4 rounded-2xl bg-card p-4 shadow-sm">
            <span className="font-hand text-3xl text-accent">{i + 1}</span>
            <span><span className="block font-semibold">{t}</span><span className="text-sm text-ink-soft">{d}</span></span>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/photobooth" className="btn btn-primary">Book the photobooth · from {formatRM(PHOTOBOOTH.options[0].price)}</Link>
        <Link href="/join" className="btn btn-ghost">Create your account</Link>
        <Link href="/pricing" className="btn btn-ghost">Prices</Link>
      </div>
    </>
  );
}
