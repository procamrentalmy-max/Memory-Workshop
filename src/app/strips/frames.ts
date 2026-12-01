// Frames and borders for photo strips: drawn over the background and under the photos, in mm (`k` = pixels
// per mm). Anything "random" (torn paper) uses a fixed sequence, so the screen and the print match.
import { STRIP_MM, type FrameId, type StripFrame } from "@/lib/strips";

const W = STRIP_MM.w, H = STRIP_MM.h;
type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx, c: string, bgColour: string, m: (v: number) => number) => void;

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

/** Evenly spaced points along a rectangle inset by `inset`, about `every` mm apart, corners included. */
function around(inset: number, every: number) {
  const pts: [number, number][] = [];
  const x0 = inset, y0 = inset, x1 = W - inset, y1 = H - inset;
  const side = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / every));
    for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
  };
  side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0);
  return pts;
}
/** Evenly spaced positions along a length (centres of n equal pieces). */
const spaced = (len: number, every: number) => {
  const n = Math.max(1, Math.round(len / every));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * len) / n);
};
function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.42);
  ctx.bezierCurveTo(x - s * 0.55, y + s * 0.05, x - s * 0.5, y - s * 0.45, x, y - s * 0.18);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.45, x + s * 0.55, y + s * 0.05, x, y + s * 0.42);
  ctx.fill();
}
function star(ctx: Ctx, x: number, y: number, R: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.45 : R;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.fill();
}
/** A band all round the edge, `b` mm wide (four rectangles, so the background shows inside). */
function band(ctx: Ctx, m: (v: number) => number, b: number) {
  ctx.fillRect(0, 0, m(W), m(b));
  ctx.fillRect(0, m(H - b), m(W), m(b));
  ctx.fillRect(0, 0, m(b), m(H));
  ctx.fillRect(m(W - b), 0, m(b), m(H));
}
/** Fills the border region between the strip's edge and a wavy/zigzag line `edge(t)` mm in from each side. */
function edgeShape(ctx: Ctx, m: (v: number) => number, depth: (t: number) => number, step = 0.4) {
  const sides: [number, number, number, number, number, number][] = [
    // start x, y, along dx, dy, inward nx, ny
    [0, 0, 1, 0, 0, 1], [W, 0, 0, 1, -1, 0], [W, H, -1, 0, 0, -1], [0, H, 0, -1, 1, 0],
  ];
  for (const [sx, sy, dx, dy, nx, ny] of sides) {
    const len = dx ? W : H;
    ctx.beginPath();
    ctx.moveTo(m(sx), m(sy));
    for (let t = 0; t <= len + 1e-6; t += step) ctx.lineTo(m(sx + dx * t + nx * depth(t)), m(sy + dy * t + ny * depth(t)));
    ctx.lineTo(m(sx + dx * len), m(sy + dy * len));
    ctx.closePath();
    ctx.fill();
  }
}

const DRAW: Record<FrameId, Draw> = {
  solid: (ctx, c, _bg, m) => { ctx.fillStyle = c; band(ctx, m, 2.6); },
  thin: (ctx, c, _bg, m) => { ctx.strokeStyle = c; ctx.lineWidth = m(0.5); ctx.strokeRect(m(1.7), m(1.7), m(W - 3.4), m(H - 3.4)); },
  double: (ctx, c, _bg, m) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = m(0.35);
    ctx.strokeRect(m(1.1), m(1.1), m(W - 2.2), m(H - 2.2));
    ctx.strokeRect(m(2.2), m(2.2), m(W - 4.4), m(H - 4.4));
  },
  stitch: (ctx, c, _bg, m) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = m(0.45);
    ctx.lineCap = "round";
    ctx.setLineDash([m(1.3), m(1)]);
    ctx.strokeRect(m(1.7), m(1.7), m(W - 3.4), m(H - 3.4));
    ctx.setLineDash([]);
  },
  dots: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    for (const [x, y] of around(1.7, 2.5)) { ctx.beginPath(); ctx.arc(m(x), m(y), m(0.55), 0, Math.PI * 2); ctx.fill(); }
  },
  rounded: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(m(2.2), m(2.2), m(W - 4.4), m(H - 4.4), m(4));
    ctx.fill();
  },
  scallop: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    const r = 1.6;
    for (const x of spaced(W, r * 2)) for (const y of [0, H]) { ctx.beginPath(); ctx.arc(m(x), m(y), m(r), 0, Math.PI * 2); ctx.fill(); }
    for (const y of spaced(H, r * 2)) for (const x of [0, W]) { ctx.beginPath(); ctx.arc(m(x), m(y), m(r), 0, Math.PI * 2); ctx.fill(); }
  },
  wavy: (ctx, c, _bg, m) => { ctx.fillStyle = c; edgeShape(ctx, m, (t) => 1.9 + 0.8 * Math.sin((t / 4.4) * Math.PI * 2)); },
  zigzag: (ctx, c, _bg, m) => { ctx.fillStyle = c; edgeShape(ctx, m, (t) => 1.2 + 1.1 * Math.abs(((t / 2.2) % 2) - 1), 0.25); },
  lace: (ctx, c, bg, m) => {
    const r = 2.1;
    for (const x of [0, W]) {
      ctx.fillStyle = c;
      ctx.fillRect(x ? m(W - 0.9) : 0, 0, m(0.9), m(H));
      for (const y of spaced(H, r * 2)) { ctx.beginPath(); ctx.arc(m(x), m(y), m(r), 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = bg;
      for (const y of spaced(H, r * 2)) { ctx.beginPath(); ctx.arc(m(x ? x - 1.2 : 1.2), m(y), m(0.45), 0, Math.PI * 2); ctx.fill(); }
    }
  },
  torn: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    const r = rng(17);
    for (const side of [0, 1]) {
      ctx.beginPath();
      const edgeX = side ? W : 0, dir = side ? -1 : 1;
      ctx.moveTo(m(edgeX), 0);
      for (let y = 0; y <= H; y += 0.9) ctx.lineTo(m(edgeX + dir * (0.9 + r() * 1.5)), m(y));
      ctx.lineTo(m(edgeX), m(H));
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = "#000";
    for (const side of [0, 1]) for (let y = 0; y <= H; y += 3.1) ctx.fillRect(m(side ? W - 2.6 : 2.4), m(y + r() * 2), m(0.15), m(0.8));
    ctx.globalAlpha = 1;
  },
  checks: (ctx, c, _bg, m) => {
    const s = 1.45;
    ctx.fillStyle = "#ffffff";
    band(ctx, m, s * 2);
    ctx.fillStyle = c;
    for (let x = 0, i = 0; x < W; x += s, i++) for (const [y, j] of [[0, 0], [s, 1], [H - s * 2, 0], [H - s, 1]] as const) if ((i + j) % 2 === 0) ctx.fillRect(m(x), m(y), m(s) + 0.5, m(s) + 0.5);
    for (let y = s * 2, i = 0; y < H - s * 2; y += s, i++) for (const [x, j] of [[0, 0], [s, 1], [W - s * 2, 0], [W - s, 1]] as const) if ((i + j) % 2 === 0) ctx.fillRect(m(x), m(y), m(s) + 0.5, m(s) + 0.5);
  },
  gingham: (ctx, c, _bg, m) => {
    const b = 3;
    ctx.fillStyle = "#ffffff";
    band(ctx, m, b);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, m(W), m(H));
    ctx.rect(m(b), m(b), m(W - 2 * b), m(H - 2 * b));
    ctx.clip("evenodd");
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.45;
    for (let x = 0; x < W; x += 2) ctx.fillRect(m(x), 0, m(1), m(H));
    for (let y = 0; y < H; y += 2) ctx.fillRect(0, m(y), m(W), m(1));
    ctx.restore();
  },
  hearts: (ctx, c, _bg, m) => { ctx.fillStyle = c; for (const [x, y] of around(1.9, 4.2)) heart(ctx, m(x), m(y + 0.2), m(2.3)); },
  stars: (ctx, c, _bg, m) => { ctx.fillStyle = c; for (const [x, y] of around(1.9, 4.2)) star(ctx, m(x), m(y), m(1.25)); },
  film: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, m(3.2), m(H));
    ctx.fillRect(m(W - 3.2), 0, m(3.2), m(H));
    ctx.fillStyle = "#ffffff";
    for (let y = 1.6; y < H - 1; y += 4)
      for (const x of [0.75, W - 0.75 - 1.7]) { ctx.beginPath(); ctx.roundRect(m(x), m(y), m(1.7), m(1.3), m(0.3)); ctx.fill(); }
  },
  ticket: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    for (const y of spaced(H, 18.5)) for (const x of [0, W]) { ctx.beginPath(); ctx.arc(m(x), m(y), m(1.9), 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = c;
    ctx.lineWidth = m(0.3);
    ctx.setLineDash([m(0.9), m(0.7)]);
    ctx.strokeRect(m(1.4), m(1.4), m(W - 2.8), m(H - 2.8));
    ctx.setLineDash([]);
  },
  corners: (ctx, c, _bg, m) => {
    ctx.fillStyle = c;
    const s = 7;
    for (const [x, y, dx, dy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]] as const) {
      ctx.beginPath();
      ctx.moveTo(m(x), m(y));
      ctx.lineTo(m(x + dx * s), m(y));
      ctx.lineTo(m(x), m(y + dy * s));
      ctx.closePath();
      ctx.fill();
    }
  },
};

/** Draws a strip's frame over its background. `bgColour` is the background colour (for see-through details like lace holes). */
export function drawFrame(ctx: Ctx, frame: StripFrame, bgColour: string, k: number) {
  const draw = DRAW[frame.id];
  if (!draw) return;
  ctx.save();
  draw(ctx, frame.c, bgColour, (v) => v * k);
  ctx.restore();
}
