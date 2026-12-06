import { Agents } from "@/components/agents/agents";
import { IdentityPanel } from "@/components/identity/identity-panel";
import { CustodianPanel } from "@/components/custodian/custodian-panel";
import { GovernancePanel } from "@/components/governance/governance-panel";
import { TachiPanel } from "@/components/tachi/tachi-panel";
import { EventStream } from "@/components/event-stream";
import { FlowDiagram } from "@/components/feed/flow-diagram";
import { Ledger } from "@/components/feed/ledger";
import { PaymentRequired } from "@/components/feed/payment-required";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { Ladder } from "@/components/ladder/ladder";
import { LadderProvider } from "@/components/ladder-provider";
import { Section } from "@/components/ui/section";
import { QuotesCard } from "@/components/underwriter/quotes-card";
import { ReportCard } from "@/components/underwriter/report-card";
import { ReportHistory } from "@/components/underwriter/report-history";
import { RumourTest } from "@/components/underwriter/rumour-test";

export default function Home() {
  return (
    <LadderProvider>
      <Header />
      <main className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Hero />
        <Section
          id="ladder"
          index="01 · The ladder"
          title="Real bounties on keys nobody was given"
          lede="Each rung is a small elliptic curve with a public target point. Break it, reveal the key, and the contract pays you. The higher the rung, the more work it takes."
        >
          <Ladder />
        </Section>
        <Section
          id="underwriter"
          index="02 · The underwriter"
          title="An agent that prices on evidence"
          lede="The underwriter reads the ladder, signs a pricing report, and posts it to a public Hedera topic. Anyone can check the signature. Your browser just did."
        >
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] [&>*]:min-w-0">
            <ReportCard />
            <QuotesCard />
          </div>
          <div className="mt-5">
            <ReportHistory />
          </div>
        </Section>
        <Section
          id="rumour"
          index="03 · The rumour test"
          title="A headline alone never moves the price"
          lede="Paste any claim. The underwriter reads it, checks the ladder, and signs its answer. No broken rung, no repricing."
        >
          <RumourTest />
        </Section>
        <Section
          id="feed"
          index="04 · Buy the feed"
          title="Agents pay per call, over x402"
          lede="The signed feed costs 0.1 HBAR a call on Hedera testnet. Half of each sale tops up the next open bounty, so revenue pays for new evidence."
        >
          <div className="mb-5 rounded-2xl border border-line bg-surface px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-[860px]">
              <FlowDiagram />
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
            <PaymentRequired />
            <Ledger />
          </div>
        </Section>
        <Section
          id="act"
          index="06 · Evidence in, action out"
          title="A custodian that ignores rumours"
          lede="Our custodian agent buys the signed feed and follows one written rule: move funds only on verified ladder evidence. Its treasury sits in a Bloxchain governed account, so even a fooled agent cannot send funds where the policy does not allow."
        >
          <div className="grid gap-5 [&>*]:min-w-0">
            <CustodianPanel />
            <GovernancePanel />
          </div>
        </Section>
        <Section
          id="bitcoin"
          index="07 · On Bitcoin"
          title="The same rung, on Bitcoin"
          lede="A compact Breakpoint rung runs on Tachi's Bitcoin signet EVM, with the same seed and the same on-chain check. An autonomous solver agent broke it and claimed the bounty."
        >
          <TachiPanel />
        </Section>
        <Section
          id="agents"
          index="08 · The agents"
          title="Every agent has a name"
          lede="Addresses, endpoints and Hedera accounts are read from ENS when this page loads. Nothing here is hard-coded."
        >
          <Agents />
          <div className="mt-5">
            <IdentityPanel />
          </div>
        </Section>
        <Section
          id="under-the-hood"
          index="09 · Under the hood"
          title="Watch it happen"
          lede="Every commit, solve, top-up and report, as it lands on Hedera."
        >
          <EventStream />
        </Section>
      </main>
      <Footer />
    </LadderProvider>
  );
}
