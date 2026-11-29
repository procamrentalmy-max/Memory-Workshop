import type { OrderPage } from "@/lib/types";
import { StripSheetView } from "@/app/strips/StripCanvas";
import { CollageView } from "./CollageView";
import { ShapesView } from "./ShapesView";

/** Read-only picture of any photo page (order lists and thumbnails). */
export function PageView({ page: p }: { page: OrderPage }) {
  if (p.kind === "collage") return <CollageView collage={p.collage} />;
  if (p.kind === "shapes") return <ShapesView sheet={p.sheet} />;
  return <StripSheetView sheet={p.sheet} />;
}

export const pageLabel = (p: Pick<OrderPage, "kind">) => (p.kind === "collage" ? "Photo collage" : p.kind === "shapes" ? "Photo shapes" : "Photo strips");

export const pageEditHref = (p: Pick<OrderPage, "kind" | "id">) =>
  p.kind === "collage" ? `/collage?edit=${p.id}` : p.kind === "shapes" ? `/collage?mode=shapes&edit=${p.id}` : `/strips?edit=${p.id}`;
