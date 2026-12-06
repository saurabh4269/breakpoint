import { connection } from "next/server";
import { ladderSnapshot } from "@/lib/server/ladder";

export async function GET() {
  await connection();
  try {
    const { assessment, quotes, ...pub } = await ladderSnapshot();
    void assessment; void quotes; // quotes are the paid feed payload
    return Response.json(pub, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    return Response.json({ error: String(e?.message ?? e) }, { status: 502 });
  }
}
