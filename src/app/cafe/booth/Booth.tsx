"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FILTERS, filterLabel, type FilterId } from "@/lib/filters";
import { newStripSheet, type StripPhoto } from "@/lib/strips";
import type { PhotoFill } from "@/lib/types";
import { filtered } from "@/components/photoFilters";
import { STRIPS_DRAFT_KEY } from "../../book/devicePhotos";
import { uploadPhoto } from "../../book/photos";

const SHOTS = 4; // one photo for each frame on the strip
const COUNTDOWN = 3; // seconds before each photo
const ASPECT = 3 / 2; // the strip's photo frames are about 3:2
const PREVIEW_W = 480; // live preview size (filters are worked out on every frame)
const SHOT_W = 1800; // saved photo width, plenty for a 4.5 cm print
const THUMB = 112;

type Step = "filter" | "shoot" | "review" | "saving";

/** Draws the middle 3:2 of the camera picture, mirrored like a mirror (as people see themselves). */
function grab(video: HTMLVideoElement, w: number) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = Math.round(w / ASPECT);
  let sw = vw, sh = vw / ASPECT;
  if (sh > vh) { sh = vh; sw = vh * ASPECT; }
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no photo"))), "image/jpeg", 0.92));

/** Choose a filter, take 4 photos with a countdown, then go on to design the strip. */
export function Booth() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState<Step>("filter");
  const [filter, setFilter] = useState<FilterId | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [upright, setUpright] = useState(false); // the camera sends a tall picture (tablet held upright)
  const [error, setError] = useState("");
  const [sample, setSample] = useState<HTMLCanvasElement | null>(null);
  const [shots, setShots] = useState<HTMLCanvasElement[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [saving, setSaving] = useState("");
  const [busy, setBusy] = useState(false); // taking the 4 photos

  // ── camera on while on this page
  useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    Promise.resolve()
      .then(() => {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        // The camera's whole picture, wide (4:3 is what front cameras see in full; we trim it to 3:2 ourselves).
        return navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 } },
          audio: false,
        });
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
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // ── live preview with the chosen filter
  const filterRef = useRef(filter);
  useEffect(() => { filterRef.current = filter; }, [filter]);
  useEffect(() => {
    if (!ready) return;
    let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 70) return; // about 14 frames a second is smooth enough and keeps tablets cool
      last = t;
      const v = videoRef.current, out = previewRef.current;
      if (!v || !out || !v.videoWidth) return;
      const tall = v.videoHeight > v.videoWidth;
      setUpright((was) => (was === tall ? was : tall));
      const frame = grab(v, PREVIEW_W);
      const f = filterRef.current;
      const ctx = out.getContext("2d")!;
      ctx.drawImage(f ? filtered(frame, frame.width, frame.height, f) : frame, 0, 0, out.width, out.height);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [ready, step]);

  // ── a still for the filter thumbnails (refreshed now and then so they show who's in front of the camera)
  useEffect(() => {
    if (!ready || step !== "filter") return;
    const take = () => { const v = videoRef.current; if (v?.videoWidth) setSample(grab(v, THUMB * 2)); };
    take();
    const t = setInterval(take, 4000);
    return () => clearInterval(t);
  }, [ready, step]);

  // ── taking the photos
  const shooting = useRef(false);
  const shoot = useCallback(async () => {
    if (shooting.current) return;
    shooting.current = true;
    setBusy(true);
    setShots([]);
    const taken: HTMLCanvasElement[] = [];
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < SHOTS; i++) {
      for (let n = COUNTDOWN; n > 0; n--) {
        setCount(n);
        await wait(1000);
      }
      setCount(null);
      const v = videoRef.current;
      if (!v?.videoWidth) break;
      taken.push(grab(v, Math.min(SHOT_W, v.videoWidth)));
      setShots([...taken]);
      setFlash(true);
      await wait(250);
      setFlash(false);
      await wait(600);
    }
    shooting.current = false;
    setBusy(false);
    if (taken.length === SHOTS) setStep("review");
  }, []);

  // ── on to the designer: upload the photos and put them in the strip's frames
  async function design() {
    setStep("saving");
    setError("");
    try {
      const fills: PhotoFill[] = [];
      for (const [i, c] of shots.entries()) {
        setSaving(`Saving photo ${i + 1} of ${shots.length}…`);
        const blob = await toBlob(c);
        const fill = await uploadPhoto(new File([blob], `photobooth-${i + 1}.jpg`, { type: "image/jpeg" }));
        fills.push(filter ? { ...fill, filter } : fill);
      }
      // The same 4 photos on all 4 strips of the sheet (one to keep, three to share), ready to decorate.
      const sheet = newStripSheet();
      sheet.strips = sheet.strips.map((s) => {
        const frames = s.els.filter((e): e is StripPhoto => e.kind === "photo").sort((a, b) => a.y - b.y);
        return { ...s, els: s.els.map((e) => { const i = frames.findIndex((f) => f.id === e.id); return i >= 0 && fills[i] ? { ...e, photo: fills[i] } : e; }) };
      });
      window.localStorage.setItem(STRIPS_DRAFT_KEY, JSON.stringify({ sheet, editingId: null, active: 0 }));
      router.push("/cafe/design");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setStep("review");
    }
  }

  const pill = "rounded-full px-7 py-3 font-display text-xl font-semibold shadow-[0_5px_0_rgba(0,0,0,0.15)] transition-transform active:translate-y-1 disabled:opacity-50";
  return (
    // Sideways (landscape): everything fits on one screen, no scrolling: the camera on top, a sliding row of filters below.
    <div className="mx-auto max-w-3xl px-4 pb-16 landscape:flex landscape:h-[calc(100dvh-3.75rem)] landscape:max-w-none landscape:flex-col landscape:pb-3">
      <p className="text-center font-hand text-2xl text-[#b0785c] landscape:text-xl landscape:leading-tight">
        {step === "filter" ? "1 · pick your look" : step === "shoot" ? "2 · strike a pose" : step === "review" ? "3 · happy with these?" : "just a moment…"}
      </p>

      {/* camera (always on; hidden while reviewing). Sideways it takes the height that's left and keeps its shape. */}
      <div className={step === "review" || step === "saving" ? "hidden" : "mt-3 landscape:mt-2 landscape:flex landscape:min-h-0 landscape:flex-1 landscape:items-center landscape:justify-center"}>
      <div className="relative mx-auto overflow-hidden rounded-[1.75rem] bg-[#2b2320] shadow-xl ring-8 ring-white landscape:h-full landscape:max-w-full landscape:rounded-3xl landscape:ring-4" style={{ aspectRatio: `${ASPECT}` }}>
        <video ref={videoRef} playsInline muted className="absolute h-px w-px opacity-0" />
        <canvas ref={previewRef} width={PREVIEW_W} height={Math.round(PREVIEW_W / ASPECT)} className="block h-full w-full object-cover" />
        {!ready && !error && <p className="absolute inset-0 grid place-items-center text-white/80">Opening the camera…</p>}
        {ready && upright && count === null && (
          <div className="absolute inset-0 grid place-items-center bg-[#2b2320]/85 p-6 text-center text-white">
            <div>
              <p className="text-5xl" aria-hidden>↻</p>
              <p className="mt-2 font-display text-2xl font-semibold">Please turn the tablet sideways</p>
              <p className="mt-1 text-sm text-white/80">Photos are taken wide, so everyone fits in.</p>
            </div>
          </div>
        )}
        {count !== null && <p className="absolute inset-0 grid place-items-center font-display text-[9rem] font-bold text-white drop-shadow-lg">{count}</p>}
        {flash && <div className="absolute inset-0 bg-white" />}
        {step === "shoot" && (
          <p className="absolute left-3 top-3 rounded-full bg-black/40 px-3 py-1 text-sm font-semibold text-white">
            {shots.length} / {SHOTS} · {filterLabel(filter)}
          </p>
        )}
      </div>
      </div>

      {error && <p className="mt-4 rounded-xl bg-accent/10 p-3 text-center font-semibold text-accent" role="alert">{error}</p>}

      {step === "filter" && (
        <div className="landscape:mt-3 landscape:flex landscape:shrink-0 landscape:items-center landscape:gap-3">
          {/* upright: a grid; sideways: one row to slide left and right */}
          <div className="landscape:min-w-0 landscape:flex-1 landscape:snap-x landscape:scroll-px-2 landscape:overflow-x-auto landscape:px-2 landscape:pb-1 landscape:pt-2">
            <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2.5 landscape:mt-0 landscape:flex landscape:w-max">
              <FilterThumb label="Original" sample={sample} on={!filter} onClick={() => setFilter(undefined)} />
              {FILTERS.map((f) => (
                <FilterThumb key={f.id} label={f.label} filter={f.id} sample={sample} on={filter === f.id} onClick={() => setFilter(f.id)} />
              ))}
            </div>
          </div>
          <div className="mt-6 text-center landscape:mt-0 landscape:shrink-0">
            <button type="button" disabled={!ready} onClick={() => setStep("shoot")} className={`${pill} bg-[#e8798f] text-white`}>
              Next →
            </button>
          </div>
        </div>
      )}

      {step === "shoot" && (
        <div className="mt-6 flex shrink-0 flex-wrap justify-center gap-3 landscape:mt-3">
          {!busy && shots.length === 0 && (
            <>
              <button type="button" onClick={() => setStep("filter")} className={`${pill} bg-white text-[#5b3a29]`}>← Change filter</button>
              <button type="button" disabled={!ready || upright} onClick={shoot} className={`${pill} bg-[#e8798f] text-white`}>📸 Start ({SHOTS} photos)</button>
            </>
          )}
          {shots.length > 0 && (
            <div className="flex gap-2">
              {shots.map((c, i) => <Still key={i} shot={c} filter={filter} className="h-16 rounded-lg ring-4 ring-white" />)}
            </div>
          )}
        </div>
      )}

      {(step === "review" || step === "saving") && (
        <>
          <div className="mx-auto mt-3 grid max-w-xl grid-cols-2 gap-3 landscape:my-auto landscape:max-w-5xl landscape:grid-cols-4">
            {shots.map((c, i) => <Still key={i} shot={c} filter={filter} className="w-full rounded-2xl shadow-md ring-8 ring-white" />)}
          </div>
          <div className="mt-6 flex shrink-0 flex-wrap justify-center gap-3 landscape:mt-3">
            {step === "saving" ? (
              <p className="font-semibold text-[#5b3a29]">{saving}</p>
            ) : (
              <>
                <button type="button" onClick={() => { setShots([]); setStep("shoot"); }} className={`${pill} bg-white text-[#5b3a29]`}>↺ Retake</button>
                <button type="button" onClick={design} className={`${pill} bg-[#e8798f] text-white`}>Design my strip →</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function FilterThumb({ label, filter, sample, on, onClick }: { label: string; filter?: FilterId; sample: HTMLCanvasElement | null; on: boolean; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !sample) return;
    c.getContext("2d")!.drawImage(filter ? filtered(sample, sample.width, sample.height, filter) : sample, 0, 0, c.width, c.height);
  }, [sample, filter]);
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="text-center landscape:w-24 landscape:shrink-0 landscape:snap-start">
      <canvas ref={ref} width={THUMB * 2} height={Math.round((THUMB * 2) / ASPECT)}
        className={`block w-full rounded-xl bg-[#f1e6d2] ${on ? "ring-4 ring-[#e8798f] ring-offset-2 ring-offset-[#fbf4e6]" : "ring-1 ring-black/10"}`} />
      <span className={`mt-1 block truncate text-xs ${on ? "font-bold text-[#c65b72]" : "text-[#7a6253]"}`}>{label}</span>
    </button>
  );
}

/** A photo just taken, shown with the filter (the filter itself is applied again when printing). */
function Still({ shot, filter, className }: { shot: HTMLCanvasElement; filter?: FilterId; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 600, h = Math.round(w / ASPECT);
    c.getContext("2d")!.drawImage(filter ? filtered(shot, w, h, filter) : shot, 0, 0, c.width, c.height);
  }, [shot, filter]);
  return <canvas ref={ref} width={600} height={Math.round(600 / ASPECT)} className={className} style={{ aspectRatio: `${ASPECT}` }} />;
}
