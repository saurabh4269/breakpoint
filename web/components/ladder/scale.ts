import { attackerBudgetBits } from "@/lib/model";

export const SCALE_MIN = 12;
export const SCALE_MAX = 132;
export const TICKS = [16, 32, 64, 96, 128];
export const ATTACKER_BITS = attackerBudgetBits(0);

/** Position of 2^bits on the log-scale work axis, as a percentage. */
export function at(bits: number): number {
  return Math.max(0, Math.min(100, ((bits - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100));
}

export const ROW_GRID = "md:grid md:grid-cols-[96px_168px_minmax(0,1fr)_112px_212px] md:items-center md:gap-5";
