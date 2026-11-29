// Background patterns for photo strips, drawn on a canvas in mm (`k` = pixels per mm). Patterns that scatter
// things use a fixed random sequence, so the screen and the print always match.
import { mix } from "@/lib/stripDecor";
import { STRIP_MM, type PatternId } from "@/lib/strips";

const W = STRIP_MM.w, H = STRIP_MM.h;
type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx, c: string, c2: string, m: (v: number) => number) => void;

/** A repeatable random sequence (mulberry32). */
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

const circle = (ctx: Ctx, x: number, y: number, r: number) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
/** Points on a staggered grid covering the strip (a little beyond the edges). */
function grid(dx: number, dy: number, f: (x: number, y: number, i: number, j: number) => void, off = 0.5) {
  for (let j = 0, y = dy / 2 - dy; y < H + dy; y += dy, j++)
    for (let i = 0, x = (j % 2 ? dx * off : 0) - dx / 2; x < W + dx; x += dx, i++) f(x, y, i, j);
}
/** Scattered points: a jittered grid, so things spread evenly without lining up. */
function scatter(seed: number, dx: number, dy: number, f: (x: number, y: number, r: () => number) => void) {
  const r = rng(seed);
  grid(dx, dy, (x, y) => f(x + (r() - 0.5) * dx * 0.6, y + (r() - 0.5) * dy * 0.6, r));
}
function stripes(ctx: Ctx, m: (v: number) => number, width: number, every: number, angleDeg: number, colours: string[]) {
  ctx.save();
  ctx.translate(m(W / 2), m(H / 2));
  ctx.rotate((angleDeg * Math.PI) / 180);
  const reach = Math.hypot(W, H);
  let n = 0;
  for (let x = -reach; x < reach; x += every, n++) {
    ctx.fillStyle = colours[n % colours.length];
    ctx.fillRect(m(x), m(-reach), m(width), m(reach * 2));
  }
  ctx.restore();
}
function heartShape(ctx: Ctx, x: number, y: number, s: number) {
  // A heart s wide, centred on (x, y).
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.42);
  ctx.bezierCurveTo(x - s * 0.55, y + s * 0.05, x - s * 0.5, y - s * 0.45, x, y - s * 0.18);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.45, x + s * 0.55, y + s * 0.05, x, y + s * 0.42);
  ctx.closePath();
}
function starShape(ctx: Ctx, x: number, y: number, R: number, points = 5, inner = 0.45, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + turn + (i * Math.PI) / points;
    const r = i % 2 ? R * inner : R;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
}
function sparkleShape(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.12, x + s, y);
  ctx.quadraticCurveTo(x + s * 0.12, y + s * 0.12, x, y + s);
  ctx.quadraticCurveTo(x - s * 0.12, y + s * 0.12, x - s, y);
  ctx.quadraticCurveTo(x - s * 0.12, y - s * 0.12, x, y - s);
  ctx.closePath();
}
/** A soft irregular blob (cow spots, terrazzo chips). */
function blob(ctx: Ctx, x: number, y: number, r: number, rand: () => number, points = 8, wobble = 0.35) {
  const pts = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 - wobble / 2 + rand() * wobble);
    return [x + rr * Math.cos(a), y + rr * Math.sin(a)];
  });
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const [x0, y0] = pts[i % points];
    const [x1, y1] = pts[(i + 1) % points];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(x0, y0, mx, my);
  }
  ctx.closePath();
}
const line = (ctx: Ctx, pts: [number, number][]) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };

const DRAW: Record<PatternId, Draw> = {
  dots: (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(5.5, 5, (x, y) => circle(ctx, m(x), m(y), m(1.1))); },
  "dots-big": (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(10.5, 9, (x, y) => circle(ctx, m(x), m(y), m(2.6))); },
  "dots-tiny": (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(3, 2.8, (x, y) => circle(ctx, m(x), m(y), m(0.45))); },
  gingham: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.45;
    for (let x = 0; x < W; x += 7) ctx.fillRect(m(x), 0, m(3.5), m(H));
    for (let y = 0; y < H; y += 7) ctx.fillRect(0, m(y), m(W), m(3.5));
    ctx.globalAlpha = 1;
  },
  "gingham-big": (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.45;
    for (let x = 0; x < W; x += 13.125) ctx.fillRect(m(x), 0, m(6.5625), m(H));
    for (let y = 0; y < H; y += 13.125) ctx.fillRect(0, m(y), m(W), m(6.5625));
    ctx.globalAlpha = 1;
  },
  checker: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    for (let y = 0, j = 0; y < H; y += 5.25, j++) for (let x = 0, i = 0; x < W; x += 5.25, i++) if ((i + j) % 2) ctx.fillRect(m(x), m(y), m(5.25) + 0.5, m(5.25) + 0.5);
  },
  "wavy-checks": (ctx, _c, c2, m) => {
    const s = W / 6;
    const warp = (x: number, y: number): [number, number] => [x + 1.3 * Math.sin((y / 14) * Math.PI * 2), y + 1.3 * Math.sin((x / 14) * Math.PI * 2)];
    ctx.fillStyle = c2;
    for (let j = -1; j * s < H + s; j++)
      for (let i = -1; i * s < W + s; i++) {
        if ((i + j) % 2 === 0) continue;
        const x0 = i * s, y0 = j * s;
        const edge: [number, number][] = [];
        for (let t = 0; t <= 4; t++) edge.push([x0 + (s * t) / 4, y0]);
        for (let t = 1; t <= 4; t++) edge.push([x0 + s, y0 + (s * t) / 4]);
        for (let t = 1; t <= 4; t++) edge.push([x0 + s - (s * t) / 4, y0 + s]);
        for (let t = 1; t < 4; t++) edge.push([x0, y0 + s - (s * t) / 4]);
        ctx.beginPath();
        edge.forEach(([x, y], n) => { const [wx, wy] = warp(x, y); if (n) ctx.lineTo(m(wx), m(wy)); else ctx.moveTo(m(wx), m(wy)); });
        ctx.closePath();
        ctx.fill();
      }
  },
  plaid: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.3;
    for (let x = -4; x < W; x += 16) ctx.fillRect(m(x), 0, m(8), m(H));
    for (let y = -4; y < H; y += 16) ctx.fillRect(0, m(y), m(W), m(8));
    ctx.globalAlpha = 0.85;
    for (let x = 8; x < W; x += 16) ctx.fillRect(m(x), 0, m(0.6), m(H));
    for (let y = 8; y < H; y += 16) ctx.fillRect(0, m(y), m(W), m(0.6));
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.35;
    for (let x = 1; x < W; x += 16) ctx.fillRect(m(x), 0, m(1.2), m(H));
    for (let y = 1; y < H; y += 16) ctx.fillRect(0, m(y), m(W), m(1.2));
    ctx.globalAlpha = 1;
  },
  argyle: (ctx, _c, c2, m) => {
    const dw = W / 3, dh = 22;
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.35;
    for (let j = -1; j * dh / 2 < H + dh; j += 2)
      for (let i = -1; i * dw < W + dw; i++) {
        const cx = i * dw + (j % 4 === 1 || j % 4 === -3 ? dw / 2 : 0), cy = (j * dh) / 2;
        ctx.beginPath();
        ctx.moveTo(m(cx), m(cy - dh / 2)); ctx.lineTo(m(cx + dw / 2), m(cy)); ctx.lineTo(m(cx), m(cy + dh / 2)); ctx.lineTo(m(cx - dw / 2), m(cy));
        ctx.fill();
      }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.35);
    ctx.setLineDash([m(1.2), m(1.2)]);
    const slope = dh / dw;
    for (let x = -H; x < W + H; x += dw) {
      line(ctx, [[m(x), 0], [m(x + H / slope), m(H)]]);
      line(ctx, [[m(x), 0], [m(x - H / slope), m(H)]]);
    }
    ctx.setLineDash([]);
  },
  harlequin: (ctx, _c, c2, m) => {
    const dw = W / 4, dh = 15;
    ctx.fillStyle = c2;
    for (let j = -1; (j * dh) / 2 < H + dh; j++)
      for (let i = -1; i * dw < W + dw; i++) {
        if (j % 2) continue;
        const cx = i * dw + (j % 4 === 0 ? 0 : dw / 2), cy = (j * dh) / 2;
        ctx.beginPath();
        ctx.moveTo(m(cx), m(cy - dh / 2)); ctx.lineTo(m(cx + dw / 2), m(cy)); ctx.lineTo(m(cx), m(cy + dh / 2)); ctx.lineTo(m(cx - dw / 2), m(cy));
        ctx.fill();
      }
  },
  stripes: (ctx, _c, c2, m) => { ctx.fillStyle = c2; for (let x = 0; x < W; x += 6) ctx.fillRect(m(x), 0, m(3), m(H)); },
  diagonal: (ctx, c, c2, m) => stripes(ctx, m, 2.4, 6, 45, [c2]),
  candy: (ctx, _c, c2, m) => {
    stripes(ctx, m, 2.6, 7.8, 35, [c2]);
    ctx.save();
    ctx.translate(m(2.6), 0);
    stripes(ctx, m, 2.6, 7.8, 35, [mix(c2, 0.6)]);
    ctx.restore();
  },
  rainbow: (ctx, _c, _c2, m) => {
    const bands = ["#ffadad", "#ffd6a5", "#fdffb6", "#caffbf", "#9bf6ff", "#a0c4ff", "#bdb2ff", "#ffc6ff"];
    for (let y = 0, n = 0; y < H; y += 6, n++) { ctx.fillStyle = bands[n % bands.length]; ctx.fillRect(0, m(y), m(W), m(6) + 0.5); }
  },
  groovy: (ctx, _c, c2, m) => {
    ctx.lineCap = "round";
    ctx.lineWidth = m(3.4);
    for (let y = -6, n = 0; y < H + 6; y += 5, n++) {
      ctx.strokeStyle = n % 3 === 0 ? c2 : n % 3 === 1 ? mix(c2, 0.45) : "rgba(0,0,0,0)";
      ctx.beginPath();
      for (let x = -1; x <= W + 1; x += 0.75) ctx.lineTo(m(x), m(y + 2.6 * Math.sin((x / 26) * Math.PI * 2)));
      ctx.stroke();
    }
  },
  waves: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.8);
    for (let y = 3; y < H + 4; y += 6) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 0.5) ctx.lineTo(m(x), m(y + Math.sin((x / 6) * Math.PI) * 1.1));
      ctx.stroke();
    }
  },
  chevron: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(2.4);
    ctx.lineJoin = "miter";
    for (let y = -2; y < H + 4; y += 8) line(ctx, Array.from({ length: 10 }, (_, i) => [m(-W / 8 + (i * W) / 8), m(y + (i % 2 ? 3 : 0))] as [number, number]));
  },
  zigzag: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.5);
    for (let y = 2; y < H + 2; y += 5) line(ctx, Array.from({ length: 18 }, (_, i) => [m(-W / 16 + (i * W) / 16), m(y + (i % 2 ? 1.5 : 0))] as [number, number]));
  },
  scallops: (ctx, c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.45);
    for (let j = 0, y = -3; y < H + 4; y += 3.6, j++)
      for (let x = (j % 2 ? 3.5 : 0) - 3.5; x < W + 4; x += 7) {
        ctx.beginPath();
        ctx.arc(m(x), m(y), m(3.5), 0, Math.PI);
        ctx.fillStyle = j % 2 ? c : mix(c2, 0.82);
        ctx.fill();
        ctx.stroke();
      }
  },
  sunburst: (ctx, _c, c2, m) => {
    const cx = W / 2, cy = H * 0.86, R = H;
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 28; i += 2) {
      const a0 = (i / 28) * Math.PI * 2, a1 = ((i + 1) / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(m(cx), m(cy));
      ctx.lineTo(m(cx + R * Math.cos(a0)), m(cy + R * Math.sin(a0)));
      ctx.lineTo(m(cx + R * Math.cos(a1)), m(cy + R * Math.sin(a1)));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  halftone: (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(3.2, 2.8, (x, y) => circle(ctx, m(x), m(y), m(0.15 + 1.35 * Math.max(0, y / H) ** 1.3))); },
  hearts: (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(12, 8, (x, y) => { heartShape(ctx, m(x), m(y), m(3.4)); ctx.fill(); }); },
  "hearts-line": (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.4);
    ctx.lineJoin = "round";
    grid(9, 8, (x, y, i, j) => { ctx.save(); ctx.translate(m(x), m(y)); ctx.rotate((i + j) % 2 ? 0.25 : -0.25); heartShape(ctx, 0, 0, m(3.6)); ctx.stroke(); ctx.restore(); });
  },
  stars: (ctx, _c, c2, m) => { ctx.fillStyle = c2; grid(12, 8, (x, y) => { starShape(ctx, m(x), m(y), m(1.9)); ctx.fill(); }); },
  sparkles: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    scatter(11, 9, 9, (x, y, r) => { sparkleShape(ctx, m(x), m(y), m(1 + r() * 1.8)); ctx.fill(); if (r() > 0.5) circle(ctx, m(x + 3), m(y - 2.5), m(0.35)); });
  },
  moons: (ctx, c, c2, m) => {
    scatter(5, 13, 13, (x, y, r) => {
      ctx.fillStyle = c2;
      circle(ctx, m(x), m(y), m(2.4));
      ctx.fillStyle = c;
      circle(ctx, m(x + 1.1), m(y - 0.7), m(2.1));
      ctx.fillStyle = c2;
      starShape(ctx, m(x + 4.5 + r()), m(y + 3), m(0.9));
      ctx.fill();
      circle(ctx, m(x - 4), m(y + 4.5), m(0.3));
    });
  },
  ditsy: (ctx, _c, c2, m) => {
    scatter(7, 7, 7, (x, y, r) => {
      const col = r() > 0.5 ? c2 : mix(c2, 0.45);
      const rot = r() * Math.PI;
      ctx.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const a = rot + (p / 5) * Math.PI * 2;
        circle(ctx, m(x + 0.85 * Math.cos(a)), m(y + 0.85 * Math.sin(a)), m(0.75));
      }
      ctx.fillStyle = "#ffffff";
      circle(ctx, m(x), m(y), m(0.45));
    });
  },
  daisies: (ctx, _c, c2, m) => {
    scatter(3, 11, 11, (x, y, r) => {
      const rot = r() * Math.PI;
      ctx.fillStyle = c2;
      for (let p = 0; p < 8; p++) {
        ctx.save();
        ctx.translate(m(x), m(y));
        ctx.rotate(rot + (p / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, m(-1.9), m(0.75), m(1.6), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#f6c344";
      circle(ctx, m(x), m(y), m(0.95));
    });
  },
  cherries: (ctx, _c, c2, m) => {
    scatter(9, 11, 11, (x, y, r) => {
      ctx.save();
      ctx.translate(m(x), m(y));
      ctx.rotate((r() - 0.5) * 0.8);
      ctx.strokeStyle = "#5d8c3a";
      ctx.lineWidth = m(0.3);
      line(ctx, [[m(-1.3), m(1.2)], [m(0.2), m(-2.6)], [m(1.4), m(1.2)]]);
      ctx.fillStyle = "#6aa84f";
      ctx.beginPath();
      ctx.ellipse(m(0.9), m(-2.6), m(0.9), m(0.4), -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      circle(ctx, m(-1.3), m(1.6), m(1.15));
      circle(ctx, m(1.4), m(1.6), m(1.15));
      ctx.fillStyle = "rgba(255,255,255,.55)";
      circle(ctx, m(-1.65), m(1.25), m(0.3));
      circle(ctx, m(1.05), m(1.25), m(0.3));
      ctx.restore();
    });
  },
  bows: (ctx, _c, c2, m) => {
    scatter(13, 12, 12, (x, y, r) => {
      ctx.save();
      ctx.translate(m(x), m(y));
      ctx.rotate((r() - 0.5) * 0.6);
      ctx.fillStyle = c2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(m(s * 1.2), m(-2.2), m(s * 3.2), m(-1.6), m(s * 2.8), m(0.2));
        ctx.bezierCurveTo(m(s * 2.6), m(1.2), m(s * 1), m(0.8), 0, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(m(s * 0.3), m(0.3));
        ctx.lineTo(m(s * 1.4), m(3));
        ctx.lineTo(m(s * 0.8), m(2.7));
        ctx.lineTo(m(s * 0.1), m(0.4));
        ctx.fill();
      }
      ctx.fillStyle = mix(c2, -0.2);
      circle(ctx, 0, 0, m(0.6));
      ctx.restore();
    });
  },
  clouds: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    scatter(17, 17, 14, (x, y, r) => {
      const s = 0.8 + r() * 0.5;
      circle(ctx, m(x - 2.2 * s), m(y + 0.4 * s), m(1.6 * s));
      circle(ctx, m(x), m(y - 0.6 * s), m(2.2 * s));
      circle(ctx, m(x + 2.3 * s), m(y + 0.3 * s), m(1.7 * s));
      ctx.fillRect(m(x - 2.2 * s), m(y + 0.4 * s), m(4.5 * s), m(1.6 * s));
    });
  },
  bubbles: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    scatter(23, 8, 8, (x, y, r) => {
      const rad = 0.8 + r() * 2.6;
      ctx.lineWidth = m(0.35);
      ctx.beginPath();
      ctx.arc(m(x), m(y), m(rad), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m(x), m(y), m(rad * 0.65), Math.PI * 1.1, Math.PI * 1.45);
      ctx.stroke();
    });
  },
  confetti: (ctx, _c, c2, m) => {
    const cols = [c2, mix(c2, 0.5), "#ffd166", "#06d6a0", "#118ab2", "#ef476f"];
    const r = rng(29);
    for (let n = 0; n < 160; n++) {
      ctx.save();
      ctx.translate(m(r() * W), m(r() * H));
      ctx.rotate(r() * Math.PI);
      ctx.fillStyle = cols[Math.floor(r() * cols.length)];
      if (r() > 0.3) ctx.fillRect(m(-1), m(-0.35), m(2), m(0.7));
      else circle(ctx, 0, 0, m(0.5));
      ctx.restore();
    }
  },
  terrazzo: (ctx, _c, c2, m) => {
    const cols = [c2, mix(c2, 0.5), mix(c2, -0.3), "#e9c46a", "#ffffff"];
    const r = rng(41);
    for (let n = 0; n < 130; n++) {
      ctx.fillStyle = cols[Math.floor(r() * cols.length)];
      const rr = 0.5 + r() * 1.8;
      blob(ctx, m(r() * W), m(r() * H), m(rr), r, 6, 0.7);
      ctx.fill();
    }
  },
  leopard: (ctx, _c, c2, m) => {
    scatter(31, 8.5, 8.5, (x, y, r) => {
      ctx.save();
      ctx.translate(m(x), m(y));
      ctx.rotate(r() * Math.PI);
      ctx.fillStyle = mix(c2, 0.5);
      blob(ctx, 0, 0, m(1.5), r, 7, 0.4);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = m(0.85);
      ctx.lineCap = "round";
      let a = r() * Math.PI * 2;
      for (let s = 0; s < 3; s++) {
        const len = 1.1 + r() * 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, m(2.2 + r() * 0.3), a, a + len);
        ctx.stroke();
        a += len + 0.5 + r() * 0.4;
      }
      ctx.restore();
    });
  },
  cow: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    scatter(37, 20, 18, (x, y, r) => { blob(ctx, m(x), m(y), m(3 + r() * 3.5), r, 9, 0.5); ctx.fill(); });
  },
  grid: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.lineWidth = Math.max(1, m(0.25));
    for (let x = 1.25; x < W; x += 5) line(ctx, [[m(x), 0], [m(x), m(H)]]);
    for (let y = 4; y < H; y += 5) line(ctx, [[0, m(y)], [m(W), m(y)]]);
  },
  "dot-grid": (ctx, _c, c2, m) => { ctx.fillStyle = c2; for (let y = 2; y < H; y += 4) for (let x = 2.25; x < W; x += 4) circle(ctx, m(x), m(y), m(0.32)); },
  notebook: (ctx, _c, c2, m) => {
    ctx.strokeStyle = c2;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = Math.max(1, m(0.3));
    for (let y = 9; y < H; y += 6) line(ctx, [[0, m(y)], [m(W), m(y)]]);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#e57373";
    ctx.lineWidth = Math.max(1, m(0.35));
    line(ctx, [[m(7), 0], [m(7), m(H)]]);
  },
  kraft: (ctx, _c, c2, m) => {
    const r = rng(53);
    ctx.fillStyle = c2;
    for (let n = 0; n < 1800; n++) {
      ctx.globalAlpha = 0.12 + r() * 0.3;
      circle(ctx, m(r() * W), m(r() * H), m(0.06 + r() * 0.18));
    }
    ctx.strokeStyle = c2;
    ctx.lineWidth = m(0.08);
    for (let n = 0; n < 90; n++) {
      ctx.globalAlpha = 0.15 + r() * 0.2;
      const x = r() * W, y = r() * H, a = r() * Math.PI, l = 0.8 + r() * 2;
      line(ctx, [[m(x), m(y)], [m(x + l * Math.cos(a)), m(y + l * Math.sin(a))]]);
    }
    ctx.globalAlpha = 1;
  },
  film: (ctx, _c, c2, m) => {
    ctx.fillStyle = c2;
    for (let y = 1.6; y < H - 1; y += 4)
      for (const x of [0.9, W - 0.9 - 1.7]) {
        ctx.beginPath();
        ctx.roundRect(m(x), m(y), m(1.7), m(1.3), m(0.3));
        ctx.fill();
      }
  },
};

/** Draws a pattern over a strip already filled with its background colour. */
export function drawPattern(ctx: Ctx, id: PatternId, c: string, c2: string, k: number) {
  const draw = DRAW[id];
  if (!draw) return;
  ctx.save();
  draw(ctx, c, c2, (v) => v * k);
  ctx.restore();
}
