import { collagePhotos } from "./collage";
import { sheetPhotos } from "./shapes";
import { stripPhotos } from "./strips";
import type { Order, OrderPage, PhotoFill } from "./types";

/** Photos on one photo page. */
export function pagePhotos(p: OrderPage): PhotoFill[] {
  if (p.kind === "collage") return collagePhotos(p.collage.root);
  if (p.kind === "shapes") return sheetPhotos(p.sheet);
  if (p.kind === "stickers") return [p.photo];
  return stripPhotos(p.sheet);
}

/** Every customer photo file used in an order, in page order. */
export function orderPhotoFiles(order: Order): string[] {
  return order.pages.flatMap((p) => pagePhotos(p).map((f) => f.file));
}
