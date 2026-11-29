// Decorations drawn for the studio (our own artwork, free to print): washi tapes, bows, sparkles, frames,
// doodles, labels and borders. Each is SVG drawn in its own w × h box; `c` is the colour the customer
// picks (recolour: false keeps the drawing's own colours).

export type Decoration = { id: string; label: string; w: number; h: number; c: string; recolour?: false; svg: (c: string) => string };

/** Mixes a colour with white (amount > 0) or black (amount < 0). */
export function mix(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount)));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
const tint = (c: string, a = 0.55) => mix(c, a);
const shade = (c: string, a = 0.3) => mix(c, -a);

function starPath(cx: number, cy: number, R: number, r: number, n = 5, turn = -90) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((turn + (i * 180) / n) * Math.PI) / 180;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")}Z`;
}
const HEART = "M50 88C20 66 4 48 4 28C4 13 15 4 28 4c10 0 18 6 22 14C54 10 62 4 72 4c13 0 24 9 24 24 0 20-16 38-46 60Z";
const SPARKLE = "M50 0C54 34 66 46 100 50 66 54 54 66 50 100 46 66 34 54 0 50 34 46 46 34 50 0Z";
const sparkleAt = (x: number, y: number, s: number, fill: string) =>
  `<path transform="translate(${x - 50 * s} ${y - 50 * s}) scale(${s})" d="${SPARKLE}" fill="${fill}"/>`;
const heartAt = (x: number, y: number, s: number, fill: string, rot = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-50 -46)" d="${HEART}" fill="${fill}"/>`;
const line = (c: string, w = 5) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

/** Washi tape with torn ends, see-through like real tape; `pattern` draws the print on it. */
function washi(pattern: (c: string) => string) {
  const edge = "M0 5 6 0H194L200 6 196 13 200 20 196 27 200 34 196 41 200 50H6L0 45 4 38 0 31 4 24 0 17 4 10Z";
  return (c: string) =>
    `<defs><clipPath id="t"><path d="${edge}"/></clipPath></defs><g clip-path="url(#t)" opacity=".88"><rect width="200" height="50" fill="${tint(c, 0.6)}"/>${pattern(c)}</g>`;
}
const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");

export const DECORATIONS: Decoration[] = [
  // ── tapes
  { id: "washi-solid", label: "Washi tape", w: 200, h: 50, c: "#f48fb1", svg: washi((c) => `<rect width="200" height="50" fill="${c}" opacity=".55"/>`) },
  { id: "washi-stripes", label: "Striped tape", w: 200, h: 50, c: "#64b5f6", svg: washi((c) => repeat(14, (i) => `<rect x="${i * 16 - 10}" y="-10" width="7" height="80" fill="${c}" transform="rotate(25 ${i * 16} 25)"/>`)) },
  { id: "washi-dots", label: "Dotty tape", w: 200, h: 50, c: "#e85d8f", svg: washi((c) => repeat(26, (i) => `<circle cx="${(i % 13) * 16 + (i < 13 ? 6 : 14)}" cy="${i < 13 ? 15 : 35}" r="4" fill="${c}"/>`)) },
  { id: "washi-gingham", label: "Gingham tape", w: 200, h: 50, c: "#e57373", svg: washi((c) => repeat(13, (i) => `<rect x="${i * 16}" width="8" height="50" fill="${c}" opacity=".45"/>`) + repeat(4, (i) => `<rect y="${i * 16}" width="200" height="8" fill="${c}" opacity=".45"/>`)) },
  { id: "washi-hearts", label: "Heart tape", w: 200, h: 50, c: "#d81b60", svg: washi((c) => repeat(9, (i) => heartAt(14 + i * 22, i % 2 ? 31 : 19, 0.13, c, i % 2 ? 12 : -12))) },
  { id: "washi-grid", label: "Grid tape", w: 200, h: 50, c: "#66bb6a", svg: washi((c) => repeat(21, (i) => `<rect x="${i * 10}" width="1.4" height="50" fill="${c}"/>`) + repeat(5, (i) => `<rect y="${i * 10 + 4}" width="200" height="1.4" fill="${c}"/>`)) },
  // ── bows & hearts
  {
    id: "bow", label: "Bow", w: 120, h: 92, c: "#f48fb1",
    svg: (c) => `<g fill="${c}" stroke="${shade(c, 0.35)}" stroke-width="2.5" stroke-linejoin="round">
      <path d="M56 46 40 88l10-6 7 9 5-43Z"/><path d="M64 46 80 88l-10-6-7 9-5-43Z"/>
      <path d="M60 40C42 12 9 4 5 24c-3 19 25 30 55 22Z"/><path d="M60 40C78 12 111 4 115 24c3 19-25 30-55 22Z"/>
      <ellipse cx="60" cy="42" rx="10" ry="9"/></g>
      <path ${line(shade(c, 0.35), 2.2)} d="M56 40C44 24 26 18 18 25M64 40c12-16 30-22 38-15"/>`,
  },
  { id: "bow-line", label: "Bow doodle", w: 120, h: 92, c: "#1b1b1b", svg: (c) => `<g ${line(c, 4)}><path d="M60 42C42 12 9 4 5 24c-3 19 25 30 55 18M60 42C78 12 111 4 115 24c3 19-25 30-55 18M56 46 42 86M64 46l14 40"/><circle cx="60" cy="43" r="7"/></g>` },
  { id: "heart", label: "Heart", w: 100, h: 92, c: "#e85d8f", svg: (c) => `<path d="${HEART}" fill="${c}"/><path ${line("#fff", 5)} opacity=".7" d="M20 26c2-8 8-12 14-12"/>` },
  { id: "heart-line", label: "Heart doodle", w: 100, h: 92, c: "#d81b60", svg: (c) => `<path d="${HEART}" ${line(c, 6)}/><path d="${HEART}" transform="translate(5 -3) rotate(4 50 46)" ${line(c, 2.5)} opacity=".6"/>` },
  { id: "hearts-row", label: "Three hearts", w: 150, h: 50, c: "#e85d8f", svg: (c) => heartAt(25, 28, 0.36, c, -14) + heartAt(75, 24, 0.46, c) + heartAt(125, 28, 0.36, c, 14) },
  { id: "heart-chain", label: "Heart garland", w: 200, h: 40, c: "#d81b60", svg: (c) => `<path ${line(c, 2)} d="M0 8Q100 40 200 8"/>` + repeat(7, (i) => { const x = 14 + i * 28.6; const y = 8 + 32 * (1 - ((x - 100) / 100) ** 2) * 0.62; return heartAt(x, y + 5, 0.14, i % 2 ? c : tint(c, 0.35)); }) },
  // ── stars & sparkles
  { id: "sparkle", label: "Sparkle", w: 100, h: 100, c: "#ffd54f", svg: (c) => `<path d="${SPARKLE}" fill="${c}"/>` },
  { id: "sparkles", label: "Sparkles", w: 120, h: 110, c: "#ffd54f", svg: (c) => sparkleAt(46, 62, 0.86, c) + sparkleAt(98, 24, 0.4, c) + sparkleAt(102, 88, 0.24, c) },
  { id: "twinkle", label: "Twinkle", w: 100, h: 100, c: "#ffca28", svg: (c) => `<path d="M50 4 55 45 96 50 55 55 50 96 45 55 4 50 45 45Z" fill="${c}"/><circle cx="82" cy="18" r="4" fill="${c}"/><circle cx="18" cy="84" r="3" fill="${c}"/>` },
  { id: "star", label: "Star", w: 100, h: 96, c: "#ffca28", svg: (c) => `<path d="${starPath(50, 52, 46, 20)}" fill="${c}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>` },
  { id: "star-line", label: "Star doodle", w: 100, h: 96, c: "#1b1b1b", svg: (c) => `<path d="${starPath(50, 52, 44, 19)}" ${line(c, 5)}/>` },
  { id: "stars-scatter", label: "Star scatter", w: 120, h: 120, c: "#ffca28", svg: (c) => [[30, 30, 14], [88, 22, 8], [70, 70, 18], [22, 96, 9], [104, 102, 7]].map(([x, y, r]) => `<path d="${starPath(x, y, r, r * 0.45)}" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`).join("") + `<circle cx="50" cy="104" r="3" fill="${c}"/><circle cx="108" cy="58" r="3" fill="${c}"/>` },
  { id: "starburst", label: "Starburst", w: 100, h: 100, c: "#ff8a5b", svg: (c) => `<path d="${starPath(50, 50, 49, 38, 16)}" fill="${c}"/>` },
  { id: "crown", label: "Crown", w: 110, h: 80, c: "#ffd54f", svg: (c) => `<path d="M12 70 6 22l26 22 23-34 23 34 26-22-6 48Z" fill="${c}" stroke="${shade(c, 0.45)}" stroke-width="3.5" stroke-linejoin="round"/>${[[6, 20], [55, 9], [104, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${c}" stroke="${shade(c, 0.45)}" stroke-width="3"/>`).join("")}<path ${line(shade(c, 0.45), 3)} d="M14 60h82"/>` },
  // ── nature
  { id: "flower", label: "Flower", w: 100, h: 100, c: "#f48fb1", svg: (c) => repeat(5, (i) => `<ellipse cx="50" cy="27" rx="16" ry="23" fill="${c}" transform="rotate(${i * 72} 50 50)"/>`) + `<circle cx="50" cy="50" r="13" fill="#ffd54f"/>` },
  { id: "daisy", label: "Daisy", w: 100, h: 100, c: "#ffffff", svg: (c) => repeat(12, (i) => `<ellipse cx="50" cy="24" rx="7.5" ry="21" fill="${c}" stroke="#d6d6d6" stroke-width="1.5" transform="rotate(${i * 30} 50 50)"/>`) + `<circle cx="50" cy="50" r="12" fill="#ffca28"/>` },
  { id: "tulip", label: "Tulip", w: 70, h: 110, c: "#e85d8f", svg: (c) => `<path ${line("#43a047", 5)} d="M35 50v56M35 92c-4-14-14-20-26-20 2 14 12 22 26 20"/><path d="M12 14l12 12 11-22 11 22 12-12c4 26-6 40-23 40S8 40 12 14Z" fill="${c}"/>` },
  {
    id: "leaf", label: "Leaf sprig", w: 120, h: 70, c: "#66bb6a",
    svg: (c) => `<path ${line(shade(c, 0.3), 3)} d="M6 60 112 16"/>` +
      [[0.2, 12], [0.35, 122], [0.5, 12], [0.65, 122], [0.8, 12], [1, 67]]
        .map(([t, r]) => `<path d="M0 0C-9-7-9-21 0-30 9-21 9-7 0 0Z" fill="${c}" transform="translate(${(6 + 106 * t).toFixed(1)} ${(60 - 44 * t).toFixed(1)}) rotate(${r})"/>`).join(""),
  },
  { id: "cherries", label: "Cherries", w: 100, h: 100, c: "#e53935", svg: (c) => `<path ${line("#558b2f", 4)} d="M30 70C34 44 44 24 64 10M72 70C70 46 66 28 64 10"/><path d="M64 10c10-8 26-6 30 4-10 6-24 6-30-4Z" fill="#7cb342"/><circle cx="28" cy="76" r="18" fill="${c}"/><circle cx="72" cy="76" r="18" fill="${c}"/><circle cx="21" cy="70" r="5" fill="#fff" opacity=".6"/><circle cx="65" cy="70" r="5" fill="#fff" opacity=".6"/>` },
  { id: "strawberry", label: "Strawberry", w: 90, h: 100, c: "#e53935", svg: (c) => `<path d="M45 96C20 84 6 62 8 40c2-14 18-18 37-18s35 4 37 18c2 22-12 44-37 56Z" fill="${c}"/>${[[28, 44], [45, 40], [62, 44], [22, 60], [38, 58], [54, 58], [68, 60], [32, 74], [48, 74], [62, 72], [44, 86]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3" fill="#ffe082"/>`).join("")}<path d="M45 26 30 12l4 14-16-2 14 10M45 26l15-14-4 14 16-2-14 10M45 26V6" ${line("#43a047", 5)}/>` },
  { id: "cloud", label: "Cloud", w: 120, h: 76, c: "#ffffff", svg: (c) => `<path d="M30 72C14 72 4 62 4 49c0-12 10-21 23-20 2-15 16-25 32-25s29 10 31 24c15-1 27 9 27 22s-11 22-25 22Z" fill="${c}" stroke="#cfd8dc" stroke-width="2.5"/>` },
  { id: "rainbow", label: "Rainbow", w: 140, h: 80, c: "#ef5350", recolour: false, svg: () => ["#ef5350", "#ffa726", "#ffee58", "#66bb6a", "#42a5f5"].map((col, i) => `<path ${line(col, 10)} stroke-linecap="butt" d="M${10 + i * 10} 76A${60 - i * 10} ${60 - i * 10} 0 0 1 ${130 - i * 10} 76"/>`).join("") + `<g fill="#fff" stroke="#cfd8dc" stroke-width="1.5"><circle cx="14" cy="72" r="10"/><circle cx="26" cy="74" r="8"/><circle cx="126" cy="72" r="10"/><circle cx="114" cy="74" r="8"/></g>` },
  { id: "sun", label: "Sun", w: 100, h: 100, c: "#ffb300", svg: (c) => `<circle cx="50" cy="50" r="22" fill="${c}"/>` + repeat(12, (i) => `<path ${line(c, 5)} d="M50 10v12" transform="rotate(${i * 30} 50 50)"/>`) },
  { id: "moon", label: "Moon & stars", w: 100, h: 100, c: "#fff59d", svg: (c) => `<path d="M62 8C38 12 22 32 24 56c2 24 22 40 46 38-30-8-44-40-30-66C46 18 54 12 62 8Z" fill="${c}"/><path d="${starPath(78, 34, 10, 4)}" fill="${c}"/><path d="${starPath(84, 66, 6, 2.6)}" fill="${c}"/>` },
  { id: "butterfly", label: "Butterfly", w: 110, h: 90, c: "#b39ddb", svg: (c) => `<g fill="${c}" stroke="${shade(c, 0.35)}" stroke-width="2.5"><path d="M54 40C40 8 8 4 8 26c0 16 18 22 46 18Z"/><path d="M56 40C70 8 102 4 102 26c0 16-18 22-46 18Z"/><path d="M54 46C34 48 18 64 26 78c8 12 24 2 28-28Z"/><path d="M56 46c20 2 36 18 28 32-8 12-24 2-28-28Z"/></g><circle cx="30" cy="26" r="7" fill="${tint(c)}"/><circle cx="80" cy="26" r="7" fill="${tint(c)}"/><path ${line("#3e2723", 5)} d="M55 30v40"/><path ${line("#3e2723", 2.5)} d="M53 30 44 14M57 30l9-16"/>` },
  { id: "paw", label: "Paw", w: 100, h: 100, c: "#6d4c41", svg: (c) => `<g fill="${c}"><path d="M50 50c-16 0-30 14-30 28 0 10 8 14 16 12 6-2 9-4 14-4s8 2 14 4c8 2 16-2 16-12 0-14-14-28-30-28Z"/><ellipse cx="22" cy="40" rx="9" ry="12" transform="rotate(-20 22 40)"/><ellipse cx="40" cy="22" rx="9" ry="12"/><ellipse cx="60" cy="22" rx="9" ry="12"/><ellipse cx="78" cy="40" rx="9" ry="12" transform="rotate(20 78 40)"/></g>` },
  // ── doodles
  { id: "smiley", label: "Smiley", w: 100, h: 100, c: "#ffe082", svg: (c) => `<circle cx="50" cy="50" r="44" fill="${c}" stroke="#1b1b1b" stroke-width="4"/><circle cx="36" cy="40" r="5" fill="#1b1b1b"/><circle cx="64" cy="40" r="5" fill="#1b1b1b"/><path ${line("#1b1b1b", 5)} d="M30 60c10 14 30 14 40 0"/>` },
  { id: "notes", label: "Music notes", w: 100, h: 100, c: "#1b1b1b", svg: (c) => `<path d="M36 22 86 10v58" ${line(c, 6)}/><path d="M36 22v60" ${line(c, 6)}/><ellipse cx="26" cy="82" rx="12" ry="9" fill="${c}"/><ellipse cx="76" cy="68" rx="12" ry="9" fill="${c}"/>` },
  { id: "swirl", label: "Swirl", w: 100, h: 100, c: "#1b1b1b", svg: (c) => `<path ${line(c, 4.5)} d="M${Array.from({ length: 70 }, (_, i) => { const a = i * 0.3; const r = 1 + a * 2.05; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }).join(" L")}"/>` },
  { id: "arrow", label: "Arrow", w: 140, h: 60, c: "#1b1b1b", svg: (c) => `<path ${line(c, 4.5)} d="M6 44C40 6 84 4 128 30M128 30l-20-2M128 30l-8 18"/>` },
  { id: "squiggle", label: "Squiggle", w: 160, h: 30, c: "#e85d8f", svg: (c) => `<path ${line(c, 5)} d="M5 18c10-12 20-12 30 0s20 12 30 0 20-12 30 0 20 12 30 0 20-12 30 0"/>` },
  { id: "scribble", label: "Circle scribble", w: 140, h: 100, c: "#d81b60", svg: (c) => `<path ${line(c, 3.5)} d="M84 10C40 4 6 26 8 52c2 28 46 42 86 36 28-4 42-22 38-42C128 22 98 8 60 14 34 18 18 32 20 48"/>` },
  { id: "lightning", label: "Lightning", w: 60, h: 100, c: "#ffd54f", svg: (c) => `<path d="M36 4 6 58h22l-8 38 34-58H32Z" fill="${c}" stroke="${shade(c, 0.45)}" stroke-width="3" stroke-linejoin="round"/>` },
  { id: "lips", label: "Kiss", w: 110, h: 60, c: "#e53935", svg: (c) => `<path d="M4 28C18 12 32 4 42 10c6 4 10 4 13 0 3 4 7 4 13 0 10-6 24 2 38 18-16 20-34 30-51 30S20 48 4 28Z" fill="${c}"/><path ${line(shade(c, 0.35), 3)} d="M8 28c16 4 32 6 47 2 15 4 31 2 47-2"/>` },
  { id: "corner", label: "Corner swirl", w: 100, h: 100, c: "#1b1b1b", svg: (c) => `<path ${line(c, 3.5)} d="M6 94V30C6 16 16 6 30 6h64M6 50c0-24 20-44 44-44M22 22c6 2 8 8 4 12s-10 0-8-6"/>` },
  { id: "photo-corner", label: "Photo corner", w: 60, h: 60, c: "#1b1b1b", svg: (c) => `<path d="M0 0h60L0 60Z" fill="${c}"/><path ${line(tint(c, 0.4), 1.5)} d="M8 8h34L8 42Z"/>` },
  // ── labels & frames
  { id: "speech", label: "Speech bubble", w: 120, h: 100, c: "#1b1b1b", svg: (c) => `<path d="M60 6C30 6 6 24 6 46c0 12 7 23 18 30l-6 20 22-14c6 2 13 3 20 3 30 0 54-18 54-39S90 6 60 6Z" fill="#fff" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>` },
  { id: "thought", label: "Thought bubble", w: 120, h: 100, c: "#1b1b1b", svg: (c) => `<g fill="#fff" stroke="${c}" stroke-width="4"><path d="M30 70c-14 0-24-8-24-20 0-10 8-18 18-18 0-14 12-24 26-22 6-8 16-10 26-6 10-4 22 0 26 10 10 2 16 10 14 20 6 6 6 18-2 24-6 8-18 10-26 6-8 8-22 8-30 2-10 6-22 6-28 4Z"/><circle cx="22" cy="84" r="7"/><circle cx="10" cy="95" r="4"/></g>` },
  { id: "label", label: "Label", w: 160, h: 60, c: "#e85d8f", svg: (c) => `<rect x="3" y="3" width="154" height="54" rx="27" fill="${c}"/><rect x="10" y="10" width="140" height="40" rx="20" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 5"/>` },
  { id: "ticket", label: "Ticket", w: 180, h: 70, c: "#ffb74d", svg: (c) => `<path d="M4 4h172v22a9 9 0 0 0 0 18v22H4V44a9 9 0 0 0 0-18Z" fill="${c}"/><path ${line(shade(c, 0.35), 2.5)} stroke-dasharray="5 5" d="M136 10v50"/>` },
  { id: "banner", label: "Ribbon banner", w: 220, h: 70, c: "#e85d8f", svg: (c) => `<path d="M4 22h34v40H4l12-20Z" fill="${shade(c, 0.25)}"/><path d="M216 22h-34v40h34l-12-20Z" fill="${shade(c, 0.25)}"/><path d="M30 52h12v14Z M190 52h-12v14Z" fill="${shade(c, 0.5)}"/><rect x="30" y="8" width="160" height="44" fill="${c}"/>` },
  { id: "stamp", label: "Stamp badge", w: 100, h: 100, c: "#7e57c2", svg: (c) => `<path d="${repeat(24, (i) => { const a = (i * 15 * Math.PI) / 180; return `${i ? "L" : "M"}${(50 + 47 * Math.cos(a)).toFixed(1)} ${(50 + 47 * Math.sin(a)).toFixed(1)}L${(50 + 42 * Math.cos(a + 0.13)).toFixed(1)} ${(50 + 42 * Math.sin(a + 0.13)).toFixed(1)}`; })}Z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="50" r="33" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 4"/>` },
  { id: "polaroid", label: "Instant frame", w: 88, h: 106, c: "#ffffff", svg: (c) => `<path fill-rule="evenodd" d="M0 0h88v106H0ZM6 6v76h76V6Z" fill="${c}"/><path fill="none" stroke="#000" stroke-opacity=".12" stroke-width="1" d="M.5.5h87v105H.5Z"/>` },
  { id: "film-piece", label: "Film piece", w: 200, h: 60, c: "#1b1b1b", svg: (c) => `<rect width="200" height="60" fill="${c}"/>` + repeat(13, (i) => `<rect x="${4 + i * 15.2}" y="4" width="8" height="6" rx="1.5" fill="#fff"/><rect x="${4 + i * 15.2}" y="50" width="8" height="6" rx="1.5" fill="#fff"/>`) },
  // ── borders
  { id: "checker-band", label: "Check band", w: 200, h: 20, c: "#1b1b1b", svg: (c) => repeat(40, (i) => `<rect x="${(i % 20) * 10}" y="${i < 20 ? 0 : 10}" width="10" height="10" fill="${(i + (i < 20 ? 0 : 1)) % 2 ? "#fff" : c}"/>`) },
  { id: "scallop", label: "Scallop edge", w: 200, h: 20, c: "#f48fb1", svg: (c) => `<path d="M0 0h200v8${repeat(10, () => "a10 10 0 0 1-20 0")}Z" fill="${c}"/>` },
  { id: "lace", label: "Lace edge", w: 200, h: 30, c: "#ffffff", svg: (c) => `<path d="M0 0h200v12${repeat(10, () => "a10 12 0 0 1-20 0")}Z" fill="${c}"/>` + repeat(10, (i) => `<circle cx="${10 + i * 20}" cy="14" r="3" fill="#000" fill-opacity=".14"/><circle cx="${20 + i * 20}" cy="6" r="2" fill="#000" fill-opacity=".1"/>`) },
  { id: "zigzag", label: "Zigzag line", w: 200, h: 24, c: "#1b1b1b", svg: (c) => `<path ${line(c, 4)} d="M4 18${repeat(16, (i) => `L${16 + i * 12} ${i % 2 ? 18 : 6}`)}"/>` },
  { id: "wave-line", label: "Wavy line", w: 200, h: 24, c: "#64b5f6", svg: (c) => `<path ${line(c, 4)} d="M4 12${repeat(4, () => "q12-12 24 0t24 0")}"/>` },
  { id: "dotted-line", label: "Dotted line", w: 200, h: 12, c: "#1b1b1b", svg: (c) => repeat(17, (i) => `<circle cx="${6 + i * 11.75}" cy="6" r="4" fill="${c}"/>`) },
  { id: "bubbles", label: "Bubbles", w: 100, h: 100, c: "#81d4fa", svg: (c) => [[30, 34, 22], [70, 26, 12], [72, 66, 18], [30, 80, 9], [88, 88, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".75"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.22}" fill="#fff" opacity=".8"/>`).join("") },
  { id: "confetti", label: "Confetti", w: 120, h: 100, c: "#e85d8f", recolour: false, svg: () => [["#e85d8f", 14, 18, 20], ["#ffd54f", 52, 10, -30], ["#64b5f6", 90, 22, 45], ["#66bb6a", 30, 52, -10], ["#7e57c2", 76, 56, 30], ["#ff8a5b", 104, 74, -40], ["#ffd54f", 18, 84, 60], ["#64b5f6", 56, 88, 10]].map(([col, x, y, r]) => `<rect x="${Number(x) - 6}" y="${Number(y) - 3}" width="12" height="6" rx="2" fill="${col}" transform="rotate(${r} ${x} ${y})"/>`).join("") + `<circle cx="66" cy="34" r="4" fill="#e85d8f"/><circle cx="104" cy="44" r="3.5" fill="#66bb6a"/><circle cx="40" cy="72" r="3.5" fill="#7e57c2"/>` },
];

export const decorationById = (id: string) => DECORATIONS.find((d) => d.id === id);

/** Full SVG for a decoration in colour `c`, `px` wide (height follows its shape). */
export function decorationSvg(d: Decoration, c: string | undefined, px: number) {
  const colour = d.recolour === false ? d.c : c ?? d.c;
  const h = Math.round((px * d.h) / d.w);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.w} ${d.h}" width="${px}" height="${h}">${d.svg(colour)}</svg>`;
}
