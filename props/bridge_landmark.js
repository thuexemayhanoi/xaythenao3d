// Simple landmark/structure props around bridges, real size (m).
//   { "type": "bridge_landmark", "kind": "eiffel", "pos": [x,y,z], "height": 330 }   Eiffel tower silhouette for size comparisons
//   { "type": "bridge_landmark", "kind": "toll", "pos": [x,y,z], "lanes": 8, "rotY": 0 } toll plaza: road slab, canopy, booths, barriers
//   { "type": "bridge_landmark", "kind": "ruler", "pos": [x,y,z], "height": 343, "color": 0xffc21a } vertical measuring pole with ticks
// anchor(0) = base, anchor(1) = top.
import * as THREE from 'three';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const box = (g, m, sx, sy, sz, x, y, z, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };

function eiffel(H) {
  const g = new THREE.Group(), m = M(0x8a6a4a, { metalness: 0.2 }), k = H / 330;
  // four curved legs as stacked tapered segments, three platforms, spire
  const legPts = [[62, 0], [46, 30], [34, 57], [22, 100], [12, 160], [6, 220], [3.5, 276], [2, 300]].map(([r, y]) => [r * k, y * k]);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (let i = 0; i < legPts.length - 1; i++) {
      const [r0, y0] = legPts[i], [r1, y1] = legPts[i + 1];
      const a = new THREE.Vector3(sx * r0, y0, sz * r0), b = new THREE.Vector3(sx * r1 * (i > 3 ? 0.6 : 1), y1, sz * r1 * (i > 3 ? 0.6 : 1));
      const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, 9 * k * (1 - i / 8)), d.length(), Math.max(2, 9 * k * (1 - i / 8))), m);
      o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; g.add(o);
    }
  }
  for (const [y, w] of [[57, 70], [115, 40], [276, 12]]) box(g, M(0x6e5238), w * k, 4 * k, w * k, 0, y * k, 0);
  box(g, m, 3 * k, 30 * k, 3 * k, 0, 315 * k, 0);
  // arches between legs at the first level
  for (const r of [0, Math.PI / 2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(40 * k, 2.2 * k, 6, 24, Math.PI), m); t.position.y = 14 * k; t.rotation.y = r; g.add(t); }
  return g;
}

function toll(lanes) {
  const g = new THREE.Group(), lw = 3.6, W = lanes * lw + 6, L = 120;
  box(g, M(0x3e434b), L, 0.4, W, 0, 0.2, 0);
  box(g, M(0xeef0f2), 26, 1.2, W + 4, 0, 9, 0);
  box(g, M(0x2f7fd6), 26.2, 0.5, W + 4.2, 0, 8.3, 0);
  for (let i = 0; i <= lanes; i++) {
    const z = -W / 2 + 3 + i * lw;
    box(g, M(0xdcd8cf), 6, 3, 1.4, 0, 1.9, z);
    box(g, M(0x9fd4f2, { roughness: 0.2 }), 2.2, 1.6, 1.5, 0, 2.6, z);
    box(g, M(0xbfc4c9), 0.5, 8, 0.5, 2.5, 4.4, z);
    if (i < lanes) { box(g, M(0xff4a3a), 0.15, 0.15, lw * 0.8, -4, 1.1, z + lw / 2); box(g, M(0x44ff88, { emissive: 0x22aa44 }), 0.3, 0.5, 0.3, 0, 7.4, z + lw / 2); }
  }
  for (let i = 1; i < lanes; i++) for (let x = -L / 2 + 4; x < L / 2; x += 9) if (Math.abs(x) > 16) box(g, M(0xf5f5f0), 4, 0.05, 0.18, x, 0.43, -W / 2 + 3 + i * lw);
  return g;
}

function ruler(H, color) {
  const g = new THREE.Group();
  box(g, M(color, { emissive: color, emissiveIntensity: 0.25 }), 2.2, H, 2.2, 0, H / 2, 0);
  for (let y = 0; y <= H; y += H / 10) box(g, M(0x22303f), 7, 1, 1, 0, y, 0);
  return g;
}

export default function bridgeLandmark(p) {
  const H = p.height ?? 330;
  const group = p.kind === 'toll' ? toll(p.lanes ?? 8) : p.kind === 'ruler' ? ruler(H, p.color ?? 0xffc21a) : eiffel(H);
  return { group, update() {}, anchor: i => group.localToWorld(new THREE.Vector3(0, i ? (p.kind === 'toll' ? 9 : H) : 0, 0)) };
}
