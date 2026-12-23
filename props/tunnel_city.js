// Phố phía trên hầm (dùng với builder "tunnel"): dãy nhà, đường phố, cầu cạn/đường cao tốc trên cao (có thể bị dỡ),
// công viên mọc lên sau khi xong hầm (Big Dig: Rose Kennedy Greenway), xe chạy trên cầu cạn.
// {
//   "type": "tunnel_city", "x0": -200, "x1": 200, "seed": 3,
//   "rows": [{ "z0": -70, "z1": -35, "minH": 12, "maxH": 60 }],      // dãy nhà (nên đặt phía sau mặt cắt, z < trục hầm)
//   "gaps": [[-40, 40]],                                               // khoảng không có nhà (ga, hố đào)
//   "road": { "z0": -12, "z1": 12, "cutouts": [{ "x0": -60, "x1": 60, "from": 0.1, "to": 0.6 }] },
//   "viaduct": { "x0": -200, "x1": 200, "z": 0, "y": 14, "width": 24, "span": 25, "demolish": [0.75, 0.85], "color": 5212763 },
//   "park": { "x0": -200, "x1": 200, "z0": -14, "z1": 14, "at": [0.88, 0.98] }
// }
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';
import { rng } from '../kit/noise.js';

const PASTEL = [0xf4d58d, 0xf2a65a, 0x9ad1d4, 0xe6e1d5, 0xc7d36f, 0xf6bdc0, 0xb8c5e0, 0xffe8b0, 0xd9c2a7];

export default function cityProp(p) {
  const B = p.building;
  const M = clipMat(B?.clipPlanes);
  const surf = x => (B ? B.surfaceAt(x) : 0);
  const group = new THREE.Group();
  const rand = rng(p.seed ?? 3);
  const x0 = p.x0 ?? -200, x1 = p.x1 ?? 200;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), sc = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const inGap = (a, b) => (p.gaps || []).some(([g0, g1]) => b > g0 && a < g1);
  const win = (v, w) => (w ? Math.min(1, Math.max(0, (v - w[0]) / ((w[1] - w[0]) || 1e-6))) : 1);

  // ---- nhà ----
  const blds = [];
  for (const row of p.rows || []) {
    let x = x0;
    while (x < x1 - 6) {
      const w = 10 + rand() * 18, gap = 2 + rand() * 4;
      const a = x, b = Math.min(x1, x + w);
      if (!inGap(a, b)) {
        const d = (row.z1 - row.z0) * (0.6 + rand() * 0.4), h = (row.minH ?? 10) + rand() * ((row.maxH ?? 50) - (row.minH ?? 10));
        blds.push({ x: (a + b) / 2, z: row.z1 - d / 2, w: b - a, d, h, y: surf((a + b) / 2), c: PASTEL[Math.floor(rand() * PASTEL.length)] });
      }
      x += w + gap;
    }
  }
  if (blds.length) {
    const im = new THREE.InstancedMesh(unit, M(0xffffff, { roughness: 0.8 }), blds.length);
    const stripes = blds.reduce((n, b) => n + Math.floor(b.h / 3.6), 0);
    const st = new THREE.InstancedMesh(unit, M(0x6f8fb0, { roughness: 0.3 }), Math.max(1, stripes));
    const roofs = new THREE.InstancedMesh(unit, M(0xb9b4aa), blds.length);
    im.castShadow = im.receiveShadow = st.receiveShadow = roofs.castShadow = true;
    const c = new THREE.Color();
    let k = 0;
    blds.forEach((b, i) => {
      ps.set(b.x, b.y + b.h / 2, b.z); sc.set(b.w, b.h, b.d); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(b.c));
      ps.set(b.x, b.y + b.h + 0.4, b.z); sc.set(b.w * 0.9, 0.8, b.d * 0.9); m4.compose(ps, q, sc); roofs.setMatrixAt(i, m4);
      for (let f = 1; f <= Math.floor(b.h / 3.6); f++) {
        ps.set(b.x, b.y + f * 3.6 - 1.6, b.z); sc.set(b.w * 1.004, 1.2, b.d * 1.004); m4.compose(ps, q, sc); st.setMatrixAt(k++, m4);
      }
    });
    st.count = k;
    group.add(im, st, roofs);
  }

  // ---- đường phố ----
  let road = null;
  if (p.road) {
    const r = p.road, seg = 4, n = Math.ceil((x1 - x0) / seg);
    road = { r, n, seg, asphalt: new THREE.InstancedMesh(unit, M(0x50555c, { roughness: 0.9 }), n), mark: new THREE.InstancedMesh(unit, M(0xfff3c4), n) };
    road.asphalt.receiveShadow = true;
    group.add(road.asphalt, road.mark);
  }
  // ---- cầu cạn / cao tốc trên cao ----
  let via = null;
  if (p.viaduct) {
    const v = p.viaduct, span = v.span ?? 25, n = Math.ceil(((v.x1 ?? x1) - (v.x0 ?? x0)) / span);
    via = { v, span, n, vx0: v.x0 ?? x0, deck: new THREE.InstancedMesh(unit, M(v.color ?? 0x4f8a5b), n), girder: new THREE.InstancedMesh(unit, M(v.color2 ?? 0x3d6e48), n),
      piers: new THREE.InstancedMesh(unit, M(v.pierColor ?? 0x6e8f74), n * 2), cars: new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 1.5, 1.9), M(0xffffff, { roughness: 0.4 }), 60) };
    via.deck.castShadow = via.deck.receiveShadow = via.piers.castShadow = via.girder.castShadow = true;
    const c = new THREE.Color();
    for (let i = 0; i < 60; i++) via.cars.setColorAt(i, c.set([0xe2332b, 0x2f7fd6, 0xffffff, 0xffc21a, 0x41b883, 0x30343a][i % 6]));
    group.add(via.deck, via.girder, via.piers, via.cars);
  }
  // ---- công viên ----
  let park = null;
  if (p.park) {
    const k = p.park, seg = 6, n = Math.ceil((k.x1 - k.x0) / seg);
    park = { k, seg, n, lawn: new THREE.InstancedMesh(unit, M(0x7cc35a, { roughness: 1 }), n),
      trees: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M(0x3f9b4a, { flatShading: true }), n * 2),
      trunks: new THREE.InstancedMesh(unit, M(0x8a5a33), n * 2) };
    park.lawn.receiveShadow = true; park.trees.castShadow = true;
    group.add(park.lawn, park.trees, park.trunks);
  }

  function update(ctx) {
    const pr = ctx.progress, t = ctx.t;
    if (road) {
      const { r, n, seg } = road;
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + 0.5) * seg;
        const hidden = (r.cutouts || []).some(c => x > c.x0 && x < c.x1 && pr > c.from && pr < c.to);
        if (hidden) { road.asphalt.setMatrixAt(i, zero); road.mark.setMatrixAt(i, zero); continue; }
        const y = (B ? B.topAt(x, (r.z0 + r.z1) / 2) : 0) + 0.06;
        ps.set(x, y, (r.z0 + r.z1) / 2); sc.set(seg * 1.01, 0.12, r.z1 - r.z0); q.identity(); m4.compose(ps, q, sc); road.asphalt.setMatrixAt(i, m4);
        if (i % 2) { road.mark.setMatrixAt(i, zero); continue; }
        ps.set(x, y + 0.08, (r.z0 + r.z1) / 2); sc.set(seg * 0.6, 0.05, 0.3); m4.compose(ps, q, sc); road.mark.setMatrixAt(i, m4);
      }
      road.asphalt.instanceMatrix.needsUpdate = road.mark.instanceMatrix.needsUpdate = true;
    }
    if (via) {
      const { v, span, n, vx0 } = via, f = win(pr, v.demolish), W = v.width ?? 22;
      const gone = v.demolish ? Math.floor(f * n + 1e-6) : 0;
      const built = v.build ? Math.floor(win(pr, v.build) * n + 1e-6) : n;
      for (let i = 0; i < n; i++) {
        const x = vx0 + (i + 0.5) * span, on = i >= gone && i < built;
        if (!on) { via.deck.setMatrixAt(i, zero); via.girder.setMatrixAt(i, zero); via.piers.setMatrixAt(2 * i, zero); via.piers.setMatrixAt(2 * i + 1, zero); continue; }
        const g = surf(x);
        q.identity();
        ps.set(x, v.y, v.z ?? 0); sc.set(span * 0.995, 1.2, W); m4.compose(ps, q, sc); via.deck.setMatrixAt(i, m4);
        ps.set(x, v.y - 1.6, v.z ?? 0); sc.set(span * 0.995, 2.0, W * 0.8); m4.compose(ps, q, sc); via.girder.setMatrixAt(i, m4);
        for (const [j, dz] of [[0, -W * 0.3], [1, W * 0.3]]) {
          const gb = v.underpin && B ? Math.min(g, B.topAt(x - span / 2 + 1, (v.z ?? 0) + dz)) : g;   // trụ chống tạm xuống đáy hố đào
          ps.set(x - span / 2 + 1, (v.y + gb) / 2, (v.z ?? 0) + dz); sc.set(1.6, v.y - gb, 1.6); m4.compose(ps, q, sc); via.piers.setMatrixAt(2 * i + j, m4);
        }
      }
      // xe trên cao tốc (chạy hai chiều, biến mất trên nhịp đã dỡ)
      const len = n * span;
      for (let i = 0; i < 60; i++) {
        const lane = i % 4, dir = lane < 2 ? 1 : -1, sp = 14 + (i % 5) * 1.3;
        const d = ((i * 37.3 + t * sp) % len + len) % len, x = dir > 0 ? vx0 + d : vx0 + len - d;
        const si = Math.floor((x - vx0) / span);
        if (si < gone || si >= built || (v.trafficOff != null && pr > v.trafficOff)) { via.cars.setMatrixAt(i, zero); continue; }
        ps.set(x, v.y + 1.4, (v.z ?? 0) + (lane - 1.5) * W * 0.2); sc.set(1, 1, 1); q.identity(); m4.compose(ps, q, sc); via.cars.setMatrixAt(i, m4);
      }
      for (const im of [via.deck, via.girder, via.piers, via.cars]) im.instanceMatrix.needsUpdate = true;
    }
    if (park) {
      const { k, seg, n } = park, f = win(pr, k.at), on = Math.floor(f * n + 1e-6);
      for (let i = 0; i < n; i++) {
        const x = k.x0 + (i + 0.5) * seg, y = surf(x);
        if (i >= on) { park.lawn.setMatrixAt(i, zero); for (const j of [0, 1]) { park.trees.setMatrixAt(2 * i + j, zero); park.trunks.setMatrixAt(2 * i + j, zero); } continue; }
        q.identity();
        ps.set(x, y + 0.25, (k.z0 + k.z1) / 2); sc.set(seg * 1.01, 0.3, k.z1 - k.z0); m4.compose(ps, q, sc); park.lawn.setMatrixAt(i, m4);
        for (const j of [0, 1]) {
          const z = j ? k.z0 + (k.z1 - k.z0) * 0.25 : k.z0 + (k.z1 - k.z0) * (0.6 + (i % 3) * 0.1), h = 4 + (i * 7 + j) % 3;
          ps.set(x + (j - 0.5) * 2, y + h, z); sc.setScalar(2.6 + ((i + j) % 3) * 0.5); m4.compose(ps, q, sc); park.trees.setMatrixAt(2 * i + j, m4);
          ps.set(x + (j - 0.5) * 2, y + h / 2, z); sc.set(0.5, h, 0.5); m4.compose(ps, q, sc); park.trunks.setMatrixAt(2 * i + j, m4);
        }
      }
      for (const im of [park.lawn, park.trees, park.trunks]) im.instanceMatrix.needsUpdate = true;
    }
  }
  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  return { group, update, anchor: i => new THREE.Vector3(p.viaduct ? ((p.viaduct.x0 ?? x0) + (i + 0.5) * (p.viaduct.span ?? 25)) : 0, p.viaduct?.y ?? 10, p.viaduct?.z ?? 0) };
}
