import type { SkillDef } from "../../lib/types";

export const SKILLS: Record<string, SkillDef> = {
  cleave: {
    id: "cleave",
    name: "Cleave",
    description: "A wide cut that hits every foe in front of you.",
    mana: 0,
    stamina: 18,
    cooldown: 4.5,
    unlockLevel: 1,
  },
  lunge: {
    id: "lunge",
    name: "Lunge",
    description: "Dash through a target and strike on arrival.",
    mana: 0,
    stamina: 16,
    cooldown: 5,
    unlockLevel: 2,
  },
  emberbolt: {
    id: "emberbolt",
    name: "Emberbolt",
    description: "Hurl a cinder that burns the first foe it meets.",
    mana: 14,
    stamina: 0,
    cooldown: 3.2,
    unlockLevel: 3,
  },
  ward: {
    id: "ward",
    name: "Ward",
    description: "Raise a brief barrier that drinks incoming harm.",
    mana: 18,
    stamina: 0,
    cooldown: 10,
    unlockLevel: 4,
  },
  frostnova: {
    id: "frostnova",
    name: "Frost Nova",
    description: "A ring of cold that slows nearby enemies.",
    mana: 22,
    stamina: 0,
    cooldown: 9,
    unlockLevel: 6,
    requires: "emberbolt",
  },
  execute: {
    id: "execute",
    name: "Execute",
    description: "A finishing blow. Stronger against wounded foes.",
    mana: 0,
    stamina: 24,
    cooldown: 8,
    unlockLevel: 7,
    requires: "cleave",
  },
  shadowstep: {
    id: "shadowstep",
    name: "Shadowstep",
    description: "Blink behind the locked target.",
    mana: 16,
    stamina: 8,
    cooldown: 7,
    unlockLevel: 8,
    requires: "lunge",
  },
  rally: {
    id: "rally",
    name: "Rally",
    description: "Recover health and stamina over a short breath.",
    mana: 20,
    stamina: 0,
    cooldown: 16,
    unlockLevel: 9,
    requires: "ward",
  },
};

export const STARTER_SKILLS = ["cleave", "lunge"] as const;
export const SKILL_BAR_DEFAULT: [string, string, string, string] = ["cleave", "lunge", "", ""];

export function skillDef(id: string): SkillDef {
  const def = SKILLS[id];
  if (!def) throw new Error(`Unknown skill ${id}`);
  return def;
}
