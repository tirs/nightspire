import type { Aabb, Vec2 } from "../types";
import { circleHitsAabb, resolveCircleAabb } from "../math/vec";

export class CollisionWorld {
  colliders: Aabb[] = [];

  set(colliders: Aabb[]): void {
    this.colliders = colliders;
  }

  blocked(x: number, z: number, radius: number): boolean {
    for (const box of this.colliders) {
      if (circleHitsAabb(x, z, radius, box)) return true;
    }
    return false;
  }

  move(x: number, z: number, dx: number, dz: number, radius: number): Vec2 {
    let nx = x + dx;
    let nz = z + dz;
    for (let i = 0; i < 3; i++) {
      for (const box of this.colliders) {
        const resolved = resolveCircleAabb(nx, nz, radius, box);
        nx = resolved.x;
        nz = resolved.z;
      }
    }
    return { x: nx, z: nz };
  }

  los(ax: number, az: number, bx: number, bz: number): boolean {
    const steps = 12;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (this.blocked(x, z, 0.15)) return false;
    }
    return true;
  }

  cameraClear(fromX: number, fromZ: number, toX: number, toZ: number): number {
    const steps = 16;
    let last = 0.18;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = fromX + (toX - fromX) * t;
      const z = fromZ + (toZ - fromZ) * t;
      if (this.blocked(x, z, 0.28)) return last;
      last = t;
    }
    return 1;
  }
}
