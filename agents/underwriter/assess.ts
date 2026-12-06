// The classifier + policy live in web/lib/server/assess.ts (shared with /api/assess).
import "./env.ts";
import { classify as classifyShared } from "../../web/lib/server/assess";
export { SYSTEM_PROMPT, PROMPT_HASH, keywordClassify, decide } from "../../web/lib/server/assess";
export type { Classification, Decision } from "../../web/lib/server/assess";
export const classify = (h: string) => classifyShared(h, { base: process.env.AZURE_FOUNDRY_OPENAI_V1, key: process.env.AZURE_FOUNDRY_KEY });
