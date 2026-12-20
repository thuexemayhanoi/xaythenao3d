// Terracotta Army, pit 1 (Qin Shi Huang mausoleum, c. 246-206 BCE), as a production line + pit:
// pit dug ~5 m deep, rammed-earth partition walls between 11 corridors, brick floor; figures built in workshops
// (solid legs, hollow coiled torsos, moulded heads finished by hand), fired in kilns (~950-1050 C), painted with
// lacquer and pigments, set in battle order; then a roof of timber beams, reed mats and earth.
// Pit 1 is ~230 x 62 m with ~6,000 figures (only part excavated); the whole complex is usually given as ~8,000.
// Here the pit is shortened (default 120 m, param length) to keep the model light; figures are generic.
// Sources: Britannica "Terra-cotta army"; Emperor Qinshihuang's Mausoleum Site Museum; Martinón-Torres et al.,
// Antiquity 2014 (workshop organisation).
// params: { length, width, depth, corridors, dig, walls, produce, place, roof: [from, to] } progress windows.
import * as THREE from 'three';
import { ClipSet, Parts, boxGeo, cylGeo, clamp01 } from '../builders/ancient_kit.js';
import { mat } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

export default function terracottaArmy(p) {
  const L = p.length ?? 120, Wd = p.width ?? 62, D = p.depth ?? 5, NC = p.corridors ?? 11;
  const Wn = { dig: [0, 0.15], walls: [0.15, 0.3], produce: [0.3, 0.55], place: [0.45, 0.85], roof: [0.85, 1], ...p };
  const lerp = (r, f) => r[0] + (r[1] - r[0]) * f;
  const g = new THREE.Group();
  const clip = new ClipSet();
  const parts = new Parts(clip, { seed: 31 });
  parts.geo('earth', boxGeo(), { cap: 0xa8794a }).geo('wall', boxGeo(), { cap: 0xb88c5a }).geo('brick', boxGeo(), { cap: 0x7e7a74 })
    .geo('robe', cylGeo(0.26, 0.34, 1, 8), { cap: 0x8a4b2c }).geo('torso', boxGeo(), { cap: 0x8a4b2c })
    .geo('head', new THREE.SphereGeometry(0.15, 10, 8).translate(0, 0.15, 0), { cap: 0x8a4b2c })
    .geo('beam', boxGeo(), { cap: 0x6b4423 }).geo('mat', boxGeo(), { cap: 0xc9b27a });

  // Earth filling the pit, dug out layer by layer
  const layers = 5;
  for (let l = 0; l < layers; l++) {
    const y = -D + l * D / layers;
    parts.add('earth', { x: 0, y, z: 0, sx: L, sy: D / layers, sz: Wd, color: l % 2 ? 0xb98a55 : 0xa87a48, t0: -1, t1: -1,
      r0: lerp(Wn.dig, (layers - 1 - l) / layers), r1: lerp(Wn.dig, (layers - l) / layers), out: 'sink', jitter: 0 });
  }
  // Corridors: partition walls of rammed earth (built up in tamped layers) and brick floors
  const cw = Wd / NC; // corridor + wall pitch
  for (let c = 0; c <= NC; c++) {
    const z = -Wd / 2 + c * cw, ww = c === 0 || c === NC ? 1.2 : 2.3;
    for (let l = 0; l < 6; l++) {
      const t0 = lerp(Wn.walls, (l / 6) * 0.8 + c / NC * 0.2);
      parts.add('wall', { x: 0, y: -D + l * (D - 0.6) / 6, z: z + (c === 0 ? 0.6 : c === NC ? -0.6 : 0), sx: L, sy: (D - 0.6) / 6, sz: ww,
        color: l % 2 ? 0xc59c68 : 0xb88c5a, t0, t1: t0 + 0.01, jitter: 0 });
    }
  }
  for (let c = 0; c < NC; c++) {
    const z = -Wd / 2 + (c + 0.5) * cw;
    const t0 = lerp(Wn.walls, 0.6 + c / NC * 0.4);
    parts.add('brick', { x: 0, y: -D, z, sx: L, sy: 0.15, sz: cw - 2.3, color: 0x8d8a84, t0, t1: t0 + 0.02, jitter: 0 });
  }
  // Figures: 4 files per corridor, in rows; painted robes, darker armour, terracotta skin
  const robes = [0xc0392b, 0x2e8b57, 0x6a4c93, 0x2f6fb0, 0xd98c2b], armour = 0x4a3b33, skin = 0xd49a6a;
  const rowsN = Math.floor((L - 6) / 1.6);
  const figs = [];
  for (let c = 1; c < NC - 1; c++) for (let r = 0; r < rowsN; r++) for (let f = 0; f < 4; f++) figs.push([c, r, f]);
  figs.forEach(([c, r, f], i) => {
    const x = L / 2 - 3 - r * 1.6, z = -Wd / 2 + (c + 0.5) * cw + (f - 1.5) * ((cw - 2.3) / 4);
    // front ranks first (soldiers marched in from the east end, +x)
    const t0 = lerp(Wn.place, (r / rowsN) * 0.9 + (c / NC) * 0.1);
    const rc = robes[(c * 7 + r * 3 + f) % robes.length];
    parts.add('robe', { x, y: -D + 0.15, z, sx: 1, sy: 1.05, sz: 1, color: rc, t0, t1: t0 + 0.01, mode: 'pop', jitter: 0.05 });
    parts.add('torso', { x, y: -D + 1.15, z, sx: 0.55, sy: 0.5, sz: 0.36, color: armour, t0, t1: t0 + 0.01, mode: 'pop', jitter: 0.08 });
    parts.add('head', { x, y: -D + 1.65, z, s: 1, color: skin, t0, t1: t0 + 0.01, mode: 'pop', jitter: 0.06 });
  });
  // Roof: beams across each corridor (on the walls), then reed mats, then earth on top
  for (let c = 0; c < NC; c++) {
    const z = -Wd / 2 + (c + 0.5) * cw;
    for (let k = 0; k < Math.floor(L / 3); k++) {
      const t0 = lerp(Wn.roof, (k / (L / 3)) * 0.5);
      parts.add('beam', { x: L / 2 - 1.5 - k * 3, y: -0.6, z, sx: 0.4, sy: 0.4, sz: cw, color: 0x8a5a2b, t0, t1: t0 + 0.01, jitter: 0.1 });
    }
    const tm = lerp(Wn.roof, 0.5 + c / NC * 0.25);
    parts.add('mat', { x: 0, y: -0.2, z, sx: L, sy: 0.1, sz: cw, color: 0xd8c08a, t0: tm, t1: tm + 0.02, jitter: 0 });
    const te = lerp(Wn.roof, 0.78 + c / NC * 0.2);
    parts.add('earth', { x: 0, y: -0.1, z, sx: L, sy: 0.9, sz: cw, color: 0xb59569, t0: te, t1: te + 0.02, jitter: 0 });
  }

  // Workshop and kiln beside the pit (+z side)
  const WZ = Wd / 2 + 22;
  const kilnMat = mat(0x9a5a3a), fire = new THREE.MeshBasicMaterial({ color: 0xffa23a });
  const shop = new THREE.Group(); g.add(shop);
  for (const kx of [-20, -8]) {
    const k = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), kilnMat); k.position.set(kx, 0, WZ); k.castShadow = true; shop.add(k);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 12), fire); mouth.position.set(kx, 1, WZ - 3.95); mouth.rotation.y = Math.PI; shop.add(mouth);
  }
  const shed = new THREE.Mesh(new THREE.BoxGeometry(30, 0.4, 12), mat(0x8a5a2b)); shed.position.set(16, 4, WZ); shed.castShadow = true; shop.add(shed);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4, 6).translate(0, 2, 0), mat(0x8a5a2b)); post.position.set(16 + sx * 14, 0, WZ + sz * 5.5); shop.add(post); }
  // production line stations: clay (grey), coiled torso, fired (orange), painted
  const stations = [[4, 0x9c968c], [12, 0x8f8a80], [22, 0xc06a3c], [30, 0xc0392b]];
  const lineFigs = [];
  stations.forEach(([x, col], s) => {
    for (let k = 0; k < 4; k++) {
      const fg = new THREE.Group();
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.05, 8).translate(0, 0.52, 0), mat(col)); fg.add(robe);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.36).translate(0, 1.25, 0), mat(s === 3 ? armour : col)); fg.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.65, 0), mat(s >= 2 ? (s === 3 ? skin : 0xc06a3c) : col)); fg.add(head);
      if (s === 0) { torso.visible = k < 2; head.visible = false; } // legs first, then the torso coils, heads fitted later
      fg.traverse(o => { o.castShadow = true; });
      fg.position.set(x + (k % 2) * 1.2 - 0.6, 0, WZ - 2 + Math.floor(k / 2) * 2.5);
      shop.add(fg); lineFigs.push(fg);
    }
  });
  const crew = []; for (let k = 0; k < 8; k++) { const w = makeWorker({ shirt: 0x6b4c3b, pants: 0x3d3a36, hat: 'cloth' }); w.position.set(-14 + k * 6, 0, WZ - 5); w.rotation.y = Math.PI; shop.add(w); crew.push(w); }

  parts.build(g);
  if (p.building?.addCutMaterials) p.building.addCutMaterials([...clip.mats]);
  const work = new THREE.Vector3();
  return {
    group: g,
    anchor: i => (i === 1 ? new THREE.Vector3(10, 1.5, WZ) : work.clone()),
    update({ progress: P, t }) {
      parts.update(P);
      shop.visible = P >= Wn.produce[0] - 0.05;
      const e = clamp01((P - Wn.produce[0]) / (Wn.produce[1] - Wn.produce[0]));
      lineFigs.forEach((f, i) => { f.visible = i / lineFigs.length < e + 0.25; });
      crew.forEach((w, k) => setWorkerPose(w, k % 3 ? 'carry' : 'walk', t * 0.7 + k * 0.3));
      // where the work is now
      const f = clamp01((P - Wn.place[0]) / (Wn.place[1] - Wn.place[0]));
      if (P < Wn.walls[1]) work.set(0, -D * 0.5, 0);
      else if (P < Wn.place[0]) work.set(10, 1.5, WZ);
      else if (P < Wn.roof[0]) work.set(L / 2 - 3 - f * (L - 6), -D + 1, 0);
      else work.set(L / 2 - (P - Wn.roof[0]) / (Wn.roof[1] - Wn.roof[0]) * L, 0, 0);
    },
  };
}
