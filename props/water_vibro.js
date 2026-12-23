// Nén chặt nền cát bằng rung sâu (vibro-compaction), mặt cắt: khối cát cắt lộ, cẩu treo dùi rung cắm xuống, vùng quanh
// dùi hạt cát xếp khít lại (màu đậm, mặt đất lún nhẹ), lưới hàng nghìn điểm cắm trên mặt bằng.
// { type: 'water_vibro', id, pos, rotY, depth: 14, grid: 9, spacing: 4 }
// Mặt cắt quay về +z. Neo ":0" dùi rung, ":1" vùng đã nén trong mặt cắt, ":2" lưới điểm cắm, ":3" cẩu.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

export default function waterVibro(p) {
  const D = p.depth ?? 14, G = p.grid ?? 9, sp = p.spacing ?? 4, group = new THREE.Group();
  const W = 90, Dz = 80;
  const sand = mesh(new THREE.BoxGeometry(W, D, Dz), mat(0xe6cf96)); sand.position.set(0, -D / 2, -Dz / 2); group.add(sand);
  const seabed = mesh(new THREE.BoxGeometry(W, 4, Dz), mat(0x9d8a6a)); seabed.position.set(0, -D - 2, -Dz / 2); group.add(seabed);
  // grains on the cut face: loose (scattered, light) vs compacted (tight, darker) columns
  const nG = 900, grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 4), mat(0xffffff), nG), m4 = new THREE.Matrix4(), col = new THREE.Color();
  group.add(grains);
  const gpos = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < nG; i++) gpos.push([(rnd() - 0.5) * (W - 2), -rnd() * (D - 0.5), rnd()]);
  const cols = [-18, -6, 6];                         // probe columns already done / in progress along the face
  // crane with vibroflot
  const crane = new THREE.Group(); crane.position.set(18, 0, -8); group.add(crane);
  const body = mesh(new THREE.BoxGeometry(8, 3, 5), mat(PALETTE.craneYellow)); body.position.set(4, 2.2, 0); crane.add(body);
  for (const z of [-2.2, 2.2]) { const tr = mesh(new THREE.BoxGeometry(9, 1.2, 1), mat(PALETTE.tire)); tr.position.set(4, 0.6, z); crane.add(tr); }
  const boom = mesh(new THREE.BoxGeometry(0.8, 34, 0.8), mat(PALETTE.craneYellow)); boom.position.set(-3, 17, 0); boom.rotation.z = 0.25; crane.add(boom);
  const line = mesh(new THREE.BoxGeometry(0.15, 1, 0.15), mat(0x2b2f35)); group.add(line);
  const probe = mesh(new THREE.CylinderGeometry(0.6, 0.5, 16, 12), mat(PALETTE.steelDark)); group.add(probe);
  const tip = mesh(new THREE.ConeGeometry(0.6, 1.4, 12), mat(PALETTE.steel)); tip.rotation.x = Math.PI; group.add(tip);
  // grid of probe points on the surface (done = dark dots, todo = flags)
  const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.7, 0.15, 10), mat(0x8a7350), G * G); group.add(dots);
  const flags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 1.2, 0.15), mat(0xe8473d), G * G); group.add(flags);
  const crew = Array.from({ length: 3 }, (_, i) => { const w = makeWorker({ shirt: 0xf47b20, pants: 0x2f4058, hat: 'hardhat' }); w.position.set(-2 + i * 2.5, 0, -3 - i); group.add(w); return w; });
  const A = [new THREE.Vector3(), new THREE.Vector3(-12, -D * 0.5, 0.5), new THREE.Vector3(0, 0, -Dz / 2), new THREE.Vector3(22, 8, -8)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, cyc = (t * 0.07) % 1, depthNow = (cyc < 0.6 ? cyc / 0.6 : 1 - (cyc - 0.6) / 0.4) * (D - 1);
      const done = Math.floor(t * 0.07) % (G * G);
      const pxp = cols[2], pz = -0.5;
      probe.position.set(pxp, 8 - depthNow, pz); tip.position.set(pxp, 8 - depthNow - 8.7, pz);
      line.scale.y = Math.max(1, 26 - (8 - depthNow + 8)); line.position.set(pxp, (34 + 16 - depthNow) / 2, pz);
      A[0].set(pxp, -depthNow + 2, pz + 0.5);
      for (let i = 0; i < nG; i++) {
        const [x, y, z] = gpos[i];
        let near = Infinity, ci = -1; cols.forEach((c, k) => { const d = Math.abs(x - c); if (d < near) { near = d; ci = k; } });
        const zone = near < 5 && (ci < 2 || -y < depthNow);
        // compacted grains pack toward the column axis and settle slightly
        const xx = zone ? cols[ci] + (x - cols[ci]) * 0.75 : x, yy = zone ? y - 0.3 : y;
        m4.makeTranslation(xx, yy, 0.25 + z * 0.1); grains.setMatrixAt(i, m4);
        grains.setColorAt(i, col.setHex(zone ? 0xa07a45 : 0xf3e2b5));
      }
      grains.instanceMatrix.needsUpdate = true; grains.instanceColor.needsUpdate = true;
      for (let k = 0; k < G * G; k++) {
        const x = -16 + (k % G) * sp, z = -Dz + 4 + Math.floor(k / G) * sp;
        m4.makeTranslation(x, 0.08, z); dots.setMatrixAt(k, k <= done ? m4 : m4.clone().makeScale(0, 0, 0));
        m4.makeTranslation(x, 0.6, z); flags.setMatrixAt(k, k > done ? m4 : m4.clone().makeScale(0, 0, 0));
      }
      dots.instanceMatrix.needsUpdate = true; flags.instanceMatrix.needsUpdate = true;
      crew.forEach((w, i) => setWorkerPose(w, 'stand', t + i));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
