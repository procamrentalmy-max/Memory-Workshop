import { connection } from "next/server";
import { listBackgrounds } from "@/lib/backgrounds";

/** The studio's background pictures for photo strips (shown in the strip designer). */
export async function GET() {
  await connection();
  try {
    const list = await listBackgrounds();
    return Response.json(list.map(({ id, label }) => ({ id, label })), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error(e);
    return Response.json([], { status: 200 });
  }
}
