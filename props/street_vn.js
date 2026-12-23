// Phố Sài Gòn phía trên hầm (dùng với builder "tunnel" hoặc đứng riêng): dãy nhà phố ống hẹp nhiều màu có ban công,
// biển hiệu, mái tôn; vỉa hè có cây me/sao; dòng xe máy chạy hai chiều; tùy chọn chợ Bến Thành (tháp đồng hồ) và
// Nhà hát Thành phố (mặt tiền vòm). Mặt phố quay về +z (phía đường).
// {
//   "type": "street_vn", "x0": -460, "x1": 460, "seed": 5,
//   "front": -20,                      // mép trước dãy nhà (z), nhà lùi về phía -z
//   "depth": 14, "gaps": [[-420, -310]],
//   "sidewalk": [-20, -14],            // dải vỉa hè (z0, z1): cây trồng ở đây
//   "lanes": [-12.5, -10],             // các làn xe máy (z); làn đầu đi +x, làn sau đi -x
//   "bikes": 70, "cutouts": [{ "x0": -440, "x1": -296, "from": 0, "to": 0.18 }],   // chỗ đường bị bóc: xe tạm không qua
//   "market": { "x": -365, "z": -60 }, "theatre": { "x": 10, "z": -58 }
// }
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';
import { rng } from '../kit/noise.js';

const WALL = [0xf2d27a, 0xe9a86a, 0x9fd0c9, 0xf3efe2, 0xc9dc8a, 0xf4b9b2, 0xb9c8e6, 0xffe2a8, 0xe0cfb6, 0xf7f3d8];
const SIGN = [0xd8312a, 0x2a62c8, 0xf2b01e, 0x1f8a4c, 0xffffff];

export default function streetVN(p) {
  const B = p.building, M = clipMat(B?.clipPlanes);
  const surf = x => (B ? B.surfaceAt(x) : 0);
  const rand = rng(p.seed ?? 5), group = new THREE.Group();
  const x0 = p.x0 ?? -200, x1 = p.x1 ?? 200, front = p.front ?? -20, depth = p.depth ?? 14;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const inGap = (a, b) => (p.gaps || []).some(([g0, g1]) => b > g0 && a < g1);
  const add = (geo, color, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, M(color, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, color, x, y, z) => add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z);

  // ---- nhà phố ống: instanced bodies + balconies + signs + roofs ----
  const houses = [];
  let x = x0;
  while (x < x1 - 4) {
    const w = 4 + rand() * 2.5, a = x, b = x + w; x = b + 0.15;
    if (inGap(a, b)) continue;
    houses.push({ x: (a + b) / 2, w, floors: 2 + Math.floor(rand() * 4), d: depth * (0.7 + rand() * 0.3), c: WALL[Math.floor(rand() * WALL.length)] });
  }
  const H = 3.4;
  const nB = houses.length, body = new THREE.InstancedMesh(unit, M(0xffffff), nB), roof = new THREE.InstancedMesh(unit, M(0x8a5a3a), nB);
  const balc = new THREE.InstancedMesh(unit, M(0xffffff), nB * 5), rail = new THREE.InstancedMesh(unit, M(0x3a3f45), nB * 5), win = new THREE.InstancedMesh(unit, M(0x2c3e50, { roughness: 0.3 }), nB * 5);
  const sign = new THREE.InstancedMesh(unit, M(0xffffff, { emissive: 0x222222 }), nB), awn = new THREE.InstancedMesh(unit, M(0xffffff), nB);
  let kb = 0;
  houses.forEach((h, i) => {
    const y0 = surf(h.x), ht = h.floors * H;
    ps.set(h.x, y0 + ht / 2, front - h.d / 2); sc.set(h.w - 0.1, ht, h.d); m4.compose(ps, q, sc); body.setMatrixAt(i, m4); body.setColorAt(i, col.setHex(h.c));
    ps.set(h.x, y0 + ht + 0.25, front - h.d / 2); sc.set(h.w, 0.5, h.d + 0.3); m4.compose(ps, q, sc); roof.setMatrixAt(i, m4);
    for (let f = 1; f < h.floors && kb < nB * 5; f++, kb++) {
      ps.set(h.x, y0 + f * H + 0.1, front + 0.6); sc.set(h.w - 0.6, 0.2, 1.2); m4.compose(ps, q, sc); balc.setMatrixAt(kb, m4); balc.setColorAt(kb, col.setHex(h.c).offsetHSL(0, 0, -0.08));
      ps.set(h.x, y0 + f * H + 0.65, front + 1.15); sc.set(h.w - 0.6, 0.9, 0.06); m4.compose(ps, q, sc); rail.setMatrixAt(kb, m4);
      ps.set(h.x, y0 + f * H + 1.6, front + 0.02); sc.set(h.w * 0.55, 1.7, 0.08); m4.compose(ps, q, sc); win.setMatrixAt(kb, m4);
    }
    ps.set(h.x, y0 + 3.0, front + 0.3); sc.set(h.w * 0.85, 0.9, 0.2); m4.compose(ps, q, sc); sign.setMatrixAt(i, m4); sign.setColorAt(i, col.setHex(SIGN[Math.floor(rand() * SIGN.length)]));
    ps.set(h.x, y0 + 2.3, front + 1.0); q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.35); sc.set(h.w - 0.3, 0.08, 2); m4.compose(ps, q, sc); awn.setMatrixAt(i, m4); awn.setColorAt(i, col.setHex(SIGN[Math.floor(rand() * 4)])); q.identity();
  });
  for (let k = kb; k < nB * 5; k++) { m4.makeScale(0, 0, 0); balc.setMatrixAt(k, m4); rail.setMatrixAt(k, m4); win.setMatrixAt(k, m4); }
  for (const im of [body, roof, balc, rail, win, sign, awn]) { im.castShadow = im.receiveShadow = true; group.add(im); }

  // ---- vỉa hè + cây ----
  const [sw0, sw1] = p.sidewalk || [front, front + 6];
  const swY = surf((x0 + x1) / 2);
  box(x1 - x0, 0.25, sw1 - sw0, 0xc9c2b4, (x0 + x1) / 2, swY, (sw0 + sw1) / 2);
  const nT = Math.floor((x1 - x0) / 14), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 6).translate(0, 0.5, 0), M(0x6a4a2a), nT);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { flatShading: true }), nT);
  for (let i = 0; i < nT; i++) {
    const tx = x0 + 7 + i * 14 + (rand() - 0.5) * 3, tz = (sw0 + sw1) / 2 + (rand() - 0.5) * 1.5, th = 5 + rand() * 4, y = surf(tx);
    if (inGap(tx - 2, tx + 2) && !p.treesInGaps) { m4.makeScale(0, 0, 0); trunk.setMatrixAt(i, m4); crown.setMatrixAt(i, m4); continue; }
    ps.set(tx, y, tz); sc.set(1, th, 1); m4.compose(ps, q, sc); trunk.setMatrixAt(i, m4);
    const s = 2.6 + rand() * 1.6; ps.set(tx, y + th + s * 0.4, tz); sc.set(s, s * 0.8, s); m4.compose(ps, q, sc); crown.setMatrixAt(i, m4);
    crown.setColorAt(i, col.setHex([0x3f8a3a, 0x4f9c45, 0x2f7a35][i % 3]));
  }
  trunk.castShadow = crown.castShadow = true; group.add(trunk, crown);

  // ---- chợ Bến Thành: khối nhà dài mái ngói, cổng chính có tháp đồng hồ ----
  if (p.market) {
    const { x: mx, z: mz } = p.market, y = surf(mx), W = 90, D = 40;
    box(W, 7, D, 0xf1e4c6, mx, y, mz); box(W + 2, 1.2, D + 2, 0x9a4a32, mx, y + 7, mz);
    for (const s of [-1, 1]) box(W - 6, 2.2, D * 0.42, 0xb25a3a, mx, y + 8.2, mz + s * D * 0.22);
    box(12, 13, 9, 0xf4e8cc, mx, y, mz + D / 2 + 2);                 // gate block
    box(6, 6, 6, 0xf4e8cc, mx, y + 13, mz + D / 2 + 2);               // clock tower
    add(new THREE.ConeGeometry(4.6, 3.5, 4).rotateY(Math.PI / 4), 0x9a4a32, mx, y + 20.7, mz + D / 2 + 2);
    add(new THREE.CircleGeometry(1.6, 24), 0xffffff, mx, y + 16, mz + D / 2 + 5.05, { emissive: 0x333333 });
    for (const s of [-1, 1]) { const a = box(3, 4.5, 0.3, 0x5a3a2a, mx + s * 2.2, y, mz + D / 2 + 6.6); void a; }
  }
  // ---- Nhà hát Thành phố: mặt tiền vòm trắng ----
  if (p.theatre) {
    const { x: tx, z: tz } = p.theatre, y = surf(tx);
    box(46, 17, 30, 0xf6f1e6, tx, y, tz);
    box(30, 4, 6, 0xf6f1e6, tx, y + 13, tz + 17);
    for (let k = -1; k <= 1; k++) { box(7, 11, 1, 0xe9e2d0, tx + k * 9, y, tz + 16.2); add(new THREE.CylinderGeometry(3.5, 3.5, 1, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0xe9e2d0, tx + k * 9, y + 11, tz + 16.2); }
    box(48, 1.2, 32, 0xb8b2a6, tx, y + 17, tz);
  }

  // ---- xe máy (instanced: thân + người) ----
  const lanes = p.lanes || [front + 7, front + 9];
  const nb = p.bikes ?? 60;
  const bike = new THREE.InstancedMesh(unit, M(0xffffff, { roughness: 0.4 }), nb), rider = new THREE.InstancedMesh(unit, M(0xffffff), nb), helm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), M(0xffffff), nb);
  const bikes = Array.from({ length: nb }, (_, i) => ({ lane: i % lanes.length, off: rand() * (x1 - x0), sp: 7 + rand() * 5, c: [0xd8312a, 0x2a2f36, 0xf2f2f2, 0x2a62c8, 0x9aa3ad][i % 5], s: [0x2a62c8, 0xf2b01e, 0xe86a92, 0x1f8a4c, 0xf3efe2][Math.floor(rand() * 5)] }));
  bikes.forEach((b, i) => { bike.setColorAt(i, col.setHex(b.c)); rider.setColorAt(i, col.setHex(b.s)); helm.setColorAt(i, col.setHex(SIGN[i % SIGN.length])); });
  bike.castShadow = rider.castShadow = true; group.add(bike, rider, helm);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const cut = (xx, pr) => (p.cutouts || []).some(c => xx > c.x0 - 3 && xx < c.x1 + 3 && pr > c.from && pr < c.to);

  return {
    group,
    anchor: i => new THREE.Vector3(i === 1 && p.market ? p.market.x : i === 2 && p.theatre ? p.theatre.x : (x0 + x1) / 2, 2, i === 1 && p.market ? p.market.z + 20 : i === 2 && p.theatre ? p.theatre.z + 16 : front),
    update({ t, progress }) {
      const L = x1 - x0;
      bikes.forEach((b, i) => {
        const dir = b.lane % 2 ? -1 : 1, u = (((b.off + dir * b.sp * t) % L) + L) % L, bx = dir > 0 ? x0 + u : x1 - u, z = lanes[b.lane], y = surf(bx);
        if (cut(bx, progress)) { bike.setMatrixAt(i, zero); rider.setMatrixAt(i, zero); helm.setMatrixAt(i, zero); return; }
        ps.set(bx, y + 0.55, z); sc.set(1.8, 0.7, 0.45); m4.compose(ps, q, sc); bike.setMatrixAt(i, m4);
        ps.set(bx - dir * 0.15, y + 1.35, z); sc.set(0.4, 0.9, 0.45); m4.compose(ps, q, sc); rider.setMatrixAt(i, m4);
        ps.set(bx - dir * 0.1, y + 1.95, z); sc.set(1, 1, 1); m4.compose(ps, q, sc); helm.setMatrixAt(i, m4);
      });
      bike.instanceMatrix.needsUpdate = rider.instanceMatrix.needsUpdate = helm.instanceMatrix.needsUpdate = true;
    },
  };
}
