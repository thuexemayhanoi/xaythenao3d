// Mặt bằng thi công bê tông đầm lăn (RCC): các lớp mỏng xếp chồng như bánh ngàn lớp, xe ben đổ hỗn hợp, máy ủi san,
// lu rung chạy tới lui, băng tải dài đưa bê tông lên. compare: true đặt bên cạnh một đập đổ cột truyền thống để so sánh.
// { type: 'water_rcc', id, pos, rotY, width: 120, depth: 60, layers: 14, layer: 0.9 (m, phóng to để thấy), compare: false }
// Neo ":0" giữa mặt lớp đang rải, ":1" lu rung, ":2" xe ben, ":3" băng tải, ":4" đập cột (so sánh), ":5" mép lớp (mặt cắt).
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeDumpTruck } from '../kit/truck.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

function roller() {
  const g = new THREE.Group();
  const drum = mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.2, 18), mat(0x5c636b)); drum.rotation.x = Math.PI / 2; drum.position.set(1.6, 0.8, 0); g.add(drum);
  const body = mesh(new THREE.BoxGeometry(3.2, 1.4, 2), mat(PALETTE.craneYellow)); body.position.set(-0.6, 1.3, 0); g.add(body);
  const cab = mesh(new THREE.BoxGeometry(1.2, 1.3, 1.6), mat(PALETTE.glass)); cab.position.set(-0.8, 2.6, 0); g.add(cab);
  for (const z of [-0.9, 0.9]) { const w = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 14), mat(PALETTE.tire)); w.rotation.x = Math.PI / 2; w.position.set(-1.6, 0.6, z); g.add(w); }
  g.scale.setScalar(1.4);
  return g;
}
function dozer() {
  const g = new THREE.Group();
  for (const z of [-1, 1]) { const t = mesh(new THREE.BoxGeometry(3.6, 0.9, 0.7), mat(PALETTE.tire)); t.position.set(0, 0.45, z); g.add(t); }
  const b = mesh(new THREE.BoxGeometry(3, 1.5, 2), mat(PALETTE.craneYellow)); b.position.y = 1.5; g.add(b);
  const c = mesh(new THREE.BoxGeometry(1.2, 1.2, 1.4), mat(PALETTE.glass)); c.position.set(-0.6, 2.8, 0); g.add(c);
  const bl = mesh(new THREE.BoxGeometry(0.4, 1.2, 3.4), mat(PALETTE.steelDark)); bl.position.set(2.2, 0.7, 0); g.add(bl);
  g.scale.setScalar(1.4);
  return g;
}

export default function waterRcc(p) {
  const W = p.width ?? 120, Dp = p.depth ?? 60, n = p.layers ?? 14, lh = p.layer ?? 0.9;
  const group = new THREE.Group(), r = rng(p.seed ?? 3);
  const H = n * lh;
  if (p.ground !== false) { const gr = mesh(new THREE.BoxGeometry(W * 6, 2, Dp * 8), mat(0x9b8a74)); gr.position.y = -1; gr.receiveShadow = true; group.add(gr); }
  // stepped downstream face: each layer slightly shorter
  for (let i = 0; i < n; i++) {
    const d = Dp - i * 1.6;
    const m = mesh(new THREE.BoxGeometry(W, lh * 0.98, d), mat(i % 2 ? 0xd8d3c8 : 0xc9c3b6));
    m.position.set(0, i * lh + lh / 2, -(Dp - d) / 2); group.add(m);
  }
  // fresh layer being spread (darker, partial width)
  const fresh = mesh(new THREE.BoxGeometry(1, lh, Dp - n * 1.6), mat(0x9d978a)); group.add(fresh);
  const rollers = [roller(), roller()], doz = dozer(); rollers.forEach(x => group.add(x)); group.add(doz);
  const trucks = [makeDumpTruck(), makeDumpTruck()]; trucks.forEach(t => { t.scale.setScalar(1.3); group.add(t); });
  const piles = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), mat(0xa8a296), 8), m4 = new THREE.Matrix4(); group.add(piles);
  // conveyor: inclined truss from the bank onto the platform
  const conv = new THREE.Group();
  const len = 90, belt = mesh(new THREE.BoxGeometry(len, 0.4, 1.4), mat(0x2b2f35)); belt.position.x = len / 2; conv.add(belt);
  for (let i = 0; i < 10; i++) { const s = mesh(new THREE.BoxGeometry(0.4, 1.6, 1.8), mat(PALETTE.truckOrange)); s.position.set(i * len / 10, -0.8, 0); conv.add(s); }
  const legs = []; for (let i = 0; i < 4; i++) { const l = mesh(new THREE.BoxGeometry(0.6, 1, 0.6), mat(PALETTE.steel)); conv.add(l); legs.push([l, i * len / 4 + 8]); }
  conv.position.set(-W / 2 - len * 0.9, H + 26, -6); conv.rotation.z = -0.3; group.add(conv);
  legs.forEach(([l, x]) => { const y = 26 + Math.sin(0.3) * (len - x) ; l.scale.y = Math.max(1, y); l.position.set(x, -y / 2, 0); });
  // workers
  const crew = Array.from({ length: 8 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); w.userData.ph = r(); group.add(w); return w; });
  // comparison: conventional columns dam beside
  let cols = null;
  if (p.compare) {
    cols = new THREE.Group(); cols.position.set(-W - 40, 0, 0); group.add(cols);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 4 + (i % 2) * 2 + Math.floor(r() * 2); k++) {
      const b = mesh(new THREE.BoxGeometry(13, 2.8, Dp * 0.8), mat(k % 2 ? 0xdcd8cf : 0xcfcac0)); b.position.set(-W / 2 + 7 + i * 14.5, k * 3 + 1.4, -Dp * 0.1); cols.add(b);
    }
  }
  let frontX = 0;
  return {
    group,
    update(ctx) {
      const t = ctx.t, f = (t * 0.03) % 1;
      frontX = -W / 2 + W * (0.2 + 0.7 * f);
      fresh.scale.x = Math.max(0.5, frontX + W / 2); fresh.position.set((frontX - W / 2) / 2, H + lh / 2, -(n * 1.6) / 2);
      rollers.forEach((ro, i) => { const k = Math.sin(t * 0.35 + i * 2) * 0.5 + 0.5; ro.position.set(-W / 2 + 6 + k * (frontX + W / 2 - 12), H + lh, -12 + i * 14); ro.rotation.y = Math.cos(t * 0.35 + i * 2) > 0 ? 0 : Math.PI; });
      doz.position.set(frontX + 4, H, -4 + Math.sin(t * 0.5) * 8); doz.rotation.y = Math.PI;
      trucks.forEach((tr, i) => { const k = ((t * 0.04 + i * 0.5) % 1); tr.position.set(W / 2 - 4 - k * (W / 2 - frontX - 10), H, 10 - i * 18); tr.rotation.y = -Math.PI / 2; });
      for (let i = 0; i < 8; i++) { m4.makeScale(2.6, 1.2, 2.6); m4.setPosition(frontX + 6 + i * 3.2, H + 0.3, -16 + (i % 3) * 9); piles.setMatrixAt(i, m4); }
      piles.instanceMatrix.needsUpdate = true;
      crew.forEach((w, i) => { w.position.set(frontX - 8 - (i % 4) * 5, H + lh, -20 + Math.floor(i / 4) * 24); w.rotation.y = i; setWorkerPose(w, i % 2 ? 'stand' : 'walk', t + w.userData.ph); });
    },
    anchor(i) {
      group.updateMatrixWorld(true);
      const v = [new THREE.Vector3(frontX - 10, H + 1, 0), rollers[0].position.clone().add(new THREE.Vector3(0, 2, 0)), trucks[0].position.clone().add(new THREE.Vector3(0, 2, 0)),
        new THREE.Vector3(-W / 2 - 30, H + 12, -6), new THREE.Vector3(-W - 40, 10, 0), new THREE.Vector3(W / 2, H * 0.5, Dp / 2)][i] || new THREE.Vector3();
      return group.localToWorld(v);
    },
  };
}
