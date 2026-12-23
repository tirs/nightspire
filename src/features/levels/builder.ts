import * as THREE from "three";
import type { Aabb } from "../../lib/types";
import { stone } from "../../lib/mesh/materials";
import { brazier, chest, crate, crystal, npcFigure, pillar, stairs, torch } from "../../lib/mesh/Props";
import type { BuiltLevel, FloorDef, RoomDef } from "./types";
import { floorDef } from "./floors";

const WALL_H = 3.2;
const WALL_T = 0.6;
const DOOR = 3.4;

function roomById(def: FloorDef, id: string): RoomDef {
  const room = def.rooms.find((r) => r.id === id);
  if (!room) throw new Error(`Missing room ${id}`);
  return room;
}

function addBox(
  scene: THREE.Scene,
  colliders: Aabb[],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: number,
  collide: boolean,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone(color));
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (collide) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }
}

function wallRun(
  scene: THREE.Scene,
  colliders: Aabb[],
  x: number,
  z: number,
  w: number,
  d: number,
  color: number,
): void {
  addBox(scene, colliders, x, z, w, d, WALL_H, color, true);
}

export function buildLevel(scene: THREE.Scene, floorId: string): BuiltLevel {
  const def = floorDef(floorId);
  const colliders: Aabb[] = [];
  const enemySpawns: BuiltLevel["enemySpawns"] = [];
  const chests: BuiltLevel["chests"] = [];
  const npcs: BuiltLevel["npcs"] = [];
  const exits: BuiltLevel["exits"] = [];
  const hazards: BuiltLevel["hazards"] = [];

  const bounds = def.rooms.reduce(
    (acc, room) => ({
      minX: Math.min(acc.minX, room.x - room.w / 2 - 8),
      maxX: Math.max(acc.maxX, room.x + room.w / 2 + 8),
      minZ: Math.min(acc.minZ, room.z - room.d / 2 - 8),
      maxZ: Math.max(acc.maxZ, room.z + room.d / 2 + 8),
    }),
    { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
  );

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(bounds.maxX - bounds.minX + 20, bounds.maxZ - bounds.minZ + 20),
    stone(def.floorColor),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  for (const room of def.rooms) {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(room.w, 0.08, room.d), stone(def.floorColor));
    floor.position.set(room.x, 0.04, room.z);
    floor.receiveShadow = true;
    scene.add(floor);

    const hw = room.w / 2;
    const hd = room.d / 2;
    const doors = doorSides(def, room);
    wallAlongX(scene, colliders, room.x, room.z - hd, room.w + WALL_T, def.wallColor, doors.has("s"));
    wallAlongX(scene, colliders, room.x, room.z + hd, room.w + WALL_T, def.wallColor, doors.has("n"));
    wallAlongZ(scene, colliders, room.x - hw, room.z, room.d, def.wallColor, doors.has("w"));
    wallAlongZ(scene, colliders, room.x + hw, room.z, room.d, def.wallColor, doors.has("e"));

    const p1 = pillar();
    p1.position.set(room.x - hw + 1.2, 0, room.z - hd + 1.2);
    const p2 = pillar();
    p2.position.set(room.x + hw - 1.2, 0, room.z + hd - 1.2);
    scene.add(p1, p2);

    const t = torch();
    t.position.set(room.x - hw + 0.8, 0, room.z);
    scene.add(t);

    if (room.kind === "treasure") {
      const c = chest();
      c.position.set(room.x, 0, room.z);
      scene.add(c);
      chests.push({
        x: room.x,
        z: room.z,
        loot: def.id === "ashen" ? ["ash_saber", "minor_tonic"] : def.id === "crypt" ? ["crypt_falchion", "greater_tonic"] : ["foundry_cleaver", "cinder_core"],
      });
      const box = crate();
      box.position.set(room.x + 2, 0.35, room.z - 1.5);
      scene.add(box);
    }

    if (room.kind === "boss") {
      const fire = brazier();
      fire.position.set(room.x - 4, 0, room.z + 4);
      const fire2 = brazier();
      fire2.position.set(room.x + 4, 0, room.z + 4);
      scene.add(fire, fire2);
    }

    if (room.enemies) {
      for (const spawn of room.enemies) {
        enemySpawns.push({ id: spawn.id, x: room.x + spawn.ox, z: room.z + spawn.oz });
      }
    }
  }

  for (const link of def.links) {
    const a = roomById(def, link.a);
    const b = roomById(def, link.b);
    carveCorridor(scene, colliders, a, b, def);
  }

  const start = def.rooms.find((r) => r.kind === "start" || r.kind === "hub") ?? def.rooms[0]!;
  const spawn = { x: start.x, z: def.id === "hub" ? start.z - 1.6 : start.z };

  if (def.id === "hub") {
    dressHub(scene, npcs, exits);
  } else {
    exits.push({ x: start.x, z: start.z - start.d / 2 + 1.1, to: "hub", label: "Return to Ember Rest" });
    const stair = stairs();
    stair.position.set(start.x, 0, start.z - start.d / 2 + 1.1);
    scene.add(stair);
    if (def.next) {
      const boss = def.rooms.find((r) => r.kind === "boss")!;
      exits.push({
        x: boss.x,
        z: boss.z + boss.d / 2 - 1.4,
        to: def.next,
        label: `Descend to ${floorDef(def.next).name}`,
      });
    }
    if (def.id === "crypt") {
      hazards.push({ x: -16, z: 0, r: 2.2, dps: 6, type: "frost" });
    }
    if (def.id === "foundry") {
      hazards.push({ x: 16, z: 0, r: 2, dps: 8, type: "fire" });
      hazards.push({ x: 0, z: 16, r: 1.8, dps: 8, type: "fire" });
    }
  }

  return { def, spawn, colliders, enemySpawns, chests, npcs, exits, hazards };
}

function carveCorridor(
  scene: THREE.Scene,
  colliders: Aabb[],
  a: RoomDef,
  b: RoomDef,
  def: FloorDef,
): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (Math.abs(dx) > Math.abs(dz)) {
    const x = (a.x + b.x) / 2;
    const z = (a.z + b.z) / 2;
    const w = Math.abs(dx) - a.w / 2 - b.w / 2 + 1.2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, w), 0.08, 3.2), stone(def.floorColor));
    floor.position.set(x, 0.04, z);
    floor.receiveShadow = true;
    scene.add(floor);
    wallRun(scene, colliders, x, z - 1.8, Math.max(2, w), WALL_T, def.wallColor);
    wallRun(scene, colliders, x, z + 1.8, Math.max(2, w), WALL_T, def.wallColor);
  } else {
    const x = (a.x + b.x) / 2;
    const z = (a.z + b.z) / 2;
    const d = Math.abs(dz) - a.d / 2 - b.d / 2 + 1.2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, Math.max(2, d)), stone(def.floorColor));
    floor.position.set(x, 0.04, z);
    floor.receiveShadow = true;
    scene.add(floor);
    wallRun(scene, colliders, x - 1.8, z, WALL_T, Math.max(2, d), def.wallColor);
    wallRun(scene, colliders, x + 1.8, z, WALL_T, Math.max(2, d), def.wallColor);
  }
}

function doorSides(def: FloorDef, room: RoomDef): Set<"n" | "s" | "e" | "w"> {
  const sides = new Set<"n" | "s" | "e" | "w">();
  for (const link of def.links) {
    const otherId = link.a === room.id ? link.b : link.b === room.id ? link.a : null;
    if (!otherId) continue;
    const other = roomById(def, otherId);
    const dx = other.x - room.x;
    const dz = other.z - room.z;
    if (Math.abs(dx) > Math.abs(dz)) sides.add(dx > 0 ? "e" : "w");
    else sides.add(dz > 0 ? "n" : "s");
  }
  return sides;
}

function wallAlongX(
  scene: THREE.Scene,
  colliders: Aabb[],
  x: number,
  z: number,
  width: number,
  color: number,
  gap: boolean,
): void {
  if (!gap) {
    wallRun(scene, colliders, x, z, width, WALL_T, color);
    return;
  }
  const side = Math.max(0.4, (width - DOOR) / 2);
  wallRun(scene, colliders, x - (DOOR + side) / 2, z, side, WALL_T, color);
  wallRun(scene, colliders, x + (DOOR + side) / 2, z, side, WALL_T, color);
  addLintel(scene, x, z, DOOR, WALL_T, color);
}

function wallAlongZ(
  scene: THREE.Scene,
  colliders: Aabb[],
  x: number,
  z: number,
  depth: number,
  color: number,
  gap: boolean,
): void {
  if (!gap) {
    wallRun(scene, colliders, x, z, WALL_T, depth, color);
    return;
  }
  const side = Math.max(0.4, (depth - DOOR) / 2);
  wallRun(scene, colliders, x, z - (DOOR + side) / 2, WALL_T, side, color);
  wallRun(scene, colliders, x, z + (DOOR + side) / 2, WALL_T, side, color);
  addLintel(scene, x, z, WALL_T, DOOR, color);
}

function addLintel(scene: THREE.Scene, x: number, z: number, w: number, d: number, color: number): void {
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), stone(color));
  lintel.position.set(x, WALL_H - 0.28, z);
  lintel.castShadow = true;
  scene.add(lintel);
}

function dressHub(
  scene: THREE.Scene,
  npcs: BuiltLevel["npcs"],
  exits: BuiltLevel["exits"],
): void {
  const fire = brazier();
  fire.position.set(0, 0, 0);
  scene.add(fire);
  const gem = crystal(0x8a9a86);
  gem.position.set(0, 0, 5);
  scene.add(gem);

  const keeper = npcFigure(0x4a4038);
  keeper.position.set(-4, 0, 2);
  scene.add(keeper);
  npcs.push({ id: "keeper", name: "Hall Keeper", x: -4, z: 2, role: "keeper" });

  const smith = npcFigure(0x3a4048);
  smith.position.set(4, 0, 2);
  scene.add(smith);
  npcs.push({ id: "smith", name: "Rest Smith", x: 4, z: 2, role: "smith" });

  const shrine = npcFigure(0x3a4440);
  shrine.position.set(0, 0, 6);
  scene.add(shrine);
  npcs.push({ id: "shrine", name: "Ember Shrine", x: 0, z: 6, role: "shrine" });

  exits.push({ x: 0, z: -7, to: "ashen", label: "Enter the Ashen Halls" });
  exits.push({ x: -8, z: -7, to: "crypt", label: "Enter the Flooded Crypt" });
  exits.push({ x: 8, z: -7, to: "foundry", label: "Enter the Cinder Foundry" });
  exits.push({ x: 0, z: 8, to: "summit", label: "Climb the Summit" });
}
