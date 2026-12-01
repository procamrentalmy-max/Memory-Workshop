// Background removal for the sticker maker, on the customer's device (photos never leave it for this).
// MediaPipe (Apache 2.0), served from this site: people are found automatically, and anything else is cut out
// by tapping on it. Masks come back as 0–1 values, one per pixel of the picture.
import type { ImageSegmenter, InteractiveSegmenterLegacy } from "@mediapipe/tasks-vision";

export type Mask = { w: number; h: number; data: Float32Array };

let vision: Promise<{ people: ImageSegmenter; tap: InteractiveSegmenterLegacy }> | null = null;

function load() {
  vision ??= (async () => {
    const mp = await import("@mediapipe/tasks-vision");
    const files = await mp.FilesetResolver.forVisionTasks("/mediapipe");
    const [people, tap] = await Promise.all([
      mp.ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/selfie_segmenter.tflite", delegate: "CPU" },
        runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
      }),
      mp.InteractiveSegmenterLegacy.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/magic_touch.tflite", delegate: "CPU" },
        outputConfidenceMasks: true, outputCategoryMask: false,
      }),
    ]);
    return { people, tap };
  })();
  vision.catch(() => { vision = null; });
  return vision;
}

/** Starts downloading the models early (they're about 7 MB, kept by the browser afterwards). */
export const preloadSegmenters = () => { load().catch(() => {}); };

type MaskLike = { width: number; height: number; getAsFloat32Array(): Float32Array; close(): void };
function take(masks: MaskLike[] | undefined): Mask | null {
  const m = masks?.[0];
  if (!m) return null;
  const out = { w: m.width, h: m.height, data: new Float32Array(m.getAsFloat32Array()) };
  masks!.forEach((x) => x.close());
  return out;
}

/** Fraction of the mask that's "kept" (above one half). */
const coverage = (m: Mask) => { let n = 0; for (const v of m.data) if (v > 0.5) n++; return n / m.data.length; };

/** People in the picture, or null if there aren't any. */
export async function findPeople(img: HTMLCanvasElement): Promise<Mask | null> {
  const { people } = await load();
  const r = people.segment(img) as unknown as { confidenceMasks?: MaskLike[]; close?: () => void };
  let m = take(r.confidenceMasks);
  r.close?.();
  if (!m) return null;
  // Some versions of the model give the background instead: the edges of a photo are mostly background.
  let edge = 0, n = 0;
  for (let x = 0; x < m.w; x++) { edge += m.data[x] + m.data[(m.h - 1) * m.w + x]; n += 2; }
  if (edge / n > 0.5) m = { ...m, data: m.data.map((v) => 1 - v) };
  const c = coverage(m);
  return c > 0.02 && c < 0.97 ? m : null;
}

/** Whatever is under the point the customer tapped (x, y from 0 to 1). */
export async function cutAtPoint(img: HTMLCanvasElement, x: number, y: number): Promise<Mask | null> {
  const { tap } = await load();
  const r = tap.segment(img, { keypoint: { x, y } }) as unknown as { confidenceMasks?: MaskLike[]; close?: () => void };
  const m = take(r.confidenceMasks);
  r.close?.();
  return m && coverage(m) > 0.003 ? m : null;
}
