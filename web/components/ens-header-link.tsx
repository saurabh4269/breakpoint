import { ensAppUrl, ensParent } from "@/lib/config";

export function EnsHeaderLink() {
  if (!ensParent) return null;
  return (
    <a href={ensAppUrl(ensParent)} target="_blank" rel="noreferrer" className="rounded-lg px-2.5 py-1.5 font-mono text-[12.5px] hover:text-ink">
      {ensParent}
    </a>
  );
}
