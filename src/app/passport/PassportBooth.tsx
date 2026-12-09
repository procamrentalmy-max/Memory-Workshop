"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CROWN_MM, FACE_MM, GUIDE, OUT_PX, PHOTO_MM, liveHint, makePassportPhoto, preloadPassport, type PassportResult } from "./analyse";

const MM = 72 / 25.4; // PDF points per mm
const RULES = [
  "Headscarf, hijab or turban must not cover the eyebrows or face.",
  "Contact lenses: clear only, not coloured.",
  "Earrings and nose studs: small and not shiny.",
  "Hair must not cover any part of the face (covering the ears is fine).",
  "Religious marks on the face: allowed for Indian applicants only.",
  "Coloured hair and permanent face tattoos are allowed.",
];

/** The middle of the camera picture at 35:50, not mirrored (as others see you). */
function still(video: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  c.getContext("2d", { willReadFrequently: true })!.drawImage(video, 0, 0);
  return c;
}

const download = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const jpeg = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no photo"))), "image/jpeg", 0.92));

/** 10 photos on an A5 sheet (landscape), with light cut lines. */
async function printSheet(photo: HTMLCanvasElement) {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([210 * MM, 148 * MM]);
  const img = await pdf.embedJpg(await (await jpeg(photo)).arrayBuffer());
  const cols = 5, rows = 2, gap = 3;
  const gw = cols * PHOTO_MM.w + (cols - 1) * gap, gh = rows * PHOTO_MM.h + (rows - 1) * gap;
  const x0 = (210 - gw) / 2, y0 = (148 - gh) / 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + c * (PHOTO_MM.w + gap), y = y0 + r * (PHOTO_MM.h + gap);
    page.drawImage(img, { x: x * MM, y: y * MM, width: PHOTO_MM.w * MM, height: PHOTO_MM.h * MM });
    page.drawRectangle({ x: x * MM, y: y * MM, width: PHOTO_MM.w * MM, height: PHOTO_MM.h * MM, borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.3 });
  }
  page.drawText("Passport photos 35 x 50 mm - print at 100% (actual size), cut on the grey lines", { x: x0 * MM, y: 6 * MM, size: 7, color: rgb(0.5, 0.5, 0.5) });
  return new Blob([await pdf.save() as BlobPart], { type: "application/pdf" });
}

export function PassportBooth() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [models, setModels] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PassportResult | null>(null);
  const [preview, setPreview] = useState("");
  const [back, setBack] = useState(false); // false: front (selfie) camera; true: back camera, held by someone else

  useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    preloadPassport().then(() => alive && setModels(true), () => alive && setError("The photo checker couldn't load. Please check the internet and reload the page."));
    Promise.resolve()
      .then(() => {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: back ? "environment" : "user" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      })
      .then(async (s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = videoRef.current!;
        v.srcObject = s;
        await v.play().catch(() => {});
        setReady(true);
      })
      .catch(() => setError("We couldn't open the camera. Please allow camera access, or ask our staff for help."));
    return () => { alive = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [back]);

  // Live hints while framing, a few times a second.
  useEffect(() => {
    if (!ready || !models || result) return;
    let stop = false;
    const tick = async () => {
      while (!stop) {
        const v = videoRef.current;
        if (v) setHint(await liveHint(v, performance.now(), back).catch(() => null));
        await new Promise((r) => setTimeout(r, 300));
      }
    };
    tick();
    return () => { stop = true; };
  }, [ready, models, result, back]);

  const take = useCallback(async () => {
    setBusy(true);
    for (let n = 3; n > 0; n--) { setCount(n); await new Promise((r) => setTimeout(r, 1000)); }
    setCount(null);
    const v = videoRef.current;
    if (!v?.videoWidth) { setBusy(false); return; }
    const res = await makePassportPhoto(still(v)).catch((e: Error) => ({ photo: null, ok: false, checks: [{ ok: false, label: "Photo", fix: e.message }] }) as PassportResult);
    setPreview(res.photo ? res.photo.toDataURL("image/jpeg", 0.9) : "");
    setResult(res);
    setBusy(false);
  }, []);

  const retake = () => { setResult(null); setPreview(""); };
  const pill = "rounded-full px-6 py-3 font-display text-lg font-semibold shadow-[0_4px_0_rgba(0,0,0,0.15)] transition-transform active:translate-y-1 disabled:opacity-50";
  const problems = result?.checks.filter((c) => !c.ok) ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-12">
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,22rem)_1fr]">
        {/* camera with the passport frame and head guide (hidden while showing the result) */}
        <div className={result ? "hidden md:block" : ""}>
          <div className="relative mx-auto w-full max-w-[22rem] overflow-hidden rounded-xl bg-[#222] shadow-lg" style={{ aspectRatio: `${PHOTO_MM.w} / ${PHOTO_MM.h}` }}>
            <video ref={videoRef} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${back ? "" : "-scale-x-100"} ${result ? "opacity-30" : ""}`} />
            {/* the guide: top of head and chin lines, an oval for the face, the centre line */}
            <svg viewBox={`0 0 ${PHOTO_MM.w} ${PHOTO_MM.h}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              <line x1="0" x2={PHOTO_MM.w} y1={GUIDE.top * PHOTO_MM.h} y2={GUIDE.top * PHOTO_MM.h} stroke="#38e8a0" strokeWidth="0.25" strokeDasharray="1 0.7" />
              <line x1="0" x2={PHOTO_MM.w} y1={GUIDE.bottom * PHOTO_MM.h} y2={GUIDE.bottom * PHOTO_MM.h} stroke="#38e8a0" strokeWidth="0.25" strokeDasharray="1 0.7" />
              <line x1={PHOTO_MM.w / 2} x2={PHOTO_MM.w / 2} y1="0" y2={PHOTO_MM.h} stroke="#ffffff" strokeOpacity="0.35" strokeWidth="0.15" />
              <ellipse cx={PHOTO_MM.w / 2} cy={CROWN_MM + FACE_MM.target * 0.56} rx={FACE_MM.target * 0.34} ry={FACE_MM.target * 0.44} fill="none" stroke="#ffffff" strokeWidth="0.35" />
              <text x="0.8" y={GUIDE.top * PHOTO_MM.h - 0.7} fontSize="1.6" fill="#38e8a0">top of head</text>
              <text x="0.8" y={GUIDE.bottom * PHOTO_MM.h - 0.7} fontSize="1.6" fill="#38e8a0">chin</text>
            </svg>
            {!ready && !error && <p className="absolute inset-0 grid place-items-center text-sm text-white/80">Opening the camera…</p>}
            {count !== null && <p className="absolute inset-0 grid place-items-center font-display text-8xl font-bold text-white drop-shadow-lg">{count}</p>}
            {!result && ready && count === null && (
              <p className={`absolute inset-x-3 bottom-3 rounded-full px-3 py-1.5 text-center text-sm font-semibold ${hint ? "bg-black/60 text-white" : "bg-[#38e8a0] text-[#06311f]"}`}>
                {!models ? "Getting ready…" : hint ?? "Looks good: keep still"}
              </p>
            )}
          </div>
          {!result && (
            <div className="mt-4 text-center">
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => { setHint(null); setReady(false); setBack((b) => !b); }} disabled={busy} className={`${pill} bg-white text-ink`}>
                  🔄 {back ? "Front camera" : "Back camera"}
                </button>
                <button type="button" onClick={take} disabled={!ready || !models || busy} className={`${pill} bg-accent text-white`}>
                  {busy && count === null ? "Checking…" : "📸 Take photo"}
                </button>
              </div>
              <p className="mt-2 text-xs text-ink-soft">
                {back
                  ? "Hold the camera at their eye level. Fit their face in the oval: top of the head on the top line, chin on the bottom line."
                  : "Face the camera, chin level, mouth closed. Fit your face in the oval, top of your head on the top line, chin on the bottom line."}
              </p>
            </div>
          )}
        </div>

        <div>
          {error && <p className="rounded-xl bg-accent/10 p-3 font-semibold text-accent" role="alert">{error}</p>}
          {!result && !error && (
            <div className="rounded-2xl bg-card p-5 shadow-sm">
              <h2 className="font-display text-xl font-semibold">Malaysian passport photo</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li>35 × 50 mm: cropped and sized for you automatically.</li>
                <li>Plain white background with no shadow: stand in front of the white wall, a step away from it.</li>
                <li>Face (chin to top of head) {FACE_MM.min}–{FACE_MM.max} mm: sized for you automatically.</li>
                {RULES.map((r) => <li key={r}>{r}</li>)}
                <li>The photo must be recent (taken within the last month).</li>
              </ul>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className={`rounded-2xl p-4 ${result.ok ? "bg-sage/20" : "bg-accent/10"}`}>
                <p className={`font-display text-2xl font-semibold ${result.ok ? "text-[#2f5a35]" : "text-accent"}`}>
                  {result.ok ? "✓ Ready for your passport" : `Not quite: ${problems.length} thing${problems.length === 1 ? "" : "s"} to fix`}
                </p>
                {!result.ok && (
                  <ul className="mt-2 space-y-1 text-sm">
                    {problems.map((c) => <li key={c.label + c.fix}><strong>{c.label}:</strong> {c.fix}</li>)}
                  </ul>
                )}
              </div>
              <div className="flex flex-wrap items-start gap-5">
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Your passport photo" className="w-44 border border-line shadow-md" style={{ aspectRatio: `${PHOTO_MM.w} / ${PHOTO_MM.h}` }} />
                )}
                <ul className="min-w-0 flex-1 space-y-1 text-sm">
                  {result.checks.map((c) => (
                    <li key={c.label + String(c.ok)} className={c.ok ? "text-[#2f5a35]" : "font-semibold text-accent"}>{c.ok ? "✓" : "✗"} {c.label}</li>
                  ))}
                  <li className="text-[#2f5a35]">✓ Size {PHOTO_MM.w} × {PHOTO_MM.h} mm, face {result.faceMm} mm</li>
                </ul>
              </div>
              <div className="rounded-xl bg-card p-3 text-sm shadow-sm">
                <p className="font-semibold">Please check yourself too</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-soft">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={retake} className={`${pill} bg-white text-ink`}>↺ Retake</button>
                {result.photo && (
                  <>
                    <button type="button" onClick={async () => download(await jpeg(result.photo!), "passport-photo-35x50.jpg")} className={`${pill} ${result.ok ? "bg-accent text-white" : "bg-white text-ink"}`}>
                      Download photo (JPG)
                    </button>
                    <button type="button" onClick={async () => download(await printSheet(result.photo!), "passport-photos-A5.pdf")} className={`${pill} ${result.ok ? "bg-accent text-white" : "bg-white text-ink"}`}>
                      Print sheet (10 on A5)
                    </button>
                  </>
                )}
              </div>
              {result.photo && !result.ok && <p className="text-xs text-ink-soft">You can still download it, but it may be rejected. A retake is best.</p>}
              <p className="text-xs text-ink-soft">The photo is {OUT_PX.w} × {OUT_PX.h} pixels (600 dpi). It stays on this device; nothing is uploaded.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
