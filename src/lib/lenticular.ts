// Lenticular printing: interlaces 2–4 pictures so that, under a lenticular lens sheet, the picture changes as
// you tilt it. Works like professional lenticular software:
//  • the image is made at a resolution that is an exact multiple of the lens pitch (lenses per inch, LPI) times
//    the number of pictures, so every slice under every lens is a whole number of pixels;
//  • pictures are taken in reverse order under each lens (the lens flips what's beneath it);
//  • a pitch test finds the exact pitch for your printer and lens (printers stretch slightly), and you then use
//    that measured pitch.
// Sizes are in mm. A5 sheet: four 148 × 50 mm strips with 2 mm gaps (4 × 50 + 5 × 2 = 210 mm).

export const SHEET_MM = { w: 148, h: 210 };
export const STRIP_MM = { w: 148, h: 50 };
export const GAP_MM = 2;
export const STRIPS_PER_SHEET = 4;
/** Top edge of strip i (0–3) on the A5 sheet, in mm. */
export const stripTopMm = (i: number) => GAP_MM + i * (STRIP_MM.h + GAP_MM);

/** Horizontal lens lines: tilt top-to-bottom to flip (best for flips: both eyes see the same picture). */
export type LensDirection = "horizontal" | "vertical";
export type LensSettings = { lpi: number; targetDpi: number; direction: LensDirection };
export const DEFAULT_LENS: LensSettings = { lpi: 75, targetDpi: 600, direction: "horizontal" };

/** Resolution to make the image at: LPI × pictures × a whole number, as close as possible to the target DPI. */
export function outputResolution(lpi: number, frames: number, targetDpi: number) {
  const slicePx = Math.max(1, Math.round(targetDpi / (lpi * frames)));
  return { dpi: lpi * frames * slicePx, slicePx };
}

export const mmToPx = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi);

/**
 * Interlaces same-size pictures. Under each lens there are `frames.length` slices of `slicePx` pixels;
 * slice s shows picture (n − 1 − s).
 */
export function interlace(frames: ImageData[], slicePx: number, direction: LensDirection): ImageData {
  const { width, height } = frames[0];
  const out = new ImageData(width, height);
  const n = frames.length;
  const lensPx = slicePx * n;
  const pick = (pos: number) => frames[n - 1 - Math.floor((pos % lensPx) / slicePx)];
  if (direction === "horizontal") {
    // Lens lines run along the strip: whole rows come from one picture.
    for (let y = 0; y < height; y++) {
      const start = y * width * 4;
      out.data.set(pick(y).data.subarray(start, start + width * 4), start);
    }
  } else {
    for (let x = 0; x < width; x++) {
      const src = pick(x).data;
      for (let y = 0; y < height; y++) {
        const i = (y * width + x) * 4;
        out.data[i] = src[i];
        out.data[i + 1] = src[i + 1];
        out.data[i + 2] = src[i + 2];
        out.data[i + 3] = 255;
      }
    }
  }
  return out;
}

/** Pitches printed on the pitch test: the lens's nominal LPI ± 1, in steps of 0.2. */
export const pitchTestValues = (lpi: number) => Array.from({ length: 11 }, (_, i) => Math.round((lpi - 1 + i * 0.2) * 10) / 10);
