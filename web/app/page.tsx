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
          index="01 · The ladder"
          title="The bounty ladder"
          lede="Each toy curve has a public target. Reveal its key to claim the bounty."
          compact
        >
          <Ladder />
        </Section>
        <Section
          id="underwriter"
          index="02 · The underwriter"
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
          index="03 · The rumour test"
          title="Test a claim"
          lede="Paste a headline. The underwriter checks it against the ladder and signs its decision."
        >
          <RumourTest />
        </Section>
        <Section
          id="feed"
          index="04 · Buy the feed"
          title="The x402 feed"
          lede="Agents pay in testnet HBAR for signed reports. Half of each sale funds the next open bounty."
        >
          <FlowDiagram />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <PaymentRequired />
            <Ledger />
          </div>
        </Section>
        <Section
          id="cover"
          index="05 · Break Cover"
          title="Break Cover"
          lede="A Hedera testnet contract pays if the ladder records a solve for the covered rung by expiry. The underwriter refuses rungs that plain compute will break."
        >
          <CoverPanel />
        </Section>
        <Section
          id="act"
          index="06 · Evidence in, action out"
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
          index="07 · On Bitcoin"
          title="Breakpoint on Bitcoin"
          lede="An agent solved a toy rung and claimed its bounty on Tachi’s Bitcoin signet EVM."
        >
          <TachiPanel />
        </Section>
        <Section
          id="agents"
          index="08 · The agents"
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
          index="09 · Under the hood"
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
