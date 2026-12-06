// Report hashing + EIP-191 signing, identical rule to agents/underwriter/report.ts.
import { keccak256, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { canonicalJson } from "../model";
import { underwriterKey } from "./env";

export const HASH_RULE = "reportHash = keccak256(utf8(canonicalJson(report minus {signature, reportHash}))); signature = EIP-191 personal_sign over the 32 raw bytes of reportHash";

export async function signReport(body: Record<string, unknown>) {
  const key = underwriterKey();
  if (!key) return { ...body, reportHash: keccak256(toHex(canonicalJson(body))), signature: null, signatureNote: "BP_UNDERWRITER_PRIVATE_KEY not configured on this server" };
  const account = privateKeyToAccount(key);
  const withSigner = { ...body, signer: account.address };
  const reportHash = keccak256(toHex(canonicalJson(withSigner)));
  const signature = await account.signMessage({ message: { raw: reportHash } });
  return { ...withSigner, reportHash, signature };
}
