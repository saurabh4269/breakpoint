import { deployment, GITHUB_URL, hashscan, topic } from "@/lib/config";
import { ExtLink } from "./ui/ext-link";

export function Footer() {
  const hasBls = !!deployment?.rungs.some((r) => r.b === 4);
  return (
    <footer className="mt-8 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <h2 className="text-[15px] font-semibold">What this is, and what it is not</h2>
          <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-ink-2">
            The rungs are small curves with the same equation as secp256k1, BN254{hasBls ? " and BLS12-381" : ""}. They measure compute and algorithms.
            Nothing here says a real curve is broken. Testnet only. Break Cover is a testnet parametric quote, not insurance.
          </p>
          <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-ink-3">
            {hasBls
              ? "Curves of the form y² = x³ + 4 always have a point of order 3, so the BLS12-381-shaped rung uses a prime-order subgroup (cofactor 3). "
              : ""}
            The rungs share the equation shape only. Pairing-friendliness is not reproduced.
          </p>
        </div>
        <div>
          <h2 className="text-[15px] font-semibold">Verify it yourself</h2>
          <ul className="mt-3 space-y-2 text-[14px]">
            <li>Open any rung for its parameters and a 30-line Python check.</li>
            <li>
              <ExtLink href={`${GITHUB_URL}/tree/main/curves`}>Rerun the curve generator</ExtLink>
            </li>
            {deployment ? (
              <li>
                <ExtLink href={hashscan.contract(deployment.address)}>Ladder contract on HashScan</ExtLink>
              </li>
            ) : null}
            {topic ? (
              <li>
                <ExtLink href={hashscan.topic(topic.topicId)}>Every report on HCS topic {topic.topicId}</ExtLink>
              </li>
            ) : null}
          </ul>
        </div>
        <div>
          <h2 className="text-[15px] font-semibold">Prior art</h2>
          <ul className="mt-3 space-y-2 text-[14px] text-ink-2">
            <li>QCAP</li>
            <li>Project Eleven Q-Day Prize</li>
            <li>The bitcoindev weak-quantum-bounty thread</li>
          </ul>
          <p className="mt-6 text-[12px] text-ink-3">Built at ETHGlobal Agentic Markets, December 2026.</p>
        </div>
      </div>
    </footer>
  );
}
