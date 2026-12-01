import Link from "next/link";
import { BRACELETS, DRINKS, FAQS, FULL_MEMORY_PACKAGE, NFC_PRICES, PHOTOBOOTH, PRICING, TIME_RATES, TIME_RULE, formatRM } from "@/lib/data";

const STEPS = [
  { n: "01", title: "Walk in", text: "No booking needed. Create your account on your phone if it's your first time." },
  { n: "02", title: "Check in", text: "Show the QR on your page at the front desk. Your time starts and the design tools open." },
  { n: "03", title: "Make things", text: "Photobooth, photo strips, stickers, scrapbooks, jewellery and NFC keychains that play your videos." },
  { n: "04", title: "Tap \u201cI'm leaving\u201d", text: "Your page adds up your time, less any photobooth time. Pay at the counter." },
];

const AUDIENCES = [
  { title: "Couples", text: "A date night with a difference. Relive your first trip, your anniversary or all the little moments in between.", tape: "#c4553a" },
  { title: "Friends", text: "Concert tickets, photobooth strips and inside jokes. Turn the group chat's best moments into something real.", tape: "#e0a93b" },
  { title: "Families", text: "From baby's firsts to grandparents' stories, an afternoon that every generation can enjoy together.", tape: "#7d9a7e" },
];

const cheapestDrink = Math.min(...DRINKS.map((d) => d.sessionPrice));
const cheapestTime = TIME_RATES.scrapbook.halfHour;
const cheapestNfc = Math.min(...NFC_PRICES.map((n) => n.price));

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 md:grid-cols-2 md:pt-20">
        <div>
          <p className="font-hand text-2xl text-accent">a hands-on memory creation studio</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sage/20 px-3 py-1 text-sm font-semibold text-[#3f5e41] ring-1 ring-sage/40">
            <span aria-hidden>✂</span> Free-flow water &amp; a pastry tasting every hour
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Turn your favourite moments into keepsakes you made yourself.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">
            Bring your photos, tickets and souvenirs and make something yourself: photobooth strips, stickers cut from your
            photos, NFC keychains that play your video, scrapbooks and jewellery. Walk in and pay for your time, from{" "}
            {formatRM(cheapestTime)} per half hour.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/me" className="btn btn-primary">Start your visit</Link>
            <Link href="/photobooth" className="btn btn-ghost">Book the photobooth</Link>
          </div>
          <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-sm text-ink-soft">{FULL_MEMORY_PACKAGE.name}</dt>
              <dd className="font-display text-2xl font-semibold">{formatRM(FULL_MEMORY_PACKAGE.price)}<span className="text-base font-normal text-ink-soft"> /person</span></dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Photobooth, 15 minutes</dt>
              <dd className="font-display text-2xl font-semibold">{formatRM(PHOTOBOOTH.options[0].price)}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Pastry tasting</dt>
              <dd className="font-display text-2xl font-semibold text-[#3f5e41]">Free<span className="text-base font-normal text-ink-soft"> every hour</span></dd>
            </div>
          </dl>
        </div>

        {/* What's included, as a ticket */}
        <div className="relative mx-auto w-full max-w-sm">
          <div className="relative rotate-[-2deg] rounded-2xl bg-card p-7 pt-9 shadow-xl">
            <span className="washi -top-2 left-8 -rotate-3" style={{ ["--tape" as string]: "#c4553a" }} />
            <span className="washi -top-2 right-6 rotate-6" style={{ ["--tape" as string]: "#7d9a7e" }} />
            <p className="font-hand text-2xl text-accent">pay for your time</p>
            <ul className="mt-2 divide-y divide-dashed divide-line">
              <li className="flex items-baseline justify-between gap-4 py-2.5">
                <span><span className="font-semibold">{FULL_MEMORY_PACKAGE.name}</span><span className="block text-xs text-ink-soft">1 hour + badge or magnet, booklet, 2 NFC, stickers, photo</span></span>
                <span className="font-display text-xl font-semibold">{formatRM(FULL_MEMORY_PACKAGE.price)}</span>
              </li>
              {Object.values(TIME_RATES).map((r) => (
                <li key={r.name} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span><span className="font-semibold">{r.name}</span><span className="block text-xs text-ink-soft">{formatRM(r.hour)} per hour</span></span>
                  <span className="font-display text-xl font-semibold">{formatRM(r.halfHour)}<span className="text-xs font-normal text-ink-soft"> /30 min</span></span>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-4 py-2.5">
                <span><span className="font-semibold">Jewellery making</span><span className="block text-xs text-ink-soft">no time charge · necklace {formatRM(BRACELETS[1].price)} · both {formatRM(BRACELETS[2].price)}</span></span>
                <span className="font-display text-xl font-semibold">{formatRM(BRACELETS[0].price)}<span className="text-xs font-normal text-ink-soft"> bracelet</span></span>
              </li>
              <li className="flex items-baseline justify-between gap-4 py-2.5">
                <span><span className="font-semibold">Photobooth</span><span className="block text-xs text-ink-soft">2 rooms · 30 minutes {formatRM(PHOTOBOOTH.options[1].price)}</span></span>
                <span className="font-display text-xl font-semibold">{formatRM(PHOTOBOOTH.options[0].price)}<span className="text-xs font-normal text-ink-soft"> /15 min</span></span>
              </li>
            </ul>
            <p className="mt-3 border-t border-dashed border-line pt-3 text-xs text-ink-soft">{TIME_RULE}</p>
          </div>
          <p className="absolute -bottom-6 right-2 rotate-[-4deg] font-hand text-2xl text-ink-soft">made by you ✂</p>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-paper-2/70 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">How it works</h2>
          <p className="mt-2 text-ink-soft">Walk in any time we&apos;re open. Only the photobooth can be booked ahead.</p>
          <ol className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-6 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="cut-line rounded-xl bg-card p-4 sm:p-6">
                <span className="font-hand text-2xl text-accent sm:text-3xl">{s.n}</span>
                <h3 className="mt-1 font-display text-lg font-semibold leading-tight sm:mt-2 sm:text-xl">{s.title}</h3>
                <p className="mt-2 text-sm text-ink-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Photo prints */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">Your photos, printed</h2>
            <p className="mt-3 max-w-2xl text-ink-soft">
              During your visit, design on your phone: photobooth strips with thousands of stickers, A4 photo prints
              ({formatRM(PRICING.a4Print)}), and sticker sheets cut straight from your photos ({formatRM(PRICING.stickerA5)} A5,{" "}
              {formatRM(PRICING.stickerA4)} A4). 34 filters, from CCD and VHS to thermal and night vision. Just passing by? Walk in
              for a receipt photo print, {formatRM(PRICING.receiptPhoto)}.
            </p>
            <Link href="/me" className="btn btn-primary mt-6">Start your visit</Link>
          </div>
          <div className="flex justify-center gap-4" aria-hidden>
            <div className="aspect-[210/297] w-28 -rotate-3 rounded-md bg-white p-1.5 shadow-lg sm:w-32">
              <div className="grid h-full grid-rows-2 gap-1">
                <div className="rounded-sm bg-[linear-gradient(160deg,#9cc7d8,#f2d4a5)]" />
                <div className="rounded-sm bg-[linear-gradient(160deg,#e5989b,#6d6875)]" />
              </div>
            </div>
            <div className="relative aspect-[210/297] w-28 rotate-3 rounded-md bg-white shadow-lg sm:w-32">
              <span className="absolute left-[18%] top-[12%] h-[34%] w-[64%] rounded-full bg-[linear-gradient(160deg,#7d9a7e,#e0a93b)]" />
              <span className="absolute bottom-[10%] left-[14%] h-[30%] w-[44%] rounded-xl bg-[linear-gradient(160deg,#c4553a,#e0a93b)]" />
              <span className="absolute bottom-[14%] right-[10%] h-[22%] w-[30%] rotate-12 bg-[linear-gradient(160deg,#3d5a80,#98c1d9)] [clip-path:polygon(50%_0,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)]" />
            </div>
          </div>
        </div>
      </section>

      {/* NFC keychains and magnets */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="cut-line grid gap-6 rounded-2xl bg-card p-8 md:grid-cols-[1fr_auto] md:items-center md:p-10">
          <div>
            <span className="rounded-full bg-sage/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#3f5e41]">New</span>
            <h2 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">NFC keychains &amp; magnets that play your video</h2>
            <p className="mt-2 max-w-2xl text-ink-soft">
              Tap one with any phone to play your music or a video of up to 1 minute, no app needed. The{" "}
              {FULL_MEMORY_PACKAGE.name} includes 2 NFC tags and a badge or a magnet, with 2 months of free storage. NFC tags from{" "}
              {formatRM(cheapestNfc)}.
            </p>
          </div>
          <Link href="/shop" className="btn btn-ghost">See NFC prices</Link>
        </div>
      </section>

      {/* Who it's for */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">Made for making together</h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {AUDIENCES.map((a, i) => (
            <div
              key={a.title}
              className={`relative rounded-xl bg-card p-7 pt-9 shadow-sm ${i === 1 ? "md:rotate-1" : i === 2 ? "md:-rotate-1" : ""}`}
            >
              <span className="washi -top-2 left-6 -rotate-3" style={{ ["--tape" as string]: a.tape }} />
              <h3 className="font-display text-2xl font-semibold">{a.title}</h3>
              <p className="mt-2 text-ink-soft">{a.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Shop & cafe */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-8 rounded-2xl bg-ink p-8 text-paper md:grid-cols-2 md:p-12">
          <div>
            <p className="font-hand text-2xl text-mustard">while you create…</p>
            <h2 className="mt-1 font-display text-3xl font-semibold">Shop &amp; café</h2>
            <p className="mt-3 text-paper/80">
              Free-flow water and a pastry tasting every hour come with every visit. Studio time with stationery and free-flow
              papers is {formatRM(PRICING.extraHalfHour)} per 30 minutes. Add a coffee to your visit from{" "}
              {formatRM(cheapestDrink)}, try a pastry, and take home a bracelet or two.
            </p>
            <Link href="/shop" className="btn mt-6 bg-paper text-ink hover:bg-white">Visit the shop &amp; café</Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 text-sm">
            {([["Water", true], ["Pastry tasting", true], ["Studio time & papers", false], ["Coffee & matcha", false], ["NFC keychains", false], ["Bracelets & necklaces", false]] as const).map(([x, free]) => (
              <li key={x} className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-3 ${free ? "border-mustard/60" : "border-paper/20"}`}>
                {x}
                {free && <span className="rounded-full bg-mustard px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink">Free</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto mt-20 max-w-3xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">Questions</h2>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <span className="text-xl text-accent transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto mt-20 max-w-6xl px-4 text-center sm:px-6">
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">Ready to make something you&apos;ll keep?</h2>
        <p className="mt-3 text-ink-soft">Gather your people and your favourite photos, and walk in. We&apos;ll handle the rest.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/me" className="btn btn-primary">Start your visit</Link>
          <Link href="/photobooth" className="btn btn-ghost">Book the photobooth</Link>
        </div>
      </section>
    </>
  );
}
