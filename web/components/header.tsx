import { deployment, GITHUB_URL, hashscan } from "@/lib/config";
import { EnsHeaderLink } from "./ens-header-link";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <a href="#top" className="group flex min-h-11 items-center gap-2.5">
          <Mark />
          <span className="text-[15px] font-semibold tracking-[-0.025em]">Breakpoint</span>
          <span className="hidden h-5 items-center gap-1.5 rounded-full border border-line bg-surface px-2 font-mono text-[10px] text-ink-2 sm:inline-flex">
            <span className="size-[5px] rounded-full bg-verified" aria-hidden="true" />
            Hedera testnet
          </span>
        </a>
        <nav aria-label="Dashboard" className="flex items-center gap-0.5 text-[13px] text-ink-2 sm:gap-1">
          <a href="#markets" className="header-link">Markets</a>
          <a href="#ladder" className="header-link hidden sm:inline-flex">Ladder</a>
          <a href="#underwriter" className="header-link hidden md:inline-flex">Pricing</a>
          <a href="#feed" className="header-link hidden md:inline-flex">API</a>
          <a href="#cover" className="hidden rounded-lg px-2.5 py-1.5 hover:text-ink lg:inline">Cover</a>
          <a href="#act" className="header-link hidden lg:inline-flex">Use cases</a>
          <a href="#bitcoin" className="header-link hidden lg:inline-flex">Bitcoin</a>
          <a href="#agents" className="header-link hidden md:inline-flex">Agents</a>
          <span className="mx-1 hidden h-4 w-px bg-line md:inline-block" />
          {deployment ? (
            <a href={hashscan.contract(deployment.address)} target="_blank" rel="noreferrer" className="header-link hidden sm:inline-flex">
              Contract
            </a>
          ) : null}
          <EnsHeaderLink />
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub" className="header-link">
            <GithubIcon />
          </a>
        </nav>
      </div>
    </header>
  );
}

/** A rung with a break in it. */
function Mark() {
  return (
    <svg width="25" height="25" viewBox="0 0 22 22" aria-hidden className="shrink-0">
      <rect x="0.5" y="0.5" width="21" height="21" rx="6" fill="var(--ink)" />
      <path d="M6 5v12M16 5v12" stroke="#FAFAF9" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 8h10M6 14h10" stroke="#FAFAF9" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 11h3.5l1.2-1.4 1.2 2.8 1.2-1.4H16" stroke="var(--signal)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
