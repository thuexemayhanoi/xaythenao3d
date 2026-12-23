// Rock-cut monuments: nothing is added, rock is only taken away, from the top down.
// The rock that will be removed is a grid of voxels (InstancedMesh) that vanish in carving order;
// the finished monument is drawn as clean shapes underneath, so it appears as the rock around it goes.
//   kind: 'facade'    a temple front carved into a cliff, then a chamber hollowed behind the door (Petra, Al-Khazneh)
//   kind: 'monolith'  a whole temple carved out of a hillside: trenches first, then the block shaped top-down,
//                     halls hollowed inside, galleries cut into the pit walls (Ellora, Kailasa, cave 16)
//
// Al-Khazneh, Petra (1st c. CE): facade ~25 m wide, ~39-40 m high; 2 storeys (portico of 6 columns, pediment;
//   tholos between half-pediments, urn on top); main chamber ~12 m cube behind the door. Carved from the top
//   down standing on uncut rock, no scaffolding. Sources: Britannica "Petra"; UNESCO WHC 326;
//   McKenzie, "The Architecture of Petra" (1990).
// Kailasa temple, Ellora cave 16 (8th c., Rashtrakuta Krishna I): pit ~82 x 46 m, up to ~33 m deep; temple
//   ~50 m long, ~33 m wide, ~30 m high; three trenches cut from the top, then the block shaped top-down;
//   an estimated ~200,000 t of basalt removed (figure varies by source). Sources: Britannica "Ellora Caves";
//   UNESCO WHC 243; Archaeological Survey of India.
import * as THREE from 'three';
import { ClipSet, Parts, solid, boxGeo, cylGeo, win, strataSolid } from './ancient_kit.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

// Fill box [x0,y0,z0]-[x1,y1,z1] with voxels of size v; skip kept cells; when(c) -> [r0, r1] removal window.
function voxelize(parts, key, [x0, y0, z0, x1, y1, z1], v, keep, when, colorAt) {
  let n = 0;
  for (let x = x0 + v / 2; x < x1; x += v) for (let y = y0 + v / 2; y < y1; y += v) for (let z = z0 + v / 2; z < z1; z += v) {
    const c = { x, y, z };
    if (keep(c)) continue;
    const [r0, r1] = when(c);
    parts.add(key, { x, y: y - v / 2, z, s: v, color: colorAt(c), t0: -1, t1: -1, r0, r1, out: 'shrink', jitter: 0.05 });
    n++;
  }
  return n;
}
const inBox = (c, x0, y0, z0, x1, y1, z1) => c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1 && c.z > z0 && c.z < z1;

// ------------------------------------------------------------------------------------------------ Petra
function facade(P, clip, group, parts) {
  const W = P.facadeW ?? 25.3, H = P.facadeH ?? 39.1, depth = 9, v = P.voxel ?? 1.3;
  const X = W / 2 + 2.5, Htop = H + 3;
  const strata = P.strata ?? [0xc8735a, 0xd98a6e, 0xbd6a52, 0xe09a78];
  const rockAt = c => { const L = strata.length, n = Math.floor(c.y / 3.2 + Math.sin(c.x * 0.15) * 0.6); return strata[((n % L) + L) % L]; };
  const stone = P.facadeColor ?? 0xf6c7a4, cap = 0xb4604a;
  const st = { top: [0, 0.1], upper: [0.1, 0.45], lower: [0.45, 0.78], chamber: [0.78, 1], ...(P.stages || {}) };
  const ch = [-6, 1.5, -21, 6, 10, -depth]; // chamber box

  // Static cliff around the carving region: three slabs (front slab with the facade recess, a slab with the
  // chamber hole, the solid back), coloured in strata by height.
  const CW = P.cliffW ?? 70, CH = P.cliffH ?? 66, CD = 45;
  const V = (x, y) => new THREE.Vector2(x, y);
  const slab = (shape, zA, zB) => { const m = strataSolid(clip, new THREE.ExtrudeGeometry(shape, { depth: zB - zA, bevelEnabled: false }).translate(0, 0, zA), strata); group.add(m); };
  slab(new THREE.Shape([V(-CW, 0), V(-X, 0), V(-X, Htop), V(X, Htop), V(X, 0), V(CW, 0), V(CW, CH), V(-CW, CH)]), -depth, 0);
  const mid = new THREE.Shape([V(-CW, 0), V(CW, 0), V(CW, CH), V(-CW, CH)]);
  mid.holes.push(new THREE.Path([V(-6, 1.5), V(6, 1.5), V(6, 10), V(-6, 10)]));
  slab(mid, -21, -depth);
  slab(new THREE.Shape([V(-CW, 0), V(CW, 0), V(CW, CH), V(-CW, CH)]), -CD, -21);

  // The finished facade (explicit shapes).
  const add = (geo, x, y, z, color = stone) => { const m = solid(clip, geo, color, cap); m.position.set(x, y, z); group.add(m); return m; };
  const backZ = -5.5;
  // back wall with door opening (x -2..2, y 1.5..9)
  add(boxGeo(X - 2, Htop, depth + backZ).translate(0, 0, 0), -(X + 2) / 2, 0, (-depth + backZ) / 2);
  add(boxGeo(X - 2, Htop, depth + backZ), (X + 2) / 2, 0, (-depth + backZ) / 2);
  add(boxGeo(4, Htop - 9, depth + backZ), 0, 9, (-depth + backZ) / 2);
  add(boxGeo(4, 1.5, depth + backZ), 0, 0, (-depth + backZ) / 2);
  add(boxGeo(W + 2, 1.5, 6), 0, 0, -3.2);                                       // podium / steps
  const cols = [-9.4, -5.6, -1.9, 1.9, 5.6, 9.4];
  for (const x of cols) add(cylGeo(0.6, 0.65, 12.2, 14), x, 1.5, Math.abs(x) > 8 ? -4.6 : -2.2);
  for (const x of cols) add(boxGeo(1.6, 1.1, 1.6), x, 13.7, Math.abs(x) > 8 ? -4.6 : -2.2); // capitals
  add(boxGeo(W, 3.2, 4.2), 0, 14.6, -3.3);                                       // entablature
  const ped = new THREE.Shape([new THREE.Vector2(-7.6, 0), new THREE.Vector2(7.6, 0), new THREE.Vector2(0, 3.8)]);
  add(new THREE.ExtrudeGeometry(ped, { depth: 3.2, bevelEnabled: false }), 0, 17.8, -5.0);
  add(boxGeo(W, 2.2, 3.2), 0, 21.4, -4.2);                                       // attic band
  add(cylGeo(3.4, 3.4, 11, 20), 0, 23.6, -4.6);                                  // tholos
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI - Math.PI / 2 + Math.PI / 16; add(cylGeo(0.35, 0.38, 9.4, 10), Math.sin(a) * 3.8, 23.6, -4.6 + Math.cos(a) * 3.8); }
  add(new THREE.ConeGeometry(4, 2.8, 20).translate(0, 1.4, 0), 0, 34.6, -4.6);   // tholos roof
  add(new THREE.SphereGeometry(1.1, 14, 10).scale(1, 1.4, 1).translate(0, 1.4, 0), 0, 37.3, -4.6); // urn
  for (const s of [-1, 1]) {
    add(boxGeo(5.6, 9.6, 3.4), s * 9.6, 23.6, -4.4);                              // side pavilions
    for (const x of [7.4, 11.8]) add(cylGeo(0.45, 0.5, 9.2, 12), s * x, 23.6, -2.9);
    const hp = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s * 6.2, 0), new THREE.Vector2(0, 3.2)]);
    add(new THREE.ExtrudeGeometry(hp, { depth: 3.4, bevelEnabled: false }), s * 6.9, 33.2, -6.1);
  }
  const keep = c => {
    if (c.z < backZ && !inBox(c, -2, 1.5, -depth - 1, 2, 9, 0)) return true;
    if (c.y < 1.5 && c.z < -0.2) return true;
    if (c.y > 14.6 && c.y < 17.8 && c.z < -1.2) return true;
    if (c.y > 21.4 && c.y < 23.6 && c.z < -2.6) return true;
    if (Math.hypot(c.x, c.z + 4.6) < 3.6 && c.y > 23.6 && c.y < 37) return true;
    if (Math.abs(c.x) > 6.8 && Math.abs(c.x) < 12.4 && c.y > 23.6 && c.y < 33.2 && c.z < -2.7) return true;
    return false;
  };
  const yWhen = y => (y >= H ? st.top[0] + (st.top[1] - st.top[0]) * (Htop - y) / (Htop - H)
    : y >= 22 ? st.upper[0] + (st.upper[1] - st.upper[0]) * (H - y) / (H - 22)
      : st.lower[0] + (st.lower[1] - st.lower[0]) * (22 - y) / 22);
  const when = c => {
    if (inBox(c, -2, 1.5, -depth - 1, 2, 9, backZ + 0.01)) return [st.chamber[0], st.chamber[0] + 0.03]; // door
    const t = yWhen(c.y) + (c.x + X) / (2 * X) * 0.012;
    return [t, t + 0.02];
  };
  voxelize(parts, 'rock', [-X, 0, -depth, X, Htop, 0], v, keep, when, rockAt);
  // chamber behind the door, hollowed front to back
  voxelize(parts, 'rock', ch, v, () => false, c => { const f = (-depth - c.z) / (21 - depth); const t = st.chamber[0] + 0.03 + (st.chamber[1] - st.chamber[0] - 0.06) * f; return [t, t + 0.03]; }, rockAt);

  const frontY = p => (p < st.top[1] ? Htop - (Htop - H) * win(p, ...st.top)
    : p < st.upper[1] ? H - (H - 22) * win(p, ...st.upper) : p < st.lower[1] ? 22 - 22 * win(p, ...st.lower) : 0);
  return {
    radius: 45, topY: CH,
    stages: [
      { id: 'top', label: 'Cắt bậc trên đỉnh vách đá', from: st.top[0], to: st.top[1] },
      { id: 'upper', label: 'Đục tầng trên từ trên xuống', from: st.upper[0], to: st.upper[1] },
      { id: 'lower', label: 'Đục tầng dưới, đứng trên đá chưa đục', from: st.lower[0], to: st.lower[1] },
      { id: 'chamber', label: 'Khoét phòng bên trong qua cửa', from: st.chamber[0], to: st.chamber[1] },
    ],
    frontier: p => (p < st.chamber[0] ? new THREE.Vector3(0, frontY(p), -1) : new THREE.Vector3(0, 5, -depth - 12 * win(p, ...st.chamber))),
    crew(p) { // where the carvers stand: on the uncut rock just below the carving front
      if (p >= st.chamber[0]) { const z = -depth - 12 * win(p, ...st.chamber); return [-3, -1, 1, 3].map((x, i) => [x, 1.5, z + (i % 2) * 1.5, 'carry']); }
      const y = Math.max(0, frontY(p) - 1.3);
      return [-10, -6, -2, 2, 6, 10].map((x, i) => [x, y, -0.8 - (i % 2) * 1.5, 'pull']);
    },
    views: {
      hero: { preset: 'orbit', center: [0, 20, -4], radius: 80, height: 2, startDeg: -18, sweep: 30, lookUp: 0 },
      wide: { preset: 'orbit', center: [0, 25, -10], radius: 150, height: 60, startDeg: 20, sweep: 35 },
      low: { preset: 'orbit', center: [0, 18, -4], radius: 38, height: -14, startDeg: 12, sweep: 18, fov: 55 },
      top: { preset: 'orbit', center: [0, H, -5], radius: 20, height: 45, startDeg: 0, sweep: 30 },
      cut: { preset: 'sectionCut', axis: 'x', cutFrom: X + 2, cutTo: 0, center: [0, 16, -10], radius: 85, height: 20, startDeg: 58, sweep: 14 },
      frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.4, 0.45, 1], fromDist: 55, toDist: 24 },
      front: { preset: 'orbit', center: [0, 19, -4], radius: 62, height: 0, startDeg: 0, sweep: 6 },
      siq: { preset: 'dolly', from: [-6, 1.7, 140], to: [-2, 1.7, 55], target: [0, 18, -4] },
      left: { preset: 'orbit', center: [0, 20, -4], radius: 55, height: 10, startDeg: -55, sweep: 15 },
      right: { preset: 'orbit', center: [0, 20, -4], radius: 55, height: 18, startDeg: 55, sweep: -15 },
      capitals: { preset: 'zoomDetail', target: [-5.6, 14.5, -2.2], dir: [0.3, -0.2, 1], fromDist: 20, toDist: 9 },
      tholos: { preset: 'zoomDetail', target: [0, 30, -4.6], dir: [-0.4, 0.15, 1], fromDist: 30, toDist: 14 },
      urn: { preset: 'zoomDetail', target: [0, 38, -4.6], dir: [0.5, 0.6, 1], fromDist: 18, toDist: 8 },
      door: { preset: 'zoomDetail', target: [0, 5, -6], dir: [0.15, 0.05, 1], fromDist: 26, toDist: 10 },
      chamber: { preset: 'dolly', from: [3, 2.5, -19.5], to: [-3, 2.5, -18], target: [0, 4, 20], fov: 65 },
      cliffTop: { preset: 'orbit', center: [0, H - 6, -4], radius: 42, height: 32, startDeg: 25, sweep: 25 },
      steps: { preset: 'zoomDetail', target: [X + 1, H - 2, -1], dir: [1, 0.4, 0.6], fromDist: 30, toDist: 14 },
      cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: -1, cutTo: -6, center: [0, 18, -8], radius: 70, height: 25, startDeg: 15, sweep: 10 },
    },
  };
}

// ------------------------------------------------------------------------------------------------ Kailasa
function monolith(P, clip, group, parts) {
  const PX = P.pitW ?? 46, PZ = P.pitL ?? 82, H = P.depth ?? 33, v = P.voxel ?? 2.5;
  const x0 = -PX / 2, x1 = PX / 2, z0 = -PZ / 2, z1 = PZ / 2;
  const rock = P.rockColor ?? 0x8c7a6b, stone = P.templeColor ?? 0xc2a487, cap = 0x5d4a40, top = 0x93a064;
  const st = { trench: [0, 0.35], shape: [0.35, 0.75], halls: [0.75, 0.9], galleries: [0.9, 1], ...(P.stages || {}) };
  const rockAt = c => (Math.floor(c.y / 5) % 2 ? rock : 0x998676);
  // Hill around the pit (open to the front, +z): one extruded plan shape, basalt strata, grass on top.
  {
    const V = (x, z) => new THREE.Vector2(x, -z);
    const plan = new THREE.Shape([V(-140, -170), V(140, -170), V(140, z1), V(x1, z1), V(x1, z0), V(x0, z0), V(x0, z1), V(-140, z1)]);
    const hillM = strataSolid(clip, new THREE.ExtrudeGeometry(plan, { depth: H, bevelEnabled: false }).rotateX(-Math.PI / 2), [rock, 0x998676, 0x85735f, 0xa08b78], { bandH: 4.5, wobble: 0.3 });
    group.add(hillM);
    const g = new THREE.Mesh(new THREE.ShapeGeometry(plan).rotateX(-Math.PI / 2).translate(0, H + 0.05, 0), clip.mat(top));
    g.receiveShadow = true; group.add(g);
  }
  const floor = new THREE.Mesh(boxGeo(PX, 0.2, PZ + 30), clip.mat(0xb8a088)); floor.position.set(0, 0, 15); floor.receiveShadow = true; group.add(floor);

  const add = (geo, x, y, z, color = stone) => { const m = solid(clip, geo, color, cap); m.position.set(x, y, z); group.add(m); return m; };
  // plinth with elephant frieze
  add(boxGeo(32, 8, 38), 0, 0, -7);
  const blob = new THREE.SphereGeometry(1, 10, 8);
  const eleMat = clip.mat(0xb39478);
  const eles = new THREE.InstancedMesh(blob, eleMat, 60);
  let ne = 0; const m4 = new THREE.Matrix4();
  for (const s of [-1, 1]) for (let k = 0; k < 13; k++) { m4.compose(new THREE.Vector3(s * 16.3, 1.8, -24 + k * 2.9), new THREE.Quaternion(), new THREE.Vector3(0.7, 1.5, 1.2)); eles.setMatrixAt(ne++, m4); }
  for (let k = 0; k < 10; k++) { m4.compose(new THREE.Vector3(-13 + k * 2.9, 1.8, 12.3), new THREE.Quaternion(), new THREE.Vector3(1.2, 1.5, 0.7)); eles.setMatrixAt(ne++, m4); }
  eles.count = ne; eles.castShadow = true; group.add(eles);
  // vimana (sanctum tower): walls then 6 receding tiers and an octagonal cupola
  add(boxGeo(20, 7, 20), 0, 8, -16);
  for (let k = 0; k < 6; k++) { const w = 20 - 2.6 * k; add(boxGeo(w, 2.2, w), 0, 15 + 2.4 * k, -16, k % 2 ? stone : 0xcdb093); }
  add(new THREE.CylinderGeometry(2.4, 3.6, 2.6, 8).translate(0, 1.3, 0), 0, 29.4, -16);
  add(new THREE.SphereGeometry(0.8, 8, 6), 0, 32.2, -16);
  // mandapa: walls around a hall (the hall itself is carved out later), 16 pillars, flat roof
  add(boxGeo(22, 8, 2.5), 0, 8, -4.75); add(boxGeo(22, 8, 2.5), 0, 8, 8.75);
  add(boxGeo(2.5, 8, 11), -9.75, 8, 2); add(boxGeo(2.5, 8, 11), 9.75, 8, 2);
  add(boxGeo(23, 1.4, 17), 0, 16, 2);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(boxGeo(1.1, 7, 1.1), -5.4 + i * 3.6, 8.5, -1.5 + j * 2.6, 0xb8997c);
  for (let k = 0; k < 4; k++) add(boxGeo(2, 2.2, 2), (k % 2 ? 1 : -1) * 9, 17.4, k < 2 ? -3 : 7); // lions on the roof
  // bridge to the Nandi shrine, Nandi mandapa, gateway
  add(boxGeo(6, 2.6, 10), 0, 8, 15);
  add(boxGeo(10, 15, 8), 0, 0, 24); add(boxGeo(11, 2, 9), 0, 15, 24);
  add(boxGeo(PX, 12, 5), 0, 0, z1 - 2.5, 0xb69a7f);
  add(boxGeo(16, 4, 6), 0, 12, z1 - 2.5); add(boxGeo(10, 3, 5), 0, 16, z1 - 2.5);
  // flag pillars and elephants in the courtyard
  for (const s of [-1, 1]) {
    add(boxGeo(2, 16.5, 2), s * 13, 0, 16); add(boxGeo(2.8, 1, 2.8), s * 13, 16.5, 16);
    const e = add(new THREE.SphereGeometry(1, 12, 10).scale(1.6, 1.7, 2.6).translate(0, 2.4, 0), s * 13, 0, 9, 0xb39478);
    add(boxGeo(0.7, 2.2, 0.7).translate(0, 0, 0), s * 13, 0.4, 9 + 2.6, 0xb39478); void e;
  }
  const inTemple = c => {
    if (inBox(c, -16, 0, -26, 16, 8, 12)) return true; // plinth
    if (inBox(c, -10, 8, -26, 10, 15, -6)) return true; // vimana walls
    for (let k = 0; k < 6; k++) { const w = (20 - 2.6 * k) / 2; if (inBox(c, -w, 15 + 2.4 * k, -16 - w, w, 15 + 2.4 * k + 2.4, -16 + w)) return true; }
    if (Math.hypot(c.x, c.z + 16) < 3.6 && c.y > 29 && c.y < 33) return true;
    if (inBox(c, -11, 8, -6, 11, 17.4, 10)) return true; // mandapa (hall handled separately)
    if (inBox(c, -3, 8, 10, 3, 10.6, 20)) return true; // bridge
    if (inBox(c, -5, 0, 20, 5, 17, 28)) return true; // nandi
    if (inBox(c, x0, 0, z1 - 5, x1, 12, z1 + 1) && !inBox(c, -3, 0, z1 - 6, 3, 8, z1 + 1)) return true; // gate screen wall
    if (inBox(c, -8, 12, z1 - 5.5, 8, 19, z1 + 1)) return true;
    for (const s of [-1, 1]) { if (inBox(c, s * 13 - 1.2, 0, 14.8, s * 13 + 1.2, 17.5, 17.2)) return true; if (inBox(c, s * 13 - 1.8, 0, 6.2, s * 13 + 1.8, 4.6, 12)) return true; }
    return false;
  };
  const inHall = c => inBox(c, -8.5, 8.4, -3.5, 8.5, 15.6, 7.5);
  const inBlock = c => inBox(c, -17, 0, -27, 17, H + 1, 30);
  const keep = c => inTemple(c) && !inHall(c);
  const when = c => {
    if (inHall(c)) { const t = st.halls[0] + (st.halls[1] - st.halls[0] - 0.03) * (7.5 - c.z) / 11; return [t, t + 0.03]; }
    if (!inBlock(c)) { const t = st.trench[0] + (st.trench[1] - st.trench[0] - 0.02) * (H - c.y) / H + Math.abs(c.z) / PZ * 0.01; return [t, t + 0.02]; }
    const t = st.shape[0] + (st.shape[1] - st.shape[0] - 0.02) * (H - c.y) / H + (c.z + 27) / 57 * 0.012;
    return [t, t + 0.02];
  };
  voxelize(parts, 'rock', [x0, 0, z0, x1, H, z1], v, keep, when, rockAt);
  // galleries cut into the pit walls (last stage): dark recesses with pillars
  parts.geo('recess', boxGeo(), { cap: 0x2f2622 });
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const z = z0 + 6 + k * 7.6, t0 = st.galleries[0] + (st.galleries[1] - st.galleries[0]) * (k / 9) * 0.8;
    parts.add('recess', { x: s * (PX / 2 - 0.05), y: 1, z, sx: 0.2, sy: 6, sz: 6.6, color: 0x3a2d27, t0, t1: t0 + 0.02, mode: 'grow', jitter: 0 });
    parts.add('recess', { x: s * (PX / 2 - 0.6), y: 1, z: z - 3.3, sx: 1, sy: 6, sz: 1, color: stone, t0, t1: t0 + 0.02, mode: 'grow', jitter: 0 });
  }
  const frontY = p => (p < st.trench[1] ? H * (1 - win(p, ...st.trench)) : p < st.shape[1] ? H * (1 - win(p, ...st.shape)) : 8);
  return {
    radius: 60, topY: H,
    stages: [
      { id: 'trench', label: 'Đào ba rãnh sâu từ đỉnh đồi xuống', from: st.trench[0], to: st.trench[1] },
      { id: 'shape', label: 'Tạc khối đá từ trên xuống: tháp trước, nền sau', from: st.shape[0], to: st.shape[1] },
      { id: 'halls', label: 'Khoét điện thờ và hành lang bên trong', from: st.halls[0], to: st.halls[1] },
      { id: 'galleries', label: 'Đục hành lang vào vách hố', from: st.galleries[0], to: st.galleries[1] },
    ],
    frontier: p => (p < st.trench[1] ? new THREE.Vector3(x0 + 3, frontY(p), 0) : p < st.shape[1] ? new THREE.Vector3(0, frontY(p), -16) : p < st.halls[1] ? new THREE.Vector3(0, 11, 7.5 - 11 * win(p, ...st.halls)) : new THREE.Vector3(x0 + 1, 4, 0)),
    crew(p) {
      if (p < st.trench[1]) { const y = Math.max(0, frontY(p) - v); return [-30, -18, -6, 6, 18, 30].map((z, i) => [x0 + 2 + (i % 2) * 1.5, y, z, 'pull']); }
      if (p < st.shape[1]) { const y = Math.max(8, frontY(p) - v); return [-8, -4, 0, 4].map((x, i) => [x, y, -16 + (i % 2 ? 4 : -4), 'pull']); }
      if (p < st.halls[1]) { const z = 7.5 - 11 * win(p, ...st.halls); return [-3, 0, 3].map(x => [x, 8.4, z + 1, 'carry']); }
      return [-1, 1].map(s => [s * (PX / 2 - 3), 0, 0, 'stand']);
    },
    views: {
      hero: { preset: 'orbit', center: [0, 8, 2], radius: 95, height: 85, startDeg: 30, sweep: 28 },
      wide: { preset: 'orbit', center: [0, 10, -10], radius: 230, height: 130, startDeg: 40, sweep: 40 },
      low: { preset: 'orbit', center: [0, 14, 10], radius: 34, height: -10, startDeg: 35, sweep: 22, fov: 55 },
      top: { preset: 'orbit', center: [0, 0, 0], radius: 30, height: 150, startDeg: 0, sweep: 30 },
      cut: { preset: 'sectionCut', axis: 'x', cutFrom: PX / 2 + 2, cutTo: 0, center: [0, 12, -2], radius: 115, height: 40, startDeg: 80, sweep: 14 },
      frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.7, 1], fromDist: 70, toDist: 30 },
      gate: { preset: 'dolly', from: [4, 2, z1 + 70], to: [2, 2, z1 + 20], target: [0, 10, 0] },
      rim: { preset: 'orbit', center: [0, 4, 0], radius: 34, height: 45, startDeg: 110, sweep: 30, fov: 55 },
      vimana: { preset: 'zoomDetail', target: [0, 26, -16], dir: [0.7, 0.5, -0.5], fromDist: 45, toDist: 22 },
      elephants: { preset: 'zoomDetail', target: [13, 3, 9], dir: [-0.3, 0.45, 1], fromDist: 22, toDist: 11 },
      frieze: { preset: 'zoomDetail', target: [-16.3, 2.5, -2], dir: [-0.25, 0.2, 1], fromDist: 22, toDist: 11 },
      pillar: { preset: 'zoomDetail', target: [-13, 12, 16], dir: [-0.6, 0.1, 1], fromDist: 30, toDist: 14 },
      bridge: { preset: 'orbit', center: [0, 10, 15], radius: 16, height: -6, startDeg: 80, sweep: 30, fov: 55 },
      hall: { preset: 'dolly', from: [0, 11, 7], to: [0, 11, 0], target: [0, 11, -8], fov: 70 },
      court: { preset: 'orbit', center: [0, 8, 0], radius: 21, height: -6, startDeg: 200, sweep: 40, lookUp: 6, fov: 60 },
      galleryWall: { preset: 'zoomDetail', target: [x0 + 1, 4, 5], dir: [1, 0.2, 0.3], fromDist: 30, toDist: 14 },
      back: { preset: 'orbit', center: [0, 20, -20], radius: 90, height: 40, startDeg: 180, sweep: 25 },
      cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: z1, cutTo: 2, center: [0, 12, 0], radius: 110, height: 35, startDeg: 10, sweep: 12 },
    },
  };
}

export default function buildCarved(params = {}) {
  const clip = new ClipSet();
  const group = new THREE.Group();
  const parts = new Parts(clip, { seed: 13 });
  parts.geo('rock', boxGeo(), { cap: params.kind === 'monolith' ? 0x5d4a40 : 0xb4604a });
  const impl = (params.kind === 'monolith' ? monolith : facade)(params, clip, group, parts);
  parts.build(group);
  // carvers (kit workers) standing where the work is
  const crewN = 6, crew = [];
  for (let i = 0; i < crewN; i++) {
    const w = makeWorker({ shirt: i % 2 ? 0xf3f0e6 : 0xf28c28, hat: 'cloth', height: params.workerHeight ?? 1.75 * 1.4 });
    group.add(w); crew.push(w);
  }
  const api = {
    group, radius: impl.radius, topY: impl.topY, stages: impl.stages, views: impl.views, frontier: impl.frontier,
    addCutMaterials: (...m) => clip.add(...m),
    setProgress(p) {
      parts.update(p);
      const spots = impl.crew(p);
      crew.forEach((w, i) => {
        const s = spots[i];
        w.visible = !!s && p < 1;
        if (!s) return;
        w.position.set(s[0], s[1], s[2]); w.rotation.y = i % 2 ? 0.4 : -0.4;
        setWorkerPose(w, s[3], p * 400 + i * 0.37);
      });
    },
    setCut(c) { clip.setCut(c); },
    heightAt: p => impl.frontier(p).y,
  };
  api.setProgress(1);
  return api;
}
