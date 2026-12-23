// Thung lũng Alps: đường cao tốc dày xe tải song song với đường sắt đi vào cửa hầm dưới chân núi.
// { type: 'water_alpvalley', id, pos, rotY, mode: 'trucks'|'transfer'|'rola', trucks: 26 }
// trucks: hàng xe tải nối đuôi trên đường bộ, đoàn tàu hàng chở container chạy vào hầm.
// transfer: ga vận tải kết hợp: cẩu khung nhấc container/rơ moóc từ xe tải đặt lên toa, đầu kéo ở lại đường bộ.
// rola: "đường cao tốc lăn": toa sàn thấp chở nguyên xe tải chạy trên ray.
// Thung lũng chạy dọc x, núi hai bên z; cửa hầm ở +x. Neo ":0" giữa, ":1" cửa hầm, ":2" cẩu/toa, ":3" hàng xe tải.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';

function truck(col) {
  const g = new THREE.Group();
  const cab = mesh(new THREE.BoxGeometry(2.5, 3, 2.5), mat(col)); cab.position.set(6.5, 1.9, 0); g.add(cab);
  const box = mesh(new THREE.BoxGeometry(12, 3.4, 2.5), mat(0xe9e4d6)); box.position.set(-0.5, 2.3, 0); g.add(box);
  for (const x of [5.5, -2, -5]) for (const z of [-1.1, 1.1]) { const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 10), mat(PALETTE.tire)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w); }
  g.userData.box = box;
  return g;
}

export default function waterAlpvalley(p) {
  const mode = p.mode ?? 'trucks', n = p.trucks ?? 26, group = new THREE.Group(), L = 2400;
  const g = mesh(new THREE.BoxGeometry(L, 2, 600), mat(0x7cae54)); g.position.y = -1; group.add(g);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const m = mesh(new THREE.ConeGeometry(260 + (i % 3) * 60, 420 + (i % 2) * 160, 7), mat(i % 2 ? 0x7f786c : 0x6f8f52)); m.position.set(-L / 2 + 200 + i * 420, 200, s * (420 + (i % 2) * 60)); group.add(m);
    const cap = mesh(new THREE.ConeGeometry(90, 110, 7), mat(0xf1f3f5)); cap.position.set(m.position.x, 200 + (420 + (i % 2) * 160) / 2 - 50, m.position.z); group.add(cap); }
  const road = mesh(new THREE.BoxGeometry(L, 0.3, 22), mat(0x4a4e54)); road.position.set(0, 0.15, -40); group.add(road);
  const rail = mesh(new THREE.BoxGeometry(L, 0.6, 10), mat(0x8a8478)); rail.position.set(0, 0.3, 30); group.add(rail);
  for (const dz of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(L, 0.3, 0.3), mat(0x9aa3ad)); r.position.set(0, 0.8, 30 + dz * 0.8); group.add(r); }
  const hill = mesh(new THREE.ConeGeometry(500, 700, 8), mat(0x7f786c)); hill.position.set(L / 2 + 250, 300, 30); group.add(hill);
  const portal = mesh(new THREE.BoxGeometry(20, 22, 30), mat(0xd6d1c6)); portal.position.set(L / 2 - 240, 11, 30); group.add(portal);
  const hole = mesh(new THREE.BoxGeometry(1, 12, 9), mat(0x111111)); hole.position.set(L / 2 - 250.6, 7, 30); group.add(hole);
  const cols = [0xe8473d, 0x2f7fd6, 0xf3f0e6, 0xffc21a, 0x3aa856];
  const trucks = Array.from({ length: n }, (_, i) => { const t = truck(cols[i % 5]); t.position.z = -40 + (i % 2 ? 5 : -5); t.rotation.y = i % 2 ? Math.PI : 0; group.add(t); return t; });
  // train: loco + flat wagons (containers, or whole trucks for rola)
  const train = new THREE.Group(); group.add(train);
  const loco = mesh(new THREE.BoxGeometry(18, 4.2, 3.2), mat(0xe8473d)); loco.position.set(0, 2.9, 0); train.add(loco);
  const loads = [];
  for (let k = 0; k < 10; k++) {
    const w = mesh(new THREE.BoxGeometry(18, mode === 'rola' ? 0.6 : 1, 3), mat(0x5f6a73)); w.position.set(-20 - k * 19.5, mode === 'rola' ? 0.9 : 1.4, 0); train.add(w);
    let ld;
    if (mode === 'rola') { ld = truck(cols[k % 5]); ld.scale.setScalar(1.1); ld.position.set(-20 - k * 19.5, 1.2, 0); }
    else { ld = mesh(new THREE.BoxGeometry(12, 2.6, 2.5), mat(cols[k % 5])); ld.position.set(-20 - k * 19.5, 3.2, 0); }
    train.add(ld); loads.push(ld);
  }
  train.position.set(0, 0, 30);
  // transfer terminal: gantry crane over road and track
  const gantry = new THREE.Group(); group.add(gantry);
  for (const z of [-60, 50]) for (const x of [-20, 20]) { const l = mesh(new THREE.BoxGeometry(1.5, 22, 1.5), mat(PALETTE.craneYellow)); l.position.set(x, 11, z); gantry.add(l); }
  const beam = mesh(new THREE.BoxGeometry(44, 2.5, 116), mat(PALETTE.craneYellow)); beam.position.set(0, 22, -5); gantry.add(beam);
  const spreader = mesh(new THREE.BoxGeometry(13, 1, 3), mat(0x333333)); gantry.add(spreader);
  const lifted = mesh(new THREE.BoxGeometry(12, 2.6, 2.5), mat(0x2f7fd6)); gantry.add(lifted);
  const A = [new THREE.Vector3(0, 10, 0), new THREE.Vector3(L / 2 - 250, 10, 30), new THREE.Vector3(0, 14, -5), new THREE.Vector3(-300, 4, -40)];
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      trucks.forEach((tr, i) => { const dir = i % 2 ? -1 : 1, x = ((i * 90 + t * 9 * dir) % L + L * 1.5) % L - L / 2; tr.position.x = mode === 'transfer' && i < 6 ? -12 + (i % 3) * 0 : x; if (mode === 'transfer' && i < 3) { tr.position.set(0, 0, -40 + (i - 1) * 0.1); tr.position.x = -8 + i * 0; } tr.visible = !(mode === 'transfer' && i >= 3 && i < 6); });
      gantry.visible = mode === 'transfer';
      if (mode === 'transfer') {
        trucks[0].position.set(0, 0, -40); trucks[0].userData.box.visible = false;
        const c = (t * 0.06) % 1, z = c < 0.5 ? -40 + c * 2 * 70 : 30, y = c < 0.25 ? 3 + c * 4 * 12 : c < 0.5 ? 15 : 15 - (c - 0.5) * 2 * 11.8;
        lifted.position.set(0, y, z); spreader.position.set(0, y + 2, z);
        train.position.x = 0 + 20 + 19.5 * 2; loads.forEach((l, k) => (l.visible = k !== 2 || c > 0.95));
      } else { train.position.x = -L / 2 + ((t * 12) % (L - 200)); }
      A[2].copy(lifted.position); A[4] = train.position.clone().add(new THREE.Vector3(-90, 4, 0));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
