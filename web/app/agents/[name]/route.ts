// ERC-8004 agent registration files, served at /agents/<name>.json. Each agent's on-chain agentURI in the
// Hedera testnet IdentityRegistry points here. Built from web/lib/generated/identity.json (written by
// identity/scripts/verify.mjs), following the EIP-8004 registration-v1 schema.
import identity from "@/lib/generated/identity.json";

type Agent = (typeof identity.agents)[number];

export function generateStaticParams() {
  return identity.agents.map((a) => ({ name: `${a.name}.json` }));
}

function registrationFile(a: Agent) {
  const services: Record<string, unknown>[] = [
    { name: "web", endpoint: identity.site },
    { name: "ENS", endpoint: a.ens, version: "v1" },
  ];
  if (a.a2a) services.push({ name: "A2A", endpoint: a.a2a, version: "0.3.0" });
  if (a.x402) services.push({ name: "x402", endpoint: a.x402, network: "hedera:testnet", price: "0.1 HBAR" });
  services.push({ name: "agentWallet", endpoint: `eip155:296:${a.owner}` });
  services.push({ name: "hedera", endpoint: `hedera:testnet:${a.hederaAccount}` });
  if (a.hcs14) services.push({ name: "HCS-14", endpoint: a.hcs14 });
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: a.ens,
    description: a.description,
    image: `${identity.site}/icon.svg`,
    services,
    x402Support: Boolean(a.x402),
    active: true,
    registrations: [{ agentId: a.agentId, agentRegistry: identity.agentRegistry }],
    // Reputation: ERC-8004 ReputationRegistry on the same chain (identity.reputation).
    supportedTrust: identity.reputation ? ["reputation"] : [],
  };
}

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const a = identity.agents.find((x) => `${x.name}.json` === name || x.name === name);
  if (!a) return Response.json({ error: "unknown agent" }, { status: 404 });
  return Response.json(registrationFile(a), {
    headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
  });
}
