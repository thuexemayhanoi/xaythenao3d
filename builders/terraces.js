// Mountain-ridge terraces with stone houses on top (Machu Picchu type).
// The ridge is a stepped elliptical mound: the front faces carry agricultural terraces (andenes), the back is the
// natural slope; the urban sector sits on the summit plateau over a deep drainage fill.
//
// Machu Picchu (c. 1450, Pachacuti): ~60% of the construction is below ground (foundations, drainage of crushed
// granite); terraces have a retaining wall of fitted granite and a fill of large stones, then gravel, then sand,
// then topsoil (good drainage in ~2,000 mm/yr of rain); ~129 drainage channels; ~200 structures; granite quarried
// on the site; ashlar walls fitted without mortar; ichu-grass thatched roofs on timber frames.
// Sources: Wright & Valencia Zegarra, "Machu Picchu: A Civil Engineering Marvel" (ASCE 2000); UNESCO WHC 274;
// Britannica "Machu Picchu".
// Real terraces follow contours over ~4.9 ha; here they are regular elliptical arcs (stylised).
import * as THREE from 'three';
import { ClipSet, Parts, solid, boxGeo, defaultViews, win, ANCIENT, rng } from './ancient_kit.js';

export default function buildTerraces(P = {}) {
  const clip = new ClipSet();
  const group = new THREE.Group();
  const N = P.terraces ?? 12, h = P.step ?? 3.5, ratio = P.ratio ?? 1.5;
  const Rp = P.plateauR ?? 50, run = P.run ?? 4;           // plateau radius (short axis), terrace depth
  const H = N * h, R0 = Rp + N * run;
  const span = THREE.MathUtils.degToRad(P.arcDeg ?? 210);     // terraced sector, centred on +z
  const st = { foundation: [0, 0.22], terraces: [0.22, 0.62], buildings: [0.62, 0.86], roofs: [0.86, 1], ...(P.stages || {}) };
  const lerp = (r, f) => r[0] + (r[1] - r[0]) * f;
  const granite = ANCIENT.granite, rock = 0x8f8a7c;
  const rand = rng(P.seed ?? 3);

  // Natural slope core (back side) and plateau: a lathe scaled into an ellipse.
  // Core: double-sided, back faces (seen only through a section cut) painted as rock instead of grass.
  const coreMat = clip.mat(0x7fa85a, { side: THREE.DoubleSide });
  coreMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( gl_FrontFacing ? diffuse : vec3(0.6, 0.5, 0.4), opacity );').replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = gl_FrontFacing ? emissive : vec3(0.42, 0.33, 0.24);'); };
  coreMat.customProgramCacheKey = () => 'terraceCore';
  const core = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.3), new THREE.Vector2(R0 + 6, 0.3), new THREE.Vector2(Rp, H), new THREE.Vector2(0, H)], 64).scale(ratio, 1, 1), coreMat);
  core.castShadow = core.receiveShadow = true;
  group.add(core);

  const parts = new Parts(clip, { seed: 7 });
  // sector of an elliptical slab; unit radius, bottom origin
  const sector = new THREE.CylinderGeometry(1, 1, 1, 56, 1, false, Math.PI / 2 - span / 2 + Math.PI / 2 - Math.PI / 2, span).translate(0, 0.5, 0);
  // CylinderGeometry theta is measured from +z toward +x... centre the sector on +z:
  sector.rotateY(-span / 2);
  void sector;
  const LAYER_CAP = { stones: 0x6f6a62, gravel: 0xa9a197, sandL: 0xe6cf97, soil: 0x6b4428 };
  // annular sector, outer radius 1, inner radius fi, bottom origin; lathe phi 0 = +z
  const ringGeo = fi => new THREE.LatheGeometry([new THREE.Vector2(fi, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(fi, 1), new THREE.Vector2(fi, 0)], 48, -span / 2, span);
  parts.geo('wall', boxGeo(), { cap: 0x9e988d });
  parts.geo('drain', boxGeo(), { cap: 0x8c8780 });
  parts.geo('house', boxGeo(), { cap: 0x9e988d });
  parts.geo('roof', (() => { const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })(), { cap: 0xb8913f });

  // Foundation: deep drainage fill of crushed granite under the plateau, then levelled.
  for (let l = 0; l < 5; l++) {
    const t0 = lerp(st.foundation, l / 5), t1 = lerp(st.foundation, (l + 1) / 5);
    const m = { x: 0, y: H - 9 + l * 1.8, z: 0, sx: Rp * ratio * 1.6, sy: 1.8, sz: Rp * 1.6, color: l === 4 ? 0x9cc46a : l % 2 ? 0xb0aaa0 : 0x9d978d, t0, t1, mode: 'grow', jitter: 0 };
    parts.add('drain', m);
  }
  // Terraces, bottom up. Each: retaining wall courses on the outer arc, then fill: stones, gravel, sand, topsoil.
  const layers = [['stones', 1.2, 0x7d776e], ['gravel', 0.8, 0xb5ada2], ['sandL', 0.5, 0xe8d29c], ['soil', 0.5, 0x88c158]];
  for (let k = 0; k < N; k++) {
    const y0 = k * h, rb = Rp + (N - k) * run;      // outer short radius of terrace k
    const T0 = lerp(st.terraces, k / N), T1 = lerp(st.terraces, (k + 1) / N), dT = T1 - T0;
    // wall courses: granite blocks along the arc
    const courses = 2;
    const arcN = Math.max(10, Math.round(span * rb * 1.3 / 4.2));
    for (let c = 0; c < courses; c++) for (let j = 0; j < arcN; j++) {
      const a = -span / 2 + (j + 0.5) / arcN * span;
      const x = Math.sin(a) * rb * ratio, z = Math.cos(a) * rb;
      const tx = Math.cos(a) * rb * ratio, tz = -Math.sin(a) * rb;   // tangent
      const ry = Math.atan2(-tz, tx), len = Math.hypot(tx, tz) * span / arcN;
      const t0 = T0 + dT * (0.45 * (c + j / arcN) / courses);
      parts.add('wall', { x, y: y0 + c * h / courses, z, sx: len * 0.98, sy: h / courses * 0.96, sz: 1.1, ry, color: (j + c) % 3 ? granite : 0xa8a398, t0, t1: t0 + dT * 0.08, mode: 'drop', lift: 1.5, jitter: 0.08 });
    }
    let y = y0;
    // Each terrace's fill is a band only as wide as the step (plus a little under the next wall): full disks stacked
    // twelve deep cost a lot of overdraw on the CPU renderer. One ring geometry per terrace, shared by its 4 layers.
    const fi = Math.max(0, 1 - (run + 2.5) / (rb - 0.6));
    const ringKey = `ring${k}`;
    layers.forEach(([key], li) => {
      if (!parts.geos[`${key}${k}`]) parts.geo(`${key}${k}`, ringGeo(fi), { cap: LAYER_CAP[key] });
      void li;
    });
    void ringKey;
    layers.forEach(([key, th, color], li) => {
      const t0 = T0 + dT * (0.45 + li * 0.13);
      parts.add(`${key}${k}`, { x: 0, y, z: 0, sx: (rb - 0.6) * ratio, sy: th, sz: rb - 0.6, color, t0, t1: t0 + dT * 0.12, mode: 'grow', jitter: 0 });
      y += th;
    });
  }
  // Urban sector: houses (walls rise course by course), then timber frames and thatch.
  const houses = [];
  const nx = P.housesX ?? 7, nz = P.housesZ ?? 4;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (i === 3 && (j === 1 || j === 2)) continue; // central plaza
    const x = (i - (nx - 1) / 2) * 13 + (rand() - 0.5) * 2, z = (j - (nz - 1) / 2) * 13 + (rand() - 0.5) * 2;
    houses.push([x, z, rand() > 0.5 ? 0 : Math.PI / 2]);
  }
  houses.forEach(([x, z, ry], k) => {
    const f = k / houses.length, w = 6, d = 8, wh = 3.2;
    const bt = lerp(st.buildings, f * 0.75), bd = (st.buildings[1] - st.buildings[0]) * 0.25;
    const c = Math.cos(ry), s = Math.sin(ry);
    const P2 = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const [lx, lz, sx, sz] of [[0, d / 2, w, 0.7], [0, -d / 2, w, 0.7], [w / 2, 0, 0.7, d], [-w / 2, 0, 0.7, d]]) {
      const [px, pz] = P2(lx, lz);
      for (let cc = 0; cc < 4; cc++) parts.add('house', { x: px, y: H + cc * wh / 4, z: pz, sx, sy: wh / 4 * 0.97, sz, ry, color: cc % 2 ? granite : 0xbfbab0, t0: bt + bd * cc / 4, t1: bt + bd * (cc + 1) / 4, mode: 'drop', lift: 1.2, jitter: 0.06 });
    }
    // gables + roof
    for (const sgn of [-1, 1]) { const [px, pz] = P2(0, sgn * d / 2); parts.add('house', { x: px, y: H + wh, z: pz, sx: w * 0.55, sy: 2.4, sz: 0.7, ry, color: 0xb1aca2, t0: bt + bd, t1: bt + bd * 1.2 }); }
    const rt = lerp(st.roofs, f * 0.8);
    parts.add('roof', { x, y: H + wh - 0.2, z, sx: w + 1.4, sy: 3.6, sz: d + 1.2, ry, color: 0x8a5a2b, t0: rt, t1: rt + 0.01, mode: 'pop' }); // timber frame
    parts.add('roof', { x, y: H + wh - 0.1, z, sx: w + 1.8, sy: 3.9, sz: d + 1.6, ry, color: ANCIENT.thatch, t0: rt + 0.015, t1: rt + 0.03, mode: 'drop', lift: 2 });
  });
  // Temple of the Sun (round tower) at one end of the plateau
  parts.geo('tower', new THREE.CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0), { cap: 0x9e988d });
  for (let cc = 0; cc < 5; cc++) { const t0 = lerp(st.buildings, 0.75 + cc * 0.04); parts.add('tower', { x: -Rp * ratio * 0.7, y: H + cc * 1.2, z: 8, sx: 6, sy: 1.18, sz: 6, color: 0xd5d0c5, t0, t1: t0 + 0.02, mode: 'drop' }); }
  parts.build(group);

  const radius = R0 * ratio * 0.75;
  const api = {
    group, radius, topY: H + 8,
    addCutMaterials: (...m) => clip.add(...m),
    setProgress(p) { parts.update(p); },
    setCut(c) { clip.setCut(c); },
    stages: [
      { id: 'foundation', label: 'Nền móng và lớp thoát nước dưới đất (~60% công trình)', from: st.foundation[0], to: st.foundation[1] },
      { id: 'terraces', label: 'Ruộng bậc thang: tường chắn rồi đá, sỏi, cát, đất mặt', from: st.terraces[0], to: st.terraces[1] },
      { id: 'buildings', label: 'Tường nhà đá ghép khít không vữa', from: st.buildings[0], to: st.buildings[1] },
      { id: 'roofs', label: 'Khung gỗ và mái tranh', from: st.roofs[0], to: st.roofs[1] },
    ],
    frontier(p) {
      if (p < st.terraces[0]) return new THREE.Vector3(0, H, 0);
      if (p < st.terraces[1]) { const f = win(p, ...st.terraces), k = Math.min(N - 1, Math.floor(f * N)); return new THREE.Vector3(0, k * h + h, Rp + (N - k) * run); }
      return new THREE.Vector3(0, H + 3, 0);
    },
  };
  api.heightAt = p => api.frontier(p).y;
  api.views = defaultViews(radius, H);
  Object.assign(api.views, {
    hero: { preset: 'orbit', center: [0, H * 0.6, 0], radius: R0 * 2.2, height: H * 1.8, startDeg: 15, sweep: 25 },
    wide: { preset: 'orbit', center: [0, H * 0.5, 0], radius: R0 * 4.2, height: H * 3.2, startDeg: 40, sweep: 35 },
    city: { preset: 'orbit', center: [0, H + 2, 0], radius: 70, height: 38, startDeg: 30, sweep: 30 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: R0 * ratio, cutTo: 0, center: [0, H * 0.5, R0 * 0.3], radius: R0 * 1.6, height: H * 1.1, startDeg: 62, sweep: 12 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.6, 0.6, 1], fromDist: 60, toDist: 24 },
    aerial: { preset: 'orbit', center: [0, H * 0.5, 0], radius: R0 * 1.2, height: H * 6, startDeg: 200, sweep: 25 },
    below: { preset: 'orbit', center: [0, H * 0.5, R0 * 0.6], radius: R0 * 0.9, height: -H * 0.4, startDeg: 10, sweep: 20, lookUp: H * 0.3, fov: 50 },
    steps: { preset: 'dolly', from: [-R0 * 0.9, h * 6 + 2, R0 * 0.55], to: [R0 * 0.9, h * 6 + 2, R0 * 0.55], target: [0, h * 5, Rp + N * run * 0.4] },
    wallClose: { preset: 'zoomDetail', target: [8, h * 3 + 1.5, Rp + (N - 3) * run], dir: [0.3, 0.15, 1], fromDist: 22, toDist: 9 },
    side: { preset: 'orbit', center: [0, H * 0.4, 0], radius: R0 * 2.2, height: H * 0.4, startDeg: 90, sweep: 20 },
    plaza: { preset: 'orbit', center: [0, H + 1.7, 0], radius: 8, height: 0.5, startDeg: 0, sweep: 50, fov: 60 },
    house: { preset: 'zoomDetail', target: [13, H + 3, 6.5], dir: [0.6, 0.4, 1], fromDist: 26, toDist: 12 },
    sunTemple: { preset: 'zoomDetail', target: [-Rp * ratio * 0.7, H + 3, 8], dir: [-0.5, 0.45, 1], fromDist: 34, toDist: 16 },
    rooftops: { preset: 'dolly', from: [-50, H + 14, 30], to: [50, H + 14, 30], target: [0, H + 2, 0] },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: R0, cutTo: R0 * 0.25, center: [0, H * 0.5, 0], radius: R0 * 2.2, height: H * 1.2, startDeg: 15, sweep: 12 },
    layers: { preset: 'sectionCut', axis: 'x', cutFrom: 0, cutTo: 0, center: [0, h * 4, Rp + (N - 4) * run], radius: 40, height: 6, startDeg: 85, sweep: 10 },
    drainCut: { preset: 'sectionCut', axis: 'x', cutFrom: 0, cutTo: 0, center: [0, H - 5, 0], radius: 60, height: 12, startDeg: 80, sweep: 12 },
  });
  api.setProgress(1);
  return api;
}
