"use server";

import { formatPhone, getSession } from "@/lib/accounts";
import { DESIGN_TOOLS_OPEN_TO_ALL } from "@/lib/data";
import { openVisit } from "@/lib/visits";
import { pagesPrice, photoCount } from "@/lib/pricing";
import { cleanPhotoPage } from "@/lib/sanitise";
import { orderPhotoFiles } from "@/lib/orderPhotos";
import { addWalkIn, missingPhotos } from "@/lib/store";
import type { Order, OrderPage } from "@/lib/types";

export type PrintState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: "name" }
  | { status: "success"; reference: string; name: string; total: number; photos: number; sentIds: string[] };

/** A customer in the studio sends their photo pages to the worker page; they go on the visit bill. */
export async function sendToPrint(_prev: PrintState, formData: FormData): Promise<PrintState> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const table = String(formData.get("table") ?? "").trim().slice(0, 20);
  if (name.length < 1) return { status: "error", message: "Please enter your name so we know whose prints these are.", field: "name" };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("pages") ?? "[]"));
  } catch {
    return { status: "error", message: "Something went wrong. Please try again." };
  }
  const pages: OrderPage[] = [];
  for (const p of Array.isArray(raw) ? raw.slice(0, 20) : []) {
    const page = cleanPhotoPage(p, String((p as { id?: unknown })?.id ?? "").slice(0, 20));
    if (page && photoCount(page) > 0) pages.push(page);
  }
  if (pages.length === 0) return { status: "error", message: "Add a photo page with at least one photo first." };

  try {
    const session = await getSession().catch(() => null);
    const visit = session ? await openVisit(session.customer.id) : null;
    if (!DESIGN_TOOLS_OPEN_TO_ALL && (!session || !visit)) {
      return { status: "error", message: "Printing opens during your visit. Please check in at the front desk first (show the QR on your page)." };
    }
    const order: Order = { visit: null, pages, drinks: {} };
    if ((await missingPhotos(orderPhotoFiles(order))).length) {
      return { status: "error", message: "One of your photos couldn't be found. Please add it again, then send to print." };
    }
    // Every sheet at its print price; staff take off what's included in their activities at the counter.
    const prints = pagesPrice(pages);
    const reference = await addWalkIn({
      name, tableLabel: table, order, totals: { session: 0, pages: prints, drinks: 0, total: prints },
      ...(session ? { customerId: session.customer.id, phone: formatPhone(session.customer.phone) } : {}),
      ...(visit ? { visitId: visit.id } : {}),
    });
    return { status: "success", reference, name, total: prints, photos: new Set(orderPhotoFiles(order)).size, sentIds: pages.map((p) => p.id) };
  } catch (e) {
    console.error(e);
    return { status: "error", message: "We couldn't send your pages. Please try again, or ask our staff." };
  }
}
