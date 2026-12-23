import type { CombatStats, DamageType } from "../../lib/types";
import { Rng } from "../../lib/math/rng";
import { mitigate } from "../progression/stats";

export interface HitResult {
  amount: number;
  crit: boolean;
  blocked: boolean;
}

export function rollHit(
  attacker: Pick<CombatStats, "attack" | "critChance" | "critDamage">,
  defenderArmor: number,
  defenderResist: number,
  multiplier: number,
  rng: Rng,
  blocking: boolean,
): HitResult {
  const crit = rng.chance(attacker.critChance);
  let raw = attacker.attack * multiplier * (crit ? 1 + attacker.critDamage : 1);
  raw *= rng.range(0.92, 1.08);
  let blocked = false;
  if (blocking) {
    raw *= 0.28;
    blocked = true;
  }
  return { amount: mitigate(raw, defenderArmor, defenderResist), crit, blocked };
}

export function spellHit(
  power: number,
  defenderArmor: number,
  defenderResist: number,
  multiplier: number,
  rng: Rng,
): HitResult {
  const raw = power * multiplier * rng.range(0.94, 1.06);
  return { amount: mitigate(raw, defenderArmor * 0.45, defenderResist), crit: false, blocked: false };
}

export function resistOf(stats: CombatStats, type: DamageType): number {
  return stats.resist[type] ?? 0;
}
