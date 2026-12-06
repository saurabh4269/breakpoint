// Breakpoint custodian agent: the first customer of the Breakpoint feed. It acts on signed evidence, never on headlines.
//
//   cd agents && npx tsx custodian/run.ts                       # buy feed, apply policy, swap on Uniswap if warranted
//   cd agents && npx tsx custodian/run.ts --headline "..."      # same, with a headline the policy must ignore
//   cd agents && npx tsx custodian/run.ts --dry-run             # buy + verify + decide, but quote only (no broadcast)
//   cd agents && npx tsx custodian/run.ts --watch               # repeat every 30 s
//
// DEMO POLICY (testnet, not financial advice): de-risk only on verified ladder evidence.
//   If the frontier in the underwriter's signed spot quote rose by >= 4 bits since this custodian's last check
//   (state in agents/custodian/state.json), swap a small fixed slice (0.0003 ETH) of its ETH into USDC on Uniswap
//   (Ethereum Sepolia) via the Uniswap Trading API. Otherwise hold, and log why. Headlines never move money.
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, formatEther, formatUnits, http, keccak256, parseEther, toHex, verifyMessage, erc20Abi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";
import { payX402 } from "../lib/x402client.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
config({ path: path.join(ROOT, ".env"), quiet: true } as any);

// ---- policy (one place, so the README and the panel quote the same numbers) ----
export const POLICY = {
  name: "de-risk only on verified ladder evidence (demo policy)",
  minFrontierRiseBits: 4,
  sliceEth: "0.0003",
  text: "De-risk only on verified ladder evidence: if the underwriter's signed spot quote shows the frontier rose by 4 or more bits since the last check, swap 0.0003 ETH to USDC on Uniswap (Sepolia); otherwise hold. Headlines never move money.",
};

const FEED_URL = process.env.BP_FEED_URL || "https://breakpoint-ladder.vercel.app/api/feed";
const SIGNER_ENS = "underwriter.breakpoint.eth";
const BUYER_ACCOUNT = process.env.BP_BUYER_ACCOUNT_ID || "0.0.11763396"; // demo buyer (internal wallet, excluded from the ledger)
const MAX_TINYBAR = 10_000_000; // 0.1 HBAR cap per call
const RPC = process.env.SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";

// ---- Uniswap Trading API (Ethereum Sepolia) ----
const UNI_API = "https://trade-api.gateway.uniswap.org/v1";
const CHAIN_ID = 11155111;
const ETH = "0x0000000000000000000000000000000000000000";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"; // Sepolia USDC (Circle)

const STATE_FILE = path.join(HERE, "state.json");
const LOG_FILE = path.join(HERE, "decisions.jsonl");
const WEB_JSON = path.join(ROOT, "web/lib/generated/custodian.json");

const args = process.argv.slice(2);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const headline = opt("--headline") ?? null;
const dryRun = args.includes("--dry-run");

function canonicalJson(v: unknown): string {
  const sort = (x: any): any => typeof x === "bigint" ? x.toString() : Array.isArray(x) ? x.map(sort)
    : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, sort(x[k])])) : x;
  return JSON.stringify(sort(v));
}
const hex = (k: string) => (k.startsWith("0x") ? k : `0x${k}`) as `0x${string}`;
const transport = http(RPC, { retryCount: 3 });
const pc = createPublicClient({ chain: sepolia, transport });

async function verifySigned(obj: any, expected: `0x${string}`) {
  const { signature, reportHash, hcs, ...unsigned } = obj;
  const hashOk = keccak256(toHex(canonicalJson(unsigned))) === reportHash;
  const sigOk = await verifyMessage({ address: expected, message: { raw: reportHash }, signature });
  return hashOk && sigOk;
}

// ---- Uniswap: check_approval -> quote -> swap -> broadcast ----
async function uniPost(p: string, body: unknown) {
  const r = await fetch(UNI_API + p, {
    method: "POST",
    headers: { "x-api-key": process.env.UNISWAP_API_KEY!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Uniswap ${p} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

async function swapEthToUsdc(amountEth: string, broadcast: boolean) {
  const account = privateKeyToAccount(hex(process.env.UNI_TEST_PRIVATE_KEY!));
  const wc = createWalletClient({ account, chain: sepolia, transport });
  const amount = parseEther(amountEth).toString();

  // 1. check_approval: native ETH in needs no ERC-20 / Permit2 approval; the API confirms with approval = null.
  const appr = await uniPost("/check_approval", { walletAddress: account.address, token: ETH, amount, chainId: CHAIN_ID });
  if (appr.approval) { // never expected for native ETH, but honour it if the API asks
    const h = await wc.sendTransaction({ to: appr.approval.to, data: appr.approval.data, value: BigInt(appr.approval.value || 0) });
    await pc.waitForTransactionReceipt({ hash: h });
  }

  // 2. quote: exact input ETH -> USDC on Sepolia, best price across V2/V3/V4.
  const q = await uniPost("/quote", {
    type: "EXACT_INPUT", tokenInChainId: CHAIN_ID, tokenOutChainId: CHAIN_ID, tokenIn: ETH, tokenOut: USDC,
    amount, swapper: account.address, routingPreference: "BEST_PRICE", protocols: ["V2", "V3", "V4"],
  });
  const quoteOut = q.quote?.output?.amount as string | undefined;

  // 3. swap: build the calldata. Sign permitData only if the API returns it (not for native ETH in).
  const body: any = { quote: q.quote };
  if (q.permitData) {
    body.permitData = q.permitData;
    body.signature = await account.signTypedData({ domain: q.permitData.domain, types: q.permitData.types,
      primaryType: Object.keys(q.permitData.types).find((k) => k !== "EIP712Domain")!, message: q.permitData.values });
  }
  const s = await uniPost("/swap", body);
  const tx = { to: s.swap.to as `0x${string}`, data: s.swap.data as `0x${string}`, value: BigInt(s.swap.value || 0) };

  const result: any = { routing: q.routing, quoteId: q.quote?.quoteId ?? q.requestId ?? null, amountInWei: amount,
    quoteOutUsdc: quoteOut ? formatUnits(BigInt(quoteOut), 6) : null, router: tx.to, swapper: account.address, approvalNeeded: Boolean(appr.approval) };
  if (!broadcast) return { ...result, broadcast: false };

  // 4. broadcast: gas is estimated by viem (never hard-coded).
  const before = await pc.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
  const hash = await wc.sendTransaction(tx);
  const rc = await pc.waitForTransactionReceipt({ hash });
  const after = await pc.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
  return { ...result, broadcast: true, swapTx: hash, status: rc.status, gasUsed: rc.gasUsed.toString(), block: Number(rc.blockNumber),
    usdcReceived: formatUnits(after - before, 6), etherscan: `https://sepolia.etherscan.io/tx/${hash}` };
}

async function balances(addr: `0x${string}`) {
  const [eth, usdc] = await Promise.all([
    pc.getBalance({ address: addr }),
    pc.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [addr] }),
  ]);
  return { eth: formatEther(eth), usdc: formatUnits(usdc, 6) };
}

function writeWebJson() {
  const decisions = fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const pub = decisions.filter((d: any) => !d.dryRun).map((d: any) => ({
    ts: d.ts, action: d.action, reason: d.reason, headline: d.headline, frontierBits: d.frontierBits, previousFrontierBits: d.previousFrontierBits,
    reportHash: d.reportHash, spotQuoteHash: d.spotQuoteHash, signatureOk: d.signatureOk, signer: d.signer,
    paymentTx: d.paymentTx, paymentHashscan: d.paymentTx ? `https://hashscan.io/testnet/transaction/${d.paymentTx}` : null,
    swap: d.swap ? { tx: d.swap.swapTx, etherscan: d.swap.etherscan, amountInEth: POLICY.sliceEth, usdcReceived: d.swap.usdcReceived, routing: d.swap.routing, router: d.swap.router } : null,
    balances: d.balances ?? null,
  }));
  const custodian = privateKeyToAccount(hex(process.env.UNI_TEST_PRIVATE_KEY!)).address;
  fs.writeFileSync(WEB_JSON, JSON.stringify({
    policy: POLICY, feed: FEED_URL, signerEns: SIGNER_ENS, chainId: CHAIN_ID, usdc: USDC,
    custodian, custodianEtherscan: `https://sepolia.etherscan.io/address/${custodian}`, payer: BUYER_ACCOUNT,
    decisions: pub, updatedAt: new Date().toISOString(),
  }, null, 2) + "\n");
}

async function runOnce() {
  const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : null;
  if (headline) console.log(`headline received: "${headline}" (policy: headlines never move money; checking the signed feed)`);

  // 1. Expected signer from ENS (Sepolia).
  const signer = (await pc.getEnsAddress({ name: normalize(SIGNER_ENS) })) as `0x${string}` | null;
  if (!signer) throw new Error(`ENS ${SIGNER_ENS} has no address`);

  // 2. Buy the feed over x402 (0.1 HBAR on Hedera testnet).
  const { data, paymentTx } = await payX402(FEED_URL, { accountId: BUYER_ACCOUNT, keyHex: process.env.BP_BUYER_PRIVATE_KEY!, maxTinybar: MAX_TINYBAR });
  console.log(`paid feed: ${paymentTx}  https://hashscan.io/testnet/transaction/${paymentTx}`);

  // 3. Verify both the anchored report and the fresh spot quote against the ENS address.
  const report = data.report, spot = data.spot;
  const reportOk = report?.reportHash ? await verifySigned(report, signer) : false;
  const spotOk = spot?.reportHash ? await verifySigned(spot, signer) : false;
  const frontier: number | null = spot?.assessment?.frontierBits ?? null;
  console.log(`signer ${SIGNER_ENS} = ${signer}; report ${reportOk ? "OK" : "INVALID"}, spot ${spotOk ? "OK" : "INVALID"}; frontier ${frontier} bits`);

  // 4. Apply the policy.
  const prev: number | null = state?.frontierBits ?? null;
  let action: "hold" | "hold-rumour" | "de-risk" | "hold-unverified";
  let reason: string;
  if (!spotOk || frontier == null) {
    action = "hold-unverified"; reason = "Spot quote missing or signature invalid; unverified evidence never moves money.";
  } else if (prev == null) {
    action = headline ? "hold-rumour" : "hold";
    reason = `First check: baseline set at ${frontier} bits. Hold: no evidence since last check.` + (headline ? " Headline ignored: it is not ladder evidence." : "");
  } else if (frontier - prev >= POLICY.minFrontierRiseBits) {
    action = "de-risk"; reason = `Verified evidence: signed frontier rose ${prev} -> ${frontier} bits (>= ${POLICY.minFrontierRiseBits}). De-risk ${POLICY.sliceEth} ETH to USDC on Uniswap.`;
  } else if (headline) {
    action = "hold-rumour"; reason = `Headline ignored: signed frontier is ${frontier} bits (was ${prev}), rise ${frontier - prev} < ${POLICY.minFrontierRiseBits}. A rumour is not ladder evidence.`;
  } else {
    action = "hold"; reason = `No evidence since last check: signed frontier ${frontier} bits (was ${prev}).`;
  }
  console.log(`decision: ${action}. ${reason}`);

  let swap: any = null;
  if (action === "de-risk") {
    swap = await swapEthToUsdc(POLICY.sliceEth, !dryRun);
    console.log(swap.broadcast ? `swap ${swap.status}: ${swap.etherscan} (got ${swap.usdcReceived} USDC)` : `dry run: quote ${swap.quoteOutUsdc} USDC via ${swap.routing}, not broadcast`);
  }
  const custodian = privateKeyToAccount(hex(process.env.UNI_TEST_PRIVATE_KEY!)).address;
  const entry = {
    ts: new Date().toISOString(), action, reason, headline, dryRun, policy: POLICY.name,
    frontierBits: frontier, previousFrontierBits: prev, signer, signerEns: SIGNER_ENS, signatureOk: reportOk && spotOk,
    reportHash: report?.reportHash ?? null, spotQuoteHash: spot?.reportHash ?? null, paymentTx, swap,
    balances: await balances(custodian).catch(() => null),
  };
  fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n");
  if (!dryRun && spotOk && frontier != null) {
    fs.writeFileSync(STATE_FILE, JSON.stringify({ frontierBits: frontier, spotQuoteHash: spot.reportHash, checkedAt: entry.ts }, null, 2) + "\n");
  }
  writeWebJson();
}

async function main() {
  if (!args.includes("--watch")) return runOnce();
  for (;;) {
    await runOnce().catch((e) => console.error(e?.message ?? e));
    await new Promise((r) => setTimeout(r, 30_000));
  }
}

main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
