import type { ItemRarity } from "../../lib/types";
import { Rng } from "../../lib/math/rng";
import { ITEMS } from "./catalog";

interface LootEntry {
  id: string;
  weight: number;
}

const TABLES: Record<string, LootEntry[]> = {
  thrall: [
    { id: "minor_tonic", weight: 18 },
    { id: "ash_salt", weight: 28 },
    { id: "leather_cap", weight: 6 },
    { id: "wrap_gloves", weight: 6 },
    { id: "copper_ring", weight: 3 },
  ],
  archer: [
    { id: "stamina_draught", weight: 16 },
    { id: "ash_salt", weight: 20 },
    { id: "road_boots", weight: 7 },
    { id: "ash_saber", weight: 4 },
  ],
  warden: [
    { id: "greater_tonic", weight: 12 },
    { id: "iron_kite", weight: 8 },
    { id: "ash_mail", weight: 7 },
    { id: "warden_helm", weight: 4 },
  ],
  shade: [
    { id: "mana_vial", weight: 14 },
    { id: "crypt_pearl", weight: 22 },
    { id: "shade_treads", weight: 5 },
    { id: "crypt_falchion", weight: 3 },
  ],
  drowned: [
    { id: "crypt_pearl", weight: 24 },
    { id: "tide_buckler", weight: 6 },
    { id: "drowned_cuirass", weight: 4 },
    { id: "greater_tonic", weight: 10 },
  ],
  smith: [
    { id: "cinder_core", weight: 18 },
    { id: "foundry_cleaver", weight: 5 },
    { id: "ember_band", weight: 4 },
    { id: "spark_grips", weight: 7 },
  ],
  elite: [
    { id: "greater_tonic", weight: 14 },
    { id: "mana_vial", weight: 12 },
    { id: "night_edge", weight: 2 },
    { id: "tyrant_plate", weight: 2 },
    { id: "crown_shard", weight: 1 },
  ],
  boss_ash: [
    { id: "warden_seal", weight: 100 },
    { id: "warden_helm", weight: 40 },
    { id: "ash_mail", weight: 40 },
    { id: "greater_tonic", weight: 50 },
  ],
  boss_tide: [
    { id: "tide_heart", weight: 100 },
    { id: "drowned_cuirass", weight: 40 },
    { id: "crypt_falchion", weight: 35 },
    { id: "tide_buckler", weight: 35 },
  ],
  boss_forge: [
    { id: "tyrant_brand", weight: 100 },
    { id: "tyrant_plate", weight: 40 },
    { id: "foundry_cleaver", weight: 40 },
    { id: "ember_band", weight: 30 },
  ],
  boss_crown: [
    { id: "hollow_crown", weight: 100 },
    { id: "night_edge", weight: 50 },
    { id: "crown_shard", weight: 50 },
  ],
};

export function rollLoot(table: string, rng: Rng, luck = 0): string[] {
  const entries = TABLES[table] ?? TABLES.thrall!;
  const drops: string[] = [];
  const rolls = table.startsWith("boss") ? 3 : rng.chance(0.55 + luck) ? 1 : 0;
  for (let i = 0; i < rolls; i++) {
    const pick = rng.weighted(entries, (e) => e.weight);
    if (!drops.includes(pick.id) || ITEMS[pick.id]?.kind === "consumable") drops.push(pick.id);
  }
  if (table.startsWith("boss")) {
    for (const entry of entries) {
      if (ITEMS[entry.id]?.kind === "quest" && !drops.includes(entry.id)) drops.push(entry.id);
    }
  }
  return drops;
}

export function rarityColor(rarity: ItemRarity): number {
  switch (rarity) {
    case "common":
      return 0xb7b1a6;
    case "uncommon":
      return 0x8a9a86;
    case "rare":
      return 0x7d8ea3;
    case "epic":
      return 0xc4b49a;
    case "legendary":
      return 0xb56a5c;
    default: {
      const _never: never = rarity;
      return _never;
    }
  }
}
