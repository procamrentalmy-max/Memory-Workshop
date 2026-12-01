import type { Metadata } from "next";
import { PRICING, formatRM } from "@/lib/data";
import { VisitGate } from "@/components/VisitGate";
import { StickerMaker } from "./StickerMaker";

export const metadata: Metadata = {
  title: "Sticker maker",
  description: "Cut yourself, your friends or anything else out of your photos, add a sticker outline and print a sheet of stickers.",
};

export default function StickersPage() {
  return (
    <div className="mx-auto max-w-6xl px-3 pb-16 pt-6 sm:px-6 sm:pt-10">
      <p className="font-hand text-2xl text-accent">sticker printing</p>
      <h1 className="font-display text-3xl font-semibold sm:text-5xl">Sticker maker</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft sm:text-base">
        Cut people or things out of your photos, add a white outline, and print a sheet: {formatRM(PRICING.stickerA5)} for A5,{" "}
        {formatRM(PRICING.stickerA4)} for A4.
      </p>
      <div className="mt-5">
        <VisitGate tool="The sticker maker"><StickerMaker /></VisitGate>
      </div>
    </div>
  );
}
