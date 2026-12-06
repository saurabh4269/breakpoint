// Send a little HBAR from HEDERA_ACCOUNT_ID to the solver EVM addresses (auto-creates hollow accounts).
// Usage: node scripts/fund-solvers.mjs [hbarEach=0.5]
import { Client, PrivateKey, TransferTransaction, Hbar, AccountId } from "@hashgraph/sdk";
import dotenv from "dotenv";
dotenv.config({ path: new URL("../../.env", import.meta.url).pathname, quiet: true });
const clean = (v) => (v || "").split("#")[0].trim();
const each = Number(process.argv[2] || "0.5");
const client = Client.forTestnet().setOperator(clean(process.env.HEDERA_ACCOUNT_ID), PrivateKey.fromStringECDSA(clean(process.env.HEDERA_PRIVATE_KEY)));
client.setMaxAttempts(30);
const tos = [clean(process.env.BP_SOLVER1_EVM_ADDRESS), clean(process.env.BP_SOLVER2_EVM_ADDRESS)];
const tx = new TransferTransaction().addHbarTransfer(clean(process.env.HEDERA_ACCOUNT_ID), new Hbar(-each * tos.length));
for (const t of tos) tx.addHbarTransfer(AccountId.fromEvmAddress(0, 0, t), new Hbar(each));
const resp = await tx.execute(client);
const rec = await resp.getReceipt(client);
console.log(JSON.stringify({ status: rec.status.toString(), txId: resp.transactionId.toString(), each, to: tos }));
process.exit(0);
