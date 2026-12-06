import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { Ladder } from "@/components/ladder/ladder";
import { LadderProvider } from "@/components/ladder-provider";
import { Section } from "@/components/ui/section";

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
      </main>
      <Footer />
    </LadderProvider>
  );
}
