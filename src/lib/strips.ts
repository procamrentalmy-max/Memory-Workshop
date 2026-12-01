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

/** Frames and borders drawn over the background (under the photos), in one colour `c`. */
export const FRAMES = [
  { id: "solid", label: "Border", c: "#ffffff", alt: "#1b1b1b" },
  { id: "thin", label: "Thin line", c: "#1b1b1b" },
  { id: "double", label: "Double line", c: "#1b1b1b" },
  { id: "stitch", label: "Stitched", c: "#ffffff", alt: "#1b1b1b" },
  { id: "dots", label: "Dotted", c: "#ffffff", alt: "#e85d8f" },
  { id: "rounded", label: "Rounded card", c: "#ffffff", alt: "#f8bbd0" },
  { id: "scallop", label: "Scalloped", c: "#ffffff", alt: "#f8bbd0" },
  { id: "wavy", label: "Wavy edge", c: "#ffffff", alt: "#bbdefb" },
  { id: "zigzag", label: "Pinked edge", c: "#ffffff", alt: "#c8e6c9" },
  { id: "lace", label: "Lace", c: "#ffffff", alt: "#e1bee7" },
  { id: "torn", label: "Torn paper", c: "#ffffff", alt: "#d7ccc8" },
  { id: "checks", label: "Check border", c: "#1b1b1b" },
  { id: "gingham", label: "Gingham border", c: "#e85d8f" },
  { id: "hearts", label: "Heart border", c: "#e85d8f" },
  { id: "stars", label: "Star border", c: "#ffca28" },
  { id: "film", label: "Film edges", c: "#1b1b1b" },
  { id: "ticket", label: "Ticket notches", c: "#ffffff", alt: "#1b1b1b" },
  { id: "corners", label: "Photo corners", c: "#1b1b1b" },
] as const;
export type FrameId = (typeof FRAMES)[number]["id"];
export const FRAME_IDS: readonly string[] = FRAMES.map((f) => f.id);
export type StripFrame = { id: FrameId; c: string };

/** How light a #rrggbb colour is, 0 (black) to 1 (white). */
function lightness(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  if (!/^#[0-9a-f]{6}/i.test(hex) || Number.isNaN(n)) return 1;
  const ch = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
/** A frame's starting colour on this background: its usual colour, or one that shows up if that would blend in. */
export function frameColour(id: FrameId, bg: StripBg): string {
  const f = FRAMES.find((x) => x.id === id) ?? FRAMES[0];
  const L = lightness(bg.c), shows = (c: string) => Math.abs(lightness(c) - L) >= 0.25;
  if (bg.kind === "image" || shows(f.c)) return f.c;
  if (L <= 0.4) return "#ffffff";
  if ("alt" in f && shows(f.alt)) return f.alt;
  return deeper(bg.c);
}
/** A richer, mid tone of the same hue as a pale #rrggbb colour (near-greys get ink black). */
function deeper(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l0 = (max + min) / 2;
  const s0 = d === 0 ? 0 : d / (1 - Math.abs(2 * l0 - 1));
  if (s0 < 0.12) return "#1b1b1b";
  const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  const s = Math.min(0.62, Math.max(0.45, s0)), l = 0.64;
  const a = s * Math.min(l, 1 - l);
  const f = (k: number) => { const t = (k + h / 30) % 12; return l - a * Math.max(-1, Math.min(t - 3, 9 - t, 1)); };
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

export type Strip = { bg: StripBg; frame?: StripFrame; els: StripElement[] };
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
const framed = (t: StripTemplate, frame: StripFrame): StripTemplate => ({ ...t, strip: { ...t.strip, frame } });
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
  framed(tpl("scallop", "Scalloped", { kind: "solid", c: "#f6c3d2" }, "4", [
    txt("sweet as pie", "caveat", "#c2185b", 140.4, 7.5), stk("deco:heart", 45, 143, 4.5, 12, "#e85d8f"),
  ], { radius: 1.5 }), { id: "scallop", c: "#ffffff" }),
  framed(tpl("cinema", "Cinema film", { kind: "solid", c: "#f4efe6" }, "4", [
    txt("TAKE ONE", "bebas", "#1b1b1b", 140.2, 8), stk("noto.objects:clapper-board", 45.5, 140, 6, 10),
  ]), { id: "film", c: "#1b1b1b" }),
  framed(tpl("stitched", "Stitched", { kind: "pattern", pattern: "gingham", c: "#e3f2fd", c2: "#90caf9" }, "3", [
    txt("picnic day", "gaegu", "#1565c0", 136, 8.5, { x: 24 }), stk("fe.food:strawberry", 46, 141, 6.5, 12),
  ], { radius: 2, border: "#ffffff" }), { id: "stitch", c: "#1565c0" }),
  framed(tpl("lace", "Lace", { kind: "solid", c: "#dfc2ea" }, "4", [
    txt("forever", "vibes", "#6a1b9a", 140.2, 8),
  ], { radius: 1 }), { id: "lace", c: "#ffffff" }),
  framed(tpl("torn", "Torn paper", { kind: "pattern", pattern: "grid", c: "#e6d9c4", c2: "#c9b79c" }, "3big", [
    stk("deco:washi-stripes", 26.25, 4, 22, -5, "#8d6e63", 6), txt("field notes", "typewriter", "#4e342e", 126, 7),
  ]), { id: "torn", c: "#ffffff" }),
  framed(tpl("stars", "Star border", { kind: "gradient", c: "#1a237e", c2: "#4a148c" }, "4", [
    txt("shine on", "yellowtail", "#fff59d", 140.5, 7.5),
  ], { radius: 1.5 }), { id: "stars", c: "#ffca28" }),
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
export const cloneStrip = (s: Strip): Strip => ({ bg: { ...s.bg }, ...(s.frame ? { frame: { ...s.frame } } : {}), els: s.els.map((e) => ({ ...e, id: newElId() })) });
