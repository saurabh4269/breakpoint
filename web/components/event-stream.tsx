"use client";

import { AnimatePresence, motion } from "framer-motion";
import { hashscan, walletName } from "@/lib/config";
import { clock, hbar } from "@/lib/format";
import { useReports } from "@/lib/reports";
import { useLadder } from "./ladder-provider";
import { decisionLabel } from "./underwriter/decision-badge";
import { Card, CardHeader, Empty } from "./ui/card";
import { ExtLink } from "./ui/ext-link";
import { LiveDot } from "./ui/pill";

interface Item {
  key: string;
  ts: number;
  kind: "Solved" | "Committed" | "Funded" | "RungAdded" | "Report";
  text: string;
  href?: string;
  link: string;
}

const DOT: Record<Item["kind"], string> = {
  Solved: "bg-broken",
  Committed: "bg-ink",
  Funded: "bg-verified",
  RungAdded: "bg-ink-3",
  Report: "bg-[#5b6cff]",
};

export function EventStream() {
  const { events, rungs, deployed } = useLadder();
  const { data: reports } = useReports();
  const bits = (id: number) => rungs?.find((r) => r.rungId === id)?.bits;

  const items: Item[] = [
    ...(events ?? []).map((e): Item => {
      const who = walletName(e.args.solver as string) ?? walletName(e.args.from as string) ?? "someone";
      const rung = bits(e.rungId) ? `${bits(e.rungId)}-bit rung` : `rung #${e.rungId}`;
      const text =
        e.name === "Solved"
          ? `${who} broke the ${rung} and was paid ${hbar(e.args.bounty as bigint)} HBAR`
          : e.name === "Committed"
            ? `${who} committed a hidden answer for the ${rung}`
            : e.name === "Funded"
              ? `${who} added ${hbar(e.args.amount as bigint)} HBAR to the ${rung}`
              : `${rung} added to the ladder`;
      return { key: `${e.txHash}-${e.name}-${e.rungId}`, ts: e.ts, kind: e.name, text, href: hashscan.tx(e.txHash), link: e.txHash.slice(0, 8) };
    }),
    ...(reports ?? []).map(
      (r, i): Item => ({
        key: `r-${r.sequence ?? i}`,
        ts: tsOf(r.ts),
        kind: "Report",
        text: `Underwriter report: ${decisionLabel(r.decision).toLowerCase()}`,
        href: r.hashscan,
        link: r.sequence !== undefined ? `HCS #${r.sequence}` : "HCS",
      }),
    ),
  ]
    .filter((x) => x.ts > 0)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 30);

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <LiveDot /> Live events
          </span>
        }
        right={<span className="text-[11.5px] text-ink-3">Ladder logs from the mirror node and HCS messages · every 10 s</span>}
      />
      {items.length === 0 ? (
        <Empty>{deployed ? "Waiting for the first event…" : "Events appear once the ladder is deployed."}</Empty>
      ) : (
        <ul className="max-h-[420px] overflow-y-auto">
          <AnimatePresence initial={false}>
            {items.map((it) => (
              <motion.li
                key={it.key}
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 border-b border-line px-5 py-2.5 text-[13px] last:border-b-0"
              >
                <span className="w-[92px] shrink-0 font-mono text-[11.5px] text-ink-3">{clock(it.ts)}</span>
                <span className={`size-1.5 shrink-0 rounded-full ${DOT[it.kind]}`} />
                <span className="w-20 shrink-0 font-mono text-[11.5px] text-ink-2">{it.kind === "RungAdded" ? "Added" : it.kind}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{it.text}</span>
                {it.href ? (
                  <ExtLink href={it.href} mono className="hidden shrink-0 text-[11.5px] sm:inline-flex">
                    {it.link}
                  </ExtLink>
                ) : null}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Card>
  );
}

function tsOf(ts: string | undefined): number {
  if (!ts) return 0;
  const n = Number(ts);
  if (Number.isFinite(n)) return Math.floor(n);
  const d = Date.parse(ts);
  return Number.isNaN(d) ? 0 : Math.floor(d / 1000);
}
