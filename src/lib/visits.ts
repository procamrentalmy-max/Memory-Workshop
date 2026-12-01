// Option C: timed studio visits and the photobooth rooms (server only).
//
// Check-in: the customer's page shows a QR with a check-in code that changes every 10 minutes (signed, so no
// database row is needed). Staff scan it on their phone, which opens the worker page to start the visit.
import { createHmac, timingSafeEqual } from "node:crypto";
import { PHOTOBOOTH, PRICING, type VisitKind } from "./data";
import { db } from "./supabase";
import { billFor, type Bill } from "./visit";
import type { Order } from "./types";

const KL_OFFSET = "+08:00"; // Malaysia has no daylight saving
const WINDOW_MS = 10 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function secret() {
  const s = process.env.SUPABASE_SECRET_KEY;
  if (!s) throw new Error("SUPABASE_SECRET_KEY isn't set.");
  return s;
}
const sign = (customerId: string, window: number) =>
  createHmac("sha256", secret()).update(`checkin:${customerId}:${window}`).digest("base64url").slice(0, 24);

/** The check-in code for a customer's QR (valid for 10–20 minutes). */
export function checkinCode(customerId: string) {
  const w = Math.floor(Date.now() / WINDOW_MS);
  return `${customerId}.${w}.${sign(customerId, w)}`;
}

/** The customer a check-in code belongs to, or null if it's wrong or too old. */
export function customerFromCheckinCode(code: string): string | null {
  const [id, w, sig] = code.split(".");
  const window = Number(w);
  if (!id || !UUID_RE.test(id) || !Number.isInteger(window) || !sig) return null;
  const now = Math.floor(Date.now() / WINDOW_MS);
  if (window !== now && window !== now - 1) return null;
  const want = Buffer.from(sign(id, window));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/* ───────────── visits ───────────── */

export type Visit = { id: string; customerId: string; kind: VisitKind; startedAt: string; endedAt: string | null; paidAt: string | null; bill: Bill | null };
type VisitRow = { id: string; customer_id: string; kind: VisitKind; started_at: string; ended_at: string | null; paid_at: string | null; bill: Bill | null };
const toVisit = (r: VisitRow): Visit => ({ id: r.id, customerId: r.customer_id, kind: r.kind, startedAt: r.started_at, endedAt: r.ended_at, paidAt: r.paid_at, bill: r.bill });
const VISIT_COLS = "id,customer_id,kind,started_at,ended_at,paid_at,bill";

export async function openVisit(customerId: string): Promise<Visit | null> {
  const { data, error } = await db().from("studio_visits").select(VISIT_COLS).eq("customer_id", customerId).is("ended_at", null).maybeSingle();
  if (error) throw new Error(`Could not load the visit: ${error.message}`);
  return data ? toVisit(data as VisitRow) : null;
}

/** The customer's latest visit today (open or finished), for their page. */
export async function latestVisit(customerId: string): Promise<Visit | null> {
  const since = new Date(Date.now() - 16 * 3600 * 1000).toISOString();
  const { data, error } = await db().from("studio_visits").select(VISIT_COLS).eq("customer_id", customerId).gte("started_at", since)
    .order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(`Could not load the visit: ${error.message}`);
  return data ? toVisit(data as VisitRow) : null;
}

export async function startVisit(customerId: string, kind: VisitKind): Promise<Visit> {
  const existing = await openVisit(customerId);
  if (existing) return existing;
  const { data, error } = await db().from("studio_visits").insert({ customer_id: customerId, kind }).select(VISIT_COLS).single();
  if (error) {
    if (error.code === "23505") return (await openVisit(customerId))!; // checked in twice at the same moment
    throw new Error(`Could not start the visit: ${error.message}`);
  }
  return toVisit(data as VisitRow);
}

export async function setVisitKind(visitId: string, kind: VisitKind) {
  const { error } = await db().from("studio_visits").update({ kind }).eq("id", visitId).is("ended_at", null);
  if (error) throw new Error(`Could not change the visit: ${error.message}`);
}

/** Booth sessions and print orders that belong on a visit's bill. */
async function visitExtras(visit: Visit) {
  const [booth, prints] = await Promise.all([
    db().from("booth_bookings").select("minutes,status").eq("visit_id", visit.id).in("status", ["in_room", "done"]),
    db().from("bookings").select("reference,order,totals").eq("visit_id", visit.id),
  ]);
  if (booth.error) throw new Error(booth.error.message);
  if (prints.error) throw new Error(prints.error.message);
  const pages = (prints.data ?? []).flatMap((p) => ((p.order as Order).pages ?? []).map((pg) => ({ ref: p.reference as string, page: pg })));
  const printLines = pages.map(({ page }) =>
    page.kind === "strips" ? { label: "Photo strips sheet (A5)", amount: PRICING.a5Print }
      : page.kind === "stickers" ? { label: `Sticker sheet (${page.size.toUpperCase()})`, amount: page.size === "a4" ? PRICING.stickerA4 : PRICING.stickerA5 }
        : { label: "A4 photo print", amount: PRICING.photoSheet });
  return {
    booth: (booth.data ?? []).map((b) => ({ minutes: b.minutes as number })),
    prints: printLines,
    includedPrints: { stickerA5: pages.some((p) => p.page.kind === "stickers" && p.page.size === "a5"), stripSheets: pages.filter((p) => p.page.kind === "strips").length },
  };
}

/** The bill so far (open visit) or the final bill (finished visit). */
export async function visitBill(visit: Visit): Promise<Bill> {
  if (visit.endedAt && visit.bill) return visit.bill;
  const end = visit.endedAt ? new Date(visit.endedAt).getTime() : Date.now();
  const minutesIn = (end - new Date(visit.startedAt).getTime()) / 60000;
  return billFor({ kind: visit.kind, minutesIn, ...(await visitExtras(visit)) });
}

/** Ends a visit: the bill is worked out and kept. Booked photobooth time that hasn't started is cancelled. */
export async function endVisit(visitId: string): Promise<Visit> {
  const { data, error } = await db().from("studio_visits").select(VISIT_COLS).eq("id", visitId).single();
  if (error) throw new Error(`Could not find the visit: ${error.message}`);
  const visit = toVisit(data as VisitRow);
  if (visit.endedAt) return visit;
  await db().from("booth_bookings").update({ status: "done", finished_at: new Date().toISOString() }).eq("visit_id", visitId).eq("status", "in_room");
  const endedAt = new Date().toISOString();
  const bill = await visitBill({ ...visit, endedAt });
  const upd = await db().from("studio_visits").update({ ended_at: endedAt, bill }).eq("id", visitId).is("ended_at", null).select(VISIT_COLS).single();
  if (upd.error) throw new Error(`Could not end the visit: ${upd.error.message}`);
  await db().from("booth_bookings").update({ status: "cancelled" }).eq("customer_id", visit.customerId).eq("status", "booked")
    .gte("starts_at", visit.startedAt).lte("starts_at", new Date(Date.now() + 12 * 3600 * 1000).toISOString());
  return toVisit(upd.data as VisitRow);
}

export async function setVisitPaid(visitId: string, paid: boolean) {
  const { error } = await db().from("studio_visits").update({ paid_at: paid ? new Date().toISOString() : null }).eq("id", visitId).not("ended_at", "is", null);
  if (error) throw new Error(`Could not update the visit: ${error.message}`);
}

export type VisitWithCustomer = Visit & { name: string; phone: string };
/** Visits going on now, and today's finished visits that aren't paid yet (for the worker page). */
export async function studioVisits(): Promise<{ open: VisitWithCustomer[]; toPay: VisitWithCustomer[] }> {
  const since = new Date(Date.now() - 16 * 3600 * 1000).toISOString();
  const { data, error } = await db().from("studio_visits").select(`${VISIT_COLS},customers(name,phone)`)
    .or(`ended_at.is.null,and(paid_at.is.null,started_at.gte.${since})`).order("started_at");
  if (error) throw new Error(`Could not load visits: ${error.message}`);
  const list = (data ?? []).map((r) => {
    const c = (r as unknown as { customers: { name: string; phone: string } | null }).customers;
    return { ...toVisit(r as VisitRow), name: c?.name ?? "Customer", phone: c?.phone ?? "" };
  });
  return { open: list.filter((v) => !v.endedAt), toPay: list.filter((v) => v.endedAt && !v.paidAt) };
}

/* ───────────── photobooth rooms ───────────── */

export type BoothBooking = {
  id: string; customerId: string; room: number; startsAt: string; endsAt: string; minutes: number; queued: boolean;
  status: "booked" | "in_room" | "done" | "cancelled" | "no_show"; startedAt: string | null; finishedAt: string | null; visitId: string | null;
};
type BoothRow = {
  id: string; customer_id: string; room: number; starts_at: string; ends_at: string; minutes: number; queued: boolean;
  status: BoothBooking["status"]; started_at: string | null; finished_at: string | null; visit_id: string | null;
};
const toBooth = (r: BoothRow): BoothBooking => ({
  id: r.id, customerId: r.customer_id, room: r.room, startsAt: r.starts_at, endsAt: r.ends_at, minutes: r.minutes, queued: r.queued,
  status: r.status, startedAt: r.started_at, finishedAt: r.finished_at, visitId: r.visit_id,
});
const BOOTH_COLS = "id,customer_id,room,starts_at,ends_at,minutes,queued,status,started_at,finished_at,visit_id";

/** "YYYY-MM-DD" for a moment, in Kuala Lumpur. */
export const klDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(d);
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00${KL_OFFSET}`);
const QUARTER = 15 * 60 * 1000;

/** Opening and closing time of the photobooth on a day, or null when closed. */
export function boothHours(date: string) {
  const weekday = new Date(`${date}T12:00:00${KL_OFFSET}`).getUTCDay();
  if (PHOTOBOOTH.open.closedDays.includes(weekday)) return null;
  return { open: at(date, PHOTOBOOTH.open.from), close: at(date, PHOTOBOOTH.open.to) };
}

/** Live bookings (booked or in the room) overlapping a day. */
async function dayBookings(date: string): Promise<BoothBooking[]> {
  const from = at(date, "00:00").toISOString(), to = at(date, "23:59").toISOString();
  const { data, error } = await db().from("booth_bookings").select(BOOTH_COLS).lt("starts_at", to).gt("ends_at", from).in("status", ["booked", "in_room"]).order("starts_at");
  if (error) throw new Error(`Could not load photobooth bookings: ${error.message}`);
  return (data ?? []).map((r) => toBooth(r as BoothRow));
}

/** When a booking really frees its room: its planned end, or later if it started late and is still going. */
function busyUntil(b: BoothBooking, now: number) {
  const planned = new Date(b.endsAt).getTime();
  if (b.status === "in_room" && b.startedAt) return Math.max(planned, new Date(b.startedAt).getTime() + b.minutes * 60000, now);
  return planned;
}

/** Start times (every 15 minutes) on a day when some room is free for `minutes`, with the room it would get. */
export async function freeSlots(date: string, minutes: number): Promise<{ startsAt: string; room: number }[]> {
  const hours = boothHours(date);
  if (!hours) return [];
  const live = await dayBookings(date);
  const now = Date.now();
  const out: { startsAt: string; room: number }[] = [];
  for (let t = hours.open.getTime(); t + minutes * 60000 <= hours.close.getTime(); t += QUARTER) {
    if (t < now) continue;
    const end = t + minutes * 60000;
    const room = PHOTOBOOTH.rooms.find((r) =>
      live.every((b) => b.room !== r || end <= new Date(b.startsAt).getTime() || t >= busyUntil(b, now)));
    if (room) out.push({ startsAt: new Date(t).toISOString(), room });
  }
  return out;
}

/** The soonest time any room is free for `minutes` today (from now, to the minute). */
async function soonest(minutes: number): Promise<{ startsAt: Date; room: number } | null> {
  const date = klDate();
  const hours = boothHours(date);
  if (!hours) return null;
  const live = await dayBookings(date);
  const now = Date.now();
  let best: { startsAt: Date; room: number } | null = null;
  for (const room of PHOTOBOOTH.rooms) {
    const mine = live.filter((b) => b.room === room).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    let t = Math.max(now, hours.open.getTime());
    t = Math.ceil(t / 60000) * 60000;
    for (const b of mine) {
      const s = new Date(b.startsAt).getTime(), e = busyUntil(b, now);
      if (t + minutes * 60000 <= s) break;
      t = Math.max(t, e);
    }
    if (t + minutes * 60000 > hours.close.getTime()) continue;
    if (!best || t < best.startsAt.getTime()) best = { startsAt: new Date(t), room };
  }
  return best;
}

async function insertBooking(customerId: string, room: number, start: Date, minutes: number, queued: boolean, visitId?: string) {
  const { data, error } = await db().from("booth_bookings").insert({
    customer_id: customerId, room, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + minutes * 60000).toISOString(),
    minutes, queued, ...(visitId ? { visit_id: visitId } : {}),
  }).select(BOOTH_COLS).single();
  if (error) {
    if (error.code === "23P01") return null; // someone took that time a moment ago
    throw new Error(`Could not book the photobooth: ${error.message}`);
  }
  return toBooth(data as BoothRow);
}

const allowed = (minutes: number) => PHOTOBOOTH.options.some((o) => o.minutes === minutes);

/**
 * One photobooth session each per day. Another one only when nobody else is waiting; and never two waiting at once.
 * Returns why not, or null if they can go.
 */
async function turnBlocked(customerId: string): Promise<string | null> {
  const from = at(klDate(), "00:00").toISOString();
  const { data, error } = await db().from("booth_bookings").select("customer_id,status,starts_at")
    .gte("starts_at", from).in("status", ["booked", "in_room", "done"]);
  if (error) throw new Error(`Could not check the photobooth queue: ${error.message}`);
  const rows = data ?? [];
  const mine = rows.filter((r) => r.customer_id === customerId);
  if (mine.some((r) => r.status === "booked" || r.status === "in_room")) return "You already have a photobooth session coming up. Have fun!";
  if (mine.length === 0) return null;
  const waiting = rows.some((r) => r.customer_id !== customerId && r.status === "booked");
  return waiting ? "You've had your photobooth session today. You can go again when nobody is waiting, so please check back in a bit." : null;
}

/** Joins the queue: the soonest free time in either room today. */
export async function joinQueue(customerId: string, minutes: number, visitId?: string): Promise<BoothBooking | { error: string }> {
  if (!allowed(minutes)) return { error: "Please choose a session." };
  const blocked = await turnBlocked(customerId);
  if (blocked) return { error: blocked };
  for (let attempt = 0; attempt < 3; attempt++) {
    const slot = await soonest(minutes);
    if (!slot) return { error: "The photobooth is closed or fully booked for today." };
    const b = await insertBooking(customerId, slot.room, slot.startsAt, minutes, true, visitId);
    if (b) return b;
  }
  return { error: "The photobooth is busy right now. Please try again." };
}

/** Books a time chosen from the free slots. */
export async function bookSlot(customerId: string, startsAt: string, minutes: number): Promise<BoothBooking | { error: string }> {
  if (!allowed(minutes)) return { error: "Please choose a session." };
  const blocked = await turnBlocked(customerId);
  if (blocked) return { error: blocked };
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime()) || start.getTime() % QUARTER !== 0) return { error: "Please choose a time from the list." };
  const slots = await freeSlots(klDate(start), minutes);
  const slot = slots.find((s) => s.startsAt === start.toISOString());
  if (!slot) return { error: "That time has just been taken. Please choose another." };
  return (await insertBooking(customerId, slot.room, start, minutes, false)) ?? { error: "That time has just been taken. Please choose another." };
}

/** A customer's photobooth bookings from today on. */
export async function customerBooth(customerId: string): Promise<BoothBooking[]> {
  const from = at(klDate(), "00:00").toISOString();
  const { data, error } = await db().from("booth_bookings").select(BOOTH_COLS).eq("customer_id", customerId).gte("starts_at", from)
    .in("status", ["booked", "in_room", "done"]).order("starts_at").limit(20);
  if (error) throw new Error(`Could not load your photobooth bookings: ${error.message}`);
  return (data ?? []).map((r) => toBooth(r as BoothRow));
}

export async function cancelBooking(id: string, customerId?: string) {
  let q = db().from("booth_bookings").update({ status: "cancelled" }).eq("id", id).eq("status", "booked");
  if (customerId) q = q.eq("customer_id", customerId);
  const { error } = await q;
  if (error) throw new Error(`Could not cancel: ${error.message}`);
}

/** Staff: the customer goes into the room. The time joins their visit (checking them in if they hadn't been). */
export async function startBooking(id: string) {
  const { data, error } = await db().from("booth_bookings").select(BOOTH_COLS).eq("id", id).single();
  if (error) throw new Error(`Could not find the booking: ${error.message}`);
  const b = toBooth(data as BoothRow);
  const visit = (await openVisit(b.customerId)) ?? (await startVisit(b.customerId, "scrapbook"));
  const upd = await db().from("booth_bookings").update({ status: "in_room", started_at: new Date().toISOString(), visit_id: visit.id }).eq("id", id).eq("status", "booked");
  if (upd.error) throw new Error(`Could not start: ${upd.error.message}`);
}

export async function finishBooking(id: string, status: "done" | "no_show") {
  const { error } = await db().from("booth_bookings").update({ status, finished_at: new Date().toISOString() }).eq("id", id).in("status", ["booked", "in_room"]);
  if (error) throw new Error(`Could not update: ${error.message}`);
}

export type BoothBoard = { room: number; now: (BoothBooking & { name: string }) | null; next: (BoothBooking & { name: string })[] }[];
/** Today's rooms for the worker page: who's in, and who's next. */
export async function boothBoard(): Promise<BoothBoard> {
  const live = await dayBookings(klDate());
  const ids = [...new Set(live.map((b) => b.customerId))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await db().from("customers").select("id,name").in("id", ids);
    (data ?? []).forEach((c) => names.set(c.id, c.name));
  }
  return PHOTOBOOTH.rooms.map((room) => {
    const mine = live.filter((b) => b.room === room).map((b) => ({ ...b, name: names.get(b.customerId) ?? "Customer" }));
    return { room, now: mine.find((b) => b.status === "in_room") ?? null, next: mine.filter((b) => b.status === "booked") };
  });
}


