"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { PageView, pageEditHref, pageLabel } from "@/components/PageView";
import { PRICING, formatRM } from "@/lib/data";
import { orderPhotoFiles } from "@/lib/orderPhotos";
import { pagesPrice, photoCount } from "@/lib/pricing";
import { notePhotos, releaseUnusedPhotos } from "../book/devicePhotos";
import { setOrder, useOrder } from "../book/orderStore";
import { sendToPrint, type PrintState } from "./actions";
import { useKiosk } from "@/components/Kiosk";
import { useRouter } from "next/navigation";

const isPhotoPage = (kind: string) => kind === "collage" || kind === "shapes" || kind === "strips" || kind === "stickers";

export function PrintOrder() {
  const order = useOrder();
  const kiosk = useKiosk(); // the café photobooth: only its own pages, and back to the start when done
  const router = useRouter();
  const [state, action, pending] = useActionState<PrintState, FormData>(sendToPrint, { status: "idle" });

  // Once sent, those pages leave this device's order (their photos now belong to the studio's print order).
  const sentIds = state.status === "success" ? state.sentIds.join(",") : "";
  useEffect(() => {
    if (!sentIds) return;
    const ids = sentIds.split(",");
    setOrder((o) => ({ ...o, pages: o.pages.filter((p) => !ids.includes(p.id)) }));
  }, [sentIds]);

  // The café photobooth goes back to its welcome screen a while after sending.
  useEffect(() => {
    if (!kiosk || state.status !== "success") return;
    const t = setTimeout(() => router.push("/cafe"), 60_000);
    return () => clearTimeout(t);
  }, [kiosk, state.status, router]);

  if (!order) return <p className="mt-6 text-ink-soft">Loading…</p>;

  if (state.status === "success" && kiosk) {
    return (
      <div className="mt-6 rounded-[2rem] bg-white p-8 text-center shadow-sm">
        <p className="text-5xl" aria-hidden>🖨️</p>
        <h2 className="mt-2 font-display text-3xl font-semibold">Sent to print, {state.name}!</h2>
        <p className="mt-2 text-ink-soft">Your photo strips are on their way. Collect and pay at the counter.</p>
        <p className="mt-4 text-sm text-ink-soft">Your order number</p>
        <p className="font-mono text-3xl font-bold tracking-wider">{state.reference}</p>
        <Link href="/cafe" className="mt-6 inline-block rounded-full bg-[#e8798f] px-8 py-3 font-display text-xl font-semibold text-white shadow-[0_5px_0_#c65b72]">
          Done ♡
        </Link>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="mt-6 rounded-2xl bg-card p-6 text-center shadow-sm">
        <p className="text-4xl" aria-hidden>🖨️</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Sent to print, {state.name}!</h2>
        <p className="mt-2 text-ink-soft">Our team will print your {state.photos} photo{state.photos === 1 ? "" : "s"} and bring them over.</p>
        <p className="mt-4 text-sm text-ink-soft">Your order number</p>
        <p className="font-mono text-3xl font-bold tracking-wider">{state.reference}</p>
        <p className="mt-4 text-sm">
          Pay at the counter when you collect them. Checked in? Then they&apos;re on your visit bill (prints that come with the Full Memory
          Package are taken off), and you&apos;ll see it all when you tap &ldquo;I&apos;m leaving&rdquo; on your page.
        </p>
        <p className="mt-2 text-xs text-ink-soft">Your photos are deleted once you&apos;ve paid.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/strips" className="btn btn-primary">Photo strips</Link>
          <Link href="/collage" className="btn btn-ghost">A4 photo prints</Link>
          <Link href="/stickers" className="btn btn-ghost">Stickers</Link>
          <Link href="/me" className="btn btn-ghost">My visit</Link>
        </div>
      </div>
    );
  }


  const pages = order.pages.filter((p) => isPhotoPage(p.kind));
  const photos = pages.reduce((sum, p) => sum + photoCount(p), 0);
  const remove = (id: string) => {
    const page = pages.find((p) => p.id === id);
    setOrder((o) => ({ ...o, pages: o.pages.filter((p) => p.id !== id) }));
    if (page) {
      notePhotos(orderPhotoFiles({ visit: null, drinks: {}, pages: [page] }));
      releaseUnusedPhotos();
    }
  };

  if (pages.length === 0 && kiosk) {
    return (
      <div className="mt-6 rounded-[2rem] bg-white p-8 text-center shadow-sm">
        <p className="text-ink-soft">Nothing to print yet.</p>
        <Link href="/cafe/booth" className="mt-4 inline-block rounded-full bg-[#e8798f] px-8 py-3 font-display text-xl font-semibold text-white shadow-[0_5px_0_#c65b72]">
          Take photos
        </Link>
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="mt-6 rounded-2xl bg-card p-6 shadow-sm">
        <p className="text-ink-soft">You haven&apos;t added any photo pages yet.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/strips" className="btn btn-primary">Design photo strips</Link>
          <Link href="/collage" className="btn btn-ghost">Make a photo page</Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-6">
      <input type="hidden" name="pages" value={JSON.stringify(pages)} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {pages.map((p) => (
          <li key={p.id} className="rounded-xl border border-line bg-card p-2">
            <PageView page={p} />
            <p className="mt-2 text-sm font-semibold">{pageLabel(p)}</p>
            <p className="text-xs text-ink-soft">{photoCount(p)} photo{photoCount(p) === 1 ? "" : "s"}</p>
            <div className="mt-1 flex gap-3 text-xs font-semibold">
              {kiosk ? (
                p.kind === "strips" && <Link href={`/cafe/design?edit=${p.id}`} className="hover:underline">Edit</Link>
              ) : (
                <Link href={pageEditHref(p)} className="hover:underline">Edit</Link>
              )}
              <button type="button" onClick={() => remove(p.id)} className="text-accent hover:underline">Remove</button>
            </div>
          </li>
        ))}
      </ul>
      {!kiosk && (
        <p className="flex flex-wrap gap-4 text-sm font-semibold text-accent">
          <Link href="/collage" className="underline">＋ Make another photo page</Link>
          <Link href="/strips" className="underline">＋ Design photo strips</Link>
        </p>
      )}

      <div className="rounded-2xl bg-card p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Your name
            <input name="name" required maxLength={60} autoComplete="given-name"
              aria-invalid={state.status === "error" && state.field === "name"}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" />
          </label>
          <label className="text-sm font-semibold">
            Table number <span className="font-normal text-ink-soft">(optional)</span>
            <input name="table" maxLength={20} inputMode="text" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" />
          </label>
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-sm text-ink-soft">
            A4 photo {formatRM(PRICING.photoSheet)}, photo strips {formatRM(PRICING.a5Print)}, stickers {formatRM(PRICING.stickerA5)} (A5) or{" "}
            {formatRM(PRICING.stickerA4)} (A4): {formatRM(pagesPrice(pages))} in all, paid at the counter.
          </span>
          <span className="shrink-0 font-display text-2xl font-semibold">{pages.length} sheet{pages.length === 1 ? "" : "s"} · {photos} photo{photos === 1 ? "" : "s"}</span>
        </div>
        {state.status === "error" && <p className="mt-3 text-sm font-semibold text-accent" role="alert">{state.message}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary mt-4 w-full disabled:opacity-60">
          {pending ? "Sending…" : "Send to print"}
        </button>
      </div>
    </form>
  );
}
