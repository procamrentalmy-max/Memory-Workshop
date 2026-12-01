// Option C bills: time in the studio (the photobooth is free and doesn't change it), charged by the half hour with a
// 15-minute grace before each half hour counts. Pure functions, used by the customer's page and the worker page.
import { FULL_MEMORY_PACKAGE, PRICING, TIME_RATES, type VisitKind } from "./data";

export type BillLine = { label: string; amount: number; note?: string };
export type Bill = {
  kind: VisitKind;
  minutesIn: number; // check-in to leaving (or now)
  boothMinutes: number; // photobooth time used (free; not taken off any more, kept for older bills)
  chargedMinutes: number; // studio minutes beyond what's included
  halfHours: number; // half hours charged
  lines: BillLine[];
  total: number;
};

/** Half hours charged for `minutes` of studio time: none within the grace, then each started half hour after it. */
export function halfHoursFor(minutes: number, grace = PRICING.graceMinutes) {
  return minutes <= grace ? 0 : Math.ceil((minutes - grace) / 30);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const minutesLabel = (m: number) => {
  const h = Math.floor(m / 60), mm = Math.round(m % 60);
  return h ? `${h} h ${String(mm).padStart(2, "0")}` : `${mm} min`;
};

export type BillInput = {
  kind: VisitKind;
  minutesIn: number;
  booth: { minutes: number }[]; // photobooth sessions used during the visit
  prints?: { label: string; amount: number }[]; // print orders sent during the visit
  includedPrints?: { stickerA5: boolean; stripSheets: number }; // prints sent this visit that may be free (see below)
};

export function billFor({ kind, minutesIn, booth, prints = [], includedPrints }: BillInput): Bill {
  const boothMinutes = booth.reduce((n, b) => n + b.minutes, 0);
  const included = kind === "package" ? FULL_MEMORY_PACKAGE.minutes : 0;
  const chargedMinutes = kind === "jewellery" ? 0 : Math.max(0, Math.floor(minutesIn) - included);
  const halfHours = halfHoursFor(chargedMinutes);
  const lines: BillLine[] = [];
  if (kind === "package") {
    lines.push({ label: FULL_MEMORY_PACKAGE.name, amount: FULL_MEMORY_PACKAGE.price, note: "Includes the first hour" });
    if (halfHours) lines.push({ label: `Extra time: ${plural(halfHours, "half hour")}`, amount: halfHours * PRICING.extraHalfHour });
  } else if (kind === "jewellery") {
    lines.push({ label: "Jewellery making", amount: 0, note: "No studio time charged" });
  } else {
    const r = TIME_RATES[kind];
    const hours = Math.floor(halfHours / 2), halves = halfHours % 2;
    const amount = hours * r.hour + halves * r.halfHour;
    const parts = [hours ? plural(hours, "hour") : "", halves ? "half an hour" : ""].filter(Boolean).join(" and ");
    lines.push({ label: halfHours ? `${r.name}: ${parts}` : `${r.name}`, amount, note: halfHours ? undefined : "Within the grace time" });
  }
  for (const b of booth) lines.push({ label: `Photobooth, ${b.minutes} minutes`, amount: 0, note: "Free with studio time" });
  for (const p of prints) lines.push(p);
  if (kind === "package" && includedPrints?.stickerA5) lines.push({ label: "A5 sticker print included", amount: -PRICING.stickerA5 });
  // Free A5 prints: the first photo strip print after a photobooth session, and the package's A5 photo.
  let strips = includedPrints?.stripSheets ?? 0;
  if (booth.length > 0 && strips > 0) { lines.push({ label: "Photobooth strip print included", amount: -PRICING.a5Print }); strips--; }
  if (kind === "package" && strips > 0) lines.push({ label: "A5 photo print included", amount: -PRICING.a5Print });
  const total = Math.round(lines.reduce((n, l) => n + l.amount, 0) * 100) / 100;
  return { kind, minutesIn: Math.floor(minutesIn), boothMinutes, chargedMinutes, halfHours, lines, total };
}

/** When the next half hour will start being charged (minutes from check-in), for "time left" on the customer's page. */
export function nextChargeAt(kind: VisitKind, minutesIn: number) {
  if (kind === "jewellery") return Infinity;
  const included = kind === "package" ? FULL_MEMORY_PACKAGE.minutes : 0;
  const studio = Math.max(0, minutesIn - included);
  const halves = halfHoursFor(studio);
  // The next half hour counts once studio time passes grace + halves × 30.
  return included + PRICING.graceMinutes + halves * 30;
}
