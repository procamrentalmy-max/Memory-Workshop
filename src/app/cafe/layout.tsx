import type { Metadata } from "next";
import { KioskProvider } from "@/components/Kiosk";

export const metadata: Metadata = { title: { absolute: "Memory Workshop Cafe · Photobooth" }, robots: { index: false } };

/** The café photobooth kiosk: a cream page with the café's name on top, and no way out to the rest of the site. */
export default function CafeLayout({ children }: LayoutProps<"/cafe">) {
  return (
    <KioskProvider>
      <div className="min-h-screen bg-[#fbf4e6]">
        <header className="px-4 pb-2 pt-6 text-center sm:pt-8">
          <p className="font-display text-3xl font-semibold tracking-tight text-[#5b3a29] sm:text-4xl">Memory Workshop Cafe</p>
        </header>
        {children}
      </div>
    </KioskProvider>
  );
}
