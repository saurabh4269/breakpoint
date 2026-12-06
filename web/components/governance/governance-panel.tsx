import { Check, ShieldX } from "lucide-react";
import { short } from "@/lib/format";
import governance from "@/lib/generated/governance.json";
import { Card, CardHeader } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

const { account, allowed, network, policy, rejected, roles } = governance;

const roleDetails = [
  { title: "Owner", wallet: roles.owner, detail: "Signs transfers and policy changes." },
  { title: "Broadcaster", wallet: roles.broadcaster, detail: "Submits signed actions." },
  { title: "Recovery", wallet: roles.recovery, detail: "Can take ownership in an emergency." },
];

export function GovernancePanel() {
  return (
    <Card>
      <CardHeader title="Bloxchain governed account" right={<Pill>{network}</Pill>} />
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ExtLink href={account.etherscan} mono title={account.address}>Treasury {short(account.address, 10, 6)}</ExtLink>
          <p className="text-[13px] text-ink-2">
            The owner signs each recipient. The policy allows <code className="font-mono">{policy.function}</code>{" "}
            on <ExtLink href={policy.target.etherscan}>{policy.target.name}</ExtLink>.
          </p>
        </div>

        <dl className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {roleDetails.map(({ title, wallet, detail }) => (
            <div key={title} className="min-w-0 rounded-xl border border-line bg-bg p-3">
              <dt className="text-[13px] font-semibold">{title}</dt>
              <dd className="mt-0.5">
                <ExtLink href={wallet.etherscan} mono title={wallet.address}>{short(wallet.address, 10, 6)}</ExtLink>
              </dd>
              <dd className="mt-1 text-[12px] leading-snug text-ink-3">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12px] text-ink-3">
          Delayed execution uses a <span className="font-mono">{policy.timeLockPeriodSeconds / 3600}</span>-hour timelock. The single-signature transfer executes immediately.
        </p>
      </div>

      <div className="grid divide-y divide-line border-t border-line md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <h4>
            <Pill tone="verified"><Check aria-hidden="true" className="size-3.5 shrink-0" /> Transfer allowed</Pill>
          </h4>
          <p className="mt-2.5 text-[14px] text-ink-2">
            The custodian sent <span className="font-mono">{allowed.amount}</span> {policy.target.name} to its{" "}
            <ExtLink href={allowed.recipient.etherscan}>hedge wallet</ExtLink>. The token contract recorded the transfer.
          </p>
          <ExtLink className="mt-2.5" href={allowed.etherscan} mono title={allowed.tx}>{short(allowed.tx, 10, 6)}</ExtLink>
        </div>

        <div className="min-w-0 px-4 py-4 sm:px-5">
          <h4>
            <Pill tone="broken"><ShieldX aria-hidden="true" className="size-3.5 shrink-0" /> Transfer blocked</Pill>
          </h4>
          <blockquote className="mt-2.5 text-[13px] text-ink-2">“{rejected.rumour}”</blockquote>
          <p className="mt-1.5 text-[14px] text-ink-2">
            <ExtLink href={rejected.target.etherscan}>{rejected.target.name}</ExtLink> was outside the allowlist.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <ExtLink href={rejected.etherscan} mono title={rejected.tx}>{short(rejected.tx, 10, 6)}</ExtLink>
            <code className="font-mono text-[11px] text-broken">{rejected.error.name}</code>
          </div>
        </div>
      </div>
    </Card>
  );
}
