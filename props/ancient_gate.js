// City / pass gate with vaulted passages, built course by course (Thành nhà Hồ south gate, Ming Great Wall passes).
// Two skins of big dressed blocks (or bricks) with a rammed-earth core; each arch is turned over wooden centering,
// voussoirs laid from both springings up to the keystone, then the centering is struck.
// params: { width, height, depth, arches: [[x, span, rise], ...], course, blockLen, skin, color, core,
//           build: [from, to] progress window, lou: bool (gate pavilion on top), seed }
// Thành nhà Hồ (1397): stone blocks up to ~6-7 m long, ~16-26 t; south gate ~ 34 m wide, ~10 m high, three vaulted
// passages. Sources: UNESCO WHC 1358 "Citadel of the Ho Dynasty"; Trung tâm Bảo tồn Di sản Thành nhà Hồ.
import * as THREE from 'three';
import { ClipSet, Parts, boxGeo, clamp01 } from '../builders/ancient_kit.js';

export default function ancientGate(p) {
  const W = p.width ?? 34, H = p.height ?? 10, D = p.depth ?? 15, ch = p.course ?? 1.0, bl = p.blockLen ?? 3.2, skin = p.skin ?? 1.6;
  const arches = p.arches ?? [[0, 5.8, 8.2], [-11, 4.6, 7], [11, 4.6, 7]]; // [centre x, span, crown height]
  const color = p.color ?? 0x9aa39a, core = p.core ?? 0xa8794a;
  const [b0, b1] = p.build ?? [0, 1];
  const g = new THREE.Group();
  const clip = new ClipSet();
  const parts = new Parts(clip, { seed: p.seed ?? 5 });
  parts.geo('block', boxGeo(), { cap: new THREE.Color(color).multiplyScalar(0.7).getHex() })
    .geo('core', boxGeo(), { cap: core }).geo('wood', boxGeo(), { cap: null });
  const inOpening = (x, y) => arches.some(([ax, s, r]) => { const spring = r - s / 2; const dx = x - ax; if (Math.abs(dx) >= s / 2) return false; return y < spring || Math.hypot(dx, y - spring) < s / 2; });
  const courses = Math.round(H / ch);
  const T = f => b0 + (b1 - b0) * f;
  const timeOfCourse = c => T(0.85 * c / courses);
  for (let c = 0; c < courses; c++) {
    const y = c * ch, off = (c % 2) * bl / 2;
    for (const zf of [-1, 1]) {
      for (let x = -W / 2 - off; x < W / 2; x += bl) {
        const xa = Math.max(-W / 2, x), xb = Math.min(W / 2, x + bl);
        if (xb - xa < 0.3) continue;
        const xc = (xa + xb) / 2;
        if (inOpening(xc, y + ch / 2)) continue;
        const t0 = timeOfCourse(c) + (xc + W / 2) / W * (0.85 / courses) * 0.8;
        parts.add('block', { x: xc, y, z: zf * (D / 2 - skin / 2), sx: (xb - xa) * 0.985, sy: ch * 0.97, sz: skin, color, t0, t1: t0 + 0.006, mode: 'drop', lift: 2, jitter: 0.1 });
      }
    }
    // earth core between the skins (minus passages), rammed in layers
    for (let x = -W / 2; x < W / 2; x += 2) {
      if (inOpening(x + 1, y + ch / 2)) continue;
      const t0 = timeOfCourse(c) + 0.85 / courses * 0.6;
      parts.add('core', { x: x + 1, y, z: 0, sx: 2, sy: ch, sz: D - 2 * skin, color: core, t0, t1: t0 + 0.004, jitter: 0.05 });
    }
  }
  // voussoirs + vault lining through the depth, and wooden centering under each arch while it is turned
  arches.forEach(([ax, s, r]) => {
    const spring = r - s / 2, R = s / 2, n = Math.max(7, Math.round(Math.PI * R / 0.9));
    const cStart = Math.floor(spring / ch), cEnd = Math.ceil(r / ch) + 1;
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (k + 0.5) / n, x = ax + Math.cos(a) * R, y = spring + Math.sin(a) * R;
      const order = Math.min(k, n - 1 - k) / (n / 2); // both sides up to the keystone
      const t0 = T(0.85 * (cStart + order * (cEnd - cStart)) / courses);
      parts.add('block', { x, y, z: 0, sx: 0.85, sy: 0.9, sz: D, rz: a - Math.PI / 2, order: 'XYZ', color: 0xb3bab0, t0, t1: t0 + 0.006, mode: 'pop', jitter: 0.06 });
    }
    const tA = T(0.85 * cStart / courses) - 0.01, tB = T(0.85 * cEnd / courses) + 0.03;
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * k / 8, x = ax + Math.cos(a) * (R - 0.15), y = spring + Math.sin(a) * (R - 0.15);
      parts.add('wood', { x, y: 0, z: 0, sx: 0.3, sy: Math.max(0.2, y), sz: D * 0.9, color: 0x9a6a38, t0: tA, t1: tA + 0.01, r0: tB, r1: tB + 0.02, mode: 'grow', jitter: 0.1 });
    }
  });
  // paving on top of the gate (covers the earth core)
  parts.add('block', { x: 0, y: H - 0.25, z: 0, sx: W, sy: 0.3, sz: D - 0.1, color: new THREE.Color(color).multiplyScalar(0.9).getHex(), t0: T(0.86), t1: T(0.87), jitter: 0 });
  // crenellated parapet
  for (let x = -W / 2 + 0.6; x < W / 2; x += 2.4) for (const zf of [-1, 1]) {
    const t0 = T(0.88 + (x + W / 2) / W * 0.04);
    parts.add('block', { x, y: H, z: zf * (D / 2 - 0.5), sx: 1.3, sy: 1.3, sz: 1, color, t0, t1: t0 + 0.005, mode: 'drop', jitter: 0.1 });
  }
  // optional gate pavilion (lou)
  if (p.lou) {
    const t0 = T(0.93);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 3; k++) parts.add('wood', { x: sx * (W * 0.3 - k * 3), y: H, z: sz * D * 0.3, sx: 0.5, sy: 4, sz: 0.5, color: 0xa8322a, t0, t1: t0 + 0.02, mode: 'grow', jitter: 0 });
    parts.add('block', { x: 0, y: H + 4, z: 0, sx: W * 0.7, sy: 0.6, sz: D * 0.75, color: 0x7d4e2e, t0: T(0.96), t1: T(0.97), jitter: 0 });
    parts.add('block', { x: 0, y: H + 4.6, z: 0, sx: W * 0.6, sy: 2.4, sz: D * 0.6, color: 0x5d6b78, t0: T(0.97), t1: T(1), mode: 'drop', jitter: 0 });
  }
  parts.build(g);
  if (p.building?.addCutMaterials) p.building.addCutMaterials([...clip.mats]);
  let lastP = 0;
  return {
    group: g,
    anchor: i => (g.updateMatrixWorld(), new THREE.Vector3(arches[i % arches.length]?.[0] ?? 0, Math.min(H, H * clamp01((lastP - b0) / (b1 - b0))) + 1, D / 2)
      .applyMatrix4(g.matrixWorld)),
    update({ progress }) { lastP = progress; parts.update(progress); },
  };
}
