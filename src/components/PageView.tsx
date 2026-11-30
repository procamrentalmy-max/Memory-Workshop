import type { OrderPage } from "@/lib/types";
import { StripSheetView } from "@/app/strips/StripCanvas";
import { CollageView } from "./CollageView";
import { PhotoImg } from "./PhotoImg";
import { ShapesView } from "./ShapesView";

/** Read-only picture of any photo page (order lists and thumbnails). */
export function PageView({ page: p }: { page: OrderPage }) {
  if (p.kind === "collage") return <CollageView collage={p.collage} />;
  if (p.kind === "shapes") return <ShapesView sheet={p.sheet} />;
  if (p.kind === "stickers") {
    return (
      <div className={`relative overflow-hidden rounded-md bg-white shadow-sm ${p.size === "a4" ? "aspect-[210/297]" : "aspect-[148/210]"}`} style={{ containerType: "size" }} aria-hidden>
        <PhotoImg fill={p.photo} />
      </div>
    );
  }
  return <StripSheetView sheet={p.sheet} />;
}

export const pageLabel = (p: Pick<OrderPage, "kind">) =>
  p.kind === "collage" ? "Photo collage" : p.kind === "shapes" ? "Photo shapes" : p.kind === "stickers" ? "Sticker sheet" : "Photo strips";

export const pageEditHref = (p: Pick<OrderPage, "kind" | "id">) =>
  p.kind === "collage" ? `/collage?edit=${p.id}` : p.kind === "shapes" ? `/collage?mode=shapes&edit=${p.id}` : p.kind === "stickers" ? "/stickers" : `/strips?edit=${p.id}`;
