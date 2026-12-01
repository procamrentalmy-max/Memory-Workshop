import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatRM, to12h } from "@/lib/data";
import { layout } from "@/lib/collage";
import { orderPhotoFiles } from "@/lib/orderPhotos";
import { orderPackages, photoCount } from "@/lib/pricing";
import { PHOTO_KEEP_DAYS, getBookings, getCafeMenu, getPhotoCleanupReport } from "@/lib/store";
import { siteFileSrc } from "@/lib/types";
import { listTags, tagStats } from "@/lib/tags";
import { tagStorage } from "@/lib/tagStorage";
import { TAG_LENGTHS, lengthLabel } from "@/lib/tagFormat";
import { qrSvg, siteBase } from "@/lib/siteUrl";
import { createTagBatch, removeTagVideo, toggleTag } from "./actions";
import { CopyButton } from "./CopyButton";
import { MenuUploader } from "./MenuUploader";
import { BackgroundManager } from "./BackgroundManager";
import { listBackgrounds } from "@/lib/backgrounds";
import { PhotoCleanupButton } from "./PhotoCleanupButton";
import { CafePhotoUploader } from "./CafePhotoUploader";
import { LogoutButton } from "../admin-login/LogoutButton";
import { VisitorStats } from "./VisitorStats";
import { currentCafePhoto } from "@/lib/cafePhoto";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

async function CafeMenuStatus() {
  await connection();
  const menu = await getCafeMenu();
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card p-6 shadow-sm">
      <p className="text-sm">
        {menu ? (
          <>
            Current menu uploaded {new Date(menu.uploadedAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
            <a href={siteFileSrc(menu.file)} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">View PDF</a>
          </>
        ) : (
          <span className="text-ink-soft">No menu uploaded yet. The shop page shows the drinks list until you add one.</span>
        )}
      </p>
      <MenuUploader hasMenu={Boolean(menu)} />
    </div>
  );
}

async function CafePhotoStatus() {
  await connection();
  const src = await currentCafePhoto();
  const link = `${siteBase()}/cafe`;
  return (
    <div className="mt-4 flex flex-wrap items-start gap-6 rounded-2xl bg-card p-6 shadow-sm">
      <div className="w-40 shrink-0 overflow-hidden rounded-xl bg-[#fbf4e6] ring-1 ring-line">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="The café photobooth picture" className="block w-full" />
        ) : (
          <p className="p-4 text-center text-xs text-ink-soft">No picture yet</p>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm">
          The page:{" "}
          <a href="/cafe" target="_blank" rel="noreferrer" className="font-semibold text-accent underline">{link}</a>{" "}
          <CopyButton text={link} />
        </p>
        <CafePhotoUploader hasPhoto={Boolean(src)} />
      </div>
    </div>
  );
}

async function StripBackgrounds() {
  const list = await listBackgrounds({ includeHidden: true }).catch((e: Error) => e);
  if (list instanceof Error) return <p className="mt-4 text-sm text-accent">{list.message}</p>;
  return <BackgroundManager backgrounds={list} />;
}

async function PhotoCleanup() {
  await connection();
  const r = await getPhotoCleanupReport();
  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  const stat = (label: string, value: string, note?: string) => (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="font-display text-2xl font-semibold">{value}</dd>
      {note && <dd className="text-xs text-ink-soft">{note}</dd>}
    </div>
  );
  return (
    <div className="mt-4 flex flex-wrap items-end justify-between gap-6 rounded-2xl bg-card p-6 shadow-sm">
      <dl className="flex flex-wrap gap-x-10 gap-y-4">
        {stat("Photos stored", String(r.total), mb(r.totalBytes))}
        {stat("In orders", String(r.booked), "kept until the bill is settled")}
        {stat("Drafts", String(r.drafts), `kept ${PHOTO_KEEP_DAYS} days after last use`)}
        {stat("Expired", String(r.expired.length), mb(r.expiredBytes))}
      </dl>
      <PhotoCleanupButton count={r.expired.length} bytes={r.expiredBytes} />
    </div>
  );
}

/** The QR code for the studio's tables: opens the photo pages in "at the studio" mode. */
/** QR codes to print for the studio: tables (check in and open the tools) and the photobooth queue. */
async function StudioQr() {
  await connection();
  const base = await siteBase();
  const codes = [
    { file: "table-qr-my-page.svg", title: "Tables: check in & make things", text: "Opens the customer's page: their check-in QR, then photo strips, prints and stickers.", url: `${base}/me` },
    { file: "photobooth-qr.svg", title: "Photobooth: book or join the queue", text: "Put this by the photobooth rooms and the front desk.", url: `${base}/photobooth` },
  ];
  const svgs = await Promise.all(codes.map((c) => qrSvg(c.url)));
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {codes.map((c, i) => (
        <div key={c.file} className="flex items-start gap-4 rounded-xl border border-line bg-card p-4">
          <div className="w-32 shrink-0 [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label={`QR code: ${c.title}`} dangerouslySetInnerHTML={{ __html: svgs[i] }} />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{c.title}</p>
            <p className="mt-1 text-xs text-ink-soft">{c.text}</p>
            <p className="mt-1 break-all font-mono text-xs text-ink-soft">{c.url}</p>
            <a download={c.file} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgs[i])}`} className="btn btn-primary mt-3 !px-4 !py-2 text-sm">
              Download QR code
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}

const R2_FREE_BYTES = 10 * 1024 ** 3;

async function NfcTags() {
  await connection();
  const [tags, stats, base] = await Promise.all([listTags(200), tagStats(), siteBase()]);
  const storage = tagStorage();
  const avg = stats.videos ? stats.bytes / stats.videos : 3 * 1024 ** 2;
  const fitMore = Math.max(0, Math.floor((R2_FREE_BYTES - stats.bytes) / avg));
  const batches = [...new Set(tags.map((t) => t.batch).filter((b): b is string => !!b))];
  return (
    <div className="mt-4 space-y-5">
      {!storage ? (
        <p className="rounded-xl border border-accent/40 bg-accent/5 p-4 text-sm">
          <strong>Video storage isn&apos;t connected yet.</strong> Buyers can&apos;t add videos until the Cloudflare R2 keys are added
          in Vercel (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL). See the README.
        </p>
      ) : (
        <p className="text-xs text-ink-soft">Videos are stored in {storage.name}.</p>
      )}
      {base.includes("vercel.app") && (
        <p className="rounded-xl bg-mustard/15 p-4 text-sm">
          These links use <strong>{base}</strong>. Connect your own domain (and set NEXT_PUBLIC_SITE_URL) before writing tags
          you sell, so they keep working if the website ever moves.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Tags made", String(stats.tags)],
          ["With a video", String(stats.videos)],
          ["Video storage", `${(stats.bytes / 1024 ** 2).toFixed(1)} MB`],
          ["Views", String(stats.views)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-card p-3"><dt className="text-xs text-ink-soft">{k}</dt><dd className="font-display text-2xl font-semibold">{v}</dd></div>
        ))}
      </dl>
      <p className="text-xs text-ink-soft">
        About {fitMore.toLocaleString()} more videos fit in R2&apos;s free 10 GB at {(avg / 1024 ** 2).toFixed(1)} MB each. Views are free on R2.
      </p>

      <form action={createTagBatch} className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-card p-4">
        <label className="text-sm font-semibold">
          Make new tags
          <input name="count" type="number" min={1} max={200} defaultValue={10} required className="mt-1 block w-24 rounded-md border border-line px-2 py-1.5 font-normal" />
        </label>
        <label className="text-sm font-semibold">
          Video length
          <select name="seconds" defaultValue="10" className="mt-1 block rounded-md border border-line bg-white px-2 py-1.5 font-normal">
            {TAG_LENGTHS.map((s) => <option key={s} value={s}>Up to {lengthLabel(s)}</option>)}
          </select>
        </label>
        <button className="btn btn-primary !px-4 !py-2 text-sm">Create</button>
        <p className="w-full text-xs text-ink-soft">
          Each tag gets its own link (write it onto the NFC tag) and a setup code (print it on the card that goes with the tag).
        </p>
      </form>

      {tags.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold">Download links &amp; codes (CSV):</span>
            <a href="/api/admin/tags" className="text-accent underline">all tags</a>
            {batches.slice(0, 5).map((b) => (
              <a key={b} href={`/api/admin/tags?batch=${encodeURIComponent(b)}`} className="text-accent underline">batch {b}</a>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-paper-2 text-ink-soft">
                <tr>{["Link (write onto the tag)", "Setup code", "Video", "Views", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {tags.map((t) => (
                  <tr key={t.id} className={`border-t border-line align-top ${t.disabled ? "opacity-50" : ""}`}>
                    <td className="px-3 py-2">
                      <a href={`/v/${t.id}`} target="_blank" rel="noreferrer" className="font-mono text-xs underline">{base}/v/{t.id}</a>
                      <span className="ml-2"><CopyButton text={`${base}/v/${t.id}`} /></span>
                      <span className="block text-[11px] text-ink-soft">up to {t.maxSeconds} s · batch {t.batch ?? "—"}</span>
                    </td>
                    <td className="px-3 py-2 font-mono">{t.setupCode}</td>
                    <td className="px-3 py-2 text-xs">
                      {t.videoFile
                        ? `Added ${new Date(t.videoUpdatedAt!).toLocaleDateString("en-MY", { day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" })} · ${((t.videoBytes ?? 0) / 1024 ** 2).toFixed(1)} MB · ${t.videoSeconds ?? "?"} s`
                        : <span className="text-ink-soft">Not set up yet</span>}
                    </td>
                    <td className="px-3 py-2">{t.views}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-3 text-xs font-semibold">
                        {t.videoFile && (
                          <form action={removeTagVideo}><input type="hidden" name="id" value={t.id} /><button className="text-accent hover:underline">Remove video</button></form>
                        )}
                        <form action={toggleTag}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="disabled" value={t.disabled ? "0" : "1"} />
                          <button className="text-ink-soft hover:underline">{t.disabled ? "Turn on" : "Turn off"}</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

async function BookingList() {
  await connection();
  const bookings = await getBookings();
  if (bookings.length === 0) return <p className="mt-6 text-ink-soft">No bookings yet.</p>;
  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-card">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="bg-paper-2 text-ink-soft">
          <tr>
            {["Ref", "Arrival", "Guests", "Name & contact", "Packages & photo pages", "Photos", "Drinks", "Payment", "Total"].map((h) => (
              <th key={h} className="px-3 py-2 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.reference} className="border-t border-line align-top">
              <td className="px-3 py-2 font-mono text-xs">
                {b.reference}
                <span className="mt-1 block font-sans text-[11px] text-ink-soft">{b.settledAt ? "Settled" : b.printedAt ? "Printed" : "Open"}</span>
              </td>
              <td className="px-3 py-2">
                {b.walkIn && <span className="block text-xs font-bold text-accent">In store{b.tableLabel ? ` · Table ${b.tableLabel}` : ""}</span>}
                {b.visitDate}<br />{b.arrivalTime && to12h(b.arrivalTime)}
              </td>
              <td className="px-3 py-2">{b.walkIn ? "—" : b.order.visit?.people}</td>
              <td className="px-3 py-2">{b.name}<br /><span className="text-xs text-ink-soft">{b.email} · {b.phone}</span></td>
              <td className="px-3 py-2">
                {orderPackages(b.order).map(([p, q]) => <span key={p.id} className="block font-semibold">{q} × {p.name}</span>)}
                {b.order.pages.map((p) =>
                  p.kind === "collage" ? `Photo collage (${p.collage.orientation}, ${layout(p.collage.root).leaves.length} sections)`
                    : p.kind === "shapes" ? `Photo shapes (${p.sheet.orientation}, ${p.sheet.shapes.length} photos)`
                    : p.kind === "stickers" ? `Sticker sheet (${p.size.toUpperCase()})`
                    : `Photo strips (A5, ${photoCount(p)} photos)`,
                ).join(", ") || "—"}
              </td>
              <td className="px-3 py-2">
                {(() => {
                  // Customer photos to print, in page order.
                  const files = orderPhotoFiles(b.order);
                  if (files.length && b.settledAt) return <span className="text-ink-soft">Deleted (bill settled)</span>;
                  return files.length ? (
                    <span className="flex flex-wrap gap-x-2">
                      {files.map((f, i) => (
                        <a key={f} href={`/api/photos/${f}`} target="_blank" rel="noreferrer" className="text-accent underline">Photo {i + 1}</a>
                      ))}
                    </span>
                  ) : "—";
                })()}
              </td>
              <td className="px-3 py-2">{Object.entries(b.order.drinks).map(([n, q]) => `${q}× ${n}`).join(", ") || "—"}</td>
              <td className="px-3 py-2">{b.payment}</td>
              <td className="px-3 py-2 font-semibold">{formatRM(b.totals.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const RANGES = [1, 7, 30, 90] as const;

async function Visitors({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const d = Number((await searchParams).days);
  const days = (RANGES as readonly number[]).includes(d) ? d : 30;
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Period">
        {RANGES.map((r) => (
          <a key={r} href={`/admin?days=${r}`} aria-current={r === days ? "true" : undefined}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${r === days ? "bg-ink text-paper" : "bg-card text-ink-soft ring-1 ring-line"}`}>
            {r === 1 ? "Today" : `Last ${r} days`}
          </a>
        ))}
      </div>
      <VisitorStats days={days} />
    </>
  );
}

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-semibold">Studio admin</h1>
        <div className="flex flex-wrap gap-2">
          <a href="/worker" className="btn btn-primary !px-4 !py-2 text-sm">Open the worker page (print orders) →</a>
          <LogoutButton />
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold">Visitors</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">How many people opened the website, from which country, and how many pages they opened.</p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Loading…</p>}><Visitors searchParams={props.searchParams} /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">Café photobooth page</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          A page for the café&apos;s photobooth tablet, with no links to the rest of the site: your picture with an &ldquo;Enter Photobooth&rdquo;
          button, then pick a filter, take 4 photos and design the strip. Any picture works, uploaded at full size and shown at its own shape.
        </p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Loading…</p>}><CafePhotoStatus /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">Café menu (PDF)</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Shown on the Shop &amp; Café page as a &ldquo;View our café menu&rdquo; button. Uploading a new one replaces the old one. PDF, under 4.4 MB.
        </p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Loading…</p>}><CafeMenuStatus /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">Photo strip backgrounds</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Pictures customers can choose as the background of their photobooth strips, on top of the built-in colours and patterns. Use
          pictures you have the rights to print (for example digital papers with a commercial licence). Each one is cut to the strip size
          here before it&apos;s saved.
        </p>
        <div className="mt-4">
          <Suspense fallback={<p className="text-ink-soft">Loading…</p>}><StripBackgrounds /></Suspense>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">In-store QR codes</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Print these for the studio. Design tools and printing open only during a customer&apos;s visit (after staff scan their
          check-in QR), so people online can&apos;t send print orders.
        </p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Loading…</p>}><StudioQr /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">NFC video tags</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Customers buy a tag, open its link (by tapping it, or typing the link) and add a 10-second video with the setup code
          from their card. After that, tapping the tag plays the video. Videos are kept for good and stored in Cloudflare R2,
          not Supabase.
        </p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Loading…</p>}><NfcTags /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">Customer photos</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Photos in an order are kept for printing until the bill is settled on the worker page, then deleted straight away
          (if nobody settles it, they go at the end of the day after the visit). Photos customers replace or discard are
          deleted at once; unfinished pages left in a browser are deleted after {PHOTO_KEEP_DAYS} days without use.
          Expired photos are deleted automatically every hour; the button does it straight away.
        </p>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Counting photos…</p>}><PhotoCleanup /></Suspense>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold">Bookings</h2>
        <Suspense fallback={<p className="mt-6 text-ink-soft">Loading…</p>}><BookingList /></Suspense>
      </section>
    </div>
  );
}
