import type { FloorId } from "../../lib/types";

export type RoomKind = "start" | "combat" | "treasure" | "elite" | "boss" | "exit" | "hub";

export interface RoomDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: RoomKind;
  enemies?: { id: string; ox: number; oz: number }[];
}

export interface LinkDef {
  a: string;
  b: string;
}

export interface FloorDef {
  id: FloorId;
  name: string;
  subtitle: string;
  fog: number;
  light: number;
  floorColor: number;
  wallColor: number;
  rooms: RoomDef[];
  links: LinkDef[];
  next?: FloorId;
  requiresFlag?: string;
}

export interface BuiltLevel {
  def: FloorDef;
  spawn: { x: number; z: number };
  colliders: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  enemySpawns: { id: string; x: number; z: number }[];
  chests: { x: number; z: number; loot: string[] }[];
  npcs: { id: string; name: string; x: number; z: number; role: "keeper" | "smith" | "shrine" }[];
  exits: { x: number; z: number; to: FloorId; label: string }[];
  hazards: { x: number; z: number; r: number; dps: number; type: "fire" | "frost" }[];
}
