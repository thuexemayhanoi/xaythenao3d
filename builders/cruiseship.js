// Cruise ship builder: the hull is assembled from grand blocks in a dry dock (keel blocks first, bow and stern last),
// superstructure decks stack on top, then funnel, pools and paint; finally the dock floods and the ship floats.
// Units: metres. Defaults ≈ Icon of the Seas class (≈ 365 m long, ≈ 48 m beam at waterline… widened decks above).
import * as THREE from 'three';
import { addSectionCaps } from '../kit/section.js';
import { PALETTE } from '../kit/materials.js';

const smooth = (a, b, x) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
const STAGES = [
  { id: 'keel', label: 'Đặt ky, khối đáy', from: 0, to: 0.25 },
  { id: 'hull', label: 'Ghép thân tàu', from: 0.25, to: 0.5 },
  { id: 'decks', label: 'Các tầng boong phía trên', from: 0.5, to: 0.75 },
  { id: 'outfit', label: 'Ống khói, hồ bơi, sơn', from: 0.75, to: 0.9 },
  { id: 'float', label: 'Bơm nước vào ụ, tàu nổi', from: 0.9, to: 0.95 },
  { id: 'sail', label: 'Tàu ra biển', from: 0.95, to: 1 },
];

export default function buildCruiseShip(params = {}) {
  const P = { length: 365, beam: 48, hullH: 22, decks: 12, deckH: 3.2, blocks: 16, draft: 9.3, ...params };
  const group = new THREE.Group();
  group.position.y = 0.6;  // dock floor sits just above the terrain pad (no z-fighting)
  const clip = [];
  const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, clippingPlanes: clip, ...o });
  const M = {
    hull: m(0x1b2f5c), hullBare: m(0xa3abb5, { metalness: 0.3 }), white: m(0xf7f7f4), glass: m(0x3c8fd0, { roughness: 0.2 }),
    inside: m(0xff9a3c), dock: m(PALETTE.concrete), water: m(PALETTE.water, { transparent: true, opacity: 0.85, roughness: 0.15 }),
    pool: m(0x46d3ff, { roughness: 0.1 }), funnel: m(0xf4f4f0), stripe: m(0x2bb7e8), crane: m(PALETTE.craneYellow),
    blk: [m(0xf28c28, { metalness: 0.2 }), m(0x2f7fd6, { metalness: 0.2 }), m(0xf2c22e, { metalness: 0.2 })],
    boat: m(0xff7a1a), rail: m(0xdfe6ee), slideA: m(0xe8473d), slideB: m(0xffd21f), slideC: m(0x3aa856),
    hall: m(0xd9dde2), hallRoof: m(0x5f7d95), sea: m(0x2b93d1, { transparent: true, opacity: 0.92, roughness: 0.2 }), quay: m(0xb8b2a6),
  };
  const L = P.length, B = P.beam;

  // Dry dock: floor and walls, water that rises at the end.
  const dockW = B * 2.2, dockL = L * 1.15, dockH = P.hullH + 6;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(dockL, 2, dockW), M.dock);
  floor.position.y = -1;
  const walls = [];
  for (const k of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(dockL, dockH, 6), M.dock); walls.push(wall);
    wall.position.set(0, dockH / 2 - 2, (k * dockW) / 2);
    group.add(wall);
  }
  const water = new THREE.Mesh(new THREE.BoxGeometry(dockL - 2, 1, dockW - 8), M.water);
  group.add(floor, water);

  // Gantry crane spanning the dock.
  const gantry = new THREE.Group();
  for (const k of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 95, 4), M.crane);
    leg.position.set(0, 47, (k * dockW) / 2 + 6);
    gantry.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(8, 7, dockW + 20), M.crane);
  beam.position.y = 95;
  gantry.add(beam);
  group.add(gantry);

  // Hull: a tapered profile cut into grand blocks along the length; each block lowered by the gantry in order.
  const ship = new THREE.Group();
  group.add(ship);
  const width = x => { const t = x / L + 0.5; return B * Math.min(1, Math.sin(Math.PI * Math.min(t * 1.6, 1) * 0.5) ** 0.6, (1 - t) * 4 + 0.35); };
  const order = [...Array(P.blocks).keys()].sort((a, b) => Math.abs(a - P.blocks * 0.45) - Math.abs(b - P.blocks * 0.45));
  const blocks = [];
  for (let i = 0; i < P.blocks; i++) {
    const x0 = -L / 2 + (i / P.blocks) * L, x1 = x0 + L / P.blocks, w = width((x0 + x1) / 2);
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.4, P.hullH, w), M.hullBare);
    shell.position.y = P.hullH / 2;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 1, P.hullH - 1.5, w - 1.5), M.inside);
    inner.position.y = P.hullH / 2 + 0.5;
    g.add(shell, inner);
    g.position.x = (x0 + x1) / 2;
    ship.add(g);
    blocks.push({ g, shell, rank: order.indexOf(i), x: (x0 + x1) / 2, bare: M.blk[i % 3] });
  }
  // Superstructure decks: slightly narrower going up, glass bands.
  const decks = [];
  for (let d = 0; d < P.decks; d++) {
    const len = L * (0.82 - d * 0.018), w = B * (1.08 - d * 0.012);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len, P.deckH - 0.4, w), M.white);
    const band = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 1, w + 0.2), M.glass);
    band.position.y = 0.2;
    deck.add(band);
    deck.position.set(-L * 0.04, P.hullH + d * P.deckH + P.deckH / 2, 0);
    ship.add(deck);
    decks.push(deck);
  }
  const topY = P.hullH + P.decks * P.deckH;
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(22, 14, 12), M.funnel);
  funnel.position.set(-L * 0.18, topY + 7, 0);
  const pools = [0.12, 0.26].map(f => { const p = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 16), M.pool); p.position.set(L * f - L * 0.1, topY + 0.4, 0); return p; });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass);
  dome.position.set(L * 0.3, topY, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, 1.4, B + 0.4), M.stripe);
  stripe.position.set(-L * 0.03, P.hullH - 2, 0);
  ship.add(funnel, dome, stripe, ...pools);
  // outfit details: portholes on the hull, balcony rails on each deck, lifeboats along deck 3, water slides at the stern
  const extras = new THREE.Group(); ship.add(extras);
  for (const k of [-1, 1]) {
    const ph = new THREE.Mesh(new THREE.BoxGeometry(L * 0.8, 1.2, 0.3), M.glass); ph.position.set(-L * 0.02, P.hullH * 0.62, k * (B / 2 + 0.2)); extras.add(ph);
    for (let d = 1; d < P.decks; d += 1) {
      const len = L * (0.82 - d * 0.018), w = B * (1.08 - d * 0.012);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.5, 0.4), M.rail); rail.position.set(-L * 0.04, P.hullH + d * P.deckH + 0.3, k * (w / 2 + 0.3)); extras.add(rail);
    }
    for (let i = 0; i < 9; i++) { const bt = new THREE.Mesh(new THREE.BoxGeometry(10, 2.6, 3.4), M.boat); bt.position.set(-L * 0.3 + i * 13, P.hullH + 2 * P.deckH + 1.4, k * (B * 1.08 / 2 + 2.2)); extras.add(bt); }
  }
  const slides = new THREE.Group(); ship.add(slides);
  [M.slideA, M.slideB, M.slideC].forEach((mt, i) => {
    for (let k = 0; k < 6; k++) { const seg = new THREE.Mesh(new THREE.TorusGeometry(7 - i * 1.5, 0.9, 6, 12, Math.PI * 0.9), mt); seg.position.set(-L * 0.38 + i * 6, topY + 3 + k * 2.4, (i - 1) * 6); seg.rotation.set(Math.PI / 2, 0, k * 1.1 + i); slides.add(seg); }
  });
  // shipyard: assembly halls and a quay beside the dock, harbour water past the dock mouth
  const yard = new THREE.Group(); group.add(yard);
  [[-L * 0.3, 1], [L * 0.05, 1.2], [L * 0.38, 0.9]].forEach(([x, s2]) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(110 * s2, 60, 80), M.hall); h.position.set(x, 30, dockW / 2 + 70); yard.add(h);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 110 * s2, 20, 1, false, 0, Math.PI), M.hallRoof); r.rotation.set(0, 0, Math.PI / 2); r.rotation.y = Math.PI / 2; r.rotation.set(Math.PI / 2, 0, Math.PI / 2); r.scale.set(1, 1, 0.35); r.position.set(x, 60, dockW / 2 + 70); yard.add(r);
  });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(600, 2, 70), M.quay); quay.position.set(dockL / 2 + 300, 0, -dockW / 2 - 60); yard.add(quay);
  const harbour = new THREE.Mesh(new THREE.BoxGeometry(1800, 1, 1600), M.sea); harbour.position.set(dockL / 2 + 900, 0.2, 0); yard.add(harbour);
  // open sea for the finished ship (stage 'sail'): a raised sea plane at the ship's waterline hides the dock and fields
  const sea = new THREE.Mesh(new THREE.BoxGeometry(6000, 1, 6000), M.sea); group.add(sea);
  group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  water.castShadow = false;

  let cutKey = null;
  M.cap = addSectionCaps(group, clip);
  const api = {
    group, radius: L * 0.6, topY: topY + 14, stages: STAGES,
    setProgress(pr) {
      const st = Object.fromEntries(STAGES.map(x => [x.id, smooth(x.from, x.to, pr)]));
      const built = st.keel * 0.35 + st.hull * 0.65;  // share of grand blocks placed
      let active = null;
      for (const b of blocks) {
        const k = smooth(b.rank / P.blocks, (b.rank + 1) / P.blocks, built);
        b.g.visible = k > 0;
        b.g.position.y = (1 - k) ** 2 * 60;
        b.shell.material = st.outfit > 0.5 ? M.hull : b.bare;
        if (k > 0 && k < 1) active = b;
      }
      gantry.position.x = active ? active.x : blocks[0].x;
      gantry.visible = st.float < 0.3;
      floor.visible = st.sail < 0.5; walls.forEach(w => (w.visible = st.sail < 0.5));
      decks.forEach((d, i) => { const v = smooth(i / P.decks, (i + 1) / P.decks, st.decks); d.visible = v > 0; d.scale.set(1, Math.max(v, 0.01), 1); });
      funnel.visible = dome.visible = stripe.visible = st.outfit > 0.3;
      pools.forEach(p => { p.visible = st.outfit > 0.6; });
      extras.visible = st.outfit > 0.45; slides.visible = st.outfit > 0.7;
      const sail = st.sail;
      yard.visible = sail < 0.5;
      sea.visible = sail > 0.5; sea.position.y = (dockH - 6) - 0.5;
      const wl = st.float * (dockH - 6);  // water level in the dock
      water.visible = wl > 0.1 && st.sail < 0.5;
      water.scale.y = Math.max(wl, 0.1);
      water.position.y = wl / 2;
      ship.position.y = Math.max(0, wl - P.draft);  // floats once the water passes the draft
    },
    frontier(pr) {
      const st = Object.fromEntries(STAGES.map(x => [x.id, smooth(x.from, x.to, pr)]));
      if (pr < 0.5) return new THREE.Vector3(gantry.position.x, P.hullH, 0);
      return new THREE.Vector3(-L * 0.04, P.hullH + st.decks * P.decks * P.deckH, 0);
    },
    heightAt: pr => topY * smooth(0, 0.75, pr),
    setCut(c) {
      const key = c ? c.axis + c.offset : null;
      if (key === cutKey) return;
      cutKey = key;
      clip.length = 0;
      if (c) clip.push(new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset));
      for (const mm of Object.values(M)) { mm.clippingPlanes = clip.length ? clip : null; mm.needsUpdate = true; }
    },
  };
  api.views = {
    hero: { preset: 'orbit', center: [0, topY * 0.5, 0], radius: L * 0.95, height: topY * 1.4, startDeg: 30, sweep: 25 },
    wide: { preset: 'orbit', center: [0, 0, 0], radius: L * 1.4, height: L * 0.6, startDeg: 120, sweep: 30 },
    low: { preset: 'orbit', center: [0, topY * 0.6, 0], radius: L * 0.7, height: 4, startDeg: 200, sweep: 20, lookUp: 10 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: L * 0.15, height: L * 1.4, startDeg: 0, sweep: 20 },
    cut: { preset: 'sectionCut', axis: 'z', cutFrom: B * 0.6, cutTo: 0, center: [0, topY * 0.45, 0], radius: L * 0.75, height: topY * 0.9, startDeg: 10, sweep: 14 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.7, 0.6, 1], fromDist: 320, toDist: 170 },
    // wave 2: more distinct angles
    bow: { preset: 'zoomDetail', target: [L * 0.45, P.hullH * 0.7, 0], dir: [1, 0.3, 0.55], fromDist: B * 3.2, toDist: B * 1.8 },
    stern: { preset: 'zoomDetail', target: [-L * 0.47, P.hullH * 0.9, 0], dir: [-1, 0.35, -0.5], fromDist: B * 3.2, toDist: B * 1.8 },
    side: { preset: 'dolly', from: [-L * 0.45, P.hullH * 0.5, dockW * 0.5 + B * 1.6], to: [L * 0.15, P.hullH * 0.6, dockW * 0.5 + B * 1.4], target: [L * 0.1, P.hullH, 0], targetEnd: [L * 0.5, P.hullH, 0] },
    dockFloor: { preset: 'orbit', center: [0, P.hullH * 0.3, 0], radius: B * 1.5, height: -P.hullH * 0.15, startDeg: 80, sweep: 14, lookUp: P.hullH * 0.5 },
    gantry: { preset: 'zoomDetail', target: 'frontier', dir: [-0.4, 0.9, 0.5], fromDist: 160, toDist: 90 },
    blockLift: { preset: 'zoomDetail', target: 'frontier', dir: [0.9, 0.25, -0.6], fromDist: 130, toDist: 70 },
    deckTop: { preset: 'orbit', center: [L * 0.05, topY, 0], radius: B * 1.2, height: B * 0.9, startDeg: 160, sweep: 22 },
    funnel: { preset: 'zoomDetail', target: [-L * 0.2, topY + 6, 0], dir: [0.3, 0.5, 1], fromDist: B * 2.4, toDist: B * 1.3 },
    pools: { preset: 'zoomDetail', target: [0, topY, 0], dir: [-0.5, 1, 0.3], fromDist: B * 2.2, toDist: B * 1.2 },
    dockWall: { preset: 'dolly', from: [-dockL * 0.5, dockH + 4, dockW * 0.5 + 2], to: [-dockL * 0.1, dockH + 3, dockW * 0.5 + 2], target: [L * 0.3, P.hullH, 0] },
    flood: { preset: 'orbit', center: [L * 0.2, P.hullH * 0.3, 0], radius: B * 2.4, height: P.hullH * 0.6, startDeg: 300, sweep: 18 },
    aerial: { preset: 'dolly', from: [-L * 1.0, L * 0.7, -L * 0.6], to: [-L * 0.6, L * 0.5, -L * 0.25], target: [0, P.hullH, 0] },
    cutX: { preset: 'sectionCut', axis: 'x', cutFrom: L * 0.55, cutTo: L * 0.05, center: [L * 0.05, topY * 0.45, 0], radius: B * 3.2, height: topY * 0.6, startDeg: 80, sweep: 12 },
    cutLow: { preset: 'sectionCut', axis: 'z', cutFrom: B * 0.6, cutTo: 0, center: [-L * 0.15, topY * 0.35, 0], radius: L * 0.4, height: P.hullH * 0.4, startDeg: -20, sweep: 10 },
  };
  api.setProgress(1);
  return api;
}
