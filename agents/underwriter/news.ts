// The underwriter buys one of its inputs from another team's agent: praeco (seekdaseek/praeco, ETHGlobal Agentic
// Markets) sells sealed primary-source facts per call over x402 on hedera:testnet. Paid from the underwriter's own
// account (0.0.11763262) and capped per call.
//   npx tsx underwriter/news.ts [watcher]        buy one fact and print it (no report)
import { HASHSCAN, need, pk } from "./env.ts";
import { payX402 } from "../lib/x402client.ts";

export const NEWS_SOURCE = "praeco (seekdaseek/praeco)";
const BASE = "https://praeco.ochinimus.app";
const PRAECO_ACCOUNT = "0.0.10386821"; // praeco's payTo (from its /catalog); we refuse any other recipient
// Hard cap: 0.2 HBAR per call. praeco asks 0.05 (fresh) or 0.01 HBAR; anything above the cap is refused.
export const MAX_TINYBAR_PER_CALL = 20_000_000;

export interface BoughtHeadline { text: string; source: string; url: string; paymentTx: string | null; hashscan: string | null; amountTinybar: number }

export async function buyNews(watcher = process.env.BP_NEWS_WATCHER || "us-unemployment-rate"): Promise<BoughtHeadline> {
  const cat: any = await (await fetch(`${BASE}/catalog`)).json();
  const item = (cat.items ?? []).find((i: any) => i.path === `/fact/${watcher}`) ?? cat.items?.[0];
  if (!item) throw new Error("praeco catalog is empty");
  const url = BASE + item.path;
  const { data, paymentTx, amountTinybar } = await payX402(url, {
    accountId: process.env.BP_UNDERWRITER_ACCOUNT_ID || "0.0.11763262",
    keyHex: pk("BP_UNDERWRITER_PRIVATE_KEY"), maxTinybar: MAX_TINYBAR_PER_CALL, expectPayTo: PRAECO_ACCOUNT,
  });
  const f = data.fact ?? data;
  const value = f.value ?? f.latest?.value ?? f.data?.value;
  const unit = f.unit ?? item.latestSealed?.unit ?? "";
  const asOf = f.sourceId ?? item.latestSealed?.sourceId ?? "";
  const text = `${item.title}: ${value ?? JSON.stringify(f).slice(0, 120)} ${unit}${asOf ? ` (as of ${asOf})` : ""}`.trim();
  return { text, source: NEWS_SOURCE, url, paymentTx, hashscan: paymentTx ? `${HASHSCAN}/transaction/${paymentTx}` : null, amountTinybar, raw: data } as BoughtHeadline & { raw: any };
}

if (process.argv[1]?.endsWith("news.ts")) {
  need("BP_UNDERWRITER_PRIVATE_KEY");
  buyNews(process.argv[2]).then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(0); }).catch((e) => { console.error(e?.message ?? e); process.exit(1); });
}
