// Airport builder: earthworks → runways paved end to end → terminal columns and floors → roof → glass, tower, aircraft.
// Units: model metres × scale (default 0.25, so a 4 km runway is 1 km in the scene and fits the sky dome).
// roof: 'lotus' (petal shells, e.g. Long Thành) | 'box' (flat roof with a wide overhang, e.g. BER).
import * as THREE from 'three';
import { addSectionCaps } from '../kit/section.js';
import { PALETTE } from '../kit/materials.js';
import { rng } from '../kit/noise.js';

const smooth = (a, b, x) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
const STAGES = [
  { id: 'site', label: 'San lấp mặt bằng', from: 0, to: 0.12 },
  { id: 'runway', label: 'Làm đường băng', from: 0.12, to: 0.4 },
  { id: 'structure', label: 'Cột và sàn nhà ga', from: 0.4, to: 0.65 },
  { id: 'roof', label: 'Lợp mái', from: 0.65, to: 0.85 },
  { id: 'fitout', label: 'Kính, tháp điều khiển, máy bay', from: 0.85, to: 1 },
];

function mats(clip) {
  const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, clippingPlanes: clip, ...o });
  return {
    dirt: m(0xb07a4a), pad: m(0xb4b6b3), asphalt: m(0x4a4f57), paint: m(0xffffff, { roughness: 0.6 }),
    concrete: m(PALETTE.concrete), slab: m(0xe7e3da), cut: m(0xff9a3c), roof: m(0xf6f3ec, { roughness: 0.5, side: THREE.DoubleSide }),
    roofIn: m(0xd2a06a, { side: THREE.DoubleSide }), glass: m(PALETTE.glass, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.75 }),
    steel: m(PALETTE.steel, { metalness: 0.3 }), plane: m(0xffffff, { roughness: 0.45 }), tail: m(0x1f6fd1), grass: m(0x8cc068),
  };
}

function inst(geo, material, n) {
  const m = new THREE.InstancedMesh(geo, material, n);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function aircraft(M) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 30, 12), M.plane);
  body.rotation.z = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), M.plane);
  nose.position.x = 15;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 32), M.plane);
  wing.position.set(1, -0.6, 0);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.4), M.tail);
  tailFin.position.set(-13, 3, 0);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 11), M.plane);
  stab.position.set(-13.5, 0.6, 0);
  for (const o of [body, nose, wing, tailFin, stab]) { o.castShadow = true; g.add(o); }
  return g;
}

export default function buildAirport(params = {}) {
  const P = {
    scale: 0.25, runways: [{ z: -1100, length: 4000, width: 75 }, { z: 1100, length: 4000, width: 75 }],
    terminal: { length: 1100, depth: 260, floors: 3, floorH: 9, roof: 'lotus', petals: 8, piers: 4, pierLength: 320 },
    tower: { x: 0, z: 650, height: 90 }, planes: 14, seed: 4, ...params,
  };
  const s = P.scale, T = P.terminal;
  const group = new THREE.Group();
  const clip = [];
  const M = mats(clip);
  const rand = rng(P.seed);
  const L = Math.max(...P.runways.map(r => r.length)) * s;
  const spanZ = Math.max(...P.runways.map(r => Math.abs(r.z))) * s + 150;

  // Site: dirt pad that turns to levelled ground, then the apron.
  const site = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.15, spanZ * 2.2), M.dirt);
  site.rotation.x = -Math.PI / 2; site.position.y = 0.05; site.receiveShadow = true;
  const green = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.15, spanZ * 2.2), M.grass);
  green.rotation.x = -Math.PI / 2; green.position.y = 0.06; green.receiveShadow = true;
  const apron = new THREE.Mesh(new THREE.BoxGeometry((T.length + 200) * s, 0.4, (T.depth + T.pierLength * 1.2 + 120) * s), M.pad);
  apron.position.set(0, 0.2, 0); apron.receiveShadow = true;
  group.add(site, green, apron);

  // Runways: earth strip, asphalt that is paved from one end to the other, then centre-line dashes.
  const runways = P.runways.map(r => {
    const len = r.length * s, w = r.width * s;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, w * 1.6), M.dirt);
    bed.position.set(0, 0.15, r.z * s);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, w), M.asphalt);
    top.receiveShadow = true;
    const dashes = inst(new THREE.BoxGeometry(30 * s, 0.1, 1.2 * s * 4), M.paint, Math.floor(len / (60 * s)));
    for (let i = 0; i < dashes.count; i++)
      dashes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-len / 2 + (i + 0.5) * 60 * s, 0.56, r.z * s));
    group.add(bed, top, dashes);
    return { r, len, w, bed, top, dashes };
  });

  // Terminal: column grid, floor slabs, roof, glass walls, piers.
  const TL = T.length * s, TD = T.depth * s, FH = T.floorH * s * 1.6;
  const H = T.floors * FH;
  const cols = [];
  for (let x = -TL / 2 + 6; x <= TL / 2 - 6; x += 18) for (let z = -TD / 2 + 6; z <= TD / 2 - 6; z += 18) cols.push([x, z]);
  for (let k = 0; k < T.piers; k++) {
    const px = -TL / 2 + ((k + 0.5) / T.piers) * TL;
    for (let d = TD / 2 + 8; d < TD / 2 + T.pierLength * s; d += 18) cols.push([px - 6, d, true], [px + 6, d, true]);
  }
  const colMesh = inst(new THREE.BoxGeometry(1.6, 1, 1.6), M.concrete, cols.length);
  const slabs = [];
  for (let f = 1; f <= T.floors; f++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(TL, 0.8, TD), M.slab);
    slab.position.y = f * FH; slab.castShadow = slab.receiveShadow = true;
    group.add(slab); slabs.push(slab);
  }
  const piers = [];
  for (let k = 0; k < T.piers; k++) {
    const px = -TL / 2 + ((k + 0.5) / T.piers) * TL, pl = T.pierLength * s;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(22, FH * 1.3, pl), M.slab);
    pier.position.set(px, FH * 0.65, TD / 2 + pl / 2); pier.castShadow = pier.receiveShadow = true;
    group.add(pier); piers.push(pier);
  }
  group.add(colMesh);

  const roof = new THREE.Group();
  const roofParts = [];
  if (T.roof === 'lotus') {
    // Petal shells along the terminal: each a stretched half-dome, tilted outwards like an opening flower.
    const n = T.petals, pw = TL / n;
    for (let k = 0; k < n; k++) {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.roof);
      shell.scale.set(pw * 0.62, H * 0.9, TD * 0.62);
      shell.position.set(-TL / 2 + (k + 0.5) * pw, H, 0);
      shell.rotation.z = (k - (n - 1) / 2) * -0.05;
      shell.castShadow = true;
      roof.add(shell); roofParts.push(shell);
    }
  } else {
    const n = 10;
    for (let k = 0; k < n; k++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(TL * 1.12 / n, 2.2, TD * 1.35), M.roof);
      panel.position.set(-TL * 0.56 + (k + 0.5) * TL * 1.12 / n, H + 4, 0);
      panel.castShadow = true;
      roof.add(panel); roofParts.push(panel);
    }
  }
  group.add(roof);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(TL - 1, H, TD - 1), M.glass);
  glass.position.y = H / 2;
  group.add(glass);

  // Control tower: shaft rises, then the cab.
  const tw = P.tower, th = tw.height * s * 1.6;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 1, 16), M.concrete);
  shaft.position.set(tw.x * s, 0, tw.z * s); shaft.castShadow = true;
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8, 6, 7, 16), M.glass);
  cab.position.set(tw.x * s, th + 3.5, tw.z * s);
  group.add(shaft, cab);

  // Aircraft at the piers and on the apron.
  const planes = [];
  for (let i = 0; i < P.planes; i++) {
    const a = aircraft(M);
    const k = i % T.piers, side = i % 2 ? 1 : -1;
    const px = -TL / 2 + ((k + 0.5) / T.piers) * TL;
    const along = TD / 2 + 30 + Math.floor(i / (T.piers * 2)) * 60 + rand() * 8;
    a.position.set(px + side * 34, 3.2, Math.min(along, TD / 2 + T.pierLength * s - 10));
    a.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(a); planes.push(a);
  }

  const m4 = new THREE.Matrix4();
  let cutKey = null;
  M.cap = addSectionCaps(group, clip);
  const api = {
    group, radius: Math.max(L, spanZ * 2) * 0.55, topY: Math.max(th, H * 1.6),
    stages: STAGES,
    setProgress(pr) {
      const st = Object.fromEntries(STAGES.map(x => [x.id, smooth(x.from, x.to, pr)]));
      green.visible = st.site < 0.5 || st.fitout > 0.3;  // fields before works, grass again once landscaped
      site.visible = !green.visible;
      apron.visible = st.site >= 1;
      apron.scale.set(1, 1, Math.max(0.001, smooth(0.5, 1, st.site)));
      for (const rw of runways) {
        rw.bed.scale.x = Math.max(0.001, smooth(0, 0.35, st.runway));
        const pave = smooth(0.25, 0.9, st.runway);
        rw.top.visible = pave > 0;
        rw.top.scale.set(rw.len * Math.max(pave, 0.001), 1, 1);
        rw.top.position.set(-rw.len / 2 + rw.len * pave / 2, 0.3, rw.r.z * s);
        rw.dashes.visible = st.runway >= 1;
      }
      // Columns rise in waves from one end of the terminal to the other, then the slabs follow.
      cols.forEach(([x, z, pier], i) => {
        const order = (x + TL / 2) / TL;
        const h = (pier ? FH * 1.3 : H) * smooth(order * 0.6, order * 0.6 + 0.4, st.structure);
        m4.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, Math.max(h, 0.001), 1));
        colMesh.setMatrixAt(i, m4);
      });
      colMesh.instanceMatrix.needsUpdate = true;
      slabs.forEach((sl, f) => { const v = smooth(0.35 + f * 0.2, 0.55 + f * 0.2, st.structure); sl.visible = v > 0; sl.scale.x = Math.max(v, 0.001); });
      piers.forEach((pi, k) => { const v = smooth(0.6 + k * 0.08, 0.8 + k * 0.05, st.structure); pi.visible = v > 0; pi.scale.z = Math.max(v, 0.001); });
      roofParts.forEach((r, k) => { const v = smooth(k / roofParts.length * 0.8, k / roofParts.length * 0.8 + 0.2, st.roof); r.visible = v > 0; r.scale.y = r.userData.sy ??= r.scale.y; r.scale.y = r.userData.sy * Math.max(v, 0.001); });
      glass.visible = st.fitout > 0.2;
      const sh = th * smooth(0, 0.6, st.structure + st.roof * 0.5);
      shaft.scale.y = Math.max(sh, 0.001); shaft.position.y = sh / 2;
      cab.visible = st.fitout > 0.4;
      planes.forEach((a, i) => { a.visible = st.fitout > 0.55 + (i / planes.length) * 0.4; });
      api._pr = pr;
    },
    frontier(pr) {
      const st = Object.fromEntries(STAGES.map(x => [x.id, smooth(x.from, x.to, pr)]));
      if (pr < 0.4) { const rw = runways[0]; return new THREE.Vector3(-rw.len / 2 + rw.len * smooth(0.25, 0.9, st.runway), 1, rw.r.z * s); }
      if (pr < 0.65) return new THREE.Vector3(-TL / 2 + TL * st.structure, H * 0.6, 0);
      return new THREE.Vector3(-TL / 2 + TL * st.roof, H * 1.2, 0);
    },
    heightAt: pr => H * smooth(0.4, 0.85, pr) * 1.5,
    setCut(c) { // c = { axis: 'x'|'z', offset }: everything beyond offset is hidden; null = off
      const key = c ? c.axis + c.offset : null;
      if (key === cutKey) return;
      cutKey = key;
      clip.length = 0;
      if (c) clip.push(new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset));
      for (const m of Object.values(M)) { m.clippingPlanes = clip.length ? clip : null; m.needsUpdate = true; }
    },
  };
  const R = api.radius;
  api.views = {
    hero: { preset: 'orbit', center: [0, H * 0.6, TD * 0.3], radius: TL * 0.9, height: H * 3, startDeg: 25, sweep: 25 },
    wide: { preset: 'orbit', center: [0, 0, 0], radius: R * 1.5, height: R * 0.8, startDeg: 110, sweep: 30 },
    low: { preset: 'orbit', center: [0, H * 0.8, 0], radius: TL * 0.7, height: 6, startDeg: 200, sweep: 20, lookUp: H * 0.5 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: R * 0.25, height: R * 1.25, startDeg: 0, sweep: 20 },
    runway: { preset: 'dolly', from: [-L * 0.5, 9, runways[0].r.z * s + 28], to: [L * 0.15, 9, runways[0].r.z * s + 28],
      target: [-L * 0.3, 0, runways[0].r.z * s], targetEnd: [L * 0.35, 0, runways[0].r.z * s] },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: TL * 0.6, cutTo: 0, center: [0, H * 0.6, 0], radius: TL * 0.75, height: H * 2.2, startDeg: 60, sweep: 14 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.6, 0.7, 1], fromDist: 260, toDist: 110 },
    // Đợt 2: thêm góc khác hẳn nhau.
    landside: { preset: 'orbit', center: [0, H * 0.7, -TD / 2], radius: TD * 1.6 + 60, height: 14, startDeg: 160, sweep: 30, lookUp: 0, fov: 45 },
    airside: { preset: 'orbit', center: [0, 8, TD / 2 + T.pierLength * s * 0.6], radius: 150, height: 10, startDeg: 20, sweep: 30, fov: 50 },
    pier: { preset: 'dolly', from: [-TL / 2 + TL / T.piers * 0.5 - 60, 18, TD / 2 + T.pierLength * s + 40], to: [-TL / 2 + TL / T.piers * 0.5 - 50, 12, TD / 2 + 30],
      target: [-TL / 2 + TL / T.piers * 0.5, 4, TD / 2 + T.pierLength * s * 0.5], targetEnd: [-TL / 2 + TL / T.piers * 0.5 + 30, 6, TD / 2], fov: 50 },
    roofClose: { preset: 'orbit', center: [-TL * 0.25, H, 0], radius: TD * 0.9, height: H * 0.8, startDeg: 300, sweep: 25, fov: 48 },
    underRoof: { preset: 'dolly', from: [-TL * 0.4, H * 0.55, -TD * 0.35], to: [TL * 0.1, H * 0.6, -TD * 0.3], target: [-TL * 0.2, H * 0.8, TD * 0.3], targetEnd: [TL * 0.3, H * 0.8, TD * 0.3], fov: 60 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: TD * 0.6, cutTo: 0, center: [0, H * 0.5, 0], radius: TD * 1.5 + 40, height: H * 1.2, startDeg: 15, sweep: 14 },
    towerClose: { preset: 'orbit', center: [tw.x * s, th * 0.6, tw.z * s], radius: th * 1.8 + 30, height: th * 0.2, startDeg: 220, sweep: 30, fov: 45 },
    runwayLow: { preset: 'dolly', from: [-L * 0.45, 3, runways.at(-1).r.z * s - 12], to: [L * 0.1, 3, runways.at(-1).r.z * s - 12],
      target: [-L * 0.2, 0, runways.at(-1).r.z * s], targetEnd: [L * 0.4, 0, runways.at(-1).r.z * s], fov: 45 },
    runwayCut: { preset: 'sectionCut', axis: 'x', cutFrom: 1, cutTo: 0, center: [0, 0, runways[0].r.z * s], radius: 70, height: 14, startDeg: 80, sweep: 16, fov: 45 },
    aerial: { preset: 'orbit', center: [0, 0, 0], radius: R * 0.9, height: R * 1.4, startDeg: 230, sweep: 20, fov: 45 },
    profile: { preset: 'orbit', center: [0, H * 0.6, 0], radius: R * 1.3, height: -H * 0.3, startDeg: 180, sweep: 4, fov: 24 },
    earth: { preset: 'orbit', center: [L * 0.2, 0, 0], radius: R * 0.35, height: 22, startDeg: 300, sweep: 25, lookUp: 10, fov: 50 },
    gate: { preset: 'orbit', center: [TL * 0.25, 6, TD / 2 + 40], radius: 70, height: 6, startDeg: 330, sweep: 25, fov: 50 },
  };
  api.setProgress(1);
  return api;
}
