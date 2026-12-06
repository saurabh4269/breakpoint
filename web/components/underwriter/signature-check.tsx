"use client";

import { BadgeCheck, CircleAlert, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { short } from "@/lib/format";
import { verifyReport, type PublicReport } from "@/lib/reports";

/** Verifies the EIP-191 signature over reportHash in this browser with viem. */
export function SignatureCheck({ report, compact = false }: { report: PublicReport; compact?: boolean }) {
  const [state, setState] = useState<"checking" | "valid" | "invalid" | "unsigned">("checking");

  useEffect(() => {
    let live = true;
    if (!report.signature) {
      Promise.resolve().then(() => live && setState("unsigned"));
    } else {
      verifyReport(report).then((ok) => live && setState(ok ? "valid" : "invalid"));
    }
    return () => {
      live = false;
    };
  }, [report]);

  if (state === "checking")
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3">
        <Loader2 className="size-3.5 animate-spin" /> Checking signature…
      </span>
    );
  if (state === "valid")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bfe5d0] bg-verified-soft px-2.5 py-1 text-[12.5px] font-medium text-verified">
        <BadgeCheck className="size-4" />
        Signature valid{compact ? "" : <span className="font-normal"> · signer <span className="font-mono">{short(report.signer ?? "")}</span></span>}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f9c9bb] bg-broken-soft px-2.5 py-1 text-[12.5px] font-medium text-broken">
      <CircleAlert className="size-4" />
      {state === "unsigned" ? "Unsigned" : "Signature does not match"}
    </span>
  );
}
