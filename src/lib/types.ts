export type DamageType = "physical" | "fire" | "frost" | "shadow";
export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type EquipSlot =
  | "weapon"
  | "offhand"
  | "head"
  | "chest"
  | "hands"
  | "feet"
  | "ring"
  | "amulet";
export type ItemKind = "equipment" | "consumable" | "material" | "quest";
export type FloorId = "hub" | "ashen" | "crypt" | "foundry" | "summit";
export type EnemyRole = "melee" | "ranged" | "tank" | "skirmisher" | "caster" | "boss";
export type ActorState =
  | "idle"
  | "move"
  | "attack"
  | "dodge"
  | "block"
  | "cast"
  | "hurt"
  | "dead"
  | "stagger";

export interface Vec2 {
  x: number;
  z: number;
}

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Attributes {
  strength: number;
  dexterity: number;
  vitality: number;
  intellect: number;
}

export interface CombatStats {
  maxHp: number;
  maxStamina: number;
  maxMana: number;
  armor: number;
  attack: number;
  spellPower: number;
  critChance: number;
  critDamage: number;
  moveSpeed: number;
  attackSpeed: number;
  resist: Record<DamageType, number>;
}

export interface StatusEffect {
  id: string;
  remaining: number;
  potency: number;
  tick: number;
}

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  rarity: ItemRarity;
  slot?: EquipSlot;
  stack: number;
  value: number;
  level: number;
  description: string;
  attrs?: Partial<Attributes>;
  stats?: Partial<Omit<CombatStats, "resist">> & { resist?: Partial<Record<DamageType, number>> };
  heal?: number;
  mana?: number;
  stamina?: number;
  damageType?: DamageType;
}

export interface ItemStack {
  uid: string;
  defId: string;
  qty: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  mana: number;
  stamina: number;
  cooldown: number;
  unlockLevel: number;
  requires?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  role: EnemyRole;
  hp: number;
  armor: number;
  attack: number;
  speed: number;
  range: number;
  aggro: number;
  xp: number;
  gold: [number, number];
  damageType: DamageType;
  scale: number;
  color: number;
  accent: number;
  lootTable: string;
}

export interface QuestDef {
  id: string;
  name: string;
  summary: string;
  floor: FloorId;
  goal: "kill" | "boss" | "collect" | "reach";
  target: string;
  count: number;
  rewardXp: number;
  rewardGold: number;
  rewardItem?: string;
}

export interface SaveBlob {
  version: 1;
  floor: FloorId;
  hp: number;
  stamina: number;
  mana: number;
  gold: number;
  xp: number;
  level: number;
  attrPoints: number;
  skillPoints: number;
  attributes: Attributes;
  unlockedSkills: string[];
  equippedSkills: [string, string, string, string];
  bag: ItemStack[];
  equipment: Partial<Record<EquipSlot, ItemStack>>;
  quests: Record<string, { progress: number; done: boolean; claimed: boolean }>;
  flags: Record<string, boolean>;
  kills: Record<string, number>;
}
