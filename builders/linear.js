// Long line routes: high-speed rail and expressways, built as one typical stretch (default ~1.6 km) that stands in
// for the whole line (note the real length in building.note). Work fronts sweep along the route (+x) stage by stage:
//   survey   clearing the corridor
//   soil     soft-ground treatment: prefabricated vertical drains (bấc thấm) pushed in, sand blanket
//   piers    bored piles, pile caps and piers for the viaduct sections
//   embank   embankment filled and compacted layer by layer, then a surcharge (gia tải) that is later removed
//   girders  precast box girders placed span by span by a launching gantry (xe lao dầm)
//   tunnel   portals through the hill sections (the bored tunnel itself is out of scope here)
//   track    HSR: slab track and rails / expressway: crushed-stone base, asphalt, markings, barriers
//   systems  HSR: catenary masts and wire, noise barriers / expressway: lighting and guard rails
//   open     traffic (props/line_traffic.js)
// Construction machines ride the fronts. Route along x centred on 0, ground y = 0, 1 unit = 1 m.
// building: { "builder": "linear", "kind": "hsr|expressway|shinkansen", "length": 1600,
//   "sections": [{ "kind": "embankment|viaduct|tunnel", "len": 400, "height": 4 }], "span": 32, "softSoil": true }
import * as THREE from 'three';
import { rng } from '../kit/noise.js';
import { makeDumpTruck } from '../kit/truck.js';
import { strataWall, STRATA, focusViews, Batch, GEO, boxItem, lineItem, simpleCrane, clamp01, smooth, lerp } from './bridge_parts.js';
import { M, COL, deckBatches, roadFinish, splitSpans } from './bridge.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LAYER_COL = [0xe8cf8a, 0xc79a5e, 0xb98a52, 0xc79a5e, 0xa97f4f, 0x9c9a94];

const KINDS = {
  hsr: { width: 12, tracks: [-2.4, 2.4], span: 32, pier: 9, embH: 4, deck: 'box', depth: 3.0, color: COL.concrete },
  shinkansen: { width: 11.6, tracks: [-2.15, 2.15], span: 32, pier: 10, embH: 4, deck: 'box', depth: 3.0, color: 0xd9d6ce },
  expressway: { width: 17, lanes: 4, span: 33, pier: 8, embH: 3.5, deck: 'tee', depth: 1.8, color: COL.concrete },
};

// Non-instanced prism strip: one closed convex cross-section per chunk, chunks sorted by x; progress = drawRange.
function prismStrip(chunks, color) {
  const pos = [];
  for (const c of chunks) {
    const P = c.poly, E = c.end ?? P, n = P.length; // end: cross-section at x1 when it differs (ramps)
    const q = (x, [z, y]) => [x, y, z];
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n];
      const A0 = q(c.x0, a), B0 = q(c.x0, b), A1 = q(c.x1, E[i]), B1 = q(c.x1, E[(i + 1) % n]);
      pos.push(...A0, ...B0, ...B1, ...A0, ...B1, ...A1);
    }
    for (let i = 1; i < n - 1; i++) {
      pos.push(...q(c.x0, P[0]), ...q(c.x0, P[i + 1]), ...q(c.x0, P[i]));
      pos.push(...q(c.x1, E[0]), ...q(c.x1, E[i]), ...q(c.x1, E[i + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.userData.per = chunks.length ? pos.length / 3 / chunks.length : 0;
  m.userData.xs = chunks.map(c => (c.x0 + c.x1) / 2);
  return m;
}
const countBelow = (xs, x) => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m + 1; else hi = m; } return lo; };

function excavator(color = 0xffc21a) {
  const g = new THREE.Group(), m = M(color), d = M(COL.steelDark);
  const add = (sx, sy, sz, x, y, z, mm = m, rz = 0) => { const o = new THREE.Mesh(GEO.box, mm); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; g.add(o); return o; };
  add(4.4, 0.9, 3.2, 0, 0.45, 0, d);
  add(3.6, 1.6, 2.8, -0.3, 1.7, 0);
  add(1.4, 1.4, 1.2, 0.9, 3.0, 0.7, M(COL.glass));
  add(0.6, 4.6, 0.6, 2.6, 3.4, -0.4, m, -0.6);
  add(0.5, 3.2, 0.5, 4.6, 3.0, -0.4, m, 0.5);
  return g;
}
function roller(color = 0xffc21a) {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.1, 14), M(COL.steel)); drum.rotation.x = Math.PI / 2; drum.position.set(1.8, 0.8, 0); g.add(drum);
  const b = new THREE.Mesh(GEO.box, M(color)); b.scale.set(3, 1.4, 2); b.position.set(-0.4, 1.3, 0); g.add(b);
  const c = new THREE.Mesh(GEO.box, M(COL.glass)); c.scale.set(1.2, 1.2, 1.4); c.position.set(-0.6, 2.6, 0); g.add(c);
  g.traverse(o => { o.castShadow = true; });
  return g;
}
function drainRig() {
  const g = excavator(0x2f7fd6);
  const mast = new THREE.Mesh(GEO.box, M(0xffc21a)); mast.scale.set(0.5, 16, 0.5); mast.position.set(3.2, 8.5, 0); mast.castShadow = true; g.add(mast);
  return g;
}

export default function linear(params = {}) {
  const P = params, kind = P.kind ?? 'hsr', K = { ...KINDS[kind], ...P };
  const L = P.length ?? 1600, x0 = -L / 2, W = K.width, rand = rng(P.seed ?? 8);
  const group = new THREE.Group();
  const B = { group, batches: [], updaters: [], sectionMats: [], roadFns: [], add(geo, mat, items, opt) { if (!items.length) return null; items.forEach(lean); const b = new Batch(geo, mat, items, opt); group.add(b.mesh); B.batches.push(b); return b; } };
  // on the ramps, long pieces lying on the route (track, rails, walls, wires, asphalt) follow the slope instead of making steps
  const lean = it => {
    if (it.q || !it.p || !it.s || it.s.x < 4 || it.s.y > 3 || it.p.y < 0.3) return;
    const x = it.p.x, h = it.s.x / 2, a = Math.atan((level(x + h) - level(x - h)) / (2 * h));
    if (Math.abs(a) < 1e-3) return;
    it.q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a); it.s.x /= Math.cos(a);
  };
  const obj = o => { group.add(o); return o; };
  const sections = P.sections ?? (kind === 'expressway'
    ? [{ kind: 'embankment', len: 700 }, { kind: 'viaduct', len: 330, height: 9 }, { kind: 'embankment', len: 570 }]
    : [{ kind: 'embankment', len: 380 }, { kind: 'viaduct', len: 640, height: K.pier }, { kind: 'embankment', len: 260 }, { kind: 'tunnel', len: 320 }]);
  // route level: embankment height, viaduct deck level, tunnel at grade; 120 m ramps between
  let xa = x0;
  const secs = sections.map(s => { const o = { ...s, x0: xa, x1: xa + s.len }; xa += s.len; o.lvl = s.kind === 'viaduct' ? (s.height ?? K.pier) + K.depth : s.kind === 'tunnel' ? 0.3 : (s.height ?? K.embH); return o; });
  // a tunnel keeps the level of the section before it: the line runs straight into the hill
  secs.forEach((o, i) => { if (o.kind === 'tunnel' && i > 0) o.lvl = Math.max(0.3, secs[i - 1].lvl); });
  const secAt = x => secs.find(s => x >= s.x0 && x < s.x1) ?? secs[secs.length - 1];
  const rampLen = P.ramp ?? 120;
  const level = x => {
    const s = secAt(x);
    let y = s.lvl;
    const i = secs.indexOf(s);
    const prev = secs[i - 1], next = secs[i + 1], rl = s.ramp ?? rampLen; // a section may set its own ramp length
    if (s.kind !== 'viaduct') {
      if (next && x > s.x1 - rl) y = lerp(y, next.lvl, smooth((x - (s.x1 - rl)) / rl) * (next.kind === 'viaduct' ? 1 : 0.5));
      if (prev && x < s.x0 + rl) y = lerp(y, prev.lvl, smooth(((s.x0 + rl) - x) / rl) * (prev.kind === 'viaduct' ? 1 : 0.5));
    }
    return y;
  };
  const S = { survey: [0, 0.07], soil: [0.04, 0.24], piers: [0.1, 0.42], embank: [0.22, 0.5], tunnel: [0.1, 0.6], girders: [0.42, 0.68], track: [0.66, 0.86], systems: [0.84, 0.96], open: [0.96, 1] };
  const fr = (st, x, k = 0.97) => lerp(S[st][0], S[st][1], clamp01((x - x0) / L) * k); // when the front of stage st passes x
  const frontX = (st, p) => x0 + L * clamp01((p - S[st][0]) / ((S[st][1] - S[st][0]) * 0.97));
  const active = (st, p) => p > S[st][0] && p < S[st][1];

  // ---- corridor strip (cleared earth)
  const strip = [];
  for (let x = x0; x < x0 + L; x += 20) strip.push(boxItem(x + 10, 0.04, 0, 20, 0.08, (P.corridor ?? W + 34), fr('survey', x + 10), fr('survey', x + 10) + 0.003, 'pop'));
  B.add(GEO.box, M(0xb48a5a, { roughness: 1 }), strip, { shadow: false });

  // ---- embankment chunks
  const emb = secs.filter(s => s.kind === 'embankment');
  const chunkLen = 10, slope = 1.6, Wt = W + 2;
  const chunks = [];
  for (const s of emb) for (let x = s.x0; x < s.x1 - 0.1; x += chunkLen) chunks.push({ x0: x, x1: Math.min(s.x1, x + chunkLen), h: level(x + 1e-3), h1: level(Math.min(s.x1, x + chunkLen) - 1e-3) });
  const hw = (h, y) => Wt / 2 + slope * (h - y);
  const layerDefs = [];
  if (P.softSoil !== false) layerDefs.push({ y0: -0.6, y1: 0.06, color: LAYER_COL[0], st: 'soil', k: 0.99, name: 'sand' });
  for (let k = 0; k < 4; k++) layerDefs.push({ f0: k / 5, f1: (k + 1) / 5, color: LAYER_COL[1 + k], st: 'embank', lag: k * 0.03 });
  layerDefs.push({ f0: 0.8, f1: 1, color: LAYER_COL[5], st: 'embank', lag: 0.12 });
  const layers = layerDefs.map(d => {
    const ch = chunks.map(c => {
      const e = d.name ? 3 : 0;
      const poly = h0 => { const ya = d.y0 ?? h0 * d.f0, yb = d.y1 ?? h0 * d.f1, h = Math.max(h0, 0.01); return [[-hw(h, ya) - e, ya], [hw(h, ya) + e, ya], [hw(h, yb) + e, yb], [-hw(h, yb) - e, yb]]; };
      return { x0: c.x0, x1: c.x1, poly: poly(c.h), end: poly(c.h1) };
    });
    const m = prismStrip(ch, d.color); obj(m);
    return { m, d };
  });
  // surcharge (gia tải): extra fill on top, later removed
  const surPoly = h => [[-Wt / 2, h], [Wt / 2, h], [Wt / 2 - 3, h + 2.6], [-Wt / 2 + 3, h + 2.6]];
  const sur = prismStrip(chunks.map(c => ({ x0: c.x0, x1: c.x1, poly: surPoly(c.h), end: surPoly(c.h1) })), 0xd0a46a);
  obj(sur);
  const surOn = x => fr('embank', x) + 0.05, surOff = x => lerp(0.55, 0.64, clamp01((x - x0) / L));
  // prefabricated vertical drains under the embankment footprint (visible as stubs, and in the section cut)
  const pvd = [];
  if (P.softSoil !== false) {
    const sp = P.drainSpacing ?? 3, depth = P.drainDepth ?? 16;
    for (const c of chunks) for (let x = c.x0 + sp / 2; x < c.x1; x += sp) {
      const half = hw(c.h, 0);
      for (let z = -half + 1; z <= half - 1; z += sp) {
        const t = fr('soil', x, 0.97) - 0.01;
        pvd.push({ p: V(x, -depth / 2 + 0.6, z), s: V(0.12, depth, 0.12), t0: t, t1: t + 0.004, mode: 'rise', lift: depth, color: 0xf2f2f2 });
      }
    }
  }
  B.add(GEO.box, M(0xffffff), pvd, { shadow: false });

  // ---- viaduct: piles, caps, piers, girders
  const via = secs.filter(s => s.kind === 'viaduct');
  const pierIt = [], capIt = [], pileIt = [], gird = [];
  const spanL = K.span;
  for (const s of via) {
    const n = Math.max(1, Math.round(s.len / spanL)), sl = s.len / n;
    for (let i = 0; i <= n; i++) {
      const x = s.x0 + i * sl, y = level(Math.min(s.x1 - 0.1, Math.max(s.x0 + 0.1, x))) - K.depth;
      const t = fr('piers', x);
      for (const dx of [-1.6, 1.6]) for (const dz of [-2.2, 2.2]) pileIt.push({ p: V(x + dx, -9, dz), s: V(1.4, 16, 1.4), t0: t, t1: t + 0.01, mode: 'rise', lift: 16 });
      capIt.push(boxItem(x, -0.6, 0, 6.5, 2.2, 8, t + 0.01, t + 0.015, 'pop'));
      if (kind === 'expressway') for (const z of [-W * 0.28, W * 0.28]) pierIt.push(boxItem(x, y / 2, z, 1.6, y, 1.6, t + 0.015, t + 0.04, 'grow'));
      else pierIt.push(boxItem(x, y / 2, 0, 2.6, y, 5.2, t + 0.015, t + 0.04, 'grow'));
      capIt.push(boxItem(x, y - 0.7, 0, 2.8, 1.4, kind === 'expressway' ? W * 0.75 : 7, t + 0.04, t + 0.045, 'pop'));
    }
    for (let i = 0; i < n; i++) {
      const xa2 = s.x0 + i * sl, xb2 = xa2 + sl, xc = (xa2 + xb2) / 2, t = fr('girders', xc);
      gird.push({ x0: xa2, x1: xb2, xc, len: sl - 0.06, y: level(xc), t0: t, t1: t + 0.012, mode: 'lift', lift: 3 });
    }
  }
  B.add(GEO.box, M(COL.pier), pierIt);
  B.add(GEO.box, M(COL.cap), capIt);
  B.add(GEO.cyl6, M(COL.concreteDark), pileIt, { shadow: false });
  deckBatches(B, gird, W, K.depth, K.deck, K.color);
  // launching gantry rides on top of the finished girders
  const gantry = new THREE.Group();
  {
    const m = M(0xffc21a), r = M(COL.temp);
    for (const z of [-3, 3]) { const b = new THREE.Mesh(GEO.box, m); b.scale.set(spanL * 2.2, 2.4, 1); b.position.set(-spanL * 0.4, 6, z); b.castShadow = true; gantry.add(b); }
    for (const x of [-spanL * 1.3, 0, spanL * 0.6]) for (const z of [-3, 3]) { const l = new THREE.Mesh(GEO.box, r); l.scale.set(0.8, 5, 0.8); l.position.set(x, 2.5, z); gantry.add(l); }
    const tr = new THREE.Mesh(GEO.box, r); tr.scale.set(3, 1.2, 7.5); tr.position.set(spanL * 0.3, 4.4, 0); gantry.add(tr);
  }
  obj(gantry);

  // ---- tunnel: hill + portals
  const tun = secs.filter(s => s.kind === 'tunnel');
  const portals = [];
  for (const s of tun) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(P.hillColor ?? 0x7fb05a, { flatShading: true }));
    const hl = s.len / 2 + 22;
    hill.scale.set(hl, (P.hillHeight ?? 70) * 0.75, P.hillDepth ?? 220);
    hill.position.set((s.x0 + s.x1) / 2 + 8, -2, 0);
    hill.receiveShadow = hill.castShadow = true;
    obj(hill);
    for (const [x, d] of [[s.x0, -1]]) {
      const y0 = s.lvl - 0.3;
      const tp = lerp(S.tunnel[0], S.tunnel[1], 0.4);
      portals.push(boxItem(x + 4, y0 + 6, 0, 10, 13, W + 6, tp, tp + 0.02, 'grow', { color: COL.concrete }));
      portals.push(boxItem(x + 0.2, y0 + 4.6, 0, 1, 9, W - 1, tp + 0.02, tp + 0.025, 'pop', { color: 0x1b1f24 }));
      if (y0 < 1) for (const z of [-1, 1]) portals.push(boxItem(x - 8, y0 + 3, z * (W / 2 + 2.5), 18, 6, 1.2, tp + 0.02, tp + 0.03, 'grow', { color: COL.concrete }));
    }
  }
  B.add(GEO.box, M(0xffffff), portals);
  for (const s of tun) {
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(W / 2 + 1.5, W / 2 + 1.5, 32, 28, 1, true, Math.PI, Math.PI), M(COL.concrete, { side: THREE.DoubleSide }));
    hood.rotation.z = -Math.PI / 2; hood.position.set(s.x0 - 19, s.lvl + 0.1, 0); hood.castShadow = true;
    // arch ring at the mouth, and darkness inside (the hill face reaches x0 - 14, so without it the mouth shows grass)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(W / 2 + 1.6, 0.7, 8, 28, Math.PI).rotateZ(Math.PI / 2), M(COL.concrete)); ring.rotation.x = -Math.PI / 2; ring.position.y = -16; hood.add(ring);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(W / 2 + 1.4, 28, Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0c0e11, side: THREE.DoubleSide })); dark.rotation.x = -Math.PI / 2; dark.position.y = -6; hood.add(dark);
    if (s.lvl > 0.6 && s.lvl < 7) for (const z of [-1, 1]) { const w = new THREE.Mesh(GEO.box, M(COL.concrete)); w.scale.set(s.lvl + 0.2, 32, 0.8); w.position.set(s.lvl / 2, 0, z * (W / 2 + 1.5)); w.castShadow = true; hood.add(w); } // side walls down to the ground
    const tp = lerp(S.tunnel[0], S.tunnel[1], 0.4) + 0.03;
    obj(hood); B.updaters = B.updaters || []; hood.userData.tp = tp; (B.hoods ||= []).push(hood);
  }

  // ---- track / pavement, systems
  const segs = splitSpans(x0, [L], 12).map(s => ({ ...s, y: level(s.xc) }));
  const onDeck = x => secAt(x).kind === 'viaduct';
  const tr = [], rails = [], masts = [], wire = [], barrier = [];
  let road = null;
  if (kind === 'expressway') {
    const base = segs.map(s => boxItem(s.xc, s.y + 0.15, 0, s.len, 0.3, W - 0.6, fr('track', s.xc, 0.6), fr('track', s.xc, 0.6) + 0.004, 'pop', { color: 0x9c9a94 }));
    B.add(GEO.box, M(0xffffff), base, { receive: false });
    for (const s of segs) s.y += 0.3;
    road = roadFinish(B, segs, W, K.lanes ?? 4, lerp(S.track[0], S.track[1], 0.4), S.track[1], { x0, x1: x0 + L, lampEvery: 60, edge: 0.8, barrier: 0xbfc4c9 });
    for (const s of segs) barrier.push(boxItem(s.xc, s.y + 0.55, 0, s.len, 1.0, 0.6, fr('systems', s.xc), fr('systems', s.xc) + 0.004, 'pop'));
    B.add(GEO.box, M(COL.concrete), barrier);
  } else {
    for (const s of segs) {
      const t = fr('track', s.xc), y = s.y + (onDeck(s.xc) ? 0 : 0);
      if (!onDeck(s.xc)) tr.push(boxItem(s.xc, y + 0.2, 0, s.len, 0.4, W - 1, t - 0.01, t - 0.006, 'pop', { color: 0xbab5aa }));
      for (const z of K.tracks) {
        tr.push(boxItem(s.xc, y + 0.55, z, s.len - 0.2, 0.3, 2.6, t, t + 0.004, 'pop', { color: 0xd9d6ce }));
        for (const dz of [-0.72, 0.72]) rails.push(boxItem(s.xc, y + 0.8, z + dz, s.len, 0.18, 0.12, t + 0.004, t + 0.008, 'pop'));
      }
      for (const z of [-1, 1]) tr.push(boxItem(s.xc, y + 1.0, z * (W / 2 - 0.25), s.len, 2.0, 0.3, fr('systems', s.xc, 0.6), fr('systems', s.xc, 0.6) + 0.004, 'pop', { color: 0xe4e2dc }));
    }
    for (let x = x0 + 25; x < x0 + L; x += 50) {
      if (secAt(x).kind === 'tunnel') continue;
      const y = level(x), t = fr('systems', x);
      for (const z of [-1, 1]) {
        masts.push(boxItem(x, y + 4.4, z * (W / 2 - 0.6), 0.4, 8.6, 0.4, t, t + 0.006, 'grow'));
        masts.push(boxItem(x, y + 8.2, z * (W / 2 - 2.2), 0.25, 0.25, 3.4, t + 0.006, t + 0.008, 'pop'));
      }
    }
    for (const z of K.tracks) for (let i = 0; i < segs.length; i++) {
      const s = segs[i]; if (secAt(s.xc).kind === 'tunnel') continue;
      const t = fr('systems', s.xc) + 0.01;
      wire.push(boxItem(s.xc, s.y + 6.0, z, s.len + 0.1, 0.05, 0.05, t, t + 0.004, 'pop'));
      wire.push(boxItem(s.xc, s.y + 7.2, z, s.len + 0.1, 0.05, 0.05, t, t + 0.004, 'pop'));
    }
    B.add(GEO.box, M(0xffffff), tr);
    B.add(GEO.box, M(COL.rail, { metalness: 0.5, roughness: 0.4 }), rails, { shadow: false });
    B.add(GEO.box, M(COL.steel), masts);
    B.add(GEO.box, M(0x30343a), wire, { shadow: false });
  }

  // ---- machines riding the fronts
  const crew = [];
  const addCrew = (o, st, dx, z, rotY = 0, onTop = true) => { o.rotation.y = rotY; obj(o); crew.push({ o, st, dx, z, onTop }); return o; };
  addCrew(makeDumpTruck(), 'survey', 0, W / 2 + 10, Math.PI / 2, false);
  if (P.softSoil !== false) { addCrew(drainRig(), 'soil', 0, -6, 0, false); addCrew(drainRig(), 'soil', -25, 6, 0, false); }
  addCrew(makeDumpTruck({ tilt: 0.5 }), 'embank', 6, -3, -Math.PI / 2);
  addCrew(roller(), 'embank', -18, 2);
  addCrew(excavator(), 'embank', 22, W / 2 + 12, Math.PI, false);
  const pc = addCrew(simpleCrane(26, 30), 'piers', 0, -14, 0.4, false);
  addCrew(roller(0xff7a1a), 'track', -10, 2);
  addCrew(makeDumpTruck({ color: 0x2f7fd6 }), 'track', 14, -2, -Math.PI / 2);
  addCrew(makeDumpTruck({ color: 0x1d8f6a, bedColor: 0xf3f0e6 }), 'systems', 0, -3, -Math.PI / 2);
  const viaAt = x => via.some(s => x >= s.x0 && x < s.x1);
  const embAt = x => emb.some(s => x >= s.x0 && x < s.x1);
  let cut = null, lastP = 1;
  const update = p => {
    lastP = p;
    for (const b of B.batches) { b.cut = cut; b.update(p); }
    for (const h of B.hoods || []) h.visible = p >= h.userData.tp && !(cut && cut.axis === 'x' && h.position.x > cut.offset);
    const cx = cut ? cut.offset : Infinity;
    for (const { m, d } of layers) {
      const st = d.st, a = S[st][0] + (d.lag ?? 0) * (S[st][1] - S[st][0]), b = S[st][1];
      const f = clamp01((p - a) / ((b - a) * (d.k ?? 0.97)));
      const n = Math.min(countBelow(m.userData.xs, x0 + L * f), countBelow(m.userData.xs, cx));
      m.geometry.setDrawRange(0, n * m.userData.per);
    }
    {
      const xs = sur.userData.xs;
      let i0 = 0, i1 = 0;
      for (let i = 0; i < xs.length; i++) { if (p >= surOn(xs[i]) && xs[i] < cx) i1 = i + 1; if (p >= surOff(xs[i])) i0 = i + 1; }
      i0 = Math.min(i0, i1);
      sur.geometry.setDrawRange(i0 * sur.userData.per, (i1 - i0) * sur.userData.per);
    }
    // gantry over the current viaduct span
    const gx = frontX('girders', p);
    gantry.visible = active('girders', p) && viaAt(gx) && gx < cx;
    gantry.position.set(gx, level(gx), 0);
    for (const c of crew) {
      const x = frontX(c.st, p) + c.dx;
      const ok = active(c.st, p) && x > x0 && x < x0 + L && x < cx && (c.st === 'piers' ? viaAt(x) : c.st === 'embank' || c.st === 'soil' ? embAt(x) : secAt(x).kind !== 'tunnel');
      c.o.visible = ok;
      const yb = c.onTop ? (c.st === 'embank' ? level(x) * clamp01((p - S.embank[0]) / (S.embank[1] - S.embank[0]) + 0.3) : level(x) + (c.st === 'track' || c.st === 'systems' ? 0.6 : 0)) : 0;
      c.o.position.set(x, yb, c.z);
    }
    pc.userData.setHook(0.5 + 0.4 * Math.sin(p * 200), 8 + 6 * Math.sin(p * 150));
  };
  // soil layers shown only in section cuts: a yz wall just behind an x cut (drains in the slice stay in front),
  // and an xy wall behind the corridor for a lengthwise z cut
  const flat = () => 0;
  const wallZ = strataWall(flat, { axis: 'z', at: -(W / 2 + 22), a0: x0 - 300, a1: x0 + L + 300, layers: STRATA.plain, chunk: 50 });
  obj(wallZ); wallZ.visible = false;
  let wallX = null;
  const clipTargets = [];
  const api = {
    group, radius: L / 2, topY: Math.max(...secs.map(s => s.lvl)) + 10, length: L, xMin: x0, xMax: x0 + L, width: W,
    level, groundAt: () => 0, clipTargets,
    stages: [
      ['survey', 'Giải phóng mặt bằng, dọn tuyến'], ['soil', 'Xử lý nền đất yếu: cắm bấc thấm, rải đệm cát'],
      ['piers', 'Cọc khoan nhồi, bệ và trụ cầu cạn'], ['embank', 'Đắp nền từng lớp, lu lèn, gia tải'],
      ['tunnel', 'Đào hầm, làm cửa hầm'], ['girders', 'Lao lắp dầm hộp từng nhịp'],
      ['track', kind === 'expressway' ? 'Móng cấp phối, thảm nhựa, kẻ vạch' : 'Lắp bản đường ray không đá balát'],
      ['systems', kind === 'expressway' ? 'Hộ lan, chiếu sáng' : 'Cột và dây điện, tường chắn ồn'], ['open', 'Thông tuyến'],
    ].filter(([id]) => (id !== 'tunnel' || tun.length) && (id !== 'soil' || P.softSoil !== false)).map(([id, label]) => ({ id, label, from: S[id][0], to: S[id][1] })),
    setProgress: update,
    frontier(p) {
      const order = ['survey', 'soil', 'piers', 'embank', 'girders', 'track', 'systems'];
      let st = 'systems';
      for (const s of order) if (p < S[s][1]) { st = s; break; }
      if (st === 'piers' && p > S.embank[0]) st = 'embank';
      const x = frontX(st, p);
      return V(x, level(x) + 2, 0);
    },
    heightAt: () => api.topY,
    setCut(c) {
      const same = (c && cut && c.axis === cut.axis && c.offset === cut.offset) || (!c && !cut);
      if (same) return;
      cut = c;
      for (const m of B.sectionMats) m.setCutLook(!!c);
      if (wallX) { group.remove(wallX); wallX = null; }
      if (c && c.axis === 'x') { wallX = strataWall(flat, { axis: 'x', at: c.offset - 5, a0: -500, a1: 500, layers: STRATA.plain, chunk: 100 }); obj(wallX); }
      wallZ.visible = !!c && c.axis === 'z';
      const planes = c ? [new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset)] : [];
      for (const m of clipTargets) { m.clippingPlanes = planes; m.needsUpdate = true; }
      update(lastP);
    },
    roadway: { x0, x1: x0 + L, y: x => level(x) + (kind === 'expressway' ? 0.3 : 0), width: W },
    track: kind === 'expressway' ? null : { x0, x1: x0 + L, y: x => level(x) + 0.9, z: K.tracks },
  };
  // camera setups
  const embX = emb[0] ? (emb[0].x0 + emb[0].x1) / 2 : 0, viaX = via[0] ? (via[0].x0 + via[0].x1) / 2 : 0;
  api.views = {
    hero: { preset: 'orbit', center: [0, 5, 0], radius: L * 0.55, height: L * 0.16, startDeg: 30, sweep: 22 },
    wide: { preset: 'orbit', center: [0, 0, 0], radius: L * 0.8, height: L * 0.35, startDeg: 140, sweep: 25 },
    low: { preset: 'orbit', center: [viaX, 6, 0], radius: 90, height: 1.5, startDeg: 200, sweep: 20, lookUp: 4 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: 60, height: L * 0.9, startDeg: 0, sweep: 20 },
    fly: { preset: 'dolly', from: [x0 + 40, 45, 70], to: [x0 + L - 160, 45, 70], target: [x0 + 160, 4, 0], targetEnd: [x0 + L - 20, 4, 0], easing: 'linear', fov: 42 },
    chase: { preset: 'dolly', from: [x0 + 30, 14, -24], to: [x0 + L - 120, 14, -24], target: [x0 + 120, 6, 0], targetEnd: [x0 + L, 6, 0], easing: 'linear', fov: 46 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: embX + 120, cutTo: embX, center: [embX, -2, 0], radius: 55, height: 6, startDeg: 62, sweep: 12, fov: 40 },
    cutVia: { preset: 'sectionCut', axis: 'x', cutFrom: viaX + 60, cutTo: viaX + 6, center: [viaX + 6, 4, 0], radius: 45, height: 4, startDeg: 62, sweep: 12, fov: 40 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.6, 0.55, 1], fromDist: 140, toDist: 55 },
  };
  Object.assign(api.views, {
    flyHigh: { preset: 'dolly', from: [x0 + 60, 140, -160], to: [x0 + L * 0.7, 140, -160], target: [x0 + 300, 0, 0], targetEnd: [x0 + L, 0, 0], easing: 'linear', fov: 40 },
    along: { preset: 'dolly', from: [x0 + 20, api.topY + 2, 0], to: [x0 + L * 0.55, api.topY + 2, 0], target: [x0 + 200, 4, 0], targetEnd: [x0 + L, 4, 0], easing: 'linear', fov: 50 },
    frontierLow: { preset: 'zoomDetail', target: 'frontier', dir: [-0.7, 0.15, 1], fromDist: 110, toDist: 40 },
    frontierTop: { preset: 'zoomDetail', target: 'frontier', dir: [0.15, 1.5, -0.5], fromDist: 150, toDist: 60 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: W * 1.5, cutTo: 0, center: [viaX - 40, 4, 0], radius: 120, height: 14, startDeg: 15, sweep: 12, fov: 40 },
    aerial: { preset: 'orbit', center: [0, 0, 0], radius: L * 0.45, height: L * 0.55, startDeg: 300, sweep: 18 },
  });
  const foc = [];
  if (emb[0]) foc.push({ name: 'emb', x: embX, y0: 0, y1: emb[0].lvl, s: 50 });
  if (emb[1]) foc.push({ name: 'emb2', x: (emb[1].x0 + emb[1].x1) / 2, y0: 0, y1: emb[1].lvl, s: 50 });
  if (via[0]) foc.push({ name: 'via', x: viaX, y0: 0, y1: via[0].lvl, s: 60 }, { name: 'ramp', x: via[0].x0 - rampLen * 0.5, y0: 0, y1: level(via[0].x0 - rampLen * 0.5), s: 70 });
  if (tun[0]) foc.push({ name: 'portal', x: tun[0].x0 - 50, y0: 0, y1: tun[0].lvl + 12, s: 70 });
  api.focus = foc;
  Object.assign(api.views, focusViews(foc, W));
  update(1);
  return api;
}
