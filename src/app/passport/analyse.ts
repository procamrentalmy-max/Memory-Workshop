// Passport photos (Malaysia, MyIMMs rules): 35 × 50 mm, white background without shadows, face (chin to crown)
// 25–30 mm. Runs on the device with MediaPipe (Apache 2.0): face landmarks for the eyes, chin and pose, and the
// person cut-out for the top of the head and to tell which part is background (to check it's white).
import type { FaceLandmarker, FaceLandmarkerResult, ImageSegmenter } from "@mediapipe/tasks-vision";

export const PHOTO_MM = { w: 35, h: 50 };
export const FACE_MM = { min: 25, max: 30, target: 27.5 }; // chin to crown
export const CROWN_MM = 4.5; // space above the head
export const OUT_PX = { w: 827, h: 1181 }; // 600 dpi
const MIN_FACE_PX = Math.round((FACE_MM.target / 25.4) * 300); // at least 300 dpi from the camera

type Point = { x: number; y: number };
type Tools = { image: FaceLandmarker; video: FaceLandmarker; people: ImageSegmenter };
let tools: Promise<Tools> | null = null;

function load() {
  tools ??= (async () => {
    const mp = await import("@mediapipe/tasks-vision");
    const files = await mp.FilesetResolver.forVisionTasks("/mediapipe");
    const face = (runningMode: "IMAGE" | "VIDEO") => mp.FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate: "CPU" },
      runningMode, numFaces: 2, outputFaceBlendshapes: true,
    });
    const [image, video, people] = await Promise.all([
      face("IMAGE"), face("VIDEO"),
      mp.ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/selfie_segmenter.tflite", delegate: "CPU" },
        runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
      }),
    ]);
    return { image, video, people };
  })();
  tools.catch(() => { tools = null; });
  return tools;
}
export const preloadPassport = () => load().then(() => true);

/* ── landmarks (MediaPipe face mesh numbers) ── */
const L = { forehead: 10, chin: 152, nose: 1, eyeR: 33, eyeL: 263, cheekEdgeR: 234, cheekEdgeL: 454, cheekR: 50, cheekL: 280, irisR: 468, irisL: 473 };

function px(r: FaceLandmarkerResult, i: number, w: number, h: number, face = 0): Point {
  const p = r.faceLandmarks[face][i];
  return { x: p.x * w, y: p.y * h };
}
const score = (r: FaceLandmarkerResult, name: string) =>
  r.faceBlendshapes?.[0]?.categories.find((c) => c.categoryName === name)?.score ?? 0;

/* ── live hints while framing ── */

/** The head guide on the preview, as fractions of it: top of the head and chin lines, from the photo's own measurements. */
export const GUIDE = { cx: 0.5, top: CROWN_MM / PHOTO_MM.h, bottom: (CROWN_MM + FACE_MM.target) / PHOTO_MM.h };
/**
 * One short hint, or null when it looks good. The preview shows the middle of the camera picture at 35:50.
 * Front camera: mirrored, and the hints talk to the person in the photo. Back camera: not mirrored, and the hints
 * talk to whoever holds the camera.
 */
export async function liveHint(video: HTMLVideoElement, t: number, back = false): Promise<string | null> {
  const guide = GUIDE;
  const { video: face } = await load();
  if (!video.videoWidth) return null;
  const r = face.detectForVideo(video, t);
  if (!r.faceLandmarks.length) return back ? "Point the camera at their face" : "Look at the camera";
  if (r.faceLandmarks.length > 1) return "Only one person, please";
  const w = video.videoWidth, h = video.videoHeight;
  const fh = px(r, L.forehead, w, h), chin = px(r, L.chin, w, h);
  const crown = fh.y - 0.45 * (chin.y - fh.y); // a rough guess at the top of the head
  const faceFrac = (chin.y - crown) / h;
  const want = guide.bottom - guide.top;
  if (faceFrac < want * 0.85) return back ? "Move the camera closer" : "Come a little closer";
  if (faceFrac > want * 1.15) return back ? "Move the camera back a little" : "Move back a little";
  const vw = Math.min(w, (h * PHOTO_MM.w) / PHOTO_MM.h), x0 = (w - vw) / 2; // the part of the picture on screen
  const raw = (((fh.x + chin.x) / 2) - x0) / vw;
  const cx = back ? raw : 1 - raw; // where the face is on screen (the front camera's preview is mirrored)
  if (back) {
    if (cx < guide.cx - 0.06) return "← Turn the camera a little left";
    if (cx > guide.cx + 0.06) return "Turn the camera a little right →";
  } else {
    if (cx < guide.cx - 0.06) return "Move a little →";
    if (cx > guide.cx + 0.06) return "← Move a little";
  }
  const top = crown / h;
  if (top < guide.top - 0.06) return back ? "Tilt the camera up a little" : "Lower your head a little (or raise the camera)";
  if (top > guide.top + 0.06) return back ? "Tilt the camera down a little" : "Raise your head a little (or lower the camera)";
  const er = px(r, L.eyeR, w, h), el = px(r, L.eyeL, w, h);
  if (Math.abs(Math.atan2(el.y - er.y, el.x - er.x) * 180 / Math.PI) > 4) return "Keep your head straight";
  return null;
}

/* ── the photo ── */

export type Check = { ok: boolean; label: string; fix?: string };
export type PassportResult = { photo: HTMLCanvasElement | null; checks: Check[]; ok: boolean; faceMm?: number };

function personMask(people: ImageSegmenter, img: HTMLCanvasElement) {
  type MaskLike = { width: number; height: number; getAsFloat32Array(): Float32Array; close(): void };
  const r = people.segment(img) as unknown as { confidenceMasks?: MaskLike[]; close?: () => void };
  const m = r.confidenceMasks?.[0];
  if (!m) return null;
  let data = new Float32Array(m.getAsFloat32Array());
  const mw = m.width, mh = m.height;
  r.confidenceMasks!.forEach((x) => x.close());
  r.close?.();
  // Some versions give the background instead: a photo's top corners are background.
  if ((data[0] + data[mw - 1]) / 2 > 0.5) data = data.map((v) => 1 - v);
  return { w: mw, h: mh, data };
}

const luma = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/** Average brightness of a small square around a point. */
function patch(ctx: CanvasRenderingContext2D, p: Point, r: number) {
  const s = Math.max(2, Math.round(r));
  const d = ctx.getImageData(Math.round(p.x - s), Math.round(p.y - s), s * 2, s * 2).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += luma(d, i);
  return sum / (d.length / 4);
}

/** Sharpness: how much the brightness changes from pixel to pixel (Laplacian variance) on the face, at a fixed size. */
function sharpness(src: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }) {
  const W = 220, H = Math.round((W * box.h) / box.w);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = luma(d, i * 4);
  let n = 0, sum = 0, sq = 0;
  for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
    const i = yy * W + xx;
    const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W];
    sum += v; sq += v * v; n++;
  }
  return sq / n - (sum / n) ** 2;
}

/** Bright white spots in the eyes (glare on glasses), as a share of the eye area. */
function glare(ctx: CanvasRenderingContext2D, eye: Point, r: number) {
  const s = Math.max(3, Math.round(r));
  const d = ctx.getImageData(Math.round(eye.x - s), Math.round(eye.y - s * 0.7), s * 2, Math.round(s * 1.4)).data;
  let hot = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 248 && d[i + 1] > 248 && d[i + 2] > 248) hot++;
  return hot / (d.length / 4);
}

/** Takes a still from the camera (not mirrored: passport photos show you as others see you), checks it and makes the photo. */
export async function makePassportPhoto(src: HTMLCanvasElement): Promise<PassportResult> {
  const { image, people } = await load();
  const W = src.width, H = src.height;
  const r = image.detect(src);
  const checks: Check[] = [];
  const fail = (label: string, fix: string) => { checks.push({ ok: false, label, fix }); };
  const pass = (label: string) => { checks.push({ ok: true, label }); };

  if (!r.faceLandmarks.length) {
    fail("Face", "We couldn't find a face. Look straight at the camera with your whole face in the guide.");
    return { photo: null, checks, ok: false };
  }
  if (r.faceLandmarks.length > 1) {
    fail("One person", "Only one person can be in a passport photo. Please ask others to step out of the picture.");
    return { photo: null, checks, ok: false };
  }
  pass("One person");

  const fh = px(r, L.forehead, W, H), chin = px(r, L.chin, W, H), nose = px(r, L.nose, W, H);
  const er = px(r, L.eyeR, W, H), el = px(r, L.eyeL, W, H);
  const edgeR = px(r, L.cheekEdgeR, W, H), edgeL = px(r, L.cheekEdgeL, W, H);
  const eyeMid = { x: (er.x + el.x) / 2, y: (er.y + el.y) / 2 };
  const faceW = Math.hypot(edgeL.x - edgeR.x, edgeL.y - edgeR.y);

  // Top of the head (including hair or a headscarf), from the person cut-out over the face's width.
  const mask = personMask(people, src);
  let crown = fh.y - 0.45 * (chin.y - fh.y);
  if (mask) {
    const x0 = Math.max(0, Math.floor((Math.min(edgeR.x, edgeL.x) / W) * mask.w)), x1 = Math.min(mask.w - 1, Math.ceil((Math.max(edgeR.x, edgeL.x) / W) * mask.w));
    let top = mask.h;
    for (let x = x0; x <= x1; x++) for (let y = 0; y < mask.h; y++) if (mask.data[y * mask.w + x] > 0.5) { if (y < top) top = y; break; }
    if (top < mask.h) crown = Math.min(crown, (top / mask.h) * H);
  }
  const faceH = chin.y - crown;

  // Pose and expression.
  const roll = (Math.atan2(el.y - er.y, el.x - er.x) * 180) / Math.PI;
  const yaw = (nose.x - (edgeR.x + edgeL.x) / 2) / faceW;
  const pitch = (nose.y - eyeMid.y) / (chin.y - eyeMid.y);
  if (Math.abs(roll) > 4) fail("Head straight", "Your head is tilted to one side. Keep it level.");
  else pass("Head straight");
  if (Math.abs(yaw) > 0.09) fail("Facing the camera", "Your face is turned. Face the camera straight on.");
  else if (pitch < 0.25 || pitch > 0.62) fail("Facing the camera", pitch < 0.25 ? "Your chin is up. Lower it a little." : "Your chin is down. Raise it a little.");
  else pass("Facing the camera");
  const look = Math.max(...["eyeLookOutLeft", "eyeLookOutRight", "eyeLookInLeft", "eyeLookInRight", "eyeLookUpLeft", "eyeLookUpRight", "eyeLookDownLeft", "eyeLookDownRight"].map((n) => score(r, n)));
  if (score(r, "eyeBlinkLeft") > 0.5 || score(r, "eyeBlinkRight") > 0.5) fail("Eyes open", "Your eyes look closed. Keep them open.");
  else if (look > 0.65) fail("Eyes open", "Look straight into the camera lens.");
  else pass("Eyes open, looking at the camera");
  if (score(r, "jawOpen") > 0.22) fail("Neutral expression", "Close your mouth.");
  else if ((score(r, "mouthSmileLeft") + score(r, "mouthSmileRight")) / 2 > 0.45) fail("Neutral expression", "Please don't smile with teeth: keep a neutral face, mouth closed.");
  else pass("Neutral expression");

  // Light and focus, on the face.
  const ctx = src.getContext("2d", { willReadFrequently: true })!;
  const cheekR = patch(ctx, px(r, L.cheekR, W, H), faceW * 0.06), cheekL = patch(ctx, px(r, L.cheekL, W, H), faceW * 0.06);
  const faceLight = (cheekR + cheekL) / 2;
  if (faceLight < 75) fail("Lighting", "Your face is too dark. Face the light, or add more light.");
  else if (faceLight > 225) fail("Lighting", "Your face is too bright (washed out). Move away from the light a little.");
  else if (Math.max(cheekR, cheekL) / Math.max(1, Math.min(cheekR, cheekL)) > 1.4) fail("Lighting", "There's a shadow on one side of your face. Face the light evenly.");
  else pass("Even lighting, no shadows");
  const eyeR = px(r, L.irisR, W, H), eyeL = px(r, L.irisL, W, H);
  const eyeSize = Math.hypot(el.x - er.x, el.y - er.y) * 0.22;
  if (Math.max(glare(ctx, eyeR, eyeSize), glare(ctx, eyeL, eyeSize)) > 0.06) fail("No glare", "There's glare on your eyes or glasses. Tilt your glasses down slightly, or take them off.");
  else pass("No glare on the eyes");
  const box = { x: Math.max(0, Math.min(edgeR.x, edgeL.x)), y: Math.max(0, crown), w: Math.min(W, faceW), h: Math.min(H - Math.max(0, crown), faceH) };
  if (box.w > 20 && box.h > 20 && sharpness(src, box) < 18) fail("Sharp", "The photo is blurry. Keep still and try again.");
  else pass("Sharp");

  // Size and position: the face 27.5 mm high, the top of the head 4.5 mm from the top, centred.
  if (faceH < MIN_FACE_PX) fail("Close enough", "You're too far from the camera for a sharp print. Come closer.");
  const s = faceH / FACE_MM.target; // camera pixels per mm
  const crop = { x: eyeMid.x - (PHOTO_MM.w / 2) * s, y: crown - CROWN_MM * s, w: PHOTO_MM.w * s, h: PHOTO_MM.h * s };
  if (crop.y < 0) fail("Head in the frame", "The top of your head is cut off. Lower your head or raise the camera a little.");
  else if (crop.y + crop.h > H) fail("Shoulders in the frame", "We need your neck and shoulders too. Step back a little, or lower your head in the guide.");
  else if (crop.x < 0 || crop.x + crop.w > W) fail("Centred", "Move to the middle of the guide.");
  else pass("Head and shoulders in the frame");
  const faceMm = Math.round(FACE_MM.target * 10) / 10;

  // The finished photo: the crop as it was taken (the background isn't changed), at 600 dpi.
  const out = document.createElement("canvas");
  out.width = OUT_PX.w; out.height = OUT_PX.h;
  const o = out.getContext("2d", { willReadFrequently: true })!;
  o.fillStyle = "#ffffff";
  o.fillRect(0, 0, out.width, out.height);
  o.imageSmoothingQuality = "high";
  o.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height);

  // The background must be white with no shadow. The person cut-out only tells us which pixels are background.
  if (mask) {
    const d = o.getImageData(0, 0, out.width, out.height).data;
    const isBg = (x: number, y: number) => {
      const mx = Math.floor(((crop.x + (x / out.width) * crop.w) / W) * mask.w), my = Math.floor(((crop.y + (y / out.height) * crop.h) / H) * mask.h);
      return mx >= 0 && my >= 0 && mx < mask.w && my < mask.h && mask.data[my * mask.w + mx] < 0.15;
    };
    // Sample a grid; keep left and right halves apart to spot a shadow on one side.
    const sides = [{ n: 0, sum: 0, sq: 0, tint: 0 }, { n: 0, sum: 0, sq: 0, tint: 0 }];
    for (let y = 4; y < out.height * 0.7; y += 8) for (let x = 4; x < out.width - 4; x += 8) {
      if (!isBg(x, y)) continue;
      const i = (y * out.width + x) * 4;
      const l = luma(d, i), side = sides[x < out.width / 2 ? 0 : 1];
      side.n++; side.sum += l; side.sq += l * l;
      side.tint += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    }
    const all = { n: sides[0].n + sides[1].n, sum: sides[0].sum + sides[1].sum, sq: sides[0].sq + sides[1].sq, tint: sides[0].tint + sides[1].tint };
    if (all.n < 30) {
      pass("Background");
    } else {
      const mean = all.sum / all.n, spread = Math.sqrt(Math.max(0, all.sq / all.n - mean * mean)), tint = all.tint / all.n;
      const meanL = sides[0].n ? sides[0].sum / sides[0].n : mean, meanR = sides[1].n ? sides[1].sum / sides[1].n : mean;
      if (tint > 28) fail("White background", "The background isn't white (it has a colour). Stand in front of the white wall.");
      else if (mean < 175) fail("White background", "The background is too dark or grey. Stand in front of the white wall and add light behind you.");
      else if (Math.abs(meanL - meanR) > 22 || spread > 26) fail("No shadow on the background", "There's a shadow or something else on the background. Step a little away from the wall and keep it clear.");
      else pass("White background, no shadow");
    }
  }

  // Shoulders: the person should reach the bottom of the photo.
  if (mask) {
    let person = 0, n = 0;
    for (let x = 0; x < out.width; x += 6) {
      const mx = Math.floor(((crop.x + (x / out.width) * crop.w) / W) * mask.w), my = Math.floor(((crop.y + crop.h * 0.99) / H) * mask.h);
      n++;
      if (mx >= 0 && my >= 0 && mx < mask.w && my < mask.h && mask.data[my * mask.w + mx] > 0.5) person++;
    }
    if (person / n < 0.15 && !checks.some((c) => !c.ok && c.label.includes("Shoulders"))) {
      fail("Shoulders in the frame", "Your shoulders don't show. Step back a little.");
    }
  }

  const ok = checks.every((c) => c.ok);
  return { photo: out, checks, ok, faceMm };
}
