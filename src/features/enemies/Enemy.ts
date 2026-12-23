import * as THREE from "three";
import type { ActorState, EnemyDef, StatusEffect } from "../../lib/types";
import { dist2, yawTo } from "../../lib/math/vec";
import { buildHumanoid, poseHumanoid, type HumanoidRig } from "../../lib/mesh/Humanoid";
import { enemyDef } from "./catalog";
import { tickStatuses, moveScale, addStatus } from "../combat/Status";
import type { CollisionWorld } from "../../lib/engine/Collision";
import type { Player } from "../player/Player";
import { uid } from "../../lib/math/rng";

export class Enemy {
  readonly id: string;
  readonly def: EnemyDef;
  readonly rig: HumanoidRig;
  x: number;
  z: number;
  yaw = 0;
  hp: number;
  radius: number;
  state: ActorState = "idle";
  attackTimer = 0;
  cooldown = 0;
  hurtTimer = 0;
  time = Math.random() * 10;
  status: StatusEffect[] = [];
  homeX: number;
  homeZ: number;
  projectileCd = 0;
  phase = 1;
  telegraph = 0;

  constructor(defId: string, x: number, z: number) {
    this.id = uid("en");
    this.def = enemyDef(defId);
    this.x = x;
    this.z = z;
    this.homeX = x;
    this.homeZ = z;
    this.hp = this.def.hp;
    this.radius = 0.4 * this.def.scale;
    const weapon =
      this.def.role === "ranged"
        ? "bow"
        : this.def.role === "caster" || this.def.role === "boss"
          ? "staff"
          : this.def.role === "tank"
            ? "axe"
            : "sword";
    this.rig = buildHumanoid({
      body: this.def.color,
      cloth: this.def.color,
      accent: this.def.accent,
      skin: 0x8a7a6c,
      scale: this.def.scale,
      weapon,
      bulky: this.def.role === "tank" || this.def.role === "boss",
    });
    this.syncMesh();
  }

  get mesh(): THREE.Group {
    return this.rig.root;
  }

  get alive(): boolean {
    return this.hp > 0;
  }

  syncMesh(): void {
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    const moving = this.state === "move" ? 1 : 0;
    const attack = this.state === "attack" ? 1 - this.attackTimer / 0.45 : 0;
    poseHumanoid(this.rig, this.time, moving, attack, false, !this.alive);
  }

  applyDamage(amount: number): void {
    if (!this.alive) return;
    this.hp -= amount;
    this.hurtTimer = 0.12;
    this.state = this.hp <= 0 ? "dead" : "hurt";
    if (this.hp <= 0) this.hp = 0;
    if (this.def.role === "boss") {
      const ratio = this.hp / this.def.hp;
      this.phase = ratio < 0.33 ? 3 : ratio < 0.66 ? 2 : 1;
    }
  }

  update(
    dt: number,
    player: Player,
    collision: CollisionWorld,
    onHitPlayer: (enemy: Enemy, ranged: boolean) => void,
  ): void {
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.projectileCd = Math.max(0, this.projectileCd - dt);
    tickStatuses(this.status, dt, (_id, potency) => this.applyDamage(potency));
    if (!this.alive) {
      this.syncMesh();
      return;
    }
    if (player.state === "dead") {
      this.state = "idle";
      this.syncMesh();
      return;
    }

    const dist = dist2(this, player);
    const leash = this.def.role === "boss" ? 11 : this.def.aggro * 0.7;
    const away = dist2(this, { x: this.homeX, z: this.homeZ });
    const sees = dist < this.def.aggro && away < leash && collision.los(this.x, this.z, player.x, player.z);
    if (!sees) {
      this.returnHome(dt, collision);
      this.syncMesh();
      return;
    }

    this.yaw = yawTo(this, player);
    const speed = this.def.speed * moveScale(this.status) * (this.phase === 3 ? 1.2 : 1);

    if (this.def.role === "ranged" || this.def.role === "caster") {
      this.rangedBrain(dt, dist, speed, player, collision, onHitPlayer);
    } else if (this.def.role === "skirmisher") {
      this.skirmishBrain(dt, dist, speed, player, collision, onHitPlayer);
    } else {
      this.meleeBrain(dt, dist, speed, player, collision, onHitPlayer);
    }
    this.syncMesh();
  }

  private returnHome(dt: number, collision: CollisionWorld): void {
    const d = dist2(this, { x: this.homeX, z: this.homeZ });
    if (d < 0.3) {
      this.state = "idle";
      return;
    }
    this.yaw = yawTo(this, { x: this.homeX, z: this.homeZ });
    const next = collision.move(
      this.x,
      this.z,
      Math.sin(this.yaw) * this.def.speed * 0.6 * dt,
      Math.cos(this.yaw) * this.def.speed * 0.6 * dt,
      this.radius,
    );
    this.x = next.x;
    this.z = next.z;
    this.state = "move";
  }

  private meleeBrain(
    dt: number,
    dist: number,
    speed: number,
    player: Player,
    collision: CollisionWorld,
    onHitPlayer: (enemy: Enemy, ranged: boolean) => void,
  ): void {
    if (this.state === "attack") {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0.18 && this.attackTimer + dt > 0.18) {
        if (dist2(this, player) <= this.def.range + 0.4) onHitPlayer(this, false);
      }
      if (this.attackTimer <= 0) {
        this.state = "idle";
        this.cooldown = this.def.role === "boss" ? 0.7 : 1.05;
      }
      return;
    }
    if (dist > this.def.range) {
      this.stepToward(player, speed, dt, collision);
      return;
    }
    if (this.cooldown <= 0) {
      this.state = "attack";
      this.attackTimer = this.def.role === "boss" && this.phase >= 2 ? 0.38 : 0.48;
      if (this.def.role === "boss" && this.phase === 3) addStatus(player.status, "burn", 2.5, 3);
    } else {
      this.state = "idle";
    }
  }

  private rangedBrain(
    dt: number,
    dist: number,
    speed: number,
    player: Player,
    collision: CollisionWorld,
    onHitPlayer: (enemy: Enemy, ranged: boolean) => void,
  ): void {
    if (dist < 5) {
      this.yaw = yawTo(player, this);
      this.stepToward({ x: this.x + Math.sin(this.yaw), z: this.z + Math.cos(this.yaw) }, speed, dt, collision);
      this.yaw = yawTo(this, player);
    } else if (dist > this.def.range) {
      this.stepToward(player, speed, dt, collision);
    } else {
      this.state = "idle";
    }
    if (this.projectileCd <= 0 && dist <= this.def.range && collision.los(this.x, this.z, player.x, player.z)) {
      this.projectileCd = this.def.role === "caster" ? 2.1 : 1.7;
      this.state = "cast";
      onHitPlayer(this, true);
    }
  }

  private skirmishBrain(
    dt: number,
    dist: number,
    speed: number,
    player: Player,
    collision: CollisionWorld,
    onHitPlayer: (enemy: Enemy, ranged: boolean) => void,
  ): void {
    if (this.def.id === "bomber" && dist < 1.8 && this.cooldown <= 0) {
      onHitPlayer(this, false);
      this.applyDamage(999);
      return;
    }
    const flank = this.yaw + Math.PI / 2;
    if (dist > this.def.range + 0.4) {
      const tx = player.x + Math.sin(flank) * 1.4;
      const tz = player.z + Math.cos(flank) * 1.4;
      this.stepToward({ x: tx, z: tz }, speed, dt, collision);
    } else if (this.cooldown <= 0) {
      this.state = "attack";
      this.attackTimer = 0.32;
      this.cooldown = 0.8;
      onHitPlayer(this, false);
    }
  }

  private stepToward(
    target: { x: number; z: number },
    speed: number,
    dt: number,
    collision: CollisionWorld,
  ): void {
    this.yaw = yawTo(this, target);
    const next = collision.move(
      this.x,
      this.z,
      Math.sin(this.yaw) * speed * dt,
      Math.cos(this.yaw) * speed * dt,
      this.radius,
    );
    this.x = next.x;
    this.z = next.z;
    this.state = "move";
  }
}
