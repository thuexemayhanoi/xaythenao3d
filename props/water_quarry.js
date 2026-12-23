// Mỏ đá trên đất liền cấp đá cho đê biển: hố đá bậc thang, máy xúc, xe ben nối đuôi theo đường ra cảng, xà lan chất đá ở bến.
// { type: 'water_quarry', id, pos, rotY, trucks: 8, road: 360, rock: 0xc9b48a }
// Hố mỏ ở -x, cảng ở +x (đường dài road m), biển ở x > road/2 + 40. Neo ":0" giữa đường, ":1" hố mỏ, ":2" xà lan, ":3" xe ben đầu, ":4" bến.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeDumpTruck } from '../kit/truck.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

function excavator() {
  const g = new THREE.Group();
  for (const z of [-1.4, 1.4]) { const t = mesh(new THREE.BoxGeometry(5, 1, 0.9), mat(PALETTE.tire)); t.position.set(0, 0.5, z); g.add(t); }
  const top = new THREE.Group(); top.position.y = 1.2; g.add(top);
  const b = mesh(new THREE.BoxGeometry(3.6, 1.6, 2.8), mat(PALETTE.craneYellow)); b.position.set(-0.4, 0.8, 0); top.add(b);
  const cab = mesh(new THREE.BoxGeometry(1.4, 1.4, 1.2), mat(PALETTE.glass)); cab.position.set(0.6, 2, 0.7); top.add(cab);
  const boom = mesh(new THREE.BoxGeometry(5, 0.6, 0.6), mat(PALETTE.craneYellow)); boom.position.set(2.8, 2.6, 0); boom.rotation.z = 0.5; top.add(boom);
  const arm = mesh(new THREE.BoxGeometry(0.5, 4, 0.5), mat(PALETTE.craneYellow)); arm.position.set(5.2, 2.4, 0); top.add(arm);
  const bucket = mesh(new THREE.BoxGeometry(1.4, 1, 1.4), mat(PALETTE.steelDark)); bucket.position.set(5.4, 0.4, 0); top.add(bucket);
  g.userData.top = top; g.scale.setScalar(1.6);
  return g;
}

export default function waterQuarry(p) {
  const R = p.road ?? 360, n = p.trucks ?? 8, group = new THREE.Group(), rockC = p.rock ?? 0xc9b48a;
  const bx = (w, h, d, c, x, y0, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  bx(R + 500, 6, 520, 0xe2c88f, -60, -6, 0);                         // desert ground
  // stepped pit at -x (terraces going down drawn as rings of boxes rising outward)
  const px = -R / 2 - 120;
  for (let k = 0; k < 5; k++) { const w = 60 + k * 36; for (const [dx, dz, ww, dd] of [[0, -w / 2, w, 18], [0, w / 2, w, 18], [-w / 2, 0, 18, w], [w / 2, 0, 18, w]]) bx(ww, 6 + k * 6, dd, k % 2 ? rockC : 0xb79e74, px + dx, -6, dz); }
  bx(56, 1, 56, 0x9c8564, px, -6, 0);
  const exs = [excavator(), excavator()]; exs[0].position.set(px - 10, -5, 6); exs[1].position.set(px + 14, -5, -10); exs.forEach(e => group.add(e));
  // rock piles in the pit
  for (let i = 0; i < 6; i++) { const c = mesh(new THREE.DodecahedronGeometry(3 + (i % 3)), mat(0xa9997e)); c.position.set(px - 15 + i * 6, -3.5, -5 + (i % 2) * 14); group.add(c); }
  // haul road from pit ramp to the quay
  bx(R + 60, 0.3, 12, 0x6f6a62, 0, 0, 0);
  // quay and sea
  const qx = R / 2 + 30;
  bx(40, 4, 120, 0xb8ae9c, qx, -4, 0);
  const sea = bx(400, 4, 520, 0x2b93d1, qx + 220, -6.5, 0); sea.material = mat(0x2b93d1, { transparent: true, opacity: 0.9 });
  const piles = []; for (let i = 0; i < 4; i++) { const c = mesh(new THREE.ConeGeometry(9, 7, 9), mat(rockC)); c.position.set(qx - 2, 3.5, -40 + i * 26); group.add(c); piles.push(c); }
  // barge loaded with rock + tug
  const barge = new THREE.Group(); barge.position.set(qx + 44, -2.6, 0); group.add(barge);
  const hull = mesh(new THREE.BoxGeometry(24, 3, 70), mat(0x34495e)); hull.position.y = 0.5; barge.add(hull);
  for (let i = 0; i < 14; i++) { const r = mesh(new THREE.DodecahedronGeometry(2 + (i % 3) * 0.6), mat(i % 2 ? rockC : 0xa9997e)); r.position.set(-6 + (i % 4) * 4, 3, -28 + Math.floor(i / 2) * 8); barge.add(r); }
  const tug = mesh(new THREE.BoxGeometry(10, 4, 14), mat(PALETTE.truckOrange)); tug.position.set(0, 1.5, -44); barge.add(tug);
  const trucks = Array.from({ length: n }, () => { const t = makeDumpTruck(); t.scale.setScalar(1.6); group.add(t); return t; });
  const crew = Array.from({ length: 5 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); w.position.set(qx - 10 + i * 3, 0, 50 - i * 6); group.add(w); return w; });
  const A = [new THREE.Vector3(0, 4, 0), new THREE.Vector3(px, 0, 0), new THREE.Vector3(qx + 44, 2, 0), new THREE.Vector3(), new THREE.Vector3(qx, 2, 0)];
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      trucks.forEach((tr, i) => { const f = (t * 0.03 + i / n) % 1, out = f < 0.5, g = out ? f * 2 : (1 - f) * 2; tr.position.set(-R / 2 - 20 + g * (R + 30), 0.3, out ? -3 : 3); tr.rotation.y = out ? 0 : Math.PI; });
      A[3].copy(trucks[0].position).add(new THREE.Vector3(0, 3, 0));
      exs.forEach((e, i) => { e.userData.top.rotation.y = Math.sin(t * 0.5 + i * 2) * 1.2; });
      crew.forEach((w, i) => setWorkerPose(w, i % 2 ? 'walk' : 'stand', t + i));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
