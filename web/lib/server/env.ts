// Server-only secrets: process.env first (Vercel), falling back to the repo .env for local dev.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

let fileEnv: Record<string, string> | null = null;
function loadFile(): Record<string, string> {
  if (fileEnv) return fileEnv;
  fileEnv = {};
  for (const p of [join(process.cwd(), "..", ".env"), join(process.cwd(), ".env"), join(homedir(), ".config/azure-burst/foundry.env")]) {
    try {
      if (!existsSync(p)) continue;
      for (const line of readFileSync(p, "utf8").split("\n")) {
        const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
        if (m && !(m[1] in fileEnv)) fileEnv[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    } catch {}
  }
  return fileEnv;
}
export function env(name: string): string | undefined {
  return process.env[name] || loadFile()[name] || undefined;
}
export function underwriterKey(): `0x${string}` | null {
  const v = env("BP_UNDERWRITER_PRIVATE_KEY");
  if (!v) return null;
  return (v.startsWith("0x") ? v : `0x${v}`) as `0x${string}`;
}
