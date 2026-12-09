"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";

/** The café photobooth (/cafe) runs as a kiosk: no site menu or footer, and no links out of it. */
const KioskContext = createContext(false);
export const useKiosk = () => useContext(KioskContext);
export function KioskProvider({ children }: { children: React.ReactNode }) {
  return <KioskContext.Provider value>{children}</KioskContext.Provider>;
}
export const isKioskPath = (p: string | null) => !!p && (p === "/cafe" || p.startsWith("/cafe/") || p === "/passport");

/** The site's menu and footer, left out on the kiosk pages. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return isKioskPath(usePathname()) ? null : <>{children}</>;
}
