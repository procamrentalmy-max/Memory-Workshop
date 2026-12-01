import type { Metadata } from "next";
import { KioskProvider } from "@/components/Kiosk";

export const metadata: Metadata = { title: { absolute: "Memory Workshop Cafe · Photobooth" }, robots: { index: false } };

/** The café photobooth kiosk: a cream page with the café's name on top, and no way out to the rest of the site. */
export default function CafeLayout({ children }: LayoutProps<"/cafe">) {
  return (
    <KioskProvider>
      <div className="min-h-screen bg-[#fbf4e6]">
        <header className="px-4 pb-2 pt-6 text-center sm:pt-8 landscape:h-[3.75rem] landscape:pb-0 landscape:pt-3">
          <p className="font-display text-3xl font-semibold tracking-tight text-[#5b3a29] sm:text-4xl landscape:text-3xl">Memory Workshop Cafe</p>
        </header>
        {children}
      </div>
    </KioskProvider>
  );
}
