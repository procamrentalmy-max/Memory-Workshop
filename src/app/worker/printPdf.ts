"use client";

import { photoPlacement, printSheet } from "@/lib/printing";
import type { Pt } from "@/lib/shapes";
import { STRIP_MM, STRIP_SHEET_MM } from "@/lib/strips";
import type { FilterId } from "@/lib/filters";
import type { OrderPage } from "@/lib/types";

const PT_PER_MM = 72 / 25.4;
const FULL: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];

const STRIP_DPI = 400;

/**
 * Builds a print-ready PDF: one exact-size page per photo page. Collages and shapes are A4, and each photo is
 * the customer's original JPEG, embedded as it is (never resized or recompressed), cut to its section or shape;
 * a photo with a filter is drawn at full size with the filter on and saved as a high-quality JPEG.
 * Photo strips are an A5 (landscape) with the four strips side by side, each drawn at 400 dpi with its
 * stickers and text, plus small cut marks between the strips at the top and bottom edges.
 */
export async function buildPrintPdf(pages: OrderPage[], title: string): Promise<Uint8Array> {
  const { PDFDocument, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Memory studio worker page");

  type Embedded = Awaited<ReturnType<typeof pdf.embedJpg>>;
  const images = new Map<string, Promise<Embedded>>();
  /** The customer's original JPEG, or (with a filter) the full-size photo with the filter on, as a high-quality JPEG. */
  const image = (file: string, filter?: FilterId) => {
    const key = `${file}|${filter ?? ""}`;
    if (!images.has(key)) {
      images.set(key, (async () => {
        if (filter) {
          const { printPhoto } = await import("@/components/filteredPhotos");
          const canvas = await printPhoto(file, filter);
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.95));
          if (!blob) throw new Error("A filtered photo couldn't be made. Please try again.");
          return pdf.embedJpg(await blob.arrayBuffer());
        }
        const res = await fetch(`/api/photos/${file}`);
        if (!res.ok) throw new Error("A photo couldn't be loaded. It may already have been deleted.");
        return pdf.embedJpg(await res.arrayBuffer());
      })());
    }
    return images.get(key)!;
  };

  for (const p of pages) {
    if (p.kind === "stickers") {
      // The sticker maker already drew the whole sheet as one picture: place it edge to edge.
      const size = p.size === "a4" ? { w: 210, h: 297 } : { w: 148, h: 210 };
      const page = pdf.addPage([size.w * PT_PER_MM, size.h * PT_PER_MM]);
      const img = await image(p.photo.file);
      page.drawImage(img, { x: 0, y: 0, width: size.w * PT_PER_MM, height: size.h * PT_PER_MM });
      continue;
    }
    if (p.kind === "strips") {
      const { renderStrip } = await import("../strips/render");
      const page = pdf.addPage([STRIP_SHEET_MM.w * PT_PER_MM, STRIP_SHEET_MM.h * PT_PER_MM]);
      for (const [i, strip] of p.sheet.strips.entries()) {
        const canvas = await renderStrip(strip, STRIP_DPI / 25.4);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.95));
        if (!blob) throw new Error("A strip couldn't be drawn. Please try again.");
        const img = await pdf.embedJpg(await blob.arrayBuffer());
        page.drawImage(img, { x: i * STRIP_MM.w * PT_PER_MM, y: 0, width: STRIP_MM.w * PT_PER_MM, height: STRIP_MM.h * PT_PER_MM });
      }
      const { rgb } = await import("pdf-lib");
      for (let i = 1; i < p.sheet.strips.length; i++) {
        const x = i * STRIP_MM.w * PT_PER_MM;
        for (const [y0, y1] of [[0, 2.5], [STRIP_MM.h - 2.5, STRIP_MM.h]]) {
          page.drawLine({ start: { x, y: y0 * PT_PER_MM }, end: { x, y: y1 * PT_PER_MM }, thickness: 0.4, color: rgb(0.55, 0.55, 0.55) });
        }
      }
      continue;
    }
    const sheet = printSheet(p);
    if (!sheet) continue;
    const page = pdf.addPage([sheet.wMm * PT_PER_MM, sheet.hMm * PT_PER_MM]);
    // PDF measures from the bottom-left corner, in points.
    const at = (xMm: number, yMm: number): [number, number] => [xMm * PT_PER_MM, (sheet.hMm - yMm) * PT_PER_MM];
    for (const r of sheet.regions) {
      if (!r.photo) continue;
      const img = await image(r.photo.file, r.photo.filter);
      const outline = r.outline ?? FULL;
      const point = ([x, y]: Pt) => at(r.x + (x / 100) * r.w, r.y + (y / 100) * r.h);
      page.pushOperators(
        pushGraphicsState(),
        moveTo(...point(outline[0])),
        ...outline.slice(1).map((q) => lineTo(...point(q))),
        closePath(),
        clip(),
        endPath(),
      );
      const pl = photoPlacement(r.photo, r.w, r.h);
      const [x, y] = at(r.x + pl.left, r.y + pl.top + pl.height);
      page.drawImage(img, { x, y, width: pl.width * PT_PER_MM, height: pl.height * PT_PER_MM });
      page.pushOperators(popGraphicsState());
    }
  }
  return pdf.save();
}

export function downloadFile(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
