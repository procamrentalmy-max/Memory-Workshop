import type { Metadata } from "next";
import { PassportBooth } from "./PassportBooth";

export const metadata: Metadata = { title: "Passport photo", robots: { index: false } };

/** A passport photo station: no menu or links to the rest of the site. */
export default function PassportPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="px-4 pb-4 pt-6 text-center">
        <p className="font-hand text-xl text-accent">Memory Workshop</p>
        <h1 className="font-display text-3xl font-semibold">Passport photo</h1>
      </header>
      <PassportBooth />
    </div>
  );
}
