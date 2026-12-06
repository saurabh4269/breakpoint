// Shared x402 v2 client for Hedera testnet (same flow as agents/buyer/buy.ts): official @x402 packages,
// the payer signs a TransferTransaction and the facilitator (Blocky402) co-signs as fee payer and submits it.
import { wrapFetchWithPayment } from "@x402/fetch";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { createClientHederaSigner, PrivateKey } from "@x402/hedera";

export interface X402Requirement { scheme: string; network: string; amount: string; asset: string; payTo: string; extra?: any }

/** Reads the 402 challenge (JSON body, else the base64 PAYMENT-REQUIRED header). */
export async function readChallenge(url: string, init?: RequestInit): Promise<{ status: number; accepts: X402Requirement[] }> {
  const r = await fetch(url, init);
  if (r.status !== 402) return { status: r.status, accepts: [] };
  let body: any = await r.json().catch(() => ({}));
  if (!body?.accepts) {
    const h = r.headers.get("payment-required");
    if (h) try { body = JSON.parse(Buffer.from(h, "base64").toString("utf8")); } catch {}
  }
  return { status: 402, accepts: body?.accepts ?? [] };
}

/**
 * Pays an x402 endpoint in HBAR on hedera:testnet with a hard per-call cap.
 * Guard against a malicious or buggy seller inflating the 402 price: we read the challenge first and refuse if the
 * HBAR offer exceeds maxTinybar (or pays an unexpected account), and the x402 client's spend controls enforce the
 * same cap again when it signs, so a second 402 with a higher price cannot slip through.
 */
export async function payX402(url: string, o: { accountId: string; keyHex: string; maxTinybar: number; expectPayTo?: string; init?: RequestInit }) {
  const ch = await readChallenge(url, o.init);
  if (ch.status !== 402) throw new Error(`expected 402 from ${url}, got ${ch.status}`);
  const offer = ch.accepts.find((a) => a.network === "hedera:testnet" && a.asset === "0.0.0");
  if (!offer) throw new Error(`no HBAR hedera:testnet offer in 402: ${JSON.stringify(ch.accepts)}`);
  if (Number(offer.amount) > o.maxTinybar) throw new Error(`refusing: 402 asks ${offer.amount} tinybar, cap is ${o.maxTinybar}`);
  if (o.expectPayTo && offer.payTo !== o.expectPayTo) throw new Error(`refusing: 402 payTo ${offer.payTo}, expected ${o.expectPayTo}`);

  const key = o.keyHex.replace(/^0x/, "");
  const signer = createClientHederaSigner(o.accountId, PrivateKey.fromStringECDSA(key), { network: "hedera:testnet" });
  const client = new x402Client()
    .register("hedera:*", new ExactHederaScheme(signer))
    .setSpendControls({ allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: String(o.maxTinybar) }] });
  const res = await wrapFetchWithPayment(fetch, client)(url, o.init);
  if (!res.ok) throw new Error(`paid request failed: ${res.status} ${await res.text()}`);
  const data: any = await res.json();
  let settlement: any = null;
  try { settlement = new x402HTTPClient(client).getPaymentSettleResponse((n) => res.headers.get(n)); } catch {}
  const paymentTx: string | null = settlement?.transaction ?? data?.paid?.transaction ?? data?.payment?.transaction ?? null;
  return { data, paymentTx, amountTinybar: Number(offer.amount), payTo: offer.payTo };
}
