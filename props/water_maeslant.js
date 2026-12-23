// Maeslantkering: hai cánh cửa cong khổng lồ nằm trong ụ khô hai bên bờ, xoay ra giữa luồng và khép lại khi bão.
// { type: 'water_maeslant', id, pos, rotY, channel: 360 (m), arm: 237, gateH: 22, close: 'u' | [p0, p1] }
// Luồng chạy dọc z. Neo ":0" giữa luồng, ":1" khớp cầu bờ trái, ":2" cánh cửa phải.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { makeWater, WATER } from './sea.js';

export default function waterMaeslant(p) {
  const C = p.channel ?? 360, A = p.arm ?? 237, Hg = p.gateH ?? 22;
  const group = new THREE.Group();
  const bank = (s) => { const m = mesh(new THREE.BoxGeometry(900, 14, 900), mat(0x86b85c)); m.position.set(s * (C / 2 + 450), 0, 0); m.receiveShadow = true; group.add(m); };
  bank(-1); bank(1);
  const w = makeWater({ rect: [-C / 2 - 5, -1500, C / 2 + 5, 1500], depth: 1, color: WATER.sea }); w.setSpan(-18, 4); group.add(w.mesh);
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * (C / 2 + 60), 8, 120); group.add(pivot);
    const ball = mesh(new THREE.SphereGeometry(8, 16, 12), mat(0x7d8a96)); pivot.add(ball);
    // truss arms (two chords) and curved gate at the end
    for (const y of [-4, 8]) { const ch = mesh(new THREE.BoxGeometry(A, 2.5, 2.5), mat(0xf2f2ee)); ch.position.set(-s * A / 2, y, 0); ch.rotation.z = s * Math.atan2(y - 2, A) * 0.3; pivot.add(ch); }
    for (let k = 1; k < 10; k++) { const d = mesh(new THREE.BoxGeometry(1.5, 14, 1.5), mat(0xf2f2ee)); d.position.set(-s * k * A / 10, 2, 0); d.rotation.z = k % 2 ? 0.6 : -0.6; pivot.add(d); }
    const gate = mesh(new THREE.BoxGeometry(A * 0.85, Hg, 5), mat(0xf4f4f0)); gate.position.set(-s * A * 0.575, -6, 0); pivot.add(gate);
    for (let k = 0; k < 6; k++) { const rib = mesh(new THREE.BoxGeometry(2, Hg, 8), mat(0xd0d4d8)); rib.position.set(-s * (A * 0.15 + k * A * 0.17), -6, -4); pivot.add(rib); }
    const dock = mesh(new THREE.BoxGeometry(60, 4, A + 40), mat(0xb9b2a5)); dock.position.set(s * (C / 2 + 60), -6, 120 - A / 2 - 20); group.add(dock);
    arms.push({ pivot, s });
  }
  return {
    group,
    update(ctx) {
      const c = Array.isArray(p.close) ? Math.min(1, Math.max(0, (ctx.progress - p.close[0]) / (p.close[1] - p.close[0]))) : Math.min(1, (ctx.u ?? 0) * 1.3);
      const e = c * c * (3 - 2 * c);
      for (const a of arms) a.pivot.rotation.y = a.s * THREE.MathUtils.lerp(Math.PI / 2, 0.06, e) * -1;
    },
    anchor(i) { group.updateMatrixWorld(true); return group.localToWorld([new THREE.Vector3(0, 10, 0), new THREE.Vector3(-(C / 2 + 60), 10, 120), new THREE.Vector3(C / 4, 10, 0)][i] || new THREE.Vector3()); },
  };
}
