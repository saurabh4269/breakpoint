// Minimal Ladder ABI from docs/SPEC.md §3 (used when contracts/abi/Ladder.json is absent).
export const LADDER_ABI = [
  { type: "function", name: "rungCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function", name: "getRung", stateMutability: "view", inputs: [{ name: "rungId", type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "p", type: "uint256" }, { name: "n", type: "uint256" }, { name: "b", type: "uint256" },
      { name: "gx", type: "uint256" }, { name: "gy", type: "uint256" }, { name: "qx", type: "uint256" }, { name: "qy", type: "uint256" },
      { name: "bounty", type: "uint256" }, { name: "openedAt", type: "uint64" }, { name: "solvedAt", type: "uint64" },
      { name: "solver", type: "address" }, { name: "k", type: "uint256" },
    ] }],
  },
  { type: "function", name: "fund", stateMutability: "payable", inputs: [{ name: "rungId", type: "uint256" }], outputs: [] },
  { type: "event", name: "Solved", inputs: [
    { name: "rungId", type: "uint256", indexed: true }, { name: "solver", type: "address", indexed: true },
    { name: "k", type: "uint256", indexed: false }, { name: "bounty", type: "uint256", indexed: false }, { name: "secondsOpen", type: "uint64", indexed: false },
  ] },
  { type: "event", name: "Funded", inputs: [
    { name: "rungId", type: "uint256", indexed: true }, { name: "from", type: "address", indexed: true },
    { name: "amount", type: "uint256", indexed: false }, { name: "total", type: "uint256", indexed: false },
  ] },
] as const;
