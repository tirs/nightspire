import * as THREE from "three";
import { mat, metal } from "./materials";

export interface HumanoidRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weapon: THREE.Group;
  cape: THREE.Mesh;
}

export interface HumanoidLook {
  body: number;
  cloth: number;
  accent: number;
  skin: number;
  scale: number;
  weapon: "sword" | "axe" | "bow" | "staff" | "none";
  bulky?: boolean;
}

function limb(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildHumanoid(look: HumanoidLook): HumanoidRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  const weapon = new THREE.Group();

  const body = mat(look.body, { rough: 0.55, metal: 0.25 });
  const cloth = mat(look.cloth, { rough: 0.8, metal: 0.05 });
  const accent = mat(look.accent, { rough: 0.4, metal: 0.45, emissive: look.accent, emit: 0.18 });
  const skin = mat(look.skin, { rough: 0.7, metal: 0.02 });
  const bulk = look.bulky ? 1.18 : 1;

  hips.position.y = 0.92 * look.scale;
  const pelvis = limb(0.42 * bulk, 0.22, 0.26, cloth);
  hips.add(pelvis);

  torso.position.y = 0.28;
  const chest = limb(0.5 * bulk, 0.52, 0.3, body);
  chest.position.y = 0.22;
  const belt = limb(0.52 * bulk, 0.08, 0.32, accent);
  belt.position.y = -0.04;
  torso.add(chest, belt);

  head.position.y = 0.58;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skin);
  skull.castShadow = true;
  const helm = limb(0.34, 0.16, 0.34, body);
  helm.position.y = 0.08;
  const visor = limb(0.28, 0.05, 0.08, accent);
  visor.position.set(0, 0.02, 0.14);
  head.add(skull, helm, visor);

  armL.position.set(-0.34 * bulk, 0.4, 0);
  armR.position.set(0.34 * bulk, 0.4, 0);
  const upperL = limb(0.14, 0.34, 0.14, body);
  upperL.position.y = -0.16;
  const upperR = upperL.clone();
  const handL = limb(0.12, 0.12, 0.12, skin);
  handL.position.y = -0.38;
  const handR = handL.clone();
  armL.add(upperL, handL);
  armR.add(upperR, handR);

  legL.position.set(-0.12, -0.08, 0);
  legR.position.set(0.12, -0.08, 0);
  const thighL = limb(0.16, 0.42, 0.16, cloth);
  thighL.position.y = -0.22;
  const thighR = thighL.clone();
  const bootL = limb(0.17, 0.16, 0.24, body);
  bootL.position.set(0, -0.48, 0.03);
  const bootR = bootL.clone();
  legL.add(thighL, bootL);
  legR.add(thighR, bootR);

  weapon.position.set(0, -0.38, 0.04);
  attachWeapon(weapon, look.weapon, look.accent);
  armR.add(weapon);

  const cape = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.85),
    mat(look.cloth, { rough: 0.9, metal: 0.02 }),
  );
  cape.position.set(0, 0.05, -0.18);
  cape.rotation.x = 0.15;
  torso.add(cape);

  torso.add(head, armL, armR);
  hips.add(torso, legL, legR);
  root.add(hips);
  root.scale.setScalar(look.scale);

  return { root, hips, torso, head, armL, armR, legL, legR, weapon, cape };
}

function attachWeapon(group: THREE.Group, kind: HumanoidLook["weapon"], accent: number): void {
  if (kind === "none") return;
  if (kind === "sword") {
    const blade = limb(0.06, 0.85, 0.02, metal(0xb7c0c8));
    blade.position.y = -0.5;
    const guard = limb(0.22, 0.04, 0.06, metal(accent));
    guard.position.y = -0.08;
    const grip = limb(0.05, 0.16, 0.05, mat(0x3a2a22, { rough: 0.8 }));
    group.add(blade, guard, grip);
    return;
  }
  if (kind === "axe") {
    const haft = limb(0.05, 0.9, 0.05, mat(0x3a2a22, { rough: 0.85 }));
    haft.position.y = -0.4;
    const head = limb(0.28, 0.18, 0.06, metal(0x9aa3ab));
    head.position.set(0.1, -0.78, 0);
    group.add(haft, head);
    return;
  }
  if (kind === "bow") {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 16, Math.PI), metal(0x6b5344));
    bow.rotation.z = Math.PI / 2;
    bow.position.y = -0.3;
    group.add(bow);
    return;
  }
  const shaft = limb(0.045, 1.05, 0.045, mat(0x4a3b30, { rough: 0.8 }));
  shaft.position.y = -0.45;
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 8),
    mat(accent, { rough: 0.3, metal: 0.2, emissive: accent, emit: 0.7 }),
  );
  orb.position.y = -1.0;
  group.add(shaft, orb);
}

export function poseHumanoid(
  rig: HumanoidRig,
  time: number,
  moving: number,
  attack: number,
  blocking: boolean,
  dead: boolean,
): void {
  if (dead) {
    rig.hips.rotation.x = 1.25;
    rig.hips.position.y = 0.28;
    return;
  }
  rig.hips.rotation.x = 0;
  rig.hips.position.y = 0.92 * rig.root.scale.x;
  const stride = Math.sin(time * 9) * moving;
  rig.legL.rotation.x = stride * 0.7;
  rig.legR.rotation.x = -stride * 0.7;
  rig.armL.rotation.x = -stride * 0.45;
  rig.torso.rotation.y = stride * 0.08;
  rig.cape.rotation.x = 0.15 + moving * 0.2 + Math.sin(time * 6) * 0.04;
  if (blocking) {
    rig.armL.rotation.x = -1.1;
    rig.armL.rotation.z = 0.4;
    rig.armR.rotation.x = -0.4;
  } else if (attack > 0) {
    const swing = Math.sin(attack * Math.PI);
    rig.armR.rotation.x = -0.4 - swing * 1.6;
    rig.armR.rotation.z = swing * 0.5;
    rig.torso.rotation.y = swing * 0.35;
  } else {
    rig.armR.rotation.x = stride * 0.45;
    rig.armR.rotation.z = 0;
    rig.armL.rotation.z = 0;
  }
}
