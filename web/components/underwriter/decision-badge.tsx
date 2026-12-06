const map: Record<string, { label: string; tone: string }> = {
  reprice: { label: "Reprice", tone: "bg-broken text-white" },
  hold: { label: "Hold", tone: "bg-ink text-bg" },
  "decline-reprice": { label: "Declined to reprice", tone: "bg-ink text-bg" },
};

export function DecisionBadge({ decision }: { decision?: string }) {
  const d = map[decision ?? ""] ?? { label: decision ?? "Unknown", tone: "bg-sunken text-ink-2" };
  return <span className={`inline-flex h-7 items-center rounded-lg px-2.5 text-[13px] font-semibold ${d.tone}`}>{d.label}</span>;
}

export function decisionLabel(decision?: string): string {
  return map[decision ?? ""]?.label ?? decision ?? "Report";
}
