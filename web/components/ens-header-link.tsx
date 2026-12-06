import { ensAppUrl, ensParent } from "@/lib/config";

export function EnsHeaderLink() {
  if (!ensParent) return null;
  return (
    <a href={ensAppUrl(ensParent)} target="_blank" rel="noreferrer" className="header-link hidden font-mono text-[12px] sm:inline-flex">
      {ensParent}
    </a>
  );
}
