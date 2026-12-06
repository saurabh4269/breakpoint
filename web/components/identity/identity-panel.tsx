"use client";

import { BadgeCheck, CircleAlert, Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPublicClient, defineChain, hexToString, http, parseAbi } from "viem";
import { sepolia } from "viem/chains";
import identity from "@/lib/generated/identity.json";
import { Card, CardHeader } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

type Agent = (typeof identity.agents)[number];
type Live = { state: "checking" } | { state: "done"; ensOk: boolean; uriOk: boolean; ensBackOk: boolean } | { state: "error" };

const HASHSCAN = "https://hashscan.io/testnet";
const hedera = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: ["https://testnet.hashio.io/api"] } },
});
const registryAbi = parseAbi([
  "function tokenURI(uint256) view returns (string)",
  "function getMetadata(uint256 agentId, string metadataKey) view returns (bytes)",
]);
const short = (h: string, a = 6, b = 4) => (h.length > a + b + 2 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);

/** Re-runs the ENSIP-25 two-way check in the browser: Hedera registry entry <-> ENS text record. */
async function check(a: Agent): Promise<Live> {
  try {
    const hc = createPublicClient({ chain: hedera, transport: http() });
    const ec = createPublicClient({ chain: sepolia, transport: http("https://ethereum-sepolia-rpc.publicnode.com") });
    const id = BigInt(a.agentId);
    const reg = identity.registry as `0x${string}`;
    const [uri, ensBytes] = await Promise.all([
      hc.readContract({ address: reg, abi: registryAbi, functionName: "tokenURI", args: [id] }),
      hc.readContract({ address: reg, abi: registryAbi, functionName: "getMetadata", args: [id, "ens"] }),
    ]);
    const claimed = hexToString(ensBytes);
    const text = await ec.getEnsText({ name: claimed, key: a.ensip25.key });
    return { state: "done", ensOk: !!text, uriOk: uri === a.agentURI, ensBackOk: claimed === a.ens };
  } catch {
    return { state: "error" };
  }
}

export function IdentityPanel() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="ERC-8004 Identity Registry on Hedera testnet"
          right={<Pill>ENSIP-25 linked</Pill>}
        />
        <dl className="grid gap-x-6 gap-y-2 px-5 py-4 text-[12.5px] sm:grid-cols-2">
          <Row k="registry">
            <ExtLink href={identity.registryUrl} mono className="text-[12px]">
              {short(identity.registry, 10, 6)}
            </ExtLink>
          </Row>
          <Row k="deploy tx">
            <ExtLink href={identity.deployTxUrl} mono className="text-[12px]">
              {short(identity.deployTx, 10, 6)}
            </ExtLink>
          </Row>
          <Row k="agentRegistry">
            <span className="font-mono text-ink" title={identity.agentRegistry}>
              eip155:296:{short(identity.registry)}
            </span>
          </Row>
          {identity.reputationUrl && identity.reputation ? (
            <Row k="reputation">
              <ExtLink href={identity.reputationUrl} mono className="text-[12px]">
                {short(identity.reputation, 10, 6)}
              </ExtLink>
            </Row>
          ) : null}
          <Row k="ERC-7930">
            <span className="truncate font-mono text-ink" title={identity.registry7930}>
              {short(identity.registry7930, 18, 6)}
            </span>
          </Row>
        </dl>
      </Card>
      <p className="px-1 text-[12px] leading-relaxed text-ink-3">{identity.feedbackNote}</p>
      <div className="grid gap-4 lg:grid-cols-3">
        {identity.agents.map((a) => (
          <AgentIdentity key={a.name} a={a} />
        ))}
      </div>
    </div>
  );
}

function AgentIdentity({ a }: { a: Agent }) {
  const [live, setLive] = useState<Live>({ state: "checking" });
  useEffect(() => {
    let on = true;
    check(a).then((r) => on && setLive(r));
    return () => {
      on = false;
    };
  }, [a]);

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-[var(--shadow-raised)]">
      <div className="flex items-start justify-between gap-3">
        <a href={a.ensAppUrl} target="_blank" rel="noreferrer" className="block min-w-0 break-all font-mono text-[13px] font-medium hover:underline">
          {a.ens}
        </a>
        <span className="shrink-0 rounded-lg border border-line bg-bg px-2 py-1 font-mono text-[12px] text-ink-2">#{a.agentId}</span>
      </div>
      <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px]">
        <Row k="agentId">
          <ExtLink href={a.registerTxUrl} mono className="text-[12px]">
            {a.agentId} · register tx
          </ExtLink>
        </Row>
        <Row k="NFT owner">
          <ExtLink href={`${HASHSCAN}/account/${a.hederaAccount}`} mono className="text-[12px]">
            {short(a.owner)}
          </ExtLink>
        </Row>
        <Row k="agentURI">
          <ExtLink href={a.agentURI} mono className="text-[12px]">
            /agents/{a.name}.json
          </ExtLink>
        </Row>
        <Row k="ENS record">
          {a.ensip25.txUrl ? (
            <ExtLink href={a.ensip25.txUrl} mono className="text-[12px]">
              agent-registration[…][{a.agentId}]
            </ExtLink>
          ) : (
            <span className="font-mono text-ink">agent-registration[…][{a.agentId}]</span>
          )}
        </Row>
        {a.feedback.length ? (
          <Row k="feedback">
            <span className="inline-flex gap-1.5">
              {a.feedback.map((f) => (
                <ExtLink key={f.tx} href={f.txUrl} mono className="text-[12px]">
                  {f.bits}-bit
                </ExtLink>
              ))}
            </span>
          </Row>
        ) : null}
        {a.hcs14 ? (
          <Row k="HCS-14">
            <span className="truncate font-mono text-ink" title={a.hcs14}>
              {short(a.hcs14, 16, 4)}
            </span>
          </Row>
        ) : null}
      </dl>
      <div className="mt-4 border-t border-line pt-3">
        <TwoWay live={live} a={a} />
      </div>
    </div>
  );
}

function TwoWay({ live, a }: { live: Live; a: Agent }) {
  if (live.state === "checking")
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3">
        <Loader2 className="size-3.5 animate-spin" /> Checking Hedera and ENS…
      </span>
    );
  const ok = live.state === "done" ? live.ensOk && live.uriOk && live.ensBackOk : a.check.registryToEns && a.check.ensAddrMatchesOwner;
  return (
    <div className="space-y-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-medium ${
          ok ? "border-[#bfe5d0] bg-verified-soft text-verified" : "border-[#f9c9bb] bg-broken-soft text-broken"
        }`}
      >
        {ok ? <BadgeCheck className="size-4" /> : <CircleAlert className="size-4" />}
        {ok ? "Two-way check passed" : "Two-way check failed"}
        {live.state === "error" ? <span className="font-normal"> · last run</span> : null}
      </span>
      <p className="text-[12px] leading-relaxed text-ink-3">
        ENS text <span className="font-mono">agent-registration</span> on {a.ens} points to registry entry #{a.agentId}; the
        registry&apos;s agentURI and <span className="font-mono">ens</span> metadata point back to {a.ens}.
      </p>
    </div>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 justify-between gap-3">
      <dt className="shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </div>
  );
}
