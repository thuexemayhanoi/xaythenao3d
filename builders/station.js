// Space station builder (ISS-like): modules and truss segments arrive one by one in launch order and dock;
// solar array wings unfold after their truss segment is in place. Earth is a big sphere below, lit by the sun.
// Units: metres (ISS ≈ 109 m truss, ≈ 73 m pressurised length). Pieces are listed in params.pieces in assembly order.
import * as THREE from 'three';
import { addSectionCaps } from '../kit/section.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeEarth } from '../props/tower_space.js';

const smooth = (a, b, x) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);

// Default: a simplified ISS. Each piece: {id, kind: 'module'|'truss'|'array'|'radiator'|'node', pos, len, r?, axis}
const ISS = [
  { id: 'zarya', label: 'Zarya (1998)', kind: 'module', pos: [0, 0, -14], len: 12.6, r: 2.05, axis: 'z', color: 0xe9e4d6, wings: 10.7 },
  { id: 'unity', label: 'Unity (1998)', kind: 'node', pos: [0, 0, -4], len: 5.5, r: 2.3, axis: 'z' },
  { id: 'zvezda', label: 'Zvezda (2000)', kind: 'module', pos: [0, 0, -27], len: 13.1, r: 2.1, axis: 'z', color: 0xe9e4d6, wings: 14.8 },
  { id: 'z1', label: 'Giàn Z1', kind: 'truss', pos: [0, 4.5, -4], len: 5, axis: 'x' },
  { id: 'p6', label: 'Cánh pin P6', kind: 'array', pos: [0, 14, -4], len: 34, axis: 'z' },
  { id: 'destiny', label: 'Destiny (2001)', kind: 'module', pos: [0, 0, 6], len: 8.5, r: 2.15, axis: 'z' },
  { id: 's0', label: 'Giàn S0', kind: 'truss', pos: [0, 4.6, 6], len: 13, axis: 'x' },
  { id: 's1', label: 'Giàn S1', kind: 'truss', pos: [13.5, 4.6, 6], len: 14, axis: 'x' },
  { id: 'p1', label: 'Giàn P1', kind: 'truss', pos: [-13.5, 4.6, 6], len: 14, axis: 'x' },
  { id: 'harmony', label: 'Harmony (2007)', kind: 'node', pos: [0, 0, 13], len: 7.2, r: 2.2, axis: 'z' },
  { id: 'columbus', label: 'Columbus (2008)', kind: 'module', pos: [6, 0, 13], len: 7, r: 2.2, axis: 'x' },
  { id: 'kibo', label: 'Kibo (2008)', kind: 'module', pos: [-7.5, 0, 13], len: 11.2, r: 2.2, axis: 'x' },
  { id: 's3', label: 'Giàn S3/S4', kind: 'truss', pos: [33, 4.6, 6], len: 26, axis: 'x' },
  { id: 'p3', label: 'Giàn P3/P4', kind: 'truss', pos: [-33, 4.6, 6], len: 26, axis: 'x' },
  { id: 'arr_s4', label: 'Cánh pin S4', kind: 'array', pos: [42, 4.6, 6], len: 34, axis: 'z' },
  { id: 'arr_p4', label: 'Cánh pin P4', kind: 'array', pos: [-42, 4.6, 6], len: 34, axis: 'z' },
  { id: 's6', label: 'Giàn S5/S6', kind: 'truss', pos: [54, 4.6, 6], len: 16, axis: 'x' },
  { id: 'p6b', label: 'Giàn P5/P6', kind: 'truss', pos: [-54, 4.6, 6], len: 16, axis: 'x' },
  { id: 'arr_s6', label: 'Cánh pin S6', kind: 'array', pos: [58, 4.6, 6], len: 34, axis: 'z' },
  { id: 'arr_p6', label: 'Cánh pin P6 (dời)', kind: 'array', pos: [-58, 4.6, 6], len: 34, axis: 'z' },
  { id: 'rad_s', label: 'Tấm tản nhiệt', kind: 'radiator', pos: [20, 4.6, 6], len: 22, axis: 'z' },
  { id: 'rad_p', label: 'Tấm tản nhiệt', kind: 'radiator', pos: [-20, 4.6, 6], len: 22, axis: 'z' },
  { id: 'tranquility', label: 'Tranquility (2010)', kind: 'node', pos: [0, -5.5, -4], len: 6.7, r: 2.2, axis: 'y' },
  { id: 'cupola', label: 'Cupola (2010)', kind: 'node', pos: [0, -10, -4], len: 1.5, r: 1.5, axis: 'y', color: 0x9fd4f2 },
];

function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
}
// solar cells: dark blue cells in a gold grid; radiator: white panel with ribs; MLI blanket: quilted beige patches
const cellTex = () => tex(256, 512, (g, w, h) => { g.fillStyle = '#c9a646'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#183a86' : '#1d4596'; g.fillRect(x * 64 + 3, y * 32 + 2, 58, 28); } });
const radTex = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9cdd2'; for (let i = 0; i < 12; i++) g.fillRect(0, i * 21 + 8, w, 4); });
const mliTex = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#ece6d6'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = ['#e6dfcc', '#f1ecdf', '#e9e3d2', '#dfd8c4'][(x * 3 + y) % 4]; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } g.strokeStyle = '#b9b19c'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, 4, 3);
function materials(clip) {
  const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, clippingPlanes: clip, ...o });
  return {
    module: m(0xffffff, { map: mliTex() }), node: m(0xe4e8ec, { map: mliTex() }), rail: m(0xd9a520, { metalness: 0.4 }), port: m(0x8d9298, { metalness: 0.5 }), rack: m(0xe8eaec, { emissive: 0x9aa0a6, emissiveIntensity: 0.45 }), rackDark: m(0x5b6470, { emissive: 0x3a4250, emissiveIntensity: 0.5 }), crewLight: m(0xfff2cc, { emissive: 0xffe0a0, emissiveIntensity: 0.6 }), inside: m(0xd9dde1, { side: THREE.BackSide, emissive: 0x8a9096, emissiveIntensity: 0.55 }), endPlate: m(0xcfd3d6, { side: THREE.DoubleSide }), truss: m(0xb8bec7, { metalness: 0.4 }),
    array: m(0xffffff, { map: cellTex(), roughness: 0.35, metalness: 0.3, emissive: 0x0a1a40, side: THREE.DoubleSide }),
    arrayFrame: m(0xc9a646, { metalness: 0.5 }), radiator: m(0xffffff, { map: radTex(), side: THREE.DoubleSide }),
    lattice: new THREE.MeshBasicMaterial({ color: 0x5c6470, wireframe: true, clippingPlanes: clip }),
  };
}

// box beam from A to B (for lattice trusses), merged per piece
function strut(a, b, t) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), geo = new THREE.BoxGeometry(t, d.length(), t);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return geo;
}
function piece(p, M) {
  const g = new THREE.Group();
  const dir = { x: [0, 0, Math.PI / 2], y: [0, 0, 0], z: [Math.PI / 2, 0, 0] }[p.axis];
  if (p.kind === 'module' || p.kind === 'node') {
    const mat = p.color ? M.module.clone() : M[p.kind];
    if (p.color) mat.color.set(p.color);
    // hollow shell (open ends closed by thin end plates) so a section shows the inside: racks, light, crew
    const body = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, p.len, 32, 1, true), mat);
    body.userData.noCap = true;
    for (const k of [-1, 1]) { const plate = new THREE.Mesh(new THREE.CircleGeometry(p.r, 32), M.endPlate); plate.rotation.x = k * Math.PI / 2; plate.position.y = k * p.len / 2; body.add(plate); }
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.92, p.r * 0.92, p.len * 0.98, 32, 1, true), M.inside);
    body.add(inner);
    // seams between blanket panels, docking ports at both ends, handrails, small boxes/antennas
    const nb = Math.max(2, Math.round(p.len / 2.4));
    for (let k = 0; k <= nb; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(p.r * 1.005, k === 0 || k === nb ? 0.14 : 0.05, 6, 32), M.port);
      ring.position.y = -p.len / 2 + (k * p.len) / nb; ring.rotation.x = Math.PI / 2; body.add(ring);
    }
    for (const k of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.42, p.r * 0.5, 0.9, 20), M.port);
      port.position.y = k * (p.len / 2 + 0.4); body.add(port);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.44, 0.09, 6, 20), M.truss); lip.rotation.x = Math.PI / 2; lip.position.y = k * (p.len / 2 + 0.85); body.add(lip);
    }
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2 + Math.PI / 4, rr = p.r + 0.28;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, p.len * 0.8, 0.07), M.rail);
      rail.position.set(Math.cos(ang) * rr, 0, Math.sin(ang) * rr); body.add(rail);
      for (let k = -2; k <= 2; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.3), M.rail); st.position.set(Math.cos(ang) * (p.r + 0.13), k * p.len * 0.18, Math.sin(ang) * (p.r + 0.13)); st.lookAt(0, st.position.y, 0); body.add(st); }
    }
    for (let k = 0; k < 3; k++) {
      const ang = k * 2.1 + 0.4, bx = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.5), M.truss);
      bx.position.set(Math.cos(ang) * (p.r + 0.2), (k - 1) * p.len * 0.25, Math.sin(ang) * (p.r + 0.2)); body.add(bx);
    }
    // inside: equipment racks along the walls, a light strip (seen in section cuts)
    if (p.len > 4) for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2, rr = p.r * 0.72;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(p.r * 0.75, p.len * 0.86, 0.3), a === 1 ? M.rackDark : M.rack);
      rack.position.set(Math.cos(ang) * rr, 0, Math.sin(ang) * rr); rack.lookAt(0, 0, 0); body.add(rack);
    }
    if (p.len > 4) { const li = new THREE.Mesh(new THREE.BoxGeometry(0.25, p.len * 0.8, 0.25), M.crewLight); li.position.set(p.r * 0.5, 0, p.r * 0.5); body.add(li); }
    body.rotation.set(...dir);
    g.add(body);
    if (p.wings) for (const s of [-1, 1]) {   // Russian modules carry their own small arrays
      const w = new THREE.Mesh(new THREE.BoxGeometry(p.wings, 0.06, 3.3), M.array); w.position.set(s * (p.r + p.wings / 2), 0, 0);
      const wf = new THREE.Mesh(new THREE.BoxGeometry(p.wings, 0.1, 0.12), M.arrayFrame); wf.position.copy(w.position).add(new THREE.Vector3(0, 0, 1.7));
      g.add(w, wf); (g.userData.wings ||= []).push(w, wf);
    }
  } else if (p.kind === 'truss') {
    // steel lattice: four longerons, a square frame every bay, diagonals on each face, a rail for the mobile base
    const L = p.len, h = 2.25, bays = Math.max(2, Math.round(L / 2.5)), parts = [];
    const c = [[-h, -h], [-h, h], [h, h], [h, -h]];
    for (const [y, z] of c) parts.push(strut([-L / 2, y, z], [L / 2, y, z], 0.22));
    for (let b = 0; b <= bays; b++) {
      const x = -L / 2 + (b * L) / bays;
      for (let k = 0; k < 4; k++) { const [y0, z0] = c[k], [y1, z1] = c[(k + 1) % 4]; parts.push(strut([x, y0, z0], [x, y1, z1], 0.15)); }
      if (b < bays) {
        const x1 = -L / 2 + ((b + 1) * L) / bays;
        for (let k = 0; k < 4; k++) { const [y0, z0] = c[k], [y1, z1] = c[(k + 1) % 4]; parts.push(b % 2 ? strut([x, y0, z0], [x1, y1, z1], 0.1) : strut([x, y1, z1], [x1, y0, z0], 0.1)); }
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(parts), M.truss));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.18, 0.5), M.rail); rail.position.set(0, h + 0.15, 1.2); g.add(rail);
    const box = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3, L * 0.3), 1.6, 1.6), M.node); box.position.set(0, -0.6, 0); g.add(box);
  } else if (p.kind === 'array') {  // two blankets on a mast, unfolded by setUnfold
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, p.len, 8), M.arrayFrame);
    mast.rotation.x = Math.PI / 2;
    g.add(mast);
    g.userData.blankets = [-1, 1].map(k => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.05, p.len / 2), M.array);
      b.position.set(0, 0, (k * p.len) / 4);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.12, 0.3), M.arrayFrame); edge.position.z = k * p.len / 4; b.add(edge);
      for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, p.len / 2), M.arrayFrame); side.position.x = s * 5.85; b.add(side); }
      g.add(b);
      return b;
    });
  } else if (p.kind === 'radiator') {
    for (let k = 0; k < 3; k++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, p.len / 3), M.radiator);
      panel.position.set(0, -3 - k * 0.3, (k - 1) * (p.len / 3));
      g.add(panel);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, p.len), M.truss); arm.position.set(0, -3.3, 0); g.add(arm);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

export default function buildStation(params = {}) {
  const pieces = params.pieces || ISS;
  const group = new THREE.Group();
  group.position.y = params.altitude ?? 0;  // station at the origin (inside the shadow box), Earth far below
  const clip = [];
  const M = materials(clip);
  const parts = pieces.map(p => {
    const g = piece(p, M);
    g.position.set(...p.pos);
    group.add(g);
    // Each piece arrives from below-front (from the launch vehicle / robotic arm) along this offset.
    const from = new THREE.Vector3(p.pos[0] * 0.2, -40, p.pos[2] + 60);
    return { p, g, from };
  });

  // Earth: a textured sphere far below (continents, clouds, thin atmosphere at the limb, city lights on the night side)
  const earthR = params.earthRadius ?? 6000;
  const earth = makeEarth(earthR, params.earthSun ?? [0.8, 0.15, 0.55]);
  earth.position.y = -earthR - 300;
  earth.rotation.set(0.35, 2.2, 0.1);
  group.add(earth);

  const n = parts.length, tmp = new THREE.Vector3();
  const stages = [
    { id: 'core', label: 'Các mô-đun đầu tiên', from: 0, to: 4 / n },
    { id: 'truss', label: 'Giàn chính và mô-đun phòng thí nghiệm', from: 4 / n, to: 13 / n },
    { id: 'power', label: 'Cánh pin và tản nhiệt', from: 13 / n, to: 22 / n },
    { id: 'finish', label: 'Hoàn thiện', from: 22 / n, to: 1 },
  ];
  let cutKey = null;
  M.cap = addSectionCaps(group, clip, { skip: o => o === earth || o.parent === earth || o.userData.noCap });
  earth.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  const api = {
    group, radius: 70, topY: group.position.y + 20, stages, pieces: pieces.map(p => ({ id: p.id, label: p.label })),
    setProgress(pr) {
      parts.forEach(({ p, g, from }, i) => {
        const k = smooth(i / n, (i + 0.85) / n, pr);  // each piece: fly in and dock during its slot
        g.visible = k > 0;
        tmp.set(...p.pos);
        g.position.lerpVectors(from, tmp, 1 - (1 - k) ** 3);
        if (g.userData.blankets) {  // unfold after docking
          const u = smooth(0.7, 1, k);
          for (const b of g.userData.blankets) b.scale.set(1, 1, Math.max(0.02, u));
        }
      });
    },
    frontier(pr) {
      const i = Math.min(n - 1, Math.floor(pr * n));  // where the arriving piece will dock
      return new THREE.Vector3(...parts[i].p.pos).add(group.position);
    },
    heightAt: () => group.position.y,
    setCut(c) {
      const key = c ? c.axis + c.offset : null;
      if (key === cutKey) return;
      cutKey = key;
      clip.length = 0;
      if (c) clip.push(new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset));
      for (const m of Object.values(M)) { m.clippingPlanes = clip.length ? clip : null; m.needsUpdate = true; }
      for (const { g } of parts) g.traverse(o => { if (o.isMesh && !Object.values(M).includes(o.material)) { o.material.clippingPlanes = clip.length ? clip : null; o.material.needsUpdate = true; } });
    },
  };
  const Y = group.position.y;
  api.views = {
    hero: { preset: 'orbit', center: [0, Y, 0], radius: 150, height: Y + 45, startDeg: 30, sweep: 25 },
    wide: { preset: 'orbit', center: [0, Y - 15, 0], radius: 175, height: Y + 30, startDeg: 120, sweep: 30, lookUp: 0 },
    low: { preset: 'orbit', center: [0, Y, 0], radius: 120, height: Y - 35, startDeg: 200, sweep: 20, lookUp: 20 },
    top: { preset: 'orbit', center: [0, Y, 0], radius: 40, height: Y + 170, startDeg: 0, sweep: 25 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: 12, cutTo: 0, center: [0, Y, 0], radius: 55, height: Y + 16, startDeg: 30, sweep: 14 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.5, 1], fromDist: 90, toDist: 40 },
    // cận cảnh từng bộ phận, góc lạ (đợt 2)
    ...(() => {
      const at = id => { const q = pieces.find(x => x.id === id); return q ? [q.pos[0], q.pos[1] + Y, q.pos[2]] : [0, Y, 0]; };
      return {
        cupola: { preset: 'zoomDetail', target: at('cupola'), dir: [0.7, -0.55, 1], fromDist: 34, toDist: 13 },
        array: { preset: 'orbit', center: at('arr_s4'), radius: 48, height: 14, startDeg: 40, sweep: 18 },
        arrayEdge: { preset: 'zoomDetail', target: at('arr_p6'), dir: [-1, 0.25, 0.5], fromDist: 50, toDist: 24 },
        trussRun: { preset: 'dolly', from: [-75, Y + 11, 26], to: [75, Y + 11, 26], target: [-45, Y + 4, 6], targetEnd: [45, Y + 4, 6], fov: 45, easing: 'linear' },
        lab: { preset: 'zoomDetail', target: at('kibo'), dir: [-1, 0.45, 0.6], fromDist: 42, toDist: 18 },
        columbus: { preset: 'zoomDetail', target: at('columbus'), dir: [1, 0.3, 0.7], fromDist: 38, toDist: 16 },
        node: { preset: 'zoomDetail', target: at('harmony'), dir: [0.25, 1, 0.8], fromDist: 36, toDist: 15 },
        russian: { preset: 'zoomDetail', target: at('zvezda'), dir: [0.5, 0.3, -1], fromDist: 48, toDist: 22 },
        below: { preset: 'orbit', center: [0, Y, 0], radius: 70, height: -75, startDeg: 60, sweep: 16, lookUp: 0 },
        profile: { preset: 'orbit', center: [0, Y, 0], radius: 135, height: 4, startDeg: 92, sweep: 10 },
        inside: { preset: 'dolly', from: [0.3, Y + 0.4, 3], to: [0.3, Y + 0.4, 8.5], target: [0, Y, 14], fov: 70, easing: 'linear' },
        arrive: { preset: 'zoomDetail', target: 'frontier', dir: [0.4, -0.7, 1], fromDist: 70, toDist: 30 },
        arriveSide: { preset: 'zoomDetail', target: 'frontier', dir: [-1, 0.2, 0.3], fromDist: 75, toDist: 32 },
        earth: { preset: 'dolly', from: [-20, Y - 30, 160], to: [20, Y - 25, 140], target: [0, Y - 120, -200], fov: 50 },
        radiator: { preset: 'zoomDetail', target: at('rad_s'), dir: [0.6, -0.6, 1], fromDist: 40, toDist: 18 },
      };
    })(),
  };
  api.setProgress(1);
  return api;
}
