import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BADGES, BRACELETS, DRINKS, FREE_SUPPLIES, NFC_PRICES, NFC_RULE, NFC_STORAGE, PASTRIES, SEED_COUPON, SHOP, formatRM, priceLabel, TIME_RATES, FULL_MEMORY_PACKAGE } from "@/lib/data";
import { getCafeMenu } from "@/lib/store";
import { siteFileSrc, type CafeMenu } from "@/lib/types";

export const metadata: Metadata = {
  title: "Shop & Café",
  description: "Free-flow water and hourly pastry tastings, unlimited materials for scrapbook making, NFC keychains and magnets, badges, photo prints, scrapbooks and coffee.",
};

function CafeList() {
  return (
    <>
      <ul className="mt-5 divide-y divide-dashed divide-line">
        {DRINKS.map((d) => (
          <li key={d.name} className="flex items-baseline justify-between gap-4 py-2.5">
            <span>{d.name}</span>
            <span className="text-right">
              <span className="font-semibold">{formatRM(d.price ?? d.sessionPrice)}</span>
              {d.price === null ? (
                <span className="block text-xs text-ink-soft">with a visit</span>
              ) : d.sessionPrice < d.price && <span className="block text-xs text-ink-soft">{formatRM(d.sessionPrice)} with a visit</span>}
            </span>
          </li>
        ))}
        {PASTRIES.map((p) => (
          <li key={p.name} className="flex items-baseline justify-between gap-4 py-2.5">
            <span>{p.name}</span>
            <span className="font-semibold">{priceLabel(p)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-xl bg-sage/15 p-3 text-sm">🌱 {SEED_COUPON}</p>
    </>
  );
}

/** The full café menu PDF, when one has been uploaded in the admin page. */
async function CafeMenuLink() {
  await connection();
  let menu: CafeMenu | null = null;
  try {
    menu = await getCafeMenu();
  } catch (e) {
    console.error(e);
  }
  if (!menu) return null;
  return (
    <a href={siteFileSrc(menu.file)} target="_blank" rel="noreferrer" className="btn btn-primary mt-5">
      View the full café menu (PDF)
    </a>
  );
}

export default function ShopPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <p className="font-hand text-2xl text-accent">finishing touches</p>
      <h1 className="font-display text-4xl font-semibold sm:text-5xl">Shop &amp; café</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">Everything you need to fill your scrapbook, and something nice to sip while you do.</p>

      {/* Scrapbook making materials (extra studio time) + what's free */}
      <section className="relative mt-10 overflow-hidden rounded-2xl bg-sage/15 p-7 ring-1 ring-sage/40 sm:p-9">
        <p className="font-hand text-2xl text-[#3f5e41]">studio time</p>
        <h2 className="mt-1 font-display text-3xl font-semibold">Stationery &amp; free-flow papers</h2>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Everything below comes with your studio time: scrapbook time is {formatRM(TIME_RATES.scrapbook.halfHour)} per half hour
          ({formatRM(TIME_RATES.scrapbook.hour)} per hour), jewellery making {formatRM(TIME_RATES.jewellery.halfHour)} (
          {formatRM(TIME_RATES.jewellery.hour)} per hour), or the {FULL_MEMORY_PACKAGE.name} with the first hour for{" "}
          {formatRM(FULL_MEMORY_PACKAGE.price)}. All papers are free-flow, premium included. Free-flow water and a pastry tasting every
          hour come free with every visit.
        </p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FREE_SUPPLIES.map((g) => (
            <div key={g.group}>
              <h3 className="font-display text-xl font-semibold">{g.group}</h3>
              <ul className="mt-2 space-y-1.5">
                {g.items.map((item) => (
                  <li key={item} className="flex items-center gap-2"><span className="text-[#3f5e41]" aria-hidden>✓</span>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section className="relative rounded-2xl bg-card p-7 pt-9 shadow-sm">
          <span className="washi -top-2 left-8 rotate-3" style={{ ["--tape" as string]: "#c4553a" }} />
          <h2 className="font-display text-2xl font-semibold">NFC, badges, bracelets &amp; necklaces</h2>
          <p className="mt-1 text-sm text-ink-soft">Tap an NFC keychain, magnet or badge with any phone to play your music or video. No app needed.</p>
          <ul className="mt-5 divide-y divide-dashed divide-line">
            {BADGES.map((b) => (
              <li key={b.name} className="flex items-baseline justify-between gap-4 py-2.5">
                <span>{b.name}{b.note && <span className="block text-xs text-ink-soft">{b.note}</span>}</span>
                <span className="font-semibold">{formatRM(b.price)}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">NFC tags (tap with a phone to play)</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line">
            {NFC_PRICES.map((n) => (
              <li key={n.name} className="flex items-baseline justify-between gap-4 py-2.5">
                <span>{n.name}</span>
                <span className="font-semibold">{formatRM(n.price)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-soft">{NFC_RULE}</p>
          <h3 className="mt-5 text-sm font-semibold">NFC storage (keeps your videos and music playing)</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line">
            {NFC_STORAGE.map((h) => (
              <li key={h.name} className="flex items-baseline justify-between gap-4 py-2.5">
                <span>{h.name}<span className="block text-xs text-ink-soft">{[h.limit, h.note ?? h.perMonth].filter(Boolean).join(" · ")}</span></span>
                <span className="font-semibold">{h.price ? `${formatRM(h.price)}${h.per ? ` ${h.per}` : ""}` : "Free"}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Bracelets &amp; necklaces</h3>
          <ul className="mt-1 divide-y divide-dashed divide-line">
            {BRACELETS.map((b) => (
              <li key={b.name} className="flex items-baseline justify-between gap-4 py-2.5">
                <span>{b.name}{b.note && <span className="block text-xs text-ink-soft">{b.note}</span>}</span>
                <span className="font-semibold">{priceLabel(b)}</span>
              </li>
            ))}
          </ul>
        </section>

        {SHOP.map((g) => (
          <section key={g.group} className="relative rounded-2xl bg-card p-7 pt-9 shadow-sm">
            <span className="washi -top-2 left-8 -rotate-3" style={{ ["--tape" as string]: "#7d9a7e" }} />
            <h2 className="font-display text-2xl font-semibold">{g.group}</h2>
            <p className="mt-1 text-sm text-ink-soft">{g.blurb}</p>
            <ul className="mt-5 divide-y divide-dashed divide-line">
              {g.items.map((item) => (
                <li key={item.name} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span>{item.name}</span>
                  <span className="font-semibold">{formatRM(item.price)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="relative rounded-2xl bg-card p-7 pt-9 shadow-sm">
          <span className="washi -top-2 left-8 rotate-2" style={{ ["--tape" as string]: "#5e3c2b" }} />
          <h2 className="font-display text-2xl font-semibold">Café</h2>
          <p className="mt-1 text-sm text-ink-soft">Fuel for creativity, made fresh at the studio bar. Drinks are cheaper added to a visit.</p>
          <CafeList />
          <Suspense fallback={null}>
            <CafeMenuLink />
          </Suspense>
        </section>
      </div>

      <p className="mt-6 text-sm text-ink-soft">
        Prices are a guide and may change. <Link href="/me" className="font-semibold text-accent underline">Start your visit</Link>
      </p>
    </div>
  );
}
