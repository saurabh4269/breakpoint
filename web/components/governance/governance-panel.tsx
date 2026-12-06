"use client";

import { Check, ShieldX } from "lucide-react";
import governance from "@/lib/generated/governance.json";
import { Card, CardHeader } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

const { account, allowed, network, policy, rejected, roles } = governance;

const roleDetails = [
  { title: "Owner", wallet: roles.owner, detail: "Signs transfers and policy changes." },
  { title: "Broadcaster", wallet: roles.broadcaster, detail: "The custodian agent submits signed actions." },
  { title: "Recovery", wallet: roles.recovery, detail: "Can take ownership in an emergency." },
];

function shortHex(value: string) {
  return `${value.slice(0, 10)}…${value.slice(-6)}`;
}

export function GovernancePanel() {
  return (
    <div className="grid gap-5">
      <Card raised>
        <CardHeader
          title={<h3>Bloxchain governed account</h3>}
          right={<span className="text-[11.5px] text-ink-3">{network}</span>}
        />
        <div className="p-5">
          <ExtLink href={account.etherscan} mono>
            <span className="break-all">{account.address}</span>
          </ExtLink>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {roleDetails.map(({ title, wallet, detail }) => (
              <div key={title} className="rounded-xl border border-line bg-bg p-3">
                <dt className="text-[13px] font-medium">{title}</dt>
                <dd>
                  <ExtLink href={wallet.etherscan} mono>
                    <span title={wallet.address}>{shortHex(wallet.address)}</span>
                  </ExtLink>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-3">{detail}</p>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[14px] leading-relaxed text-ink-2">
            The transfer policy allows <code className="font-mono text-[12.5px]">{policy.function}</code>{" "}
            on <ExtLink href={policy.target.etherscan}>{policy.target.name}</ExtLink>.
            The Owner signs the recipient into each transfer.
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
            The {policy.timeLockPeriodSeconds / 3600}-hour timelock applies to delayed execution.
            The one-signature path used below executes immediately.
          </p>
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card raised className="min-w-0 overflow-hidden">
          <div className="h-1 bg-verified" />
          <div className="p-5">
            <h3>
              <Pill tone="verified"><Check aria-hidden="true" className="size-3.5" />Allowed: {allowed.status}</Pill>
            </h3>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-2">
              The custodian sent {allowed.amount} {policy.target.name} to its{" "}
              <ExtLink href={allowed.recipient.etherscan}>hedge wallet</ExtLink>.
              The token contract emitted a matching transfer event.
            </p>
            <ExtLink className="mt-4" href={allowed.etherscan} mono>
              <span title={allowed.tx}>Tx {shortHex(allowed.tx)}</span>
            </ExtLink>
          </div>
        </Card>

        <Card raised className="min-w-0 overflow-hidden">
          <div className="h-1 bg-broken" />
          <div className="p-5">
            <h3>
              <Pill tone="broken"><ShieldX aria-hidden="true" className="size-3.5" />Rejected on-chain: {rejected.error.name}</Pill>
            </h3>
            <blockquote className="mt-3 text-[14px] leading-relaxed">“{rejected.rumour}”</blockquote>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
              Bloxchain blocked the migration attempt because{" "}
              <ExtLink href={rejected.target.etherscan}>{rejected.target.name}</ExtLink>,
              the stand-in for the claimed vault, is outside the allowlist.
            </p>
            <ExtLink className="mt-4" href={rejected.etherscan} mono>
              <span title={rejected.tx}>Tx {shortHex(rejected.tx)}</span>
            </ExtLink>
          </div>
        </Card>
      </div>
    </div>
  );
}
