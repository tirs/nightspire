import * as THREE from "three";
import type { FloorId } from "../../lib/types";
import { dist2, inCone, yawTo } from "../../lib/math/vec";
import { Rng } from "../../lib/math/rng";
import { CollisionWorld } from "../../lib/engine/Collision";
import { CameraRig } from "../../lib/engine/CameraRig";
import { Input } from "../../lib/engine/Input";
import { AudioBus } from "../../lib/engine/Audio";
import { addWorldLights, GameRenderer } from "../../lib/engine/Renderer";
import { VfxWorld } from "../../lib/mesh/Vfx";
import { pickupMesh } from "../../lib/mesh/Props";
import { writeSave } from "../../lib/save/SaveGame";
import { Player } from "../player/Player";
import { Enemy } from "../enemies/Enemy";
import { buildLevel } from "../levels/builder";
import type { BuiltLevel } from "../levels/types";
import { floorDef } from "../levels/floors";
import { resistOf, rollHit, spellHit } from "../combat/Combat";
import { addStatus } from "../combat/Status";
import { itemDef } from "../inventory/catalog";
import { rarityColor, rollLoot } from "../inventory/Loot";
import { skillDef } from "../progression/skills";
import { QUESTS } from "../quests/catalog";
import { Hud } from "../../ui/Hud";
import { Overlay } from "../../ui/Overlay";

interface Pickup {
  defId: string;
  x: number;
  z: number;
  mesh: THREE.Mesh;
}

interface Toast {
  text: string;
  life: number;
}

export class Session {
  readonly player = new Player();
  floor: FloorId = "hub";
  paused = false;
  overlay: "none" | "inventory" | "character" | "pause" | "shop" | "quests" | "skills" | "death" | "dialogue" =
    "none";
  dialogue = "";
  toasts: Toast[] = [];
  prompt = "";
  private renderer: GameRenderer;
  private input: Input;
  private audio: AudioBus;
  private camera: CameraRig;
  private collision = new CollisionWorld();
  private vfx: VfxWorld;
  private hud: Hud;
  private ui: Overlay;
  private level: BuiltLevel | null = null;
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private openedChests = new Set<string>();
  private rng = new Rng(0x51f15e);
  private hitStop = 0;
  private saveTimer = 0;
  private running = false;
  private last = 0;
  onExit: (() => void) | null = null;

  constructor(host: HTMLElement, renderer: GameRenderer, input: Input, audio: AudioBus) {
    this.renderer = renderer;
    this.input = input;
    this.audio = audio;
    this.camera = new CameraRig(host.clientWidth / host.clientHeight);
    this.renderer.setCamera(this.camera.camera);
    this.vfx = new VfxWorld(this.renderer.scene);
    this.hud = new Hud(host);
    this.ui = new Overlay(host, this);
  }

  start(floor: FloorId, fromSave = false): void {
    if (!fromSave) {
      this.player.flags = {};
    }
    this.loadFloor(floor);
    this.running = true;
    this.last = performance.now();
    this.input.requestLock();
    requestAnimationFrame(this.frame);
  }

  resize(width: number, height: number): void {
    this.camera.resize(width / height);
    this.renderer.resize(width, height);
  }

  toast(text: string): void {
    this.toasts.push({ text, life: 3.2 });
  }

  setOverlay(kind: Session["overlay"]): void {
    this.overlay = kind;
    this.paused = kind !== "none" && kind !== "death";
    if (kind !== "none") this.input.exitLock();
    else this.input.requestLock();
    this.ui.render();
  }

  travel(to: FloorId): void {
    if (to !== "hub" && to !== "ashen") {
      const need =
        to === "crypt"
          ? "boss_ash_warden"
          : to === "foundry"
            ? "boss_tide_mother"
            : "boss_forge_tyrant";
      if (!this.player.flags[need]) {
        this.toast("The stair is sealed until the previous guardian falls.");
        return;
      }
    }
    this.persist();
    this.loadFloor(to);
  }

  persist(): void {
    writeSave(this.player.toSave(this.floor === "hub" ? "hub" : this.floor));
  }

  dispose(): void {
    this.running = false;
    this.hud.dispose();
    this.ui.dispose();
    this.clearScene();
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.renderer.render();
    this.input.endFrame();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    this.handleUiKeys();
    if (this.overlay === "death") {
      this.hud.sync(this);
      this.ui.render();
      return;
    }
    if (this.paused) {
      this.hud.sync(this);
      this.ui.render();
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.player.syncMesh();
      this.hud.sync(this);
      return;
    }

    this.camera.addLook(this.input.mouseDX, this.input.mouseDY);
    this.player.updateResources(dt);
    this.player.blocking = this.input.right && this.player.stamina > 1 && this.player.state !== "dodge";
    if (this.player.blocking) this.player.stamina = Math.max(0, this.player.stamina - 8 * dt);

    const axis = this.input.axis();
    const sin = Math.sin(this.camera.yaw);
    const cos = Math.cos(this.camera.yaw);
    const wx = axis.x * cos + axis.z * sin;
    const wz = -axis.x * sin + axis.z * cos;

    if (this.input.consume("Space") || this.input.consume("ShiftLeft")) {
      const dx = wx || Math.sin(this.player.yaw);
      const dz = wz || Math.cos(this.player.yaw);
      if (this.player.startDodge(dx, dz)) this.audio.dodge();
    }

    if (this.input.leftPressed && this.overlay === "none") {
      if (this.player.startAttack()) this.audio.swing();
    }

    this.trySkills();
    this.player.tryMove(wx, wz, dt, this.collision);
    if ((wx !== 0 || wz !== 0) && this.player.state === "move" && !this.player.lockId) {
      this.player.yaw = Math.atan2(wx, wz);
    }

    const action = this.player.updateAction(dt, this.collision);
    if (action.struck) this.resolvePlayerStrike(action.heavy);

    if (this.input.consume("Tab")) this.toggleLock();
    this.updateLock();

    for (const enemy of this.enemies) {
      enemy.update(dt, this.player, this.collision, (foe, ranged) => this.enemyStrike(foe, ranged));
    }
    this.separateEnemies();
    this.collectPickups();
    this.applyHazards(dt);
    this.updateInteract();
    this.vfx.update(dt);

    const lock = this.lockedEnemy();
    this.camera.update(dt, this.player.x, 0, this.player.z, lock?.x, lock?.z, (fx, fz, tx, tz) =>
      this.collision.cameraClear(fx, fz, tx, tz),
    );
    this.player.syncMesh();

    if (this.player.state === "dead") {
      this.audio.death();
      this.setOverlay("death");
    }

    this.saveTimer += dt;
    if (this.saveTimer > 8) {
      this.saveTimer = 0;
      this.persist();
    }

    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i]!.life -= dt;
      if (this.toasts[i]!.life <= 0) this.toasts.splice(i, 1);
    }

    this.hud.sync(this);
    this.ui.render();
  }

  private handleUiKeys(): void {
    if (this.input.consume("Escape")) {
      if (this.overlay === "none") this.setOverlay("pause");
      else if (this.overlay !== "death") this.setOverlay("none");
    }
    if (this.overlay === "death") return;
    if (this.input.consume("KeyI")) this.setOverlay(this.overlay === "inventory" ? "none" : "inventory");
    if (this.input.consume("KeyC")) this.setOverlay(this.overlay === "character" ? "none" : "character");
    if (this.input.consume("KeyK")) this.setOverlay(this.overlay === "skills" ? "none" : "skills");
    if (this.input.consume("KeyJ")) this.setOverlay(this.overlay === "quests" ? "none" : "quests");
  }

  private trySkills(): void {
    const codes = ["Digit1", "Digit2", "Digit3", "Digit4"] as const;
    for (let i = 0; i < 4; i++) {
      if (!this.input.consume(codes[i]!)) continue;
      this.castSkill(i);
    }
  }

  castSkill(index: number): void {
    const id = this.player.equippedSkills[index];
    if (!id) return;
    if (!this.player.unlockedSkills.includes(id)) return;
    if (this.player.skillCd[index]! > 0) return;
    const def = skillDef(id);
    if (this.player.mana < def.mana || this.player.stamina < def.stamina) {
      this.toast("Not enough resource.");
      return;
    }
    this.player.mana -= def.mana;
    this.player.stamina -= def.stamina;
    this.player.skillCd[index] = def.cooldown;
    this.audio.swing();
    switch (id) {
      case "cleave":
        this.areaStrike(2.4, 1.35, Math.PI * 0.7, "physical");
        break;
      case "lunge": {
        const target = this.lockedEnemy() ?? this.nearestEnemy(8);
        if (target) {
          this.player.yaw = yawTo(this.player, target);
          const next = this.collision.move(
            this.player.x,
            this.player.z,
            Math.sin(this.player.yaw) * 3.2,
            Math.cos(this.player.yaw) * 3.2,
            this.player.radius,
          );
          this.player.x = next.x;
          this.player.z = next.z;
        }
        this.areaStrike(2.1, 1.5, 0.7, "physical");
        break;
      }
      case "emberbolt":
        this.bolt(1.7, "fire");
        break;
      case "ward":
        this.player.buffWard(28 + this.player.stats.spellPower);
        this.vfx.ring(this.player.x, this.player.z, 0x7d8ea3);
        break;
      case "frostnova":
        this.areaStrike(4.2, 1.1, Math.PI, "frost", true);
        break;
      case "execute":
        this.areaStrike(2.2, 1.2, 0.8, "physical", false, true);
        break;
      case "shadowstep": {
        const target = this.lockedEnemy() ?? this.nearestEnemy(10);
        if (target) {
          this.player.x = target.x - Math.sin(target.yaw) * 1.4;
          this.player.z = target.z - Math.cos(target.yaw) * 1.4;
          this.player.yaw = yawTo(this.player, target);
          this.player.giveIFrames(0.25);
        }
        break;
      }
      case "rally":
        this.player.heal(24 + this.player.level * 2);
        this.player.stamina = this.player.stats.maxStamina;
        this.vfx.ring(this.player.x, this.player.z, 0x8a9a86);
        break;
      default:
        break;
    }
  }

  private resolvePlayerStrike(heavy: boolean): void {
    const mul = heavy ? 1.45 : 1 + this.player.combo * 0.12;
    this.areaStrike(2.15, mul, 0.85, this.weaponType());
  }

  private weaponType(): "physical" | "fire" | "frost" | "shadow" {
    const weapon = this.player.inventory.equipment.weapon;
    if (!weapon) return "physical";
    return itemDef(weapon.defId).damageType ?? "physical";
  }

  private areaStrike(
    range: number,
    mul: number,
    arc: number,
    type: "physical" | "fire" | "frost" | "shadow",
    slow = false,
    execute = false,
  ): void {
    let hitAny = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (!inCone(this.player, this.player.yaw, enemy, range, arc)) continue;
      let multiplier = mul;
      if (execute && enemy.hp / enemy.def.hp < 0.35) multiplier *= 2.1;
      const hit = rollHit(
        this.player.stats,
        enemy.def.armor,
        0,
        multiplier,
        this.rng,
        false,
      );
      enemy.applyDamage(hit.amount);
      if (type === "fire") addStatus(enemy.status, "burn", 3, 2 + this.player.level * 0.2);
      if (slow || type === "frost") addStatus(enemy.status, "slow", 2.4, 1);
      this.vfx.hit(enemy.x, 1.1, enemy.z, enemy.def.accent);
      this.hud.floatDamage(enemy.x, enemy.z, hit.amount, hit.crit, false, this.camera.camera);
      hitAny = true;
      if (!enemy.alive) this.onKill(enemy);
    }
    if (hitAny) {
      this.audio.hit(mul > 1.3);
      this.camera.punch(0.12);
      this.hitStop = 0.04;
    }
  }

  private bolt(mul: number, type: "fire" | "frost" | "shadow"): void {
    const target = this.lockedEnemy() ?? this.nearestEnemy(14);
    if (!target) {
      this.toast("No target in reach.");
      return;
    }
    const hit = spellHit(this.player.stats.spellPower, target.def.armor, 0, mul, this.rng);
    target.applyDamage(hit.amount);
    if (type === "fire") addStatus(target.status, "burn", 3.5, 3);
    this.vfx.hit(target.x, 1.2, target.z, 0xc47a3a, 12);
    this.hud.floatDamage(target.x, target.z, hit.amount, false, false, this.camera.camera);
    if (!target.alive) this.onKill(target);
  }

  private enemyStrike(enemy: Enemy, ranged: boolean): void {
    if (!enemy.alive || this.player.state === "dead") return;
    if (!ranged && dist2(enemy, this.player) > enemy.def.range + 0.6) return;
    if (ranged && !this.collision.los(enemy.x, enemy.z, this.player.x, this.player.z)) return;
    const hit = rollHit(
      {
        attack: enemy.def.attack * (enemy.phase === 3 ? 1.25 : 1),
        critChance: 0.06,
        critDamage: 0.4,
      },
      this.player.stats.armor,
      resistOf(this.player.stats, enemy.def.damageType),
      ranged ? 0.9 : 1,
      this.rng,
      this.player.blocking,
    );
    const dealt = this.player.applyDamage(hit.amount);
    if (dealt > 0) {
      this.audio.hurt();
      this.camera.punch(0.16);
      this.hud.floatDamage(this.player.x, this.player.z, dealt, hit.crit, true, this.camera.camera);
      if (enemy.def.damageType === "fire") addStatus(this.player.status, "burn", 2, 2);
      if (enemy.def.damageType === "frost") addStatus(this.player.status, "slow", 1.6, 1);
    } else if (hit.blocked) {
      this.toast("Blocked");
    }
  }

  private onKill(enemy: Enemy): void {
    this.player.kills[enemy.def.id] = (this.player.kills[enemy.def.id] ?? 0) + 1;
    const leveled = this.player.gainXp(enemy.def.xp);
    this.player.inventory.gold += this.rng.int(enemy.def.gold[0], enemy.def.gold[1]);
    if (leveled) {
      this.audio.level();
      this.toast(`Level ${this.player.level}`);
    }
    if (enemy.def.role === "boss") {
      this.player.flags[`boss_${enemy.def.id}`] = true;
      this.toast(`${enemy.def.name} has fallen.`);
    }
    const drops = rollLoot(enemy.def.lootTable, this.rng);
    for (const id of drops) this.spawnPickup(id, enemy.x + this.rng.range(-0.6, 0.6), enemy.z + this.rng.range(-0.6, 0.6));
    this.advanceQuests();
  }

  private spawnPickup(defId: string, x: number, z: number): void {
    const def = itemDef(defId);
    const mesh = pickupMesh(rarityColor(def.rarity));
    mesh.position.set(x, 0.45, z);
    this.renderer.scene.add(mesh);
    this.pickups.push({ defId, x, z, mesh });
  }

  private collectPickups(): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]!;
      p.mesh.rotation.y += 0.04;
      p.mesh.position.y = 0.45 + Math.sin(this.player.time * 3 + i) * 0.08;
      if (dist2(this.player, p) > 1.3) continue;
      if (!this.player.inventory.add(p.defId, 1)) {
        this.toast("Bag is full.");
        continue;
      }
      this.audio.pickup();
      this.toast(`Picked up ${itemDef(p.defId).name}`);
      this.renderer.scene.remove(p.mesh);
      this.pickups.splice(i, 1);
      this.advanceQuests();
    }
  }

  private applyHazards(dt: number): void {
    if (!this.level) return;
    for (const h of this.level.hazards) {
      if (dist2(this.player, h) < h.r) {
        this.player.applyDamage(h.dps * dt);
      }
    }
  }

  private updateInteract(): void {
    this.prompt = "";
    if (!this.level) return;
    for (const npc of this.level.npcs) {
      if (dist2(this.player, npc) < 2.2) {
        this.prompt = `E  Talk to ${npc.name}`;
        if (this.input.consume("KeyE")) this.openNpc(npc.role);
        return;
      }
    }
    for (const chest of this.level.chests) {
      const key = `${chest.x}:${chest.z}`;
      if (this.openedChests.has(key)) continue;
      if (dist2(this.player, chest) < 2) {
        this.prompt = "E  Open chest";
        if (this.input.consume("KeyE")) {
          this.openedChests.add(key);
          for (const id of chest.loot) this.spawnPickup(id, chest.x + 0.6, chest.z);
          this.toast("The chest yields its cache.");
        }
        return;
      }
    }
    for (const exit of this.level.exits) {
      if (dist2(this.player, exit) < 2.1) {
        this.prompt = `E  ${exit.label}`;
        if (this.input.consume("KeyE")) this.travel(exit.to);
        return;
      }
    }
  }

  private openNpc(role: "keeper" | "smith" | "shrine"): void {
    if (role === "keeper") {
      this.dialogue =
        "The Spire took the high halls first. Clear the Ashen Halls, then the crypt, the foundry, and the summit. Bring proof, and I will pay in steel and coin.";
      this.setOverlay("dialogue");
    } else if (role === "smith") {
      this.setOverlay("shop");
    } else {
      this.setOverlay("character");
    }
  }

  claimQuest(id: string): void {
    const q = QUESTS.find((item) => item.id === id);
    const state = this.player.quests[id];
    if (!q || !state?.done || state.claimed) return;
    state.claimed = true;
    this.player.gainXp(q.rewardXp);
    this.player.inventory.gold += q.rewardGold;
    if (q.rewardItem) this.player.inventory.add(q.rewardItem, 1);
    this.toast(`Quest complete: ${q.name}`);
    this.persist();
  }

  acceptQuest(id: string): void {
    if (this.player.quests[id]) return;
    this.player.quests[id] = { progress: 0, done: false, claimed: false };
    this.toast("Quest accepted.");
    this.advanceQuests();
  }

  private advanceQuests(): void {
    for (const q of QUESTS) {
      const state = this.player.quests[q.id];
      if (!state || state.done) continue;
      if (q.goal === "kill") state.progress = this.player.kills[q.target] ?? 0;
      if (q.goal === "boss") state.progress = this.player.flags[`boss_${q.target}`] ? 1 : 0;
      if (q.goal === "collect") state.progress = this.player.inventory.count(q.target);
      if (state.progress >= q.count) state.done = true;
    }
  }

  respawn(): void {
    this.player.hp = this.player.stats.maxHp;
    this.player.stamina = this.player.stats.maxStamina;
    this.player.mana = this.player.stats.maxMana;
    this.player.state = "idle";
    this.player.inventory.gold = Math.floor(this.player.inventory.gold * 0.8);
    this.setOverlay("none");
    this.loadFloor("hub");
    this.toast("You wake at Ember Rest. Some gold was lost on the stair.");
  }

  quitToTitle(): void {
    this.persist();
    this.running = false;
    this.onExit?.();
  }

  lockedEnemy(): Enemy | null {
    if (!this.player.lockId) return null;
    return this.enemies.find((e) => e.id === this.player.lockId && e.alive) ?? null;
  }

  livingEnemies(): Enemy[] {
    return this.enemies.filter((e) => e.alive);
  }

  private toggleLock(): void {
    if (this.player.lockId) {
      this.player.lockId = null;
      return;
    }
    const near = this.nearestEnemy(16);
    this.player.lockId = near?.id ?? null;
  }

  private updateLock(): void {
    const lock = this.lockedEnemy();
    if (!lock) {
      this.player.lockId = null;
      return;
    }
    this.player.yaw = yawTo(this.player, lock);
  }

  private nearestEnemy(range: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = range;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = dist2(this.player, enemy);
      if (d < bestD) {
        bestD = d;
        best = enemy;
      }
    }
    return best;
  }

  private separateEnemies(): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i]!;
      if (!a.alive) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j]!;
        if (!b.alive) continue;
        const d = dist2(a, b);
        const min = a.radius + b.radius;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = (a.x - b.x) / d;
          const nz = (a.z - b.z) / d;
          a.x += nx * push;
          a.z += nz * push;
          b.x -= nx * push;
          b.z -= nz * push;
        }
      }
    }
  }

  private loadFloor(id: FloorId): void {
    this.clearScene();
    this.floor = id;
    this.openedChests.clear();
    addWorldLights(this.renderer.scene, floorDef(id).light);
    this.level = buildLevel(this.renderer.scene, id);
    this.renderer.scene.fog = new THREE.FogExp2(0x07080a, this.level.def.fog);
    this.collision.set(this.level.colliders);
    this.player.x = this.level.spawn.x;
    this.player.z = this.level.spawn.z;
    this.player.state = "idle";
    this.renderer.scene.add(this.player.mesh);
    this.enemies = this.level.enemySpawns.map((s) => {
      const enemy = new Enemy(s.id, s.x, s.z);
      this.renderer.scene.add(enemy.mesh);
      return enemy;
    });
    this.camera.camera.position.set(this.player.x, 4.2, this.player.z - 3.2);
    this.toast(this.level.def.name);
    this.persist();
  }

  private clearScene(): void {
    this.vfx?.clear();
    const scene = this.renderer.scene;
    while (scene.children.length) scene.remove(scene.children[0]!);
    this.enemies = [];
    this.pickups = [];
  }
}
