// Photo filters, drawn on a canvas. Every effect is sized relative to the picture (thousandths of its width or
// height) and all "random" parts use a fixed sequence, so a small preview and the full-size print look the same.
import type { FilterId } from "@/lib/filters";

type Colour = {
  exposure?: number; // multiply brightness
  temp?: number; // -1 cool … 1 warm
  tint?: number; // -1 green … 1 magenta
  mix?: "infrared" | "autumn";
  hue?: number; // degrees
  sat?: number; // 1 = unchanged, 0 = grey
  mono?: boolean;
  contrast?: number; // -1 … 1
  bright?: number; // added, -1 … 1
  gamma?: number;
  map?: [number, string][]; // gradient map on brightness: [position 0–1, colour]
  mapMix?: number; // 0–1, default 1
  shadows?: [string, number]; // tint shadows towards a colour
  highlights?: [string, number];
  lift?: number; // raise blacks (faded look)
  crush?: number; // lower whites
  posterize?: number; // levels per channel
  solarize?: boolean;
};
type Step =
  | ["colour", Colour]
  | ["blur", number] // radius, thousandths of the width
  | ["bloom", number, number] // strength, threshold
  | ["grain", number, number, boolean?] // strength, size (thousandths of the width), coloured
  | ["vignette", number]
  | ["pixelate", number] // blocks across the width
  | ["halftone", number, string, string] // dots across the width, ink, paper
  | ["popdots", number]
  | ["scanlines", number, number] // spacing (thousandths of the height), strength
  | ["rgbshift", number] // thousandths of the width
  | ["glitch", number, number] // slices, seed
  | ["leak", string, number, "left" | "right" | "corner"]
  | ["glow", number] // flash: bright centre
  | ["label", "cctv"];

const STEPS: Record<FilterId, Step[]> = {
  ccd: [["colour", { exposure: 1.2, contrast: 0.2, sat: 1.22, temp: -0.32, tint: -0.05, highlights: ["#eef6ff", 0.45], shadows: ["#1a2a4a", 0.2] }], ["bloom", 0.5, 0.6], ["grain", 0.16, 1.1, true], ["vignette", 0.22]],
  dv: [["colour", { sat: 0.85, contrast: 0.06, temp: -0.06, lift: 0.05 }], ["blur", 0.7], ["rgbshift", 1.6], ["scanlines", 3, 0.12], ["grain", 0.14, 1.4], ["vignette", 0.22]],
  vhs: [["colour", { sat: 1.25, contrast: 0.08, temp: -0.04, lift: 0.06, crush: 0.04 }], ["blur", 0.9], ["rgbshift", 3], ["glitch", 3, 7], ["scanlines", 2.6, 0.16], ["grain", 0.2, 1.6, true], ["vignette", 0.25]],
  y2k: [["colour", { exposure: 1.08, tint: 0.18, sat: 1.05, lift: 0.05, highlights: ["#ffd6f2", 0.35] }], ["bloom", 0.55, 0.55], ["grain", 0.06, 1]],
  disposable: [["colour", { exposure: 1.08, temp: 0.16, sat: 1.15, contrast: 0.1, shadows: ["#3f6b52", 0.18] }], ["grain", 0.24, 1.5], ["vignette", 0.38], ["leak", "#ff9a3c", 0.22, "right"]],
  flash: [["colour", { exposure: 1.22, contrast: 0.32, temp: -0.08, sat: 1.05 }], ["glow", 0.35], ["vignette", 0.55]],
  "night-cam": [["colour", { exposure: 1.1, contrast: 0.55, bright: -0.12, temp: -0.35, sat: 0.75, shadows: ["#0b1a3a", 0.45] }], ["grain", 0.34, 1.3, true], ["vignette", 0.6]],
  "screen-lit": [["colour", { contrast: 0.18, map: [[0, "#04061a"], [0.5, "#2a4fd6"], [1, "#d6ecff"]], mapMix: 0.75 }], ["bloom", 0.35, 0.6], ["grain", 0.08, 1]],
  "pink-prism": [["colour", { exposure: 1.05, tint: 0.22, highlights: ["#ff9fd0", 0.3] }], ["rgbshift", 5], ["bloom", 0.3, 0.6]],
  "sunset-grain": [["colour", { temp: 0.38, tint: 0.12, sat: 1.1, lift: 0.05, highlights: ["#ffb15c", 0.35], shadows: ["#6a2d6e", 0.3] }], ["grain", 0.24, 1.6]],
  "teal-grain": [["colour", { contrast: 0.1, sat: 0.95, lift: 0.04, shadows: ["#0f7a80", 0.45], highlights: ["#ffb27a", 0.25] }], ["grain", 0.24, 1.6]],
  "retro-film": [["colour", { temp: 0.22, sat: 0.85, lift: 0.08, crush: 0.05, shadows: ["#5a4426", 0.2] }], ["grain", 0.2, 1.4], ["leak", "#ff7b2e", 0.35, "right"], ["vignette", 0.25]],
  lomo: [["colour", { sat: 1.35, contrast: 0.3, shadows: ["#1d3a9e", 0.3], highlights: ["#fff07a", 0.25] }], ["vignette", 0.7]],
  golden: [["colour", { temp: 0.42, exposure: 1.05, sat: 1.1, highlights: ["#ffc76a", 0.35] }], ["bloom", 0.25, 0.65]],
  "sun-kiss": [["colour", { temp: 0.26, tint: 0.12, exposure: 1.1, lift: 0.04, highlights: ["#ffc2a6", 0.3] }], ["bloom", 0.35, 0.6]],
  autumn: [["colour", { mix: "autumn", temp: 0.28, sat: 0.95, contrast: 0.08, shadows: ["#5a3416", 0.25] }]],
  "soft-matte": [["colour", { contrast: -0.15, lift: 0.1, crush: 0.03, sat: 0.85, temp: 0.05 }]],
  vivid: [["colour", { sat: 1.38, contrast: 0.16, exposure: 1.03 }]],
  noir: [["colour", { mono: true, contrast: 0.55, bright: -0.03 }], ["vignette", 0.5], ["grain", 0.12, 1.2]],
  "soft-mono": [["colour", { mono: true, contrast: -0.15, lift: 0.08 }], ["grain", 0.08, 1.1]],
  bw: [["colour", { mono: true, contrast: 0.1 }]],
  sepia: [["colour", { contrast: 0.05, map: [[0, "#1f140a"], [0.55, "#9c7a52"], [1, "#fff1d6"]] }], ["vignette", 0.2]],
  poster: [["colour", { sat: 1.45, contrast: 0.2, posterize: 4 }]],
  halftone: [["colour", { contrast: 0.15 }], ["halftone", 90, "#1b1b1b", "#fff7ec"]],
  "pop-dots": [["colour", { sat: 1.6, contrast: 0.15 }], ["popdots", 70]],
  pixel: [["colour", { sat: 1.2, contrast: 0.06 }], ["pixelate", 56]],
  solar: [["colour", { solarize: true, sat: 1.25, contrast: 0.12 }]],
  glitch: [["colour", { sat: 1.15, contrast: 0.1 }], ["rgbshift", 4], ["glitch", 9, 3], ["scanlines", 3, 0.06]],
  acid: [["colour", { hue: 70, sat: 2, contrast: 0.25 }], ["rgbshift", 3]],
  cctv: [["colour", { contrast: 0.2, map: [[0, "#0a0f0a"], [1, "#dfe9d8"]] }], ["blur", 0.9], ["scanlines", 3, 0.18], ["grain", 0.25, 1.2], ["vignette", 0.32], ["label", "cctv"]],
  "night-vision": [["colour", { exposure: 1.45, contrast: 0.15, map: [[0, "#000800"], [0.5, "#1f7a1f"], [1, "#d9ffb3"]] }], ["grain", 0.35, 1.2], ["scanlines", 4, 0.15], ["vignette", 0.62]],
  thermal: [["blur", 1.2], ["colour", { map: [[0, "#000014"], [0.2, "#2d00a0"], [0.4, "#a0009a"], [0.6, "#ff2a00"], [0.8, "#ffb000"], [1, "#ffffe0"]] }]],
  infrared: [["colour", { mix: "infrared", sat: 1.3, contrast: 0.1, highlights: ["#ffd6e8", 0.2] }]],
  blacklight: [["colour", { contrast: 0.2, map: [[0, "#05000f"], [0.4, "#3a0a7a"], [0.75, "#d417ff"], [1, "#7dfcff"]], mapMix: 0.9 }], ["bloom", 0.45, 0.55]],
};

/* ───────────── helpers ───────────── */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
const ctx2d = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

/** A gradient map as a 256-step table. */
function mapTable(stops: [number, string][]) {
  const t = new Float32Array(256 * 3);
  const s = stops.map(([p, c]) => [p, ...rgb(c)] as [number, number, number, number]);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let k = 0;
    while (k < s.length - 2 && v > s[k + 1][0]) k++;
    const [p0, r0, g0, b0] = s[k], [p1, r1, g1, b1] = s[Math.min(k + 1, s.length - 1)];
    const f = p1 > p0 ? Math.min(1, Math.max(0, (v - p0) / (p1 - p0))) : 0;
    t[i * 3] = r0 + (r1 - r0) * f;
    t[i * 3 + 1] = g0 + (g1 - g0) * f;
    t[i * 3 + 2] = b0 + (b1 - b0) * f;
  }
  return t;
}

function colourPass(c: HTMLCanvasElement, o: Colour) {
  const ctx = ctx2d(c);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const map = o.map ? mapTable(o.map) : null;
  const mapMix = o.mapMix ?? 1;
  const sh = o.shadows ? rgb(o.shadows[0]) : null, shK = o.shadows?.[1] ?? 0;
  const hi = o.highlights ? rgb(o.highlights[0]) : null, hiK = o.highlights?.[1] ?? 0;
  const sat = o.sat ?? 1, con = 1 + (o.contrast ?? 0), exp = o.exposure ?? 1;
  const temp = o.temp ?? 0, tint = o.tint ?? 0, bright = o.bright ?? 0, lift = o.lift ?? 0, crush = o.crush ?? 0;
  let hm: number[] | null = null;
  if (o.hue) {
    const a = (o.hue * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    hm = [
      0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
      0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
      0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
    ];
  }
  const levels = o.posterize ? o.posterize - 1 : 0;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    if (o.mix === "infrared") { const r0 = r; r = g * 0.95 + r0 * 0.15; g = r0 * 0.75; b = b * 0.9; }
    else if (o.mix === "autumn") { const g0 = g; r = r * 1.04 + g0 * 0.12; g = g0 * 0.82 + r * 0.06; }
    if (exp !== 1) { r *= exp; g *= exp; b *= exp; }
    if (temp) { r += temp * 0.12; b -= temp * 0.12; }
    if (tint) { r += tint * 0.06; b += tint * 0.06; g -= tint * 0.08; }
    if (hm) { const r0 = r, g0 = g, b0 = b; r = hm[0] * r0 + hm[1] * g0 + hm[2] * b0; g = hm[3] * r0 + hm[4] * g0 + hm[5] * b0; b = hm[6] * r0 + hm[7] * g0 + hm[8] * b0; }
    let l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (o.mono) { r = g = b = l; }
    else if (sat !== 1) { r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
    if (con !== 1) { r = (r - 0.5) * con + 0.5; g = (g - 0.5) * con + 0.5; b = (b - 0.5) * con + 0.5; }
    if (bright) { r += bright; g += bright; b += bright; }
    if (o.gamma) { r = Math.pow(Math.max(0, r), o.gamma); g = Math.pow(Math.max(0, g), o.gamma); b = Math.pow(Math.max(0, b), o.gamma); }
    if (map) {
      l = Math.min(1, Math.max(0, 0.2126 * r + 0.7152 * g + 0.0722 * b));
      const k = Math.round(l * 255) * 3;
      r += (map[k] - r) * mapMix; g += (map[k + 1] - g) * mapMix; b += (map[k + 2] - b) * mapMix;
    }
    if (sh || hi) {
      l = Math.min(1, Math.max(0, 0.2126 * r + 0.7152 * g + 0.0722 * b));
      if (sh) { const w = (1 - l) * (1 - l) * shK; r += (sh[0] - r) * w; g += (sh[1] - g) * w; b += (sh[2] - b) * w; }
      if (hi) { const w = l * l * hiK; r += (hi[0] - r) * w; g += (hi[1] - g) * w; b += (hi[2] - b) * w; }
    }
    if (lift || crush) { const s = 1 - lift - crush; r = lift + r * s; g = lift + g * s; b = lift + b * s; }
    if (o.solarize) { r = r > 0.5 ? (1 - r) * 2 : r * 2; g = g > 0.5 ? (1 - g) * 2 : g * 2; b = b > 0.5 ? (1 - b) * 2 : b * 2; }
    if (levels) { r = Math.round(r * levels) / levels; g = Math.round(g * levels) / levels; b = Math.round(b * levels) / levels; }
    d[i] = r <= 0 ? 0 : r >= 1 ? 255 : r * 255;
    d[i + 1] = g <= 0 ? 0 : g >= 1 ? 255 : g * 255;
    d[i + 2] = b <= 0 ? 0 : b >= 1 ? 255 : b * 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** A cheap, smooth blur: shrink the picture and draw it back up. */
function shrunk(c: HTMLCanvasElement, factor: number) {
  let cur: HTMLCanvasElement = c;
  let f = 1;
  while (f * 2 <= factor) {
    const next = canvas(cur.width / 2, cur.height / 2);
    const x = next.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
    f *= 2;
  }
  if (factor / f > 1.05) {
    const next = canvas(cur.width / (factor / f), cur.height / (factor / f));
    const x = next.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
  }
  return cur;
}

function blur(c: HTMLCanvasElement, radius: number) {
  const px = (radius * c.width) / 1000;
  if (px < 0.6) return;
  const small = shrunk(c, Math.max(1.2, px * 1.5));
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, c.width, c.height);
}

function bloom(c: HTMLCanvasElement, strength: number, threshold: number) {
  const small = shrunk(c, Math.max(2, c.width / 160));
  const x = ctx2d(small);
  const img = x.getImageData(0, 0, small.width, small.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const k = Math.max(0, (l - threshold) / (1 - threshold));
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
  }
  x.putImageData(img, 0, 0);
  const soft = shrunk(small, 3);
  const ctx = c.getContext("2d")!;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = strength;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(soft, 0, 0, c.width, c.height);
  ctx.restore();
}

function grain(c: HTMLCanvasElement, strength: number, size: number, coloured: boolean | undefined, seed: number) {
  const cell = Math.max(1, (size * c.width) / 1000);
  const n = canvas(c.width / cell, c.height / cell);
  const x = n.getContext("2d")!;
  const img = x.createImageData(n.width, n.height);
  const d = img.data;
  const r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const v = 128 + (r() + r() - 1) * 127;
    d[i] = coloured ? 128 + (r() + r() - 1) * 127 : v;
    d[i + 1] = v;
    d[i + 2] = coloured ? 128 + (r() + r() - 1) * 127 : v;
    d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const ctx = c.getContext("2d")!;
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = strength;
  ctx.imageSmoothingEnabled = cell > 1.5;
  ctx.drawImage(n, 0, 0, c.width, c.height);
  ctx.restore();
}

function vignette(c: HTMLCanvasElement, strength: number) {
  const ctx = c.getContext("2d")!;
  const w = c.width, h = c.height;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function pixelate(c: HTMLCanvasElement, blocks: number) {
  const bw = blocks, bh = Math.max(1, Math.round((blocks * c.height) / c.width));
  const small = shrunk(c, c.width / bw);
  const tiny = canvas(bw, bh);
  const tx = tiny.getContext("2d")!;
  tx.imageSmoothingQuality = "high";
  tx.drawImage(small, 0, 0, bw, bh);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, c.width, c.height);
  ctx.imageSmoothingEnabled = true;
}

function cells(c: HTMLCanvasElement, across: number) {
  const gw = across, gh = Math.max(1, Math.round((across * c.height) / c.width));
  const small = shrunk(c, c.width / gw);
  const g = canvas(gw, gh);
  const x = ctx2d(g);
  x.imageSmoothingQuality = "high";
  x.drawImage(small, 0, 0, gw, gh);
  return { gw, gh, data: x.getImageData(0, 0, gw, gh).data };
}

function halftone(c: HTMLCanvasElement, across: number, ink: string, paper: string) {
  const { gw, gh, data } = cells(c, across);
  const ctx = c.getContext("2d")!;
  const cw = c.width / gw, ch = c.height / gh;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = ink;
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const k = (j * gw + i) * 4;
      const l = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
      const rad = (Math.min(cw, ch) / 2) * Math.sqrt(1 - l) * 1.25;
      if (rad < 0.3) continue;
      ctx.beginPath();
      ctx.arc((i + 0.5) * cw, (j + 0.5) * ch, rad, 0, Math.PI * 2);
      ctx.fill();
    }
}

function popdots(c: HTMLCanvasElement, across: number) {
  const { gw, gh, data } = cells(c, across);
  const ctx = c.getContext("2d")!;
  const cw = c.width / gw, ch = c.height / gh;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const k = (j * gw + i) * 4;
      const l = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
      ctx.fillStyle = `rgb(${data[k]},${data[k + 1]},${data[k + 2]})`;
      ctx.beginPath();
      ctx.arc((i + 0.5) * cw, (j + 0.5) * ch, (Math.min(cw, ch) / 2) * (0.45 + 0.6 * (1 - l)), 0, Math.PI * 2);
      ctx.fill();
    }
}

function scanlines(c: HTMLCanvasElement, spacing: number, strength: number) {
  const ctx = c.getContext("2d")!;
  const s = Math.max(2, (spacing * c.height) / 1000);
  ctx.fillStyle = `rgba(0,0,0,${strength})`;
  for (let y = 0; y < c.height; y += s) ctx.fillRect(0, y, c.width, s / 2);
}

function rgbshift(c: HTMLCanvasElement, amount: number) {
  const dx = Math.round((amount * c.width) / 1000);
  if (!dx) return;
  const ctx = ctx2d(c);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const src = new Uint8ClampedArray(img.data);
  const d = img.data, w = c.width;
  for (let y = 0; y < c.height; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = (row + x) * 4;
      d[i] = src[(row + Math.min(w - 1, x + dx)) * 4];
      d[i + 2] = src[(row + Math.max(0, x - dx)) * 4 + 2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

function glitch(c: HTMLCanvasElement, slices: number, seed: number) {
  const copy = canvas(c.width, c.height);
  copy.getContext("2d")!.drawImage(c, 0, 0);
  const ctx = c.getContext("2d")!;
  const r = rng(seed);
  for (let k = 0; k < slices; k++) {
    const y = r() * c.height, h = (0.008 + r() * 0.05) * c.height, dx = (r() - 0.5) * 0.14 * c.width;
    ctx.drawImage(copy, 0, y, c.width, h, dx, y, c.width, h);
    if (r() > 0.6) {
      ctx.fillStyle = r() > 0.5 ? "rgba(255,0,180,0.18)" : "rgba(0,255,230,0.18)";
      ctx.fillRect(0, y, c.width, h);
    }
  }
}

function leak(c: HTMLCanvasElement, colour: string, strength: number, side: "left" | "right" | "corner") {
  const ctx = c.getContext("2d")!;
  const w = c.width, h = c.height;
  const [r, g, b] = rgb(colour).map((v) => Math.round(v * 255));
  const grad = side === "corner"
    ? ctx.createRadialGradient(w, 0, 0, w, 0, Math.hypot(w, h) * 0.6)
    : ctx.createLinearGradient(side === "right" ? w : 0, 0, side === "right" ? w * 0.45 : w * 0.55, 0);
  grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = strength;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function glow(c: HTMLCanvasElement, strength: number) {
  const ctx = c.getContext("2d")!;
  const w = c.width, h = c.height;
  const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.55);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = strength;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function cctvLabel(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const s = Math.max(8, Math.min(c.width, c.height) * 0.055);
  ctx.save();
  ctx.font = `600 ${s}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = s * 0.2;
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fillText("CAM 01", s * 0.7, s * 0.6);
  ctx.textAlign = "right";
  ctx.fillText("REC", c.width - s * 0.7, s * 0.6);
  ctx.fillStyle = "#ff2b2b";
  ctx.beginPath();
  ctx.arc(c.width - s * 0.7 - ctx.measureText("REC").width - s * 0.55, s * 0.6 + s * 0.45, s * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ───────────── public ───────────── */

/** The picture drawn at w × h with the filter on (any size: a thumbnail, the screen copy, or the full print). */
export function filtered(src: CanvasImageSource, w: number, h: number, id: FilterId): HTMLCanvasElement {
  const c = canvas(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const steps = STEPS[id] ?? [];
  const seed = [...id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7);
  for (const s of steps) {
    switch (s[0]) {
      case "colour": colourPass(c, s[1]); break;
      case "blur": blur(c, s[1]); break;
      case "bloom": bloom(c, s[1], s[2]); break;
      case "grain": grain(c, s[1], s[2], s[3], seed); break;
      case "vignette": vignette(c, s[1]); break;
      case "pixelate": pixelate(c, s[1]); break;
      case "halftone": halftone(c, s[1], s[2], s[3]); break;
      case "popdots": popdots(c, s[1]); break;
      case "scanlines": scanlines(c, s[1], s[2]); break;
      case "rgbshift": rgbshift(c, s[1]); break;
      case "glitch": glitch(c, s[1], s[2] + seed); break;
      case "leak": leak(c, s[1], s[2], s[3]); break;
      case "glow": glow(c, s[1]); break;
      case "label": cctvLabel(c); break;
    }
  }
  return c;
}

export const hasFilter = (id: FilterId): boolean => id in STEPS;
