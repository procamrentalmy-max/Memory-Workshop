import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatPhone, getCustomer } from "@/lib/accounts";
import { BRACELETS, FULL_MEMORY_PACKAGE, TIME_RATES, VISIT_KINDS, formatRM } from "@/lib/data";
import { customerFromCheckinCode, openVisit } from "@/lib/visits";
import { checkIn } from "./actions";

export const metadata: Metadata = { title: "Worker · Check in", robots: { index: false } };

const price = (id: string) =>
  id === "package" ? `${formatRM(FULL_MEMORY_PACKAGE.price)} with the first hour, then RM7 per half hour`
    : id === "jewellery" ? `No time charge. Bracelet ${formatRM(BRACELETS[0].price)}, necklace ${formatRM(BRACELETS[1].price)}, both ${formatRM(BRACELETS[2].price)}, added at the till`
    : `${formatRM(TIME_RATES[id as "scrapbook"].halfHour)} per half hour, ${formatRM(TIME_RATES[id as "scrapbook"].hour)} per hour`;

/** Staff scanned a customer's check-in QR: choose how the visit is charged and start the clock. */
export default function CheckInPage(props: PageProps<"/worker/checkin/[code]">) {
  return (
    <div className="mx-auto max-w-lg px-4 pb-16 pt-10">
      <p className="font-hand text-2xl text-accent">studio staff</p>
      <h1 className="font-display text-3xl font-semibold">Check in</h1>
      <Suspense fallback={<p className="mt-6 text-ink-soft">Loading…</p>}>
        <CheckIn params={props.params} />
      </Suspense>
    </div>
  );
}

async function CheckIn({ params }: { params: PageProps<"/worker/checkin/[code]">["params"] }) {
  await connection();
  const { code } = await params;
  const customerId = customerFromCheckinCode(decodeURIComponent(code));
  const customer = customerId ? await getCustomer(customerId) : null;
  if (!customer) {
    return (
      <div className="mt-6 rounded-2xl bg-card p-6 shadow-sm">
        <p className="font-semibold">This check-in QR is too old or isn&apos;t right.</p>
        <p className="mt-1 text-sm text-ink-soft">Ask the customer to open their page again (it shows a fresh QR), then scan it.</p>
        <Link href="/worker" className="btn btn-ghost mt-4 !py-2 text-sm">Back to the worker page</Link>
      </div>
    );
  }
  const open = await openVisit(customer.id);
  return (
    <div className="mt-6 rounded-2xl bg-card p-6 shadow-sm">
      <p className="text-lg font-semibold">{customer.name}</p>
      <p className="text-sm text-ink-soft">{formatPhone(customer.phone)}</p>
      {open ? (
        <>
          <p className="mt-4 rounded-xl bg-sage/15 p-3 text-sm">Already checked in. Their visit is going on (see the worker page).</p>
          <Link href="/worker" className="btn btn-primary mt-4">Worker page</Link>
        </>
      ) : (
        <form action={checkIn} className="mt-5 space-y-3">
          <input type="hidden" name="code" value={code} />
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">What are they here for?</legend>
            {VISIT_KINDS.map((k, i) => (
              <label key={k.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-accent has-[:checked]:bg-accent/5">
                <input type="radio" name="kind" value={k.id} defaultChecked={i === 0} className="mt-1" />
                <span>
                  <span className="block font-semibold">{k.name}</span>
                  <span className="block text-xs text-ink-soft">{price(k.id)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-ink-soft">You can change this later on the worker page. Photobooth time is added separately.</p>
          <button type="submit" className="btn btn-primary w-full">Start their visit</button>
        </form>
      )}
    </div>
  );
}
