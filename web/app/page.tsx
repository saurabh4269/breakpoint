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
          title="Real bounties on keys nobody owns"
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
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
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
      </main>
      <Footer />
    </LadderProvider>
  );
}
