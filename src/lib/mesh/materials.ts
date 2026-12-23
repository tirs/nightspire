import * as THREE from "three";

const cache = new Map<string, THREE.MeshStandardMaterial>();

export function mat(
  color: number,
  opts: { rough?: number; metal?: number; emissive?: number; emit?: number } = {},
): THREE.MeshStandardMaterial {
  const key = `${color}:${opts.rough ?? 0.7}:${opts.metal ?? 0.1}:${opts.emissive ?? 0}:${opts.emit ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.7,
    metalness: opts.metal ?? 0.1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emit ?? 0,
  });
  cache.set(key, material);
  return material;
}

export function stone(color = 0x3a3d42): THREE.MeshStandardMaterial {
  return mat(color, { rough: 0.92, metal: 0.04 });
}

export function metal(color = 0x8a9098): THREE.MeshStandardMaterial {
  return mat(color, { rough: 0.38, metal: 0.72 });
}
