"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/accounts";
import { bookSlot, cancelBooking, joinQueue, openVisit } from "@/lib/visits";

async function customer() {
  const session = await getSession();
  if (!session) redirect("/login?next=/photobooth");
  return session.customer;
}
const back = (msg: string) => redirect(`/photobooth?msg=${encodeURIComponent(msg)}#mine`);

/** Joins the queue for the next free room today. */
export async function queueUp(formData: FormData) {
  const c = await customer();
  const minutes = Number(formData.get("minutes"));
  const visit = await openVisit(c.id).catch(() => null);
  const r = await joinQueue(c.id, minutes, visit?.id);
  back("error" in r ? r.error : "queued");
}

/** Books a chosen time. */
export async function bookTime(formData: FormData) {
  const c = await customer();
  const r = await bookSlot(c.id, String(formData.get("startsAt") ?? ""), Number(formData.get("minutes")));
  back("error" in r ? r.error : "booked");
}

export async function cancelMine(formData: FormData) {
  const c = await customer();
  await cancelBooking(String(formData.get("id") ?? ""), c.id);
  back("cancelled");
}
