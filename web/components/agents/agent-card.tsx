import type { ResolvedAgent } from "@/lib/ens";
import { hashscan } from "@/lib/config";
import { short } from "@/lib/format";
import { ExtLink } from "../ui/ext-link";

const ROLE: Record<ResolvedAgent["role"], string> = {
  underwriter: "Prices risk, sells the feed",
  solver: "Breaks rungs for bounties",
  contract: "Holds the bounties",
  fleet: "Fleet",
  agent: "Agent",
};

const SHOWN = ["agent-endpoint[x402]", "url", "com.hedera.account", "com.hedera.contract", "hcs-topic", "ladder-contract"] as const;

export function AgentCard({ agent }: { agent: ResolvedAgent }) {
  const hedera = agent.records["com.hedera.account"] ?? agent.records["com.hedera.contract"];
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-[var(--shadow-raised)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <a href={agent.ensAppUrl} target="_blank" rel="noreferrer" className="block break-words font-mono text-[13px] font-medium hover:underline">
            {agent.name.split(".")[0]}
            <wbr />
            {agent.name.slice(agent.name.indexOf(".")) === agent.name ? "" : agent.name.slice(agent.name.indexOf("."))}
          </a>
          <div className="mt-0.5 text-[12.5px] text-ink-3">{ROLE[agent.role]}</div>
        </div>
        <RoleGlyph role={agent.role} />
      </div>
      {agent.records["agent-context"] ? (
        <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-ink-2">{plain(agent.records["agent-context"])}</p>
      ) : null}
      <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px]">
        <Rec k="addr" v={agent.address ? short(agent.address, 8, 6) : null} />
        {hedera ? (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">hedera</dt>
            <dd>
              <ExtLink href={hashscan.account(hedera)} mono className="text-[12px]">
                {hedera}
              </ExtLink>
            </dd>
          </div>
        ) : null}
        {SHOWN.filter((k) => k !== "com.hedera.account" && k !== "com.hedera.contract").map((k) => (
          <Rec key={k} k={k} v={agent.records[k] ? clip(agent.records[k]!) : null} />
        ))}
      </dl>
    </div>
  );
}

function Rec({ k, v }: { k: string; v: string | null }) {
  if (!v) return null;
  return (
    <div className="flex justify-between gap-3">
      <dt className="shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 truncate font-mono text-ink" title={v}>
        {v}
      </dd>
    </div>
  );
}

function clip(v: string): string {
  const caip = v.match(/^eip155:(\d+):(0x[0-9a-fA-F]{40})$/);
  if (caip) return `eip155:${caip[1]}:${short(caip[2])}`;
  return v.replace(/^https?:\/\//, "");
}

function RoleGlyph({ role }: { role: ResolvedAgent["role"] }) {
  const color = role === "solver" ? "#F04A23" : role === "underwriter" ? "#15935A" : "#0B0B0C";
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-bg">
      <span className="size-2 rounded-full" style={{ background: color }} />
    </span>
  );
}

/** The agent-context record is Markdown; show its prose without the heading. */
function plain(md: string): string {
  return md
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join(" ")
    .replace(/[*_`]/g, "")
    .trim();
}
