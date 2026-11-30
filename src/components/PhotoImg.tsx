import type { PhotoFill } from "@/lib/types";
import { FilteredImg } from "./FilteredImg";

import { photoSrc } from "./photoSource";

export { photoSrc, rememberLocalPhoto } from "./photoSource";

/**
 * Draws a photo inside a frame window. The window must be a size container
 * (style containerType: "size") so cqw/cqh refer to it. Pure CSS, so it works at any size.
 */
export function PhotoImg({ fill }: { fill: PhotoFill }) {
  const r = fill.w / fill.h;
  const W = `(max(100cqw, 100cqh * ${r}) * ${fill.zoom})`;
  const H = `(${W} / ${r})`;
  const className = "pointer-events-none absolute max-w-none select-none";
  const style = {
    width: `calc${W}`,
    height: `calc${H}`,
    left: `calc((100cqw - ${W}) * ${fill.x / 100})`,
    top: `calc((100cqh - ${H}) * ${fill.y / 100})`,
  };
  if (fill.filter) return <FilteredImg file={fill.file} filter={fill.filter} className={className} style={style} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photoSrc(fill.file)} alt="" draggable={false} className={className} style={style} />;
}

export const clampFill = (f: PhotoFill): PhotoFill => ({
  ...f,
  zoom: Math.min(4, Math.max(1, f.zoom)),
  x: Math.min(100, Math.max(0, f.x)),
  y: Math.min(100, Math.max(0, f.y)),
});
