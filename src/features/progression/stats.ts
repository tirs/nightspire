import type { Attributes, CombatStats, DamageType, EquipSlot, ItemStack } from "../../lib/types";
import { itemDef } from "../inventory/catalog";

const ZERO_RESIST: Record<DamageType, number> = {
  physical: 0,
  fire: 0,
  frost: 0,
  shadow: 0,
};

export function baseAttributes(): Attributes {
  return { strength: 8, dexterity: 8, vitality: 8, intellect: 8 };
}

export function xpForLevel(level: number): number {
  return Math.round(40 * level ** 1.45);
}

export function deriveStats(
  level: number,
  attrs: Attributes,
  equipment: Partial<Record<EquipSlot, ItemStack>>,
): CombatStats {
  const stats: CombatStats = {
    maxHp: 80 + attrs.vitality * 8 + level * 6,
    maxStamina: 70 + attrs.dexterity * 3 + attrs.vitality * 2,
    maxMana: 40 + attrs.intellect * 6 + level * 2,
    armor: 2 + Math.floor(attrs.vitality * 0.4),
    attack: 6 + attrs.strength * 1.4 + attrs.dexterity * 0.4,
    spellPower: 4 + attrs.intellect * 1.5,
    critChance: 0.05 + attrs.dexterity * 0.004,
    critDamage: 0.5,
    moveSpeed: 4.4 + attrs.dexterity * 0.04,
    attackSpeed: 1 + attrs.dexterity * 0.01,
    resist: { ...ZERO_RESIST },
  };

  for (const stack of Object.values(equipment)) {
    if (!stack) continue;
    const def = itemDef(stack.defId);
    if (def.attrs) {
      stats.maxHp += (def.attrs.vitality ?? 0) * 8;
      stats.maxMana += (def.attrs.intellect ?? 0) * 6;
      stats.attack += (def.attrs.strength ?? 0) * 1.4;
      stats.critChance += (def.attrs.dexterity ?? 0) * 0.004;
    }
    if (!def.stats) continue;
    stats.maxHp += def.stats.maxHp ?? 0;
    stats.maxStamina += def.stats.maxStamina ?? 0;
    stats.maxMana += def.stats.maxMana ?? 0;
    stats.armor += def.stats.armor ?? 0;
    stats.attack += def.stats.attack ?? 0;
    stats.spellPower += def.stats.spellPower ?? 0;
    stats.critChance += def.stats.critChance ?? 0;
    stats.critDamage += def.stats.critDamage ?? 0;
    stats.moveSpeed += def.stats.moveSpeed ?? 0;
    stats.attackSpeed += def.stats.attackSpeed ?? 0;
    if (def.stats.resist) {
      for (const key of Object.keys(def.stats.resist) as DamageType[]) {
        stats.resist[key] += def.stats.resist[key] ?? 0;
      }
    }
  }

  stats.critChance = Math.min(0.55, stats.critChance);
  return stats;
}

export function mitigate(raw: number, armor: number, resist: number): number {
  const armored = raw * (100 / (100 + armor * 4));
  return Math.max(1, armored * (1 - Math.min(0.7, resist)));
}
