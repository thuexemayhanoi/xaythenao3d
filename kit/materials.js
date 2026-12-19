// Jared-Owen-like look: clean, saturated, matte materials. One cached material per colour.
import * as THREE from 'three';

export const PALETTE = {
  limestone: 0xe6c88f, limestoneDark: 0xc9a66b, coreStone: 0xd4924a, casing: 0xf4ecd8, granite: 0xb5544a,
  sand: 0xedc77e, sandDark: 0xd9ab5e, grass: 0x7cc35a, water: 0x3aa0d8, rock: 0x9b8a78,
  wood: 0xa8743f, rope: 0xd8c08a, skin: 0xc68a5a, skinDark: 0x8d5a36,
  shirtWhite: 0xf3f0e6, shirtBlue: 0x2f7fd6, shirtOrange: 0xf28c28,
  craneYellow: 0xffc21a, truckOrange: 0xff7a1a, steel: 0x8a96a3, steelDark: 0x4b5560,
  tire: 0x22252a, glass: 0x9fd4f2, hardhat: 0xffd21f, concrete: 0xc9c9c4,
};

const cache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.0, ...opts }));
  }
  return cache.get(key);
}

// Mesh helper that also turns shadows on.
export function mesh(geo, material) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
