"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MAX_SIDE = 2000; // big enough for any tablet screen, small enough to upload quickly

/** Makes the chosen picture an upright JPEG of at most 2000 px, so phone photos (HEIC, huge PNGs) all work. */
async function prepare(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read that picture."))), "image/jpeg", 0.9));
}

/** Upload or remove the picture on the café photobooth page. */
export function CafePhotoUploader({ hasPhoto }: { hasPhoto: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage("");
    try {
      const data = new FormData();
      data.append("file", await prepare(file), "cafe.jpg");
      const res = await fetch("/api/admin/cafe-photo", { method: "POST", body: data });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Upload failed.");
      setMessage("Saved. The café photobooth page shows it now.");
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Remove the picture? The page shows a plain placeholder instead.")) return;
    setBusy(true);
    const res = await fetch("/api/admin/cafe-photo", { method: "DELETE" });
    setBusy(false);
    setMessage(res.ok ? "Removed." : "Couldn't remove it. Please try again.");
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <label className={`btn btn-primary !py-2 text-sm ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
        {busy ? "Working…" : hasPhoto ? "Replace picture" : "Upload picture"}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {hasPhoto && !busy && <button type="button" onClick={remove} className="text-xs font-semibold text-accent hover:underline">Remove picture</button>}
      {message && <p className="text-sm" role="status">{message}</p>}
    </div>
  );
}
