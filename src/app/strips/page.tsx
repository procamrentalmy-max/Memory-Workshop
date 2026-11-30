import type { Metadata } from "next";
import { Suspense } from "react";
import { PhotoKeepAlive } from "../book/PhotoKeepAlive";
import { StripEditor } from "./StripEditor";
import { VisitGate } from "@/components/VisitGate";

export const metadata: Metadata = {
  title: "Photo strips",
  description: "Design your own photobooth strips: 4 strips of 5.25 × 14.8 cm on one A5 print, with thousands of stickers, fonts and backgrounds.",
};

export default function StripsPage() {
  return (
    <div className="mx-auto max-w-6xl px-3 pb-16 pt-6 sm:px-6 sm:pt-10">
      <PhotoKeepAlive />
      <p className="font-hand text-2xl text-accent">photobooth</p>
      <h1 className="font-display text-3xl font-semibold sm:text-5xl">Design your photo strips</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft sm:text-base">
        Four strips of 5.25 × 14.8 cm on one A5 print. Add your photos, then decorate with stickers, text and backgrounds. Make all four
        the same, or each one different.
      </p>
      <div className="mt-5">
        <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
          <VisitGate tool="The photo strip designer"><StripEditor /></VisitGate>
        </Suspense>
      </div>
    </div>
  );
}
