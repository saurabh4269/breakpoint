"use client";

import { BadgeCheck, CircleAlert, Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPublicClient, defineChain, hexToString, http, parseAbi } from "viem";
import { sepolia } from "viem/chains";
import { short } from "@/lib/format";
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

/** Re-runs the ENSIP-25 two-way check in the browser: Hedera registry entry <-> ENS text record. */
async function check(a: Agent): Promise<Live> {
  try {
    const hc = createPublicClient({ chain: hedera, transport: http() });
    const ec = createPublicClient({ chain: sepolia, transport: http("https://ethereum-sepolia-rpc.publicnode.com", { batch: { batchSize: 50, wait: 16 } }) });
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
          title="ERC-8004 identity registry"
          right={<Pill>Hedera testnet · ENSIP-25</Pill>}
        />
        <dl className="grid gap-x-8 gap-y-2 px-4 py-4 text-[13px] sm:grid-cols-2 sm:px-5">
          <Row k="Registry">
            <ExtLink href={identity.registryUrl} mono title={identity.registry}>
              {short(identity.registry, 10, 6)}
            </ExtLink>
          </Row>
          <Row k="Deployment">
            <ExtLink href={identity.deployTxUrl} mono title={identity.deployTx}>
              {short(identity.deployTx, 10, 6)}
            </ExtLink>
          </Row>
          <Row k="Agent registry ID">
            <ExtLink href={identity.registryUrl} mono title={identity.agentRegistry}>
              {short(identity.agentRegistry, 16, 4)}
            </ExtLink>
          </Row>
          {identity.reputationUrl && identity.reputation ? (
            <Row k="Reputation registry">
              <ExtLink href={identity.reputationUrl} mono title={identity.reputation}>
                {short(identity.reputation, 10, 6)}
              </ExtLink>
            </Row>
          ) : null}
          <Row k="ERC-7930">
            <ExtLink href={identity.registryUrl} mono title={identity.registry7930}>
              {short(identity.registry7930, 18, 6)}
            </ExtLink>
          </Row>
        </dl>
        <p className="border-t border-line px-4 py-3 text-[12px] text-ink-3 sm:px-5">{identity.feedbackNote}</p>
      </Card>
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
    <Card className="flex flex-col">
      <CardHeader
        title={<ExtLink href={a.ensAppUrl} mono>{a.ens}</ExtLink>}
        right={<Pill compact className="font-mono">#{a.agentId}</Pill>}
      />
      <dl className="flex-1 space-y-2 px-4 py-3.5 text-[12px] sm:px-5">
        <Row k="Registration">
          <ExtLink href={a.registerTxUrl} mono>
            View transaction
          </ExtLink>
        </Row>
        <Row k="NFT owner">
          <ExtLink href={`${HASHSCAN}/account/${a.hederaAccount}`} mono className="text-[12px]">
            {short(a.owner)}
          </ExtLink>
        </Row>
        <Row k="Agent URI">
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
          <Row k="Feedback">
            <span className="inline-flex flex-wrap gap-x-2 gap-y-0.5">
              {a.feedback.map((f) => (
                <ExtLink key={f.tx} href={f.txUrl} mono title={f.tx}>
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
      <div className="border-t border-line px-4 py-3 sm:px-5">
        <TwoWay live={live} a={a} />
      </div>
    </Card>
  );
}

function TwoWay({ live, a }: { live: Live; a: Agent }) {
  if (live.state === "checking")
    return (
      <Pill><Loader2 className="size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" /> Checking Hedera and ENS…</Pill>
    );
  const ok = live.state === "done" ? live.ensOk && live.uriOk && live.ensBackOk : a.check.registryToEns && a.check.ensAddrMatchesOwner;
  return (
    <div className="space-y-1.5">
      <Pill tone={ok ? "verified" : "broken"}>
        {ok ? <BadgeCheck className="size-4 shrink-0" aria-hidden="true" /> : <CircleAlert className="size-4 shrink-0" aria-hidden="true" />}
        {ok ? "Two-way check passed" : "Two-way check failed"}
        {live.state === "error" ? <span className="font-normal">· last recorded run</span> : null}
      </Pill>
      <p className="text-[12px] leading-relaxed text-ink-3">
        Checks the ENS registration record and the Hedera registry’s URI and ENS metadata.
      </p>
    </div>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 justify-between gap-3">
      <dt className="shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 break-all text-right">{children}</dd>
    </div>
  );
}
