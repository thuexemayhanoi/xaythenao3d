// Stonehenge-type megalith circle, raised stone by stone (sarsen phase c. 2500 BCE).
// Sarsen circle: 30 uprights ~4.1 m high (plus ~1.2 m buried), ~25 t, circle ~33 m across; 30 lintels joined
// by mortise-and-tenon and tongue-and-groove joints; 5 trilithons in a horseshoe, up to ~7.3 m; bluestones
// (from the Preseli hills, Wales) in an inner circle and horseshoe.
// Method shown (best-supported hypothesis): stone dragged lying on a wooden sledge over timber rails to a pit with
// one sloping side, tipped upright with ropes and an A-frame, packed with chalk and stones; lintels raised on a
// timber crib built up under them layer by layer. Sources: English Heritage "Stonehenge: building"; Parker Pearson,
// "Stonehenge" (2012); Darvill et al., Antiquity 2012.
// params: { bluestones: [a,b], trilithons: [a,b], uprights: [a,b], lintels: [a,b] } progress windows (0..1).
import * as THREE from 'three';
import { mat, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeSledge } from '../kit/stone.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const sm = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
// Rough dressed sarsen: tapered, slightly bowed, faces dimpled; base at y = 0 (axis = the long side along y).
let seedN = 1;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
function roughGeo(w, h, d, bow = 0.12) {
  const g = new THREE.BoxGeometry(w, h, d, 3, Math.max(3, Math.round(h / 0.8)), 2).translate(0, h / 2, 0);
  const a = g.attributes.position, seen = new Map();
  const ph = rnd() * 6.28, tap = 0.08 + rnd() * 0.1;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!seen.has(key)) {
      const f = y / h, sc = 1 - tap * f + 0.05 * Math.sin(f * 7 + ph);
      seen.set(key, [x * sc * (1 + (rnd() - 0.5) * 0.08), y + (rnd() - 0.5) * 0.06 * (y > 0.01 ? 1 : 0), z * sc * (1 + (rnd() - 0.5) * 0.1) + bow * d * Math.sin(Math.PI * f)]);
    }
    const v = seen.get(key); a.setXYZ(i, v[0], v[1], v[2]);
  }
  g.computeVertexNormals();
  return g;
}

export default function megaliths(p) {
  const W = { bluestones: [0.02, 0.15], trilithons: [0.15, 0.4], uprights: [0.4, 0.7], lintels: [0.7, 0.98], ...p };
  const g = new THREE.Group();
  const sarsen = mat(p.sarsenColor ?? 0xc9c2ad, { flatShading: true }), blue = mat(0x7f95a8, { flatShading: true }), timber = mat(PALETTE.wood), chalk = mat(0xf1eee2);
  const mats = [sarsen, blue, timber, chalk];
  if (p.building?.addCutMaterials) p.building.addCutMaterials(mats);
  const box = (w, h, d, m) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), m); s.castShadow = s.receiveShadow = true; return s; };
  const rough = (w, h, d, m, bow) => { const s = new THREE.Mesh(roughGeo(w, h, d, bow), m); s.castShadow = s.receiveShadow = true; return s; };
  seedN = p.seed ?? 11;

  // Stones to raise, in order: trilithon uprights, then the circle uprights.
  const raise = [];
  const R = 16.5, n = 30;
  const tri = [[-1, 6.0], [-0.55, 6.5], [0, 7.3], [0.55, 6.5], [1, 6.0]]; // horseshoe opening to +z (north-east)
  tri.forEach(([f, h], i) => {
    const a = Math.PI + f * 1.25; // around the back
    const cx = Math.sin(a) * 9, cz = Math.cos(a) * 7.5;
    for (const s of [-1, 1]) raise.push({ x: cx + Math.cos(a) * s * 1.3, z: cz - Math.sin(a) * s * 1.3, h, w: 2.3, d: 1.3, ry: a, set: 'tri', pair: i });
  });
  for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI * 2; raise.push({ x: Math.sin(a) * R, z: Math.cos(a) * R, h: 4.1, w: 2.1, d: 1.1, ry: a, set: 'circle', k }); }
  const triN = raise.filter(s => s.set === 'tri').length;
  raise.forEach((s, i) => {
    const [a, b] = s.set === 'tri' ? W.trilithons : W.uprights;
    const j = s.set === 'tri' ? i : i - triN, N = s.set === 'tri' ? triN : n;
    s.t0 = a + (b - a) * j / N; s.t1 = a + (b - a) * (j + 1) / N;
    // pivot group at the base; stone lies flat (pointing outward) then rotates up
    s.pivot = new THREE.Group(); s.pivot.position.set(s.x, 0, s.z); s.pivot.rotation.y = s.ry;
    s.mesh = rough(s.w, s.h + 1.2, s.d, sarsen); s.mesh.position.y = -1.2;
    s.tilt = new THREE.Group(); s.tilt.add(s.mesh); s.pivot.add(s.tilt);
    s.pit = box(s.w + 1, 0.05, 3, mat(0xe9e4d4)); s.pit.position.set(s.x, 0.02, s.z); s.pit.rotation.y = s.ry;
    g.add(s.pivot, s.pit);
  });
  // Lintels: circle (30) + trilithon caps (5)
  const lint = [];
  for (let k = 0; k < n; k++) { const a = (k + 1) / n * Math.PI * 2; lint.push({ x: Math.sin(a) * R, z: Math.cos(a) * R, y: 4.1, len: 3.5, ry: a, d: 1.1 }); }
  for (let i = 0; i < 5; i++) { const s = raise[i * 2], t = raise[i * 2 + 1]; lint.push({ x: (s.x + t.x) / 2, z: (s.z + t.z) / 2, y: s.h, len: 4.8, ry: s.ry, d: 1.3 }); }
  lint.reverse(); // trilithon caps first (the uprights stand before the circle is closed)
  lint.forEach((l, k) => {
    const [a, b] = W.lintels; l.t0 = a + (b - a) * k / lint.length; l.t1 = a + (b - a) * (k + 1) / lint.length;
    l.mesh = rough(l.len, 0.8, l.d, sarsen, 0.05); l.mesh.rotation.y = l.ry; g.add(l.mesh);
  });
  // Bluestones: inner circle of ~60 small stones
  const blues = [];
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; const m = rough(0.9, 2, 0.6, blue, 0.08); m.position.set(Math.sin(a) * 12, 0, Math.cos(a) * 12); m.rotation.y = a; g.add(m); blues.push(m); }
  // Crib of timbers under the current lintel, sledge, rails, crew
  const crib = new THREE.Group(); g.add(crib);
  const logs = []; for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.2, 6).rotateZ(Math.PI / 2), timber); m.castShadow = true; crib.add(m); logs.push(m); }
  const sledge = makeSledge({ block: { w: 1.4, h: 0.1, d: 0.1 }, ropeLength: 6 }); g.add(sledge);
  const rails = new THREE.Group(); g.add(rails);
  for (let k = 0; k < 8; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 0.25), timber); r.position.set(0, 0.1, k * 2); r.receiveShadow = true; rails.add(r); }
  const aframe = new THREE.Group(); g.add(aframe);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 6).translate(0, 3.5, 0), timber); leg.rotation.z = s * 0.25; leg.position.x = s * 1.6; leg.castShadow = true; aframe.add(leg); }
  const crew = []; for (let k = 0; k < 12; k++) { const w = makeWorker({ shirt: k % 3 ? 0xd9c9a3 : 0x9c6b43, pants: 0x9c6b43, hat: 'none' }); g.add(w); crew.push(w); }
  const work = new THREE.Vector3();
  const ropes = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), mat(PALETTE.rope ?? 0xc9a86a)); g.add(r); return r; });
  const span = (r, a, b) => { const d = b.clone().sub(a); r.position.copy(a); r.scale.set(1, d.length(), 1); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); r.visible = true; };

  return {
    group: g,
    anchor: () => work.clone().add(new THREE.Vector3(0, 2, 0)),
    update({ progress: P, t }) {
      blues.forEach((m, k) => { const e = clamp01((P - W.bluestones[0]) / (W.bluestones[1] - W.bluestones[0]) * 1.2 - k / 40 * 0.2); m.visible = e > 0; m.scale.y = Math.max(0.01, e); });
      let cur = null;
      for (const s of raise) {
        const e = (P - s.t0) / (s.t1 - s.t0);
        s.pit.visible = e > -2 && e < 0.9; // pit dug a little before the stone arrives
        if (e <= 0) { s.pivot.visible = false; continue; }
        s.pivot.visible = true;
        const slide = sm(e / 0.55), tip = sm((e - 0.55) / 0.4);
        // lying flat pointing outward (+local z), slid in from 14 m out, then tipped to vertical about its foot
        s.tilt.position.set(0, 0, (1 - slide) * 14);
        s.tilt.rotation.x = (1 - tip) * Math.PI / 2;
        s.tilt.position.y = (1 - tip) * 1.0; // lying on the sledge
        if (e < 1) cur = { s, slide, tip, e };
      }
      for (const l of lint) {
        const e = (P - l.t0) / (l.t1 - l.t0);
        l.mesh.visible = e > 0.05;
        const rise = sm((e - 0.05) / 0.75);
        l.mesh.position.set(l.x, l.y * rise, l.z);
        if (e > 0 && e < 1) cur = { lint: l, rise, e };
      }
      crib.visible = sledge.visible = rails.visible = aframe.visible = false; ropes.forEach(r => { r.visible = false; });
      crew.forEach(w => { w.visible = false; });
      if (!cur) return;
      if (cur.s) {
        const s = cur.s, out = new THREE.Vector3(Math.sin(s.ry), 0, Math.cos(s.ry));
        const d = (1 - cur.slide) * 14;
        work.set(s.x, 0, s.z).addScaledVector(out, d);
        rails.visible = cur.slide < 1; rails.position.set(s.x, 0, s.z); rails.rotation.y = s.ry;
        sledge.visible = cur.slide < 1; sledge.position.copy(work).setY(0); sledge.rotation.y = s.ry + Math.PI;
        aframe.visible = cur.slide >= 1; aframe.position.set(s.x, 0, s.z).addScaledVector(out, -3); aframe.rotation.y = s.ry;
        crew.forEach((w, k) => { // pull toward the centre (inward)
          w.visible = true;
          const row = Math.floor(k / 2), side = k % 2 ? 0.6 : -0.6;
          const base = cur.slide < 1 ? work.clone().addScaledVector(out, -(4 + row * 1.2)) : new THREE.Vector3(s.x, 0, s.z).addScaledVector(out, -(6 + row * 1.2));
          w.position.copy(base).add(new THREE.Vector3(Math.cos(s.ry) * side, 0, -Math.sin(s.ry) * side));
          w.rotation.y = s.ry + Math.PI;
          setWorkerPose(w, 'pull', t * 0.8 + k * 0.13);
        });
        if (cur.slide >= 1) { // ropes from the stone's head over the A-frame to the hauling crew
          g.updateMatrixWorld(true);
          const top = g.worldToLocal(s.tilt.localToWorld(new THREE.Vector3(0, s.h, 0)));
          ropes.forEach((r, k) => { const side = k ? 0.6 : -0.6; span(r, top, new THREE.Vector3(s.x, 1.1, s.z).addScaledVector(out, -6).add(new THREE.Vector3(Math.cos(s.ry) * side, 0, -Math.sin(s.ry) * side))); });
        } else { const a = work.clone().setY(0.6).addScaledVector(out, -1.5); ropes.forEach((r, k) => { const side = k ? 0.6 : -0.6; span(r, a, work.clone().setY(1.1).addScaledVector(out, -(4 + 5 * 1.2)).add(new THREE.Vector3(Math.cos(s.ry) * side, 0, -Math.sin(s.ry) * side))); }); }
      } else {
        const l = cur.lint;
        work.set(l.x, l.y * cur.rise, l.z);
        crib.visible = cur.e < 0.95; crib.position.set(l.x, 0, l.z); crib.rotation.y = l.ry;
        const layers = Math.ceil(l.y * cur.rise / 0.3);
        logs.forEach((m, k) => {
          const layer = Math.floor(k / 2); m.visible = layer < layers && layer * 0.3 < l.y;
          m.position.set(layer % 2 ? (k % 2 ? 0.9 : -0.9) : 0, layer * 0.3 + 0.15, layer % 2 ? 0 : (k % 2 ? 0.9 : -0.9));
          m.rotation.y = layer % 2 ? Math.PI / 2 : 0;
        });
        crew.slice(0, 6).forEach((w, k) => {
          w.visible = true;
          const a = k / 6 * Math.PI * 2;
          w.position.set(l.x + Math.cos(a) * 3, 0, l.z + Math.sin(a) * 3);
          w.rotation.y = -a - Math.PI / 2;
          setWorkerPose(w, k % 2 ? 'carry' : 'stand', t * 0.6 + k * 0.2);
        });
      }
    },
  };
}
