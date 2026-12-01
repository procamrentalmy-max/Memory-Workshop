import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  BADGES, BRACELETS, DRINKS, FULL_MEMORY_PACKAGE, NFC_PRICES, NFC_STORAGE, PASTRIES, PHOTOBOOTH, PRICING, STUDIO, TIME_RATES, formatRM, priceLabel,
} from "@/lib/data";
import { PrintCardButton } from "../welcome/PrintCardButton";

export const metadata: Metadata = { title: "Worker · SOP & what to say", robots: { index: false } };

const drink = (name: string) => DRINKS.find((d) => d.name === name)!;
const bracelet = (name: string) => BRACELETS.find((b) => b.name === name)!;
const storage = (name: string) => NFC_STORAGE.find((h) => h.name === name)!;
const nfc = (name: string) => NFC_PRICES.find((n) => n.name === name)!.price;

/** What staff say, in a speech bubble. */
function Say({ children }: { children: ReactNode }) {
  return (
    <blockquote className="mt-2 rounded-xl border-l-4 border-accent bg-card px-4 py-3 text-[15px] leading-relaxed shadow-sm">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-accent">Say</span>
      {children}
    </blockquote>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-line pt-6">
      <h2 className="font-display text-2xl font-semibold"><span className="mr-2 text-accent">{n}.</span>{title}</h2>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </section>
  );
}

export default function SopPage() {
  const sc = TIME_RATES.scrapbook;
  const [b15] = PHOTOBOOTH.options;
  const monthly = storage("Monthly"), year = storage("1 year"), three = storage("3 years"), ten = storage("10 years");
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-hand text-2xl text-accent print:hidden">studio staff</p>
      <h1 className="font-display text-4xl font-semibold">SOP &amp; what to say</h1>
      <p className="mt-2 text-ink-soft">
        How we look after customers at {STUDIO.name} (Option C: timed visits), and the words to use. Prices on this page always match
        the website.
      </p>
      <div className="mt-4 flex flex-wrap gap-3 print:hidden">
        <Link href="/worker" className="btn btn-ghost !py-2 text-sm">Worker page</Link>
        <Link href="/worker/welcome" className="btn btn-ghost !py-2 text-sm">Welcome QR</Link>
        <PrintCardButton label="Print this page" />
      </div>

      <div className="mt-8 space-y-8">
        <Section n={1} title="When a customer arrives">
          <p>Greet every customer, then ask if it&apos;s their first visit.</p>
          <Say>Hi, welcome to {STUDIO.name}! Is it your first time here?</Say>
          <p><strong>First time:</strong> show the welcome QR so they create their account, and help them add their page to the home screen.</p>
          <Say>Please scan this QR code to create your account. It only takes a minute, and it keeps your photos, NFC videos and visits in one place.</Say>
          <p><strong>Check them in:</strong> they open their page (the &ldquo;P&rdquo; icon); it shows a check-in QR. Scan it with the studio phone, choose what they&apos;re here for, and press <strong>Start their visit</strong>.</p>
          <Say>
            Could you open your page and show me the check-in QR? You can choose the {FULL_MEMORY_PACKAGE.name} for{" "}
            {formatRM(FULL_MEMORY_PACKAGE.price)}: one hour with a badge or a magnet, an accordion booklet, 2 NFC tags, an A5 sticker print
            and an A5 photo print. Or pay by time: scrapbooking is {formatRM(sc.halfHour)} per half hour or {formatRM(sc.hour)} an hour,
            and jewellery making has no time charge: a bracelet is {formatRM(bracelet("Bracelet").price)}, a necklace{" "}
            {formatRM(bracelet("Necklace").price)}, or both for {formatRM(bracelet("Bracelet + necklace").price)}.
          </Say>
          <Say>
            Your time runs from now until you tap &ldquo;I&apos;m leaving&rdquo; on your page. The photobooth is free with your studio time, and you
            have {PRICING.graceMinutes} minutes&apos; grace before each next half hour. All papers are free, premium ones too.
          </Say>
          <p>Forgot their password? On the <Link href="/worker" className="underline">worker page</Link>, find them under Customers and let them scan the one-time sign-in QR.</p>
        </Section>

        <Section n={2} title="Photobooth (two rooms)">
          <Say>
            The photobooth is free with your studio time: one {b15.minutes}-minute session each, and your first photo strip print is on
            us. If nobody&apos;s waiting afterwards, you can have another go. Scan the photobooth QR to join the queue or book a time; your
            page tells you which photobooth and when it&apos;s your turn.
          </Say>
          <p>
            Buying at the desk? On the worker page, press <strong>＋ {b15.minutes} min photobooth</strong>{" "}
            on their visit: they join the queue for the next free room. When they go in, press <strong>They&apos;re in</strong>; when
            they come out, <strong>Done, room free</strong>. No-shows: <strong>No-show</strong>.
          </p>
          <Say>You have 15 minutes in the photobooth, then come and design your strips at your table.</Say>
        </Section>

        <Section n={3} title="Designing and printing">
          <p>During their visit, these open on their page: photo strips, A4 photo prints, the sticker maker and printing.</p>
          <Say>
            Design your photo strips with filters and stickers, or cut yourself out of your photos in the sticker maker. When you&apos;re
            happy, press &ldquo;Send to print&rdquo; and we&apos;ll bring them over. It goes on your visit bill.
          </Say>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>A4 photo prints</strong> ({formatRM(PRICING.a4Print)}): A4 photo paper, actual size.</li>
            <li><strong>Photo strips</strong> ({formatRM(PRICING.a5Print)} a sheet): A5 photo paper, borderless, actual size; cut at the marks.</li>
            <li><strong>Sticker sheets</strong> ({formatRM(PRICING.stickerA5)} A5, {formatRM(PRICING.stickerA4)} A4): sticker paper, actual size; customers cut along the grey line.</li>
            <li>The package includes 1 A5 sticker sheet and 1 A5 photo print (strips count): the bill takes them off by itself.</li>
          </ul>
        </Section>

        <Section n={4} title="What's free">
          <Say>Water is free-flow, we bring round a pastry tasting every hour, and all the papers are free.</Say>
        </Section>

        <Section n={5} title="NFC keychains, magnets & storage">
          <p>An NFC tag plays a video or music when tapped with any phone. No app needed.</p>
          <Say>
            Your NFC tags come with 2 months of free storage, for up to 10 NFC. After that it&apos;s {formatRM(monthly.price)} a month,
            or {formatRM(year.price)} for a year, which is just {year.perMonth}. For 3 years it&apos;s {formatRM(three.price)},{" "}
            {three.perMonth}, for up to 20 NFC, or 10 years for {formatRM(ten.price)}, {ten.perMonth}, for up to 30 NFC.
          </Say>
          <Say>If {formatRM(ten.price)} feels like too big a commitment, you can just start with the monthly plan. And if you don&apos;t use it anymore, you can simply stop paying.</Say>
          <Say>
            Each extra NFC tag is {formatRM(nfc("Music"))} for music, {formatRM(nfc("Video up to 10 seconds"))} for a 10-second video,{" "}
            {formatRM(nfc("Video up to 30 seconds"))} for 30 seconds, or {formatRM(nfc("Video up to 1 minute"))} for a minute, plus the
            badge ({formatRM(BADGES[0].price)}), keychain or magnet ({formatRM(BADGES[1].price)}).
          </Say>
        </Section>

        <Section n={6} title="Bracelets & necklaces">
          <Say>
            A bracelet is {formatRM(bracelet("Bracelet").price)} and a necklace {formatRM(bracelet("Necklace").price)}, or make both
            for {formatRM(bracelet("Bracelet + necklace").price)}. There&apos;s no studio time charge for jewellery making, so take your time.
          </Say>
        </Section>

        <Section n={7} title="Café">
          <Say>
            With your visit, an Americano or a pot of tea with free refills is just {formatRM(drink("Americano").sessionPrice)}, and lattes
            and cappuccinos are {formatRM(drink("Latte").sessionPrice)} instead of {formatRM(drink("Latte").price!)}.
          </Say>
          <p>Pastries: {PASTRIES.map((p) => `${p.name.toLowerCase()} ${priceLabel(p)}`).join(", ")}.</p>
          <Say>Every drink at the regular price comes with a seed paper coupon: 20% off your next drink. Plant it later and it grows!</Say>
        </Section>

        <Section n={8} title="When they leave">
          <ol className="list-decimal space-y-1 pl-5">
            <li>They tap <strong>I&apos;m leaving</strong> on their page (or you press <strong>End visit</strong> on the worker page).</li>
            <li>Their bill shows on their page and under <strong>Waiting to pay</strong>: time, photobooth and prints.</li>
            <li>Add badges, NFC tags, bracelets and café items at the till, take payment, then press <strong>Paid</strong>.</li>
            <li>On their print orders, press <strong>Bill settled</strong>: their photos are deleted straight away.</li>
          </ol>
          <Say>Thank you for coming! Your NFC videos are on your page whenever you want to watch them. See you again soon.</Say>
        </Section>
        <p className="text-sm">Just passing by? A receipt photo print is {formatRM(PRICING.receiptPhoto)}, no visit needed.</p>
      </div>
    </div>
  );
}
