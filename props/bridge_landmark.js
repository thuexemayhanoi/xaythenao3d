// Simple landmark/structure props around bridges, real size (m).
//   { "type": "bridge_landmark", "kind": "eiffel", "pos": [x,y,z], "height": 330 }   Eiffel tower silhouette for size comparisons
//   { "type": "bridge_landmark", "kind": "toll", "pos": [x,y,z], "lanes": 8, "rotY": 0 } toll plaza: road slab, canopy, booths, barriers
//   { "type": "bridge_landmark", "kind": "ferry", "pos": [x,0,z], "cross": 1200, "speed": 3 } car ferry going back and forth along x
//   { "type": "bridge_landmark", "kind": "yard", "pos": [x,0,z], "rotY": 0 }  precast yard on a quay: rows of steel deck boxes,
//       gantry crane over them, a floating crane barge at the quay edge carrying one box out to sea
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

function ferry() {
  const g = new THREE.Group();
  box(g, M(0xf3f3ee), 44, 2.4, 14, 0, 0.6, 0);
  box(g, M(0x2f7fd6), 44.2, 0.6, 14.2, 0, -0.2, 0);
  box(g, M(0x5b6068), 42, 0.2, 12, 0, 1.9, 0);
  box(g, M(0xf3f3ee), 6, 5, 3, 4, 4.4, -5.5);
  box(g, M(0x9fd4f2, { roughness: 0.2 }), 6.1, 1.2, 3.1, 4, 5.8, -5.5);
  for (const x of [-23, 23]) box(g, M(0xffc21a), 2, 0.3, 11, x, 2.2, 0, x > 0 ? 0.25 : -0.25);
  const cols = [0xd8382b, 0xf3f0e6, 0x2f7fd6, 0x2b2f36, 0xf2b705, 0x9aa3ad, 0x1d8f6a];
  let k = 0;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    if (r === 0 && c > 3) continue;
    const big = (r + c) % 5 === 0;
    box(g, M(cols[k++ % cols.length], { roughness: 0.5 }), big ? 9 : 4.4, big ? 3 : 1.4, 1.9, -16 + c * 6.2, big ? 3.5 : 2.7, -3 + r * 3.6);
  }
  return g;
}

function steelBarge() {
  const g = new THREE.Group();
  box(g, M(0x3d4a56), 50, 3, 14, 0, 0.5, 0);
  box(g, M(0x8c5a3c), 50.2, 0.6, 14.2, 0, -0.6, 0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) box(g, M(c % 2 ? 0x5a6470 : 0x4b5560), 18, 0.7, 0.9, r % 2 ? 10 : -10, 2.4 + Math.floor(c / 3) * 0.8, -5 + (c % 3) * 2.2 + r * 0.3);
  box(g, M(0xf3f0e6), 6, 4, 6, -20, 4, 0);
  box(g, M(0x2b2f36), 1, 5, 1, -20, 8, 0);
  return g;
}

function yard() {
  const g = new THREE.Group();
  box(g, M(0xb9b3a6, { roughness: 1 }), 240, 7, 130, 0, 0.5, 0);                // quay slab, top at +4
  box(g, M(0x6f6a62), 240, 1, 2, 0, 4.3, -64);                                     // quay edge
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {                         // finished deck boxes waiting
    box(g, M(0xeef0f2, { roughness: 0.5 }), 30, 4.5, 14, -85 + c * 34, 6.3, 10 + r * 18);
    box(g, M(0xd8382b), 30.2, 0.4, 14.2, -85 + c * 34, 8.7, 10 + r * 18);
  }
  for (let c = 0; c < 3; c++) box(g, M(0x8a96a3, { roughness: 0.6 }), 26, 3, 12, -60 + c * 40, 5.5, 52); // panels being welded
  for (const x of [-110, 110]) for (const z of [-2, 64]) box(g, M(0xffc21a), 3, 34, 3, x, 21, z); // gantry legs
  for (const z of [-2, 64]) box(g, M(0xffc21a), 224, 4, 3, 0, 38, z);
  box(g, M(0xe07a1f), 10, 4, 70, 30, 34, 31);                                       // gantry trolley
  const bargeG = new THREE.Group(); bargeG.position.set(-20, 0, -95); g.add(bargeG);
  box(bargeG, M(0x3d4a56), 70, 4, 26, 0, 0.8, 0);
  box(bargeG, M(0x8c5a3c), 70.2, 0.8, 26.2, 0, -0.8, 0);
  box(bargeG, M(0xeef0f2, { roughness: 0.5 }), 30, 4.5, 14, -10, 5.2, 0);
  box(bargeG, M(0xe07a1f), 8, 6, 8, 25, 5.8, 0);
  box(bargeG, M(0xe07a1f), 3, 60, 3, 18, 30, 0, 0.55);
  return g;
}

export default function bridgeLandmark(p) {
  if (p.kind === 'yard') { const group = yard(); return { group, update() {}, anchor: i => group.localToWorld(new THREE.Vector3(0, i ? 30 : 6, 0)) }; }
  if (p.kind === 'steelBarge') { const group = steelBarge(); return { group, update() {}, anchor: () => group.localToWorld(new THREE.Vector3(0, 3, 0)) }; }
  if (p.kind === 'ferry') {
    const group = new THREE.Group(), f = ferry(); group.add(f);
    const L = p.cross ?? 1000, v = p.speed ?? 3;
    return {
      group,
      update({ t }) { const k = (t * v / L) % 2, d = k > 1 ? 2 - k : k; f.position.x = (d - 0.5) * L; f.rotation.y = k > 1 ? Math.PI : 0; },
      anchor: () => f.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 3, 0)),
    };
  }
  const H = p.height ?? 330;
  const group = p.kind === 'toll' ? toll(p.lanes ?? 8) : p.kind === 'ruler' ? ruler(H, p.color ?? 0xffc21a) : eiffel(H);
  return { group, update() {}, anchor: i => group.localToWorld(new THREE.Vector3(0, i ? (p.kind === 'toll' ? 9 : H) : 0, 0)) };
}
