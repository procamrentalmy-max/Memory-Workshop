"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const SHOWABLE = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

/**
 * The picture exactly as it is, at full size. Only a format browsers can't show (such as iPhone HEIC) is turned
 * into a full-resolution JPEG first.
 */
async function prepare(file: File): Promise<Blob> {
  if (SHOWABLE.includes(file.type)) return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This picture can't be opened here. Please save it as a JPG or PNG first.");
  }
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read that picture."))), "image/jpeg", 0.95));
}

async function post(body: unknown) {
  const res = await fetch("/api/admin/cafe-photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Upload failed.");
  return json;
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
      const blob = await prepare(file);
      const type = blob.type || "image/jpeg";
      const start = await post({ step: "start", type, bytes: blob.size });
      setMessage(`Uploading ${(blob.size / 1024 / 1024).toFixed(1)} MB at full size…`);
      const put = await fetch(start.url, { method: "PUT", body: blob, headers: { "Content-Type": type } }).catch(() => null);
      if (!put?.ok) throw new Error(`Upload to storage failed${put ? ` (${put.status})` : ""}. Please try again.`);
      await post({ step: "done", id: start.id, ext: start.ext });
      setMessage("Saved at full size. The café photobooth page shows it now.");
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
