"use client";

import { useEffect, useState } from "react";
import type { FilterId } from "@/lib/filters";
import { photoSrc } from "./photoSource";
import { filteredPhotoUrl } from "./filteredPhotos";

/** A photo with a filter on: shows the plain photo until the filtered copy is ready. */
export function FilteredImg({ file, filter, className, style }: { file: string; filter: FilterId; className?: string; style?: React.CSSProperties }) {
  const [src, setSrc] = useState<{ key: string; url: string } | null>(null);
  const key = `${file}|${filter}`;
  useEffect(() => {
    let alive = true;
    filteredPhotoUrl(file, filter).then((url) => alive && setSrc({ key, url }), () => {});
    return () => { alive = false; };
  }, [file, filter, key]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src?.key === key ? src.url : photoSrc(file)} alt="" draggable={false} className={className} style={style} />;
}
