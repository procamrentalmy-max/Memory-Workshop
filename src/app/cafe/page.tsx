import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentCafePhoto } from "@/lib/cafePhoto";
import { NewSession } from "./NewSession";

/** The café photobooth's welcome screen: the café's picture and a button. Tapping either starts the photobooth. */
export default function CafePage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 pb-12 pt-4">
      <NewSession />
      <Suspense fallback={<div className="aspect-[4/5] w-full animate-pulse rounded-[2rem] bg-[#f1e6d2]" />}>
        <Picture />
      </Suspense>
      <Link
        href="/cafe/booth"
        className="mt-8 inline-flex items-center gap-3 rounded-full bg-[#e8798f] px-9 py-4 font-display text-2xl font-semibold text-white shadow-[0_6px_0_#c65b72] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#c65b72] sm:text-3xl"
      >
        <span aria-hidden>📸</span> Enter Photobooth <span aria-hidden>♡</span>
      </Link>
    </div>
  );
}

async function Picture() {
  await connection();
  const id = await currentCafePhoto();
  return (
    <Link href="/cafe/booth" aria-label="Enter Photobooth" className="block w-full rotate-[-1.5deg] rounded-[2rem] bg-white p-3 shadow-xl transition-transform hover:rotate-0">
      {id ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/cafe-photo/${id}`} alt="" className="block w-full rounded-[1.5rem] object-cover" />
      ) : (
        <div className="grid aspect-[4/5] w-full place-items-center rounded-[1.5rem] bg-[#f6e9d5] text-center">
          <span className="font-hand text-3xl text-[#b0785c]">smile, it&apos;s photobooth time ♡</span>
        </div>
      )}
    </Link>
  );
}
