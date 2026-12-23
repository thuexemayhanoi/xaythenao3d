// Concrete dam builder: gravity (Tam Hiệp, Sơn La) and arch-gravity (Hoover), with its valley, river, cofferdams,
// diversion, staggered concrete pours (or RCC layers), spillway, powerhouse, penstocks and a reservoir that fills.
//
// Axes: river flows toward +z (downstream). The dam crest runs along x, its upstream face is at z = zu(x)
// (0 for a straight dam, an arc for an arch dam). Riverbed at y = 0. 1 unit = 1 m (use "scale" to shrink).
//
// Construction sequence (stages, see api.stages):
//   diversion  - river diverted: tunnels through the canyon walls (Hoover) or a channel beside a longitudinal
//                cofferdam (Tam Hiệp); the river keeps flowing
//   cofferdam  - upstream/downstream earth cofferdams across the river, the pit between them is pumped dry
//   foundation - excavation to sound rock, foundation pad + grout curtain
//   concrete   - "conventional": columns (monoliths) rise in short lifts, neighbours staggered (checkerboard),
//                as at Hoover / Tam Hiệp; "rcc": roller-compacted concrete spread in thin layers across the
//                whole dam (Sơn La). Channel diversion: the main bed is built first, then the channel is closed
//                and its part of the dam follows while the river passes through bottom outlets.
//   equipment  - spillway piers/gates, powerhouse, penstocks, intake towers, crest road
//   closure    - cofferdams removed, diversion plugged
//   impound    - reservoir rises from river level to normal pool
// Section cut (axis x): columns beyond the cut disappear whole, the column on the cut is drawn in cut colour with
// galleries, penstock, turbine and grout curtain marked on it; valley and water are clipped and capped.
import * as THREE from 'three';
import { fbm, rng } from '../kit/noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeWater, WATER } from '../props/sea.js';
import { COL, makeMats, addMesh, ramp, smooth, clamp01, heightfield, capGeometry, prismX } from './_water_common.js';

const DEFAULT_STAGES = {
  diversion: [0, 0.08], cofferdam: [0.08, 0.16], foundation: [0.16, 0.22], concrete: [0.22, 0.8],
  equipment: [0.7, 0.86], closure: [0.84, 0.88], impound: [0.88, 1],
};
const STAGE_LABEL = {
  diversion: 'Dẫn dòng sông', cofferdam: 'Đắp đê quây, bơm cạn hố móng', foundation: 'Đào móng tới đá gốc, khoan phụt',
  concrete: 'Đổ bê tông thân đập', equipment: 'Đập tràn, nhà máy, đường ống', closure: 'Tháo đê quây, nút cống dẫn dòng',
  impound: 'Tích nước hồ chứa',
};

export default function buildDam(params = {}) {
  const P = {
    type: 'gravity', length: 600, height: 150, crestWidth: 15, baseWidth: null, method: 'conventional',
    blockWidth: 20, blockDepth: 30, liftHeight: null, riverWidth: null, valleyShape: 1.2, rim: 1.2,
    archRadius: 250, riverDepth: null, poolLevel: null, spillway: null, powerhouse: null, intakeTowers: null,
    diversion: { type: 'tunnel' }, cableway: true, ground: 'rock', rockColor: 0x9c8a77, topColor: 0x7fae5a,
    reservoirWiden: 2.5, upLength: null, downLength: null, spilling: false, seed: 4, ...params,
  };
  const S = P.scale ?? 1;
  const L = P.length * S, H = P.height * S, cw = P.crestWidth * S;
  const arch = P.type === 'arch';
  const B = (P.baseWidth ?? (arch ? 0.9 * P.height : 0.78 * P.height)) * S;
  const bw = P.blockWidth * S, bd = P.blockDepth * S;
  const liftH = (P.liftHeight ?? P.height / (P.method === 'rcc' ? 30 : 22)) * S;
  const w0 = (P.riverWidth ?? P.length * 0.2) * S / 2;
  const riverL = (P.riverDepth ?? Math.max(4, P.height * 0.06)) * S;
  const pool = (P.poolLevel ?? P.height * 0.93) * S;
  const R = P.archRadius * S;
  const st = Object.fromEntries(Object.entries({ ...DEFAULT_STAGES, ...(P.stageTimes || {}) }));
  const M = makeMats();
  const group = new THREE.Group();
  const rand = rng(P.seed);

  // ---------- geometry of the dam ----------
  const zu = x => (arch ? R - Math.sqrt(Math.max(0, R * R - x * x)) : 0); // upstream face (plan)
  const zuMax = zu(L / 2);
  // Thickness at height y (measured along the river / radially).
  const T = y => arch ? cw + (B - cw) * Math.pow(clamp01((H - y) / H), 1.4)
    : Math.max(cw, B * (1 - y / (H * 0.94)));
  const radial = x => (arch ? -Math.asin(THREE.MathUtils.clamp(x / R, -1, 1)) : 0); // column yaw

  // ---------- valley ----------
  const halfRim = L / 2;
  const bandZ0 = -Math.max(60 * S, B * 0.6), bandZ1 = zuMax + B + Math.max(80 * S, B * 0.6);
  const widenAt = z => 1 + P.reservoirWiden * smooth(-z, -bandZ0, -bandZ0 + 900 * S) + 0.5 * smooth(z, bandZ1, bandZ1 + 600 * S);
  const profile = a => { // a = |x| distance from river centre, in dam-band units
    const s = (a - w0) / Math.max(1, halfRim - w0);
    if (s <= 0) return 0;
    if (s <= 1) return H * Math.pow(s, P.valleyShape);
    return H + (P.rim - 1) * H * smooth(s, 1, 1.45);
  };
  const noiseAmp = H * 0.14;
  const ground = (x, z) => {
    const inBand = smooth(z, bandZ0 - 120 * S, bandZ0) * (1 - smooth(z, bandZ1, bandZ1 + 120 * S));
    const ax = Math.abs(x), a = ax < w0 ? ax : w0 + (ax - w0) / widenAt(z);
    let y = profile(a);
    const wall = smooth(a, w0, w0 + 40 * S);
    y += (fbm(x / (160 * S), z / (160 * S), P.seed, 4) - 0.5) * noiseAmp * wall * (1 - inBand * 0.95);
    return y;
  };
  const groundAtDam = x => profile(Math.abs(x));

  const X = L / 2 + Math.max(700 * S, L * 0.7);
  const Zup = -(P.upLength ?? Math.max(1800, P.length * 1.6)) * S, Zdn = (P.downLength ?? Math.max(1000, P.length * 0.9)) * S;
  const rockC = new THREE.Color(P.rockColor), topC = new THREE.Color(P.topColor), bedC = new THREE.Color(COL.gravel);
  const tmp = new THREE.Color();
  const terrGeo = heightfield({
    x0: -X, x1: X, z0: Zup, z1: Zdn, nx: 170, nz: 190, h: ground,
    col: (x, z, y, slope, c) => {
      c.copy(bedC).lerp(rockC, smooth(y, 1 * S, H * 0.08));
      c.lerp(topC, smooth(y, H * (P.rim - 0.1), H * P.rim + 10 * S) * (1 - smooth(slope, 0.25, 0.5)));
      const n = fbm(x / (50 * S), z / (50 * S), P.seed + 7, 2);
      c.multiplyScalar(0.9 + n * 0.2);
      if (slope > 0.3) c.multiplyScalar(0.88 + 0.12 * Math.sign(Math.sin(y / (H * 0.035) + n * 3)));
      return c;
    },
  });
  const terrain = addMesh(group, terrGeo, M(0xffffff, { vertexColors: true, roughness: 0.95 }), { shadow: false });
  terrain.receiveShadow = true;
  // trees / shrubs on the slopes and the rim (detail for wide shots), kept off the dam band and below-pool slopes stay bare
  {
    const n = P.trees ?? 1400, tr = rng(P.seed + 31);
    const tg = new THREE.ConeGeometry(1, 1, 6); tg.translate(0, 0.5, 0);
    const ti = new THREE.InstancedMesh(tg, M(0xffffff, { roughness: 0.9 }), n);
    const tm = new THREE.Matrix4(), tc = new THREE.Color();
    let k = 0;
    for (let tries = 0; tries < n * 6 && k < n; tries++) {
      const x = (tr() * 2 - 1) * X, z = Zup + tr() * (Zdn - Zup);
      const y = ground(x, z);
      if (y < pool + 6 * S || (z > bandZ0 - 40 * S && z < bandZ1 + 40 * S && Math.abs(x) < halfRim + 60 * S)) continue;
      const h = (8 + tr() * 10) * S * (P.treeScale ?? 1);
      tm.makeScale(h * 0.35, h, h * 0.35); tm.setPosition(x, y - 0.5 * S, z);
      ti.setMatrixAt(k, tm); ti.setColorAt(k, tc.set(P.treeColor ?? 0x3d7a37).offsetHSL((tr() - 0.5) * 0.05, 0, (tr() - 0.5) * 0.12)); k++;
    }
    ti.count = k; ti.castShadow = true; group.add(ti);
  }

  // ---------- columns (monolith lifts) ----------
  const cols = [];
  const nCol = Math.round(L / bw);
  for (let i = 0; i < nCol; i++) {
    const x = -L / 2 + (i + 0.5) * (L / nCol);
    const yb = Math.min(groundAtDam(x - L / nCol / 2), groundAtDam(x + L / nCol / 2), groundAtDam(x));
    if (yb >= H - liftH * 0.5) continue;
    cols.push({ i, x, yb, w: L / nCol });
  }
  // diversion channel side: columns there are built after the channel is closed
  const div = P.diversion || { type: 'tunnel' };
  const chanX = div.type === 'channel' ? (div.x ?? L * 0.18) * S : null;
  const chanSide = div.side ?? 1;
  const inChannel = x => chanX != null && (chanSide > 0 ? x > chanX : x < chanX);
  const spill = P.spillway ? { x0: P.spillway.x0 * S, x1: P.spillway.x1 * S, drop: (P.spillway.drop ?? 18) * S, piers: P.spillway.piers ?? 10 } : null;
  const inSpill = x => spill && x > spill.x0 && x < spill.x1;
  const blocks = [];
  let kMax = 0;
  for (const c of cols) {
    const top = inSpill(c.x) ? H - spill.drop : H;
    const k0 = Math.floor(c.yb / liftH);
    for (let k = k0; k * liftH < top - 0.01; k++) {
      const y0 = Math.max(c.yb, k * liftH), y1 = Math.min(top, (k + 1) * liftH);
      if (y1 - y0 < 0.3) continue;
      const th = T(y1 - 0.01 * S);
      const nz = Math.max(1, Math.ceil(T(Math.max(c.yb, 0)) / bd - 0.15));
      const dz = T(Math.max(c.yb, 0)) / nz;
      for (let j = 0; j < nz; j++) {
        const za = j * dz, zb = Math.min((j + 1) * dz, th);
        if (zb - za < 0.5 * S) continue;
        blocks.push({ c, k, j, y0, y1, za, zb });
      }
      kMax = Math.max(kMax, k);
    }
  }
  // Pour schedule: tau in [0,1] inside the concrete window for this block's phase.
  const nC = cols.length;
  for (const b of blocks) {
    const ci = cols.indexOf(b.c);
    if (P.method === 'rcc') b.key = b.k + (ci / nC) * 0.9 + b.j * 0.02;
    else b.key = b.k + ((b.c.i + b.j) % 2) * 1.6 + (rand() - 0.5) * 0.4; // checkerboard stagger
    b.phase = inChannel(b.c.x) ? 1 : 0;
  }
  const cw0 = st.concrete[0], cw1 = st.concrete[1];
  const phaseWin = chanX == null ? [[cw0, cw1]] : [[cw0, cw0 + (cw1 - cw0) * 0.68], [cw0 + (cw1 - cw0) * 0.62, cw1]];
  for (const ph of [0, 1]) {
    const bs = blocks.filter(b => b.phase === ph);
    if (!bs.length) continue;
    const lo = Math.min(...bs.map(b => b.key)), hi = Math.max(...bs.map(b => b.key));
    const [a, z] = phaseWin[Math.min(ph, phaseWin.length - 1)];
    for (const b of bs) b.tau = a + (z - a) * ((b.key - lo) / Math.max(1e-6, hi - lo)) * 0.985;
  }
  blocks.sort((a, b) => a.tau - b.tau);
  const closureT = chanX == null ? null : phaseWin[1][0];

  const blockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blockMat, blocks.length);
  inst.castShadow = inst.receiveShadow = true;
  group.add(inst);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const cOld = new THREE.Color(COL.concrete), cNew = new THREE.Color(COL.concreteFresh), cCut = new THREE.Color(COL.cut);
  const bShade = blocks.map(() => 0.95 + rand() * 0.07);
  const gap = 0.35 * S;
  const blockCenter = (b, out) => {
    const zm = (b.za + b.zb) / 2;
    const yaw = radial(b.c.x);
    // radial offset from the upstream face at this x
    return out.set(b.c.x + Math.sin(yaw) * zm, (b.y0 + b.y1) / 2, zu(b.c.x) + Math.cos(yaw) * zm);
  };

  // Finished smooth skin (one extruded profile per column) replaces the stepped lifts once concreting ends.
  const skinGeos = [];
  for (const c of cols) {
    const top = inSpill(c.x) ? H - spill.drop : H;
    const sh = new THREE.Shape();
    const pts = [[0, c.yb], [0, top], [Math.min(cw, T(top)), top]];
    for (let k = 0; k <= 16; k++) { const y = top - (top - c.yb) * k / 16; pts.push([T(y), y]); }
    sh.moveTo(-pts[0][0], pts[0][1]);
    for (const [u, y] of pts.slice(1)) sh.lineTo(-u, y);
    const w = c.w * (arch ? 1.04 : 1.0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
    g.rotateY(Math.PI / 2); // u -> +z, extrusion -> +x
    g.translate(-w / 2, 0, 0);
    g.rotateY(radial(c.x));
    g.translate(c.x, 0, zu(c.x));
    skinGeos.push(g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g);
  }
  const skinMat = new THREE.MeshStandardMaterial({ color: COL.concrete, roughness: 0.8 });
  const skin = addMesh(group, mergeGeometries(skinGeos), skinMat);
  skin.visible = false;

  // ---------- spillway, powerhouse, penstocks, intakes, road ----------
  const extras = new THREE.Group();
  group.add(extras);
  const crestRoad = addMesh(extras, new THREE.BoxGeometry(1, 1, 1), M(COL.road));
  const piers = [], gates = [];
  let spillSheet = null;
  if (spill) {
    const n = spill.piers, w = (spill.x1 - spill.x0) / n;
    for (let i = 0; i <= n; i++) {
      const x = spill.x0 + i * w;
      const pr = addMesh(extras, new THREE.BoxGeometry(Math.min(6 * S, w * 0.25), spill.drop + 6 * S, cw * 1.3), M(COL.concrete));
      pr.position.set(x, H - spill.drop + (spill.drop + 6 * S) / 2, zu(x) + cw * 0.6);
      piers.push(pr);
      if (i < n) {
        const g = addMesh(extras, new THREE.BoxGeometry(w * 0.8, spill.drop * 0.8, 1.2 * S), M(COL.gate, { metalness: 0.3, roughness: 0.5 }));
        g.position.set(x + w / 2, H - spill.drop + spill.drop * 0.4, zu(x) + 1.5 * S);
        gates.push(g);
      }
    }
    // white water down the spillway face (shown when spilling)
    const pts = [];
    for (let k = 0; k <= 12; k++) { const y = (H - spill.drop) * (1 - k / 12); pts.push([T(y) + 0.6 * S, y]); }
    const sh = new THREE.Shape();
    sh.moveTo(-pts[0][0], pts[0][1]);
    for (const [a, y] of pts) sh.lineTo(-a, y);
    for (let k = pts.length - 1; k >= 0; k--) sh.lineTo(-pts[k][0] - 1.5 * S, pts[k][1] + 1.2 * S);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: spill.x1 - spill.x0 - 4 * S, bevelEnabled: false });
    sg.rotateY(Math.PI / 2); sg.translate(spill.x0 + 2 * S, 0, 0);
    spillSheet = addMesh(extras, sg, M(0xd6f0ff, { transparent: true, opacity: 0.92, roughness: 0.25, emissive: 0x335566 }), { shadow: false });
    const foam = addMesh(spillSheet, new THREE.CylinderGeometry(1, 1, 1, 24), M(0xffffff, { transparent: true, opacity: 0.85 }), { shadow: false });
    foam.scale.set((spill.x1 - spill.x0) * 0.55, 3 * S, T(0) * 0.5); foam.position.set((spill.x0 + spill.x1) / 2, riverL + 1 * S, T(0) + T(0) * 0.35);
  }
  const ph = P.powerhouse ? (Array.isArray(P.powerhouse) ? P.powerhouse : [P.powerhouse]) : [];
  const houses = [], penstocks = [];
  const phH = Math.max(30 * S, H * 0.3), phD = Math.max(45 * S, H * 0.32);
  for (const p of ph) {
    const x0 = p.x0 * S, x1 = p.x1 * S, units = p.units ?? 6;
    const z0 = p.z != null ? p.z * S : zu((x0 + x1) / 2) + T(0) + 4 * S;
    const hg = new THREE.Group();
    addMesh(hg, new THREE.BoxGeometry(x1 - x0, phH, phD), M(p.color ?? 0xe9e4da)).position.set(0, phH / 2, 0);
    addMesh(hg, new THREE.BoxGeometry(x1 - x0 + 2 * S, 2.5 * S, phD + 2 * S), M(p.roof ?? COL.roofGreen)).position.set(0, phH + 1.25 * S, 0);
    // tailrace bays on the downstream side
    for (let u = 0; u < units; u++) {
      const xu = -(x1 - x0) / 2 + (u + 0.5) * (x1 - x0) / units;
      addMesh(hg, new THREE.BoxGeometry((x1 - x0) / units * 0.6, phH * 0.28, 3 * S), M(COL.gallery)).position.set(xu, phH * 0.14, phD / 2 + 0.5 * S);
    }
    hg.position.set((x0 + x1) / 2, 0, z0 + phD / 2);
    extras.add(hg);
    houses.push({ g: hg, x0, x1, z0, units });
    // penstocks down the downstream face (as at Tam Hiệp); for an arch dam they run to the wall-side houses
    const yTop = H * 0.5, yBot = phH * 0.45, r = Math.max(2.5 * S, H * 0.035);
    for (let u = 0; u < units; u++) {
      const x = x0 + (u + 0.5) * (x1 - x0) / units;
      const a = new THREE.Vector3(x, yTop, zu(x) + T(yTop) + r), b = new THREE.Vector3(x, yBot, z0 + 2 * S);
      const len = a.distanceTo(b);
      const pipe = addMesh(extras, new THREE.CylinderGeometry(r, r, len, 12), M(p.pipe ?? 0x9aa7b4, { metalness: 0.2, roughness: 0.6 }));
      pipe.position.copy(a).add(b).multiplyScalar(0.5);
      pipe.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
      penstocks.push(pipe);
    }
  }
  const towers = [];
  for (const [tx, tz] of P.intakeTowers || []) {
    const t = addMesh(extras, new THREE.CylinderGeometry(9 * S, 11 * S, 1, 16), M(0xe7e2d6));
    const cap = addMesh(extras, new THREE.CylinderGeometry(10 * S, 9 * S, 6 * S, 16), M(0xd9b46a));
    towers.push({ t, cap, x: tx * S, z: tz * S, yb: groundAtDam(tx * S) });
  }

  // ---------- cofferdams + diversion ----------
  const cofH = riverL + Math.max(8 * S, H * 0.12);
  const spanAt = h => { // half width of the valley at height h (dam band)
    let a = w0; while (profile(a) < h && a < halfRim * 1.5) a += 2 * S; return a + 10 * S;
  };
  const cofSpan = spanAt(cofH);
  const zcU = -Math.max(60 * S, H * 0.45), zcD = zuMax + B + phD + Math.max(50 * S, H * 0.3);
  const trap = (h, top) => [[-top / 2 - h * 2, 0], [top / 2 + h * 2, 0], [top / 2, h], [-top / 2, h]];
  const dyke = (xa, xb, z, color = COL.earth) => {
    const g = new THREE.Group();
    addMesh(g, prismX(trap(cofH + 2 * S, 10 * S), xa, xb), M(color));
    g.position.set(0, -2 * S, z);
    group.add(g);
    return g;
  };
  const coffers = []; // { g, build:[a,b], remove:[a,b] }
  const removeWin = st.closure;
  if (chanX == null) {
    coffers.push({ g: dyke(-cofSpan, cofSpan, zcU), build: [st.cofferdam[0], st.cofferdam[1] - 0.02], remove: removeWin });
    coffers.push({ g: dyke(-cofSpan, cofSpan, zcD), build: [st.cofferdam[0] + 0.02, st.cofferdam[1]], remove: removeWin });
  } else {
    const [xa, xb] = chanSide > 0 ? [-cofSpan, chanX] : [chanX, cofSpan];
    const [ya, yb] = chanSide > 0 ? [chanX, cofSpan] : [-cofSpan, chanX];
    coffers.push({ g: dyke(xa, xb, zcU), build: [st.cofferdam[0], st.cofferdam[1]], remove: removeWin });
    coffers.push({ g: dyke(xa, xb, zcD), build: [st.cofferdam[0], st.cofferdam[1]], remove: removeWin });
    // longitudinal cofferdam along the channel edge (phase 1, during diversion)
    const lg = new THREE.Group();
    const lgeo = prismX(trap(cofH + 2 * S, 10 * S), zcU, zcD);
    const lm = addMesh(lg, lgeo, M(COL.earthDark));
    lm.rotation.y = -Math.PI / 2; // run along z
    lg.position.set(chanX, -2 * S, 0);
    group.add(lg);
    coffers.push({ g: lg, build: [st.diversion[0], st.diversion[1]], remove: removeWin, along: true });
    // channel closure dykes (phase 3)
    coffers.push({ g: dyke(ya, yb, zcU, COL.earthDark), build: [closureT - 0.04, closureT], remove: removeWin });
    coffers.push({ g: dyke(ya, yb, zcD, COL.earthDark), build: [closureT - 0.04, closureT], remove: removeWin });
  }
  for (const c of coffers) { c.g.userData.base = c.g.scale.clone(); }
  // tunnel portals in the canyon walls
  const portals = [];
  if (div.type === 'tunnel') {
    const n = div.count ?? 2, rr = Math.max(6 * S, H * 0.06);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, tier = Math.floor(k / 2);
      const x = side * (w0 + 6 * S + tier * rr * 2.6);
      for (const z of [zcU - 40 * S - tier * 20 * S, zcD + 40 * S + tier * 20 * S]) {
        const pg = new THREE.Group();
        addMesh(pg, new THREE.BoxGeometry(rr * 2.8, rr * 2.6, 6 * S), M(COL.concrete)).position.set(0, rr * 1.3, 0);
        addMesh(pg, new THREE.CylinderGeometry(rr, rr, 6.4 * S, 20, 1, false, 0, Math.PI), M(COL.gallery)).rotation.set(Math.PI / 2, 0, Math.PI / 2);
        pg.children[1].position.set(0, rr * 1.1, 0);
        pg.position.set(x + side * rr * 0.9, Math.max(0, groundAtDam(x)) - rr * 0.2, z);
        pg.rotation.y = side * 0.35;
        group.add(pg);
        portals.push(pg);
      }
    }
  }
  // foundation pad (excavated rock), seen while the pit is dry
  const pad = addMesh(group, new THREE.BoxGeometry(L * 0.98, 0.6 * S, B + zuMax + 20 * S), M(0x7a7066), { shadow: false });
  pad.position.set(0, 0.25 * S, (B + zuMax) / 2);

  // ---------- water ----------
  const wOpts = { color: WATER.lake, opacity: 0.9 };
  const arc = (sign) => { const pts = []; for (let k = 0; k <= 24; k++) { const x = -X + (2 * X) * k / 24; const xc = THREE.MathUtils.clamp(x, -L / 2, L / 2); pts.push([x, zu(xc) + sign]); } return pts; };
  const bottom = -3 * S;
  const reservoir = makeWater({ ...wOpts, rect: [-X, Zup, X, zcU], depth: 1 });
  const near = makeWater({ ...wOpts, polygon: [[-X, zcU], [X, zcU], ...arc(0).reverse()], depth: 1 });
  const pitA = makeWater({ color: WATER.river, opacity: 0.9, polygon: [...arc(0), [X, zcD], [-X, zcD]], depth: 1 });
  const tail = makeWater({ color: WATER.river, opacity: 0.9, rect: [-X, zcD, X, Zdn], depth: 1 });
  const waters = [reservoir, near, pitA, tail];
  for (const w of waters) group.add(w.mesh);
  // channel part of the pit (x on the channel side) drains later
  let chanW = null;
  if (chanX != null) {
    const xa = chanSide > 0 ? chanX : -X, xb = chanSide > 0 ? X : chanX;
    chanW = makeWater({ color: WATER.river, opacity: 0.9, rect: [xa, zcU + 1, xb, zcD - 1], depth: 1 });
    group.add(chanW.mesh); waters.push(chanW);
  }

  // ---------- cableway (Hoover-style) ----------
  const cable = new THREE.Group();
  if (P.cableway) {
    const ty = H * P.rim, span = halfRim * 1.15, zc = (B + zuMax) * 0.5, th = H * 0.35;
    for (const s of [-1, 1]) {
      const tw = addMesh(cable, new THREE.BoxGeometry(6 * S, th, 6 * S), M(0xc44b3b));
      tw.position.set(s * span, ty + th / 2, zc);
    }
    const line = addMesh(cable, new THREE.BoxGeometry(span * 2, 0.8 * S, 0.8 * S), M(0x333333), { shadow: false });
    line.position.set(0, ty + th, zc);
    cable.userData = { ty: ty + th, zc };
    const hoist = addMesh(cable, new THREE.BoxGeometry(0.6 * S, 1, 0.6 * S), M(0x333333), { shadow: false });
    const bucket = addMesh(cable, new THREE.CylinderGeometry(3 * S, 2 * S, 4 * S, 10), M(0xffc21a));
    cable.userData.hoist = hoist; cable.userData.bucket = bucket;
    group.add(cable);
  }

  // ---------- section overlay (drawn on the cut face) ----------
  const cutGroup = new THREE.Group();
  group.add(cutGroup);
  const cutMats = { cut: M(COL.cut, { side: THREE.DoubleSide }), gal: M(COL.gallery, { side: THREE.DoubleSide }),
    pen: M(COL.penstock, { side: THREE.DoubleSide }), rock: M(COL.rockCut, { side: THREE.DoubleSide }),
    grout: M(COL.grout, { side: THREE.DoubleSide }), water: M(WATER.lake, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    pipe: M(0x5fb6e8, { side: THREE.DoubleSide }), house: M(0xe9e4da, { side: THREE.DoubleSide }), turbine: M(0xf2c14e, { side: THREE.DoubleSide }) };
  for (const m of Object.values(cutMats)) m.clippingPlanes = null;

  // ---------- state ----------
  let cut = null, lastP = -1;
  const shown = new Array(blocks.length).fill(-1);
  const levels = { up: riverL, near: riverL, pit: riverL, chan: riverL };
  let frontierV = new THREE.Vector3(0, 0, 0);
  const clipAll = planes => {
    M.setClip(planes);
    for (const m of Object.values(cutMats)) m.clippingPlanes = null;
    for (const w of waters) w.setClip(planes);
  };

  let skinOn = false;
  function placeBlocks(p) {
    let last = null;
    skinOn = p >= cw1 + 0.004;
    skin.visible = skinOn;
    const hideX = cut ? cut.offset : Infinity;
    for (let n = 0; n < blocks.length; n++) {
      const b = blocks[n];
      const g = clamp01((p - b.tau) / 0.006);
      const beyond = b.c.x + b.c.w / 2 > hideX + 0.01;
      const onCut = cut && beyond && b.c.x - b.c.w / 2 <= hideX + 0.01;
      if (g <= 0 || (beyond && !onCut) || (skinOn && !onCut)) { m4.makeScale(0, 0, 0); inst.setMatrixAt(n, m4); continue; }
      last = b;
      blockCenter(b, pv);
      const h = (b.y1 - b.y0) * g;
      pv.y = b.y0 + h / 2;
      q.setFromAxisAngle(Y, radial(b.c.x));
      sc.set(b.c.w - gap, Math.max(0.01, h - gap * 0.5), b.zb - b.za - gap);
      m4.compose(pv, q, sc);
      inst.setMatrixAt(n, m4);
      const age = p - b.tau;
      tmp.copy(onCut ? cCut : age < 0.02 ? cNew : cOld);
      if (!onCut) tmp.lerp(cOld, smooth(age, 0.005, 0.03)).multiplyScalar(bShade[n]);
      inst.setColorAt(n, tmp);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    if (last) { blockCenter(last, frontierV); frontierV.y = last.y0 + (last.y1 - last.y0) * clamp01((p - last.tau) / 0.006); }  // mặt bê tông lúc này, không phải lúc đổ xong
    return last;
  }

  // Built height of a column (for drawing the cut overlay only on built concrete).
  const builtTop = (col, p) => {
    let top = -1;
    for (const b of blocks) if (b.c === col && p >= b.tau + 0.006) top = Math.max(top, b.y1);
    return top;
  };

  function buildCutOverlay(p) {
    for (const ch of [...cutGroup.children]) { ch.geometry.dispose(); cutGroup.remove(ch); }
    if (!cut) return;
    const x = cut.offset;
    // the column sitting on the cut
    const col = cols.find(c => x >= c.x - c.w / 2 - 0.01 && x <= c.x + c.w / 2 + 0.01) || null;
    const xf = col ? col.x + col.w / 2 + 0.15 * S : x + 0.15 * S;
    const z0 = col ? zu(col.x) : zu(x);
    // ground cap: rock section from the terrain profile down
    const pts = [];
    const N = 120;
    for (let k = 0; k <= N; k++) { const z = Zup + (Zdn - Zup) * k / N; pts.push([z, ground(xf, z) - 0.2 * S]); }
    pts.push([Zdn, -H * 0.6], [Zup, -H * 0.6]);
    const rc = new THREE.Mesh(capGeometry(pts, 'x', xf + 0.05 * S), cutMats.rock);
    cutGroup.add(rc);
    // water caps (reservoir and tail) as flat blue sections above the ground profile
    const wcap = (za, zb, lvl) => {
      if (lvl <= 0.05) return;
      const wp = [];
      for (let k = 0; k <= 40; k++) { const z = za + (zb - za) * k / 40; wp.push([z, Math.min(lvl, ground(xf, z))]); }
      wp.push([zb, lvl], [za, lvl]);
      const m = new THREE.Mesh(capGeometry(wp, 'x', xf + 0.08 * S), cutMats.water);
      cutGroup.add(m);
    };
    wcap(Zup, z0, Math.max(levels.up, levels.near));
    wcap(z0 + T(0) + 1, Zdn, riverL);
    if (!col) return;
    const top = builtTop(col, p);
    if (top <= col.yb) return;
    const ox = xf + 0.25 * S, flat = (shape, m) => { const g = new THREE.ShapeGeometry(shape); g.rotateY(Math.PI / 2); g.translate(ox, 0, 0); const me = new THREE.Mesh(g, m); cutGroup.add(me); return me; };
    const zs = u => -(z0 + u); // shape x for a dam-local thickness u (see capGeometry convention)
    // grout curtain under the heel
    const gr = new THREE.Shape();
    gr.moveTo(zs(T(0) * 0.08), col.yb - 0.5 * S); gr.lineTo(zs(T(0) * 0.08 + 2.5 * S), col.yb - 0.5 * S);
    gr.lineTo(zs(T(0) * 0.08 + 2.5 * S), col.yb - H * 0.45); gr.lineTo(zs(T(0) * 0.08), col.yb - H * 0.45);
    flat(gr, cutMats.grout);
    // galleries
    for (const f of [0.06, 0.38, 0.68]) {
      const gy = Math.max(col.yb + 4 * S, H * f);
      if (gy + 6 * S > top) continue;
      const u = Math.min(T(gy) * 0.2 + 6 * S, T(gy) * 0.5), s = Math.max(4 * S, H * 0.045);
      const g = new THREE.Shape();
      g.moveTo(zs(u), gy); g.lineTo(zs(u + s), gy); g.lineTo(zs(u + s), gy + s * 1.3);
      g.absarc(zs(u + s / 2), gy + s * 1.3, s / 2, 0, Math.PI, false); g.lineTo(zs(u), gy);
      flat(g, cutMats.gal);
    }
    // cooling-pipe dots (conventional concrete only)
    if (P.method !== 'rcc') {
      const dots = new THREE.Shape();
      const rr = Math.max(0.5 * S, H * 0.004);
      const holes = [];
      for (let y = col.yb + liftH * 0.5; y < top - liftH * 0.3; y += liftH) for (let u = 5 * S; u < T(y) - 3 * S; u += Math.max(8 * S, bd * 0.4)) holes.push([u, y]);
      for (const [u, y] of holes.slice(0, 400)) { const c = new THREE.Shape(); c.absarc(zs(u), y, rr, 0, Math.PI * 2, false); flat(c, cutMats.pipe); }
      void dots;
    }
    // penstock + powerhouse + turbine when the cut passes a powerhouse
    const house = houses.find(h => x >= h.x0 && x <= h.x1);
    if (house && top > H * 0.5) {
      const r = Math.max(2.5 * S, H * 0.035), yIn = H * 0.42;
      const a = [0, yIn], m = [T(H * 0.5) + r, H * 0.5], b = [house.z0 - z0 + 8 * S, phH * 0.35];
      const pen = new THREE.Shape();
      pen.moveTo(zs(a[0]), a[1] - r); pen.lineTo(zs(m[0] - r * 0.3), H * 0.5 - r * 2.2); pen.lineTo(zs(b[0]), b[1] - r);
      pen.lineTo(zs(b[0]), b[1] + r); pen.lineTo(zs(m[0] - r * 1.6), H * 0.5 - r * 0.2); pen.lineTo(zs(a[0]), a[1] + r);
      flat(pen, cutMats.pen);
      const hs = new THREE.Shape();
      const hz0 = house.z0 - z0;
      hs.moveTo(zs(hz0), 0); hs.lineTo(zs(hz0 + phD), 0); hs.lineTo(zs(hz0 + phD), phH); hs.lineTo(zs(hz0), phH);
      const hm = flat(hs, cutMats.house); hm.position.x -= 0.1 * S;
      const tb = new THREE.Shape(); tb.absarc(zs(hz0 + phD * 0.35), phH * 0.35, phH * 0.16, 0, Math.PI * 2, false); flat(tb, cutMats.pen);
      const gn = new THREE.Shape(); gn.moveTo(zs(hz0 + phD * 0.22), phH * 0.55); gn.lineTo(zs(hz0 + phD * 0.48), phH * 0.55);
      gn.lineTo(zs(hz0 + phD * 0.48), phH * 0.8); gn.lineTo(zs(hz0 + phD * 0.22), phH * 0.8); flat(gn, cutMats.turbine);
    }
  }

  const crestAt = c => Math.max(riverL, -2 * S + c.g.scale.y * (cofH + 2 * S));  // đỉnh đê quai đang đắp
  const api = {
    group, radius: Math.max(L * 0.6, H * 2.2) + 80 * S, topY: H, blocks,
    params: { L, H, B, T, zu, pool, riverL },
    groundAt: (x, z) => ground(x, z),
    setProgress(p) {
      p = clamp01(p);
      lastP = p;
      placeBlocks(p);
      // cofferdams
      for (const c of coffers) {
        const g = smooth(p, c.build[0], c.build[1]) * (1 - smooth(p, c.remove[0], c.remove[1]));
        c.g.visible = g > 0.01;
        c.g.scale.set(1, Math.max(0.01, g), 1);
      }
      for (const pg of portals) pg.visible = p >= st.diversion[0] + (st.diversion[1] - st.diversion[0]) * 0.4;
      pad.visible = p > st.foundation[0] && p < st.concrete[0] + 0.15;
      // water levels
      const dry = smooth(p, st.cofferdam[1] - 0.02, st.foundation[0] + 0.02);
      const refill = smooth(p, st.closure[0], st.closure[1]);
      const imp = smooth(p, st.impound[0], st.impound[1]);
      const upL = riverL + (cofH - riverL) * 0.5 * dry * (1 - refill) + (pool - riverL) * imp;
      levels.up = upL;
      const pitL = THREE.MathUtils.lerp(riverL, bottom - 1, dry);
      const nearL = refill > 0 ? THREE.MathUtils.lerp(Math.max(pitL, bottom), upL, refill) : pitL;
      levels.near = nearL;
      reservoir.setSpan(bottom, upL);
      near.setSpan(bottom, nearL);
      pitA.setSpan(bottom, refill > 0 ? THREE.MathUtils.lerp(Math.max(pitL, bottom), riverL, refill) : pitL);
      tail.setSpan(bottom, riverL);
      if (chanW) {
        const cd = smooth(p, closureT, closureT + 0.03);
        chanW.setSpan(bottom, THREE.MathUtils.lerp(riverL, bottom - 1, cd) * (1 - refill) + riverL * refill * 0);
        chanW.mesh.visible = cd < 0.98;
      }
      // equipment
      const eq = smooth(p, st.equipment[0], st.equipment[1]);
      crestRoad.visible = p > st.equipment[0] + (st.equipment[1] - st.equipment[0]) * 0.6;
      crestRoad.scale.set(L - 2 * S, 1.2 * S, cw * 0.9);
      crestRoad.position.set(0, H + 0.6 * S, (arch ? 0 : cw / 2));
      if (arch) crestRoad.visible = false;
      for (const pr of piers) { pr.visible = eq > 0.05; pr.scale.y = Math.max(0.01, eq); pr.position.y = H - spill.drop + (spill.drop + 6 * S) * eq / 2; }
      for (const g of gates) g.visible = eq > 0.6;
      if (spillSheet) spillSheet.visible = P.spilling && p > 0.985;
      for (const h of houses) { h.g.visible = eq > 0.02; h.g.scale.y = Math.max(0.01, eq); }
      for (const pe of penstocks) pe.visible = eq > 0.4;
      for (const t of towers) {
        const hgt = Math.max(1, (H + 4 * S - t.yb) * eq);
        t.t.visible = t.cap.visible = eq > 0.02;
        t.t.scale.y = hgt; t.t.position.set(t.x, t.yb + hgt / 2, t.z);
        t.cap.position.set(t.x, t.yb + hgt + 3 * S, t.z); t.cap.visible = eq > 0.95;
      }
      // before / after the pour the 'frontier' is where the work is: river bank, cofferdam crest, dry pit, powerhouse
      if (p < st.concrete[0]) {
        if (p < st.diversion[1]) { if (chanX != null) frontierV.set(chanX, crestAt(coffers[2]), (zcU + zcD) / 2); else { const xb = w0 + Math.max(60 * S, H * 0.35); frontierV.set(xb, groundAtDam(xb) + 0.5, zcU - 30 * S); } }
        else if (p < st.cofferdam[1]) frontierV.set(-cofSpan * 0.3, crestAt(coffers[0]), zcU);
        else frontierV.set(w0 * 0.3, 0.6 * S, (zu(0) + T(0)) * 0.5);
      } else if (p > cw1 + 0.004 && houses[0]) frontierV.set((houses[0].x0 + houses[0].x1) / 2, phH * eq + 2.5 * S, houses[0].z0 + phD / 2);
      // cableway follows the pour
      if (P.cableway) {
        cable.visible = p > st.foundation[1] - 0.02 && p < st.equipment[1];
        const { ty, zc, hoist, bucket } = cable.userData;
        const fx = frontierV.x, fy = frontierV.y + 6 * S;
        bucket.position.set(fx, fy, zc); hoist.scale.y = ty - fy; hoist.position.set(fx, (ty + fy) / 2, zc);
      }
      if (cut) buildCutOverlay(p);
    },
    heightAt(p) { api.setProgress(p); return frontierV.y; },
    frontier(p) { if (p !== lastP) api.setProgress(p); return frontierV.clone(); },
    // Water level at a world point (for ships): reservoir upstream of the dam, river downstream.
    waterAt(x, z) { return z < zu(THREE.MathUtils.clamp(x, -L / 2, L / 2)) ? levels.up : riverL; },
    setCut(c) {
      const same = (c && cut && c.axis === cut.axis && Math.abs(c.offset - cut.offset) < 1e-6) || (!c && !cut);
      if (same) return;
      cut = c ? { axis: 'x', offset: c.offset } : null;
      let xc = cut ? cut.offset : 0;
      if (cut) { const col = cols.find(k => xc >= k.x - k.w / 2 - 0.01 && xc <= k.x + k.w / 2 + 0.01); if (col) xc = col.x + col.w / 2; }
      clipAll(cut ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), xc + 0.1 * S)] : []);
      const xl = cut ? cols.find(k => cut.offset >= k.x - k.w / 2 - 0.01 && cut.offset <= k.x + k.w / 2 + 0.01) : null;
      skinMat.clippingPlanes = cut ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), xl ? xl.x - xl.w / 2 + 0.05 * S : cut.offset)] : [];
      placeBlocks(lastP);
      buildCutOverlay(lastP);
    },
  };

  api.stages = Object.entries(st).map(([id, [from, to]]) => ({ id, label: STAGE_LABEL[id], from, to }));
  if (chanX != null) api.stages.push(
    { id: 'phase2', label: 'Giai đoạn 2: thân đập lòng sông chính', from: phaseWin[0][0], to: phaseWin[0][1] },
    { id: 'phase3', label: 'Giai đoạn 3: chặn kênh dẫn dòng, xây nốt', from: closureT - 0.04, to: cw1 });
  const cz = (B + zuMax) * 0.45, cy = H * 0.45, Rv = Math.max(L * 0.55, H * 1.6);
  const cutX = P.cutAt != null ? P.cutAt * S : houses[0] ? (houses[0].x0 + houses[0].x1) / 2 : 0;
  api.views = {
    hero: { preset: 'orbit', center: [0, cy, cz], radius: Rv * 1.25, height: Math.min(H * 1.9, Rv * 0.75), startDeg: 28, sweep: 22 },
    wide: { preset: 'orbit', center: [0, cy, cz - 100 * S], radius: Rv * 2.4, height: H * 3.2, startDeg: 145, sweep: 30 },
    upstream: { preset: 'orbit', center: [0, cy, 0], radius: Rv * 1.25, height: H * 2.4, startDeg: 200, sweep: 25 },
    low: { preset: 'orbit', center: [0, H * 0.5, cz], radius: Rv * 1.05, height: H * 0.15, startDeg: 15, sweep: 16, lookUp: H * 0.15 },
    top: { preset: 'orbit', center: [0, 0, cz], radius: Rv * 0.4, height: Rv * 2.6, startDeg: 10, sweep: 20 },
    river: { preset: 'orbit', center: [0, 0, cz], radius: Rv * 1.2, height: Math.max(H * 2.6, Rv * 0.8), startDeg: 20, sweep: 25 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: L / 2 + 20 * S, cutTo: cutX, center: [cutX, H * 0.45, cz + phD * 0.4],
      radius: Math.max(H * 1.15, B + phD) * 2.6, height: H * 0.3, startDeg: 80, sweep: 12 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.9, 0.6, 1.0], fromDist: H * 1.6, toDist: H * 0.55 },
  };
  // More distinct angles (wave 2): each part of the dam on its own, from different heights and sides.
  {
    const toe = zu(0) + T(0), sx = spill ? (spill.x0 + spill.x1) / 2 : 0, h0 = houses[0], hx = h0 ? (h0.x0 + h0.x1) / 2 : L * 0.25;
    const hz = h0 ? h0.z0 + phD / 2 : toe + 30 * S, abX = L * 0.42, abY = groundAtDam(abX) * 0.6 + H * 0.4;
    const k = Math.max(H, 60 * S), sw = spill ? spill.x1 - spill.x0 : L * 0.2, hw = h0 ? h0.x1 - h0.x0 : L * 0.3;
    Object.assign(api.views, {
      crest: { preset: 'dolly', from: [-L * 0.48, H + k * 0.25, -cw * 2], to: [-L * 0.1, H + k * 0.18, -cw], target: [L * 0.2, H, cw], targetEnd: [L * 0.45, H * 0.9, cw] },
      spillway: { preset: 'zoomDetail', target: [sx, H * 0.7, toe * 0.5], dir: [0.15, 0.45, 1], fromDist: Math.max(k * 2.2, sw * 1.5), toDist: Math.max(k * 1.2, sw * 0.95) },
      spillToe: { preset: 'orbit', center: [sx, H * 0.4, toe * 0.4], radius: k * 1.6, height: riverL + 12 * S - H * 0.4, startDeg: -15, sweep: 18, lookUp: H * 0.25 },
      powerhouse: { preset: 'zoomDetail', target: [hx, phH * 0.6, hz], dir: [0.55, 0.55, 1], fromDist: Math.max(k * 1.5, hw * 1.1), toDist: Math.max(k * 0.75, hw * 0.6) },
      penstocks: { preset: 'dolly', from: [hx - hw * 0.75, H * 0.45, toe + Math.max(k * 1.1, hw * 0.45)], to: [hx - hw * 0.25, H * 0.4, toe + Math.max(k * 0.9, hw * 0.38)], target: [hx + hw * 0.1, H * 0.3, toe] },
      tailrace: { preset: 'orbit', center: [hx * 0.6, 0, hz], radius: k * 3.2, height: k * 0.18, startDeg: 8, sweep: 14, lookUp: H * 0.35 },
      abutment: { preset: 'orbit', center: [abX, abY, toe * 0.5], radius: k * 1.8, height: k * 1.1, startDeg: 55, sweep: 22 },
      abutmentL: { preset: 'orbit', center: [-abX, abY, toe * 0.5], radius: k * 1.9, height: k * 1.2, startDeg: -60, sweep: -20 },
      reservoir: { preset: 'dolly', from: [-L * 0.3, H * 2.0, -Rv * 1.3], to: [-L * 0.1, H * 1.7, -Rv * 0.8], target: [0, H * 0.7, 0] },
      flyover: { preset: 'dolly', from: [L * 0.1, H * 2.6, toe + Rv * 1.1], to: [-L * 0.05, H * 2.2, -Rv * 0.2], target: [0, H * 0.5, 0], targetEnd: [0, H * 0.6, -Rv * 0.6] },
      riverLow: { preset: 'dolly', from: [w0 * 0.3, riverL + 6 * S, toe + Rv * 1.4], to: [w0 * 0.1, riverL + 10 * S, toe + Rv * 0.7], target: [0, H * 0.45, toe * 0.5] },
      divert: chanX != null
        ? { preset: 'zoomDetail', target: [chanX, cofH, (zcU + zcD) / 2], dir: [chanSide * 0.8, 0.6, 0.7], fromDist: Math.max(k * 3, (zcD - zcU) * 0.9), toDist: Math.max(k * 2, (zcD - zcU) * 0.6) }
        : { preset: 'zoomDetail', target: [w0 + 10 * S, groundAtDam(w0 + 10 * S) + 8 * S, zcU - 40 * S], dir: [-0.7, 0.35, -0.6], fromDist: k * 1.4, toDist: k * 0.7 },
      valley: { preset: 'dolly', from: [-w0 * 0.2, H * 1.25, toe + Rv * 1.6], to: [w0 * 0.1, H * 1.0, toe + Rv * 1.0], target: [0, H * 0.5, 0], targetEnd: [0, H * 0.4, -Rv * 0.5] },
      coffer: { preset: 'zoomDetail', target: [0, cofH * 0.7, zcU], dir: [0.6, 0.55, -0.9], fromDist: k * 2.2, toDist: k * 1.1 },
      pit: { preset: 'orbit', center: [0, 0, (zcU + zcD) / 2], radius: k * 0.6, height: Math.max(k * 3.2, (zcD - zcU) * 1.3), startDeg: 100, sweep: 20 },
      pitLow: { preset: 'orbit', center: [w0 * 0.3, 4 * S, toe * 0.4], radius: k * 1.1, height: k * 0.25, startDeg: 130, sweep: 16, lookUp: H * 0.1 },
      upstreamFace: { preset: 'orbit', center: [L * 0.1, H * 0.5, 0], radius: k * 1.6, height: H * 0.9, startDeg: 215, sweep: 16 },
      lift: { preset: 'zoomDetail', target: 'frontier', dir: [0.75, 0.5, 1], fromDist: k * 0.8, toDist: k * 0.38 },
      liftTop: { preset: 'zoomDetail', target: 'frontier', dir: [0.2, 1, 0.35], fromDist: k * 0.9, toDist: k * 0.45 },
      cutSpill: { preset: 'sectionCut', axis: 'x', cutFrom: L / 2 + 20 * S, cutTo: sx, center: [sx, H * 0.45, cz],
        radius: Math.max(H * 1.15, B + phD) * 2.2, height: H * 0.9, startDeg: 62, sweep: 14 },
      cutClose: { preset: 'sectionCut', axis: 'x', cutFrom: cutX + L * 0.08, cutTo: cutX, center: [cutX, H * 0.3, zu(cutX) + T(0) * 0.45],
        radius: Math.max(H, B) * 1.25, height: H * 0.15, startDeg: 96, sweep: 10 },
    });
  }
  api.setProgress(1);
  return api;
}
