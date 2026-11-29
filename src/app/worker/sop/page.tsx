import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ACTIVITIES, BRACELETS, DRINKS, NFC_PRICES, NFC_STORAGE, PACKAGES, PASTRIES, PRICING, SHOP, STUDIO, activityById, formatRM, priceLabel,
} from "@/lib/data";
import { PrintCardButton } from "../welcome/PrintCardButton";

export const metadata: Metadata = { title: "Worker · SOP & what to say", robots: { index: false } };

const pkg = (id: string) => PACKAGES.find((p) => p.id === id)!;
const drink = (name: string) => DRINKS.find((d) => d.name === name)!;
const shopItem = (name: string) => SHOP.flatMap((g) => g.items).find((i) => i.name === name)!;
const bracelet = (name: string) => BRACELETS.find((b) => b.name === name)!;
const storage = (name: string) => NFC_STORAGE.find((h) => h.name === name)!;
const nfc = (name: string) => NFC_PRICES.find((n) => n.name === name)!.price;
const sen = (rm: number) => (rm < 1 ? `${Math.round(rm * 100)} sen` : formatRM(rm));
const short = (id: string) => activityById(id)!.short.toLowerCase();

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
  const one = pkg("one"), two = pkg("two");
  const monthly = storage("Monthly"), year = storage("1 year"), three = storage("3 years"), ten = storage("10 years");
  const extra = PRICING.extraHalfHour, withJewellery = PRICING.extraHalfHour + PRICING.jewelleryAccess;
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-hand text-2xl text-accent print:hidden">studio staff</p>
      <h1 className="font-display text-4xl font-semibold">SOP &amp; what to say</h1>
      <p className="mt-2 text-ink-soft">
        How we look after customers at {STUDIO.name}, and the words to use. Prices on this page always match the website.
      </p>
      <div className="mt-4 flex flex-wrap gap-3 print:hidden">
        <Link href="/worker" className="btn btn-ghost !py-2 text-sm">Print orders</Link>
        <Link href="/worker/welcome" className="btn btn-ghost !py-2 text-sm">Welcome QR</Link>
        <PrintCardButton label="Print this page" />
      </div>

      <div className="mt-8 space-y-8">
        <Section n={1} title="When a customer arrives">
          <p>Greet every customer, then ask if it&apos;s their first visit.</p>
          <Say>Hi, welcome to {STUDIO.name}! Is it your first time here?</Say>
          <p><strong>First time:</strong> show the welcome QR (worker page, or the counter card).</p>
          <Say>Please scan this QR code to create your account. It only takes a minute, and it keeps your NFC keychains, prints and bookings in one place.</Say>
          <p>When their page opens, help them add it to their home screen.</p>
          <Say>Let&apos;s add your page to your home screen, so next time you just tap the &ldquo;P&rdquo; icon and you&apos;re already logged in.</Say>
          <p><strong>Been here before:</strong></p>
          <Say>Welcome back! Just open your page from the &ldquo;P&rdquo; icon on your home screen.</Say>
          <p>
            Forgot their password? On the <Link href="/worker" className="underline">worker page</Link>, find them under Customers,
            check it&apos;s really them, and let them scan the one-time sign-in QR.
          </p>
        </Section>

        <Section n={2} title="Explaining the activities">
          <ul className="list-disc space-y-1 pl-5">
            {ACTIVITIES.map((a) => (
              <li key={a.id}><strong>{a.name}:</strong> {a.includes.join(", ")}.</li>
            ))}
          </ul>
          <Say>
            You can choose 1 activity for {formatRM(one.price)}, with {one.minutes} minutes in the studio, or 2 activities for{" "}
            {formatRM(two.price)} with an hour. We have photobooth collage designing, photo sticker collages, NFC keychains or
            magnets, and scrapbook making. Our most popular pair is NFC making with the photobooth.
          </Say>
          <Say>
            With scrapbook making, you get studio access, so you can use our stationery and free-flow papers. You choose 2 scrapbook
            mechanics, and you get 1 A5 photo print and a free accordion booklet.
          </Say>
          <p>The other activities don&apos;t include studio access (stationery and papers). Offer studio time:</p>
          <Say>
            Your activity takes {one.minutes} minutes. If you&apos;d like to use our stationery and papers too, studio time is{" "}
            {formatRM(extra)} per 30 minutes, or {formatRM(withJewellery)} with jewellery making.
          </Say>
          <p>Note which activities they choose (a booking shows the ones they ticked, e.g. {short("nfc")} and {short("photobooth")}).</p>
          <p>
            <strong>Photobooth:</strong> 15 minutes in the photobooth, then 30 minutes to design their 4 strips at their table on the{" "}
            <Link href="/strips" className="underline">photo strips page</Link> (from the table QR: Photo Prints, then &ldquo;Design your photo
            strips&rdquo;) and send them to print. Print the A5 borderless at actual size, then cut at the marks.
          </p>
          <Say>You have 15 minutes in the photobooth, then 30 minutes to design your strips. Add your photos, then decorate them with stickers, text and backgrounds. When you&apos;re happy, press &ldquo;Send to print&rdquo; and we&apos;ll bring them over.</Say>
        </Section>

        <Section n={3} title="When their time is up (no grace period)">
          <p>There&apos;s no grace period. When their {one.minutes} minutes (or hour) is up, let them know politely.</p>
          <Say>
            Excuse me, just letting you know your studio time is up. If you&apos;d like to extend or buy another activity, please visit the
            front desk.
          </Say>
          <Say>
            You can add studio time, with our stationery and free-flow papers: {formatRM(extra)} for 30 minutes, or{" "}
            {formatRM(withJewellery)} with jewellery making.
          </Say>
          <p>Papers during studio time:</p>
          <Say>
            Papers are free-flow, including the colourful card papers. The premium papers are {sen(PRICING.premiumPaper[0])} to{" "}
            {formatRM(PRICING.premiumPaper[1])} per A4 sheet.
          </Say>
        </Section>

        <Section n={4} title="What's free">
          <Say>Water is free-flow, and we bring round a pastry tasting every hour.</Say>
        </Section>

        <Section n={5} title="NFC keychains, magnets & storage">
          <p>An NFC tag plays a video or music when tapped with any phone. No app needed.</p>
          <Say>
            Your NFC keychain or magnet comes with 2 months of free storage, for up to 10 NFC. After that it&apos;s{" "}
            {formatRM(monthly.price)} a month, or {formatRM(year.price)} for a year, which is just {year.perMonth}. For 3 years it&apos;s{" "}
            {formatRM(three.price)}, {three.perMonth}, for up to 20 NFC, or 10 years for {formatRM(ten.price)}, {ten.perMonth}, for up to
            30 NFC.
          </Say>
          <p>If they hesitate at the longer plans:</p>
          <Say>
            If {formatRM(ten.price)} feels like too big a commitment, you can just start with the monthly plan. And if you don&apos;t use it
            anymore, you can simply stop paying.
          </Say>
          <table className="w-full text-left">
            <thead className="text-ink-soft"><tr><th className="py-1 font-semibold">Storage</th><th className="py-1 font-semibold">Price</th><th className="py-1 font-semibold">NFC</th><th className="py-1 font-semibold">Notes</th></tr></thead>
            <tbody>
              {NFC_STORAGE.map((h) => (
                <tr key={h.name} className="border-t border-dashed border-line">
                  <td className="py-1.5">{h.name}</td>
                  <td className="py-1.5 font-semibold">{h.price ? `${formatRM(h.price)}${h.per ? ` ${h.per}` : ""}` : "Free"}</td>
                  <td className="py-1.5">{h.limit}</td>
                  <td className="py-1.5 text-ink-soft">{h.note ?? h.perMonth}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Say>
            Each extra NFC tag is {formatRM(nfc("Music"))} for music, {formatRM(nfc("Video up to 10 seconds"))} for a 10-second video,{" "}
            {formatRM(nfc("Video up to 30 seconds"))} for 30 seconds, or {formatRM(nfc("Video up to 1 minute"))} for a minute, plus the
            badge, keychain or magnet.
          </Say>
        </Section>

        <Section n={6} title="Bracelets & necklaces">
          <Say>
            Bracelets are {formatRM(bracelet("Bracelet").price)}, or 2 for {formatRM(bracelet("2 bracelets").price)}. Necklaces are{" "}
            {formatRM(bracelet("Necklace").price)}.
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

        <Section n={8} title="Photo prints & receipt photos">
          <Say>
            Design your photo sheet on our website, then send it to print from your table. Extra A4 photo sheets are{" "}
            {formatRM(PRICING.photoSheet)}, and A5 photo prints are {formatRM(PRICING.a5Print)}. Plain A4 printing is{" "}
            {formatRM(shopItem("A4 colour print (plain paper)").price)} in colour or {sen(shopItem("A4 black & white print (plain paper)").price)} in
            black and white.
          </Say>
          <Say>Just passing by? You can print a photo on receipt paper for {formatRM(PRICING.receiptPhoto)}. No booking needed.</Say>
          <p>New prints show on the <Link href="/worker" className="underline">worker page</Link>: download the PDF and print at actual size.</p>
        </Section>

        <Section n={9} title="When they leave">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Check their time: add any studio time ({formatRM(extra)} per 30 minutes, {formatRM(withJewellery)} with jewellery making).</li>
            <li>Add extra activities, NFC tags, storage plans, premium papers, bracelets, prints and café items to the bill.</li>
            <li>After they pay, press <strong>Bill settled</strong> on the worker page: their photos are deleted straight away.</li>
          </ol>
          <Say>Thank you for coming! Your NFC videos are on your page whenever you want to watch them. See you again soon.</Say>
        </Section>
      </div>
    </div>
  );
}
