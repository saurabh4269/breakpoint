// Revenue / cost ledger for the underwriter, built only from the Hedera mirror node.
// Shared by the web app (/api/ledger) and the underwriter agent (agents/underwriter/ledger.ts).
import wallets from "./data/internal-wallets.json";
import account from "./data/account.json";

export const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
export const FEED_PRICE_TINYBAR = 10_000_000; // 0.1 HBAR (testnet)

export type EntryKind = "x402-feed-revenue" | "x402-feed-internal" | "funding-in" | "hcs-fee" | "bounty-top-up" | "evm-gas" | "transfer-out" | "other";
export interface LedgerEntry {
  consensusTimestamp: string; txId: string; name: string; kind: EntryKind; counterparty: string | null; counterpartyLabel: string | null;
  amountTinybar: number; // signed: + into the underwriter, - out of it (includes fees it paid)
  feeTinybar: number; counted: boolean; hashscan: string;
}

let resolved: Map<string, string> | null = null;
/** account id -> label for every internal wallet (resolving EVM addresses through the mirror node once). */
export async function internalAccounts(): Promise<Map<string, string>> {
  if (resolved) return resolved;
  const m = new Map<string, string>();
  await Promise.all((wallets.wallets as { label: string; evm: string; accountId: string | null }[]).map(async (w) => {
    let id = w.accountId;
    if (!id && w.evm) {
      try { const r = await fetch(`${MIRROR}/accounts/${w.evm}`); if (r.ok) id = (await r.json()).account ?? null; } catch {}
    }
    if (id) m.set(id, w.label);
  }));
  if (m.size >= 6) resolved = m; // cache only once most wallets are known
  return m;
}

function hashscanTx(t: any) { return `https://hashscan.io/testnet/transaction/${t.consensus_timestamp}`; }

export async function buildLedger(accountId: string = account.accountId, limit = 100) {
  const internal = await internalAccounts();
  const feePayer = wallets.facilitatorFeePayer;
  const res = await fetch(`${MIRROR}/transactions?account.id=${accountId}&order=desc&limit=${limit}`, { cache: "no-store" } as RequestInit);
  if (!res.ok) throw new Error(`mirror ${res.status}`);
  const j: any = await res.json();
  const entries: LedgerEntry[] = [];
  for (const t of j.transactions ?? []) {
    if (t.result !== "SUCCESS") continue;
    const payer = String(t.transaction_id).split("-")[0];
    const net = (t.transfers ?? []).filter((x: any) => x.account === accountId).reduce((s: number, x: any) => s + x.amount, 0);
    const fee = payer === accountId ? Number(t.charged_tx_fee ?? 0) : 0;
    let kind: EntryKind = "other"; let counterparty: string | null = null;
    if (payer === accountId) {
      if (String(t.name).startsWith("CONSENSUS")) kind = "hcs-fee";
      else if (t.name === "ETHEREUMTRANSACTION") kind = -net > fee + 1000 ? "bounty-top-up" : "evm-gas";
      else if (t.name === "CRYPTOTRANSFER") kind = "transfer-out";
    } else if (net > 0) {
      const senders = (t.transfers ?? []).filter((x: any) => x.amount < 0 && x.account !== feePayer && !/^0\.0\.\d{1,3}$/.test(x.account));
      counterparty = senders[0]?.account ?? payer;
      const viaFacilitator = payer === feePayer;
      if (viaFacilitator) kind = internal.has(counterparty!) ? "x402-feed-internal" : "x402-feed-revenue";
      else kind = "funding-in";
    }
    entries.push({
      consensusTimestamp: t.consensus_timestamp, txId: t.transaction_id, name: t.name, kind, counterparty,
      counterpartyLabel: counterparty ? internal.get(counterparty) ?? "external" : null,
      amountTinybar: net, feeTinybar: fee, counted: kind === "x402-feed-revenue" || ["hcs-fee", "bounty-top-up", "evm-gas"].includes(kind), hashscan: hashscanTx(t),
    });
  }
  const sum = (k: EntryKind[]) => entries.filter((e) => k.includes(e.kind)).reduce((s, e) => s + Math.abs(e.amountTinybar), 0);
  const revenue = sum(["x402-feed-revenue"]);
  const internalPayments = sum(["x402-feed-internal"]);
  const hcsFees = sum(["hcs-fee"]); const topUps = sum(["bounty-top-up"]); const gas = sum(["evm-gas"]);
  const cost = hcsFees + topUps + gas;
  const externalPayers = [...new Set(entries.filter((e) => e.kind === "x402-feed-revenue").map((e) => e.counterparty))];
  let balance: number | null = null;
  try { const a = await (await fetch(`${MIRROR}/accounts/${accountId}`)).json(); balance = a.balance?.balance ?? null; } catch {}
  return {
    accountId, hashscan: `https://hashscan.io/testnet/account/${accountId}`, balanceTinybar: balance, generatedAt: new Date().toISOString(),
    totals: { revenueTinybar: revenue, externalPayers: externalPayers.length, internalFeedPaymentsTinybar: internalPayments, costTinybar: cost, hcsFeesTinybar: hcsFees, bountyTopUpsTinybar: topUps, evmGasTinybar: gas, profitTinybar: revenue - cost },
    notes: "Revenue counts only x402 feed payments from wallets that are not ours. Our own buyer, treasury, solvers and funders are marked internal and excluded. Window: last " + limit + " transactions.",
    entries,
  };
}
