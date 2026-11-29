import { collagePhotos } from "./collage";
import { sheetPhotos } from "./shapes";
import { stripPhotos } from "./strips";
import type { Order, OrderPage, PhotoFill } from "./types";

/** Photos on one photo page. */
export function pagePhotos(p: OrderPage): PhotoFill[] {
  return p.kind === "collage" ? collagePhotos(p.collage.root) : p.kind === "shapes" ? sheetPhotos(p.sheet) : stripPhotos(p.sheet);
}

/** Every customer photo file used in an order, in page order. */
export function orderPhotoFiles(order: Order): string[] {
  return order.pages.flatMap((p) => pagePhotos(p).map((f) => f.file));
}
