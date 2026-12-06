// One-time: record the underwriter account id and create its HCS topic.
import { TopicCreateTransaction } from "@hashgraph/sdk";
import { writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { HERE, MIRROR, need, readJson } from "./env.ts";
import { underwriterClient, txUrl } from "./hedera.ts";

const evm = need("BP_UNDERWRITER_EVM_ADDRESS");
const acct = await (await fetch(`${MIRROR}/accounts/${evm}`)).json();
if (!acct.account) throw new Error("underwriter not on mirror node yet (unfunded?)");
const accountPath = join(HERE, "account.json");
writeFileSync(accountPath, JSON.stringify({ accountId: acct.account, evmAddress: acct.evm_address, hashscan: `https://hashscan.io/testnet/account/${acct.account}` }, null, 2) + "\n");
console.log("account", acct.account, "balance tinybar", acct.balance?.balance);

if (!readJson("agents/underwriter/topic.json")) {
  const client = underwriterClient();
  const tx = await new TopicCreateTransaction().setTopicMemo("Breakpoint underwriter pricing reports").execute(client);
  const rc = await tx.getReceipt(client);
  const topicId = rc.topicId!.toString();
  writeFileSync(join(HERE, "topic.json"), JSON.stringify({ topicId, createTx: tx.transactionId.toString(), hashscan: `https://hashscan.io/testnet/topic/${topicId}`, createdAt: new Date().toISOString() }, null, 2) + "\n");
  console.log("topic", topicId, txUrl(tx.transactionId.toString()));
  client.close();
}
