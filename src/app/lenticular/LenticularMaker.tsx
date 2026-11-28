"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_LENS, SHEET_MM, STRIPS_PER_SHEET, STRIP_MM, interlace, mmToPx, outputResolution, pitchTestValues, stripTopMm,
  type LensDirection, type LensSettings,
} from "@/lib/lenticular";

const PT = 72 / 25.4; // PDF points per mm
type Strip = { count: number; files: (File | null)[]; urls: (string | null)[] };
const emptyStrip = (): Strip => ({ count: 2, files: [null, null, null, null], urls: [null, null, null, null] });

/** Draws a picture to fill w × h, cropping the overflow equally (like CSS object-fit: cover). */
function drawCover(ctx: CanvasRenderingContext2D, img: ImageBitmap, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Uint8Array>((resolve, reject) =>
    canvas.toBlob(async (b) => (b ? resolve(new Uint8Array(await b.arrayBuffer())) : reject(new Error("Couldn't make the image."))), "image/png"),
  );

/** One interlaced strip (148 × 50 mm) as a PNG, at a resolution matched to the lens pitch. */
async function stripPng(files: File[], lens: LensSettings) {
  const { dpi, slicePx } = outputResolution(lens.lpi, files.length, lens.targetDpi);
  const w = mmToPx(STRIP_MM.w, dpi);
  const h = mmToPx(STRIP_MM.h, dpi);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const frames: ImageData[] = [];
  for (const f of files) {
    const bmp = await createImageBitmap(f);
    drawCover(ctx, bmp, w, h);
    bmp.close();
    frames.push(ctx.getImageData(0, 0, w, h));
  }
  ctx.putImageData(interlace(frames, slicePx, lens.direction), 0, 0);
  return { png: await toPng(canvas), dpi };
}

/** Black-and-white test patch at an exact pitch. */
async function patchPng(lpi: number, lens: LensSettings, wMm: number, hMm: number) {
  const { dpi, slicePx } = outputResolution(lpi, 2, lens.targetDpi);
  const w = mmToPx(wMm, dpi);
  const h = mmToPx(hMm, dpi);
  const solid = (v: number) => {
    const d = new ImageData(w, h);
    for (let i = 0; i < d.data.length; i += 4) d.data.set([v, v, v, 255], i);
    return d;
  };
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.putImageData(interlace([solid(0), solid(255)], slicePx, lens.direction), 0, 0);
  return toPng(canvas);
}

function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function LenticularMaker() {
  const [lens, setLens] = useState<LensSettings>(DEFAULT_LENS);
  const [strips, setStrips] = useState<Strip[]>(() => Array.from({ length: STRIPS_PER_SHEET }, emptyStrip));
  const [tilt, setTilt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const ready = strips.filter((s) => s.files.slice(0, s.count).every(Boolean));
  const setFile = (si: number, fi: number, file: File | null) =>
    setStrips((all) =>
      all.map((s, i) => {
        if (i !== si) return s;
        const files = [...s.files];
        const list = [...s.urls];
        if (list[fi]) URL.revokeObjectURL(list[fi]!);
        files[fi] = file;
        list[fi] = file ? URL.createObjectURL(file) : null;
        if (list[fi]) urls.current.push(list[fi]!);
        return { ...s, files, urls: list };
      }),
    );

  async function makeSheet() {
    setError(null);
    setBusy("Making your print sheet…");
    try {
      const { PDFDocument, rgb } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      pdf.setTitle("Lenticular strips (A5)");
      const page = pdf.addPage([SHEET_MM.w * PT, SHEET_MM.h * PT]);
      for (let i = 0; i < strips.length; i++) {
        const s = strips[i];
        const files = s.files.slice(0, s.count);
        if (!files.every(Boolean)) continue;
        const { png } = await stripPng(files as File[], lens);
        const img = await pdf.embedPng(png);
        const top = stripTopMm(i);
        const y = (SHEET_MM.h - top - STRIP_MM.h) * PT;
        page.drawImage(img, { x: 0, y, width: STRIP_MM.w * PT, height: STRIP_MM.h * PT });
        // Cut guide: a hairline around the strip.
        page.drawRectangle({ x: 0, y, width: STRIP_MM.w * PT, height: STRIP_MM.h * PT, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.2 });
      }
      download(await pdf.save(), "lenticular-strips-A5.pdf");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function makePitchTest() {
    setError(null);
    setBusy("Making the pitch test…");
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      pdf.setTitle(`Lenticular pitch test (${lens.lpi} LPI)`);
      const page = pdf.addPage([SHEET_MM.w * PT, SHEET_MM.h * PT]);
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
      const text = (t: string, xMm: number, yMm: number, size: number, f = font) =>
        page.drawText(t, { x: xMm * PT, y: (SHEET_MM.h - yMm) * PT, size, font: f, color: rgb(0.15, 0.15, 0.15) });
      text(`Pitch test · lens ${lens.lpi} LPI · ${lens.direction === "horizontal" ? "lens lines across" : "lens lines up and down"}`, 8, 10, 9, bold);
      text("Print at actual size (100%). Lay the lens on each patch, lines matching the stripes. Tilt it: the patch", 8, 15, 6.5);
      text("that turns all black, then all white, with no bands, is your pitch. Enter that number on the page.", 8, 18.5, 6.5);
      const values = pitchTestValues(lens.lpi);
      const wMm = 62, hMm = 22;
      for (let i = 0; i < values.length; i++) {
        const col = i % 2, row = Math.floor(i / 2);
        const xMm = 8 + col * (wMm + 8);
        const yMm = 24 + row * (hMm + 8);
        const img = await pdf.embedPng(await patchPng(values[i], lens, wMm, hMm));
        page.drawImage(img, { x: xMm * PT, y: (SHEET_MM.h - yMm - hMm) * PT, width: wMm * PT, height: hMm * PT });
        text(`${values[i].toFixed(1)} LPI`, xMm, yMm + hMm + 4, 8, bold);
      }
      download(await pdf.save(), `lenticular-pitch-test-${lens.lpi}lpi.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-line bg-card px-3 py-2";
  return (
    <div className="mt-8 space-y-8">
      <section className="rounded-2xl bg-paper-2 p-6">
        <h2 className="font-display text-2xl font-semibold">1. Lens settings</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            Lens pitch (LPI)
            <input
              type="number" step="0.1" min="10" max="200" value={lens.lpi}
              onChange={(e) => setLens((l) => ({ ...l, lpi: Math.max(10, Math.min(200, Number(e.target.value) || l.lpi)) }))}
              className={field}
            />
            <span className="mt-1 block text-xs font-normal text-ink-soft">From the lens sheet, then the pitch test result.</span>
          </label>
          <label className="block text-sm font-semibold">
            Printer resolution
            <select value={lens.targetDpi} onChange={(e) => setLens((l) => ({ ...l, targetDpi: Number(e.target.value) }))} className={field}>
              {[600, 720, 1200].map((d) => <option key={d} value={d}>{d} dpi</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-ink-soft">720 for most Epson photo printers, 600 for Canon and HP.</span>
          </label>
          <fieldset className="text-sm font-semibold">
            <legend>Lens lines</legend>
            {(["horizontal", "vertical"] as LensDirection[]).map((d) => (
              <label key={d} className="mt-1 flex items-center gap-2 font-normal">
                <input type="radio" name="dir" checked={lens.direction === d} onChange={() => setLens((l) => ({ ...l, direction: d }))} />
                {d === "horizontal" ? "Across the strip (tilt up and down): best for flips" : "Up and down (tilt left and right)"}
              </label>
            ))}
          </fieldset>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={makePitchTest} disabled={!!busy} className="btn btn-ghost !py-2 text-sm disabled:opacity-50">Download pitch test (A5 PDF)</button>
          <p className="text-xs text-ink-soft">Do this once for each printer and lens sheet: every printer stretches a tiny bit, and the test finds the exact pitch.</p>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">2. Pictures for each strip</h2>
            <p className="text-sm text-ink-soft">Up to {STRIPS_PER_SHEET} strips of 14.8 × 5 cm on one A5 sheet. Pictures are cropped to fit.</p>
          </div>
          <label className="text-sm">
            Preview tilt
            <input type="range" min={0} max={3} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} className="ml-2 align-middle" />
          </label>
        </div>
        <ul className="mt-4 space-y-4">
          {strips.map((s, si) => {
            const shown = s.urls[Math.min(tilt, s.count - 1)];
            return (
              <li key={si} className="rounded-2xl border border-line bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold">Strip {si + 1}</h3>
                  <label className="text-sm">
                    Pictures{" "}
                    <select
                      value={s.count}
                      onChange={(e) => setStrips((all) => all.map((x, i) => (i === si ? { ...x, count: Number(e.target.value) } : x)))}
                      className="rounded border border-line bg-card px-2 py-1"
                    >
                      {[2, 3, 4].map((n) => <option key={n} value={n}>{n}{n === 2 ? " (flip)" : ""}</option>)}
                    </select>
                  </label>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                  <div className="aspect-[148/50] overflow-hidden rounded-lg bg-paper-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local blob: previews */}
                    {shown ? <img src={shown} alt={`Strip ${si + 1} preview`} className="h-full w-full object-cover" /> : (
                      <p className="grid h-full place-items-center text-sm text-ink-soft">Add {s.count} pictures</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:w-64">
                    {Array.from({ length: s.count }, (_, fi) => (
                      <label key={fi} className="flex w-[7.5rem] cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-line p-2 text-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element -- local blob: previews */}
                        {s.urls[fi] ? <img src={s.urls[fi]!} alt="" className="aspect-[148/50] w-full rounded object-cover" /> : <span className="grid aspect-[148/50] w-full place-items-center rounded bg-paper-2">＋</span>}
                        Picture {fi + 1}
                        <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(si, fi, e.target.files?.[0] ?? null)} />
                      </label>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl bg-card p-6 shadow-sm">
        <h2 className="font-display text-2xl font-semibold">3. Print</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li>Print the sheet at <strong>actual size (100%)</strong>, borderless, on photo paper. Don&apos;t use &ldquo;fit to page&rdquo;.</li>
          <li>Cut each strip along the hairline.</li>
          <li>Lay the lens on top, lines matching the stripes, and nudge it until the picture flips cleanly. Then stick it down.</li>
        </ol>
        <button type="button" onClick={makeSheet} disabled={!!busy || ready.length === 0} className="btn btn-primary mt-5 disabled:opacity-50">
          {busy ?? `Download print sheet (${ready.length} strip${ready.length === 1 ? "" : "s"}, A5 PDF)`}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-accent">{error}</p>}
      </section>
    </div>
  );
}
