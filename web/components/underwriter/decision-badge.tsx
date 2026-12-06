import { Pill } from "../ui/pill";

const labels: Record<string, string> = {
  reprice: "Reprice",
  hold: "Hold",
  "decline-reprice": "Declined to reprice",
};

export function DecisionBadge({ decision }: { decision?: string }) {
  return <Pill tone={decision === "reprice" ? "broken" : "neutral"}>{decisionLabel(decision)}</Pill>;
}

export function decisionLabel(decision?: string): string {
  return labels[decision ?? ""] ?? decision ?? "Report";
}
