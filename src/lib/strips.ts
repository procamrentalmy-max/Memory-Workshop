// Photobooth strips: one A5 photo print (210 × 148 mm, landscape) cut into 4 strips of 52.5 × 148 mm.
// Each strip is a little design: a background, photo frames, stickers and text. Everything is placed in mm
// from the strip's top-left corner, by its centre (x, y), size (w × h) and rotation (degrees, clockwise).
// Shared by the editor, the order checks on the server, the worker page and the print file.
import type { PhotoFill } from "./types";

export const STRIP_MM = { w: 52.5, h: 148 };
export const STRIPS_PER_SHEET = 4;
export const STRIP_SHEET_MM = { w: STRIP_MM.w * STRIPS_PER_SHEET, h: STRIP_MM.h }; // A5 landscape
export const MAX_STRIP_ELEMENTS = 80;
export const MAX_TEXT_LENGTH = 80;

/** Background patterns, drawn by code (sharp at any size): `c` is the background, `c2` the pattern. */
export const PATTERNS = [
  { id: "dots", label: "Polka dots" },
  { id: "dots-big", label: "Big dots" },
  { id: "dots-tiny", label: "Tiny dots" },
  { id: "gingham", label: "Gingham" },
  { id: "gingham-big", label: "Big gingham" },
  { id: "checker", label: "Checks" },
  { id: "wavy-checks", label: "Wavy checks" },
  { id: "plaid", label: "Plaid" },
  { id: "argyle", label: "Argyle" },
  { id: "harlequin", label: "Harlequin" },
  { id: "stripes", label: "Stripes" },
  { id: "diagonal", label: "Diagonal stripes" },
  { id: "candy", label: "Candy stripes" },
  { id: "rainbow", label: "Pastel rainbow" },
  { id: "groovy", label: "Groovy waves" },
  { id: "waves", label: "Waves" },
  { id: "chevron", label: "Chevron" },
  { id: "zigzag", label: "Zigzag lines" },
  { id: "scallops", label: "Scallops" },
  { id: "sunburst", label: "Sunburst" },
  { id: "halftone", label: "Halftone" },
  { id: "hearts", label: "Hearts" },
  { id: "hearts-line", label: "Doodle hearts" },
  { id: "stars", label: "Stars" },
  { id: "sparkles", label: "Sparkles" },
  { id: "moons", label: "Moons & stars" },
  { id: "ditsy", label: "Ditsy flowers" },
  { id: "daisies", label: "Daisies" },
  { id: "cherries", label: "Cherries" },
  { id: "bows", label: "Bows" },
  { id: "clouds", label: "Clouds" },
  { id: "bubbles", label: "Bubbles" },
  { id: "confetti", label: "Confetti" },
  { id: "terrazzo", label: "Terrazzo" },
  { id: "leopard", label: "Leopard" },
  { id: "cow", label: "Cow print" },
  { id: "grid", label: "Grid paper" },
  { id: "dot-grid", label: "Dot grid" },
  { id: "notebook", label: "Notebook" },
  { id: "kraft", label: "Speckled paper" },
  { id: "film", label: "Film strip" },
] as const;
export type PatternId = (typeof PATTERNS)[number]["id"];

/** Colour pairs for the background gallery: [name, background, pattern]. */
export const PALETTES: [string, string, string][] = [
  ["Strawberry milk", "#fde2e4", "#f48fb1"],
  ["Cherry", "#ffffff", "#d62839"],
  ["Butter", "#fff6d5", "#f2c14e"],
  ["Matcha", "#eef4e6", "#7fae7a"],
  ["Sky", "#e7f3fc", "#6fa8dc"],
  ["Lavender", "#f1ebfb", "#a78bdb"],
  ["Peach", "#fff1e8", "#ff9a76"],
  ["Mocha", "#f3ebe2", "#8d6e63"],
  ["Mint & coral", "#e4f6ef", "#ff7f6e"],
  ["Bubblegum", "#ffd6e8", "#ffffff"],
  ["Navy", "#1f2a44", "#f5e6b8"],
  ["Black & white", "#ffffff", "#1b1b1b"],
  ["Night", "#141414", "#f2f2f2"],
  ["Kraft", "#c9a77c", "#5d4330"],
];

export const PATTERN_IDS: readonly string[] = PATTERNS.map((p) => p.id);

export type StripBg =
  | { kind: "solid"; c: string }
  | { kind: "gradient"; c: string; c2: string } // top to bottom
  | { kind: "pattern"; pattern: PatternId; c: string; c2: string } // c = background, c2 = pattern
  | { kind: "image"; id: string; c: string }; // a studio background picture (uploaded on the admin page); c shows while it loads

/** Studio background pictures are stored as "<uuid>.jpg", already cut to the strip's size. */
export const BG_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Where a studio background picture is served from (`thumb`: its small preview). */
export const backgroundSrc = (id: string, thumb = false) => `/api/backgrounds/${id}${thumb ? "?size=thumb" : ""}`;
/** Pixel size of an uploaded background: the strip at 400 dpi. */
export const BG_PX = { w: Math.round((52.5 / 25.4) * 400), h: Math.round((148 / 25.4) * 400) };

type Placed = { id: string; x: number; y: number; w: number; h: number; rot: number };
export type StripPhoto = Placed & { kind: "photo"; radius: number; border?: string; photo?: PhotoFill };
/** `src` is "<chunk>:<name>" for library stickers (e.g. "fe.symbols:red-heart") or "deco:<name>" for our own decorations. */
export type StripSticker = Placed & { kind: "sticker"; src: string; c?: string; flip?: boolean };
/** Text is drawn centred on (x, y); w × h is its measured box (for selecting it). `size` is the font size in mm. */
export type StripText = Placed & { kind: "text"; text: string; font: FontId; c: string; size: number; outline?: string };
export type StripElement = StripPhoto | StripSticker | StripText;

export type Strip = { bg: StripBg; els: StripElement[] };
export type StripSheet = { strips: Strip[] }; // always STRIPS_PER_SHEET strips, left to right

/** Fonts for text (loaded from Google Fonts by the editor; see app/strips/fonts.ts). */
export const FONTS = [
  { id: "caveat", label: "Caveat" },
  { id: "gaegu", label: "Gaegu" },
  { id: "patrick", label: "Patrick Hand" },
  { id: "marker", label: "Marker" },
  { id: "pacifico", label: "Pacifico" },
  { id: "dancing", label: "Dancing Script" },
  { id: "vibes", label: "Great Vibes" },
  { id: "yellowtail", label: "Yellowtail" },
  { id: "cherry", label: "Cherry Bomb" },
  { id: "chewy", label: "Chewy" },
  { id: "bubbles", label: "Bubbles" },
  { id: "fredoka", label: "Fredoka" },
  { id: "shrikhand", label: "Shrikhand" },
  { id: "bebas", label: "Bebas Neue" },
  { id: "abril", label: "Abril Fatface" },
  { id: "playfair", label: "Playfair" },
  { id: "typewriter", label: "Typewriter" },
  { id: "pixel", label: "Pixel" },
  { id: "monoton", label: "Monoton" },
  { id: "amatic", label: "Amatic" },
  { id: "bungee", label: "Bungee" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const FONT_IDS: readonly string[] = FONTS.map((f) => f.id);

/** Colours offered everywhere (backgrounds, text, recolourable stickers). */
export const PALETTE = [
  "#ffffff", "#fff7ec", "#fde2e4", "#f9c6d3", "#f48fb1", "#e85d8f", "#d81b60", "#c4553a",
  "#ff8a5b", "#ffb74d", "#ffe082", "#fff59d", "#dcedc8", "#a5d6a7", "#66bb6a", "#2e7d32",
  "#b2ebf2", "#81d4fa", "#64b5f6", "#1e88e5", "#283593", "#d1c4e9", "#b39ddb", "#7e57c2",
  "#d7ccc8", "#a1887f", "#6d4c41", "#e0e0e0", "#9e9e9e", "#424242", "#1b1b1b", "#000000",
];

export const isColour = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export const STICKER_SRC_RE = /^(deco|[a-z]{2,5}\.[a-z]{3,12}):[a-z0-9-]{1,64}$/;

export const newElId = () => Math.random().toString(36).slice(2, 10);
const M = 3.5; // side margin, mm
const FRAME_W = STRIP_MM.w - 2 * M;

/** Ready-made photo layouts: frames stacked down the strip, leaving room at the bottom for a caption. */
export const LAYOUTS = [
  { id: "4", label: "4 photos", frames: stack(4, 30, 3) },
  { id: "4full", label: "4 photos, no caption", frames: stack(4, 33, 3, M) },
  { id: "3", label: "3 photos", frames: stack(3, 38, 3.5) },
  { id: "3big", label: "3 photos, big caption", frames: stack(3, 33, 3) },
  { id: "2", label: "2 photos", frames: stack(2, 56, 4) },
  { id: "1", label: "1 big photo", frames: stack(1, 112, 0) },
] as const;
export type LayoutId = (typeof LAYOUTS)[number]["id"];

function stack(n: number, h: number, gap: number, top = M): { x: number; y: number; w: number; h: number }[] {
  return Array.from({ length: n }, (_, i) => ({ x: STRIP_MM.w / 2, y: top + h / 2 + i * (h + gap), w: FRAME_W, h }));
}

/** Puts a layout's frames on a strip, keeping the photos already chosen (in order) and every sticker and text. */
export function applyLayout(strip: Strip, layoutId: LayoutId): Strip {
  const layout = LAYOUTS.find((l) => l.id === layoutId) ?? LAYOUTS[0];
  const old = strip.els.filter((e): e is StripPhoto => e.kind === "photo");
  const style = old[0] ?? { radius: 0, border: undefined };
  const frames: StripPhoto[] = layout.frames.map((f, i) => ({
    kind: "photo", id: newElId(), ...f, rot: 0, radius: style.radius, ...(style.border ? { border: style.border } : {}),
    ...(old[i]?.photo ? { photo: old[i].photo } : {}),
  }));
  return { ...strip, els: [...frames, ...strip.els.filter((e) => e.kind !== "photo")] };
}

/** Where the caption goes under a layout's frames (centre of the free space at the bottom). */
export function captionY(strip: Strip) {
  const bottom = Math.max(0, ...strip.els.filter((e) => e.kind === "photo").map((e) => e.y + e.h / 2));
  return bottom > STRIP_MM.h - 8 ? STRIP_MM.h - 8 : (bottom + STRIP_MM.h) / 2;
}

/** Templates to start from: a background, a layout and a few decorations. */
export type StripTemplate = { id: string; label: string; strip: Strip };
const tpl = (id: string, label: string, bg: StripBg, layout: LayoutId, extra: Omit<StripElement, "id">[], frame: Partial<StripPhoto> = {}): StripTemplate => {
  const base = applyLayout({ bg, els: [] }, layout);
  const els = base.els.map((e) => (e.kind === "photo" ? { ...e, radius: 0, ...frame } : e));
  return { id, label, strip: { bg, els: [...els, ...extra.map((e) => ({ ...e, id: newElId() }) as StripElement)] } };
};
const txt = (text: string, font: FontId, c: string, y: number, size: number, extra: Partial<StripText> = {}): Omit<StripText, "id"> =>
  ({ kind: "text", text, font, c, size, x: STRIP_MM.w / 2, y, w: 40, h: size, rot: 0, ...extra });
const stk = (src: string, x: number, y: number, w: number, rot = 0, c?: string, h = w): Omit<StripSticker, "id"> =>
  ({ kind: "sticker", src, x, y, w, h, rot, ...(c ? { c } : {}) });

export const TEMPLATES: StripTemplate[] = [
  tpl("classic", "Classic white", { kind: "solid", c: "#ffffff" }, "4", [txt("our day ♡", "caveat", "#1b1b1b", 140.2, 8)]),
  tpl("film", "Film strip", { kind: "pattern", pattern: "film", c: "#1b1b1b", c2: "#ffffff" }, "4", [
    txt("SMILE", "bebas", "#ffffff", 140, 8.5, { size: 8.5 }),
  ], {}),
  tpl("pink", "Pink gingham", { kind: "pattern", pattern: "gingham", c: "#fde2e4", c2: "#f48fb1" }, "4", [
    stk("deco:bow", 44, 6, 12, 12, "#e85d8f"), txt("besties", "pacifico", "#d81b60", 140.5, 7.5),
    stk("deco:sparkle", 8, 138, 6, 0, "#e85d8f"), stk("deco:heart", 46, 143, 5, -12, "#e85d8f"),
  ], { radius: 2, border: "#ffffff" }),
  tpl("cherry", "Cherry", { kind: "solid", c: "#fff7ec" }, "3", [
    stk("fe.food:cherries", 42, 131, 11, 10), txt("sweet", "cherry", "#c4553a", 136, 9),
    stk("deco:checker-band", 26.25, 145.5, 52.5, 0, "#c4553a", 5.25),
  ], { radius: 3 }),
  tpl("night", "Starry night", { kind: "gradient", c: "#283593", c2: "#7e57c2" }, "4", [
    txt("good times", "yellowtail", "#fff59d", 140.5, 7.5), stk("deco:sparkle", 7, 140, 5, 0, "#fff59d"), stk("deco:star", 46, 139, 5, 15, "#fff59d"),
  ], { radius: 1.5, border: "#ffffff" }),
  tpl("dots", "Polka dots", { kind: "pattern", pattern: "dots", c: "#fff59d", c2: "#ffffff" }, "3big", [
    txt("hello!", "bubbles", "#e85d8f", 126, 11), stk("noto.smileys:smiling-face-with-hearts", 41, 138, 12, 12), stk("deco:sparkles", 11, 139, 10, 0, "#e85d8f"),
  ], { radius: 6 }),
  tpl("mint", "Mint grid", { kind: "pattern", pattern: "grid", c: "#ffffff", c2: "#a5d6a7" }, "2", [
    stk("deco:washi-stripes", 26.25, 4, 24, -4, "#66bb6a", 6), txt("memories", "gaegu", "#2e7d32", 136, 8.5),
  ], { border: "#ffffff" }),
  tpl("hearts", "Hearts", { kind: "pattern", pattern: "hearts", c: "#ffffff", c2: "#f9c6d3" }, "4", [
    txt("xoxo", "shrikhand", "#d81b60", 140.5, 8),
  ], { radius: 2 }),
];

/** Every photo on the sheet (photos copied to several strips count once per strip). */
export function stripPhotos(sheet: StripSheet): PhotoFill[] {
  return sheet.strips.flatMap((s) => s.els.flatMap((e) => (e.kind === "photo" && e.photo ? [e.photo] : [])));
}

/** A new sheet: the classic template on all four strips. */
export function newStripSheet(): StripSheet {
  return { strips: Array.from({ length: STRIPS_PER_SHEET }, () => cloneStrip(TEMPLATES[0].strip)) };
}

/** A copy of a strip with fresh element ids. */
export const cloneStrip = (s: Strip): Strip => ({ bg: { ...s.bg }, els: s.els.map((e) => ({ ...e, id: newElId() })) });
