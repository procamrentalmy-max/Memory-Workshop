import type { Metadata } from "next";
import Link from "next/link";
import {
  BADGES, BRACELETS, DRINKS, FREE_PERKS, FULL_MEMORY_PACKAGE, NFC_PRICES, NFC_RULE, NFC_STORAGE, PASTRIES, PHOTOBOOTH, PHOTOBOOTH_RULE, PRICING, SEED_COUPON, SHOP,
  TIME_RATES, formatRM, priceLabel,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Walk in and pay for your time: the RM32 Full Memory Package with the first hour, scrapbook time from RM9 per half hour, jewellery making with no time charge (bracelet RM11, necklace RM19, both RM28), and the photobooth free with your studio time.",
};

const TAPES = ["#c4553a", "#e0a93b", "#7d9a7e", "#3d5a80", "#5e3c2b"];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <p className="font-hand text-2xl text-accent">simple &amp; affordable</p>
      <h1 className="font-display text-4xl font-semibold sm:text-5xl">Pricing</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        Walk in, check in at the front desk, and pay for the time you spend with us. The photobooth is free with your studio time.
        All papers are free, premium too. {FREE_PERKS}
      </p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <section className="relative flex flex-col rounded-2xl bg-card p-7 shadow-sm ring-2 ring-accent/30">
          <span className="washi -top-2 left-8 -rotate-3" style={{ ["--tape" as string]: TAPES[0] }} />
          <h2 className="font-display text-2xl font-semibold">{FULL_MEMORY_PACKAGE.name}</h2>
          <p className="mt-3 font-display text-4xl font-semibold">{formatRM(FULL_MEMORY_PACKAGE.price)}</p>
          <p className="text-sm text-ink-soft">per person · then {formatRM(PRICING.extraHalfHour)} per extra half hour</p>
          <ul className="mt-4 flex-1 space-y-1.5 text-sm">
            {FULL_MEMORY_PACKAGE.includes.map((x) => (
              <li key={x} className="flex gap-2"><span className="text-[#3f5e41]" aria-hidden>✓</span>{x}</li>
            ))}
          </ul>
        </section>
        {(Object.keys(TIME_RATES) as (keyof typeof TIME_RATES)[]).map((k, i) => (
          <section key={k} className="relative flex flex-col rounded-2xl bg-card p-7 shadow-sm">
            <span className="washi -top-2 left-8 rotate-2" style={{ ["--tape" as string]: TAPES[i + 1] }} />
            <h2 className="font-display text-2xl font-semibold">{TIME_RATES[k].name}</h2>
            <p className="mt-3 font-display text-4xl font-semibold">{formatRM(TIME_RATES[k].halfHour)}</p>
            <p className="text-sm text-ink-soft">per half hour · {formatRM(TIME_RATES[k].hour)} per hour</p>
            <p className="mt-4 text-sm">Tapes, ribbons, stickers, frames, magazines, papers and everything you need to create a stunning scrapbook page.</p>
          </section>
        ))}
        <section className="relative flex flex-col rounded-2xl bg-card p-7 shadow-sm">
          <span className="washi -top-2 left-8 rotate-2" style={{ ["--tape" as string]: TAPES[2] }} />
          <h2 className="font-display text-2xl font-semibold">Jewellery making</h2>
          <p className="mt-3 font-display text-4xl font-semibold">{formatRM(BRACELETS[0].price)}</p>
          <p className="text-sm text-ink-soft">a bracelet · no studio time charged</p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {BRACELETS.map((b) => (
              <li key={b.name} className="flex justify-between gap-2"><span>{b.name}</span><span className="font-semibold">{formatRM(b.price)}</span></li>
            ))}
          </ul>
          <p className="mt-4 text-sm">Beads, charms and cords from our jewellery-making set. Take as long as you like.</p>
        </section>
      </div>
      <p className="mt-4 max-w-3xl text-sm text-ink-soft">
        How time is counted: from check-in to when you leave. A new half hour is charged only once you&apos;re
        more than {PRICING.graceMinutes} minutes into it, so a few minutes to pack up don&apos;t cost extra.
      </p>

      <section className="relative mt-8 rounded-2xl bg-card p-8 shadow-sm">
        <span className="washi -top-2 left-8 -rotate-2" style={{ ["--tape" as string]: "#e0a93b" }} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Photobooths</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">{PHOTOBOOTH_RULE} Join the queue or book a time online, then design your photo strips with 34 filters and thousands of stickers.</p>
          </div>
          <Link href="/photobooth" className="btn btn-ghost !py-2">Book or queue</Link>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          <li className="flex items-baseline justify-between rounded-xl bg-paper-2 px-4 py-3">
            <span className="font-semibold">{PHOTOBOOTH.options[0].minutes}-minute session + 1 photo strip print</span>
            <span className="font-display text-2xl font-semibold">Free</span>
          </li>
          <li className="flex items-baseline justify-between rounded-xl bg-paper-2 px-4 py-3">
            <span className="font-semibold">Another go (when there&apos;s no queue)</span>
            <span className="text-right"><span className="font-display text-2xl font-semibold">Free</span><span className="block text-xs text-ink-soft">strip print {formatRM(PRICING.a5Print)}</span></span>
          </li>
        </ul>
      </section>

      <section className="relative mt-6 rounded-2xl bg-card p-8 shadow-sm">
        <span className="washi -top-2 left-8 rotate-2" style={{ ["--tape" as string]: "#7d9a7e" }} />
        <h2 className="font-display text-2xl font-semibold">Make &amp; print</h2>
        <ul className="mt-4 divide-y divide-dashed divide-line text-sm">
          {[
            ["Sticker printing, A5 sheet", PRICING.stickerA5, "Cut yourself out of your photos with our sticker maker"],
            ["Sticker printing, A4 sheet", PRICING.stickerA4, ""],
            ["A4 photo print", PRICING.a4Print, "Collages and photo shapes, 34 filters"],
            ["A5 photo print or photo strips sheet", PRICING.a5Print, "4 strips of 5.25 × 14.8 cm"],
            ["Badge", BADGES[0].price, ""],
            ["Receipt photo print (walk in)", PRICING.receiptPhoto, ""],
          ].map(([name, price, note]) => (
            <li key={String(name)} className="flex items-baseline justify-between gap-4 py-2">
              <span>{name}{note && <span className="block text-xs text-ink-soft">{note}</span>}</span>
              <span className="font-semibold">{formatRM(Number(price))}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="relative rounded-2xl bg-card p-8 shadow-sm">
          <span className="washi -top-2 left-8 rotate-3" style={{ ["--tape" as string]: "#7d9a7e" }} />
          <h2 className="font-display text-2xl font-semibold">NFC, badges, bracelets &amp; necklaces</h2>
          <ul className="mt-4 divide-y divide-dashed divide-line text-sm">
            {BADGES.map((b) => (
              <li key={b.name} className="flex items-baseline justify-between gap-4 py-2">
                <span>{b.name}{b.note && <span className="block text-xs text-ink-soft">{b.note}</span>}</span>
                <span className="font-semibold">{formatRM(b.price)}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">NFC tags (tap with a phone to play)</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line text-sm">
            {NFC_PRICES.map((n) => (
              <li key={n.name} className="flex items-baseline justify-between gap-4 py-2">
                <span>{n.name}</span>
                <span className="font-semibold">{formatRM(n.price)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-soft">{NFC_RULE}</p>
          <h3 className="mt-5 text-sm font-semibold">NFC storage (keeps your videos and music playing)</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line text-sm">
            {NFC_STORAGE.map((h) => (
              <li key={h.name} className="flex items-baseline justify-between gap-4 py-2">
                <span>{h.name}<span className="block text-xs text-ink-soft">{[h.limit, h.note ?? h.perMonth].filter(Boolean).join(" · ")}</span></span>
                <span className="font-semibold">{h.price ? `${formatRM(h.price)}${h.per ? ` ${h.per}` : ""}` : "Free"}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Bracelets &amp; necklaces</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line text-sm">
            {BRACELETS.map((b) => (
              <li key={b.name} className="flex items-baseline justify-between gap-4 py-2">
                <span>{b.name}{b.note && <span className="block text-xs text-ink-soft">{b.note}</span>}</span>
                <span className="font-semibold">{priceLabel(b)}</span>
              </li>
            ))}
          </ul>
        </section>
        {SHOP.map((g) => (
          <section key={g.group} className="relative rounded-2xl bg-card p-8 shadow-sm">
            <span className="washi -top-2 left-8 -rotate-2" style={{ ["--tape" as string]: "#3d5a80" }} />
            <h2 className="font-display text-2xl font-semibold">{g.group}</h2>
            <ul className="mt-4 divide-y divide-dashed divide-line text-sm">
              {g.items.map((item) => (
                <li key={item.name} className="flex items-baseline justify-between gap-4 py-2">
                  <span>{item.name}</span>
                  <span className="font-semibold">{formatRM(item.price)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-soft">
              Design photo prints, strips and stickers on your phone during your visit. Receipt photo prints need no visit: just
              walk in. All papers are free during your visit.
            </p>
          </section>
        ))}
      </div>

      <section className="relative mt-6 rounded-2xl bg-card p-8 shadow-sm">
        <span className="washi -top-2 left-8 -rotate-2" style={{ ["--tape" as string]: "#5e3c2b" }} />
        <h2 className="font-display text-2xl font-semibold">Café</h2>
        <div className="mt-4 grid gap-8 md:grid-cols-2">
          <table className="w-full text-left text-sm">
            <thead className="text-ink-soft">
              <tr><th className="py-1.5 font-semibold">Drink</th><th className="py-1.5 text-right font-semibold">Regular</th><th className="py-1.5 text-right font-semibold">With a visit</th></tr>
            </thead>
            <tbody>
              {DRINKS.map((d) => (
                <tr key={d.name} className="border-t border-dashed border-line">
                  <td className="py-2">{d.name}</td>
                  <td className="py-2 text-right">{d.price === null ? "—" : formatRM(d.price)}</td>
                  <td className="py-2 text-right font-semibold">{formatRM(d.sessionPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <ul className="divide-y divide-dashed divide-line text-sm">
              {PASTRIES.map((p) => (
                <li key={p.name} className="flex items-baseline justify-between gap-4 py-2">
                  <span>{p.name}</span>
                  <span className="font-semibold">{priceLabel(p)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-ink-soft">{SEED_COUPON}</p>
          </div>
        </div>
      </section>

      <div className="mt-12 flex flex-wrap justify-center gap-3 text-center">
        <Link href="/me" className="btn btn-primary">Start your visit</Link>
        <Link href="/photobooth" className="btn btn-ghost">Book the photobooth</Link>
      </div>
    </div>
  );
}
