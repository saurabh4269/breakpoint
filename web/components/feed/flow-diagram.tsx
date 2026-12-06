const NODES = [
  { x: 90, label: "Buyers", sub: "agents, funds, desks" },
  { x: 290, label: "Underwriter", sub: "signs the feed" },
  { x: 490, label: "Bounties", sub: "on the Ladder" },
  { x: 690, label: "Solvers", sub: "break rungs" },
];

const EDGES = [
  { from: 0, to: 1, label: "pay 0.1 HBAR · x402" },
  { from: 1, to: 2, label: "tops up" },
  { from: 2, to: 3, label: "pays out" },
];

/** The money loop: revenue buys evidence, evidence makes the feed worth buying. */
export function FlowDiagram() {
  return (
    <svg viewBox="0 0 780 210" className="h-auto w-full" role="img" aria-label="Buyers pay the underwriter, who funds bounties, which pay solvers, whose evidence feeds the report buyers pay for">
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L8 4 L0 8 z" fill="#0B0B0C" />
        </marker>
        <marker id="arrow-accent" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L8 4 L0 8 z" fill="#F04A23" />
        </marker>
      </defs>
      {EDGES.map((e) => {
        const x1 = NODES[e.from].x + 66;
        const x2 = NODES[e.to].x - 70;
        return (
          <g key={e.label}>
            <line x1={x1} y1={70} x2={x2} y2={70} stroke="#0B0B0C" strokeWidth="1.25" className="flow-line" markerEnd="url(#arrow)" />
            <text x={(x1 + x2) / 2} y={58} textAnchor="middle" fontSize="11" fill="#4A4A50">
              {e.label}
            </text>
          </g>
        );
      })}
      <path
        d={`M ${NODES[3].x} 100 V 160 Q ${NODES[3].x} 172 ${NODES[3].x - 12} 172 H ${NODES[0].x + 12} Q ${NODES[0].x} 172 ${NODES[0].x} 160 V 104`}
        fill="none"
        stroke="#F04A23"
        strokeWidth="1.25"
        className="flow-line"
        markerEnd="url(#arrow-accent)"
      />
      <rect x={NODES[1].x + 10} y={161} width={380} height={22} rx={11} fill="#FAFAF9" />
      <text x={(NODES[0].x + NODES[3].x) / 2} y={176} textAnchor="middle" fontSize="11.5" fill="#F04A23" fontWeight="500">
        solved rungs become on-chain evidence in the next signed report
      </text>
      {NODES.map((n) => (
        <g key={n.label}>
          <rect x={n.x - 66} y={42} width={132} height={56} rx={14} fill="#FFFFFF" stroke="#D9D9D5" />
          <text x={n.x} y={66} textAnchor="middle" fontSize="13.5" fontWeight="600" fill="#0B0B0C">
            {n.label}
          </text>
          <text x={n.x} y={84} textAnchor="middle" fontSize="11" fill="#8A8A90">
            {n.sub}
          </text>
        </g>
      ))}
    </svg>
  );
}
