import { connection } from "next/server";
import { buildLedger } from "@/lib/server/ledger";

export async function GET() {
  await connection();
  try { return Response.json(await buildLedger(), { headers: { "Cache-Control": "no-store" } }); }
  catch (e: any) { return Response.json({ error: String(e?.message ?? e) }, { status: 502 }); }
}
