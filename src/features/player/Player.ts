import * as THREE from "three";
import type { ActorState, Attributes, CombatStats, SaveBlob, StatusEffect } from "../../lib/types";
import { clamp } from "../../lib/math/vec";
import { buildHumanoid, poseHumanoid, type HumanoidRig } from "../../lib/mesh/Humanoid";
import { Inventory } from "../inventory/Inventory";
import { deriveStats, baseAttributes, xpForLevel } from "../progression/stats";
import { SKILL_BAR_DEFAULT, STARTER_SKILLS } from "../progression/skills";
import { addStatus, tickStatuses, moveScale } from "../combat/Status";
import type { CollisionWorld } from "../../lib/engine/Collision";

export class Player {
  readonly rig: HumanoidRig;
  x = 0;
  z = 0;
  yaw = 0;
  radius = 0.38;
  hp = 100;
  stamina = 80;
  mana = 50;
  level = 1;
  xp = 0;
  attrPoints = 0;
  skillPoints = 0;
  attributes: Attributes = baseAttributes();
  stats: CombatStats;
  inventory = new Inventory();
  unlockedSkills: string[] = [...STARTER_SKILLS];
  equippedSkills: [string, string, string, string] = [...SKILL_BAR_DEFAULT];
  skillCd = [0, 0, 0, 0];
  status: StatusEffect[] = [];
  state: ActorState = "idle";
  attackTimer = 0;
  attackDuration = 0.38;
  combo = 0;
  comboWindow = 0;
  dodgeTimer = 0;
  iFrames = 0;
  hurtTimer = 0;
  blocking = false;
  ward = 0;
  lockId: string | null = null;
  time = 0;
  kills: Record<string, number> = {};
  flags: Record<string, boolean> = {};
  quests: Record<string, { progress: number; done: boolean; claimed: boolean }> = {};

  constructor() {
    this.rig = buildHumanoid({
      body: 0x3a4048,
      cloth: 0x2a2420,
      accent: 0xc4b49a,
      skin: 0xcbb8a4,
      scale: 1,
      weapon: "sword",
    });
    this.stats = deriveStats(this.level, this.attributes, this.inventory.equipment);
    this.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStamina;
    this.mana = this.stats.maxMana;
    this.inventory.add("rust_blade");
    this.inventory.add("traveler_coat");
    this.inventory.add("road_boots");
    this.inventory.add("minor_tonic", 3);
    this.inventory.add("mana_vial", 2);
    this.inventory.equipFromBag(0);
    this.inventory.equipFromBag(0);
    this.inventory.equipFromBag(0);
    this.refreshStats(true);
  }

  get mesh(): THREE.Group {
    return this.rig.root;
  }

  refreshStats(fill = false): void {
    const prev = this.stats;
    this.stats = deriveStats(this.level, this.attributes, this.inventory.equipment);
    if (fill) {
      this.hp = this.stats.maxHp;
      this.stamina = this.stats.maxStamina;
      this.mana = this.stats.maxMana;
    } else {
      this.hp = clamp(this.hp + (this.stats.maxHp - prev.maxHp), 1, this.stats.maxHp);
      this.stamina = clamp(this.stamina, 0, this.stats.maxStamina);
      this.mana = clamp(this.mana, 0, this.stats.maxMana);
    }
  }

  syncMesh(): void {
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    const moving = this.state === "move" ? 1 : 0;
    const attack = this.state === "attack" ? 1 - this.attackTimer / this.attackDuration : 0;
    poseHumanoid(this.rig, this.time, moving, attack, this.blocking, this.state === "dead");
  }

  gainXp(amount: number): boolean {
    this.xp += amount;
    let leveled = false;
    while (this.xp >= xpForLevel(this.level)) {
      this.xp -= xpForLevel(this.level);
      this.level += 1;
      this.attrPoints += 3;
      this.skillPoints += 1;
      leveled = true;
    }
    if (leveled) this.refreshStats(true);
    return leveled;
  }

  spendAttr(key: keyof Attributes): boolean {
    if (this.attrPoints <= 0) return false;
    this.attributes[key] += 1;
    this.attrPoints -= 1;
    this.refreshStats();
    return true;
  }

  unlockSkill(id: string): boolean {
    if (this.skillPoints <= 0 || this.unlockedSkills.includes(id)) return false;
    this.unlockedSkills.push(id);
    this.skillPoints -= 1;
    const empty = this.equippedSkills.findIndex((s) => !s);
    if (empty >= 0) this.equippedSkills[empty] = id;
    return true;
  }

  applyDamage(amount: number): number {
    if (this.iFrames > 0 || this.state === "dead") return 0;
    let dmg = amount;
    if (this.ward > 0) {
      const absorbed = Math.min(this.ward, dmg);
      this.ward -= absorbed;
      dmg -= absorbed;
    }
    if (dmg <= 0) return 0;
    this.hp -= dmg;
    this.hurtTimer = 0.18;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = "dead";
    }
    return dmg;
  }

  heal(amount: number): void {
    this.hp = clamp(this.hp + amount, 0, this.stats.maxHp);
  }

  updateResources(dt: number): void {
    this.time += dt;
    this.stamina = clamp(this.stamina + 16 * dt, 0, this.stats.maxStamina);
    this.mana = clamp(this.mana + 6 * dt, 0, this.stats.maxMana);
    this.iFrames = Math.max(0, this.iFrames - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt);
    for (let i = 0; i < 4; i++) this.skillCd[i] = Math.max(0, this.skillCd[i]! - dt);
    tickStatuses(this.status, dt, (_id, potency) => {
      this.applyDamage(potency);
    });
    if (this.hurtTimer > 0) this.state = this.state === "dead" ? "dead" : "hurt";
  }

  tryMove(dx: number, dz: number, dt: number, collision: CollisionWorld, speedMul = 1): void {
    if (this.state === "dead" || this.state === "dodge" || this.state === "attack") return;
    const speed = this.stats.moveSpeed * moveScale(this.status) * speedMul * (this.blocking ? 0.45 : 1);
    const next = collision.move(this.x, this.z, dx * speed * dt, dz * speed * dt, this.radius);
    this.x = next.x;
    this.z = next.z;
    this.state = dx !== 0 || dz !== 0 ? "move" : "idle";
  }

  startAttack(): boolean {
    if (this.state === "dead" || this.state === "dodge") return false;
    if (this.stamina < 8) return false;
    if (this.state === "attack" && this.comboWindow <= 0) return false;
    this.stamina -= 8;
    this.state = "attack";
    this.attackDuration = 0.38 / this.stats.attackSpeed;
    this.attackTimer = this.attackDuration;
    this.combo = this.comboWindow > 0 ? (this.combo + 1) % 3 : 0;
    this.comboWindow = 0;
    return true;
  }

  startDodge(dx: number, dz: number): boolean {
    if (this.state === "dead" || this.dodgeTimer > 0 || this.stamina < 14) return false;
    this.stamina -= 14;
    this.state = "dodge";
    this.dodgeTimer = 0.28;
    this.iFrames = 0.28;
    const len = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx / len, dz / len);
    return true;
  }

  updateAction(dt: number, collision: CollisionWorld): { struck: boolean; heavy: boolean } {
    let struck = false;
    let heavy = false;
    if (this.state === "dodge") {
      this.dodgeTimer -= dt;
      const next = collision.move(
        this.x,
        this.z,
        Math.sin(this.yaw) * 11 * dt,
        Math.cos(this.yaw) * 11 * dt,
        this.radius,
      );
      this.x = next.x;
      this.z = next.z;
      if (this.dodgeTimer <= 0) this.state = "idle";
    }
    if (this.state === "attack") {
      const before = this.attackTimer;
      this.attackTimer -= dt;
      if (before > this.attackDuration * 0.45 && this.attackTimer <= this.attackDuration * 0.45) {
        struck = true;
        heavy = this.combo === 2;
      }
      if (this.attackTimer <= 0) {
        this.state = "idle";
        this.comboWindow = 0.28;
      }
    }
    return { struck, heavy };
  }

  applySave(blob: SaveBlob): void {
    this.level = blob.level;
    this.xp = blob.xp;
    this.attrPoints = blob.attrPoints;
    this.skillPoints = blob.skillPoints;
    this.attributes = { ...blob.attributes };
    this.unlockedSkills = [...blob.unlockedSkills];
    this.equippedSkills = [...blob.equippedSkills];
    this.inventory.fromSave(blob);
    this.quests = { ...blob.quests };
    this.flags = { ...blob.flags };
    this.kills = { ...blob.kills };
    this.refreshStats();
    this.hp = blob.hp;
    this.stamina = blob.stamina;
    this.mana = blob.mana;
  }

  toSave(floor: SaveBlob["floor"]): SaveBlob {
    const inv = this.inventory.toSave();
    return {
      version: 1,
      floor,
      hp: this.hp,
      stamina: this.stamina,
      mana: this.mana,
      gold: inv.gold,
      xp: this.xp,
      level: this.level,
      attrPoints: this.attrPoints,
      skillPoints: this.skillPoints,
      attributes: this.attributes,
      unlockedSkills: this.unlockedSkills,
      equippedSkills: this.equippedSkills,
      bag: inv.bag,
      equipment: inv.equipment,
      quests: this.quests,
      flags: this.flags,
      kills: this.kills,
    };
  }

  giveIFrames(seconds: number): void {
    this.iFrames = Math.max(this.iFrames, seconds);
  }

  buffWard(amount: number): void {
    this.ward = Math.max(this.ward, amount);
    addStatus(this.status, "ward", 4, amount);
  }
}
