// Minimal x402 v2 resource server for Hedera (exact scheme, HBAR), settled through Blocky402.
// Wire format follows @x402/core: 402 + PAYMENT-REQUIRED header (base64 JSON); the client retries with
// PAYMENT-SIGNATURE (or legacy X-PAYMENT) = base64 JSON PaymentPayload; we POST /verify then /settle to the
// facilitator and return PAYMENT-RESPONSE (base64 JSON settlement).
import account from "./data/account.json";

export const FACILITATOR = process.env.X402_FACILITATOR_URL || "https://api.testnet.blocky402.com";
export const NETWORK = "hedera:testnet";
export const FEED_PRICE_TINYBAR = "10000000"; // 0.1 HBAR (testnet)
export const PAY_TO: string = process.env.BP_UNDERWRITER_ACCOUNT_ID || account.accountId;
const DEFAULT_FEE_PAYER = "0.0.7162784";

let feePayerCache: { v: string; at: number } | null = null;
export async function feePayer(): Promise<string> {
  if (feePayerCache && Date.now() - feePayerCache.at < 10 * 60_000) return feePayerCache.v;
  try {
    const s: any = await (await fetch(`${FACILITATOR}/supported`, { signal: AbortSignal.timeout(5000) })).json();
    const kind = s.kinds?.find((k: any) => k.network === NETWORK);
    const v = kind?.extra?.feePayer ?? s.signers?.["hedera:*"]?.[0] ?? DEFAULT_FEE_PAYER;
    feePayerCache = { v, at: Date.now() };
    return v;
  } catch {
    return DEFAULT_FEE_PAYER;
  }
}

export async function requirements() {
  return { scheme: "exact", network: NETWORK, amount: FEED_PRICE_TINYBAR, asset: "0.0.0", payTo: PAY_TO, maxTimeoutSeconds: 180, extra: { feePayer: await feePayer() } };
}

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o), "utf8").toString("base64");
const unb64 = (s: string) => JSON.parse(Buffer.from(s, "base64").toString("utf8"));

export async function paymentRequired(resourceUrl: string, description: string, error = "Payment required") {
  const accepts = [await requirements()];
  const pr = { x402Version: 2, error, resource: { url: resourceUrl, description, mimeType: "application/json" }, accepts };
  return new Response(JSON.stringify({ ...pr, howToPay: "Sign a Hedera TransferTransaction of 0.1 HBAR (10000000 tinybars) to payTo with the facilitator as fee payer, base64 the x402 v2 PaymentPayload and retry with the PAYMENT-SIGNATURE header. Easiest: npx tsx agents/buyer/buy.ts <this url> (see agents/README.md)." }, null, 2), {
    status: 402,
    headers: { "Content-Type": "application/json", "PAYMENT-REQUIRED": b64(pr), "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE" },
  });
}

export type SettleResult = { ok: true; settlement: any; payer: string | null; headers: Record<string, string> } | { ok: false; response: Response };

/** Verify + settle the payment carried by the request. Returns ok:false with a ready 402 response on failure. */
export async function settleFromRequest(req: Request, resourceUrl: string, description: string): Promise<SettleResult | null> {
  const header = req.headers.get("payment-signature") || req.headers.get("x-payment");
  if (!header) return null;
  let paymentPayload: any;
  try { paymentPayload = unb64(header); } catch { return { ok: false, response: await paymentRequired(resourceUrl, description, "Malformed payment header") }; }
  const paymentRequirements = await requirements();
  const acc = paymentPayload?.accepted ?? {};
  if (acc.payTo !== paymentRequirements.payTo || String(acc.amount) !== paymentRequirements.amount || acc.network !== NETWORK || (acc.asset ?? "0.0.0") !== "0.0.0") {
    return { ok: false, response: await paymentRequired(resourceUrl, description, "Payment does not match requirements") };
  }
  const body = JSON.stringify({ x402Version: 2, paymentPayload, paymentRequirements });
  const post = (path: string) => fetch(`${FACILITATOR}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(60_000) }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => ({})) as any }));
  const v = await post("/verify");
  if (!v.json?.isValid) return { ok: false, response: await paymentRequired(resourceUrl, description, `Payment verification failed: ${v.json?.invalidMessage ?? v.json?.invalidReason ?? v.json?.message ?? v.status}`) };
  const s = await post("/settle");
  if (!s.json?.success) return { ok: false, response: await paymentRequired(resourceUrl, description, `Settlement failed: ${s.json?.errorMessage ?? s.json?.errorReason ?? s.json?.message ?? s.status}`) };
  return { ok: true, settlement: s.json, payer: s.json.payer ?? v.json.payer ?? null, headers: { "PAYMENT-RESPONSE": b64(s.json), "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "PAYMENT-RESPONSE" } };
}
