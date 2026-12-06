import { attackerBudgetBits } from "@/lib/model";

export const SCALE_MIN = 12;
export const SCALE_MAX = 132;
export const TICKS = [16, 32, 64, 96, 128];
export const ATTACKER_BITS = attackerBudgetBits(0);

/** Position of 2^bits on the log-scale work axis, as a percentage. */
export function at(bits: number): number {
  return Math.max(0, Math.min(100, ((bits - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100));
}

export const ROW_GRID = "lg:grid lg:grid-cols-[5rem_10rem_minmax(0,1fr)_7.5rem_12.5rem] lg:items-center lg:gap-x-5";
