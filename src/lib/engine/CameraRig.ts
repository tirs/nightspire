import * as THREE from "three";
import { damp } from "../math/vec";

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = 0.38;
  distance = 6.4;
  shake = 0;
  private target = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private look = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 220);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  addLook(dx: number, dy: number): void {
    this.yaw -= dx * 0.0022;
    this.pitch = Math.max(0.12, Math.min(1.05, this.pitch + dy * 0.0018));
  }

  punch(amount: number): void {
    this.shake = Math.min(0.45, this.shake + amount);
  }

  update(
    dt: number,
    x: number,
    y: number,
    z: number,
    lockX?: number,
    lockZ?: number,
    clear?: (fromX: number, fromZ: number, toX: number, toZ: number) => number,
  ): void {
    if (lockX !== undefined && lockZ !== undefined) {
      const want = Math.atan2(lockX - x, lockZ - z);
      let d = want - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 6);
    }
    this.target.set(x, y + 1.35, z);
    const cp = Math.cos(this.pitch);
    let dist = this.distance;
    const rawX = x - Math.sin(this.yaw) * dist * cp;
    const rawZ = z - Math.cos(this.yaw) * dist * cp;
    if (clear) dist *= clear(x, z, rawX, rawZ);
    this.desired.set(
      x - Math.sin(this.yaw) * dist * cp,
      y + 1.55 + Math.sin(this.pitch) * dist,
      z - Math.cos(this.yaw) * dist * cp,
    );
    this.camera.position.x = damp(this.camera.position.x, this.desired.x, 10, dt);
    this.camera.position.y = damp(this.camera.position.y, this.desired.y, 10, dt);
    this.camera.position.z = damp(this.camera.position.z, this.desired.z, 10, dt);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-8 * dt);
    } else {
      this.shake = 0;
    }
    this.look.copy(this.target);
    this.camera.lookAt(this.look);
  }
}
