import { config } from "dotenv";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, "../..");
config({ path: join(REPO, ".env"), quiet: true });
const foundry = join(homedir(), ".config/azure-burst/foundry.env");
if (existsSync(foundry)) config({ path: foundry, quiet: true });

export const RPC = process.env.HEDERA_RPC_URL || "https://testnet.hashio.io/api";
export const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
export const HASHSCAN = "https://hashscan.io/testnet";

export function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}
export function readJson<T = any>(rel: string): T | null {
  const p = join(REPO, rel);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as T;
}
export function pk(name: string): `0x${string}` {
  const v = need(name).trim();
  return (v.startsWith("0x") ? v : `0x${v}`) as `0x${string}`;
}

/** Mirror a public JSON file into web/lib/server/data so the Next.js app can import (bundle) it. */
export function mirrorToWeb(name: string, obj: unknown) {
  const dir = join(REPO, "web/lib/server/data");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), JSON.stringify(obj, null, 2) + "\n");
}
