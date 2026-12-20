// Procedural ground: desert dunes, grassland, optional river strip. Flat pad around the site.
import * as THREE from 'three';
import { fbm } from './noise.js';
import { PALETTE } from './materials.js';

const TYPES = {
  desert: { low: PALETTE.sandDark, high: PALETTE.sand, amp: 6, scale: 1 / 90 },
  grass: { low: 0x6b9e4c, high: 0x93c46a, amp: 4, scale: 1 / 70 },
  rock: { low: 0x7d6e60, high: PALETTE.rock, amp: 18, scale: 1 / 120 },
};

// river: { x, width } runs along z at x (world units); flatRadius keeps the building site level.
export function makeTerrain({ size = 2000, segments = 200, type = 'desert', flatRadius = 200, seed = 3, river = null, holes = [] } = {}) {
  // holes: [{x0, z0, x1, z1, depth}] hạ mặt đất xuống -depth trong vùng chữ nhật (hào, hố, mặt cắt dưới đất)
  const t = TYPES[type];
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lo = new THREE.Color(t.low), hi = new THREE.Color(t.high), c = new THREE.Color();
  const waterC = new THREE.Color(PALETTE.water), bankC = new THREE.Color(0x6fae4a);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = fbm(x * t.scale, z * t.scale, seed, 5);
    const r = Math.hypot(x, z);
    const pad = THREE.MathUtils.smoothstep(r, flatRadius, flatRadius * 1.6);
    let y = (n - 0.45) * t.amp * 2 * pad;
    c.copy(lo).lerp(hi, THREE.MathUtils.clamp(n * 1.4 - 0.2, 0, 1));
    if (river) {
      const d = Math.abs(x - river.x);
      if (d < river.width / 2) { y = -1.5; c.copy(waterC); }
      else if (d < river.width / 2 + river.bank) { y = Math.min(y, 0.2); c.copy(bankC); }
    }
    for (const hl of holes) if (x >= hl.x0 && x <= hl.x1 && z >= hl.z0 && z <= hl.z1) y = Math.min(y, -(hl.depth ?? 20));
    pos.setY(i, y);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}
