import { Agents } from "@/components/agents/agents";
import { CoverPanel } from "@/components/cover/cover-panel";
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
          title="The bounty ladder"
          lede="Each toy curve has a public target. Reveal its key to claim the bounty."
          compact
        >
          <Ladder />
        </Section>
        <Section
          id="underwriter"
          title="The underwriter"
          lede="The agent reads the ladder and publishes signed quotes to a public Hedera topic."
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
          title="Test a claim"
          lede="Paste a headline. The underwriter checks it against the ladder and signs its decision."
        >
          <RumourTest />
        </Section>
        <Section
          id="feed"
          title="The x402 feed"
          lede="Agents pay in testnet HBAR for signed reports. Half of each sale funds the next open bounty."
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
          id="cover"
          index="05 · Break Cover"
          title="Cover that pays only on a real shortcut"
          lede="The underwriter writes testnet parametric cover on Hedera. A policy pays if a named rung falls before its expiry, read straight from the Ladder contract. It refuses rungs that plain compute will break, so cover only sells where a fall would mean a new attack. Testnet only, not insurance."
        >
          <CoverPanel />
        </Section>
        <Section
          id="act"
          title="The custodian"
          lede="The custodian buys the feed and trades on verified solves. Bloxchain enforces the treasury’s transfer policy on-chain."
        >
          <div className="grid gap-5 [&>*]:min-w-0">
            <CustodianPanel />
            <GovernancePanel />
          </div>
        </Section>
        <Section
          id="bitcoin"
          title="Breakpoint on Bitcoin"
          lede="An agent solved a toy rung and claimed its bounty on Tachi’s Bitcoin signet EVM."
        >
          <TachiPanel />
        </Section>
        <Section
          id="agents"
          title="Agent identities"
          lede="ENS records resolve agent addresses, service endpoints, and Hedera accounts."
        >
          <Agents />
          <div className="mt-5">
            <IdentityPanel />
          </div>
        </Section>
        <Section
          id="under-the-hood"
          title="On-chain activity"
          lede="Commits, solves, bounty top-ups, and pricing reports from Hedera."
        >
          <EventStream />
        </Section>
      </main>
      <Footer />
    </LadderProvider>
  );
}
