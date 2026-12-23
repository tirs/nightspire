import * as THREE from "three";
import { mat } from "./materials";

interface Burst {
  mesh: THREE.Mesh;
  life: number;
  max: number;
  vel: THREE.Vector3;
}

export class VfxWorld {
  private bursts: Burst[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  hit(x: number, y: number, z: number, color: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 6, 6),
        mat(color, { emissive: color, emit: 1.2, rough: 0.3 }),
      );
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.bursts.push({
        mesh,
        life: 0.35,
        max: 0.35,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4),
      });
    }
  }

  ring(x: number, z: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.35, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    this.scene.add(mesh);
    this.bursts.push({
      mesh,
      life: 0.4,
      max: 0.4,
      vel: new THREE.Vector3(0, 0, 0),
    });
  }

  update(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]!;
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.vel.y -= 6 * dt;
      const t = Math.max(0, b.life / b.max);
      b.mesh.scale.setScalar(0.4 + (1 - t) * 1.8);
      const material = b.mesh.material;
      if (!Array.isArray(material) && "opacity" in material) {
        material.transparent = true;
        material.opacity = t;
      }
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        this.bursts.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const b of this.bursts) this.scene.remove(b.mesh);
    this.bursts = [];
  }
}
