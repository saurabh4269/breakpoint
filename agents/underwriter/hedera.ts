import { AccountId, Client, PrivateKey } from "@hashgraph/sdk";
import { need, readJson } from "./env.ts";

export function underwriterAccountId(): string {
  const a = readJson<{ accountId: string }>("agents/underwriter/account.json");
  if (a?.accountId) return a.accountId;
  if (process.env.BP_UNDERWRITER_ACCOUNT_ID) return process.env.BP_UNDERWRITER_ACCOUNT_ID;
  throw new Error("underwriter account id unknown (agents/underwriter/account.json)");
}
export function clientFor(accountId: string, keyEnv: string): Client {
  const raw = need(keyEnv).trim().replace(/^0x/, "");
  const client = Client.forTestnet();
  client.setOperator(AccountId.fromString(accountId), PrivateKey.fromStringECDSA(raw));
  client.setMaxAttempts(30);
  return client;
}
export function underwriterClient(): Client {
  return clientFor(underwriterAccountId(), "BP_UNDERWRITER_PRIVATE_KEY");
}
export function txUrl(txId: string): string {
  // 0.0.x@sss.nnn -> hashscan accepts the SDK form
  return `https://hashscan.io/testnet/transaction/${txId}`;
}
