import * as THREE from "three";
import { mat, metal, stone } from "./materials";

export function pillar(height = 3.4): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, height, 8), stone(0x3d4148));
  shaft.position.y = height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.9), stone(0x4a4e55));
  cap.position.y = height;
  cap.castShadow = true;
  g.add(shaft, cap);
  return g;
}

export function torch(): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 6), mat(0x3a2a22));
  stick.position.y = 1.4;
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    mat(0xc4b49a, { emissive: 0xc47a3a, emit: 1.4, rough: 0.4 }),
  );
  flame.position.y = 1.82;
  const light = new THREE.PointLight(0xc4894a, 2.4, 11, 2);
  light.position.y = 1.85;
  g.add(stick, flame, light);
  return g;
}

export function chest(open = false): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.6), mat(0x4a3426, { rough: 0.75 }));
  base.position.y = 0.22;
  base.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.62), mat(0x5a4030, { rough: 0.7 }));
  lid.position.set(0, open ? 0.62 : 0.5, open ? -0.18 : 0);
  lid.rotation.x = open ? -0.9 : 0;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.12), metal(0xc4b49a));
  band.position.y = 0.28;
  g.add(base, lid, band);
  g.userData.lid = lid;
  return g;
}

export function brazier(): THREE.Group {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.28, 8), metal(0x6a7078));
  bowl.position.y = 0.7;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.7, 6), stone());
  stand.position.y = 0.35;
  const fire = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.4, 7),
    mat(0xc4b49a, { emissive: 0xc45a2a, emit: 1.6 }),
  );
  fire.position.y = 1.05;
  const light = new THREE.PointLight(0xc46a32, 3.2, 14, 2);
  light.position.y = 1.1;
  g.add(bowl, stand, fire, light);
  return g;
}

export function stairs(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.4), stone(0x454950));
    step.position.set(0, 0.09 + i * 0.18, -i * 0.38);
    step.receiveShadow = true;
    g.add(step);
  }
  return g;
}

export function crate(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), mat(0x4a3a2c, { rough: 0.85 }));
  mesh.position.y = 0.35;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function crystal(color: number): THREE.Group {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.35),
    mat(color, { rough: 0.2, metal: 0.3, emissive: color, emit: 0.8 }),
  );
  gem.position.y = 1.1;
  const light = new THREE.PointLight(color, 1.8, 8, 2);
  light.position.y = 1.1;
  g.add(gem, light);
  return g;
}

export function npcFigure(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 8), mat(color, { rough: 0.7 }));
  body.position.y = 0.85;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat(0xcbb8a4));
  head.position.y = 1.5;
  g.add(body, head);
  return g;
}

export function pickupMesh(color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18),
    mat(color, { rough: 0.25, metal: 0.4, emissive: color, emit: 0.55 }),
  );
  mesh.position.y = 0.45;
  mesh.castShadow = true;
  return mesh;
}
