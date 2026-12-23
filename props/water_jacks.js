// Mặt cắt nhà ga trên nền lún: sàn trên hàng cột, dưới một cột đặt kích thủy lực nâng cột lên và chèn thêm tấm đệm thép.
// { type: 'water_jacks', id, pos, rotY, columns: 9, span: 12 }
// Mặt cắt quay về +z. Neo ":0" kích đang nâng, ":1" giữa sàn, ":2" chồng tấm đệm.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

export default function waterJacks(p) {
  const n = p.columns ?? 9, sp = p.span ?? 12, L = (n - 1) * sp, group = new THREE.Group();
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  bx(L + 60, 6, 60, 0xd9b77a, 0, -6, -10);                           // ground (island fill)
  bx(L + 20, 1.2, 24, 0xbdb7aa, 0, 0, -10);                          // foundation slab
  const deck = bx(L + 20, 1.6, 24, 0xdcd6c8, 0, 12, -10);            // floor slab
  // curved roof hint
  const roof = mesh(new THREE.CylinderGeometry(60, 60, L + 20, 40, 1, true, -0.35, 0.7), mat(0x9fb8cc, { side: THREE.DoubleSide })); roof.rotation.z = Math.PI / 2; roof.position.set(0, -30, -10); group.add(roof);
  const cols = [];
  for (let i = 0; i < n; i++) cols.push(bx(1.4, 10.6, 1.4, 0xc9c9c4, -L / 2 + i * sp, 1.2, 0));
  const k = Math.floor(n / 2), jx = -L / 2 + k * sp;
  const jack = new THREE.Group(); jack.position.set(jx, 1.2, 0); group.add(jack);
  const cyl = mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 16), mat(PALETTE.craneYellow)); cyl.position.set(-1.4, 0.7, 0); jack.add(cyl);
  const ram = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), mat(PALETTE.steel)); jack.add(ram);
  const hose = mesh(new THREE.BoxGeometry(4, 0.15, 0.15), mat(0x2b2f35)); hose.position.set(-3.4, 0.2, 0.6); jack.add(hose);
  const pump = mesh(new THREE.BoxGeometry(1.4, 1, 1), mat(0xe8473d)); pump.position.set(-5.6, 0.5, 0.6); jack.add(pump);
  const shims = []; for (let s = 0; s < 4; s++) { const m = mesh(new THREE.BoxGeometry(1.8, 0.18, 1.8), mat(0x5f7d95, { metalness: 0.3 })); jack.add(m); shims.push(m); }
  const newShim = mesh(new THREE.BoxGeometry(1.8, 0.18, 1.8), mat(0x7fa3bf, { metalness: 0.3 })); jack.add(newShim);
  const crew = Array.from({ length: 2 }, (_, i) => { const w = makeWorker({ shirt: 0xf47b20, pants: 0x2f4058, hat: 'hardhat' }); w.position.set(jx - 2.5 + i * 5, 1.2, 2.2); w.rotation.y = i ? -2.4 : 2.4; group.add(w); return w; });
  const A = [new THREE.Vector3(jx, 2, 0.5), new THREE.Vector3(0, 12, 0), new THREE.Vector3(jx, 1.5, 0.5)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, c = (t * 0.08) % 1, lift = c < 0.5 ? c * 2 : 1, ins = c < 0.5 ? 0 : (c - 0.5) * 2;
      const base = 0.72;                               // stack of existing shims
      shims.forEach((m, s) => m.position.set(0, 0.09 + s * 0.18, 0));
      const top = base + 0.25 * lift;
      ram.scale.y = top; ram.position.set(0, top / 2, 0);
      { const h = 10.8 - top; cols[k].scale.y = h / 10.6; cols[k].position.y = 1.2 + top + h / 2; }
      newShim.position.set(2.5 * (1 - ins), base + 0.09, 0); newShim.visible = c > 0.2;
      crew.forEach((w, i) => setWorkerPose(w, i ? 'stand' : 'pull', t + i));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
