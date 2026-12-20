// Rectangular moat (hào nước) around a site: the trench is dug down, its banks get a stone/laterite lining,
// then water is let in. Used inside builders/temple.js (Angkor) and directly as a prop (e.g. Thành nhà Hồ).
// Prop params: { outer: [W, D], width, depth, waterDepth, dig: [from, to], line: [from, to], fill: [from, to], bridges,
//                lining (colour), earth (colour), grass (colour) }  windows are construction progress 0..1.
// With world.terrain, lower the ground under the moat with terrain "holes" (4 strips, depth > moat depth).
import * as THREE from 'three';
import { clamp01 } from '../builders/ancient_kit.js';

export function makeMoat({ outer = [400, 300], width = 30, depth = 5, waterDepth = 3.5, dig = [0, 0.15], line = [0.15, 0.25],
  fill = [0.85, 1], bridges = [], lining = 0xb5562f, earth = 0x9c6b43, grass = 0x8fbf5f, water = 0x3aa0d8, y = 0 } = {}, clip = null) {
  const g = new THREE.Group();
  const [W, D] = outer, w = width;
  // four trench strips: [cx, cz, sx, sz]
  const strips = [[0, D / 2 - w / 2, W, w], [0, -D / 2 + w / 2, W, w], [W / 2 - w / 2, 0, w, D - 2 * w], [-W / 2 + w / 2, 0, w, D - 2 * w]];
  const mk = (color, opts = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opts });
    if (clip) clip.add(m);
    return m;
  };
  const earthMat = mk(earth), grassMat = mk(grass), lineMat = mk(lining), waterMat = mk(water, { roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.88 });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const parts = strips.map(([cx, cz, sx, sz]) => {
    const soil = new THREE.Mesh(box, earthMat); // undug earth, its top sinks as the trench is dug
    const top = new THREE.Mesh(box, grassMat);
    const wat = new THREE.Mesh(box, waterMat);
    const bankA = new THREE.Mesh(box, lineMat), bankB = new THREE.Mesh(box, lineMat);
    for (const m of [soil, top, wat, bankA, bankB]) { m.position.set(cx, y, cz); m.receiveShadow = true; g.add(m); }
    soil.scale.set(sx, 1, sz);
    return { cx, cz, sx, sz, soil, top, wat, bankA, bankB, alongX: sx > sz };
  });
  // causeways across the moat: [x, z, width, length, alongZ] (earth with stone facing), built with the lining
  const bridgeMeshes = bridges.map(([bx, bz, bw, bl, alongZ = true]) => {
    const m = new THREE.Mesh(box, lineMat);
    m.position.set(bx, y - depth, bz); m.scale.set(alongZ ? bw : bl, depth + 0.3, alongZ ? bl : bw);
    m.castShadow = m.receiveShadow = true; g.add(m); return m;
  });
  const state = { level: 0 };
  return {
    group: g,
    anchor: () => new THREE.Vector3(0, y - depth + state.level, D / 2 - w / 2),
    update({ progress: p }) {
      const e = clamp01((p - dig[0]) / Math.max(1e-6, dig[1] - dig[0]));
      const l = clamp01((p - line[0]) / Math.max(1e-6, line[1] - line[0]));
      const f = clamp01((p - fill[0]) / Math.max(1e-6, fill[1] - fill[0]));
      const floor = -depth * e;
      state.level = waterDepth * f;
      bridgeMeshes.forEach(m => { m.visible = l > 0; });
      for (const s of parts) {
        s.soil.position.y = y - depth - 1; s.soil.scale.set(s.sx, depth + 1 + floor, s.sz);
        s.top.visible = e < 0.02;
        s.top.position.y = y - 0.05; s.top.scale.set(s.sx, 0.06, s.sz);
        s.wat.visible = f > 0;
        s.wat.position.y = y - depth; s.wat.scale.set(s.sx * 0.999, Math.max(0.01, state.level), s.sz * 0.999);
        // bank linings on both long edges of the strip, rising with l
        const h = depth * l + 0.01;
        for (const [b, sgn] of [[s.bankA, 1], [s.bankB, -1]]) {
          b.visible = l > 0;
          if (s.alongX) { b.position.set(s.cx, y - depth, s.cz + sgn * (s.sz / 2 - 0.6)); b.scale.set(s.sx, h, 1.2); }
          else { b.position.set(s.cx + sgn * (s.sx / 2 - 0.6), y - depth, s.cz); b.scale.set(1.2, h, s.sz); }
        }
      }
    },
  };
}

export default function (p) {
  const m = makeMoat(p, null);
  if (p.building?.addCutMaterials) {
    const mats = new Set();
    m.group.traverse(o => o.material && mats.add(o.material));
    p.building.addCutMaterials([...mats]);
  }
  return m;
}
