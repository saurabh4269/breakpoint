// Underwriter loop. Usage:
//   npx tsx underwriter/loop.ts                    one pass: publish a report if the ladder changed (or none exists yet)
//   npx tsx underwriter/loop.ts --watch            poll every 15 s; reprice on new Solved; recycle feed revenue into bounties; ledger to HCS
//   npx tsx underwriter/loop.ts --headline "..."   assess a headline and publish the decision (decline-reprice unless a rung was solved)
//   npx tsx underwriter/loop.ts --buy-news         buy one fact from another team's agent (praeco, x402 on Hedera), assess it, publish
//   npx tsx underwriter/loop.ts --watch --for 280  watch for 280 s, then exit (used by the GitHub Actions schedule)
//   add --force to publish a fresh pricing report even with no change
import { readLadder } from "./ladder.ts";
import { assessLadder } from "./model.ts";
import { classify, decide } from "./assess.ts";
import { buildReport, latestReport, publishReport } from "./report.ts";
import { fundNextRung, pendingFeedRevenue } from "./fund.ts";
import { publishLedgerSummary } from "./ledger.ts";
import { buyNews, type BoughtHeadline } from "./news.ts";

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const val = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };

function solvedSet(rungs: any[]) { return rungs.filter((r) => r.solvedAt && r.solvedAt > 0).map((r) => r.rungId as number); }

export async function pass(opts: { headline?: string; bought?: BoughtHeadline; force?: boolean } = {}) {
  if (opts.bought) opts.headline = opts.bought.text;
  const state = await readLadder();
  const assessment = assessLadder(state.rungs);
  const last = latestReport();
  const prevSolved: number[] = last?.ladder?.rungs ? last.ladder.rungs.filter((r: any[]) => r[3] === "s").map((r: any[]) => r[0]) : [];
  const nowSolved = solvedSet(state.rungs);
  const newSolves = last ? nowSolved.filter((id) => !prevSolved.includes(id)) : [];
  const ladderChanged = !last || last.ladder?.stateHash !== state.stateHash;
  let cls = null;
  if (opts.headline) cls = await classify(opts.headline);
  let { decision, reason } = decide({ newSolves, assessment, headline: opts.headline, cls });
  if (!last && !opts.headline) { decision = "reprice"; reason = `Initial pricing report: ${state.rungs.length} rungs read from the Ladder contract, ${nowSolved.length} solved on-chain, frontier ${assessment.frontierBits} bits.`; }
  if (!opts.headline && !opts.force && decision === "hold" && !ladderChanged) return { decision, reason, published: false };
  const report = await buildReport({ state, assessment, decision, reason, headlines: opts.bought ? [{ text: opts.bought.text, source: opts.bought.source, url: opts.bought.url, paymentTx: opts.bought.paymentTx }] : opts.headline ? [opts.headline] : [], cls, prevReportHash: last?.reportHash ?? null });
  const out = await publishReport(report);
  console.log(JSON.stringify({ decision, reason, reportHash: out.reportHash, hcs: out.hcs, classifier: cls?.classifier }, null, 2));
  return out;
}

async function watch(forSeconds?: number) {
  const until = forSeconds ? Date.now() + forSeconds * 1000 : Infinity;
  console.log(`underwriter watching ladder every 15 s${forSeconds ? ` for ${forSeconds} s` : ""}`);
  // A scheduled run lasts a few minutes, so publish the ledger summary about once an hour instead of every 40 ticks.
  if (forSeconds && new Date().getUTCMinutes() < 5) await publishLedgerSummary({}).catch((e) => console.error("ledger summary error:", e?.message ?? e));
  let ticks = 0;
  while (Date.now() < until) {
    try {
      await pass();
      const pend = await pendingFeedRevenue();
      if (pend.total > 0) {
        const f = await fundNextRung();
        console.log("revenue buys evidence:", JSON.stringify(f));
        if ((f as any).txHash) await publishLedgerSummary({ topUp: f });
      }
      if (!forSeconds && ++ticks % 40 === 0) await publishLedgerSummary({});
    } catch (e: any) { console.error("tick error:", e?.message ?? e); }
    if (Date.now() + 15_000 >= until) break;
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

if (process.argv[1]?.endsWith("loop.ts")) {
  if (flag("--watch")) watch(val("--for") ? Number(val("--for")) : undefined).then(() => { if (val("--for")) process.exit(0); });
  else if (flag("--buy-news")) buyNews(val("--buy-news")?.startsWith("--") ? undefined : val("--buy-news")).then((b) => { console.log("bought input:", JSON.stringify({ text: b.text, source: b.source, paymentTx: b.paymentTx, hashscan: b.hashscan, tinybar: b.amountTinybar })); return pass({ bought: b, force: true }); }).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
  else pass({ headline: val("--headline"), force: flag("--force") }).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
