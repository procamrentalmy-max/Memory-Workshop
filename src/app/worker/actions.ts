"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createLoginLink, findCustomers, formatPhone, getCustomer } from "@/lib/accounts";
import { isStaffAuthorized } from "@/lib/adminAuth";
import { qrSvg, siteBase } from "@/lib/siteUrl";
import { setPrinted, settleBooking } from "@/lib/store";

async function requireStaff(reference: string) {
  if (!isStaffAuthorized((await headers()).get("authorization"))) throw new Error("Not authorised");
  if (!/^PM-[0-9A-F]{6}$/.test(reference)) throw new Error("Unknown order");
}

export async function markPrinted(reference: string, printed: boolean) {
  await requireStaff(reference);
  await setPrinted(reference, printed);
  revalidatePath("/worker");
  revalidatePath("/admin");
}

/** The customer has paid and is leaving: close the order and delete their photos. */
export async function settleBill(reference: string) {
  await requireStaff(reference);
  const result = await settleBooking(reference);
  revalidatePath("/worker");
  revalidatePath("/admin");
  return result;
}

/* ───────── Customer accounts ───────── */

async function requireStaffOnly() {
  if (!isStaffAuthorized((await headers()).get("authorization"))) throw new Error("Not authorised");
}

export type FoundCustomer = { id: string; name: string; phone: string };

/** Find a customer by mobile number (any part of it) or name. */
export async function searchCustomers(query: string): Promise<FoundCustomer[]> {
  await requireStaffOnly();
  const list = await findCustomers(String(query).slice(0, 40));
  return list.map((c) => ({ id: c.id, name: c.name, phone: formatPhone(c.phone) }));
}

/** A one-time sign-in QR code for a customer who forgot their password (valid 15 minutes). */
export async function makeSignInQr(customerId: string): Promise<{ name: string; svg: string; expiresAt: string }> {
  await requireStaffOnly();
  if (!/^[0-9a-f-]{36}$/.test(customerId)) throw new Error("Unknown customer");
  const customer = await getCustomer(customerId);
  if (!customer) throw new Error("Unknown customer");
  const { token, expiresAt } = await createLoginLink(customer.id);
  return { name: customer.name, svg: await qrSvg(`${await siteBase()}/me/signin/${token}`), expiresAt };
}

/* ───────── Option C: visits and photobooth rooms ───────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
async function staffId(id: string) {
  await requireStaffOnly();
  if (!UUID.test(id)) throw new Error("Unknown");
}
const done = () => { revalidatePath("/worker"); };

export async function changeVisitKind(visitId: string, kind: "package" | "scrapbook" | "jewellery") {
  await staffId(visitId);
  const { setVisitKind } = await import("@/lib/visits");
  await setVisitKind(visitId, kind);
  done();
}

/** Staff end a visit (the customer forgot to tap "I'm leaving"). */
export async function finishVisit(visitId: string) {
  await staffId(visitId);
  const { endVisit } = await import("@/lib/visits");
  await endVisit(visitId);
  done();
}

export async function markVisitPaid(visitId: string, paid: boolean) {
  await staffId(visitId);
  const { setVisitPaid } = await import("@/lib/visits");
  await setVisitPaid(visitId, paid);
  done();
}

/** Photobooth time bought at the desk: the customer goes into the queue for the next free room. */
export async function addBoothTime(customerId: string, visitId: string, minutes: number): Promise<{ error?: string; room?: number; at?: string }> {
  await staffId(customerId);
  const { joinQueue } = await import("@/lib/visits");
  const r = await joinQueue(customerId, minutes, visitId);
  done();
  return "error" in r ? { error: r.error } : { room: r.room, at: r.startsAt };
}

export async function boothAction(bookingId: string, action: "start" | "done" | "no_show" | "cancel") {
  await staffId(bookingId);
  const v = await import("@/lib/visits");
  if (action === "start") await v.startBooking(bookingId);
  else if (action === "cancel") await v.cancelBooking(bookingId);
  else await v.finishBooking(bookingId, action);
  done();
}
