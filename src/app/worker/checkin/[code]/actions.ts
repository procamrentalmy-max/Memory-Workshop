"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isStaffAuthorized } from "@/lib/adminAuth";
import type { VisitKind } from "@/lib/data";
import { customerFromCheckinCode, startVisit } from "@/lib/visits";

/** Staff start a customer's visit: the clock starts now. */
export async function checkIn(formData: FormData) {
  if (!isStaffAuthorized((await headers()).get("authorization"))) throw new Error("Not authorised");
  const customerId = customerFromCheckinCode(decodeURIComponent(String(formData.get("code") ?? "")));
  if (!customerId) redirect("/worker?checkin=expired");
  const k = String(formData.get("kind"));
  const kind: VisitKind = k === "scrapbook" || k === "jewellery" ? k : "package";
  await startVisit(customerId, kind);
  redirect("/worker?checkin=done");
}
