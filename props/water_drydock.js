// Ụ khô đúc đốt hầm dìm (kiểu bể đúc Nhơn Trạch cho hầm Thủ Thiêm): hố đúc dưới mặt đất có đê bao, 4 đốt hầm bê tông
// (hộp 2 lòng xe, vách ngăn đầu màu cam) đúc từ lồng thép thành bê tông, cẩu tháp và xe bồn quanh đốt; rồi bơm nước vào,
// các đốt tự nổi, cửa ụ phía sông mở ra. Có thể bật vết nứt đỏ trên mặt đốt được vá dần thành xanh.
// { type: 'water_drydock', id, pos, rotY, elements: 4, len: 92, width: 33, height: 9, cast: [p0,p1], flood: [p0,p1],
//   cracks: false }   (cast/flood theo progress; bỏ trống cast = đã đúc xong; bỏ trống flood = ụ khô)
// Ụ chạy dọc x, sông ở phía +z sau cửa ụ. Neo ":0" giữa ụ, ":1".. ":4" đốt hầm, ":5" cửa ụ, ":6" mặt đốt có vết nứt, ":7" người đứng cạnh đốt.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeFlatbedTruck, makeDumpTruck } from '../kit/truck.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
export function makeElement(L = 92, W = 33, H = 9) {
  const g = new THREE.Group(), c = mat(0xd9d3c6), dark = mat(0x2b2e33), orange = mat(0xe2552b);
  const add = (w, h, d, m, x, y, z) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  add(L, 1.4, W, c, 0, H - 0.7, 0); add(L, 1.4, W, c, 0, 0.7, 0);
  for (const s of [-1, 1]) add(L, H - 2.8, 1.2, c, 0, H / 2, s * (W / 2 - 0.6));
  add(L, H - 2.8, 2.4, c, 0, H / 2, 0);
  for (const s of [-1, 1]) for (const zc of [-W / 4, W / 4]) add(0.4, H - 2.8, W / 2 - 2.4, dark, s * (L / 2 - 0.3), H / 2, zc);
  for (const s of [-1, 1]) add(0.6, H, W, orange, s * (L / 2 + 0.3), H / 2, 0);  // temporary bulkheads
  return g;
}

export default function waterDrydock(p) {
  const n = p.elements ?? 4, EL = p.len ?? 92, EW = p.width ?? 33, EH = p.height ?? 9, group = new THREE.Group();
  const gap = 12, DL = n * EL + (n + 1) * gap, DW = EW * 2 + 40, depth = 14;
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  // ground around the pit (four big slabs leave the hole), river beyond the gate side
  const G = 2400, grass = 0x86a95a, xe = DL / 2 + 300, gl = xe + G / 2;
  for (const sz of [-1, 1]) bx(gl, 6, (G - DW) / 2, grass, (xe - G / 2) / 2, -6, sz * (DW / 2 + (G - DW) / 4));
  bx((G - DL) / 2, 6, DW, grass, -(DL / 2 + (G - DL) / 4), -6, 0);
  const river = bx(G, 1, G, 0x3a8fbf, xe + G / 2, -2.5, 0, { transparent: true, opacity: 0.92 });
  bx(G, 4, G, 0x6e604a, xe + G / 2, -12, 0);
  // pit: floor and walls (concrete/sheet piles), embankment rim
  bx(DL, 1, DW, 0x9a9384, 0, -depth - 1, 0);
  for (const s of [-1, 1]) { bx(DL, depth + 2, 3, 0x8f8a80, 0, -depth, s * (DW / 2 + 1.5)); bx(3, depth + 2, DW, 0x8f8a80, s * (DL / 2 + 1.5), -depth, 0); }
  for (const s of [-1, 1]) bx(DL + 20, 2, 10, 0xb59b6e, 0, 0, s * (DW / 2 + 8));
  // gate on the river side (+x end): a caisson that slides away when flooding is done
  const gate = bx(4, depth + 3, DW - 2, 0x5f7d95, DL / 2 + 1.5, -depth, 0);
  bx(300, 10, DW, 0x6e604a, DL / 2 + 150, -14, 0);
  const canal = bx(300, 1, DW - 4, 0x3a8fbf, DL / 2 + 150, -2.5, 0, { transparent: true, opacity: 0.92 });
  const water = bx(DL, 1, DW, 0x3a8fbf, 0, -depth, 0, { transparent: true, opacity: 0.8 });
  // elements: rebar cage (orange grid) grows into concrete
  const els = [], cages = [];
  for (let i = 0; i < n; i++) {
    const x = -DL / 2 + gap + EL / 2 + i * (EL + gap), z = (i % 2 ? 1 : -1) * 0.0;
    const e = makeElement(EL, EW, EH); e.position.set(x, -depth, z); group.add(e); els.push(e);
    const cg = new THREE.Group(); cg.position.copy(e.position); group.add(cg);
    for (let k = 0; k < 16; k++) { const b = mesh(new THREE.BoxGeometry(0.4, EH, 0.4), mat(0xc0582a)); b.position.set(-EL / 2 + 3 + k * (EL - 6) / 15, EH / 2, -EW / 2 + 1); cg.add(b); const b2 = b.clone(); b2.position.z = EW / 2 - 1; cg.add(b2); }
    for (let k = 0; k < 5; k++) { const h = mesh(new THREE.BoxGeometry(EL - 4, 0.3, 0.3), mat(0xc0582a)); h.position.set(0, 1 + k * (EH - 2) / 4, -EW / 2 + 1); cg.add(h); const h2 = h.clone(); h2.position.z = EW / 2 - 1; cg.add(h2); }
    cages.push(cg);
  }
  // cracks on element 0 roof: red lines turning green when repaired
  const cracks = [];
  if (p.cracks) for (let k = 0; k < 9; k++) { const c = mesh(new THREE.BoxGeometry(6 + (k % 3) * 4, 0.12, 0.5), mat(0xe8473d, { emissive: 0xb02010, emissiveIntensity: 0.5 })); c.rotation.y = k * 0.7; c.position.set(-EL / 2 + 10 + k * 8, EH + 0.08, -8 + (k * 5) % 16); els[0].add(c); cracks.push(c); }
  // tower cranes, trucks, workers
  const cranes = [0, 1].map(i => { const c = makeTowerCrane({ height: 45, jib: 40 }); c.position.set(-DL / 4 + i * DL / 2, -depth, DW / 2 - 4); group.add(c); return c; });
  const trucks = [makeFlatbedTruck(), makeDumpTruck(), makeFlatbedTruck()]; trucks.forEach((t, i) => { t.scale.setScalar(1.4); t.position.set(-DL / 3 + i * DL / 3, 0.5, -DW / 2 - 18); t.rotation.y = Math.PI / 2; group.add(t); });
  const crew = Array.from({ length: 10 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); group.add(w); return w; });
  const A = [new THREE.Vector3(0, -depth + EH, 0)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, pr = ctx.progress;
      const cg = p.cast ? clamp01((pr - p.cast[0]) / (p.cast[1] - p.cast[0])) : 1;
      const fg = p.flood ? clamp01((pr - p.flood[0]) / (p.flood[1] - p.flood[0])) : 0;
      // water rises to river level (-2.5), elements float once it passes their draft (~8 of 9 m)
      const wl = -depth + fg * (depth - 2) + 0.2;
      water.visible = fg > 0.01; water.scale.y = Math.max(0.05, wl + depth); water.position.y = -depth + (wl + depth) / 2;
      const floatY = Math.max(-depth, wl - EH * 0.9);
      els.forEach((e, i) => {
        const f = clamp01(cg * n - i);                 // elements cast one after another
        e.visible = f > 0.6; cages[i].visible = f > 0.02 && f <= 0.6;
        e.position.y = floatY + (fg > 0 ? Math.sin(t * 0.6 + i) * 0.08 : 0);
        A[i + 1] = e.position.clone().add(new THREE.Vector3(0, EH, 0));
      });
      const open = clamp01((fg - 0.8) / 0.2);
      gate.position.z = open * (DW + 10); A[5] = new THREE.Vector3(DL / 2 + 1.5, 0, 0);
      cracks.forEach((c, k) => { const fixed = (ctx.u ?? 0) * 1.3 > k / cracks.length; c.material = fixed ? mat(0x3aa856, { emissive: 0x1a6030, emissiveIntensity: 0.5 }) : mat(0xe8473d, { emissive: 0xb02010, emissiveIntensity: 0.5 }); });
      A[6] = els[0].position.clone().add(new THREE.Vector3(0, EH, 0));
      cranes.forEach((c, i) => { c.visible = fg < 0.5; setCrane(c, { slewDeg: 200 + 40 * Math.sin(t * 0.2 + i * 2), trolley: 0.5 + 0.3 * Math.sin(t * 0.3 + i), drop: 0.6 }); });
      crew.forEach((w, i) => {
        const e = els[i % n]; w.visible = fg < 0.3;
        w.position.set(e.position.x - EL / 2 + 8 + (i * 13) % (EL - 16), cg >= 1 || e.visible ? e.position.y + EH : -depth, (i % 2 ? 1 : -1) * (EW / 2 + (e.visible ? -4 : 3)));
        w.rotation.y = i; setWorkerPose(w, i % 3 ? 'walk' : 'stand', t + i);
      });
      A[7] = crew[0].position.clone().add(new THREE.Vector3(0, 1, 0));
      A[0].y = -depth + EH;
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
