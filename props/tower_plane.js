// Máy bay chở khách đơn giản; hạ cánh theo thời gian cảnh (u) xuống một đường băng thẳng trục x.
// { type: 'tower_plane', id, from: [x, y, z], to: [x, z] (điểm chạm bánh), roll: 120 (m chạy đà sau khi chạm), length: 60, livery,
//   ground: 0 (cao độ mặt đường băng) }
// Không có from: đứng yên tại pos. Neo "<id>:0" = thân máy bay.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';

function plane(L, livery) {
  const g = new THREE.Group(), w = mat(0xffffff, { roughness: 0.45 }), c = mat(livery);
  const body = mesh(new THREE.CylinderGeometry(L * 0.055, L * 0.05, L, 16), w); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.SphereGeometry(L * 0.055, 14, 10), w); nose.position.x = L / 2; nose.scale.set(1.6, 1, 1); g.add(nose);
  const wing = mesh(new THREE.BoxGeometry(L * 0.16, L * 0.012, L * 0.95), w); wing.position.set(L * 0.02, -L * 0.02, 0); g.add(wing);
  const tailW = mesh(new THREE.BoxGeometry(L * 0.1, L * 0.01, L * 0.32), w); tailW.position.set(-L * 0.45, L * 0.02, 0); g.add(tailW);
  const fin = mesh(new THREE.BoxGeometry(L * 0.12, L * 0.18, L * 0.012), c); fin.position.set(-L * 0.45, L * 0.11, 0); g.add(fin);
  const stripe = mesh(new THREE.BoxGeometry(L * 0.9, L * 0.012, L * 0.112), c); stripe.position.y = -L * 0.01; g.add(stripe);
  for (const z of [-L * 0.22, L * 0.22]) { const e = mesh(new THREE.CylinderGeometry(L * 0.025, L * 0.025, L * 0.09, 12), mat(0xb9bcc2)); e.rotation.z = Math.PI / 2; e.position.set(L * 0.06, -L * 0.05, z); g.add(e); }
  return g;
}

export default function towerPlane({ from = null, to = [0, 0], roll = 120, length = 60, livery = 0x1f6fd1, ground = 0 }) {
  const g = new THREE.Group(), p = plane(length, livery);
  p.position.y = length * 0.06; g.add(p);
  return {
    group: g,
    update({ u }) {
      if (!from) return;
      const k = Math.min(1, (u ?? 0) / 0.7), [tx, tz] = to;
      if (k < 1) { g.position.set(THREE.MathUtils.lerp(from[0], tx, k), THREE.MathUtils.lerp(from[1], ground, k), THREE.MathUtils.lerp(from[2], tz, k)); p.rotation.z = -0.06; }
      else { const s = ((u - 0.7) / 0.3) * roll * Math.sign(tx - from[0] || 1); g.position.set(tx + s, ground, tz); p.rotation.z = 0; }
      g.rotation.y = Math.atan2(-(tz - from[2]), tx - from[0]);
    },
    anchor: () => p.getWorldPosition(new THREE.Vector3()),
  };
}
