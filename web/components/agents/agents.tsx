"use client";

import { Loader2 } from "lucide-react";
import { Card, Empty } from "../ui/card";
import { LiveDot } from "../ui/pill";
import { AgentCard } from "./agent-card";
import { NameToPurchase } from "./name-to-purchase";
import { useFleet } from "./use-fleet";

export function Agents() {
  const { fleet, ms, error } = useFleet();
  const underwriter = fleet?.members.find((m) => m.role === "underwriter");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
        {fleet ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-[#bfe5d0] bg-verified-soft px-3 py-1 font-medium text-verified">
            <LiveDot /> Resolved live from ENS Sepolia
            <span className="font-mono font-normal">· {ms} ms</span>
          </span>
        ) : error ? (
          <span className="text-ink-3">ENS lookup failed: {error}</span>
        ) : (
          <span className="inline-flex items-center gap-2 text-ink-3">
            <Loader2 className="size-3.5 animate-spin" /> Resolving names on ENS Sepolia…
          </span>
        )}
        {fleet ? (
          <span className="text-ink-3">
            The member list comes from the <span className="font-mono">agent-fleet</span> record on <span className="font-mono">{fleet.parent.name}</span>.
          </span>
        ) : null}
      </div>
      {underwriter ? <NameToPurchase underwriter={underwriter} /> : null}
      {fleet && fleet.members.length === 0 ? (
        <Card>
          <Empty>No agents listed on {fleet.parent.name} yet.</Empty>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
          {(fleet?.members ?? []).map((a) => (
            <AgentCard key={a.name} agent={a} />
          ))}
          {!fleet && !error
            ? Array.from({ length: 4 }, (_, i) => <div key={i} className="h-56 animate-pulse rounded-2xl border border-line bg-surface" />)
            : null}
        </div>
      )}
    </div>
  );
}
