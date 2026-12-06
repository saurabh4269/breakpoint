// Agent card for the Breakpoint underwriter (discovery).
import { connection } from "next/server";
import ensNames from "@/lib/generated/ens-names.json";
import ensParent from "@/lib/generated/ens-parent.json";
import { deployment } from "@/lib/config";
import account from "@/lib/server/data/account.json";
import { FACILITATOR, FEED_PRICE_TINYBAR, NETWORK, PAY_TO } from "@/lib/server/x402";
import { TOPIC_ID } from "@/lib/server/reports";

export async function GET(req: Request) {
  await connection();
  const base = new URL(req.url).origin;
  const names: any = ensNames;
  const parent = (ensParent as any)?.parent ?? names?.parent ?? null;
  const list: any[] = Array.isArray(names?.names) ? names.names : [];
  const ens = list.find((n) => n.role === "underwriter" || String(n.name).startsWith("underwriter."))?.name ?? (parent ? `underwriter.${parent}` : null);
  return Response.json({
    name: "Breakpoint Underwriter",
    description: "Turns an on-chain ladder of small-curve discrete-log bounties into a signed evidence feed with Break Cover quotes (testnet parametric quotes, not insurance). Reprices only on on-chain verified solves; declines to reprice on rumours. Every report is logged to HCS.",
    ens: { name: ens, chain: "sepolia", parent },
    hedera: { network: "testnet", accountId: account.accountId, evmAddress: account.evmAddress, hashscan: `https://hashscan.io/testnet/account/${account.accountId}` },
    hcs: { topicId: TOPIC_ID, hashscan: TOPIC_ID ? `https://hashscan.io/testnet/topic/${TOPIC_ID}` : null },
    ladder: deployment?.address ? `eip155:296:${deployment.address}` : null,
    signer: account.evmAddress,
    endpoints: {
      feed: { url: `${base}/api/feed`, method: "GET", paid: true, x402: { version: 2, scheme: "exact", network: NETWORK, asset: "0.0.0 (HBAR)", amountTinybar: FEED_PRICE_TINYBAR, priceHbar: "0.1", payTo: PAY_TO, facilitator: FACILITATOR } },
      ladder: { url: `${base}/api/ladder`, method: "GET", paid: false },
      assess: { url: `${base}/api/assess`, method: "POST", body: { headline: "string" }, paid: false, note: "signed preview, not published" },
      reports: { url: `${base}/api/reports`, method: "GET", paid: false },
      ledger: { url: `${base}/api/ledger`, method: "GET", paid: false },
    },
    buyer: "HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx agents/buyer/buy.ts " + `${base}/api/feed`,
  });
}
