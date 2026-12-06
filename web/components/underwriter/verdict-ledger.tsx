"use client";

import { useEffect, useState } from "react";
import type { Hex } from "viem";
import { verifyReport } from "@/lib/reports";

type Tone = "good" | "changed" | "held" | "bad";

interface Line {
  area: string;
  mark: string;
  tone: Tone;
  why: string;
}

const toneColor: Record<Tone, string> = {
  good: "var(--verified)",
  changed: "var(--broken)",
  bad: "var(--broken)",
  held: "var(--ink)",
};

/** Verdict ledger: one ruled row per check, built only from fields the report carries. */
export function VerdictLedger({
  decision,
  frontierBits,
  reportHash,
  signer,
  signature,
}: {
  decision?: string;
  frontierBits?: number;
  reportHash?: Hex;
  signer?: Hex;
  signature?: Hex;
}) {
  const sig = useSignatureState(reportHash, signer, signature);
  const reprice = decision === "reprice";
  const declined = decision === "decline-reprice";
  const bits = typeof frontierBits === "number" && frontierBits > 0 ? frontierBits : undefined;

  const lines: Line[] = [];
  if (reprice) {
    lines.push({
      area: "Ladder",
      mark: "Changed",
      tone: "changed",
      why: bits ? `Ladder changed: frontier now ${bits} bits` : "Ladder changed on a verified k·G = Q solve",
    });
    lines.push({ area: "Price", mark: "Repriced", tone: "changed", why: "Repriced on a verified solve" });
  } else if (decision) {
    lines.push({
      area: "Ladder",
      mark: "Good",
      tone: "good",
      why: bits ? `Frontier still ${bits} bits, no new k·G = Q` : "No new k·G = Q on the ladder",
    });
    lines.push({
      area: "Evidence",
      mark: "Good",
      tone: "good",
      why: declined ? "Headline is an unverified rumour, not a solve" : "No new on-chain solve",
    });
    lines.push({ area: "Price", mark: "Held", tone: "held", why: "Quotes move only when the ladder changes" });
  }
  lines.push(
    sig === "valid"
      ? { area: "Signature", mark: "Good", tone: "good", why: "EIP-191 signature verified in the browser" }
      : sig === "invalid"
        ? { area: "Signature", mark: "Mismatch", tone: "bad", why: "EIP-191 signature did not match the signer" }
        : sig === "unsigned"
          ? { area: "Signature", mark: "Unsigned", tone: "held", why: "This report carries no EIP-191 signature" }
          : { area: "Signature", mark: "Checking", tone: "held", why: "Checking the EIP-191 signature in the browser" },
  );

  return (
    <ul className="m-0 list-none border-t border-line p-0">
      {lines.map((l) => (
        <li
          key={l.area}
          className="grid grid-cols-[88px_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1 border-b border-line px-1 py-[11px] sm:grid-cols-[92px_96px_minmax(0,1fr)]"
        >
          <span className="text-[15px] font-[650] text-ink">{l.area}</span>
          <span
            className="inline-flex items-center gap-2 whitespace-nowrap font-mono text-[12.5px] font-medium"
            style={{ color: toneColor[l.tone] }}
          >
            <span aria-hidden="true" className="inline-block size-[11px] flex-none" style={{ background: toneColor[l.tone] }} />
            {l.mark}
          </span>
          <span className="col-span-2 text-[14px] leading-[1.45] text-ink-3 sm:col-span-1">{l.why}</span>
        </li>
      ))}
    </ul>
  );
}

function useSignatureState(reportHash?: Hex, signer?: Hex, signature?: Hex) {
  const [state, setState] = useState<"checking" | "valid" | "invalid" | "unsigned">("checking");
  useEffect(() => {
    let live = true;
    if (!signature) {
      Promise.resolve().then(() => live && setState("unsigned"));
    } else {
      Promise.resolve().then(() => live && setState("checking"));
      verifyReport({ reportHash, signer, signature }).then((ok) => live && setState(ok ? "valid" : "invalid"));
    }
    return () => {
      live = false;
    };
  }, [reportHash, signer, signature]);
  return state;
}
