"use client";

import { useEffect, useRef, useState } from "react";
import { FILTER_GROUPS, type FilterId } from "@/lib/filters";
import { originalPhoto } from "./filteredPhotos";
import { filtered } from "./photoFilters";

const T = 64; // thumbnail size, px

/** A row of filter previews made from the customer's own photo; tap one to use it. */
export function FilterPicker({ file, value, onChange }: { file: string; value?: FilterId; onChange: (f: FilterId | undefined) => void }) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let alive = true;
    originalPhoto(file).then((img) => {
      if (!alive) return;
      // A small square from the middle of the photo.
      const c = document.createElement("canvas");
      c.width = c.height = T * 2;
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height);
      setSource(c);
    }, () => {});
    return () => { alive = false; };
  }, [file]);

  return (
    <div className="-mx-1 overflow-x-auto pb-1">
      <div className="flex w-max items-end gap-3 px-1">
        <Thumb label="Original" source={source} on={!value} onClick={() => onChange(undefined)} />
        {FILTER_GROUPS.map((g) => (
          <div key={g.label}>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{g.label}</p>
            <div className="flex gap-1.5">
              {g.filters.map((f) => (
                <Thumb key={f.id} label={f.label} filter={f.id} source={source} on={value === f.id} onClick={() => onChange(f.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Thumb({ label, filter, source, on, onClick }: { label: string; filter?: FilterId; source: HTMLCanvasElement | null; on: boolean; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(filter ? filtered(source, c.width, c.height, filter) : source, 0, 0, c.width, c.height);
  }, [source, filter]);
  return (
    <button type="button" onClick={onClick} aria-pressed={on} title={label} className="w-14 shrink-0 text-center text-[10px] leading-tight">
      <canvas ref={ref} width={T * 2} height={T * 2} className={`block h-14 w-14 rounded-lg bg-paper-2 ${on ? "ring-2 ring-accent ring-offset-1" : "ring-1 ring-black/10"}`} />
      <span className={`mt-1 block truncate ${on ? "font-semibold text-accent" : "text-ink-soft"}`}>{label}</span>
    </button>
  );
}
