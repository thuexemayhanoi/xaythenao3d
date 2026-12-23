// Khmer temple-mountain (Angkor Wat type): moat, sand platform, stepped laterite/sandstone terraces,
// concentric galleries with corbel-vaulted roofs, quincunx of lotus-bud towers, causeway and enclosure wall.
//
// Angkor Wat (c. 1113-1150, Suryavarman II), approximate dimensions used as defaults (metres):
//   moat 1500 x 1300 outer, ~190 wide; outer laterite enclosure 1025 x 800; west causeway ~350 long, 9.5 wide;
//   third (outer) gallery 215 x 187; second 115 x 100; first (central) 60 x 60; central tower ~65 above ground.
//   Core of earth/sand and laterite, faced with sandstone blocks quarried at Phnom Kulen (~40 km) and brought
//   by canal; the moat's water table is thought to keep the sand foundation stable.
// Sources: Britannica "Angkor Wat"; UNESCO WHC 668; Uchida et al., J. Archaeol. Sci. 2007 (sandstone blocks);
//   Evans et al., PNAS 2007 (Angkor water network).
// Construction order shown: dig moat (earth goes into the platform) -> sand platform and laterite core terraces,
// sandstone facing course by course -> towers -> galleries from the centre outward -> enclosure + causeway -> water.
// The temple faces west (+z here).
import * as THREE from 'three';
import { ClipSet, Parts, boxGeo, cylGeo, win, diorama, defaultViews, ANCIENT, solid } from './ancient_kit.js';
import { makeMoat } from '../props/ancient_moat.js';

const SAND = 0xcdbb98, SAND_LIGHT = 0xdccba8, LAT = ANCIENT.laterite, ROOF = 0xb8a88a;

export default function buildTemple(P = {}) {
  const clip = new ClipSet();
  const group = new THREE.Group();
  const S = P.stages || {};
  const st = {
    moat: S.moat ?? [0, 0.12], platform: S.platform ?? [0.12, 0.38], towers: S.towers ?? [0.38, 0.6],
    galleries: S.galleries ?? [0.6, 0.82], enclosure: S.enclosure ?? [0.82, 0.92], water: S.water ?? [0.92, 1],
  };
  const lerp = (r, f) => r[0] + (r[1] - r[0]) * f;
  const moatOuter = P.moatOuter ?? [1500, 1300], moatW = P.moatWidth ?? 190;
  const encl = P.enclosure ?? [1025, 800];
  // Levels: [W, D, baseTop y, gallery width]
  const levels = P.levels ?? [[215, 187, 3.5, 9], [115, 100, 10.5, 8], [60, 60, 23.5, 7]];
  const towerTop = P.towerTop ?? 65;
  const courseH = 1.15, blockL = 2.4;

  // Ground: soil slab with the moat hole; the island inside is its own slab (sand fill shows in the cut).
  const hole = new THREE.Path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector2(x * moatOuter[0] / 2, z * moatOuter[1] / 2)));
  group.add(diorama(clip, { w: moatOuter[0] + 300, d: moatOuter[1] + 300, depth: 8, holes: [hole], top: 0x86b85a, soil: ANCIENT.earth }));
  const iw = moatOuter[0] - 2 * moatW, id = moatOuter[1] - 2 * moatW;
  const island = solid(clip, boxGeo(iw, 8, id).translate(0, -8, 0), 0x95c062, 0xe0c58c);
  island.receiveShadow = true; island.castShadow = false;
  group.add(island);
  const moat = makeMoat({ outer: moatOuter, width: moatW, depth: 5, waterDepth: 4, dig: st.moat, line: [st.enclosure[0], st.enclosure[1]],
    fill: st.water, lining: LAT, grass: 0x86b85a }, clip);
  group.add(moat.group);

  const parts = new Parts(clip, { seed: 21 });
  parts.geo('face', boxGeo(), { cap: 0xa88f6a });    // sandstone facing blocks
  parts.geo('core', boxGeo(), { cap: 0xc4502c });    // laterite core / sand fill
  parts.geo('sand', boxGeo(), { cap: 0xf0d79a });    // compacted sand platform
  parts.geo('pillar', boxGeo(), { cap: 0xa88f6a });
  parts.geo('roof', (() => { // corbelled vault seen from outside: a gable prism, local x along the gallery
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.18, 0.75), new THREE.Vector2(0, 1), new THREE.Vector2(-0.18, 0.75)]);
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
  })(), { cap: 0x9c8a6c });
  parts.geo('bud', cylGeo(0.5, 0.5, 1, 8), { cap: 0xa88f6a });
  parts.geo('cone', new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0), { cap: 0xa88f6a });

  // Sand platform under the whole temple (fill from the moat), rising in layers.
  const platW = levels[0][0] + 40, platD = levels[0][1] + 40;
  for (let l = 0; l < 4; l++) {
    const f = l / 4;
    parts.add('sand', { x: 0, y: -2 + l * 0.5, z: 0, sx: platW, sy: 0.5, sz: platD, color: l === 3 ? 0xd9c08e : 0xe8d39f, t0: lerp(st.platform, f * 0.25), t1: lerp(st.platform, f * 0.25 + 0.06), jitter: 0 });
  }
  // Stepped terraces: each level = courses of sandstone facing around a laterite core.
  let prevTop = 0;
  const nLev = levels.length;
  levels.forEach(([W, D, top], li) => {
    const n = Math.max(1, Math.round((top - prevTop) / courseH)), h = (top - prevTop) / n;
    for (let c = 0; c < n; c++) {
      const y = prevTop + c * h, inset = c * 0.35; // slight batter
      const w = W - 2 * inset, d = D - 2 * inset;
      const f = (li + c / n) / nLev;
      const [t0, t1] = [lerp(st.platform, 0.25 + f * 0.75 * 0.92), lerp(st.platform, 0.25 + f * 0.75 * 0.92 + 0.04)];
      parts.add('core', { x: 0, y, z: 0, sx: w - 3, sy: h, sz: d - 3, color: LAT, t0, t1, jitter: 0.03 });
      // facing blocks around the perimeter
      for (const [len, along, off] of [[w, 'x', d / 2], [w, 'x', -d / 2], [d, 'z', w / 2], [d, 'z', -w / 2]]) {
        const nb = Math.max(1, Math.round(len / blockL));
        for (let k = 0; k < nb; k++) {
          const s = -len / 2 + (k + 0.5) * len / nb;
          const bf = k / nb;
          const x = along === 'x' ? s : off - Math.sign(off) * 0.75, z = along === 'x' ? off - Math.sign(off) * 0.75 : s;
          parts.add('face', { x, y, z, sx: along === 'x' ? len / nb * 0.97 : 1.5, sy: h * 0.96, sz: along === 'x' ? 1.5 : len / nb * 0.97,
            color: (c + k) % 2 ? SAND : SAND_LIGHT, t0: t0 + (t1 - t0) * bf * 0.5, t1: t1, mode: 'drop', lift: 2, jitter: 0.06 });
        }
      }
    }
    // Sandstone paving on top of the finished terrace
    {
      const tp = lerp(st.platform, 0.25 + ((li + 1) / nLev) * 0.75 * 0.92 + 0.04);
      parts.add('face', { x: 0, y: top - 0.25, z: 0, sx: W - 2 * (n - 1) * 0.35 - 0.2, sy: 0.3, sz: D - 2 * (n - 1) * 0.35 - 0.2, color: 0xd8c7a3, t0: tp, t1: tp + 0.01, jitter: 0 });
    }
    // Stairs on the four axes
    for (const [ax, sgn] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
      const half = (ax === 'z' ? D : W) / 2, rise = top - prevTop, run = rise * (li === nLev - 1 ? 0.9 : 1.6);
      const steps = Math.max(3, Math.round(rise / 0.6));
      for (let k = 0; k < steps; k++) {
        const dd = half + run * (1 - (k + 1) / steps) + 0.6;
        const x = ax === 'x' ? sgn * dd : 0, z = ax === 'z' ? sgn * dd : 0;
        parts.add('face', { x, y: prevTop, z, sx: ax === 'x' ? run / steps + 0.1 : 7, sy: rise * (k + 1) / steps, sz: ax === 'z' ? run / steps + 0.1 : 7,
          color: SAND_LIGHT, t0: lerp(st.platform, 0.95), t1: lerp(st.platform, 1), jitter: 0.03 });
      }
    }
    prevTop = top;
  });

  // Galleries from the centre outward: outer wall, inner pillars, gabled roof; corner pavilions and axial gopuras.
  levels.slice().reverse().forEach(([W, D, top, gw], ri) => {
    const li = nLev - 1 - ri;
    const wallH = 4.5, f0 = ri / nLev;
    const segs = [];
    for (const [len, along, off] of [[W, 'x', D / 2 - gw / 2 - 0.5], [W, 'x', -(D / 2 - gw / 2 - 0.5)], [D - gw * 2, 'z', W / 2 - gw / 2 - 0.5], [D - gw * 2, 'z', -(W / 2 - gw / 2 - 0.5)]]) {
      const n = Math.max(2, Math.round(len / 4));
      for (let k = 0; k < n; k++) segs.push({ len: len / n, along, s: -len / 2 + (k + 0.5) * len / n, off, k, n });
    }
    segs.forEach(sg => {
      const x = sg.along === 'x' ? sg.s : sg.off, z = sg.along === 'x' ? sg.off : sg.s;
      const out = Math.sign(sg.off), bf = (sg.k / sg.n) * 0.6;
      const t0 = lerp(st.galleries, (f0 + bf / nLev) * 0.95), t1 = t0 + 0.012;
      const ry = sg.along === 'x' ? 0 : Math.PI / 2;
      // outer wall (along the outer edge), inner pillar, roof
      const ow = sg.along === 'x' ? [x, z + out * (gw / 2 - 0.4)] : [x + out * (gw / 2 - 0.4), z];
      parts.add('pillar', { x: ow[0], y: top, z: ow[1], sx: sg.len, sy: wallH, sz: 0.8, ry, color: SAND, t0, t1, mode: 'grow' });
      const ip = sg.along === 'x' ? [x, z - out * (gw / 2 - 0.8)] : [x - out * (gw / 2 - 0.8), z];
      parts.add('pillar', { x: ip[0], y: top, z: ip[1], sx: 0.7, sy: wallH, sz: 0.7, ry, color: SAND_LIGHT, t0, t1, mode: 'grow' });
      parts.add('roof', { x, y: top + wallH, z, sx: sg.len * 1.01, sy: 3.2, sz: gw, ry, color: ROOF, t0: t1, t1: t1 + 0.01, mode: 'drop', lift: 3 });
    });
    // corner pavilions (towers on the first level)
    const cornerT = lerp(st.galleries, (f0 + 0.6 / nLev) * 0.95);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cx = sx * (W / 2 - gw / 2), cz = sz * (D / 2 - gw / 2);
      if (li === nLev - 1) continue; // first level corners are the big towers (below)
      parts.add('pillar', { x: cx, y: top, z: cz, sx: gw + 2, sy: wallH + 1, sz: gw + 2, color: SAND, t0: cornerT, t1: cornerT + 0.01 });
      for (let k = 0; k < 3; k++) parts.add('face', { x: cx, y: top + wallH + 1 + k * 2, z: cz, sx: gw + 1 - k * 2.4, sy: 2, sz: gw + 1 - k * 2.4, color: ROOF, t0: cornerT + 0.01, t1: cornerT + 0.02, mode: 'drop' });
    }
    // gopura on the west axis (+z)
    parts.add('pillar', { x: 0, y: top, z: D / 2 - gw / 2, sx: 16, sy: wallH + 2, sz: gw + 3, color: SAND_LIGHT, t0: cornerT, t1: cornerT + 0.01 });
    parts.add('roof', { x: 0, y: top + wallH + 2, z: D / 2 - gw / 2, sx: 16, sy: 5, sz: gw + 3, color: ROOF, t0: cornerT + 0.01, t1: cornerT + 0.02, mode: 'drop' });
  });

  // Quincunx of lotus-bud towers on the top level: centre + 4 corners. Built tier by tier.
  const [W1, D1, top1, gw1] = levels[nLev - 1];
  const towers = [[0, 0, towerTop - top1, 16], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * (W1 / 2 - gw1 / 2), b * (D1 / 2 - gw1 / 2), (towerTop - top1) * 0.62, 11])];
  towers.forEach(([tx, tz, Ht, base], ti) => {
    const tiers = 10;
    // cella / base block
    const t0 = lerp(st.towers, ti === 0 ? 0 : 0.15 + ti * 0.05);
    const dur = (st.towers[1] - st.towers[0]) * 0.6;
    parts.add('pillar', { x: tx, y: top1, z: tz, sx: base, sy: Ht * 0.22, sz: base, color: SAND, t0, t1: t0 + dur * 0.15, mode: 'grow' });
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers, y = top1 + Ht * (0.22 + 0.62 * f);
      const w = base * (0.98 - 0.62 * Math.pow(f, 1.3));
      const tt = t0 + dur * (0.15 + 0.8 * f);
      parts.add('face', { x: tx, y, z: tz, sx: w, sy: Ht * 0.062, sz: w, color: k % 2 ? SAND : SAND_LIGHT, t0: tt, t1: tt + dur * 0.06, mode: 'drop', lift: 3 });
      parts.add('face', { x: tx, y: y + Ht * 0.055, z: tz, sx: w * 1.08, sy: Ht * 0.012, sz: w * 1.08, color: ROOF, t0: tt, t1: tt + dur * 0.06, mode: 'drop', lift: 3 });
      // redented corners: four small buds on each tier
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.add('bud', { x: tx + a * w * 0.42, y: y + Ht * 0.06, z: tz + b * w * 0.42, sx: w * 0.12, sy: Ht * 0.03, sz: w * 0.12, color: SAND_LIGHT, t0: tt, t1: tt + dur * 0.06, mode: 'pop' });
    }
    const tt = t0 + dur;
    parts.add('cone', { x: tx, y: top1 + Ht * 0.84, z: tz, sx: base * 0.34, sy: Ht * 0.16, sz: base * 0.34, color: SAND, t0: tt - dur * 0.03, t1: tt, mode: 'pop' });
  });

  // Outer laterite enclosure wall, west gopura, causeway with naga balustrade.
  const [EW, ED] = encl, eh = 4.5;
  for (const [len, along, off] of [[EW, 'x', ED / 2], [EW, 'x', -ED / 2], [ED, 'z', EW / 2], [ED, 'z', -EW / 2]]) {
    const n = Math.round(len / 12);
    for (let k = 0; k < n; k++) {
      const s = -len / 2 + (k + 0.5) * len / n;
      if (along === 'x' && off > 0 && Math.abs(s) < 120) continue; // west entrance gallery
      const x = along === 'x' ? s : off, z = along === 'x' ? off : s;
      const t0 = lerp(st.enclosure, (k / n) * 0.7);
      parts.add('core', { x, y: 0, z, sx: along === 'x' ? len / n : 1.6, sy: eh, sz: along === 'x' ? 1.6 : len / n, color: LAT, t0, t1: t0 + 0.01, jitter: 0.05 });
    }
  }
  // west entrance: long gallery with 3 towers
  parts.add('pillar', { x: 0, y: 0, z: ED / 2, sx: 235, sy: 6, sz: 10, color: SAND, t0: lerp(st.enclosure, 0.3), t1: lerp(st.enclosure, 0.5) });
  parts.add('roof', { x: 0, y: 6, z: ED / 2, sx: 235, sy: 4, sz: 10, color: ROOF, t0: lerp(st.enclosure, 0.5), t1: lerp(st.enclosure, 0.6), mode: 'drop' });
  for (const gx of [-40, 0, 40]) for (let k = 0; k < 4; k++) parts.add('face', { x: gx, y: 10 + k * 2.6, z: ED / 2, sx: 14 - k * 3, sy: 2.6, sz: 14 - k * 3, color: SAND_LIGHT, t0: lerp(st.enclosure, 0.6 + k * 0.05), t1: lerp(st.enclosure, 0.65 + k * 0.05), mode: 'drop' });
  // causeway across the moat (west) and inner causeway to the temple
  const cw = 9.5, outerZ = moatOuter[1] / 2, innerZ = levels[0][1] / 2 + 20;
  const causeway = (z0, z1, y, f0, f1) => {
    const n = Math.round(Math.abs(z1 - z0) / 10);
    for (let k = 0; k < n; k++) {
      const z = z0 + (z1 - z0) * (k + 0.5) / n, t0 = lerp(st.enclosure, f0 + (f1 - f0) * k / n);
      parts.add('face', { x: 0, y: y - 2.5, z, sx: cw, sy: 2.5 + 1.5, sz: Math.abs(z1 - z0) / n * 1.01, color: SAND_LIGHT, t0, t1: t0 + 0.005, jitter: 0.03 });
      for (const sx of [-1, 1]) parts.add('bud', { x: sx * (cw / 2 - 0.3), y: y + 1.5, z, sx: 0.5, sy: 0.9, sz: Math.abs(z1 - z0) / n, color: SAND, t0: t0 + 0.005, t1: t0 + 0.01 });
    }
  };
  causeway(outerZ + 5, outerZ - moatW - 5, -0.3, 0, 0.5);
  causeway(ED / 2 - 5, innerZ, 0.3, 0.5, 1);
  parts.build(group);

  const radius = Math.hypot(levels[0][0], levels[0][1]) / 2 + 30;
  const api = {
    group, radius, topY: towerTop,
    addCutMaterials: (...m) => clip.add(...m),
    setProgress(p) { parts.update(p); moat.update({ progress: p }); },
    setCut(c) { clip.setCut(c); },
    stages: [
      { id: 'moat', label: 'Đào hào, đất đắp lên nền', from: st.moat[0], to: st.moat[1] },
      { id: 'platform', label: 'Nền cát, lõi đá ong, ốp sa thạch từng lớp', from: st.platform[0], to: st.platform[1] },
      { id: 'towers', label: 'Năm tháp hình búp sen', from: st.towers[0], to: st.towers[1] },
      { id: 'galleries', label: 'Hành lang từ trong ra ngoài', from: st.galleries[0], to: st.galleries[1] },
      { id: 'enclosure', label: 'Tường bao, cổng và đường đắp qua hào', from: st.enclosure[0], to: st.enclosure[1] },
      { id: 'water', label: 'Dẫn nước vào hào', from: st.water[0], to: st.water[1] },
    ],
    frontier(p) {
      if (p < st.moat[1]) return moat.anchor();
      if (p < st.platform[1]) { const f = win(p, ...st.platform); return new THREE.Vector3(0, top1 * f, levels[0][1] / 2 * (1 - f)); }
      if (p < st.towers[1]) return new THREE.Vector3(0, top1 + (towerTop - top1) * win(p, ...st.towers), 0);
      if (p < st.galleries[1]) { const f = win(p, ...st.galleries); return new THREE.Vector3(0, top1 * (1 - f) + 4, (D1 / 2) + (levels[0][1] / 2 - D1 / 2) * f); }
      if (p < st.enclosure[1]) return new THREE.Vector3(0, 0, ED / 2);
      return new THREE.Vector3(0, 0, outerZ - moatW / 2);
    },
  };
  api.heightAt = p => api.frontier(p).y;
  api.views = defaultViews(radius, towerTop);
  Object.assign(api.views, {
    hero: { preset: 'orbit', center: [0, 18, 0], radius: 330, height: 110, startDeg: 20, sweep: 25 },
    wide: { preset: 'orbit', center: [0, 0, 0], radius: 1250, height: 650, startDeg: 25, sweep: 30 },
    moat: { preset: 'orbit', center: [0, -2, outerZ - moatW / 2], radius: 420, height: 160, startDeg: 30, sweep: 25 },
    causeway: { preset: 'dolly', from: [18, 6, outerZ + 60], to: [10, 9, innerZ + 140], target: [0, 20, 0] },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: 150, cutTo: 0, center: [0, 8, 0], radius: 210, height: 150, startDeg: 62, sweep: 14 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.6, 1.2], fromDist: 140, toDist: 60 },
    aerial: { preset: 'orbit', center: [0, 0, 0], radius: 520, height: 900, startDeg: 200, sweep: 20 },
    approach: { preset: 'dolly', from: [12, 5, innerZ + 260], to: [12, 5, innerZ + 60], target: [0, 30, 0] },
    towerTop: { preset: 'zoomDetail', target: [0, towerTop - 10, 0], dir: [0.7, 0.35, 1], fromDist: 80, toDist: 38 },
    quincunx: { preset: 'orbit', center: [0, top1 + 15, 0], radius: 70, height: 35, startDeg: 45, sweep: 30 },
    stairs: { preset: 'zoomDetail', target: [0, (levels[1][2] + top1) / 2, D1 / 2 + 8], dir: [0.5, 0.25, 1], fromDist: 70, toDist: 32 },
    gallery: { preset: 'dolly', from: [-levels[0][0] / 2 + 10, levels[0][2] + 14, levels[0][1] / 2 + 25], to: [levels[0][0] / 2 - 10, levels[0][2] + 14, levels[0][1] / 2 + 25], target: [0, levels[0][2] + 4, levels[0][1] / 2 - 5] },
    corner: { preset: 'zoomDetail', target: [levels[1][0] / 2 - 4, levels[1][2] + 6, levels[1][1] / 2 - 4], dir: [1, 0.5, 0.7], fromDist: 60, toDist: 28 },
    terrace: { preset: 'zoomDetail', target: [levels[0][0] / 4, 2, levels[0][1] / 2], dir: [0.4, 0.3, 1], fromDist: 40, toDist: 16 },
    court: { preset: 'orbit', center: [0, levels[0][2] + 3, -(levels[0][1] + levels[1][1]) / 4], radius: 30, height: 4, startDeg: 160, sweep: 40, lookUp: 12, fov: 55 },
    enclosure: { preset: 'zoomDetail', target: [0, 6, ED / 2], dir: [0.6, 0.4, 1], fromDist: 160, toDist: 70 },
    moatEdge: { preset: 'dolly', from: [-200, 2, outerZ + 20], to: [200, 2, outerZ + 20], target: [0, -2, outerZ - moatW / 2] },
    back: { preset: 'orbit', center: [0, 15, 0], radius: 300, height: 40, startDeg: 170, sweep: 25 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: 120, cutTo: 0, center: [0, 8, 0], radius: 220, height: 120, startDeg: 20, sweep: 14 },
    section: { preset: 'sectionCut', axis: 'x', cutFrom: 0, cutTo: 0, center: [0, 20, 20], radius: 110, height: 25, startDeg: 80, sweep: 12 },
  });
  api.setProgress(1);
  return api;
}
