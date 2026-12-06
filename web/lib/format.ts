export const TINYBAR_PER_HBAR = BigInt(100_000_000);

export function hbar(tinybar: bigint | string | number, digits = 2): string {
  const t = typeof tinybar === "bigint" ? tinybar : BigInt(String(tinybar).split(".")[0] || "0");
  const whole = Number(t) / 1e8;
  return whole.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function short(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function duration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "–";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${Math.round(seconds % 60)} s`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

export function ago(unixSeconds: number, now = Date.now() / 1000): string {
  const d = Math.max(0, now - unixSeconds);
  if (d < 10) return "just now";
  return `${duration(d).split(" ").slice(0, 2).join(" ")} ago`;
}

export function clock(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" }) + " UTC";
}

export function pct(p: number): string {
  if (p >= 0.995) return "> 99%";
  if (p >= 0.01) return `${(p * 100).toFixed(p >= 0.1 ? 0 : 1)}%`;
  if (p === 0) return "0%";
  const exp = Math.floor(Math.log10(p));
  return `${(p / 10 ** exp).toFixed(1)}e${exp}`;
}

/** Superscript a power of two, e.g. 2^37.4 */
export function pow2(bits: number): string {
  return `2^${bits.toFixed(1)}`;
}

export function bitLength(dec: string): number {
  try {
    return BigInt(dec).toString(2).length;
  } catch {
    return 0;
  }
}
