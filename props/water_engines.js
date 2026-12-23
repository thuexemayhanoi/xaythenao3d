// Mặt cắt buồng máy tàu: sáu động cơ lưỡng nhiên liệu xếp hai hàng (phát sáng khi chạy), bồn LNG phía sau,
// đường ống xanh dẫn khí tới từng máy, chấm khí chạy trong ống.
// { type: 'water_engines', id, pos, rotY, engines: 6 }
// Mặt cắt mở về +z. Neo ":0" giữa buồng máy, ":1" bồn LNG, ":2" một động cơ cận cảnh.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

export default function waterEngines(p) {
  const n = p.engines ?? 6, group = new THREE.Group();
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  const L = 130, H = 26, D = 44;
  bx(L + 400, 2, 400, 0x2b93d1, 0, -14, -40, { transparent: true, opacity: 0.85 });    // sea around (waterline)
  bx(L, 2, D, 0x1b2a4a, 0, -2, -D / 2);                       // hull bottom
  bx(L, H + 2, 2, 0x1b2a4a, 0, -2, -D);                       // far side
  for (const s of [-1, 1]) bx(2, H + 2, D, 0x1b2a4a, s * L / 2, -2, -D / 2);
  bx(L, 1.2, D, 0xe9e4d6, 0, H, -D / 2);                      // deck above engine room
  // superstructure hint above (cut)
  for (let k = 0; k < 6; k++) bx(L, 3, D - 4 - k * 1.5, k % 2 ? 0xf3f0e6 : 0x9fd4f2, 0, H + 1.2 + k * 3, -D / 2);
  bx(L - 4, 0.6, D - 4, 0x6f7680, 0, 0, -D / 2);               // engine room floor
  const engines = [], glow = [];
  for (let i = 0; i < n; i++) {
    const row = i % 2, x = -L / 2 + 28 + Math.floor(i / 2) * 26, z = -10 - row * 16;
    const e = bx(16, 8, 7, 0x8a96a3, x, 0.6, z, { metalness: 0.3 });
    const hd = bx(14, 1.6, 5.4, 0xe8473d, x, 8.6, z, { emissive: 0xff5a2a, emissiveIntensity: 0.6 });
    const tc = bx(4, 6, 4, 0x4b5560, x - 9, 0.6, z); engines.push(e); glow.push(hd);
  }
  // LNG tanks at the aft end
  const tanks = [];
  for (const z of [-12, -28]) { const t = mesh(new THREE.CylinderGeometry(6, 6, 30, 24), mat(0xf3f0e6)); t.rotation.z = Math.PI / 2; t.position.set(L / 2 - 20, 7, z); group.add(t); tanks.push(t); }
  // gas pipes from tanks to each engine
  const pipes = [], gas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 6, 4), mat(0x7fd3ff, { emissive: 0x2f9fe0, emissiveIntensity: 0.8 }), 60), m4 = new THREE.Matrix4();
  group.add(gas);
  const ph = 14;
  const main = bx(L - 50, 0.8, 0.8, 0x1f6fd6, -5, ph, -20);
  engines.forEach(e => { const drop = bx(0.6, ph - 8.6, 0.6, 0x1f6fd6, e.position.x, 8.6, e.position.z); pipes.push(drop); });
  const crew = Array.from({ length: 3 }, (_, i) => { const w = makeWorker({ shirt: 0x2f7fd6, pants: 0x2f4058, hat: 'hardhat' }); w.position.set(-30 + i * 18, 0.9, -2); group.add(w); return w; });
  const A = [new THREE.Vector3(0, 10, 0), new THREE.Vector3(L / 2 - 20, 7, -12), engines[2].position.clone().add(new THREE.Vector3(0, 4, 4))];
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      glow.forEach((g, i) => { g.material = mat(0xe8473d, { emissive: 0xff5a2a, emissiveIntensity: 0.4 + 0.1 * Math.round(3 * (Math.sin(t * 3 + i) * 0.5 + 0.5)) }); });
      for (let i = 0; i < 60; i++) {
        const f = (t * 0.12 + i / 60) % 1, e = engines[i % n];
        const sx = L / 2 - 20, x = sx + (e.position.x - sx) * Math.min(1, f * 1.4), y = f * 1.4 < 1 ? ph + 0.4 : ph - (f * 1.4 - 1) / 0.4 * (ph - 9);
        m4.makeTranslation(x, y, f * 1.4 < 1 ? -20 : e.position.z); gas.setMatrixAt(i, m4);
      }
      gas.instanceMatrix.needsUpdate = true;
      crew.forEach((w, i) => setWorkerPose(w, i % 2 ? 'walk' : 'stand', t + i));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
