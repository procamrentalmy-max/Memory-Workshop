import { connection } from "next/server";
import { getSession } from "@/lib/accounts";
import { openVisit } from "@/lib/visits";

/** Is this customer in the studio right now? Design tools open only during a visit. */
export async function GET() {
  await connection();
  const session = await getSession().catch(() => null);
  if (!session) return Response.json({ loggedIn: false, visit: null }, { headers: { "Cache-Control": "no-store" } });
  const visit = await openVisit(session.customer.id).catch(() => null);
  return Response.json(
    { loggedIn: true, name: session.customer.name, visit: visit && { id: visit.id, kind: visit.kind, startedAt: visit.startedAt } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
