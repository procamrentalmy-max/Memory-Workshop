import { Suspense } from "react";
import { PhotoKeepAlive } from "../../book/PhotoKeepAlive";
import { StripEditor } from "../../strips/StripEditor";

export default function CafeDesignPage() {
  return (
    <div className="mx-auto max-w-6xl px-3 pb-16 pt-2 sm:px-6">
      <PhotoKeepAlive />
      <h1 className="mb-1 text-center font-display text-2xl font-semibold text-[#5b3a29] sm:text-3xl">Design your strip</h1>
      <p className="mb-4 text-center text-sm text-ink-soft">Add stickers, text, frames and backgrounds. Make all four strips the same, or each one different.</p>
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <StripEditor />
      </Suspense>
    </div>
  );
}
