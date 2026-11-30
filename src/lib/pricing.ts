import { DRINKS, PRICING, packageById } from "./data";
import { pagePhotos } from "./orderPhotos";
import type { Order, OrderPage } from "./types";

/** Packages in an order, as [package, quantity] pairs (unknown ids ignored). */
export function orderPackages(order: Pick<Order, "packages">) {
  return Object.entries(order.packages ?? {}).flatMap(([id, q]) => {
    const pkg = packageById(id);
    return pkg && q > 0 ? [[pkg, q] as const] : [];
  });
}

/** One package per person (1 or 2 activities). */
export const peopleCount = (order: Pick<Order, "packages">) =>
  orderPackages(order).reduce((n, [p, q]) => n + (p.addOn ? 0 : q), 0);

export const packagesTotal = (order: Pick<Order, "packages">) => orderPackages(order).reduce((sum, [p, q]) => sum + p.price * q, 0);

/** A4 photo sheets included in the packages (none in Option B). */
export const includedSheets = (order: Pick<Order, "packages">) => orderPackages(order).reduce((n, [p, q]) => n + p.sheets * q, 0);

/** Different photos on a photo page (a photo copied onto several strips counts once). */
export const photoCount = (p: OrderPage) => new Set(pagePhotos(p).map((f) => f.file)).size;

/** Photo strips are an A5 photo print; collages and shapes are A4; sticker sheets are A5 or A4 sticker printing. */
export const isStrips = (p: Pick<OrderPage, "kind">) => p.kind === "strips";
export const isA4Photo = (p: Pick<OrderPage, "kind">) => p.kind === "collage" || p.kind === "shapes";

/** What one page costs to print. */
export function pagePrice(p: OrderPage) {
  if (p.kind === "strips") return PRICING.a5Print;
  if (p.kind === "stickers") return p.size === "a4" ? PRICING.stickerA4 : PRICING.stickerA5;
  return PRICING.photoSheet;
}

/** Price of photo pages: A4 photo sheets beyond those included, plus strips and sticker sheets at their print prices. */
export function pagesPrice(pages: OrderPage[], included = 0) {
  const a4 = pages.filter(isA4Photo).length;
  return extraSheetsPrice(a4, included) + pages.filter((p) => !isA4Photo(p)).reduce((n, p) => n + pagePrice(p), 0);
}

/** Photo sheets beyond those in the packages are an A4 photo print each. */
export const extraSheetsPrice = (sheets: number, included: number) => Math.max(0, sheets - included) * PRICING.photoSheet;

/** Drinks pre-ordered with a booking are at the price with a visit. */
export const drinkPrice = (name: string) => DRINKS.find((d) => d.name === name)?.sessionPrice ?? 0;

export function orderTotals(order: Order) {
  const session = packagesTotal(order);
  const pages = pagesPrice(order.pages, includedSheets(order));
  const drinks = Object.entries(order.drinks).reduce((sum, [name, qty]) => sum + drinkPrice(name) * qty, 0);
  return { session, pages, drinks, total: session + pages + drinks };
}
