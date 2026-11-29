// Fonts for text on photo strips, served by the site (next/font). Not preloaded: each one downloads the
// first time it's shown (in the font picker) or drawn.
import {
  Abril_Fatface, Amatic_SC, Bebas_Neue, Bungee, Caveat, Cherry_Bomb_One, Chewy, Dancing_Script, Fredoka, Gaegu, Great_Vibes, Monoton,
  Pacifico, Patrick_Hand, Permanent_Marker, Playfair_Display, Press_Start_2P, Rubik_Bubbles, Shrikhand, Special_Elite, Yellowtail,
} from "next/font/google";
import type { FontId } from "@/lib/strips";

// next/font needs each call written out in full (no shared option objects).
const caveat = Caveat({ subsets: ["latin"], weight: "700", display: "swap", preload: false });
const gaegu = Gaegu({ subsets: ["latin"], weight: "700", display: "swap", preload: false });
const patrick = Patrick_Hand({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], weight: "700", display: "swap", preload: false });
const vibes = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const yellowtail = Yellowtail({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const cherry = Cherry_Bomb_One({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const chewy = Chewy({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const bubbles = Rubik_Bubbles({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const fredoka = Fredoka({ subsets: ["latin"], weight: "600", display: "swap", preload: false });
const shrikhand = Shrikhand({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const abril = Abril_Fatface({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], weight: "700", display: "swap", preload: false });
const typewriter = Special_Elite({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const pixel = Press_Start_2P({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const monoton = Monoton({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const amatic = Amatic_SC({ subsets: ["latin"], weight: "700", display: "swap", preload: false });
const bungee = Bungee({ subsets: ["latin"], weight: "400", display: "swap", preload: false });

const LOADED = {
  caveat, gaegu, patrick, marker, pacifico, dancing, vibes, yellowtail, cherry, chewy, bubbles, fredoka, shrikhand, bebas, abril, playfair,
  typewriter, pixel, monoton, amatic, bungee,
} satisfies Record<FontId, { style: { fontFamily: string; fontWeight?: number } }>;

/** CSS font-family and weight for a strip font. */
export function fontStyle(id: FontId): { fontFamily: string; fontWeight: number } {
  const f = (LOADED[id] ?? LOADED.caveat).style;
  return { fontFamily: f.fontFamily, fontWeight: f.fontWeight ?? 400 };
}

/** Canvas font string, e.g. `700 40px '__Caveat_123', '__Caveat_Fallback_123'`. */
export const canvasFont = (id: FontId, px: number) => {
  const s = fontStyle(id);
  return `${s.fontWeight} ${px}px ${s.fontFamily}`;
};

/** Waits until these fonts have downloaded (so the canvas draws with them, not a fallback). */
export async function loadFonts(ids: Iterable<FontId>) {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([...new Set(ids)].map((id) => document.fonts.load(canvasFont(id, 40), "Aa♡").catch(() => [])));
}
