"use client";

import { ArrowUpRight, Menu } from "lucide-react";
import type { MouseEvent } from "react";
import { deployment, ensAppUrl, ensParent, GITHUB_URL, hashscan } from "@/lib/config";

const dashboardLinks = [
  { href: "#markets", label: "Markets" },
  { href: "#ladder", label: "Ladder" },
  { href: "#underwriter", label: "Pricing" },
  { href: "#feed", label: "API" },
  { href: "#cover", label: "Cover" },
  { href: "#act", label: "Use cases" },
  { href: "#bitcoin", label: "Bitcoin" },
  { href: "#agents", label: "Agents" },
];

const contractUrl = deployment ? hashscan.contract(deployment.address) : null;
const ensUrl = ensParent ? ensAppUrl(ensParent) : null;

function closeMenu(event: MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#top" className="flex min-h-11 shrink-0 items-center gap-2.5">
          <Mark />
          <span className="text-[15px] font-semibold tracking-[-0.025em]">Breakpoint</span>
          <span className="hidden h-5 items-center gap-1.5 rounded-full border border-line bg-surface px-2 font-mono text-[10px] text-ink-2 sm:inline-flex lg:hidden xl:inline-flex">
            <span className="size-[5px] rounded-full bg-verified" aria-hidden="true" />
            Hedera testnet
          </span>
        </a>
        <nav aria-label="Dashboard" className="hidden items-center gap-0.5 text-[13px] whitespace-nowrap text-ink-2 lg:flex">
          {dashboardLinks.map(({ href, label }) => (
            <a key={href} href={href} className={`header-link inline-flex ${href === "#markets" ? "font-semibold text-ink" : ""}`}>{label}</a>
          ))}
          <span className="mx-2 h-4 w-px bg-line" aria-hidden="true" />
          {contractUrl ? <a href={contractUrl} target="_blank" rel="noreferrer" className="header-link inline-flex">Contract</a> : null}
          {ensUrl ? <a href={ensUrl} target="_blank" rel="noreferrer" className="header-link inline-flex font-mono text-[12px]">{ensParent}</a> : null}
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub" className="header-link inline-flex">
            <GithubIcon />
          </a>
        </nav>
        <div className="flex shrink-0 items-center gap-1 lg:hidden">
          <a href="#markets" className="header-link inline-flex min-h-11 text-[13px] font-semibold">Markets</a>
          <button
            type="button"
            popoverTarget="dashboard-menu"
            aria-label="Navigation menu"
            className="grid size-11 cursor-pointer place-items-center rounded-lg text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <nav
            id="dashboard-menu"
            popover="auto"
            aria-label="Dashboard"
            className="fixed inset-auto top-[3.75rem] right-4 m-0 max-h-[calc(100dvh-4.75rem)] w-[calc(100%-2rem)] max-w-[21rem] overflow-y-auto rounded-xl border border-line bg-surface p-2 text-[14px] text-ink shadow-sheet sm:right-6"
          >
            <div className="grid grid-cols-2 gap-0.5">
              {dashboardLinks.map(({ href, label }) => (
                <a key={href} href={href} onClick={closeMenu} className="header-link flex min-h-11">{label}</a>
              ))}
            </div>
            <div className="mt-2 border-t border-line pt-2">
              {contractUrl ? <MobileExternalLink href={contractUrl}>Contract</MobileExternalLink> : null}
              {ensUrl ? <MobileExternalLink href={ensUrl}>{ensParent}</MobileExternalLink> : null}
              <MobileExternalLink href={GITHUB_URL}>GitHub</MobileExternalLink>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

function MobileExternalLink({ href, children }: { href: string; children: string | null }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={closeMenu} className="header-link flex min-h-11 justify-between gap-2 text-ink-2">
      {children}
      <ArrowUpRight className="size-3.5 shrink-0 text-ink-3" aria-hidden="true" />
    </a>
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
