// Canal builder: three ways of moving water and ships, one file.
//   mode "locks"    - lock canal (Panama's Gatun flight, Grand Canal pound lock): channel dug in steps, lock walls
//                     poured in monoliths, gates hung, chambers flooded, then a ship is lifted chamber by chamber
//                     (gate closes behind it, culverts fill the chamber, the next gate opens).
//   mode "sealevel" - sea-level canal (Suez): a narrow first channel is dug and dredged from the sea end, the sea
//                     follows the dredgers in; later the cut is widened and deepened to today's section, banks lined.
//   mode "barrier"  - storm-surge barrier across an estuary (Delta Works, Oosterscheldekering): seabed mattresses,
//                     prefabricated piers set one by one by a crane ship, sill and rock dumping, top beams and road,
//                     steel gates; at the end a storm surge rises on the sea side and the gates drop.
// Axes: the canal runs along x (ships go +x, low/sea end at -x). For "barrier" the barrier runs along z at x = 0,
// sea on the -x side. 1 unit = 1 m; long canals are shown as one typical stretch (see building.note).
// Cut: "locks"/"sealevel"/"barrier" use axis z (plane across, camera on +z looking back) -> lengthwise section
// for locks (water stepping, floor culverts) and the pier profile for the barrier.
import * as THREE from 'three';
import { fbm, rng } from '../kit/noise.js';
import { makeWater, WATER } from '../props/sea.js';
import { COL, makeMats, addMesh, ramp, smooth, clamp01, heightfield, capGeometry } from './_water_common.js';

const STAGES = {
  locks: [['excavate', 'Đào lòng kênh và hố móng âu', 0, 0.3], ['walls', 'Đổ bê tông tường âu theo từng khối', 0.28, 0.62],
    ['gates', 'Lắp cửa âu', 0.6, 0.72], ['flood', 'Phá đê tạm, cho nước vào', 0.72, 0.82], ['transit', 'Tàu qua âu: nước dâng nâng tàu', 0.82, 1]],
  sealevel: [['survey', 'Cắm tuyến, đào rãnh dẫn đầu tiên', 0, 0.12], ['dig', 'Đào và nạo vét lòng kênh, nước biển theo vào', 0.12, 0.5],
    ['widen', 'Mở rộng, đào sâu kênh', 0.5, 0.8], ['line', 'Kè đá bảo vệ bờ', 0.78, 0.88], ['transit', 'Đoàn tàu đi qua', 0.88, 1]],
  barrier: [['mattress', 'Trải thảm gia cố đáy biển', 0, 0.14], ['piers', 'Cẩu đặt từng trụ đúc sẵn', 0.14, 0.56],
    ['sill', 'Dầm ngưỡng và đổ đá chân trụ', 0.54, 0.66], ['beams', 'Dầm trên và mặt đường', 0.64, 0.78],
    ['gates', 'Lắp cửa thép trượt', 0.76, 0.88], ['storm', 'Bão: nước biển dâng, cửa hạ xuống', 0.88, 1]],
};

export default function buildCanal(params = {}) {
  const mode = params.mode || 'locks';
  const P = {
    length: 2400, width: 110, depth: 14, bank: 8, lanes: 1, chambers: 3, chamberLength: 305, chamberWidth: 33.5,
    lift: 8.5, wallThick: 15, centerWall: 18, gateType: 'miter', wallColor: COL.concrete, ground: 0xd8c07a,
    groundHigh: 0x93b85c, seed: 6, stageTimes: null, ...params,
  };
  const S = P.scale ?? 1;
  const M = makeMats();
  const group = new THREE.Group();
  const rand = rng(P.seed);
  const st = Object.fromEntries(STAGES[mode].map(([id, , a, b]) => [id, (P.stageTimes || {})[id] || [a, b]]));
  const stages = STAGES[mode].map(([id, label]) => ({ id, label, from: st[id][0], to: st[id][1] }));
  const Lh = P.length * S / 2;
  const tmpC = new THREE.Color();
  let cut = null, lastP = 1;
  const waters = [];
  const addWater = o => { const w = makeWater({ opacity: 0.88, color: WATER.river, depth: 1, ...o }); group.add(w.mesh); waters.push(w); return w; };
  const cutGroup = new THREE.Group(); group.add(cutGroup);
  const cutM = { rock: M(COL.rockCut, { side: THREE.DoubleSide }), cut: M(COL.cut, { side: THREE.DoubleSide }), gal: M(COL.gallery, { side: THREE.DoubleSide }),
    water: M(WATER.river, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), sand: M(COL.sandWet, { side: THREE.DoubleSide }),
    rip: M(COL.riprap, { side: THREE.DoubleSide }), mat: M(0x5b4a3a, { side: THREE.DoubleSide }) };
  const clearCut = () => { for (const ch of [...cutGroup.children]) { ch.geometry.dispose(); cutGroup.remove(ch); } };
  const capZ = (pts, m, dz = 0.05) => { const me = new THREE.Mesh(capGeometry(pts, 'z', cut.offset + dz * S), m); cutGroup.add(me); return me; };
  const api = { group, stages };

  // =====================================================================================================
  if (mode === 'locks' || mode === 'sealevel') {
    const W = P.width * S, D = P.depth * S, bank = P.bank * S;
    const locks = mode === 'locks';
    const nCh = locks ? P.chambers : 0, chL = P.chamberLength * S, chW = P.chamberWidth * S, lift = P.lift * S;
    const wt = P.wallThick * S, cwT = P.centerWall * S, lanes = locks ? P.lanes : 0;
    const gateL = 12 * S, flightL = nCh * (chL + gateL) + gateL;
    const x0 = locks ? -flightL / 2 : 0; // lock flight start
    const chamberX = i => x0 + gateL + i * (chL + gateL); // start x of chamber i
    const laneZ = Array.from({ length: lanes }, (_, k) => (k - (lanes - 1) / 2) * (chW + cwT));
    const lockHalfW = lanes ? (lanes * chW + (lanes - 1) * cwT) / 2 + wt : 0;
    const topLevel = nCh * lift;
    // water level of the canal at x (fully operating, between transits)
    const levelAt = x => !locks ? 0 : x < x0 ? 0 : x > x0 + flightL ? topLevel : Math.min(nCh, Math.max(0, Math.floor((x - x0) / (chL + gateL)))) * lift;
    const smoothLevel = x => !locks ? 0 : THREE.MathUtils.lerp(0, topLevel, smooth(x, x0 - 40 * S, x0 + flightL + 40 * S));
    // excavation progress at x
    const exc = (x, p) => {
      if (locks) return smooth(p, st.excavate[0] + 0.08 * fbm(x / 300, 0, P.seed, 2), st.excavate[1]);
      // sealevel: pilot channel advances from the sea end (x = -Lh) across the stretch
      const front = st.dig[0] + (st.dig[1] - st.dig[0]) * (x + Lh) / (2 * Lh);
      return smooth(p, front - 0.05, front + 0.002);
    };
    const widenF = p => (locks ? 1 : smooth(p, st.widen[0], st.widen[1]));
    // channel cross-section half widths
    const pilotW = (P.pilotWidth ?? P.width * 0.4) * S, pilotD = (P.pilotDepth ?? P.depth * 0.35) * S;
    const sectionAt = p => {
      const f = widenF(p);
      return { hw: THREE.MathUtils.lerp(pilotW, W, f) / 2, d: THREE.MathUtils.lerp(pilotD, D, f) };
    };
    const baseGround0 = (x, z) => smoothLevel(x) + bank + (fbm(x / (220 * S), z / (220 * S), P.seed, 3) - 0.5) * bank * 0.9 * smooth(Math.abs(z), W * 0.8, W * 1.6);
    // optional open water at the ends: a bay below the flight (upper/lowerOpen = distance from the flight in m)
    const baseGround = (x, z) => {
      let y = baseGround0(x, z);
      const isl = fbm(x / (300 * S), z / (300 * S), P.seed + 5, 3);
      if (P.upperOpen != null) { const xs = (locks ? x0 + flightL : Lh) + P.upperOpen * S; const f = smooth(x, xs, xs + 200 * S) * (isl < 0.62 ? 1 : 0.3); y = THREE.MathUtils.lerp(y, (locks ? topLevel : 0) - D * 0.8, f); }
      if (P.lowerOpen != null) { const xs = (locks ? x0 : -Lh) - P.lowerOpen * S; const f = smooth(-x, -xs, -xs + 200 * S) * (isl < 0.62 ? 1 : 0.3); y = THREE.MathUtils.lerp(y, -D * 0.8, f); }
      return y;
    };
    const groundAt = (x, z, p) => {
      const g0 = baseGround(x, z);
      const e = exc(x, p);
      if (e <= 0) return g0;
      const lv = locks ? levelAt(x) : 0;
      // lock site: rectangular pit down to chamber floors
      if (locks && x > x0 - 30 * S && x < x0 + flightL + 30 * S && Math.abs(z) < lockHalfW + 10 * S) {
        const floor = lv - D - 2 * S;
        return THREE.MathUtils.lerp(g0, floor, e * (1 - smooth(Math.abs(z), lockHalfW + 2 * S, lockHalfW + 10 * S)));
      }
      const { hw, d } = locks ? { hw: W / 2, d: D } : sectionAt(p);
      const az = Math.abs(z), slope = 2.5; // side slope 1 : 2.5
      const bottom = lv - d;
      const yC = az < hw - d * slope ? bottom : az < hw ? THREE.MathUtils.lerp(bottom, lv + 0.5 * S, (az - (hw - d * slope)) / (d * slope)) : Infinity;
      return Math.min(g0, THREE.MathUtils.lerp(g0, Math.min(g0, yC), e));
    };
    const ZW = Math.max(W * 8, 1600 * S), XW = Lh + 1200 * S;
    const groundCol = new THREE.Color(P.ground), highCol = new THREE.Color(P.groundHigh), wetCol = new THREE.Color(COL.sandWet);
    const geo = heightfield({ x0: -XW, x1: XW, z0: -ZW, z1: ZW, nx: 220, nz: 140, h: (x, z) => groundAt(x, z, 0), col: (x, z, y, sl, c) => c.copy(groundCol) });
    const terrain = addMesh(group, geo, M(0xffffff, { vertexColors: true, roughness: 0.95 }), { shadow: false });
    const pos = geo.attributes.position, colA = geo.attributes.color;
    // dressing: trees / scrub and small houses beside the canal (detail for wide shots)
    {
      const tr = rng(P.seed + 41), nT = P.trees ?? (locks ? 1600 : 500), nH = P.houses ?? (locks ? 60 : 40);
      const keep = (x, z) => Math.abs(z) > Math.max(W * 0.75, lockHalfW + 30 * S) + 10 * S && !(P.upperOpen != null && baseGround(x, z) < (locks ? topLevel : 0) + 1);
      const tg = locks ? new THREE.ConeGeometry(1, 1, 6) : new THREE.IcosahedronGeometry(1, 0);
      tg.translate(0, 0.5, 0);
      const ti = new THREE.InstancedMesh(tg, M(0xffffff, { roughness: 0.9 }), nT), m4t = new THREE.Matrix4(), ct = new THREE.Color();
      let k = 0;
      for (let t = 0; t < nT * 5 && k < nT; t++) {
        const x = (tr() * 2 - 1) * XW, z = (tr() * 2 - 1) * ZW * 0.7;
        if (!keep(x, z) || baseGround(x, z) < 0.5 * S + (locks ? smoothLevel(x) : 0)) continue;
        const h = (locks ? 9 + tr() * 9 : 1.5 + tr() * 2.5) * S * (P.treeScale ?? 1);
        m4t.makeScale(h * (locks ? 0.38 : 1.3), h, h * (locks ? 0.38 : 1.3)); m4t.setPosition(x, baseGround(x, z) - 0.3 * S, z);
        ti.setMatrixAt(k, m4t); ti.setColorAt(k, ct.set(P.treeColor ?? (locks ? 0x3b7a35 : 0x9a8a55)).offsetHSL((tr() - 0.5) * 0.05, 0, (tr() - 0.5) * 0.12)); k++;
      }
      ti.count = k; ti.castShadow = true; group.add(ti);
      const hi = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff), nH), ri = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1, 4), M(P.roofColor ?? (locks ? 0xb5523b : 0xd9c08a)), nH);
      let j = 0;
      for (let t = 0; t < nH * 20 && j < nH; t++) {
        const cx = (tr() * 2 - 1) * XW * 0.8, cz = (tr() > 0.5 ? 1 : -1) * (Math.max(W, lockHalfW * 2) * (0.9 + tr() * 1.6));
        if (!keep(cx, cz)) continue;
        const w = (8 + tr() * 8) * S, hh = (4 + tr() * 4) * S, y = baseGround(cx, cz);
        m4t.makeScale(w, hh, w * 0.8); m4t.setPosition(cx, y + hh / 2, cz); hi.setMatrixAt(j, m4t); hi.setColorAt(j, ct.set(locks ? 0xf1e6cf : 0xe9dcc0));
        m4t.compose(new THREE.Vector3(cx, y + hh + w * 0.2, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4), new THREE.Vector3(w * 0.95, w * 0.4, w * 0.75)); ri.setMatrixAt(j, m4t); j++;
      }
      hi.count = ri.count = j; hi.castShadow = ri.castShadow = true; group.add(hi, ri);
    }
    let lastTerrainP = -1;
    const updateTerrain = p => {
      const pq = Math.round(p * 400) / 400; // terrain only changes in small steps
      if (pq === lastTerrainP) return; lastTerrainP = pq;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = groundAt(x, z, pq), g0 = baseGround(x, z);
        pos.setY(i, y);
        const n = fbm(x / (40 * S), z / (40 * S), P.seed + 3, 2);
        tmpC.copy(groundCol).lerp(highCol, locks ? clamp01((g0 - smoothLevel(x) - bank * 0.6) / bank) * 0.8 : 0);
        if (g0 - y > 0.5 * S) tmpC.copy(wetCol).lerp(groundCol, 0.3);
        tmpC.multiplyScalar(0.92 + n * 0.16);
        colA.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      }
      pos.needsUpdate = true; colA.needsUpdate = true; geo.computeVertexNormals();
    };

    // ---- lock walls (monolith lifts), floors, gates, culverts ----
    const lw = [];
    let wallInst = null, gates = [];
    if (locks) {
      const mono = 15 * S, liftH = Math.max(1.5 * S, (topLevel + D + 4 * S) / 10);
      const walls = []; // { z, t, xa, xb }
      for (let k = 0; k <= lanes; k++) {
        const z = k === 0 ? laneZ[0] - chW / 2 - wt / 2 : k === lanes ? laneZ[lanes - 1] + chW / 2 + wt / 2 : (laneZ[k - 1] + laneZ[k]) / 2;
        walls.push({ z, t: k === 0 || k === lanes ? wt : cwT });
      }
      for (const w of walls) {
        const n = Math.ceil(flightL / mono);
        for (let i = 0; i < n; i++) {
          const xa = x0 + i * mono, xb = Math.min(x0 + flightL, xa + mono), xm = (xa + xb) / 2;
          const floor = levelAt(Math.min(xm, x0 + flightL - 1)) - D - 2 * S;
          const fb = Math.max(1 * S, D * 0.25); // freeboard above the high pool
          const yTop = (xm > x0 + flightL - gateL ? topLevel : levelAt(xm) + lift) + fb;
          for (let y = floor; y < yTop - 0.1; y += liftH) lw.push({ x: xm, len: xb - xa, z: w.z, t: w.t, y0: y, y1: Math.min(yTop, y + liftH), i, k: Math.round((y - floor) / liftH) });
        }
      }
      // pour order: lift by lift, alternate monoliths staggered
      const keys = lw.map(b => b.k + (b.i % 2) * 1.5 + rand() * 0.3);
      const lo = Math.min(...keys), hi = Math.max(...keys);
      lw.forEach((b, n) => { b.tau = st.walls[0] + (st.walls[1] - st.walls[0]) * 0.97 * (keys[n] - lo) / (hi - lo); });
      wallInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), lw.length);
      wallInst.castShadow = wallInst.receiveShadow = true;
      M.list.push(wallInst.material);
      group.add(wallInst);
      // floors (chamber slabs) with culverts shown in section
      for (let i = 0; i < nCh; i++) for (const lz of laneZ) {
        const fl = addMesh(group, new THREE.BoxGeometry(chL + gateL, 3 * S, chW), M(P.wallColor));
        fl.position.set(chamberX(i) + chL / 2 - gateL / 2, i * lift - D - 0.5 * S, lz);
        fl.userData.tau = st.walls[0] + 0.05;
        gates.push({ floor: fl });
      }
      gates = gates.filter(g => !g.floor).concat(gates.filter(g => g.floor)); // floors kept in list for visibility
      // gates: index j = 0..nCh at x = chamberX(j) - gateL/2
      const gateMat = M(P.gateType === 'lift' ? 0x8a5a2e : COL.gate, { metalness: P.gateType === 'lift' ? 0 : 0.3, roughness: 0.6 });
      api._gates = [];
      for (let j = 0; j <= nCh; j++) for (const lz of laneZ) {
        const gx = x0 + j * (chL + gateL) + gateL / 2;
        const hiSide = j * lift; // upstream (higher) pool level at this gate
        const gh = hiSide - ((j - 1) * lift) + D + 2 * S; // height to hold the head
        const leaves = [];
        if (P.gateType === 'lift') {
          const leaf = addMesh(group, new THREE.BoxGeometry(2 * S, Math.max(gh, D + lift), chW + 2 * S), gateMat);
          leaf.userData = { base: new THREE.Vector3(gx, (j - 1) * lift - D + Math.max(gh, D + lift) / 2, lz), h: Math.max(gh, D + lift) };
          leaves.push(leaf);
          // timber frame posts
          for (const s of [-1, 1]) addMesh(group, new THREE.BoxGeometry(3 * S, Math.max(gh, D + lift) * 2, 3 * S), M(0x6b4423)).position.set(gx, hiSide, lz + s * (chW / 2 + 1.5 * S));
        } else {
          for (const s of [-1, 1]) {
            const pivot = new THREE.Group();
            const lh = Math.max(gh, D + 2 * S);
            const leaf = addMesh(pivot, new THREE.BoxGeometry(2 * S, lh, chW * 0.56), gateMat);
            leaf.position.set(0, 0, -s * chW * 0.28);
            pivot.position.set(gx, (j - 1) * lift - D + lh / 2, lz + s * chW / 2);
            pivot.userData = { s };
            group.add(pivot);
            leaves.push(pivot);
          }
        }
        api._gates.push({ j, lz, leaves, gx });
      }
    }

    // ---- bank lining (sealevel): riprap strips along the waterline ----
    const lining = [];
    if (!locks) {
      for (const s of [-1, 1]) {
        const m = addMesh(group, new THREE.BoxGeometry(2 * Lh, 1.5 * S, 12 * S), M(COL.riprap), { shadow: false });
        m.rotation.x = s * -0.38; m.position.set(0, 0.3 * S, s * (W / 2 - 4 * S));
        lining.push(m);
      }
    }

    // ---- water ----
    // locks: lower approach (sea level), chamber volumes, upper approach (lake). sealevel: one strip that grows.
    const chW_ = [];
    let lowerW, upperW, canalW;
    if (locks) {
      lowerW = addWater({ rect: [-XW, -ZW, x0 + gateL / 2, ZW], color: WATER.sea });
      upperW = addWater({ rect: [x0 + flightL - gateL / 2, -ZW, XW, ZW], color: WATER.lake });
      for (let i = 0; i < nCh; i++) for (const lz of laneZ) {
        const w = addWater({ rect: [chamberX(i) - gateL / 2, lz - chW / 2, chamberX(i) + chL + gateL / 2, lz + chW / 2] });
        chW_.push({ i, lz, w });
      }
    } else {
      canalW = addWater({ rect: [-XW, -ZW, XW, ZW], color: WATER.sea });
    }

    // ---- transit (lock cycle / convoy) ----
    const tr = st.transit;
    const nUnits = 2 * nCh + 1;
    const cycle = p => { // returns { k: phase index, f: 0..1 inside phase }
      const u = clamp01((p - tr[0]) / (tr[1] - tr[0])) * nUnits;
      const k = Math.min(nUnits - 1, Math.floor(u));
      return { k, f: u - k, u };
    };
    const chamberLevel = (i, p) => {
      if (p < tr[0]) return i * lift; // resting: each chamber at its lower pool, ready for an upbound ship
      const { k, f } = cycle(p);
      const fillK = 2 * i + 1; // phase index of filling chamber i
      if (k < fillK) return i * lift;
      if (k === fillK) return i * lift + lift * smooth(f, 0.1, 0.9);
      return (i + 1) * lift;
    };
    const gateOpen = (j, p) => {
      if (p < st.flood[1]) return 0;
      if (p < tr[0]) return j === 0 ? 1 : 0;
      const { k, f } = cycle(p);
      const moveK = 2 * j;
      if (k === moveK) return 1;
      if (k === moveK - 1) return smooth(f, 0.85, 1); // opens as the fill ends
      if (k === moveK + 1) return 1 - smooth(f, 0, 0.15); // closes behind the ship
      return 0;
    };
    const shipStations = locks ? [x0 - chL * 0.7, ...Array.from({ length: nCh }, (_, i) => chamberX(i) + chL / 2), x0 + flightL + chL * 0.8] : [];
    api.shipAt = (p, slot = 0) => {
      if (locks) {
        if (slot === 0) {
          if (p < st.flood[1]) return null;
          const { k, f } = cycle(p);
          let x;
          if (p < tr[0]) x = shipStations[0];
          else if (k % 2 === 0) x = THREE.MathUtils.lerp(shipStations[k / 2], shipStations[k / 2 + 1], smooth(f, 0.05, 0.95));
          else x = shipStations[(k + 1) / 2];
          return { x, z: laneZ[0], heading: 0, y: api.waterAt(x, laneZ[0]), moving: k % 2 === 0 && p >= tr[0] };
        }
        // slot 1: a downbound ship waiting in the upper approach / other lane
        const lz = laneZ[Math.min(lanes - 1, 1)];
        const x = x0 + flightL + chL * (lanes > 1 ? -0.5 + 0 : 1.6);
        if (p < st.flood[1]) return null;
        return { x: lanes > 1 ? chamberX(nCh - 1) + chL / 2 : x, z: lz, heading: Math.PI, y: api.waterAt(lanes > 1 ? chamberX(nCh - 1) + chL / 2 : x, lz) };
      }
      // sealevel convoy: ships sail +x during transit, spaced by slot
      const f = clamp01((p - tr[0]) / (tr[1] - tr[0]));
      if (p < tr[0]) return null;
      const x = -Lh - 300 * S + (2 * Lh + 600 * S) * f - slot * 420 * S;
      return { x, z: 0, heading: 0, y: 0, moving: true };
    };
    api.waterAt = (x, z) => {
      if (!locks) return 0;
      if (x < x0 + gateL / 2) return 0;
      if (x > x0 + flightL - gateL / 2) return topLevel;
      const i = Math.min(nCh - 1, Math.max(0, Math.floor((x - x0 - gateL / 2) / (chL + gateL))));
      return chamberLevel(i, lastP);
    };

    const m4 = new THREE.Matrix4(), cOld = new THREE.Color(P.wallColor), cNew = new THREE.Color(COL.concreteFresh), cCut = new THREE.Color(COL.cut);
    let frontierV = new THREE.Vector3();
    api.setProgress = p => {
      p = clamp01(p); lastP = p;
      updateTerrain(p);
      if (locks) {
        let last = null;
        lw.forEach((b, n) => {
          const g = clamp01((p - b.tau) / 0.008);
          const beyond = cut && b.z - b.t / 2 > cut.offset;
          if (g <= 0 || beyond) { m4.makeScale(0, 0, 0); wallInst.setMatrixAt(n, m4); return; }
          last = b;
          const h = (b.y1 - b.y0) * g;
          m4.makeScale(b.len - 0.3 * S, h - 0.15 * S, b.t);
          m4.setPosition(b.x, b.y0 + h / 2, b.z);
          wallInst.setMatrixAt(n, m4);
          const onCut = cut && b.z + b.t / 2 > cut.offset;
          wallInst.setColorAt(n, onCut ? cCut : tmpC.copy(cNew).lerp(cOld, smooth(p - b.tau, 0.005, 0.04)));
        });
        wallInst.instanceMatrix.needsUpdate = true; if (wallInst.instanceColor) wallInst.instanceColor.needsUpdate = true;
        if (last) frontierV.set(last.x, last.y1, last.z);
        else frontierV.set(x0 + flightL * clamp01((p - st.excavate[0]) / (st.excavate[1] - st.excavate[0])), groundAt(x0 + flightL * 0.5, lockHalfW + 14 * S, p) + 0.3 * S, lockHalfW + 14 * S);
        for (const ch of group.children) if (ch.userData.tau != null) ch.visible = p > ch.userData.tau;
        const gv = smooth(p, st.gates[0], st.gates[1]);
        for (const g of api._gates) {
          const o = gateOpen(g.j, p);
          for (const leaf of g.leaves) {
            leaf.visible = gv > 0.05;
            if (P.gateType === 'lift') {
              leaf.position.copy(leaf.userData.base); leaf.position.y += o * leaf.userData.h * 0.95;
            } else {
              // closed: leaves meet at a shallow V pointing upstream (+x); open: folded into wall recesses
              leaf.rotation.y = leaf.userData.s * THREE.MathUtils.lerp(-0.36, Math.PI / 2 - 0.05, o);
            }
          }
          if (!frontierV.lengthSq() || (p > st.gates[0] && p < st.gates[1])) frontierV.set(g.gx, (g.j) * lift + 4 * S, g.lz);
        }
        // water
        const fl = smooth(p, st.flood[0], st.flood[1]);
        const bottomOf = i => i * lift - D - 2 * S;
        lowerW.setSpan(-D - 3 * S, 0);
        lowerW.mesh.visible = true;
        upperW.setSpan(topLevel - D - 3 * S, THREE.MathUtils.lerp(topLevel - D - 2.5 * S, topLevel, fl));
        upperW.mesh.visible = fl > 0.01;
        for (const c of chW_) {
          const lvl = THREE.MathUtils.lerp(bottomOf(c.i), chamberLevel(c.i, p), fl);
          c.w.setSpan(bottomOf(c.i) + 0.5 * S, lvl);
          c.w.mesh.visible = fl > 0.01;
        }
      } else {
        const front = -Lh + 2 * Lh * clamp01((p - st.dig[0]) / (st.dig[1] - st.dig[0]));
        const { d } = sectionAt(p);
        canalW.setSpan(-d - 1 * S, 0);
        // the sea fills the cut behind the dredgers; ahead of the front it is still dry land
        canalW.mesh.scale.x = 1; canalW.mesh.position.x = 0;
        const xr = p >= st.dig[1] ? XW : front + 15 * S;
        canalW.mesh.scale.x = (xr + XW) / (2 * XW); canalW.mesh.position.x = -XW * (1 - canalW.mesh.scale.x);
        canalW.mesh.visible = xr > -XW + 1;
        { const zb = sectionAt(p).hw + 22 * S, xf = Math.min(front, Lh); frontierV.set(xf, groundAt(xf, zb, p) + 0.3 * S, zb); }
        const ln = smooth(p, st.line[0], st.line[1]);
        lining.forEach((m, k) => { m.visible = ln > 0.02; m.scale.x = Math.max(0.01, ln); m.position.x = -Lh * (1 - ln); m.position.z = (k ? 1 : -1) * (sectionAt(p).hw - 4 * S); });
      }
      if (cut) buildCut(p);
    };
    const buildCut = p => {
      clearCut();
      if (!locks) {
        // cross-section of the canal at x = offset: ground, water, and the 1869 section outlined for comparison
        const x = cut.offset, pts = [];
        for (let k = 0; k <= 200; k++) { const z = -ZW * 0.5 + ZW * k / 200; pts.push([z, groundAt(x, z, p) - 0.1 * S]); }
        pts.push([ZW * 0.5, -D * 3 - 600 * S], [-ZW * 0.5, -D * 3 - 600 * S]);
        const add = (pp, m, dx) => { const me = new THREE.Mesh(capGeometry(pp, 'x', x + dx * S), m); cutGroup.add(me); };
        add(pts, cutM.rock, 0.05);
        const wp = [];
        const hw = sectionAt(p).hw;
        if (x < -Lh + 2 * Lh * clamp01((p - st.dig[0]) / (st.dig[1] - st.dig[0])) + 15 * S) {
          for (let k = 0; k <= 60; k++) { const z = -hw - 5 * S + (2 * hw + 10 * S) * k / 60; wp.push([z, Math.min(0, groundAt(x, z, p))]); }
          wp.push([hw + 5 * S, 0], [-hw - 5 * S, 0]);
          add(wp, cutM.water, 0.1);
        }
        if (widenF(p) > 0.05) { // original 1869 cut (54 m x 8 m) drawn over the modern section
          const a = pilotW / 2, d0 = pilotD, sl = 2.5;
          add([[-a + d0 * sl, -d0], [a - d0 * sl, -d0], [a, 0.2 * S], [-a, 0.2 * S]], cutM.cut, 0.15);
        }
        return;
      }
      const z = cut.offset, pts = [];
      for (let k = 0; k <= 200; k++) { const x = -XW + 2 * XW * k / 200; pts.push([x, groundAt(x, z, p) - 0.1 * S]); }
      pts.push([XW, -D * 3 - 600 * S], [-XW, -D * 3 - 600 * S]);
      capZ(pts, cutM.rock);
      if (locks) {
        // chamber floor slabs with culverts, and water in each chamber
        for (let i = 0; i < nCh; i++) {
          const xa = chamberX(i) - gateL / 2, xb = chamberX(i) + chL + gateL / 2, fy = i * lift - D - 2 * S;
          if (p < st.walls[0] + 0.05) continue;
          const k = Math.min(1, D / (13 * S));
          capZ([[xa, fy - 6 * S * k], [xb, fy - 6 * S * k], [xb, fy + 1 * S * k], [xa, fy + 1 * S * k]], cutM.cut, 0.08);
          capZ([[xa + 4 * S, fy - 4.5 * S * k], [xb - 4 * S, fy - 4.5 * S * k], [xb - 4 * S, fy - 1.5 * S * k], [xa + 4 * S, fy - 1.5 * S * k]], cutM.gal, 0.12);
          const fl = smooth(p, st.flood[0], st.flood[1]);
          const lvl = THREE.MathUtils.lerp(fy, chamberLevel(i, p), fl);
          if (lvl > fy + 0.2) capZ([[xa, fy + 1 * S * Math.min(1, D / (13 * S))], [xb, fy + 1 * S * Math.min(1, D / (13 * S))], [xb, lvl], [xa, lvl]], cutM.water, 0.1);
        }
      } else {
        const { hw, d } = sectionAt(p);
        void hw; void d;
      }
    };
    const R = locks ? Math.max(flightL * 0.75, 160 * S) : Math.max(Lh * 0.6, 400 * S);
    const lockCX = locks ? x0 + flightL / 2 : 0;
    api.radius = Math.max(Lh, ZW) * 0.9;
    api.topY = locks ? topLevel + 10 * S : bank;
    api.frontier = p => { if (p !== lastP) api.setProgress(p); return frontierV.clone(); };
    api.setCut = c => {
      const same = (c && cut && Math.abs(c.offset - cut.offset) < 1e-6) || (!c && !cut);
      if (same) return;
      cut = c ? { axis: locks ? 'z' : 'x', offset: c.offset } : null;
      const planes = cut ? [new THREE.Plane(locks ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(-1, 0, 0), cut.offset + 0.1 * S)] : [];
      M.setClip(planes);
      for (const m of Object.values(cutM)) m.clippingPlanes = null;
      for (const w of waters) w.setClip(planes);
      api.setProgress(lastP);
      if (!cut) clearCut();
    };
    const zc = locks ? laneZ[0] : 0;
    api.views = {
      hero: { preset: 'orbit', center: [lockCX, api.topY * 0.4, 0], radius: R * 0.85, height: R * 0.3, startDeg: 145, sweep: 25 },
      wide: { preset: 'orbit', center: [0, 0, 0], radius: R * 2.0, height: R * 0.8, startDeg: 200, sweep: 30 },
      low: { preset: 'orbit', center: [lockCX, api.topY * 0.5, zc], radius: R * 0.5, height: Math.max(api.topY * 0.6 + 6 * S, R * 0.16), startDeg: 120, sweep: 20 },
      top: { preset: 'orbit', center: [lockCX, 0, 0], radius: R * 0.2, height: R * 1.6, startDeg: 90, sweep: 15 },
      follow: { preset: 'zoomDetail', target: 'frontier', dir: [-0.8, 0.6, 1], fromDist: R * 0.7, toDist: R * 0.3 },
      frontier: { preset: 'zoomDetail', target: 'frontier', dir: [-0.6, 0.7, 1], fromDist: R * 0.6, toDist: R * 0.25 },
      cut: locks ? { preset: 'sectionCut', axis: 'z', cutFrom: ZW * 0.5, cutTo: zc, center: [lockCX, api.topY * 0.2, zc],
        radius: flightL * 0.5, height: flightL * 0.1, startDeg: 0, sweep: 14 }
        : { preset: 'sectionCut', axis: 'x', cutFrom: Lh, cutTo: 0, center: [0, -D * 0.4, 0], radius: W * 1.7, height: W * 0.25, startDeg: 78, sweep: 16 },
    };
    // wave 2: more distinct angles
    if (locks) {
      const g1 = x0 + gateL / 2 + (chL + gateL) * Math.min(1, nCh), z1 = laneZ[0], k = Math.max(chW * 2.5, 40 * S);
      const cxm = i => chamberX(Math.min(i, nCh - 1)) + chL / 2, top = topLevel;
      Object.assign(api.views, {
        gate: { preset: 'zoomDetail', target: [g1, top * 0.6 + lift * 0.3, z1], dir: [0.9, 0.55, 0.35], fromDist: k * 2.2, toDist: k * 1.1 },
        gateLow: { preset: 'zoomDetail', target: [x0 + gateL / 2, D * 0.1, z1], dir: [-1, 0.35, 0.25], fromDist: k * 2, toDist: k * 1.1 },
        chamber: { preset: 'dolly', from: [chamberX(0) - chL * 0.25, lift + D * 0.4 + 6 * S, z1], to: [chamberX(0) + chL * 0.15, lift + D * 0.3 + 6 * S, z1], target: [cxm(nCh - 1) + chL, top, z1] },
        wallTop: { preset: 'dolly', from: [x0 - 20 * S, top + 12 * S, z1 - chW / 2 - wt / 2], to: [x0 + flightL * 0.45, top + 10 * S, z1 - chW / 2 - wt / 2], target: [x0 + flightL, top * 0.5, z1 + chW] },
        lockTop: { preset: 'orbit', center: [cxm(Math.floor(nCh / 2)), 0, 0], radius: Math.max(lockHalfW, 10 * S) * 0.3, height: Math.max(chL * 1.1, 60 * S), startDeg: 0, sweep: 18 },
        approach: { preset: 'dolly', from: [x0 - Math.max(flightL * 0.9, 300 * S), 18 * S, z1 - chW * 1.5], to: [x0 - Math.max(flightL * 0.35, 120 * S), 14 * S, z1 - chW], target: [x0 + flightL * 0.3, top * 0.6, z1] },
        lake: { preset: 'orbit', center: [x0 + flightL, top, 0], radius: Math.max(flightL * 0.55, 140 * S), height: Math.max(flightL * 0.12, 22 * S), startDeg: 70, sweep: 22 },
        sideLow: { preset: 'orbit', center: [lockCX, top * 0.4, lockHalfW], radius: Math.max(flightL * 0.35, 90 * S), height: 4 * S + top * 0.3, startDeg: 15, sweep: 20, lookUp: 4 * S },
        stepView: { preset: 'orbit', center: [lockCX, top * 0.5, 0], radius: Math.max(flightL * 0.6, 140 * S), height: Math.max(flightL * 0.08, 18 * S), startDeg: -75, sweep: 16 },
        pit: { preset: 'orbit', center: [lockCX, -D, 0], radius: Math.max(flightL * 0.3, 70 * S), height: Math.max(flightL * 0.35, 80 * S), startDeg: 40, sweep: 20 },
        wallClose: { preset: 'zoomDetail', target: 'frontier', dir: [0.4, 0.5, -1], fromDist: k * 1.4, toDist: k * 0.6 },
        cutClose: { preset: 'sectionCut', axis: 'z', cutFrom: ZW * 0.3, cutTo: zc, center: [x0 + gateL + chL * 0.5, -D * 0.5, zc], radius: Math.max(chL * 0.55, 60 * S), height: D * 0.6, startDeg: 12, sweep: 10 },
        cutHigh: { preset: 'sectionCut', axis: 'z', cutFrom: ZW * 0.4, cutTo: zc, center: [lockCX, 0, zc], radius: flightL * 0.45, height: flightL * 0.32, startDeg: -15, sweep: 12 },
      });
    } else {
      const k = W;
      Object.assign(api.views, {
        bank: { preset: 'orbit', center: [0, 0, 0], radius: W * 1.6, height: bank + 6 * S, startDeg: 20, sweep: 16, lookUp: -2 * S },
        aerial: { preset: 'dolly', from: [-Lh * 0.9, W * 2.2, W * 0.6], to: [-Lh * 0.2, W * 1.6, W * 0.3], target: [Lh * 0.6, 0, 0] },
        along: { preset: 'dolly', from: [-Lh * 0.6, 14 * S, 0], to: [-Lh * 0.1, 12 * S, 0], target: [Lh, 0, 0] },
        overhead: { preset: 'orbit', center: [0, 0, 0], radius: W * 0.25, height: W * 3, startDeg: 90, sweep: 15 },
        desert: { preset: 'orbit', center: [Lh * 0.3, 0, 0], radius: W * 4, height: W * 0.6, startDeg: 160, sweep: 20 },
        mouth: { preset: 'orbit', center: [-Lh, 0, 0], radius: W * 3, height: W * 1.1, startDeg: 230, sweep: 20 },
        digFront: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.5, 0.6], fromDist: k * 1.6, toDist: k * 0.7 },
        digBack: { preset: 'zoomDetail', target: 'frontier', dir: [-1, 0.35, -0.5], fromDist: k * 1.4, toDist: k * 0.6 },
        cutWide: { preset: 'sectionCut', axis: 'x', cutFrom: Lh * 0.5, cutTo: -Lh * 0.2, center: [-Lh * 0.2, -D * 0.3, 0], radius: W * 2.6, height: W * 0.8, startDeg: 60, sweep: 14 },
        cutLow: { preset: 'sectionCut', axis: 'x', cutFrom: Lh * 0.3, cutTo: Lh * 0.1, center: [Lh * 0.1, -D * 0.6, W * 0.25], radius: W * 1.1, height: 2 * S, startDeg: 95, sweep: 10 },
      });
    }
    api.setProgress(1);
    return api;
  }

  // =====================================================================================================
  // barrier
  const nP = P.piers ?? 20, span = (P.pierSpacing ?? 45) * S, gD = (P.channelDepth ?? 35) * S, crest = (P.crest ?? 12) * S;
  const BW = nP * span, ZW = BW / 2 + 500 * S, XW = Math.max(900 * S, BW * 0.9);
  const zOf = i => -BW / 2 + (i + 0.5) * span;
  const seabed = (x, z) => {
    const az = Math.abs(z), edge = BW / 2;
    let y = -gD * (1 - Math.pow(clamp01(az / (edge + 30 * S)), 2.4)) - 4 * S;
    y += (fbm(x / (200 * S), z / (200 * S), P.seed, 3) - 0.5) * 6 * S;
    const land = smooth(az, edge + 40 * S, edge + 160 * S);
    return THREE.MathUtils.lerp(y, 4 * S, land);
  };
  const sandC = new THREE.Color(COL.sandWet), grassC = new THREE.Color(COL.dike);
  const bed = addMesh(group, heightfield({ x0: -XW, x1: XW, z0: -ZW, z1: ZW, nx: 140, nz: 140, h: seabed,
    col: (x, z, y, sl, c) => c.copy(sandC).lerp(grassC, smooth(y, 1 * S, 3 * S)).multiplyScalar(0.92 + fbm(x / 60, z / 60, 2, 2) * 0.16) }),
  M(0xffffff, { vertexColors: true, roughness: 0.95 }), { shadow: false });
  // dikes at both ends
  for (const s of [-1, 1]) {
    const d = addMesh(group, new THREE.BoxGeometry(2 * XW, 10 * S, 60 * S), M(COL.dike));
    d.position.set(0, 4 * S, s * (BW / 2 + 260 * S));
  }
  // mattresses (one strip per pier), piers, sill beams, upper beams, road, gates
  const mats = [], piers = [], sills = [], beams = [], gates = [], rocks = [];
  const pierH = i => crest - seabed(0, zOf(i)) + 2 * S;
  const pierMat = M(P.wallColor ?? COL.concrete);
  for (let i = 0; i < nP; i++) {
    const z = zOf(i), yb = seabed(0, z);
    // foundation mattress: a grid of filled tiles (sand/gravel between geotextile layers), drawn as tiles so it reads
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff), 60);
    { const m4t = new THREE.Matrix4(), ct = new THREE.Color(); let k = 0;
      for (let a = 0; a < 12; a++) for (let b = 0; b < 5; b++) {
        m4t.makeScale(200 * S / 12 * 0.92, 1.1 * S, span / 5 * 0.9); m4t.setPosition(-100 * S + (a + 0.5) * 200 * S / 12, yb + 0.55 * S, z - span / 2 + (b + 0.5) * span / 5);
        m.setMatrixAt(k, m4t); m.setColorAt(k++, ct.set((a + b) % 2 ? 0x6b5640 : 0x7d6a4e)); } }
    m.receiveShadow = true; group.add(m); mats.push(m);
    const pg = new THREE.Group();
    const h = pierH(i);
    addMesh(pg, new THREE.BoxGeometry(50 * S, 6 * S, 25 * S), pierMat).position.set(0, 3 * S, 0); // foot
    addMesh(pg, new THREE.BoxGeometry(24 * S, h - 6 * S, 8 * S), pierMat).position.set(0, 6 * S + (h - 6 * S) / 2, 0); // shaft
    addMesh(pg, new THREE.BoxGeometry(30 * S, 4 * S, 10 * S), pierMat).position.set(0, h - 2 * S, 0); // head
    pg.position.set(0, yb + 0.8 * S, z);
    group.add(pg); piers.push({ g: pg, z, yb, h });
    if (i < nP - 1) {
      const z2 = z + span / 2;
      const ybm = Math.max(yb, seabed(0, z + span)) + 0.8 * S;
      const sill = addMesh(group, new THREE.BoxGeometry(14 * S, 7 * S, span - 8 * S), M(0xbab5aa));
      sill.position.set(0, ybm + 3.5 * S + 6 * S, z2); sills.push(sill);
      const beam = addMesh(group, new THREE.BoxGeometry(12 * S, 6 * S, span - 8 * S), M(0xc9c5bc));
      beam.position.set(-3 * S, crest - 10 * S, z2); beams.push(beam);
      const road = addMesh(group, new THREE.BoxGeometry(14 * S, 3 * S, span), M(COL.road));
      road.position.set(9 * S, crest - 0.5 * S, z2); beams.push(road);
      const gh = crest - 13 * S - (ybm + 13 * S);
      const gate = addMesh(group, new THREE.BoxGeometry(2.5 * S, gh, span - 9 * S), M(0x2f5f9e, { metalness: 0.3, roughness: 0.5 }));
      gate.userData = { yClosed: ybm + 13 * S + gh / 2, yOpen: crest - 13 * S + gh / 2 - 1 * S, gh };
      gate.position.set(-6 * S, gate.userData.yOpen, z2); gates.push(gate);
      const rk = addMesh(group, new THREE.CylinderGeometry(1, 1, 1, 6), M(COL.armour), { shadow: false });
      rk.scale.set(70 * S, 9 * S, span * 0.55); rk.rotation.x = Math.PI / 2; rk.rotation.z = Math.PI / 2;
      rk.rotation.set(0, 0, 0); rk.scale.set(80 * S, 9 * S, span * 0.6); rk.position.set(0, ybm + 3 * S, z2); rocks.push(rk);
    }
  }
  const seaW = addWater({ rect: [-XW, -ZW, -6 * S, ZW], color: WATER.sea });
  const estW = addWater({ rect: [-6 * S, -ZW, XW, ZW], color: WATER.lake });
  const surge = (P.surge ?? 3.5) * S;
  let frontierV = new THREE.Vector3();
  const order = Array.from({ length: nP }, (_, i) => i); // placed from one side to the other
  const placeT = i => st.piers[0] + (st.piers[1] - st.piers[0]) * (order.indexOf(i) + 0.5) / nP;
  const sea = p => surge * smooth(p, st.storm[0], st.storm[0] + (st.storm[1] - st.storm[0]) * 0.6);
  const gateDown = p => smooth(p, st.storm[0], st.storm[0] + (st.storm[1] - st.storm[0]) * 0.35);
  api.waterAt = (x) => (x < 0 ? sea(lastP) : 0);
  const gantry = (P.shipLength ?? 90) * 0.285 * S; // Ostrea's gantry sits this far ahead of the ship's centre
  const carry = p => { const k = clamp01((p - st.piers[0]) / (st.piers[1] - st.piers[0])) * nP; const i = Math.min(nP - 1, Math.floor(k)); return { i, f: k - i }; };
  api.shipAt = (p, slot = 0) => {
    if (slot === 1) { // floating crane (Taklift 4) hangs the steel gates
      if (p < st.gates[0] - 0.01 || p > st.gates[1] + 0.01) return null;
      const gt = clamp01((p - st.gates[0]) / (st.gates[1] - st.gates[0]));
      const j = Math.min(nP - 2, Math.floor(gt * (nP - 1)));
      return { x: -6 * S - gantry, z: zOf(j) + span / 2, heading: 0, y: 0, moving: false };
    }
    // crane ship carries the next pier from the casting basin and sets it down
    if (p < st.piers[0] - 0.02 || p > st.piers[1] + 0.02) return null;
    const { i, f } = carry(p);
    const x = -gantry - 320 * S * (1 - smooth(f, 0.0, 0.5));
    return { x, z: zOf(i), heading: 0, y: 0, moving: f < 0.5 };
  };
  let tNow = 0;
  api.setTime = t => { tNow = t; };
  const nCar = 36, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4.5 * S, 1.6 * S, 2 * S), M(0xffffff), nCar);
  cars.castShadow = true; group.add(cars);
  { const cc = new THREE.Color(); for (let i = 0; i < nCar; i++) cars.setColorAt(i, cc.set([0xe8473d, 0x2f7fd6, 0xf2f2f2, 0x333333, 0xf2b630, 0x3aa856][i % 6])); }
  const m4 = new THREE.Matrix4(), cCut = new THREE.Color(COL.cut);
  const pierMeshes = piers.map(pp => pp.g.children);
  api.setProgress = p => {
    p = clamp01(p); lastP = p;
    mats.forEach((m, i) => { m.visible = p > st.mattress[0] + (st.mattress[1] - st.mattress[0]) * (i + 0.5) / nP; });
    piers.forEach((pp, i) => {
      const t = placeT(i);
      const g = smooth(p, t - 0.01, t + 0.004);
      pp.g.visible = g > 0 && !(cut && pp.z - 25 * S / 2 > cut.offset + 12 * S);
      // carried by the crane ship, hanging under its gantry, then lowered onto the mattress
      const { i: ci, f } = carry(p);
      const inPiers = p >= st.piers[0] && p <= st.piers[1];
      pp.g.position.x = 0; pp.g.position.y = pp.yb + 0.8 * S;
      if (inPiers && i > ci) pp.g.visible = false;
      if (inPiers && i === ci) {
        pp.g.visible = true;
        const sx = -gantry - 320 * S * (1 - smooth(f, 0, 0.5));
        pp.g.position.x = sx + gantry;
        pp.g.position.y = THREE.MathUtils.lerp(2 * S, pp.yb + 0.8 * S, smooth(f, 0.5, 0.92));
        frontierV.set(pp.g.position.x, pp.g.position.y + pp.h, pp.z);
      }
    });
    const sl = smooth(p, st.sill[0], st.sill[1]), bm = smooth(p, st.beams[0], st.beams[1]), gt = smooth(p, st.gates[0], st.gates[1]);
    sills.forEach((m, i) => { m.visible = sl > (i + 0.5) / sills.length; });
    rocks.forEach((m, i) => { m.visible = sl > (i + 0.3) / rocks.length; });
    beams.forEach((m, i) => { m.visible = bm > (Math.floor(i / 2) + 0.5) / sills.length; });
    const down = gateDown(p);
    const gj = Math.min(nP - 2, Math.floor(gt * (nP - 1))), gf = gt * (nP - 1) - gj;
    gates.forEach((m, i) => {
      m.visible = gt > (i + 0.5) / gates.length || (gt > 0 && gt < 1 && i === gj);
      m.position.y = THREE.MathUtils.lerp(m.userData.yOpen, m.userData.yClosed, down);
      if (gt > 0 && gt < 1 && i === gj) m.position.y += (1 - smooth(gf, 0.1, 0.8)) * 30 * S;
    });
    { // traffic on the road once it is open
      const on = p >= st.beams[1], m4c = new THREE.Matrix4();
      for (let i = 0; i < nCar; i++) {
        const dir = i % 2 ? 1 : -1, z = ((((tNow * 14 * S * dir + i * (BW + 200 * S) / nCar) % (BW + 200 * S)) + (BW + 200 * S)) % (BW + 200 * S)) - BW / 2 - 100 * S;
        m4c.makeRotationY(Math.PI / 2); m4c.setPosition(9 * S + dir * 3 * S, crest + 1.6 * S, z);
        if (!on) m4c.makeScale(0, 0, 0);
        cars.setMatrixAt(i, m4c);
      }
      cars.instanceMatrix.needsUpdate = true;
    }
    if (p > st.sill[0] && p < st.gates[1]) frontierV.set(0, crest, zOf(Math.min(nP - 1, Math.floor(Math.max(sl, bm, gt) * (nP - 1)))));
    if (p <= st.mattress[1]) frontierV.set(0, seabed(0, zOf(Math.floor(clamp01(p / st.mattress[1]) * (nP - 1)))), zOf(Math.floor(clamp01(p / st.mattress[1]) * (nP - 1))));
    seaW.setSpan(-gD - 10 * S, sea(p));
    estW.setSpan(-gD - 10 * S, 0);
    // cut colour on the pier sitting on the section plane
    piers.forEach((pp, i) => {
      const on = cut && (cut.axis === 'x' ? Math.abs(cut.offset) < 25 * S : Math.abs(pp.z - cut.offset) < span / 2);
      for (const ch of pierMeshes[i]) ch.material = on ? cutM.cut : pierMat;
    });
    if (cut && cut.axis === 'x') { // lengthwise section along the barrier line
      clearCut();
      const x = cut.offset, pts = [];
      for (let k = 0; k <= 160; k++) { const z = -ZW + 2 * ZW * k / 160; pts.push([z, seabed(x, z) - 0.1 * S]); }
      pts.push([ZW, -gD - 40 * S], [-ZW, -gD - 40 * S]);
      cutGroup.add(new THREE.Mesh(capGeometry(pts, 'x', x + 0.05 * S), cutM.sand));
      const lvl = x < 0 ? sea(p) : 0, w = [];
      for (let k = 0; k <= 80; k++) { const z = -ZW + 2 * ZW * k / 80; w.push([z, Math.min(lvl, seabed(x, z))]); }
      w.push([ZW, lvl], [-ZW, lvl]);
      cutGroup.add(new THREE.Mesh(capGeometry(w, 'x', x + 0.08 * S), cutM.water));
    } else if (cut) {
      clearCut();
      const z = cut.offset, pts = [];
      for (let k = 0; k <= 120; k++) { const x = -XW + 2 * XW * k / 120; pts.push([x, seabed(x, z) - 0.1 * S]); }
      pts.push([XW, -gD - 40 * S], [-XW, -gD - 40 * S]);
      capZ(pts, cutM.sand);
      const sy = (x0, x1, lvl) => { const w = []; for (let k = 0; k <= 30; k++) { const x = x0 + (x1 - x0) * k / 30; w.push([x, Math.min(lvl, seabed(x, z))]); } w.push([x1, lvl], [x0, lvl]); capZ(w, cutM.water, 0.08); };
      sy(-XW, -6 * S, sea(p)); sy(-6 * S, XW, 0);
    }
  };
  api.radius = Math.max(BW * 0.7, 700 * S);
  api.topY = crest;
  api.frontier = p => { if (p !== lastP) api.setProgress(p); return frontierV.clone(); };
  api.setCut = c => {
    const same = (c && cut && Math.abs(c.offset - cut.offset) < 1e-6) || (!c && !cut);
    if (same) return;
    cut = c ? { axis: c.axis === 'x' ? 'x' : 'z', offset: c.offset } : null;
    // clip slightly past the pier on the cut so it shows its full face in cut colour
    const pc = cut ? zOf(Math.round((cut.offset + BW / 2) / span - 0.5)) : 0;
    const planes = !cut ? [] : cut.axis === 'x' ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), cut.offset)]
      : [new THREE.Plane(new THREE.Vector3(0, 0, -1), Math.max(cut.offset, pc + 4.2 * S))];
    M.setClip(planes);
    for (const m of Object.values(cutM)) m.clippingPlanes = m === cutM.cut ? null : null;
    for (const w of waters) w.setClip(planes);
    if (!cut) clearCut();
    api.setProgress(lastP);
  };
  const R = api.radius;
  const zc = P.cutAt != null ? P.cutAt * S : zOf(Math.floor(nP / 2));
  api.views = {
    hero: { preset: 'orbit', center: [0, crest * 0.2, 0], radius: R * 1.1, height: R * 0.45, startDeg: 235, sweep: 25 },
    wide: { preset: 'orbit', center: [0, 0, 0], radius: R * 1.7, height: R * 1.0, startDeg: 300, sweep: 30 },
    low: { preset: 'orbit', center: [0, crest * 0.5, zOf(2)], radius: R * 0.5, height: 8 * S, startDeg: 250, sweep: 20 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: R * 0.3, height: R * 2.0, startDeg: 270, sweep: 15 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [-1, 0.6, 0.4], fromDist: 320 * S, toDist: 140 * S },
    cut: { preset: 'sectionCut', axis: 'z', cutFrom: BW / 2 + 50 * S, cutTo: zc, center: [0, -gD * 0.25, zc], radius: 260 * S, height: 30 * S, startDeg: 22, sweep: 12 },
    pier: { preset: 'zoomDetail', target: [0, crest * 0.4, zOf(Math.floor(nP * 0.3))], dir: [-1, 0.3, 0.45], fromDist: 160 * S, toDist: 85 * S },
    pierEst: { preset: 'zoomDetail', target: [0, crest * 0.2, zOf(Math.floor(nP * 0.65))], dir: [1, 0.25, -0.5], fromDist: 170 * S, toDist: 95 * S },
    gate: { preset: 'zoomDetail', target: [-6 * S, crest - 15 * S, zOf(Math.floor(nP / 2)) + span / 2], dir: [-1, 0.15, 0.2], fromDist: 110 * S, toDist: 55 * S },
    road: { preset: 'dolly', from: [9 * S, crest + 6 * S, -BW / 2 - 40 * S], to: [9 * S, crest + 5 * S, -BW * 0.1], target: [0, crest, BW / 2] },
    seaSide: { preset: 'orbit', center: [0, crest * 0.3, 0], radius: BW * 0.55, height: 6 * S, startDeg: 262, sweep: 16, lookUp: 4 * S },
    estuary: { preset: 'orbit', center: [0, crest * 0.3, 0], radius: BW * 0.65, height: 40 * S, startDeg: 80, sweep: 18 },
    dike: { preset: 'orbit', center: [0, 4 * S, BW / 2 + 180 * S], radius: 260 * S, height: 70 * S, startDeg: 300, sweep: 20 },
    aerial: { preset: 'dolly', from: [-BW * 0.9, BW * 0.5, -BW * 0.7], to: [-BW * 0.5, BW * 0.38, -BW * 0.2], target: [0, 0, BW * 0.2] },
    seabed: { preset: 'orbit', center: [0, -gD * 0.6, zOf(Math.floor(nP / 2))], radius: 220 * S, height: gD * 0.75, startDeg: 230, sweep: 14 },
    placing: { preset: 'zoomDetail', target: 'frontier', dir: [-0.7, 0.45, -0.9], fromDist: 260 * S, toDist: 120 * S },
    underwater: { preset: 'orbit', center: [0, -gD * 0.85, zOf(Math.floor(nP * 0.45))], radius: 110 * S, height: gD * 0.45, startDeg: 240, sweep: 16 },
    underwaterRock: { preset: 'orbit', center: [0, -gD * 0.7, zOf(Math.floor(nP * 0.6)) + span / 2], radius: 80 * S, height: gD * 0.35, startDeg: 300, sweep: 14 },
    cutLong: { preset: 'sectionCut', axis: 'x', cutFrom: 120 * S, cutTo: -1 * S, center: [0, -gD * 0.3, 0], radius: BW * 0.75, height: 25 * S, startDeg: 85, sweep: 12 },
    traffic: { preset: 'zoomDetail', target: [9 * S, crest, zOf(Math.floor(nP * 0.4))], dir: [0.8, 0.45, 0.6], fromDist: 90 * S, toDist: 45 * S },
    carry: { preset: 'zoomDetail', target: 'frontier', dir: [0.6, 0.35, 1], fromDist: 230 * S, toDist: 130 * S },
    cutWide: { preset: 'sectionCut', axis: 'z', cutFrom: BW / 2 + 50 * S, cutTo: zOf(Math.floor(nP * 0.3)), center: [0, -gD * 0.3, zOf(Math.floor(nP * 0.3))], radius: 420 * S, height: 90 * S, startDeg: -28, sweep: 12 },
  };
  api.setProgress(1);
  return api;
}
