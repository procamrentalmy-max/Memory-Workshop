import type { Metadata } from "next";
import { LenticularMaker } from "./LenticularMaker";

export const metadata: Metadata = {
  title: "Lenticular strips",
  description: "Make lenticular shifting pictures: interlace 2 to 4 photos into 14.8 × 5 cm strips, four to an A5 sheet, ready to print.",
};

export default function LenticularPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-hand text-2xl text-accent">shifting badges</p>
      <h1 className="font-display text-4xl font-semibold">Lenticular strips</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        Pick 2 to 4 photos for each strip. We slice and interlace them to match your lens sheet, so the picture changes as you
        tilt it. Everything happens on this device: your photos are never uploaded.
      </p>
      <LenticularMaker />
    </div>
  );
}
