// Parametric bridge builder: one file, several bridge types, each built in the order the real thing is built.
//   type 'cablestayed'  piers + pylons rise, then deck either
//                       method 'cantilever': balanced cantilever from each pylon, stays added segment by segment, closure at midspan
//                       method 'launch'    : steel deck pushed out from both abutments over temporary towers (Millau),
//                                            pylons erected on the deck, stays tensioned, temporary towers removed
//   type 'suspension'   tower piers + anchorages, towers rise, catwalks, cable spinning, suspenders + deck hung
//                       (deckOrder 'towersOut' like Golden Gate, or 'midOut'), road; setMotion() for Tacoma-style torsion
//   type 'boxgirder'    piers, pier table, balanced cantilever with form travellers (xe đúc), closure segments
//   type 'stonearch'    multi-tier Roman arches: piers course by course, timber centering, voussoirs to the keystone,
//                       spandrel fill, centering struck, next tier; water channel on top (Pont du Gard)
//   type 'truss'        masonry piers on caissons, riveted steel trusses erected as cantilevers from the piers (Long Biên)
// Extras: approach viaducts (precast or cantilever), an artificial island with a tunnel portal (HZMB, Cần Giờ).
// Axis: bridge along x, centred on 0; water level y = 0; 1 unit = 1 m. Ground profile along x in params.ground.
// Contract: docs/BUILDER_CONTRACT.md. Sizes come from each episode's building params (see building.note there).
import * as THREE from 'three';
import { rng } from '../kit/noise.js';
import {
  strataWall, STRATA, focusViews, Batch, lineItem, beamItem, boxItem, GEO, sectionGeo, deckSection, sectionMats, simpleCrane, jitter, profileFn,
  clamp01, smooth, lerp,
} from './bridge_parts.js';

export const COL = {
  concrete: 0xdcd8cf, concreteDark: 0xbdb8ad, pier: 0xd2cdc2, cap: 0xb8b2a6, asphalt: 0x3e434b, mark: 0xf5f5f0,
  stay: 0xf4f1e8, steelWhite: 0xeef0f2, steel: 0x8a96a3, steelDark: 0x4b5560, cut: 0xff6f4f, traveller: 0xffc21a,
  temp: 0xe8552d, gg: 0xc0362c, tacoma: 0x6f8a7a, timber: 0xa8743f, stone: 0xe2c89a, stoneCore: 0xc99860,
  lining: 0xd0564a, waterCh: 0x3aa0d8, truss: 0x56606b, rust: 0x8c5a3c, rail: 0x6b6f75, ballast: 0x9a948a,
  sleeper: 0x7a5a3a, island: 0xd9c9a0, rock: 0x8d8a85, glass: 0x9fd4f2, tube: 0x7d8790, roof: 0xe9eef2,
};

const matCache = new Map();
export function M(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...opts }));
  return matCache.get(k);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sum = a => a.reduce((s, x) => s + x, 0);
const win = (a, b, f0, f1) => [a + (b - a) * f0, a + (b - a) * f1];

function context(P) {
  const group = new THREE.Group();
  const B = {
    P, group, batches: [], updaters: [], sectionMats: [], roadFns: [], rand: rng(P.seed ?? 5),
    groundAt: profileFn(P.ground, P.groundDefault ?? -12),
    add(geo, mat, items, opt) {
      if (!items.length) return null;
      const b = new Batch(geo, mat, items, opt);
      group.add(b.mesh); B.batches.push(b);
      return b;
    },
    obj(o) { group.add(o); return o; },
  };
  // Foundation top at x: on land the ground, in water a pile cap just above the water.
  B.footY = x => { const g = B.groundAt(x); return g > 1 ? g : 2.5; };
  return B;
}

// ---------------------------------------------------------------- piers, foundations, deck pieces
function foundation(B, items, x, wx, wz, t0, t1, deep = 18) {
  const g = B.groundAt(x);
  if (g > 1) { items.cap.push(boxItem(x, g + 0.8, 0, wx, 1.6, wz, t0, t1, 'rise', { lift: 2 })); return g + 1.6; }
  const bed = Math.min(g, -2);
  items.cap.push(boxItem(x, 0.25, 0, wx, 4.5, wz, t0, t1, 'rise', { lift: 4 }));
  const n = Math.max(2, Math.round(wx / 5)), m = Math.max(2, Math.round(wz / 5));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const px = x - wx / 2 + (i + 0.5) * wx / n, pz = -wz / 2 + (j + 0.5) * wz / m;
    items.pile.push({ p: V(px, bed - deep / 2 + 0.5, pz), s: V(1.6, deep + (-2 - bed) + 1, 1.6), t0, t1: t0 + (t1 - t0) * 0.5, mode: 'rise', lift: deep });
  }
  return 2.5;
}

function newPierItems() { return { col: [], cap: [], pile: [], beam: [] }; }
function flushPierItems(B, it, color = COL.pier) {
  B.add(GEO.box, M(color), it.col);
  B.add(GEO.box, M(COL.cap), it.cap);
  B.add(GEO.cyl6, M(COL.concreteDark), it.pile);
  B.add(GEO.box, M(color), it.beam);
}
// Twin-column pier under a deck of width W, top at yTop.
function twinPier(B, it, x, yTop, W, t0, t1, opts = {}) {
  const y0 = foundation(B, it, x, opts.capX ?? 9, W * 0.85, t0, lerp(t0, t1, 0.25));
  const h = yTop - 1.6 - y0;
  if (h <= 0.5) return;
  const cx = opts.colX ?? Math.max(2.2, W * 0.1), cz = opts.colZ ?? Math.max(2.4, W * 0.12), off = W * 0.3;
  const [g0, g1] = win(t0, t1, 0.25, 0.9);
  for (const s of opts.single ? [0] : [-1, 1]) it.col.push(boxItem(x, y0 + h / 2, s * off, cx, h, opts.single ? W * 0.3 : cz, g0, g1, 'grow'));
  it.beam.push(boxItem(x, yTop - 0.8, 0, cx + 0.6, 1.6, W * 0.82, g1, t1, 'lift', { lift: 3 }));
}

export function deckBatches(B, segs, W, D, kind, color, extra = {}) {
  const [outer, holes] = deckSection(kind, W, D);
  const mats = sectionMats(color, COL.cut);
  B.sectionMats.push(mats);
  return B.add(sectionGeo(outer, holes), mats, segs.map(s => ({
    p: V(s.xc, s.y, 0), s: V(s.len * 1.002, s.scaleY ?? 1, 1), q: s.q, t0: s.t0, t1: s.t1, mode: s.mode ?? 'rise', lift: s.lift ?? 5,
    r0: s.r0, ...extra,
  })));
}

// Road surface, lane marks, barriers and lamps on a list of segments, all appearing in [f0, f1].
export function roadFinish(B, segs, W, lanes, f0, f1, opts = {}) {
  const asph = [], marks = [], bar = [], lamps = [], heads = [];
  const n = segs.length, rw = W - (opts.edge ?? 1.6) * 2;
  const order = s => clamp01((s.xc - opts.x0) / (opts.x1 - opts.x0 || 1));
  for (const s of segs) {
    const t = lerp(f0, f1 * 0.98 + f0 * 0.02, order(s)), t1 = t + 0.004;
    asph.push({ p: V(s.xc, s.y + 0.08, 0), s: V(s.len, 0.16, rw), q: s.q, t0: t, t1, mode: 'pop' });
    for (const z of [-1, 1]) bar.push({ p: V(s.xc, s.y + 0.55, z * (W / 2 - 0.4)), s: V(s.len, 1.0, 0.45), q: s.q, t0: t, t1, mode: 'pop' });
    const per = lanes / 2;
    for (let j = 1; j < lanes; j++) {
      const z = -rw / 2 + j * rw / lanes;
      const solid = j === per;
      if (solid) { for (const dz of [-0.25, 0.25]) marks.push({ p: V(s.xc, s.y + 0.18, z + dz), s: V(s.len, 0.03, 0.18), q: s.q, t0: t1, t1: t1 + 0.004, mode: 'pop' }); }
      else marks.push({ p: V(s.xc, s.y + 0.18, z), s: V(s.len * 0.45, 0.03, 0.18), q: s.q, t0: t1, t1: t1 + 0.004, mode: 'pop' });
    }
  }
  const step = opts.lampEvery ?? 48;
  for (let k = 0; k < n; k++) {
    const s = segs[k];
    if (Math.floor(s.x0 / step) === Math.floor(s.x1 / step)) continue;
    const t = lerp(f0, f1, order(s)) + 0.006;
    for (const z of [-1, 1]) {
      lamps.push({ p: V(s.xc, s.y + 5, z * (W / 2 - 0.4)), s: V(0.25, 10, 0.25), t0: t, t1: t + 0.004, mode: 'grow' });
      heads.push({ p: V(s.xc, s.y + 10, z * (W / 2 - 1.4)), s: V(0.6, 0.3, 2), t0: t + 0.004, t1: t + 0.006, mode: 'pop' });
    }
  }
  B.add(GEO.box, M(COL.asphalt, { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), asph, { shadow: false, receive: false });
  B.add(GEO.box, M(COL.mark, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }), marks, { shadow: false });
  B.add(GEO.box, M(opts.barrier ?? COL.concrete), bar);
  B.add(GEO.box, M(COL.steel), lamps);
  B.add(GEO.box, M(COL.steelDark), heads, { shadow: false });
  return { asph, marks, bar, lamps, heads };
}

export function splitSpans(x0, spans, segLen) {
  const segs = [];
  let x = x0;
  spans.forEach((len, si) => {
    const n = Math.max(1, Math.round(len / segLen));
    for (let k = 0; k < n; k++) {
      const a = x + k * len / n, b = x + (k + 1) * len / n;
      segs.push({ x0: a, x1: b, xc: (a + b) / 2, len: b - a, span: si });
    }
    x += len;
  });
  return segs;
}

// Small yellow form traveller / lifting frame. Origin at deck level, frame overhangs +x.
function traveller(W) {
  const g = new THREE.Group();
  const m = M(COL.traveller), d = M(COL.steelDark);
  const add = (sx, sy, sz, x, y, z, mm = m) => { const o = new THREE.Mesh(GEO.box, mm); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  for (const z of [-W * 0.3, W * 0.3]) { add(10, 0.8, 0.8, 2, 4.5, z); add(0.6, 4.5, 0.6, -2, 2.2, z); add(0.6, 4.5, 0.6, 5, 2.2, z); }
  add(0.8, 0.8, W * 0.7, 6.5, 4.5, 0);
  add(1.0, 3.5, W * 0.5, 6.5, -1.6, 0, d);
  return g;
}

// ---------------------------------------------------------------- approach viaducts and islands
function approach(B, A, ends, timing) {
  const W = A.width ?? B.W, D = A.depth ?? 2.4, out = { segs: [], xs: [] };
  const pierIt = newPierItems(), segs = [];
  for (const side of ['left', 'right']) {
    const list = A[side];
    if (!list || !list.length) continue;
    const dir = side === 'left' ? -1 : 1;
    const xs = ends[side], yS = ends[side + 'Y'], len = sum(list), yE = A[side + 'EndY'] ?? A.endY ?? 8;
    out[side + 'End'] = xs + dir * len; out[side + 'EndY'] = yE;
    const yAt = x => lerp(yS, yE, smooth(clamp01(Math.abs(x - xs) / len)));
    B.roadFns.push({ x0: Math.min(xs, xs + dir * len), x1: Math.max(xs, xs + dir * len), f: yAt });
    let x = xs;
    const n = list.length;
    list.forEach((sl, k) => {
      const xa = x, xb = x + dir * sl;
      // built from the far (land) end toward the main bridge
      const f = (n - 1 - k) / Math.max(1, n - 1);
      const [t0, t1] = win(timing[0], timing[1], f * 0.8, f * 0.8 + 0.2);
      if (k > 0) twinPier(B, pierIt, xa, yAt(xa) - D, W, t0 - 0.05, t0 - 0.005);
      const xc = (xa + xb) / 2, ya = yAt(xa), yb = yAt(xb);
      const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.atan((yb - ya) / (xb - xa)));
      segs.push({ x0: Math.min(xa, xb), x1: Math.max(xa, xb), xc, len: Math.hypot(sl, yb - ya), y: (ya + yb) / 2, q, t0, t1: t0 + 0.02, mode: 'lift', lift: 6 });
      x = xb;
    });
    // abutment block at the land end
    const xe = xs + dir * len, g = B.groundAt(xe);
    pierIt.cap.push(boxItem(xe + dir * 6, (Math.max(g, 0) + yE) / 2 - 1, 0, 14, Math.max(2, yE - Math.max(g, 0) + 2), W + 2, timing[0], timing[0] + 0.03, 'grow'));
  }
  flushPierItems(B, pierIt);
  deckBatches(B, segs, W, D, 'tee', COL.concrete);
  out.segs = segs;
  return out;
}

// Artificial island (HZMB / Cần Giờ style): steel cylinders driven in a ring, filled, armoured, then the road
// dives into a tunnel portal. The immersed tunnel itself is a placeholder for the tunnel session.
function island(B, I, xStart, roadY, timing, finish) {
  const dir = I.dir ?? 1, Lx = I.length ?? 600, Wz = I.width ?? 180;
  const cx = xStart + dir * Lx / 2, a = Lx / 2, b = Wz / 2;
  const cyl = [], rocks = [], fill = [], bld = [], road = [], tube = [];
  const per = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  const n = Math.round(per / 24), [c0, c1] = win(timing[0], timing[1], 0, 0.55);
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const x = cx + Math.cos(th) * a, z = Math.sin(th) * b;
    const t = lerp(c0, c1, i / n);
    cyl.push({ p: V(x, -12, z), s: V(22, 34, 22), t0: t, t1: t + 0.02, mode: 'lift', lift: 40 });
    for (let k = 0; k < 3; k++) {
      const r = 1.08 + k * 0.035, x2 = cx + Math.cos(th + k * 0.02) * a * r, z2 = Math.sin(th + k * 0.02) * b * r;
      rocks.push({ p: V(x2, 1.2 - k * 1.5, z2), s: V(9, 5, 9), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3 * k, th * 3, 0.2)), t0: lerp(timing[0], timing[1], 0.82) + 0.02 * (i / n), t1: lerp(timing[0], timing[1], 0.86) + 0.02 * (i / n), mode: 'pop', color: jitter(COL.rock, B.rand, 0.12) });
    }
  }
  const [f0, f1] = win(timing[0], timing[1], 0.55, 0.85);
  const fillGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
  fillGeo.scale(a, 1, b);
  fill.push({ p: V(cx, -5, 0), s: V(0.98, 14, 0.98), t0: f0, t1: f1, mode: 'grow' });
  B.add(GEO.cyl, M(COL.steel, { metalness: 0.3, roughness: 0.5 }), cyl);
  B.add(fillGeo, M(COL.island), fill);
  B.add(new THREE.DodecahedronGeometry(0.6, 0), M(0xffffff, { flatShading: true }), rocks);
  // road ramp down to the portal, portal building, tunnel tube placeholder
  // đường xuống sát mặt đảo rồi chui vào nhà cửa hầm; phần dốc xuống đáy biển nằm khuất trong nhà và dưới cát
  const xp = cx + dir * a * 0.35, depth = 2.8, asph = [];
  const segN = 16;
  for (let i = 0; i < segN; i++) {
    const xa = xStart + dir * (i / segN) * (xp - xStart) * dir, xb = xStart + dir * ((i + 1) / segN) * (xp - xStart) * dir;
    const ya = lerp(roadY, depth, smooth(i / segN)), yb = lerp(roadY, depth, smooth((i + 1) / segN));
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.atan((yb - ya) / (xb - xa)));
    const x = (xa + xb) / 2, y = (ya + yb) / 2, len = Math.abs(xb - xa) + 0.5, tt = { t0: finish[0], t1: finish[0] + 0.02, mode: 'pop' };
    road.push({ p: V(x, y - 0.6, 0), s: V(len, 1.2, 33), q, ...tt }, { p: V(x, Math.min(ya, yb) / 2 - 0.7, 0), s: V(len, Math.min(ya, yb), 31), ...tt });
    for (const z of [-1, 1]) road.push({ p: V(x, y + 0.5, z * 16.2), s: V(len, 1.1, 0.5), q, ...tt });
    asph.push({ p: V(x, y + 0.06, 0), s: V(len, 0.14, 31.5), q, ...tt });
  }
  for (const z of [-1, 1]) asph.push({ p: V(xp - dir * 5.2, depth + 3.6, z * 8), s: V(0.6, 7, 14), t0: finish[0] + 0.02, t1: finish[0] + 0.05, mode: 'pop' });
  bld.push({ p: V(xp + dir * 30, 9, 0), s: V(70, 18, 70), t0: finish[0] + 0.02, t1: finish[0] + 0.05, mode: 'grow', color: COL.roof });
  bld.push({ p: V(xp + dir * 30, 19, 0), s: V(40, 3, 60), t0: finish[0] + 0.04, t1: finish[0] + 0.06, mode: 'pop', color: COL.glass });
  bld.push({ p: V(xp + dir * 110, 7, 45 * (I.side ?? 1)), s: V(60, 14, 40), t0: finish[0] + 0.04, t1: finish[0] + 0.07, mode: 'grow', color: 0xf0e6d2 });
  B.add(GEO.box, M(COL.concrete), road);
  B.add(GEO.box, M(COL.asphalt), asph);
  B.add(GEO.box, M(0xffffff), bld);
  // immersed tunnel: dredged trench, then box elements floated out and lowered one after another onto the bed,
  // joined end to end; inside, two road bores (visible in section cuts) with traffic once open.
  const nT = I.tubes ?? 6, eL = I.elementLen ?? 180, tW = 37.95, tH = 11.4, bed = I.bed ?? Math.min(B.groundAt(xp + dir * 300), -10);
  const ty = bed - 1.5, tube0 = xp + dir * 8;
  const trench = [];
  for (let k = 0; k < nT; k++) trench.push(boxItem(tube0 + dir * (k + 0.5) * eL, bed + 0.05, 0, eL, 0.3, tW + 24, lerp(timing[0], finish[0], 0.45), lerp(timing[0], finish[0], 0.5), 'pop'));
  B.add(GEO.box, M(0x5c4f3c, { roughness: 1 }), trench, { shadow: false, receive: false });
  const tubeSegs = [], wins = [];
  for (let k = 0; k < nT; k++) {
    const t0 = lerp(timing[0], finish[0], 0.5 + 0.45 * k / nT), t1 = t0 + 0.45 / nT * (finish[0] - timing[0]) * 0.9;
    tubeSegs.push({ xc: tube0 + dir * (k + 0.5) * eL, len: eL - 0.4, y: ty + tH / 2, t0, t1, mode: 'rise', lift: -ty + tH / 2 });
    wins.push([t0, t1, tube0 + dir * (k + 0.5) * eL]);
  }
  const hw = tW / 2, wall = 1.2;
  const outerT = [[-hw, 0], [hw, 0], [hw, -tH], [-hw, -tH]];
  const bore = s0 => [[s0 * 1.2, -1.2], [s0 * (hw - wall), -1.2], [s0 * (hw - wall), -tH + 1.6], [s0 * 1.2, -tH + 1.6]];
  const tg = sectionGeo(outerT, [bore(1), bore(-1).reverse()]);
  const tm = sectionMats(COL.tube, COL.cut); B.sectionMats.push(tm);
  // in a lengthwise (z) cut the tube turns see-through so the bores and the traffic inside show
  B.updaters.push(() => { const g = !!(B.cut && B.cut.axis === 'z'); for (const m of tm) { if (m.transparent !== g) m.needsUpdate = true; m.transparent = g; m.opacity = g ? 0.2 : 1; m.depthWrite = !g; } });
  B.add(tg, tm, tubeSegs.map(sg => ({ p: V(sg.xc, sg.y + tH / 2, 0), s: V(sg.len, 1, 1), t0: sg.t0, t1: sg.t1, mode: 'rise', lift: sg.lift })));
  // pontoon crane lowering the current element
  const pont = new THREE.Group();
  for (const z of [-1, 1]) { const o = new THREE.Mesh(GEO.box, M(COL.traveller)); o.scale.set(70, 5, 12); o.position.set(0, 1.5, z * (hw + 10)); o.castShadow = true; pont.add(o); }
  for (const x of [-25, 25]) { const o = new THREE.Mesh(GEO.box, M(COL.temp)); o.scale.set(3, 3, tW + 30); o.position.set(x, 14, 0); pont.add(o); for (const z of [-1, 1]) { const l = new THREE.Mesh(GEO.box, M(COL.temp)); l.scale.set(2, 12, 2); l.position.set(x, 8, z * (hw + 10)); pont.add(l); } }
  B.obj(pont);
  // cars inside the finished tunnel
  const tcars = [];
  for (let k = 0; k < nT * 6; k++) { const z = (k % 2 ? 1 : -1) * (hw / 2 + (k % 4 < 2 ? -2 : 2)); tcars.push(boxItem(tube0 + dir * (k * eL / 6 + 12), ty + 2.2, z, 4.4, 1.6, 1.9, finish[1] - 0.01, finish[1], 'pop', { color: [0xd8382b, 0xf3f0e6, 0x2f7fd6, 0xf2b705][k % 4] })); }
  B.add(GEO.box, M(0xffffff), tcars, { shadow: false });
  B.updaters.push(p => {
    const cur = wins.find(([t0, t1]) => p >= t0 - 0.01 && p < t1);
    pont.visible = !!cur && !(B.cut && cur[2] > B.cut.offset);
    if (cur) pont.position.set(cur[2], 0, 0);
  });
  B.roadFns.push({ x0: Math.min(xStart, xp), x1: Math.max(xStart, xp), f: x => lerp(roadY, depth, smooth(clamp01((x - xStart) / (xp - xStart)))) });
  B.roadFns.push({ x0: Math.min(xp, tube0 + dir * nT * eL), x1: Math.max(xp, tube0 + dir * nT * eL), f: () => ty + 0.6 });
  B.tunnelEnd = tube0 + dir * nT * eL;
  B.tunnel = { x0: tube0, x1: tube0 + dir * nT * eL, y: ty, w: tW, h: tH };
  return { cx, a, b, portal: V(xp, depth, 0), end: cx + dir * a, tunnel: B.tunnel };
}

// ---------------------------------------------------------------- balanced cantilever spans (đúc hẫng dầm hộp)
// Piers at every boundary; from each interior pier a pier table (K0), then symmetric segments with form
// travellers until the cantilevers meet; closure segments (hợp long); end spans finished on falsework.
function cantileverSpans(B, { x0, spans, yAt, W, dPier, dMid, segLen = 4, piersW, cantW, finW }) {
  const xb = [x0]; spans.forEach(s => xb.push(xb[xb.length - 1] + s));
  const pit = newPierItems(), segs = [];
  const inner = xb.slice(1, -1);
  inner.forEach((x, i) => twinPier(B, pit, x, yAt(x) - dPier, W, ...win(piersW[0], piersW[1], i * 0.08, 0.55 + i * 0.08), { single: true, colX: 6 }));
  const L = sum(spans), dmax = Math.max(...spans) / 2;
  for (const s of splitSpans(x0, spans, segLen)) {
    let best = Infinity, xp = null;
    for (const x of inner) if (Math.abs(s.xc - x) < best) { best = Math.abs(s.xc - x); xp = x; }
    const endSpan = s.span === 0 || s.span === spans.length - 1;
    const half = spans[s.span] / 2;
    const toPier = endSpan ? Math.abs(s.xc - (s.span === 0 ? xb[1] : xb[xb.length - 2])) : best;
    const depthHere = lerp(dMid, dPier, (1 - Math.min(1, toPier / half)) ** 2);
    let t0;
    if (endSpan && toPier > half * 0.9) t0 = lerp(cantW[1], finW[0], 0.5); // end part cast on falsework
    else if (Math.abs(toPier - half) < segLen * 0.6 && !endSpan) t0 = lerp(cantW[1], finW[0], 0.2); // closure
    else t0 = lerp(cantW[0], cantW[1], Math.min(1, toPier / dmax) * 0.98);
    segs.push({ ...s, y: yAt(s.xc), scaleY: depthHere / dPier, t0, t1: t0 + 0.008, mode: 'pop', xp });
  }
  flushPierItems(B, pit);
  deckBatches(B, segs, W, dPier, 'box', COL.concrete);
  // form travellers riding the tips
  const trav = [];
  for (const xp of inner) for (const s of [-1, 1]) {
    const o = traveller(W); o.rotation.y = s > 0 ? 0 : Math.PI; B.obj(o); trav.push({ o, xp, s });
  }
  const tipAt = p => clamp01((p - cantW[0]) / (cantW[1] - cantW[0]) / 0.98) * dmax;
  B.updaters.push(p => {
    const d = tipAt(p), on = p > cantW[0] && p < cantW[1];
    for (const { o, xp, s } of trav) {
      const x = xp + s * (d + segLen * 0.5);
      o.visible = on && x > xb[0] + 2 && x < xb[xb.length - 1] - 2;
      o.position.set(x, yAt(x), 0);
    }
  });
  return { segs, xb, inner, tipAt, dmax, L };
}

// ---------------------------------------------------------------- type: cable-stayed
function cableStayed(B, P) {
  const spans = P.spans ?? [40, 150, 550, 150, 40];
  const L = sum(spans), W = P.width ?? 24, D = P.depth ?? 3, top = P.deckY ?? 42;
  const deckY = x => top + (P.camber ?? 0) * (1 - (2 * x / L) ** 2) + (P.grade ?? 0) * x;
  const xb = [-L / 2]; spans.forEach(s => xb.push(xb[xb.length - 1] + s));
  const shape = P.pylonShape ?? 'invY', onDeck = shape === 'millau';
  const pylonIdx = P.pylons ?? [2, 3], pylX = pylonIdx.map(i => xb[i]);
  const H = P.pylonHeight ?? 175; // above water, or above deck when the pylon stands on the deck
  const method = P.method ?? (onDeck ? 'launch' : 'cantilever');
  const nSt = P.stays ?? 18, planes = P.planes ?? (onDeck ? 'center' : 'edge');
  const color = P.deckColor ?? (onDeck ? COL.steelWhite : COL.concrete);
  const kind = P.deckKind ?? (onDeck ? 'steelbox' : 'box');
  B.W = W; B.L = L; B.deckY = deckY;
  const S = method === 'launch'
    ? { found: [0, 0.06], piers: [0.04, 0.32], temp: [0.26, 0.38], launch: [0.38, 0.72], pylons: [0.72, 0.84], stays: [0.8, 0.93], finish: [0.93, 1] }
    : { found: [0, 0.08], pylon: [0.06, 0.36], deck: [0.36, 0.86], closure: [0.86, 0.9], finish: [0.9, 1] };
  const pit = newPierItems();
  const pyl = [], cross = [], stays = [], cranes = [];
  const pylTop = xp => (onDeck ? deckY(xp) + H : H);
  const segLen = P.segLen ?? (method === 'launch' ? 17 : 12);
  const segs = splitSpans(-L / 2, spans, segLen);

  // --- piers
  const pierPlan = [];
  xb.forEach((x, i) => {
    const isPyl = pylonIdx.includes(i) && !onDeck;
    const g = B.groundAt(x), yTop = deckY(x) - D;
    if (isPyl) return;
    if (g > yTop - 4) { // abutment on land
      pit.cap.push(boxItem(x - Math.sign(x) * 4, (g + deckY(x)) / 2 - 2, 0, 16, Math.max(4, deckY(x) - g + 4), W + 4, S.found[0], S.found[1], 'grow'));
      return;
    }
    pierPlan.push(i);
    if (shape === 'millau') return; // drawn as tapered meshes below
    twinPier(B, pit, x, yTop, W, ...(method === 'launch' ? S.piers : win(S.found[0], S.pylon[1], 0, 0.5)));
  });

  // Millau-style tapered piers that split into two legs near the top (smooth growth with a clip plane).
  const growMeshes = [];
  if (shape === 'millau') {
    for (const i of pierPlan) {
      const x = xb[i], y0 = foundation(B, pit, x, 30, 26, S.found[0], S.found[1], 12), yT = deckY(x) - D - 0.6, h = yT - y0;
      const split = Math.min(90, h * 0.42), ys = yT - split;
      const plane = new THREE.Plane(V(0, -1, 0), y0);
      const m = new THREE.MeshStandardMaterial({ color: COL.pier, roughness: 0.85, clippingPlanes: [plane], clipShadows: true });
      const bx = 17 + h * 0.03, bz = 10 + h * 0.03;
      const body = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1);
      body.rotateY(Math.PI / 4);
      const g1 = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.62, Math.SQRT1_2, 1, 4, 1); g1.rotateY(Math.PI / 4);
      const grp = new THREE.Group();
      const lower = new THREE.Mesh(g1, m); lower.scale.set(bx, ys - y0, bz); lower.position.set(x, (y0 + ys) / 2, 0);
      grp.add(lower);
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(body, m); leg.scale.set(bx * 0.62 * 0.32, split, bz * 0.62); leg.position.set(x + s * bx * 0.62 * 0.32, ys + split / 2, 0);
        grp.add(leg);
      }
      grp.traverse(o => { o.castShadow = o.receiveShadow = true; });
      B.obj(grp);
      const ring = new THREE.Mesh(GEO.box, M(COL.traveller)); ring.scale.set(bx * 0.75, 4, bz * 1.1); B.obj(ring);
      const tw = win(S.piers[0], S.piers[1], 0.05, 1);
      growMeshes.push({ grp, plane, y0, y1: yT, t: tw, x, ring, bx, bz, ys });
    }
    B.updaters.push(p => {
      for (const g of growMeshes) {
        const k = clamp01((p - g.t[0]) / (g.t[1] - g.t[0]));
        const y = g.y0 + (g.y1 - g.y0) * k;
        g.plane.constant = y;
        g.grp.visible = k > 0 && !(B.cut && g.x > B.cut.offset);
        g.ring.visible = k > 0 && k < 1 && g.grp.visible;
        const w = y < g.ys ? lerp(1, 0.62, (y - g.y0) / (g.ys - g.y0)) : 0.62;
        g.ring.scale.set(g.bx * w + 1, 4, g.bz * (y < g.ys ? w : 0.62) + 1);
        g.ring.position.set(g.x, y - 1.5, 0);
      }
    });
  }

  // --- pylons and stay geometry (anchors)
  const pylonParts = (xp, tw) => {
    const y0 = onDeck ? deckY(xp) : foundation(B, pit, xp, 30, W + 16, S.found[0], S.found[1], P.pileDepth ?? 24);
    const yH = pylTop(xp), dk = deckY(xp);
    const items = [];
    const leg = (a, b, sx, sz, t0, t1) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      items.push({ p: a.clone().add(b).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), s: V(sx, len, sz), t0, t1, mode: 'grow' });
    };
    const [a0, a1] = tw, mid = lerp(a0, a1, 0.55);
    let anchorZ = z => z, yLo, yM;
    if (shape === 'invY') {
      yM = dk + 0.34 * (yH - dk);
      const z0 = W / 2 + 3.5;
      for (const s of [-1, 1]) leg(V(xp, y0, s * z0), V(xp, yM, s * 1.8), 7, 4.5, a0, mid);
      leg(V(xp, yM - 2, 0), V(xp, yH, 0), 7.5, 7, mid, a1);
      const yc = dk - D - 1.5, zc = lerp(z0, 1.8, (yc - y0) / (yM - y0));
      cross.push(boxItem(xp, yc, 0, 6, 3, zc * 2, lerp(a0, mid, (yc - y0) / (yM - y0)), lerp(a0, mid, (yc - y0) / (yM - y0)) + 0.01, 'pop'));
      anchorZ = z => Math.sign(z) * 1.6; yLo = yM + 8;
    } else if (shape === 'H') {
      const z0 = W / 2 + 2.5;
      for (const s of [-1, 1]) leg(V(xp, y0, s * z0), V(xp, yH, s * z0), 7, 6, a0, a1);
      for (const yc of [dk - D - 1.5, dk + 0.62 * (yH - dk), yH - 6]) {
        const f = (yc - y0) / (yH - y0);
        cross.push(boxItem(xp, yc, 0, 5, 4, z0 * 2, lerp(a0, a1, f), lerp(a0, a1, f) + 0.01, 'pop'));
      }
      anchorZ = z => Math.sign(z) * z0; yLo = dk + 0.45 * (yH - dk); yM = yH;
    } else if (shape === 'A') {
      const z0 = W / 2 + 3.5;
      for (const s of [-1, 1]) leg(V(xp, y0, s * z0), V(xp, yH, s * 2.2), 6.5, 5, a0, a1);
      const yc = dk - D - 1.5, f = (yc - y0) / (yH - y0);
      cross.push(boxItem(xp, yc, 0, 5, 3, lerp(z0, 2.2, f) * 2, lerp(a0, a1, f), lerp(a0, a1, f) + 0.01, 'pop'));
      anchorZ = z => Math.sign(z) * 2.4; yLo = dk + 0.55 * (yH - dk); yM = yH;
    } else { // millau: inverted V along the axis, standing on the deck, single mast, central cable plane
      yM = dk + 0.36 * (yH - dk);
      for (const s of [-1, 1]) leg(V(xp + s * 15, dk, 0), V(xp + s * 1.4, yM, 0), 3.2, 4.5, a0, mid);
      leg(V(xp, yM - 1, 0), V(xp, yH, 0), 4, 4.5, mid, a1);
      anchorZ = () => 0; yLo = yM + 6;
    }
    pyl.push(...items);
    return { y0, yH, yLo, anchorZ, items, xp };
  };
  const pyls = pylX.map(xp => pylonParts(xp, method === 'launch' ? S.pylons : S.pylon));
  // soil layers behind the pylon foundations, shown only in a lengthwise (z) section cut
  if (P.soilSection) {
    const span0 = Math.min(...pylX) - 700, span1 = Math.max(...pylX) + 700;
    const soil = strataWall(B.groundAt, { axis: 'z', at: -(W / 2 + 14), a0: span0, a1: span1, layers: P.soilSection.layers ?? STRATA.river, chunk: 20 });
    B.obj(soil);
    B.updaters.push(() => { soil.visible = !!(B.cut && B.cut.axis === 'z'); });
  }
  B.add(GEO.box, M(onDeck ? COL.steelWhite : COL.pier), pyl);
  B.add(GEO.box, M(COL.cap), cross);

  // stay anchors for each pylon and side
  const zPl = planes === 'center' ? [0] : [-(W / 2 - 1), W / 2 - 1];
  const stayList = [];
  pyls.forEach((py, pi) => {
    for (const s of [-1, 1]) {
      const nb = pylX[pi + s];
      const reach = Math.min(s < 0 ? py.xp - xb[0] : xb[xb.length - 1] - py.xp, nb != null ? Math.abs(nb - py.xp) / 2 : Infinity) * 0.93;
      const d0 = P.stayStart ?? Math.max(14, reach * 0.06);
      for (let i = 0; i < nSt; i++) {
        const d = d0 + (reach - d0) * (nSt > 1 ? i / (nSt - 1) : 1);
        const xd = py.xp + s * d;
        const ya = py.yLo + (py.yH - 3 - py.yLo) * (nSt > 1 ? i / (nSt - 1) : 1);
        for (const z of zPl) stayList.push({ pi, s, i, d, a: V(py.xp + s * (onDeck ? 0.9 : 0.6), ya, py.anchorZ(z)), b: V(xd, deckY(xd) + 0.4, z) });
      }
    }
  });
  const stayR = P.stayThick ?? 0.55;

  let frontierFn, deckSegsBatch;
  if (method === 'cantilever') {
    // tower cranes beside each pylon
    for (const py of pyls) {
      const c = simpleCrane(py.yH + 10, 45); c.position.set(py.xp - 12, py.y0, -(W / 2 + 14)); c.rotation.y = 0.6; B.obj(c);
      cranes.push(c);
    }
    let dmax = 0;
    for (const s of segs) {
      let best = Infinity, xp = 0;
      for (const x of pylX) if (Math.abs(s.xc - x) < best) { best = Math.abs(s.xc - x); xp = x; }
      s.d = best; s.xp = xp; dmax = Math.max(dmax, best);
    }
    const [D0, D1] = S.deck;
    const tOf = d => lerp(D0, D1, (d / dmax) * 0.97);
    for (const s of segs) {
      const closure = s.d > dmax - segLen * 0.8 && Math.abs(s.xc) < segLen * 1.5;
      s.t0 = closure ? lerp(S.closure[0], S.closure[1], 0.3) : tOf(Math.max(0, s.d - segLen / 2));
      s.t1 = s.t0 + (closure ? 0.02 : 0.01);
      s.y = deckY(s.xc); s.mode = 'rise'; s.lift = 6;
    }
    deckSegsBatch = deckBatches(B, segs, W, D, kind, color);
    for (const st of stayList) {
      const t0 = tOf(st.d) + 0.008;
      stays.push(lineItem(st.a, st.b, stayR, t0, t0 + 0.008));
    }
    const trav = [];
    for (const py of pyls) for (const s of [-1, 1]) {
      const o = traveller(W); o.rotation.y = s > 0 ? 0 : Math.PI; B.obj(o);
      const reach = s < 0 ? py.xp - xb[0] : xb[xb.length - 1] - py.xp;
      trav.push({ o, xp: py.xp, s, reach });
    }
    const tip = p => clamp01((p - D0) / (D1 - D0) / 0.97) * dmax;
    B.updaters.push(p => {
      const d = tip(p);
      for (const t of trav) {
        const x = t.xp + t.s * (d + 2);
        t.o.visible = p > D0 && p < S.closure[1] && d < t.reach - 3 && !(B.cut && x > B.cut.offset);
        t.o.position.set(x, deckY(x), 0);
      }
      cranes.forEach((c, i) => { c.visible = p >= S.pylon[0] && p < S.closure[1] && !(B.cut && pyls[i].xp > B.cut.offset); c.userData.setHook(0.6 + 0.3 * Math.sin(p * 90 + i), 20 + 15 * Math.sin(p * 60)); });
    });
    frontierFn = p => {
      if (p < S.pylon[0]) return V(pylX[0], 4, 0);
      if (p < S.deck[0]) { const k = clamp01((p - S.pylon[0]) / (S.pylon[1] - S.pylon[0])); return V(pylX[0], lerp(pyls[0].y0, pyls[0].yH, k), 0); }
      if (p < S.closure[1]) { const x = Math.min(0, pylX[0] + tip(p)); return V(x, deckY(x), 0); }
      return V(0, deckY(0), 0);
    };
  } else {
    // ----- incremental launching (Millau): deck halves pushed from both abutments
    const [L0, L1] = S.launch;
    const frontOf = p => clamp01((p - L0) / (L1 - L0)); // 0 = at abutments, 1 = halves meet at x = 0
    const [outer, holes] = deckSection(kind, W, D);
    const mats = sectionMats(color, COL.cut); B.sectionMats.push(mats);
    const deck = new THREE.InstancedMesh(sectionGeo(outer, holes), mats, segs.length);
    deck.castShadow = deck.receiveShadow = true; deck.frustumCulled = false; B.obj(deck);
    const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), q0 = new THREE.Quaternion(), sc = V(1, 1, 1), pv = V(0, 0, 0);
    const yard = P.yard ?? 90;
    // launching noses
    const noses = [-1, 1].map(s => {
      const g = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const o = new THREE.Mesh(GEO.box, M(COL.temp)); o.scale.set(10, 3.2 - k * 0.4, W * 0.35); o.position.set(-s * (5 + k * 10), -1.6 - k * 0.2, 0); o.castShadow = true; g.add(o);
      }
      B.obj(g); return g;
    });
    // temporary towers in the long spans
    const temps = [];
    for (let i = 0; i < spans.length; i++) {
      if (spans[i] < 250) continue;
      const x = (xb[i] + xb[i + 1]) / 2, g = Math.max(B.groundAt(x), 0), yT = deckY(x) - D - 0.5, h = yT - g;
      const [t0, t1] = win(S.temp[0], S.temp[1], 0, 1);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) temps.push({ p: V(x + sx * 5, g + h / 2, sz * 5), s: V(1.4, h, 1.4), t0, t1, mode: 'grow', r0: 0.93, r1: 0.96 });
      for (let y = g + 18; y < yT; y += 18) {
        const tt = lerp(t0, t1, (y - g) / h);
        for (const sz of [-1, 1]) temps.push({ p: V(x, y, sz * 5), s: V(10, 0.8, 0.8), t0: tt, t1: tt + 0.004, mode: 'pop', r0: 0.93, r1: 0.96 });
        for (const sx of [-1, 1]) temps.push({ p: V(x + sx * 5, y, 0), s: V(0.8, 0.8, 10), t0: tt, t1: tt + 0.004, mode: 'pop', r0: 0.93, r1: 0.96 });
      }
      temps.push({ p: V(x, yT - 0.6, 0), s: V(14, 1.2, 14), t0: t1, t1: t1 + 0.004, mode: 'pop', r0: 0.93, r1: 0.96 });
    }
    B.add(GEO.box, M(COL.temp), temps);
    // pylons carried on the deck during launching: the first pylon in from each abutment
    const carried = [pyls[0], pyls[pyls.length - 1]].filter((v, i, a) => a.indexOf(v) === i);
    for (const py of carried) py.carried = py.xp < 0 ? -1 : 1;
    const carriedMeshes = carried.map(py => {
      const g = new THREE.Group();
      for (const it of py.items) {
        const o = new THREE.Mesh(GEO.box, M(COL.steelWhite)); o.position.copy(it.p).sub(V(py.xp, 0, 0)); o.quaternion.copy(it.q); o.scale.copy(it.s); o.castShadow = true; g.add(o);
      }
      // temporary stays
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const a = V(0, py.yLo + (py.yH - py.yLo) * (i / 3), 0), b = V(s * (40 + i * 30), deckY(py.xp) + 0.4, 0);
        const d = new THREE.Vector3().subVectors(b, a);
        const o = new THREE.Mesh(GEO.cyl6, M(COL.temp)); o.position.copy(a).add(b).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); o.scale.set(0.6, d.length(), 0.6); g.add(o);
      }
      B.obj(g); return { g, py };
    });
    // hide carried pylons' own batch items until launching is over
    for (const py of carried) for (const it of py.items) { it.t0 = it.t1 = L1; it.mode = 'pop'; }
    const shiftOf = (side, p) => (side < 0 ? -1 : 1) * (1 - frontOf(p)) * (L / 2);
    B.updaters.push(p => {
      const launching = p >= L0;
      segs.forEach((s, k) => {
        const side = s.xc < 0 ? -1 : 1, x = s.xc + shiftOf(side, p);
        const onSite = side < 0 ? x > -L / 2 - yard : x < L / 2 + yard;
        if (!launching || !onSite || (B.cut && x > B.cut.offset)) { deck.setMatrixAt(k, zero); return; }
        const xc = THREE.MathUtils.clamp(x, -L / 2 - yard, L / 2 + yard);
        pv.set(x, deckY(THREE.MathUtils.clamp(xc, -L / 2, L / 2)), 0); sc.set(s.len * 1.002, 1, 1);
        deck.setMatrixAt(k, m4.compose(pv, q0, sc));
      });
      deck.instanceMatrix.needsUpdate = true;
      noses.forEach((g, i) => {
        const side = i === 0 ? -1 : 1, x = shiftOf(side, p);
        g.visible = launching && p < L1 && !(B.cut && x > B.cut.offset);
        g.position.set(x, deckY(x), 0);
      });
      for (const { g, py } of carriedMeshes) {
        const x = py.xp + shiftOf(py.carried, p);
        const onSite = py.carried < 0 ? x > -L / 2 - yard : x < L / 2 + yard;
        g.visible = launching && p < L1 && onSite && !(B.cut && x > B.cut.offset);
        g.position.set(x, 0, 0);
        g.children.forEach((c, i) => { if (i >= py.items.length) c.visible = p < S.stays[1]; });
      }
    });
    deckSegsBatch = null;
    for (const st of stayList) {
      const t0 = lerp(S.stays[0], S.stays[1] - 0.01, (st.pi + st.i / nSt) / pyls.length);
      stays.push(lineItem(st.a, st.b, stayR, t0, t0 + 0.006));
    }
    frontierFn = p => {
      if (p < S.piers[1]) { const g = growMeshes[1] ?? growMeshes[0]; const k = clamp01((p - g.t[0]) / (g.t[1] - g.t[0])); return V(g.x, lerp(g.y0, g.y1, k), 0); }
      if (p < L0) { const x = (xb[1] + xb[2]) / 2, g = Math.max(0, B.groundAt(x)), k = clamp01((p - S.temp[0]) / (S.temp[1] - S.temp[0])); return V(x, g + (deckY(x) - D - g) * k, 0); }
      if (p < L1) { const x = shiftOf(-1, p); return V(x, deckY(x), 0); }
      if (p < S.pylons[1]) return V(pylX[1] ?? 0, deckY(0) + 40, 0);
      return V(0, deckY(0) + 30, 0);
    };
    B.launchFront = p => shiftOf(-1, p);
  }
  flushPierItems(B, pit);
  B.add(GEO.cyl6, M(P.stayColor ?? COL.stay), stays);

  // --- finish: road, barriers, lamps (and wind screens for Millau)
  const fin = S.finish;
  roadFinish(B, segs.map(s => ({ ...s, y: deckY(s.xc) })), W, P.lanes ?? 4, fin[0], fin[1], { x0: -L / 2, x1: L / 2, lampEvery: P.lampEvery ?? 60 });
  if (P.windScreen) {
    const ws = segs.flatMap(s => [-1, 1].map(z => ({ p: V(s.xc, deckY(s.xc) + 1.9, z * (W / 2 + 0.2)), s: V(s.len, 3, 0.15), t0: fin[0] + 0.03, t1: fin[0] + 0.05, mode: 'pop' })));
    B.add(GEO.box, M(COL.glass, { transparent: true, opacity: 0.45, roughness: 0.1 }), ws, { shadow: false });
  }
  B.ends = { left: -L / 2, right: L / 2, leftY: deckY(-L / 2), rightY: deckY(L / 2) };
  const stagesList = method === 'launch'
    ? [['found', 'Móng trụ'], ['piers', 'Trụ cầu leo cao (ván khuôn leo)'], ['temp', 'Trụ tạm bằng thép'], ['launch', 'Đẩy mặt cầu thép từ hai bờ'], ['pylons', 'Dựng tháp trên mặt cầu'], ['stays', 'Căng dây văng'], ['finish', 'Tháo trụ tạm, hoàn thiện mặt đường']]
    : [['found', 'Móng cọc khoan nhồi, bệ trụ'], ['pylon', 'Tháp cầu mọc lên'], ['deck', 'Đúc hẫng cân bằng, căng dây văng'], ['closure', 'Hợp long giữa nhịp'], ['finish', 'Hoàn thiện mặt cầu']];
  return {
    L, W, D, topY: Math.max(...pyls.map(p => p.yH)), deckTop: top, S,
    stages: stagesList.map(([id, label]) => ({ id, label, from: S[id][0], to: S[id][1] })),
    focus: [
      ...pyls.map((py, i) => ({ name: `pylon${i + 1}`, x: py.xp, y0: onDeck ? deckY(py.xp) : Math.max(0, py.y0), y1: py.yH })),
      ...(onDeck ? growMeshes.filter((g, i) => i % 2 === 1).map((g, i) => ({ name: `pier${i + 1}`, x: g.x, y0: g.y0, y1: g.y1 }))
        : [{ name: 'endL', x: xb[1], y0: Math.max(0, B.groundAt(xb[1])), y1: deckY(xb[1]) }, { name: 'endR', x: xb[xb.length - 2], y0: Math.max(0, B.groundAt(xb[xb.length - 2])), y1: deckY(xb[xb.length - 2]) }]),
      { name: 'mid', x: pylX.length > 1 ? (pylX[0] + pylX[1]) / 2 : 0, y0: deckY(0) - D - 2, y1: deckY(0) + 4, s: W * 3 },
    ],
    frontier: frontierFn, pylX, pyls, segs, cutX: P.cutX ?? (pylX.length > 1 ? (pylX[0] + pylX[1]) / 2 * 0.5 + pylX[0] * 0.5 : L * 0.2),
    approachW: method === 'launch' ? null : win(S.found[0], S.deck[1], 0.1, 0.55), finishW: fin,
  };
}

// ---------------------------------------------------------------- type: suspension
function suspension(B, P) {
  const Mn = P.mainSpan ?? 1280, sides = P.sideSpans ?? [343, 343];
  const L = Mn + sum(sides), W = P.width ?? 27.4, top = P.deckY ?? 67, Ht = P.towerHeight ?? 227;
  const sag = P.sag ?? Mn / 9, cz = P.cableZ ?? W / 2, D = P.depth ?? (P.deckKind === 'girder' ? 2.4 : 0.7);
  const xT = [-Mn / 2, Mn / 2], xA = [-Mn / 2 - sides[0], Mn / 2 + sides[1]];
  const deckY = x => top + (P.camber ?? 3) * (1 - (2 * x / L) ** 2);
  const color = P.color ?? COL.gg, kind = P.deckKind ?? 'truss';
  B.W = W; B.L = L; B.deckY = deckY;
  const S = { found: [0, 0.12], towers: [0.1, 0.36], catwalk: [0.36, 0.42], spin: [0.42, 0.62], hang: [0.62, 0.88], finish: [0.88, 1] };
  const pit = newPierItems(), tower = [], anch = [];
  // tower piers and towers
  const yTop = Ht - 2;
  for (const xt of xT) {
    const y0 = foundation(B, pit, xt, 50, W + 30, S.found[0], lerp(S.found[0], S.found[1], 0.6), 25);
    pit.cap.push(boxItem(xt, y0 + 4, 0, 40, 8, W + 24, lerp(S.found[0], S.found[1], 0.6), S.found[1], 'grow'));
    const yb = y0 + 8, h = Ht - yb, tiers = P.towerStyle === 'plain' ? 1 : 4;
    for (const s of [-1, 1]) {
      for (let k = 0; k < tiers; k++) {
        const ya = yb + h * k / tiers, yc = yb + h * (k + 1) / tiers;
        const sx = (P.legX ?? 10) * (1 - k * 0.12), sz = (P.legZ ?? 10) * (1 - k * 0.12);
        const [t0, t1] = win(S.towers[0], S.towers[1], k / tiers, (k + 1) / tiers);
        tower.push(boxItem(xt, (ya + yc) / 2, s * cz, sx, yc - ya, sz, t0, t1, 'grow'));
      }
    }
    const beams = P.towerStyle === 'plain' ? [deckY(xt) - D - 3, lerp(deckY(xt), Ht, 0.5), Ht - 3] : [deckY(xt) - D - 4, lerp(deckY(xt), Ht, 0.25), lerp(deckY(xt), Ht, 0.5), lerp(deckY(xt), Ht, 0.75), Ht - 3];
    for (const yc of beams) {
      const t = lerp(S.towers[0], S.towers[1], (yc - yb) / h);
      tower.push(boxItem(xt, yc, 0, 6, yc > Ht - 6 ? 6 : 5, cz * 2, t, t + 0.005, 'pop'));
    }
    tower.push(boxItem(xt, Ht + 1.5, 0, 9, 3, cz * 2 + 8, S.towers[1], S.towers[1] + 0.004, 'pop')); // saddles
  }
  // anchorages
  const yAnc = [];
  for (const xa of xA) {
    const g = Math.max(B.groundAt(xa), 2), h = 38;
    anch.push(boxItem(xa + Math.sign(xa) * 20, g + h / 2 - 2, 0, 60, h, W + 26, S.found[0], S.found[1], 'grow'));
    yAnc.push(g + h - 4);
  }
  B.add(GEO.box, M(color), tower);
  B.add(GEO.box, M(COL.concrete), anch);
  // fender (đê chắn) around the first tower pier: elliptical concrete wall built in the water, then pumped dry
  if (P.fender) {
    const [fa, fb] = P.fender === true ? [91 / 2, 47 / 2] : P.fender, fw = [], n = 40;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = V(xT[0] + Math.cos(a0) * fa, 0, Math.sin(a0) * fb), p1 = V(xT[0] + Math.cos(a1) * fa, 0, Math.sin(a1) * fb);
      const t = lerp(S.found[0], S.found[1] * 0.6, i / n);
      fw.push({ p: p0.clone().add(p1).multiplyScalar(0.5).setY(-3), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.atan2(p1.z - p0.z, p1.x - p0.x)), s: V(p0.distanceTo(p1) + 0.6, 14, 3), t0: t, t1: t + 0.01, mode: 'grow' });
    }
    B.add(GEO.box, M(COL.concrete), fw);
    const dry = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.4, 40), M(0x8a7a5a));
    dry.scale.set(fa - 1.6, 1, fb - 1.6); dry.position.set(xT[0], 0.15, 0); B.obj(dry);
    B.updaters.push(p => { dry.visible = p > S.found[1] * 0.65 && !(B.cut && xT[0] > B.cut.offset); });
  }
  flushPierItems(B, pit);
  // main cables (polyline), catwalks
  const cableY = x => {
    if (x >= xT[0] && x <= xT[1]) return yTop - sag * (1 - (2 * x / Mn) ** 2);
    const i = x < 0 ? 0 : 1, xa = xA[i], xt = xT[i], ya = yAnc[i];
    const t = (x - xt) / (xa - xt), fs = sag * ((sides[i] / Mn) ** 2);
    return lerp(yTop, ya, t) - 4 * fs * t * (1 - t);
  };
  B.cableY = cableY;
  const cab = [], cat = [];
  const R = P.cableThick ?? 1.6;
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push(lerp(xA[0], xT[0], i / 20));
  for (let i = 1; i <= 64; i++) pts.push(lerp(xT[0], xT[1], i / 64));
  for (let i = 1; i <= 20; i++) pts.push(lerp(xT[1], xA[1], i / 20));
  for (const z of [-cz, cz]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V(pts[i], cableY(pts[i]), z), b = V(pts[i + 1], cableY(pts[i + 1]), z);
      const it = lineItem(a, b, R, S.spin[0], S.spin[1]); it.mode = 'thick'; it.s.y = 1;
      const d = new THREE.Vector3().subVectors(b, a); it.p = a.clone().add(b).multiplyScalar(0.5); it.q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); it.s = V(R, d.length() + 0.4, R);
      cab.push(it);
      const dt = Math.min(Math.abs(pts[i] - xT[0]), Math.abs(pts[i] - xT[1])) / (Mn / 2);
      const tc = lerp(S.catwalk[0], S.catwalk[1], Math.min(1, dt) * 0.95);
      const cw = beamItem(a.clone().add(V(0, -1.6, 0)), b.clone().add(V(0, -1.6, 0)), 1, tc, tc + 0.004, { r0: S.finish[0], r1: S.finish[0] + 0.02 });
      cw.s.set(0.25, cw.s.y, 3.2); cw.mode = 'pop';
      cat.push(cw);
    }
  }
  B.add(GEO.cyl, M(P.cableColor ?? color, { roughness: 0.6 }), cab);
  B.add(GEO.box, M(0x6b5a48), cat, { shadow: false });
  // spinning wheels shuttle between the anchorages during cable spinning
  const wheels = [-cz, cz].map(z => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.35, 6, 16), M(COL.traveller)); w.userData.z = z; B.obj(w); return w;
  });
  B.updaters.push(p => {
    const on = p > S.spin[0] && p < S.spin[1];
    const ph = (p - S.spin[0]) / (S.spin[1] - S.spin[0]) * 5, tri = 1 - Math.abs((ph % 2) - 1);
    const x = lerp(xA[0], xA[1], tri);
    for (const w of wheels) { w.visible = on; w.position.set(x, cableY(x) + 2.4, w.userData.z); }
  });

  // deck segments and suspenders
  const sp = P.suspSpacing ?? 15.2;
  const segs = [];
  for (const [a, b] of [[xA[0] + 30, xT[0]], [xT[0], xT[1]], [xT[1], xA[1] - 30]]) {
    const n = Math.max(1, Math.round((b - a) / sp));
    for (let k = 0; k < n; k++) { const x0 = a + (b - a) * k / n, x1 = a + (b - a) * (k + 1) / n; segs.push({ x0, x1, xc: (x0 + x1) / 2, len: x1 - x0, main: a === xT[0] }); }
  }
  const order = P.deckOrder ?? 'towersOut';
  const [H0, H1] = S.hang;
  for (const s of segs) {
    let key;
    if (s.main) key = order === 'midOut' ? Math.abs(s.xc) / (Mn / 2) : 1 - Math.abs(s.xc) / (Mn / 2);
    else { const i = s.xc < 0 ? 0 : 1, dT = Math.abs(s.xc - xT[i]) / sides[i]; key = order === 'midOut' ? 1 - dT : dT; }
    s.key = key;
    s.t0 = lerp(H0, H1, key * 0.96); s.t1 = s.t0 + 0.012; s.y = deckY(s.xc); s.mode = 'rise'; s.lift = top - 4;
  }
  const deckB = deckBatches(B, segs, W, D, kind === 'girder' ? 'girder' : 'slab', kind === 'girder' ? color : COL.concrete);
  const attach = [deckB];
  if (kind === 'truss') { // stiffening truss below the slab, one panel per segment
    const tr = [], Dt = P.trussDepth ?? 7.6;
    for (const s of segs) {
      for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) {
        const yA = s.y - D, yB = s.y - D - Dt;
        const mk = (a, b) => { const it = beamItem(a, b, 0.7, s.t0, s.t1); it.mode = 'rise'; it.lift = s.lift; tr.push(it); };
        mk(V(s.x0, yB, z), V(s.x1, yB, z)); mk(V(s.x0, yA, z), V(s.x0, yB, z)); mk(V(s.x0, yA, z), V(s.x1, yB, z));
      }
      const fb = boxItem(s.xc, s.y - D - Dt, 0, 0.7, 0.7, W, s.t0, s.t1, 'rise', { lift: s.lift }); tr.push(fb);
    }
    B.add(GEO.box, M(color), tr);
  }
  // suspenders hang from the cable band to the deck edge
  const susp = [];
  for (const s of segs) {
    const x = s.x0;
    if (Math.min(Math.abs(x - xT[0]), Math.abs(x - xT[1])) < 6) continue;
    for (const z of [-cz, cz]) susp.push({ ...lineItem(V(x, cableY(x) - 0.8, z), V(x, deckY(x) + 0.2, z), P.suspThick ?? 0.45, s.t0 - 0.006, s.t0), seg: s });
  }
  const suspB = B.add(GEO.cyl6, M(P.cableColor ?? color), susp, { shadow: false });
  if (P.safetyNet) {
    const net = segs.filter(s => s.main).map(s => ({ p: V(s.xc, s.y - D - (P.trussDepth ?? 7.6) - 2.5, 0), s: V(s.len, 0.08, W + 9), t0: s.t0 + 0.012, t1: s.t0 + 0.014, mode: 'pop', r0: S.finish[0] + 0.05, r1: S.finish[0] + 0.06 }));
    const nm = new THREE.MeshStandardMaterial({ color: 0xf2e6b0, transparent: true, opacity: 0.55, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false });
    B.add(GEO.box, nm, net, { shadow: false });
  }
  const lanes = P.lanes ?? 6;
  const road = roadFinish(B, segs, W, lanes, S.finish[0], S.finish[1], { x0: xA[0], x1: xA[1], lampEvery: 50, edge: 1.2 });

  // ---- motion (Tacoma Narrows): torsion / vertical waves / collapse, applied after setProgress by props/bridge_motion.js
  const segIdx = new Map(segs.map((s, i) => [s, i]));
  const T = segs.map(() => new THREE.Matrix4());
  const tmp = new THREE.Matrix4(), rot = new THREE.Matrix4(), tr1 = new THREE.Matrix4(), tr2 = new THREE.Matrix4();
  const segAt = x => { let lo = 0, hi = segs.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (segs[m].x1 < x) lo = m + 1; else hi = m; } return lo; };
  B.motion = ({ torsionDeg = 0, vertical = 0, nodes = 1, vNodes = 2, t = 0, freq = 0.2, vFreq = 0.6, collapse = 0, p = 1 }) => {
    const w = 2 * Math.PI * freq * t, wv = 2 * Math.PI * vFreq * t;
    const lost = new Set();
    segs.forEach((s, i) => {
      let th = 0, dy = 0, rz = 0;
      const u = s.main ? (s.xc - xT[0]) / Mn : null;
      if (s.main) {
        th = THREE.MathUtils.degToRad(torsionDeg) * Math.sin(Math.PI * (nodes + 1) * u) * Math.sin(w);
        dy = vertical * Math.sin(Math.PI * vNodes * u) * Math.sin(wv);
      } else {
        const i0 = s.xc < 0 ? 0 : 1, us = Math.abs(s.xc - xA[i0]) / sides[i0];
        th = THREE.MathUtils.degToRad(torsionDeg) * 0.12 * Math.sin(Math.PI * us) * Math.sin(w + 1);
        dy = vertical * 0.25 * Math.sin(Math.PI * us) * Math.sin(wv + 0.7);
      }
      if (collapse > 0 && s.main) {
        const start = 0.05 + 0.5 * Math.abs(s.xc) / (Mn / 2) * (0.6 + 0.4 * Math.sin(i * 7.1) ** 2);
        const f = clamp01((collapse - start) / 0.35);
        if (f > 0) {
          lost.add(s);
          dy += -(top + 8) * f * f;
          th += f * (0.9 + 0.4 * Math.sin(i * 3.3)) * (i % 2 ? 1 : -1);
          rz = f * 0.25 * Math.sin(i * 1.7);
        }
      }
      const yc = s.y - D / 2;
      tr1.makeTranslation(-s.xc, -yc, 0); rot.makeRotationFromEuler(new THREE.Euler(th, 0, rz)); tr2.makeTranslation(s.xc, yc + dy, 0);
      T[i].copy(tr2).multiply(rot).multiply(tr1);
    });
    const applyB = (batch, segOf) => {
      if (!batch) return;
      batch.items.forEach((it, k) => {
        const s = segOf(it, k); if (s == null) return;
        const kk = Batch.k(it, p);
        tmp.copy(batch.matrixOf(it, kk));
        const sunk = lost.has(segs[s]) && T[s].elements[13] < -6;
        batch.mesh.setMatrixAt(k, sunk ? tmp.makeScale(0, 0, 0) : tmp.premultiply(T[s]));
      });
      batch.mesh.instanceMatrix.needsUpdate = true;
    };
    applyB(deckB, (it, k) => k);
    const near = it => segAt(it.p.x);
    const moving = [road.asph, road.marks, road.bar, road.lamps, road.heads];
    for (const b of B.batches) if (moving.includes(b.items)) applyB(b, near);
    // suspenders: re-aim at the moved deck edge
    if (suspB) {
      const a = V(0, 0, 0), bb = V(0, 0, 0), d = V(0, 0, 0), q = new THREE.Quaternion(), sc = V(1, 1, 1), up = V(0, 1, 0);
      suspB.items.forEach((it, k) => {
        const i = segIdx.get(it.seg), kk = Batch.k(it, p);
        if (kk <= 0 || (lost.has(it.seg) && collapse > 0)) { suspB.mesh.setMatrixAt(k, tmp.makeScale(0, 0, 0)); return; }
        a.copy(it.a); bb.copy(it.b).applyMatrix4(T[i]);
        bb.lerp(a, 1 - kk);
        d.subVectors(bb, a); const len = d.length();
        q.setFromUnitVectors(up, d.normalize()); sc.set(it.s.x, Math.max(0.01, len), it.s.z);
        suspB.mesh.setMatrixAt(k, tmp.compose(a.clone().add(bb).multiplyScalar(0.5), q, sc));
      });
      suspB.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  B.ends = { left: xA[0], right: xA[1], leftY: deckY(xA[0]), rightY: deckY(xA[1]) };
  const stagesList = [['found', 'Móng trụ tháp và khối neo'], ['towers', 'Dựng tháp thép'], ['catwalk', 'Cầu tạm cho thợ (catwalk)'], ['spin', 'Kéo sợi, bện cáp chủ'], ['hang', 'Treo dây treo và lắp dầm mặt cầu'], ['finish', 'Đổ mặt đường, hoàn thiện']];
  return {
    L: L + 60, W, D, topY: Ht + 3, deckTop: top, S,
    stages: stagesList.map(([id, label]) => ({ id, label, from: S[id][0], to: S[id][1] })),
    frontier: p => {
      if (p < S.towers[0]) return V(xT[0], 5, 0);
      if (p < S.catwalk[0]) return V(xT[0], lerp(10, Ht, clamp01((p - S.towers[0]) / (S.towers[1] - S.towers[0]))), cz);
      if (p < S.hang[0]) { const ph = (p - S.spin[0]) / (S.spin[1] - S.spin[0]) * 5, tri = 1 - Math.abs((Math.max(0, ph) % 2) - 1); const x = lerp(xA[0], xA[1], tri); return V(x, cableY(x), cz); }
      if (p < S.finish[0]) { const k = clamp01((p - H0) / (H1 - H0) / 0.96); const x = order === 'midOut' ? -k * Mn / 2 : xT[0] + k * Mn / 2; return V(x, deckY(x), 0); }
      return V(0, deckY(0), 0);
    },
    cutX: P.cutX ?? -Mn * 0.25, towersX: xT, segs, approachW: [0.6, 0.86], finishW: S.finish,
    focus: [
      { name: 'tower1', x: xT[0], y0: 4, y1: Ht }, { name: 'tower2', x: xT[1], y0: 4, y1: Ht },
      { name: 'anchor1', x: xA[0], y0: Math.max(0, B.groundAt(xA[0])), y1: Math.max(0, B.groundAt(xA[0])) + 40, s: 90 },
      { name: 'anchor2', x: xA[1], y0: Math.max(0, B.groundAt(xA[1])), y1: Math.max(0, B.groundAt(xA[1])) + 40, s: 90 },
      { name: 'mid', x: 0, y0: top - D - 8, y1: cableY(0) + 4, s: W * 3 }, { name: 'quarter', x: -Mn / 4, y0: top - 10, y1: cableY(-Mn / 4), s: W * 3.5 },
    ],
  };
}

// ---------------------------------------------------------------- type: box girder (balanced cantilever)
function boxGirder(B, P) {
  const spans = P.spans ?? [60, 100, 100, 100, 60];
  const L = sum(spans), W = P.width ?? 16, top = P.deckY ?? 25;
  const deckY = x => top + (P.camber ?? 1.5) * (1 - (2 * x / L) ** 2);
  B.W = W; B.L = L; B.deckY = deckY;
  const S = { piers: [0, 0.25], cantilever: [0.25, 0.8], closure: [0.8, 0.88], finish: [0.88, 1] };
  const r = cantileverSpans(B, { x0: -L / 2, spans, yAt: deckY, W, dPier: P.depthPier ?? 6, dMid: P.depthMid ?? 2.6, segLen: P.segLen ?? 4, piersW: S.piers, cantW: S.cantilever, finW: S.closure });
  roadFinish(B, r.segs.map(s => ({ ...s, y: deckY(s.xc) })), W, P.lanes ?? 4, S.finish[0], S.finish[1], { x0: -L / 2, x1: L / 2 });
  B.ends = { left: -L / 2, right: L / 2, leftY: deckY(-L / 2), rightY: deckY(L / 2) };
  const xp = r.inner[0];
  return {
    L, W, D: P.depthPier ?? 6, topY: top, deckTop: top, S,
    stages: [['piers', 'Thi công trụ'], ['cantilever', 'Đúc hẫng cân bằng bằng xe đúc'], ['closure', 'Hợp long'], ['finish', 'Hoàn thiện mặt cầu']].map(([id, label]) => ({ id, label, from: S[id][0], to: S[id][1] })),
    frontier: p => { const d = r.tipAt(p); return V(xp + d, deckY(xp + d), 0); },
    cutX: P.cutX ?? xp + 20,
    focus: [{ name: 'pier1', x: r.inner[0], y0: 0, y1: top }, { name: 'pier2', x: r.inner[Math.floor(r.inner.length / 2)], y0: 0, y1: top }, { name: 'mid', x: (r.inner[0] + r.inner[1]) / 2, y0: top - 6, y1: top + 2, s: W * 3 }],
  };
}

// ---------------------------------------------------------------- type: stone arch (Pont du Gard)
function stoneArch(B, P) {
  // Pont du Gard (approx.): lower tier 6 arches (largest 24.5 m clear) ~142 m long, 6 m wide, ~22 m high;
  // middle tier 11 arches, 4.5 m wide, ~20 m; upper tier 35 small arches, 3 m wide, ~7.4 m, channel on top.
  const b1 = [19.7, 23.4, 28.7, 25.2, 21.6, 20.0];
  const tiers = P.tiers ?? [
    { height: 22, width: 6, bays: b1, pier: 4.2, ring: 1.4, start: -102.9 },
    { height: 20, width: 4.5, bays: [22.4, ...b1, 22.4, 22.4, 22.4, 22.4], pier: 4.2, ring: 1.1, start: -125.3 },
    { height: 7.4, width: 3, bays: Array(35).fill(7.4), pier: 2.8, ring: 0.55, center: true },
  ];
  const course = P.course ?? 1.05, blockLen = P.block ?? 1.8, rand = B.rand;
  const center = [], prot = [];
  let yBase = P.baseY ?? -1;
  const tierInfo = [];
  tiers.forEach((T, ti) => {
    let start = T.start;
    if (start == null) { const prev = tierInfo[ti - 1]; start = prev ? (prev.x0 + prev.xEnd) / 2 - sum(T.bays) / 2 : -sum(T.bays) / 2; }
    const cs = [start]; T.bays.forEach(b => cs.push(cs[cs.length - 1] + b));
    const xs = T.bays.map((b, i) => ({ xc: (cs[i] + cs[i + 1]) / 2, s: b - T.pier }));
    const x0 = cs[0] - T.pier / 2, xEnd = cs[cs.length - 1] + T.pier / 2;
    const ring = T.ring, Hh = T.height;
    const spring = s => Hh - s / 2 - ring - (ti === 2 ? 1.4 : 1.2); // springing height inside the tier
    const inOpen = (xx, y) => xs.some(a => Math.abs(xx - a.xc) < a.s / 2 + 0.05 && (y < spring(a.s) || (xx - a.xc) ** 2 + (y - spring(a.s)) ** 2 < (a.s / 2 + ring) ** 2));
    const nC = Math.round(Hh / course);
    const pieces = [];
    const nz = Math.max(2, Math.round(T.width / 1.6));
    for (let c = 0; c < nC; c++) {
      const y = c * course, off = (c % 2) * blockLen / 2;
      for (let xx = x0 - off; xx < xEnd; xx += blockLen) {
        const xa = Math.max(xx, x0), xb2 = Math.min(xx + blockLen, xEnd);
        if (xb2 - xa < 0.3) continue;
        const xm = (xa + xb2) / 2;
        if (inOpen(xm, y + course / 2)) continue;
        // ring zone is filled by voussoirs
        for (let k = 0; k < nz; k++) {
          const z = -T.width / 2 + (k + 0.5) * T.width / nz, face = k === 0 || k === nz - 1;
          const a = xs.find(a => Math.abs(xm - a.xc) < a.s / 2 + ring + 0.5);
          const belowSpring = !a || y + course / 2 < spring(a.s);
          pieces.push({ x: xm, y: yBase + y + course / 2, z, sx: xb2 - xa - 0.06, sy: course - 0.06, sz: T.width / nz - 0.06, face, phase: belowSpring ? 0 : 2, course: c, ti });
        }
      }
    }
    // voussoirs
    for (const a of xs) {
      const r = a.s / 2 + ring / 2, n = Math.max(7, Math.round(Math.PI * r / 0.95)), ys = yBase + spring(a.s);
      for (let i = 0; i < n; i++) {
        const th = Math.PI * (i + 0.5) / n;
        const k = Math.min(i + 1, n - i) / Math.ceil(n / 2); // 0 at springer -> 1 at keystone
        for (let j = 0; j < nz; j++) {
          const z = -T.width / 2 + (j + 0.5) * T.width / nz;
          pieces.push({ x: a.xc - Math.cos(th) * r, y: ys + Math.sin(th) * r, z, sx: ring - 0.06, sy: Math.PI * r / n - 0.08, sz: T.width / nz - 0.06, rotZ: th - Math.PI / 2, face: j === 0 || j === nz - 1, phase: 1, key: k, ti, arch: true });
        }
      }
      // timber centering: radial ribs + lagging under the ring
      const cr = a.s / 2 - 0.1;
      const nr = 9;
      for (let i = 0; i <= nr; i++) {
        const th = Math.PI * i / nr;
        for (const z of [-T.width / 2 + 0.6, T.width / 2 - 0.6]) center.push({ kind: 'rib', a: V(a.xc, ys - 0.3, z), b: V(a.xc - Math.cos(th) * cr, ys + Math.sin(th) * cr, z), ti });
      }
      for (let i = 0; i < 14; i++) {
        const th = Math.PI * (i + 0.5) / 14;
        center.push({ kind: 'lag', p: V(a.xc - Math.cos(th) * cr, ys + Math.sin(th) * cr - 0.2, 0), rot: th - Math.PI / 2, len: Math.PI * cr / 14, w: T.width - 0.4, ti });
      }
      center.push({ kind: 'post', a: V(a.xc, Math.max(yBase - 2, B.groundAt(a.xc)), 0), b: V(a.xc, ys - 0.3, 0), w: T.width - 1, ti });
      // protruding stones that carried the centering
      for (const sx of [-1, 1]) for (const z of [-T.width / 2 - 0.35, T.width / 2 + 0.35]) prot.push({ x: a.xc + sx * (a.s / 2 + 0.3), y: ys - 0.4, z, ti });
    }
    tierInfo.push({ pieces, xs, x0, xEnd, yBase, H: Hh, width: T.width, spring });
    yBase += Hh;
  });
  // water channel (specus) on the top tier: walls, red mortar lining, cover slabs, water
  const last = tierInfo[tierInfo.length - 1], yC = last.yBase + last.H;
  const chW = P.channelW ?? 1.2, chH = P.channelH ?? 1.8, wallT = (last.width - chW) / 2;
  const chan = [];
  for (let x = last.x0; x < last.xEnd; x += blockLen) {
    const len = Math.min(blockLen, last.xEnd - x), xm = x + len / 2;
    chan.push({ x: xm, y: yC + 0.25, z: 0, sx: len, sy: 0.5, sz: last.width, part: 'floor' });
    for (const s of [-1, 1]) chan.push({ x: xm, y: yC + 0.5 + chH / 2, z: s * (chW / 2 + wallT / 2), sx: len - 0.05, sy: chH, sz: wallT - 0.05, part: 'wall' });
    for (const s of [-1, 1]) chan.push({ x: xm, y: yC + 0.5 + chH / 2, z: s * (chW / 2 + 0.06), sx: len, sy: chH, sz: 0.12, part: 'lining' });
    chan.push({ x: xm, y: yC + 0.5 + chH + 0.25, z: 0, sx: len - 0.08, sy: 0.5, sz: last.width + 0.3, part: 'cover' });
  }
  // ---- schedule: tier by tier: piers (course order), centering + arches (springer -> keystone), fill (course order)
  const S = {}, n = tierInfo.length;
  const weights = tierInfo.map(t => t.pieces.length);
  const tot = sum(weights) * 1.08;
  let acc = 0.02;
  const stageList = [];
  tierInfo.forEach((t, ti) => {
    const span = 0.9 * weights[ti] / tot;
    const a = acc, b = acc + span;
    const piers = t.pieces.filter(p => p.phase === 0), arch = t.pieces.filter(p => p.phase === 1), fill = t.pieces.filter(p => p.phase === 2);
    const fP = piers.length / t.pieces.length, fA = arch.length / t.pieces.length;
    const w = [a, a + span * fP, a + span * (fP + fA), b];
    S['tier' + ti] = [a, b];
    stageList.push({ id: `tier${ti + 1}`, label: `Tầng ${ti + 1}`, from: a, to: b });
    stageList.push({ id: `piers${ti + 1}`, label: `Tầng ${ti + 1}: xây trụ từng hàng đá`, from: w[0], to: w[1] });
    stageList.push({ id: `arches${ti + 1}`, label: `Tầng ${ti + 1}: dựng vòm gỗ, xếp đá vòm tới đá khóa`, from: w[1], to: w[2] });
    stageList.push({ id: `fill${ti + 1}`, label: `Tầng ${ti + 1}: xây tường trên vòm, tháo vòm gỗ`, from: w[2], to: w[3] });
    piers.sort((p, q) => p.y - q.y || p.x - q.x).forEach((p, i) => { p.t = lerp(w[0], w[1], i / Math.max(1, piers.length)); });
    arch.sort((p, q) => p.key - q.key || p.x - q.x).forEach((p, i) => { p.t = lerp(w[1], w[2], i / Math.max(1, arch.length)); });
    fill.sort((p, q) => p.y - q.y || p.x - q.x).forEach((p, i) => { p.t = lerp(w[2], w[3], i / Math.max(1, fill.length)); });
    t.w = w;
    acc = b + 0.01;
  });
  const chanW = [acc, 0.97];
  S.channel = chanW;
  stageList.push({ id: 'channel', label: 'Kênh dẫn nước, trát vữa đỏ, đậy nắp', from: chanW[0], to: 0.97 });
  stageList.push({ id: 'water', label: 'Nước chảy (dốc ~25 cm/km)', from: 0.97, to: 1 });
  // batches
  const all = tierInfo.flatMap(t => t.pieces);
  const stoneItems = all.map(pc => ({
    p: V(pc.x, pc.y, pc.z), s: V(pc.sx, pc.sy, pc.sz), q: pc.rotZ ? new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), pc.rotZ) : undefined,
    t0: pc.t, t1: pc.t + 0.006, mode: 'lift', lift: 2.5, color: jitter(pc.face ? COL.stone : COL.stoneCore, rand, 0.07),
  }));
  B.add(new THREE.BoxGeometry(1, 1, 1), M(0xffffff), stoneItems);
  const protItems = prot.map(p => { const t = tierInfo[p.ti]; return { p: V(p.x, p.y, p.z), s: V(0.7, 0.6, 0.7), t0: t.w[0] + (t.w[1] - t.w[0]) * 0.9, t1: t.w[1], mode: 'pop', color: jitter(COL.stone, rand) }; });
  B.add(GEO.box, M(0xffffff), protItems);
  const ribs = [], lags = [];
  for (const c of center) {
    const t = tierInfo[c.ti], t0 = t.w[1] - 0.012, r0 = t.w[2] + (t.w[3] - t.w[2]) * 0.4;
    if (c.kind === 'rib') ribs.push({ ...beamItem(c.a, c.b, 0.35, t0, t0 + 0.006), mode: 'pop', r0, r1: r0 + 0.01 });
    else if (c.kind === 'post') { const it = beamItem(c.a, c.b, 0.5, t0 - 0.004, t0 + 0.004); it.s.z = c.w; it.mode = 'grow'; it.r0 = r0; it.r1 = r0 + 0.01; ribs.push(it); }
    else lags.push({ p: c.p, q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), c.rot), s: V(c.len + 0.05, 0.18, c.w), t0: t0 + 0.004, t1: t0 + 0.008, mode: 'pop', r0, r1: r0 + 0.01 });
  }
  B.add(GEO.box, M(COL.timber), ribs);
  B.add(GEO.box, M(0xc08a52), lags);
  const chanItems = { floor: [], wall: [], lining: [], cover: [] };
  chan.forEach(c => {
    const f = (c.x - last.x0) / (last.xEnd - last.x0);
    const t = c.part === 'cover' ? lerp(chanW[0], chanW[1], 0.6 + f * 0.4) : c.part === 'lining' ? lerp(chanW[0], chanW[1], 0.35 + f * 0.25) : lerp(chanW[0], chanW[1], f * 0.35);
    chanItems[c.part].push({ p: V(c.x, c.y, c.z), s: V(c.sx, c.sy, c.sz), t0: t, t1: t + 0.004, mode: 'lift', lift: 1.5, color: c.part === 'lining' ? COL.lining : jitter(COL.stone, rand, 0.05) });
  });
  for (const k of Object.keys(chanItems)) B.add(GEO.box, M(0xffffff), chanItems[k]);
  // water in the channel: fills from the left end
  const water = new THREE.Mesh(GEO.box, M(COL.waterCh, { roughness: 0.25, emissive: 0x0a3550, emissiveIntensity: 0.2 }));
  B.obj(water);
  B.updaters.push(p => {
    const k = clamp01((p - 0.97) / 0.03);
    let len = (last.xEnd - last.x0) * k;
    if (B.cut && B.cut.axis === 'x') len = Math.min(len, B.cut.offset - last.x0);
    water.visible = k > 0 && len > 0.1 && !(B.cut && B.cut.axis === 'z');
    water.scale.set(Math.max(0.01, len), chH * 0.55, chW - 0.05);
    water.position.set(last.x0 + len / 2, yC + 0.5 + chH * 0.28, 0);
  });
  // a treadwheel crane that follows the work
  const crane = treadwheelCrane(); B.obj(crane);
  const ordered = stoneItems.slice().sort((a, b) => a.t0 - b.t0);
  const atP = p => { let lo = 0, hi = ordered.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ordered[m].t0 <= p) lo = m; else hi = m - 1; } return ordered[lo]; };
  B.updaters.push(p => {
    const it = atP(p);
    const t = tierInfo.find(t => p < t.w[3] + 0.011) ?? last;
    crane.visible = p > 0.01 && p < chanW[0] && !(B.cut && it.p.x - 3 > B.cut.offset);
    const ground = t === tierInfo[0] ? Math.max(0, B.groundAt(it.p.x - 3)) : t.yBase;
    crane.position.set(it.p.x - 3, ground, -t.width / 2 - 5);
    crane.userData.wheel.rotation.z = p * 400;
  });
  const top = yC + 0.5 + chH + 0.5;
  B.deckY = () => top;
  const X0 = Math.min(...tierInfo.map(t => t.x0)), X1 = Math.max(...tierInfo.map(t => t.xEnd));
  B.W = tiers[0].width; B.L = X1 - X0;
  B.ends = { left: X0, right: X1, leftY: top, rightY: top };
  B.tierInfo = tierInfo;
  return {
    L: Math.max(...tierInfo.map(t => t.xEnd - t.x0)), W: tiers[0].width, D: 2, topY: top, deckTop: top, S,
    focus: [
      { name: 'arch', x: tierInfo[0].xs[2].xc, y0: 0, y1: tierInfo[0].H, s: 40 },
      { name: 'arch2', x: tierInfo[1].xs[Math.min(8, tierInfo[1].xs.length - 1)].xc, y0: tierInfo[1].yBase, y1: tierInfo[1].yBase + tierInfo[1].H, s: 36 },
      { name: 'small', x: tierInfo[2].xs[10].xc, y0: tierInfo[2].yBase, y1: top, s: 16 },
      { name: 'pierL', x: tierInfo[0].xs[0].xc - tierInfo[0].xs[0].s / 2, y0: 0, y1: tierInfo[0].H, s: 30 },
      { name: 'end', x: X1 - 8, y0: tierInfo[1].yBase, y1: top, s: 30 },
    ],
    stages: stageList, frontier: p => atP(p).p.clone(), cutX: P.cutX ?? tierInfo[0].xs[2].xc + 1.0, xMid: (X0 + X1) / 2,
  };
}

function treadwheelCrane() {
  const g = new THREE.Group(), m = M(COL.timber), d = M(0x7a5230);
  const add = (geo, mm, x, y, z, rz = 0, parent = g) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; parent.add(o); return o; };
  for (const z of [-1.4, 1.4]) { add(new THREE.BoxGeometry(0.4, 14, 0.4), m, 1.2, 6.8, z, -0.3); add(new THREE.BoxGeometry(0.4, 13, 0.4), m, -1, 6.3, z, 0.05); }
  add(new THREE.BoxGeometry(0.35, 0.35, 3.3), m, 3.2, 13.2, 0);
  const wheel = new THREE.Group(); wheel.position.set(-2.2, 2.7, 0); g.add(wheel);
  for (const z of [-0.9, 0.9]) add(new THREE.TorusGeometry(2.4, 0.2, 5, 14), d, 0, 0, z, 0, wheel);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(4.8, 0.15, 0.15), d, 0, 0, 0, i * Math.PI / 4, wheel);
  add(new THREE.CylinderGeometry(0.04, 0.04, 10, 4), M(0xd8c08a), 3.4, 8.2, 0);
  g.userData.wheel = wheel;
  return g;
}

// ---------------------------------------------------------------- type: steel truss (Long Biên)
function trussBridge(B, P) {
  const spans = P.spans ?? [78, 106, 78, 106, 78, 106, 78, 106, 78, 106, 78, 106, 78, 106, 78, 106, 78, 106, 78];
  const L = sum(spans), top = P.deckY ?? 14, zT = P.trussZ ?? 4.2, hE = P.hEnd ?? 6, hM = P.hMid ?? 13;
  const W = P.width ?? 2 * zT + 7;
  const xb = [-L / 2]; spans.forEach(s => xb.push(xb[xb.length - 1] + s));
  const deckY = () => top;
  B.W = W; B.L = L; B.deckY = deckY;
  const S = { piers: [0, 0.3], erect: [0.3, 0.84], deck: [0.84, 0.94], finish: [0.94, 1] };
  // masonry piers on caissons
  const pier = [], cais = [];
  xb.forEach((x, i) => {
    const g = B.groundAt(x), base = Math.min(g, -1), t = lerp(S.piers[0], S.piers[1] - 0.04, i / xb.length);
    const h = top - 0.8 - base;
    if (g > top - 3) { pier.push({ p: V(x, (g + top) / 2 - 1, 0), s: V(10, top - g + 1, W + 2), t0: t, t1: t + 0.03, mode: 'grow', color: COL.stone }); return; }
    // pneumatic caisson in two halves (the front half disappears in a lengthwise cut) with its lit working chamber
    for (const sz of [-1, 1]) cais.push({ p: V(x, base - 11, sz * (W + 4) / 4), s: V(13, 22, (W + 4) / 2), t0: t, t1: t + 0.02, mode: 'rise', lift: 10, color: 0x9c8b73 });
    cais.push({ p: V(x, base - 20.2, -1.2), s: V(11, 3, 2.6), t0: t, t1: t + 0.02, mode: 'rise', lift: 10, color: 0x7fe0ff, chamber: true });
    cais.push({ p: V(x + 3, (base - 18.7 + 2) / 2, 0.3), s: V(1.4, 2 - (base - 18.7), 1.4), t0: t + 0.01, t1: t + 0.03, mode: 'grow', color: 0x3d4a56, shaft: true });
    pier.push({ p: V(x, base + h / 2, 0), s: V(6.5, h, 2 * zT + 3), t0: t + 0.01, t1: t + 0.05, mode: 'grow', color: jitter(COL.stone, B.rand, 0.04) });
    for (const s of [-1, 1]) pier.push({ p: V(x, base + h * 0.42, s * (zT + 1.5)), s: V(6.5, h * 0.84, 6.5), t0: t + 0.01, t1: t + 0.05, mode: 'grow', color: jitter(COL.stone, B.rand, 0.04), cyl: true });
  });
  B.add(GEO.box, M(0xffffff), pier.filter(p => !p.cyl));
  B.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), M(0xffffff), pier.filter(p => p.cyl));
  B.add(GEO.box, M(0xffffff), cais.filter(c => !c.chamber && !c.shaft));
  B.add(GEO.cyl, M(0xffffff), cais.filter(c => c.shaft));
  B.add(GEO.box, M(0xffffff, { emissive: 0x2a9fc0, emissiveIntensity: 0.6 }), cais.filter(c => c.chamber), { shadow: false });
  if (P.soilSection) { // riverbed layers behind the piers, visible in a lengthwise (z) cut
    const soil = strataWall(B.groundAt, { axis: 'z', at: -(W / 2 + 4), a0: -L / 2 - 300, a1: L / 2 + 300, layers: STRATA.river, chunk: 20 });
    B.obj(soil); B.updaters.push(() => { soil.visible = !!(B.cut && B.cut.axis === 'z'); });
  }
  // truss members
  const mem = [], lat = [];
  const [E0, E1] = S.erect, nS = spans.length, dur = (E1 - E0) * 0.22;
  const hAt = (x, a, b) => { const t = (x - a) / (b - a); return hE + (hM - hE) * Math.sin(Math.PI * t); };
  spans.forEach((sl, si) => {
    const m0 = mem.length, l0 = lat.length;
    const a = xb[si], b = xb[si + 1], nP = Math.max(4, Math.round(sl / 7.8)), st = E0 + (E1 - E0 - dur) * si / Math.max(1, nS - 1);
    const node = j => a + (b - a) * j / nP;
    const tOf = x => st + dur * (Math.min(x - a, b - x) / (sl / 2)) * 0.97;
    for (const z of [-zT, zT]) {
      for (let j = 0; j < nP; j++) {
        const x0 = node(j), x1 = node(j + 1), xm = (x0 + x1) / 2, t = tOf(xm);
        const y0 = top, ya = top + hAt(x0, a, b), yb = top + hAt(x1, a, b);
        mem.push(beamItem(V(x0, y0, z), V(x1, y0, z), 0.9, t, t + 0.004));
        mem.push(beamItem(V(x0, ya, z), V(x1, yb, z), 0.9, t + 0.002, t + 0.006));
        // diagonals lean toward midspan (Pratt), plus a light counter-diagonal (lattice look)
        const mid = xm < (a + b) / 2;
        mem.push(beamItem(mid ? V(x0, ya, z) : V(x1, yb, z), mid ? V(x1, y0, z) : V(x0, y0, z), 0.55, t + 0.001, t + 0.005));
        mem.push(beamItem(mid ? V(x0, y0, z) : V(x1, y0, z), mid ? V(x1, yb, z) : V(x0, ya, z), 0.3, t + 0.002, t + 0.006));
      }
      for (let j = 0; j <= nP; j++) { const x = node(j), t = tOf(x); mem.push(beamItem(V(x, top, z), V(x, top + hAt(x, a, b), z), 0.6, t, t + 0.004)); }
    }
    for (let j = 0; j <= nP; j++) {
      const x = node(j), t = tOf(x) + 0.003, h = hAt(x, a, b);
      lat.push(beamItem(V(x, top - 0.3, -zT), V(x, top - 0.3, zT), 0.7, t, t + 0.004));
      if (h > 7.5) lat.push(beamItem(V(x, top + h, -zT), V(x, top + h, zT), 0.45, t, t + 0.004));
      if (j < nP) { const x1 = node(j + 1), h1 = hAt(x1, a, b); if (h > 7.5 && h1 > 7.5) lat.push(beamItem(V(x, top + h, -zT), V(x1, top + h1, zT), 0.25, t, t + 0.004)); }
    }
    for (let k = m0; k < mem.length; k++) mem[k].si = si;
    for (let k = l0; k < lat.length; k++) lat[k].si = si;
  });
  const memB = B.add(GEO.box, M(P.color ?? COL.truss, { roughness: 0.6 }), mem);
  const latB = B.add(GEO.box, M(P.color ?? COL.truss, { roughness: 0.6 }), lat);
  // war damage (bridge_motion collapse): listed spans drop one end into the river
  const broken = new Set(P.warSpans ?? [2, 5, 9, 13]);
  B.motion = ({ collapse = 0, p = 1 }) => {
    if (!collapse) return;
    const T = new THREE.Matrix4(), m = new THREE.Matrix4();
    for (const b of [memB, latB]) {
      b.items.forEach((it, k) => {
        if (!broken.has(it.si)) return;
        const end = it.si % 2 ? xb[it.si + 1] : xb[it.si], dir = it.si % 2 ? 1 : -1;
        const ang = 0.5 * collapse * dir;
        T.makeTranslation(end, top, 0).multiply(m.makeRotationZ(ang)).multiply(new THREE.Matrix4().makeTranslation(-end, -top - 10 * collapse, 0));
        b.mesh.setMatrixAt(k, b.matrixOf(it, Batch.k(it, p)).clone().premultiply(T));
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  // derricks riding the cantilever tips while erecting
  const der = [0, 1].map(() => { const g = new THREE.Group(); const m = M(COL.rust); const mast = new THREE.Mesh(GEO.box, m); mast.scale.set(0.5, 12, 0.5); mast.position.y = 6; g.add(mast); const boom = new THREE.Mesh(GEO.box, m); boom.scale.set(0.4, 14, 0.4); boom.position.set(5, 7, 0); boom.rotation.z = -1.0; g.add(boom); B.obj(g); return g; });
  // deck: rail track in the middle, road lanes on brackets outside the trusses
  const deck = [], rails = [], sle = [];
  const segs = splitSpans(-L / 2, spans, 8);
  for (const s of segs) {
    const f = (s.xc + L / 2) / L, t = lerp(S.deck[0], S.deck[1], f * 0.95);
    deck.push(boxItem(s.xc, top - 0.4, 0, s.len, 0.6, 2 * zT, t, t + 0.004, 'pop'));
    deck.push(boxItem(s.xc, top + 0.15, 0, s.len, 0.5, 3.4, t, t + 0.004, 'pop', { color: COL.ballast }));
    for (const z of [-1, 1]) deck.push(boxItem(s.xc, top - 0.2, z * (zT + 2.2), s.len, 0.35, 3.0, t + 0.002, t + 0.006, 'pop', { color: COL.concrete }));
    for (const z of [-0.72, 0.72]) rails.push(boxItem(s.xc, top + 0.55, z, s.len, 0.18, 0.12, t + 0.004, t + 0.008, 'pop'));
    for (let k = 0; k < 12; k++) sle.push(boxItem(s.x0 + (k + 0.5) * s.len / 12, top + 0.42, 0, 0.25, 0.14, 2.4, t + 0.003, t + 0.007, 'pop'));
  }
  B.add(GEO.box, M(0xffffff), deck.map(d => ({ ...d, color: d.color ?? COL.steelDark })));
  B.add(GEO.box, M(COL.rail, { metalness: 0.5, roughness: 0.4 }), rails, { shadow: false });
  B.add(GEO.box, M(COL.sleeper), sle, { shadow: false });
  const tipX = p => {
    const k = clamp01((p - E0) / (E1 - E0 - dur)), si = Math.min(nS - 1, Math.floor(k * (nS - 1) + 1e-6));
    const st = E0 + (E1 - E0 - dur) * si / Math.max(1, nS - 1), f = clamp01((p - st) / dur) * 0.5;
    return { a: xb[si] + spans[si] * f, b: xb[si + 1] - spans[si] * f, si };
  };
  B.updaters.push(p => {
    const on = p > E0 && p < E1, { a, b } = tipX(p);
    der[0].visible = der[1].visible = on;
    der[0].position.set(a, top + hE, zT * 0); der[1].position.set(b, top + hE, 0); der[1].rotation.y = Math.PI;
  });
  B.ends = { left: -L / 2, right: L / 2, leftY: top, rightY: top };
  B.track = { x0: -L / 2, x1: L / 2, y: top + 0.62, z: [0] };
  return {
    L, W, D: 1, topY: top + hM, deckTop: top, S,
    stages: [['piers', 'Hạ giếng chìm hơi ép, xây trụ đá'], ['erect', 'Lắp dàn thép, tán đinh, vươn hẫng từ trụ'], ['deck', 'Lát đường ray và đường bộ hai bên'], ['finish', 'Thông xe, tàu chạy']].map(([id, label]) => ({ id, label, from: S[id][0], to: S[id][1] })),
    frontier: p => { if (p < S.piers[1]) { const i = Math.min(xb.length - 1, Math.floor(clamp01(p / S.piers[1]) * xb.length)); return V(xb[i], top * clamp01((p / S.piers[1]) * xb.length - i), 0); } const { a } = tipX(p); return V(a, top + hE, 0); },
    cutX: P.cutX ?? xb[Math.floor(xb.length / 2)] + 20,
    focus: [
      { name: 'pier1', x: xb[1], y0: -2, y1: top + hE, s: 40 }, { name: 'pier2', x: xb[Math.floor(xb.length / 2)], y0: -2, y1: top + hE, s: 40 },
      { name: 'pier3', x: xb[xb.length - 3], y0: -2, y1: top + hE, s: 40 },
      { name: 'span', x: (xb[3] + xb[4]) / 2, y0: top - 1, y1: top + hM, s: 60 }, { name: 'span2', x: (xb[12] + xb[13]) / 2, y0: top - 1, y1: top + hM, s: 60 },
      { name: 'end', x: xb[0], y0: 0, y1: top + hE, s: 40 },
    ],
  };
}

const TYPES = { cablestayed: cableStayed, suspension, boxgirder: boxGirder, stonearch: stoneArch, truss: trussBridge };

export default function bridge(params = {}) {
  const P = params;
  const B = context(P);
  const spec = TYPES[P.type ?? 'cablestayed'](B, P);
  spec.finishW ??= spec.S.finish ?? [0.9, 1];
  let xL = B.ends.left, xR = B.ends.right;
  const extraStages = [];
  // approach viaducts
  if (P.approach) {
    const tw = spec.approachW ?? win(spec.S[Object.keys(spec.S)[0]][0], 0.6, 0.1, 0.6);
    if (P.approach.style === 'cantilever') {
      for (const side of ['left', 'right']) {
        const list = P.approach[side]; if (!list) continue;
        const len = sum(list), dir = side === 'left' ? -1 : 1, xs = B.ends[side], yS = B.ends[side + 'Y'], yE = P.approach.endY ?? yS;
        const x0 = side === 'left' ? xs - len : xs;
        const yAt = x => lerp(yS, yE, smooth(clamp01(Math.abs(x - xs) / len)));
        B.roadFns.push({ x0, x1: x0 + len, f: yAt });
        const r = cantileverSpans(B, { x0, spans: side === 'left' ? list.slice().reverse() : list, yAt, W: P.approach.width ?? B.W, dPier: P.approach.depthPier ?? 6.5, dMid: P.approach.depthMid ?? 3, segLen: 5, piersW: win(tw[0], tw[1], 0, 0.3), cantW: win(tw[0], tw[1], 0.3, 0.9), finW: win(tw[0], tw[1], 0.9, 1) });
        roadFinish(B, r.segs.map(s => ({ ...s, y: yAt(s.xc) })), P.approach.width ?? B.W, P.lanes ?? 4, spec.finishW[0], spec.finishW[1], { x0: x0, x1: x0 + len });
        if (side === 'left') { xL = x0; B.ends.leftEndY = yE; } else { xR = x0 + len; B.ends.rightEndY = yE; }
      }
    } else {
      const r = approach(B, P.approach, B.ends, tw);
      if (r.leftEnd != null) { xL = r.leftEnd; B.ends.leftEndY = r.leftEndY; }
      if (r.rightEnd != null) { xR = r.rightEnd; B.ends.rightEndY = r.rightEndY; }
      roadFinish(B, r.segs, P.approach.width ?? B.W, P.lanes ?? 4, spec.finishW[0], spec.finishW[1], { x0: xL, x1: xR });
    }
    extraStages.push({ id: 'approach', label: 'Cầu dẫn: lao lắp từng nhịp', from: tw[0], to: tw[1] });
  }
  let isl = null;
  if (P.island) {
    const right = (P.island.side ?? 'right') === 'right';
    const xs = right ? xR : xL, y = right ? (B.ends.rightEndY ?? B.ends.rightY) : (B.ends.leftEndY ?? B.ends.leftY);
    const tw = P.island.window ?? [0.02, 0.5];
    isl = island(B, { ...P.island, dir: right ? 1 : -1 }, xs, y, tw, spec.finishW ?? [0.9, 1]);
    if (right) xR = isl.end; else xL = isl.end;
    extraStages.push({ id: 'island', label: 'Đảo nhân tạo: đóng ống thép, bồi cát, kè đá', from: tw[0], to: tw[1] });
    const fw = spec.finishW ?? [0.9, 1];
    extraStages.push({ id: 'tunnel', label: 'Hầm dìm: nạo rãnh, dìm từng đốt hầm, nối khớp', from: lerp(tw[0], fw[0], 0.45), to: lerp(tw[0], fw[0], 0.95) });
  }
  const group = B.group;
  const xMid = (xL + xR) / 2, span = xR - xL;
  const topY = spec.topY, dy = spec.deckTop;
  let cut = null, lastP = 1;
  const api = {
    group, topY, radius: Math.max(span / 2, topY) * 1.05,
    length: span, xMin: xL, xMax: xR, deckY: B.deckY, groundAt: B.groundAt, width: B.W,
    stages: [...spec.stages, ...extraStages],
    setProgress(p) {
      lastP = p;
      for (const b of B.batches) { b.cut = cut; b.update(p); }
      for (const f of B.updaters) f(p);
    },
    frontier: p => spec.frontier(p),
    heightAt: () => topY,
    setCut(c) {
      const same = (c && cut && c.axis === cut.axis && c.offset === cut.offset) || (!c && !cut);
      if (same) return;
      cut = c; B.cut = c;
      for (const m of B.sectionMats) m.setCutLook(!!c);
      api.setProgress(lastP);
    },
    // Tacoma-style motion, called by props/bridge_motion.js after setProgress.
    setMotion: m => { if (B.motion) B.motion({ ...m, p: lastP }); },
    roadway: { x0: xL, x1: B.tunnelEnd != null ? Math.max(xR, B.tunnelEnd) : xR, width: B.W, y: x => { for (const r of B.roadFns) if (x >= r.x0 && x <= r.x1) return r.f(x); return B.deckY(THREE.MathUtils.clamp(x, B.ends.left, B.ends.right)); } },
    track: B.track, island: isl, spec,
  };
  // camera setups (see camera/presets.js); all in metres, derived from the bridge size
  const R = span / 2, cx = spec.cutX;
  const h = P.views?.scale ?? 1;
  api.views = {
    hero: { preset: 'orbit', center: [xMid, dy * 0.7, 0], radius: R * 1.15 * h + 60, height: dy + R * 0.18, startDeg: 32, sweep: 22, lookUp: topY * 0.1 },
    wide: { preset: 'orbit', center: [xMid, dy * 0.5, 0], radius: R * 1.6 + 120, height: R * 0.5 + topY, startDeg: 140, sweep: 30 },
    low: { preset: 'orbit', center: [xMid * 0.5, topY * 0.55, 0], radius: R * 0.55 + 40, height: 4 - topY * 0.5, startDeg: 205, sweep: 18, lookUp: topY * 0.15 },
    top: { preset: 'orbit', center: [xMid, 0, 0], radius: R * 0.3 + 20, height: R * 1.6 + 100, startDeg: 0, sweep: 25 },
    side: { preset: 'dolly', from: [xL + span * 0.05, dy + 18, R * 0.55 + 70], to: [xR - span * 0.05, dy + 18, R * 0.55 + 70], target: [xL + span * 0.2, dy * 0.8, 0], targetEnd: [xR - span * 0.2, dy * 0.8, 0], easing: 'linear' },
    drive: { preset: 'dolly', from: [xL + 20, (B.ends.leftEndY ?? dy) + 3.5, -B.W * 0.2], to: [xR - 40, (B.ends.rightEndY ?? dy) + 3.5, -B.W * 0.2], target: [xL + 160, dy + 4, -B.W * 0.2], targetEnd: [xR + 60, dy, -B.W * 0.2], easing: 'linear', fov: 50 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: cx + Math.max(60, B.W * 4), cutTo: cx, center: [cx, dy - (spec.D ?? 3) * 0.5, 0], radius: Math.max(50, B.W * 2.9), height: spec.cutH ?? -B.W * 0.12, startDeg: 64, sweep: 14, fov: 38 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: B.W * 1.5, cutTo: 0, center: [cx, dy * 0.6, 0], radius: Math.max(120, dy * 2.2), height: dy * 0.2, startDeg: 18, sweep: 12, fov: 40 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.8, 0.45, 1], fromDist: Math.min(260, span * 0.15 + 40), toDist: Math.min(90, span * 0.05 + 20) },
    frontierLow: { preset: 'zoomDetail', target: 'frontier', dir: [-0.7, -0.25, 1], fromDist: Math.min(200, span * 0.1 + 40), toDist: Math.min(70, span * 0.04 + 18) },
    frontierTop: { preset: 'zoomDetail', target: 'frontier', dir: [0.2, 1.4, -0.6], fromDist: Math.min(220, span * 0.12 + 40), toDist: Math.min(80, span * 0.04 + 20) },
    fly: { preset: 'dolly', from: [xL + span * 0.08, dy + 26, 0], to: [xR - span * 0.25, dy + 26, 0], target: [xL + span * 0.3, dy, 0], targetEnd: [xR, dy, 0], easing: 'linear', fov: 48 },
    under: { preset: 'dolly', from: [xL + span * 0.25, Math.max(4, dy * 0.25), -B.W * 1.4], to: [xMid + span * 0.1, Math.max(4, dy * 0.3), -B.W * 1.1], target: [xMid + span * 0.2, dy - (spec.D ?? 3), 0], easing: 'linear', fov: 50 },
    endOn: { preset: 'orbit', center: [xMid, dy, 0], radius: span * 0.62, height: dy * 0.6 + 30, startDeg: 268, sweep: 6, fov: 34 },
    water: { preset: 'dolly', from: [xMid - span * 0.3, 3, -R * 0.45 - 60], to: [xMid + span * 0.05, 3, -R * 0.45 - 60], target: [xMid - span * 0.1, dy * 0.6, 0], targetEnd: [xMid + span * 0.2, dy * 0.6, 0], easing: 'linear', fov: 42 },
    aerial: { preset: 'orbit', center: [xMid, 0, 0], radius: R * 1.1 + 80, height: R * 1.1 + 120, startDeg: 300, sweep: 18 },
  };
  // per-part views: <kind>@<focus>, e.g. 'up@pylon1', 'foot@endL'
  const W2 = B.W;
  const foc = [...(spec.focus || [])];
  if (isl) foc.push({ name: 'island', x: isl.cx, y0: 0, y1: 25, s: isl.a * 0.9 }, { name: 'portal', x: isl.portal.x, y0: -6, y1: 14, s: 60 });
  if (isl?.tunnel) { const tt = isl.tunnel; foc.push({ name: 'tube', x: (tt.x0 + tt.x1) / 2, y0: tt.y, y1: tt.y + tt.h, s: 90 }); }
  if (P.approach) { const ax = (P.approach.left ? (xL + B.ends.left) / 2 : (xR + B.ends.right) / 2); foc.push({ name: 'approach', x: ax, y0: 0, y1: api.roadway.y(ax), s: 90 }); }
  api.focus = foc;
  Object.assign(api.views, focusViews(foc, W2));
  api.setProgress(1);
  return api;
}
