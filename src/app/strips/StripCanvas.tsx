"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { STRIP_MM, type Strip, type StripSheet } from "@/lib/strips";
import { drawStrip } from "./render";

/** Redraws when fonts finish loading anywhere on the page. */
function useFontTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const bump = () => setTick((t) => t + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);
  return tick;
}

/**
 * One strip drawn on a canvas `px` pixels wide (size it on screen with className/style).
 * Draws again as its photos, stickers and fonts arrive.
 */
export function StripCanvas({ strip, px, placeholders = false, className = "", style }: {
  strip: Strip; px: number; placeholders?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState(0);
  const fonts = useFontTick();
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const k = px / STRIP_MM.w;
    const w = Math.round(STRIP_MM.w * k), h = Math.round(STRIP_MM.h * k);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let alive = true;
    let queued = false;
    ctx.clearRect(0, 0, w, h);
    drawStrip(ctx, strip, k, {
      placeholders,
      onAssetLoad: () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => alive && setAssets((n) => n + 1));
      },
    });
    return () => { alive = false; };
  }, [strip, px, placeholders, assets, fonts]);
  return <canvas ref={ref} className={className} style={{ aspectRatio: `${STRIP_MM.w} / ${STRIP_MM.h}`, ...style }} aria-hidden />;
}

/** Read-only picture of a strips sheet: the four strips side by side, as printed (thumbnails, order lists). */
export function StripSheetView({ sheet, className = "", px = 90 }: { sheet: StripSheet; className?: string; px?: number }) {
  return (
    <div className={`grid grid-cols-4 overflow-hidden rounded-md bg-white shadow-sm ${className}`} aria-hidden>
      {sheet.strips.map((s, i) => (
        <StripCanvas key={i} strip={s} px={px} className={`block h-auto w-full ${i ? "border-l border-dashed border-black/15" : ""}`} />
      ))}
    </div>
  );
}
