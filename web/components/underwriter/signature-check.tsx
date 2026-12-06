"use client";

import { BadgeCheck, CircleAlert, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { short } from "@/lib/format";
import { verifyReport, type PublicReport } from "@/lib/reports";
import { Pill } from "../ui/pill";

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

  if (state === "checking") {
    return <Pill compact={compact}><Loader2 className="size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" /> Checking signature…</Pill>;
  }
  if (state === "valid") {
    return (
      <Pill tone="verified" compact={compact}>
        <BadgeCheck className="size-3.5 shrink-0" aria-hidden="true" /> Signature verified
        {compact ? null : <span className="font-mono">{short(report.signer ?? "")}</span>}
      </Pill>
    );
  }
  return (
    <Pill tone={state === "invalid" ? "broken" : "neutral"} compact={compact}>
      <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
      {state === "unsigned" ? "Unsigned" : "Signature mismatch"}
    </Pill>
  );
}
