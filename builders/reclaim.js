// Land reclamation builder: artificial islands raised from the seabed.
//   shape "palm" (Palm Jumeirah): rock breakwater crescent built first, then trunk and fronds "rainbowed" with
//                 dredged sand, vibro-compaction, then roads, villas and the crescent hotel.
//   shape "rect" (Kansai airport island): sand mat + vertical sand drains into the soft clay seabed, perimeter
//                 seawall, fill dumped by barges until the island rises out of the sea, the clay consolidates and the
//                 island settles, then runway, terminal and the bridge to the mainland.
// Axes: shore / mainland toward +z. 1 unit = 1 m x "scale" horizontally; vertical sizes x "vScale" (exaggerated so a
// 3 m high island reads on screen; say so in building.note). The sea surface is y = 0.
// Pure setProgress(p). Section cut (axis x): water, fill, rock armour, seabed layers and sand drains are capped.
import * as THREE from 'three';
import { fbm, rng } from '../kit/noise.js';
import { makeWater, WATER } from '../props/sea.js';
import { COL, makeMats, addMesh, smooth, clamp01, heightfield, capGeometry } from './_water_common.js';

const STAGES = {
  palm: [['survey', 'Khảo sát, cắm phao định vị', 0, 0.05], ['breakwater', 'Đê chắn sóng hình lưỡi liềm (lõi cát, vỏ đá)', 0.05, 0.4],
    ['trunk', 'Phun cát tạo thân cây cọ', 0.32, 0.52], ['fronds', 'Phun cát tạo 16 tàu lá', 0.5, 0.8],
    ['compaction', 'Nén chặt nền bằng rung sâu', 0.8, 0.88], ['buildings', 'Đường, biệt thự, khách sạn', 0.88, 1]],
  rect: [['drains', 'Thảm cát và giếng cát thoát nước vào lớp sét', 0, 0.12], ['seawall', 'Đê kè bao quanh đảo', 0.08, 0.36],
    ['fill', 'Sà lan đổ đất lấp đầy, đảo nhô khỏi mặt biển', 0.32, 0.7], ['settle', 'Lớp sét bị ép, đảo lún dần', 0.68, 0.82],
    ['airport', 'Đường băng, nhà ga, cầu nối đất liền', 0.8, 1]],
};

export default function buildReclaim(params = {}) {
  const shape = params.shape || 'palm';
  const P = {
    depth: shape === 'palm' ? 10.5 : 18, landHeight: shape === 'palm' ? 3 : 4, scale: shape === 'palm' ? 0.25 : 0.3,
    vScale: shape === 'palm' ? 3 : 2, seed: 8,
    trunkLength: 2000, trunkWidth: 400, fronds: 16, frondLength: 1250, frondWidth: 80, crescentRadius: 2500, crescentWidth: 200,
    islandLength: 4000, islandWidth: 1250, seawallWidth: 60, clayDepth: 20, settlement: 11.5, shoreDistance: 4000,
    ...params,
  };
  const S = P.scale, V = P.vScale;
  const sea = -P.depth * V, top = P.landHeight * V;
  const settleV0 = P.settlement * P.vScale * 0.35;
  const crest = shape === 'rect' ? top + settleV0 : top; // Kansai fill is raised by the expected settlement
  const M = makeMats();
  const group = new THREE.Group();
  const rand = rng(P.seed);
  const st = Object.fromEntries(STAGES[shape].map(([id, , a, b]) => [id, (P.stageTimes || {})[id] || [a, b]]));
  const stages = STAGES[shape].map(([id, label]) => ({ id, label, from: st[id][0], to: st[id][1] }));
  let cut = null, lastP = 1;
  const settleV = settleV0; // drawn settlement (illustrative)

  // ---- elements: capsules from A to B, half width w, underwater slope sw ----
  const els = [];
  const sandMat = M(COL.sandFill), rockMat = M(COL.armour), wetMat = M(COL.sandWet);
  const addEl = (a, b, w, kind, win, extra = {}) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const sw = (kind === 'rock' ? 1.6 : 4) * (crest - sea) * (kind === 'fill' ? 0.3 : 1);
    const sh = new THREE.Shape();
    const r = Math.min(w, len / 2);
    if (kind === 'fill' || extra.box) { sh.moveTo(0, -w); sh.lineTo(len, -w); sh.lineTo(len, w); sh.lineTo(0, w); sh.closePath(); }
    else { sh.moveTo(r, -w); sh.lineTo(len - r, -w); sh.absarc(len - r, 0, w, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(r, w); sh.absarc(r, 0, w, Math.PI / 2, Math.PI * 1.5, false); }
    const H = crest - sea;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: H, bevelSize: sw, bevelSegments: 1, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2); // extrude axis -> +y; shape y -> -z
    // y now spans -H..H+0.01 with the wide skirt at 0: lift so the skirt sits on the seabed and the top at `top`
    const mat = kind === 'rock' ? rockMat : sandMat;
    const m = addMesh(group, geo, mat);
    m.position.set(a[0], sea, a[1]);
    m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    els.push({ a, b, w, sw, len, kind, win, m, H, ...extra });
  };

  const markers = [];
  let frontierV = new THREE.Vector3();
  const XW = shape === 'palm' ? 3600 * S : 3600 * S + P.islandLength * S / 2;
  const shoreZ = shape === 'palm' ? 2150 * S : (P.islandWidth / 2 + P.shoreDistance) * S;

  if (shape === 'palm') {
    const tl = P.trunkLength * S, tw = P.trunkWidth * S / 2, z0 = 2000 * S - 50 * S, z1 = z0 - tl;
    // crescent: arc around the -z side, built in 28 pieces with two openings
    const Rc = P.crescentRadius * S, cz = z1 + 900 * S, cwid = P.crescentWidth * S / 2;
    const nC = 28, a0 = Math.PI * 1.08, a1 = Math.PI * 1.92;
    for (let k = 0; k < nC; k++) {
      if (k === 7 || k === 20) continue; // circulation gaps
      const fa = a0 + (a1 - a0) * (k - 0.08) / nC, fb = a0 + (a1 - a0) * (k + 1.08) / nC;
      const A = [Rc * Math.cos(fa), cz + Rc * Math.sin(fa)], B = [Rc * Math.cos(fb), cz + Rc * Math.sin(fb)];
      const ord = Math.abs(k - nC / 2) / (nC / 2); // from the middle outward
      const t0 = st.breakwater[0] + (st.breakwater[1] - st.breakwater[0]) * ord * 0.85;
      addEl(A, B, cwid, 'rock', [t0, t0 + (st.breakwater[1] - st.breakwater[0]) * 0.18], { box: true });
    }
    addEl([0, z0], [0, z1], tw, 'sand', st.trunk);
    // fronds: 8 per side, fanning out from the trunk toward the crescent
    const n = P.fronds / 2, fw = P.frondWidth * S / 2;
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const zb = z1 + tl * 0.88 - k * tl * 0.11;
      const th = THREE.MathUtils.degToRad(14 + k * 3);
      const len = (P.frondLength * S) * (1 - k * 0.035);
      const A = [s * tw * 0.9, zb], B = [s * (tw + Math.cos(th) * len), zb - Math.sin(th) * len];
      const idx = k * 2 + (s > 0 ? 0 : 1);
      const span = (st.fronds[1] - st.fronds[0]) / (n * 2);
      addEl(A, B, fw, 'sand', [st.fronds[0] + idx * span, st.fronds[0] + (idx + 1.6) * span], { frond: true });
    }
    // crown head
    addEl([0, z1 + 30 * S], [0, z1 - 180 * S], tw * 1.25, 'sand', [st.trunk[1] - 0.04, st.trunk[1]]);
    // survey buoys along the future outline
    const bm = M(0xffd21f);
    for (const e of els) for (let f = 0; f <= 1; f += 0.5) {
      const b = addMesh(group, new THREE.CylinderGeometry(4 * S + 2, 4 * S + 2, 6, 8), bm, { shadow: false });
      b.position.set(e.a[0] + (e.b[0] - e.a[0]) * f, 1, e.a[1] + (e.b[1] - e.a[1]) * f);
      markers.push(b);
    }
  } else {
    const IL = P.islandLength * S / 2, IW = P.islandWidth * S / 2, sw = P.seawallWidth * S / 2;
    const C = [[-IL, -IW], [IL, -IW], [IL, IW], [-IL, IW]];
    for (let k = 0; k < 4; k++) {
      const A = C[k], B = C[(k + 1) % 4];
      const n = k % 2 ? 2 : 6; // split long sides so the wall visibly advances
      for (let j = 0; j < n; j++) {
        const fa = j / n, fb = (j + 1.02) / n;
        const a = [A[0] + (B[0] - A[0]) * fa, A[1] + (B[1] - A[1]) * fa], b = [A[0] + (B[0] - A[0]) * Math.min(1, fb), A[1] + (B[1] - A[1]) * Math.min(1, fb)];
        const ord = (k * 6 + j) / 16;
        const t0 = st.seawall[0] + (st.seawall[1] - st.seawall[0]) * Math.min(0.82, ord * 0.82);
        addEl(a, b, sw, 'rock', [t0, t0 + (st.seawall[1] - st.seawall[0]) * 0.2], { box: true });
      }
    }
    addEl([-IL + sw, 0], [IL - sw, 0], IW - sw, 'fill', st.fill);
  }

  // ---- seabed + shore ----
  const seabed = (x, z) => {
    const n = (fbm(x / (400 * S), z / (400 * S), P.seed, 3) - 0.5) * 2 * V;
    const land = smooth(z, shoreZ, shoreZ + 250 * S);
    return THREE.MathUtils.lerp(sea + n, 2.5 * V, land);
  };
  const ZN = -XW, ZP = shoreZ + 900 * S;
  const sandC = new THREE.Color(COL.sandWet), landC = new THREE.Color(shape === 'palm' ? 0xe8cf95 : 0x86b85c);
  addMesh(group, heightfield({ x0: -XW, x1: XW, z0: ZN, z1: ZP, nx: 120, nz: 120, h: seabed,
    col: (x, z, y, sl, c) => c.copy(sandC).lerp(landC, smooth(y, -0.5 * V, 1 * V)).multiplyScalar(0.92 + fbm(x / 80, z / 80, 5, 2) * 0.16) }),
  M(0xffffff, { vertexColors: true, roughness: 0.95 }), { shadow: false });
  // mainland city blocks along the shore
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xeeeae0), 160);
  { const m4 = new THREE.Matrix4(); for (let i = 0; i < 160; i++) { const w = (30 + rand() * 50) * S * 2, h = (shape === 'palm' ? 20 + rand() * 120 : 8 + rand() * 30) * S * 2;
    m4.makeScale(w, h, w); m4.setPosition(-XW * 0.8 + rand() * XW * 1.6, 2.5 * V + h / 2, shoreZ + 300 * S + rand() * 500 * S); city.setMatrixAt(i, m4); } }
  city.castShadow = true; group.add(city);

  const water = makeWater({ rect: [-XW, ZN, XW, shoreZ + 150 * S], depth: 1, color: WATER.sea, opacity: 0.8 });
  water.setSpan(sea - 6 * V, 0);
  group.add(water.mesh);

  // ---- Kansai extras: sand mat, drains (cut only), runway, terminal, tower, bridge ----
  const extra = {};
  if (shape === 'rect') {
    const IL = P.islandLength * S / 2, IW = P.islandWidth * S / 2;
    extra.mat = addMesh(group, new THREE.BoxGeometry(IL * 2 + 60 * S, 0.8 * V, IW * 2 + 60 * S), M(0xf1dfb0), { shadow: false });
    extra.mat.position.set(0, sea + 0.3 * V, 0);
    const deckY = top + 0.1;
    extra.runway = addMesh(group, new THREE.BoxGeometry(3500 * S, 0.3, 60 * S), M(0x3d4249), { shadow: false });
    extra.runway.position.set(0, deckY, -IW * 0.45);
    extra.stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(30 * S, 0.1, 3 * S), M(0xffffff), 40);
    { const m4 = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { m4.makeTranslation(-1700 * S + i * 87 * S, 0, 0); extra.stripes.setMatrixAt(i, m4); } }
    group.add(extra.stripes);
    extra.taxi = addMesh(group, new THREE.BoxGeometry(3200 * S, 0.25, 25 * S), M(0x5b6068), { shadow: false });
    extra.taxi.position.set(0, deckY, -IW * 0.1);
    // terminal: long thin wing with a curved roof (1.7 km), main building in the middle
    const tg = new THREE.Group();
    const wing = addMesh(tg, new THREE.BoxGeometry(1700 * S, 10 * V, 40 * S), M(0xdfe7ee));
    wing.position.y = 5 * V;
    const roof = addMesh(tg, new THREE.CylinderGeometry(60 * S, 60 * S, 1700 * S, 24, 1, false, -0.6, 1.2), M(0xb9c7d4, { metalness: 0.3, roughness: 0.4 }));
    roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, 0.35); roof.position.y = 10 * V - 60 * S * 0.82;
    roof.position.y = 10 * V - 60 * S * Math.cos(0.6) + 0.5;
    const main = addMesh(tg, new THREE.BoxGeometry(320 * S, 14 * V, 150 * S), M(0xe8eef3));
    main.position.set(0, 7 * V, 75 * S);
    tg.position.set(0, top, IW * 0.42);
    group.add(tg); extra.terminal = tg;
    extra.tower = addMesh(group, new THREE.CylinderGeometry(6 * S, 9 * S, 86 * S, 12), M(0xf2f2ee));
    extra.tower.position.set(IL * 0.55, top + 43 * S, IW * 0.05);
    // bridge to the mainland (Sky Gate Bridge, 3.75 km)
    const bg = new THREE.Group();
    const bl = shoreZ - IW;
    addMesh(bg, new THREE.BoxGeometry(30 * S, 2 * V, bl), M(0xcfd3d6)).position.set(0, top + 8 * V, bl / 2);
    for (let i = 0; i <= 12; i++) addMesh(bg, new THREE.BoxGeometry(8 * S, 8 * V - sea, 8 * S), M(0xbfc4c8)).position.set(0, (sea + top + 8 * V) / 2, i * bl / 12);
    bg.position.set(IL * 0.7, 0, IW);
    // airport detail: parked planes at the gates, apron, hangars, car park; armour units on the seawall; dump piles on the fill
    {
      const pr = rng(P.seed + 77), q = new THREE.Quaternion(), Yax = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
      const air = new THREE.Group();
      const fus = new THREE.CylinderGeometry(1, 1, 1, 10); fus.rotateZ(Math.PI / 2);
      const nPl = 26, planeF = new THREE.InstancedMesh(fus, M(0xf4f6f8), nPl), planeW = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xd9dee4), nPl * 2);
      const ps = 60 * S; // plane length
      let w = 0;
      for (let i = 0; i < nPl; i++) {
        const onRun = i >= nPl - 2;
        const x = onRun ? (i === nPl - 1 ? -IL * 0.5 : IL * 0.2) : -800 * S + (i + 0.5) * (1600 * S / (nPl - 2));
        const z = onRun ? -IW * 0.45 : IW * 0.42 - 40 * S - ps * 0.55, rot = onRun ? 0 : Math.PI / 2;
        q.setFromAxisAngle(Yax, rot);
        m4.compose(new THREE.Vector3(x, 3 * S, z), q, new THREE.Vector3(ps, 3 * S, 3 * S)); planeF.setMatrixAt(i, m4);
        m4.compose(new THREE.Vector3(x, 2.5 * S, z), q, new THREE.Vector3(ps * 0.18, 0.6 * S, ps * 0.95)); planeW.setMatrixAt(w++, m4);
        const tx = onRun ? x - ps * 0.42 : x, tz = onRun ? z : z - ps * 0.42;
        m4.compose(new THREE.Vector3(tx, 4.5 * S, tz), q, new THREE.Vector3(ps * 0.1, 0.5 * S, ps * 0.35)); planeW.setMatrixAt(w++, m4);
      }
      planeF.castShadow = planeW.castShadow = true; air.add(planeF, planeW);
      const apron = new THREE.Mesh(new THREE.BoxGeometry(1750 * S, 0.2, 140 * S), M(0x8a9098)); apron.position.set(0, 0.05, IW * 0.42 - 90 * S); apron.receiveShadow = true; air.add(apron);
      const hang = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xe3e7ec), 14);
      for (let i = 0; i < 14; i++) { const big = i < 4, wx = (big ? 120 : 40 + pr() * 40) * S, hy = (big ? 30 : 8 + pr() * 10) * S;
        m4.makeScale(wx, hy, wx * 0.7); m4.setPosition(big ? IL * 0.6 + i * 140 * S - 200 * S : -IL * 0.85 + i * 70 * S, hy / 2, big ? IW * 0.2 : IW * 0.75); hang.setMatrixAt(i, m4); }
      hang.castShadow = true; air.add(hang);
      const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff), 300), cc = new THREE.Color();
      for (let i = 0; i < 300; i++) { m4.makeScale(4.5 * S, 1.5 * S, 2 * S); m4.setPosition(250 * S + (i % 30) * 6 * S, 0.8 * S, IW * 0.86 + Math.floor(i / 30) * 8 * S); cars.setMatrixAt(i, m4); cars.setColorAt(i, cc.set([0xe8473d, 0x2f7fd6, 0xeeeeee, 0x333333, 0xf2b630][i % 5])); }
      air.add(cars);
      group.add(air); extra.air = air;
      // armour units along the seawall crest (only while the wall is bare)
      const nA = 900, arm = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), M(0x9a9590), nA);
      const per = 2 * (2 * IL + 2 * IW);
      for (let i = 0; i < nA; i++) {
        let d = pr() * per, x, z;
        if (d < 2 * IL) { x = -IL + d; z = -IW; } else if ((d -= 2 * IL) < 2 * IW) { x = IL; z = -IW + d; } else if ((d -= 2 * IW) < 2 * IL) { x = IL - d; z = IW; } else { d -= 2 * IL; x = -IL; z = IW - d; }
        const out = 8 * S + pr() * 22 * S, nx = Math.abs(x) >= IL - 0.1 ? Math.sign(x) : 0, nz = nx ? 0 : Math.sign(z);
        const sz = (2.5 + pr() * 2) * S;
        m4.compose(new THREE.Vector3(x + nx * out, 0, z + nz * out), q.setFromAxisAngle(new THREE.Vector3(pr(), pr(), pr()).normalize(), pr() * 6), new THREE.Vector3(sz, sz, sz));
        arm.setMatrixAt(i, m4);
      }
      arm.castShadow = true; group.add(arm); extra.armour = arm; extra.armourY = top - 0.5 * S;
      // dump piles on the fill surface
      const nP = 160, piles = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), M(0xd2ad6c), nP);
      for (let i = 0; i < nP; i++) { const r = (10 + pr() * 14) * S; m4.makeScale(r, r * 0.45, r); m4.setPosition((pr() * 2 - 1) * (IL - 80 * S), r * 0.2, (pr() * 2 - 1) * (IW - 70 * S)); piles.setMatrixAt(i, m4); }
      piles.castShadow = true; group.add(piles); extra.piles = piles;
    }
    group.add(bg); extra.bridge = bg;
  } else {
    // villas on the fronds, road on the trunk, hotel on the crescent apex
    const fr = els.filter(e => e.frond);
    const per = 26;
    const villas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xf6efe2), fr.length * per * 2);
    const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1, 4), M(0xd2694a), fr.length * per * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (const e of fr) {
      const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      for (let i = 0; i < per; i++) for (const s of [-1, 1]) {
        const f = 0.08 + 0.88 * i / per, d = s * e.w * 0.55;
        const x = e.a[0] + (e.b[0] - e.a[0]) * f - Math.sin(ang) * d, z = e.a[1] + (e.b[1] - e.a[1]) * f + Math.cos(ang) * d;
        q.setFromAxisAngle(Y, -ang + Math.PI / 4);
        const sz = e.w * 0.42;
        m4.compose(new THREE.Vector3(x, top + sz * 0.3, z), q, new THREE.Vector3(sz, sz * 0.6, sz));
        villas.setMatrixAt(k, m4);
        m4.compose(new THREE.Vector3(x, top + sz * 0.6 + sz * 0.2, z), q, new THREE.Vector3(sz, sz * 0.4, sz));
        roofs.setMatrixAt(k, m4); k++;
      }
    }
    villas.castShadow = roofs.castShadow = true;
    group.add(villas, roofs); extra.villas = [villas, roofs];
    const trunk = els.find(e => e.kind === 'sand' && !e.frond);
    extra.road = addMesh(group, new THREE.BoxGeometry(18 * S * 2, 0.3, trunk.len), M(0x4b4f55), { shadow: false });
    extra.road.position.set(0, top + 0.2, (trunk.a[1] + trunk.b[1]) / 2);
    // towers along the trunk
    extra.towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xe9eef2), 24);
    for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, h = (40 + rand() * 60) * S * 2; m4.makeScale(60 * S, h, 60 * S); m4.setPosition(s * trunk.w * 0.55, top + h / 2, trunk.a[1] - (i >> 1) / 12 * trunk.len * 0.9 - 40 * S); extra.towers.setMatrixAt(i, m4); }
    extra.towers.castShadow = true; group.add(extra.towers);
    const Rc = P.crescentRadius * S, cz = (2000 * S - 50 * S - P.trunkLength * S) + 900 * S;
    const hotel = new THREE.Group();
    addMesh(hotel, new THREE.BoxGeometry(60 * S, 90 * S, 40 * S), M(0xf2b6a0)).position.set(-55 * S, 45 * S, 0);
    addMesh(hotel, new THREE.BoxGeometry(60 * S, 90 * S, 40 * S), M(0xf2b6a0)).position.set(55 * S, 45 * S, 0);
    addMesh(hotel, new THREE.BoxGeometry(170 * S, 22 * S, 40 * S), M(0xf2b6a0)).position.set(0, 100 * S, 0);
    hotel.position.set(0, top, cz - Rc);
    group.add(hotel); extra.hotel = hotel;
  }

  // ---- element height function (for the cut and the frontier) ----
  const segDist = (x, z, e, f) => {
    const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1];
    let t = ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / (e.len * e.len);
    t = THREE.MathUtils.clamp(t, 0, f);
    if (e.kind === 'fill') { // rectangle: distance outside the box
      const along = (x - e.a[0]) * dx / e.len + (z - e.a[1]) * dz / e.len, across = Math.abs(-(x - e.a[0]) * dz / e.len + (z - e.a[1]) * dx / e.len);
      const ea = Math.max(0, -along, along - e.len * f);
      return Math.hypot(ea, Math.max(0, across - e.w)) + Math.min(0, Math.max(-along, along - e.len * f, across - e.w)) + e.w;
    }
    return Math.hypot(x - e.a[0] - dx * t, z - e.a[1] - dz * t);
  };
  const elState = (e, p) => {
    const g = smooth(p, e.win[0], e.win[1]);
    if (e.kind === 'fill') return { f: 1, g };
    return { f: clamp01(g * 1.6), g: clamp01((g - 0.1) / 0.9) };
  };
  const settleAt = p => (shape === 'rect' ? settleV * smooth(p, st.settle[0], st.settle[1]) : 0.3 * V * smooth(p, st.compaction[0], st.compaction[1]));
  const heightAtXZ = (x, z, p, kinds) => {
    let best = -Infinity;
    for (const e of els) {
      if (kinds && !kinds.includes(e.kind)) continue;
      const { f, g } = elState(e, p);
      if (g <= 0 && f <= 0) continue;
      const d = segDist(x, z, e, Math.max(0.001, f));
      const H = (crest - sea) * Math.max(g, 0.02);
      const h = sea + H * clamp01((e.w + e.sw * Math.max(g, 0.05) - d) / (e.sw * Math.max(g, 0.05)));
      if (d < e.w + e.sw * Math.max(g, 0.05)) best = Math.max(best, h - settleAt(p));
    }
    return best;
  };

  const cutGroup = new THREE.Group(); group.add(cutGroup);
  const cm = { sand: M(COL.sandFill, { side: THREE.DoubleSide }), rock: M(COL.armour, { side: THREE.DoubleSide }), clay: M(0x7d6f58, { side: THREE.DoubleSide }),
    base: M(0xb08b5a, { side: THREE.DoubleSide }), water: M(WATER.sea, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    drain: M(0xfff3cf, { side: THREE.DoubleSide }), mat: M(0xf1dfb0, { side: THREE.DoubleSide }) };
  const clearCut = () => { for (const ch of [...cutGroup.children]) { ch.geometry.dispose(); cutGroup.remove(ch); } };
  const buildCut = p => {
    clearCut();
    const x = cut.offset, N = 500, z0 = ZN, z1 = shoreZ + 140 * S;
    const add = (pts, m, dx) => cutGroup.add(new THREE.Mesh(capGeometry(pts, 'x', x + dx), m));
    const settle = settleAt(p);
    const sb = z => seabed(x, z);
    // seabed layers: clay (compressed under the island as it settles), then firm sand/gravel
    const clayD = P.clayDepth * V;
    const under = z => (shape === 'rect' ? (heightAtXZ(x, z, 1, ['fill', 'rock']) > -Infinity ? 1 : 0) : 0);
    const clayTop = [], clayBot = [];
    for (let k = 0; k <= N; k++) { const z = z0 + (z1 - z0) * k / N; const s = settle * under(z); clayTop.push([z, sb(z) - s]); clayBot.push([z, sb(z) - clayD]); }
    add([...clayTop, ...clayBot.slice().reverse()], shape === 'rect' ? cm.clay : cm.base, 0.05);
    add([...clayBot, [z1, sea - clayD - 200 * V], [z0, sea - clayD - 200 * V]], cm.base, 0.05);
    if (shape === 'rect' && p > st.drains[0] + 0.03) {
      const n = Math.floor(80 * smooth(p, st.drains[0], st.drains[1]));
      const IW = P.islandWidth * S / 2 + 30 * S;
      for (let i = 0; i < n; i++) {
        const z = -IW + (2 * IW) * (i + 0.5) / 80, s = settle * under(z);
        add([[z - 1.2 * S, sb(z) - clayD], [z + 1.2 * S, sb(z) - clayD], [z + 1.2 * S, sb(z) - s], [z - 1.2 * S, sb(z) - s]], cm.drain, 0.1);
      }
    }
    // fill / rock above the seabed
    const prof = kinds => { const pts = []; for (let k = 0; k <= N; k++) { const z = z0 + (z1 - z0) * k / N; pts.push([z, heightAtXZ(x, z, p, kinds)]); } return pts; };
    const fillLayer = (pts, m, dx) => {
      // split into runs where the element rises above the seabed
      let run = [];
      const flush = () => { if (run.length > 2) add([...run, ...run.slice().reverse().map(([z]) => [z, sb(z) - settle * under(z)])], m, dx); run = []; };
      for (const [z, y] of pts) { if (y > sb(z) - settle * under(z) + 0.05) run.push([z, y]); else flush(); }
      flush();
    };
    fillLayer(prof(['sand', 'fill']), cm.sand, 0.12);
    fillLayer(prof(['rock']), cm.rock, 0.16);
    // water
    const wpts = [];
    for (let k = 0; k <= N; k++) { const z = z0 + (z1 - z0) * k / N; const g = Math.max(sb(z) - settle * under(z), heightAtXZ(x, z, p)); wpts.push([z, Math.min(0, g)]); }
    add([...wpts, [z1, 0], [z0, 0]], cm.water, 0.2);
  };

  const api = {
    group, stages, radius: Math.max(XW * 0.75, 900 * S), topY: top + 20 * S,
    waterAt: () => 0,
    setProgress(p) {
      p = clamp01(p); lastP = p;
      const settle = settleAt(p);
      let last = null;
      for (const e of els) {
        const { f, g } = elState(e, p);
        e.m.visible = f > 0.002 && !(cut && Math.min(e.a[0], e.b[0]) - e.w > cut.offset);
        // skirt on the seabed (y = sea), crest at sea + H*g; the bevel geometry spans -H..H around its origin
        const hh = Math.max(0.02, g);
        e.m.scale.set(e.kind === 'fill' ? 1 : Math.max(0.002, f), hh, 1);
        e.m.position.y = sea - settle * (shape === 'rect' ? 1 : 1);
        if (e.kind === 'fill') {
          e.m.scale.set(1, hh, 1);
        }
        if (g > 0 && g < 1) last = e;
      }
      if (last) {
        const { f, g } = elState(last, p);
        const ff = last.kind === 'fill' ? 0.5 : Math.min(1, f);
        frontierV.set(last.a[0] + (last.b[0] - last.a[0]) * ff, sea + (crest - sea) * g, last.a[1] + (last.b[1] - last.a[1]) * ff);
      }
      for (const m of markers) m.visible = p > st[shape === 'palm' ? 'survey' : 'drains'][0] + 0.005 && p < (shape === 'palm' ? st.trunk[0] : 1);
      // sand gets lighter as it dries / is compacted
      sandMat.color.set(COL.sandWet).lerp(new THREE.Color(COL.sandFill), shape === 'palm' ? smooth(p, st.compaction[0], st.compaction[1]) * 0.7 + 0.3 : smooth(p, st.fill[1] - 0.05, st.settle[1]));
      if (shape === 'rect') {
        sandMat.color.lerp(new THREE.Color(0x9cb57a), 0.7 * smooth(p, st.airport[0], st.airport[0] + 0.1)); // grass sown between runway and apron
        extra.mat.visible = p > st.drains[0] + 0.01;
        const a = smooth(p, st.airport[0], st.airport[1]);
        const yOff = crest - top - settle; // deck rides on the settled fill surface (crest - settle)
        extra.runway.visible = extra.stripes.visible = a > 0.25; extra.taxi.visible = a > 0.35;
        extra.runway.position.y = top + 0.15 + yOff; extra.taxi.position.y = top + 0.12 + yOff;
        extra.stripes.position.set(0, top + 0.35 + yOff, extra.runway.position.z);
        extra.terminal.visible = a > 0.45; extra.terminal.scale.y = clamp01((a - 0.45) / 0.4) + 0.001; extra.terminal.position.y = top + yOff;
        extra.tower.visible = a > 0.7; extra.tower.position.y = top + yOff + 43 * S;
        extra.air.visible = a > 0.55; extra.air.position.y = top + yOff;
        { const sw = smooth(p, st.seawall[0], st.seawall[1]); extra.armour.visible = sw > 0.6; extra.armour.position.y = THREE.MathUtils.lerp(sea, crest, sw) - (p > st.fill[0] ? settle : 0) - 1.5 * S; }
        { const f = smooth(p, st.fill[0], st.fill[1]); extra.piles.visible = f > 0.6 && a < 0.4; extra.piles.position.y = sea + (crest - sea) * f - settle; }
        extra.bridge.visible = a > 0.15; extra.bridge.scale.z = clamp01((a - 0.15) / 0.5) + 0.001;
        if (p > st.airport[0] && a < 1) frontierV.set(0, top, extra.runway.position.z);
      } else {
        const b = smooth(p, st.buildings[0], st.buildings[1]);
        extra.road.visible = b > 0.05; extra.towers.visible = b > 0.3; extra.hotel.visible = b > 0.55;
        extra.towers.scale.y = Math.max(0.01, clamp01((b - 0.3) / 0.5));
        extra.hotel.scale.y = Math.max(0.01, clamp01((b - 0.55) / 0.4));
        for (const v of extra.villas) { v.visible = b > 0.15; v.count = Math.floor(v.instanceMatrix.count * clamp01((b - 0.15) / 0.7)); }
        for (const v of [...extra.villas, extra.towers, extra.road, extra.hotel]) v.position.y = -settle;
        if (p > st.buildings[0]) frontierV.set(0, top, 0);
      }
      if (cut) buildCut(p);
    },
    frontier(p) { if (p !== lastP) api.setProgress(p); return frontierV.clone(); },
    // Work boats stand off the point being built (dredger rainbowing sand, rock or fill barge), facing it.
    shipAt(p, slot = 0) {
      const win = shape === 'palm' ? [st.breakwater[0], st.fronds[1]] : [st.seawall[0], st.fill[1]];
      if (p < win[0] || p > win[1]) return null;
      const f = api.frontier(p);
      let dx = f.x, dz = f.z - (shape === 'palm' ? -300 * S : 0);
      const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      const off = (shape === 'palm' ? 170 : 130) * S + slot * 70 * S;
      const side = slot % 2 ? 1 : -1;
      const x = f.x + dx * off - dz * side * slot * 60 * S, z = f.z + dz * off + dx * side * slot * 60 * S;
      return { x, z, y: 0, heading: Math.atan2(-(f.z - z), f.x - x) };
    },
    setCut(c) {
      const same = (c && cut && Math.abs(c.offset - cut.offset) < 1e-6) || (!c && !cut);
      if (same) return;
      cut = c ? { axis: 'x', offset: c.offset } : null;
      const planes = cut ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), cut.offset)] : [];
      M.setClip(planes);
      for (const m of Object.values(cm)) m.clippingPlanes = null;
      water.setClip(planes);
      if (!cut) clearCut();
      api.setProgress(lastP);
    },
  };
  const R = api.radius;
  const cutX = P.cutAt != null ? P.cutAt * S : 0;
  const cz = shape === 'palm' ? 0 : 0;
  api.views = {
    hero: { preset: 'orbit', center: [0, 0, cz], radius: R * (shape === 'palm' ? 1.2 : 0.85), height: R * (shape === 'palm' ? 0.42 : 0.3), startDeg: 200, sweep: 25 },
    wide: { preset: 'orbit', center: [0, 0, cz], radius: R * (shape === 'palm' ? 1.6 : 1.1), height: R * (shape === 'palm' ? 1.25 : 0.8), startDeg: 160, sweep: 30 },
    top: { preset: 'orbit', center: [0, 0, cz], radius: R * 0.05, height: R * 2.4, startDeg: 180, sweep: 10 },
    low: { preset: 'orbit', center: [0, top, shape === 'palm' ? 150 * S : 0], radius: R * 0.6, height: shape === 'palm' ? 70 * S : R * 0.16, startDeg: shape === 'palm' ? 35 : 215, sweep: 18 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [-0.6, 0.8, -1], fromDist: R * 0.7, toDist: R * 0.3 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: XW * 0.6, cutTo: cutX, center: [cutX, sea * 0.5, shape === 'palm' ? -400 * S : 0],
      radius: R * (shape === 'palm' ? 0.42 : 0.24), height: shape === 'palm' ? 20 * S : 70 * S, startDeg: 80, sweep: 12 },
  };
  // wave 2: more distinct angles
  if (shape === 'palm') {
    const tl = P.trunkLength * S, z0 = 2000 * S - 50 * S, z1 = z0 - tl, Rc = P.crescentRadius * S, czc = z1 + 900 * S;
    const fr = els.filter(e => e.frond), f0 = fr[0], f5 = fr[Math.min(9, fr.length - 1)];
    const mid = e => [(e.a[0] + e.b[0]) / 2, top, (e.a[1] + e.b[1]) / 2];
    Object.assign(api.views, {
      crescent: { preset: 'orbit', center: [Rc * 0.5, top, czc - Rc * 0.85], radius: 260 * S, height: 50 * S, startDeg: 200, sweep: 22 },
      crescentLow: { preset: 'dolly', from: [-Rc * 0.75, 12 * S, czc - Rc * 1.0], to: [-Rc * 0.35, 10 * S, czc - Rc * 1.12], target: [Rc * 0.4, top, czc - Rc * 0.95] },
      trunk: { preset: 'dolly', from: [0, 60 * S, z0 + 300 * S], to: [0, 45 * S, z0 - tl * 0.15], target: [0, top, z1] },
      frond: { preset: 'zoomDetail', target: mid(f0), dir: [0.3, 0.6, 1], fromDist: 900 * S, toDist: 520 * S },
      frondTip: { preset: 'zoomDetail', target: [f5.b[0], top, f5.b[1]], dir: [-0.6, 0.5, -0.8], fromDist: 800 * S, toDist: 460 * S },
      villas: { preset: 'zoomDetail', target: mid(fr[Math.min(4, fr.length - 1)]), dir: [-0.5, 0.6, 0.8], fromDist: 200 * S, toDist: 110 * S },
      hotel: { preset: 'zoomDetail', target: [0, top + 50 * S, czc - Rc], dir: [0.1, 0.25, 1], fromDist: 520 * S, toDist: 300 * S },
      shore: { preset: 'orbit', center: [0, 0, z1 + tl * 0.3], radius: tl * 0.9, height: 70 * S, startDeg: 15, sweep: 18 },
      lagoon: { preset: 'orbit', center: [Rc * 0.55, top, czc - Rc * 0.3], radius: 480 * S, height: 110 * S, startDeg: 260, sweep: 20 },
      spray: { preset: 'zoomDetail', target: 'frontier', dir: [0.8, 0.55, -0.6], fromDist: 520 * S, toDist: 260 * S },
      sprayLow: { preset: 'zoomDetail', target: 'frontier', dir: [-0.9, 0.18, 0.5], fromDist: 420 * S, toDist: 220 * S },
      fan: { preset: 'orbit', center: [0, 0, z1 + tl * 0.35], radius: 380 * S, height: 900 * S, startDeg: 180, sweep: 15 },
      cutFrond: { preset: 'sectionCut', axis: 'x', cutFrom: XW * 0.5, cutTo: f0.b[0] * 0.55, center: [f0.b[0] * 0.55, sea * 0.4, f0.a[1] - 200 * S], radius: R * 0.32, height: 60 * S, startDeg: 70, sweep: 12 },
    });
  } else {
    const IL = P.islandLength * S / 2, IW = P.islandWidth * S / 2;
    Object.assign(api.views, {
      seawall: { preset: 'zoomDetail', target: [IL * 0.55, top, -IW], dir: [0.35, 0.4, -1], fromDist: 320 * S, toDist: 160 * S },
      corner: { preset: 'orbit', center: [IL * 0.85, top, -IW * 0.6], radius: 520 * S, height: 230 * S, startDeg: 135, sweep: 22 },
      cornerFar: { preset: 'orbit', center: [-IL * 0.8, top, IW * 0.5], radius: 620 * S, height: 300 * S, startDeg: 300, sweep: 20 },
      runway: { preset: 'dolly', from: [-IL * 1.1, top + 40 * S, -IW * 0.45], to: [-IL * 0.4, top + 25 * S, -IW * 0.45], target: [IL, top, -IW * 0.45] },
      terminal: { preset: 'zoomDetail', target: [0, top + 10 * V, IW * 0.42], dir: [0.4, 0.35, 1], fromDist: 700 * S, toDist: 380 * S },
      tower: { preset: 'zoomDetail', target: [IL * 0.55, top + 60 * S, IW * 0.05], dir: [-0.7, 0.2, 1], fromDist: 420 * S, toDist: 230 * S },
      bridge: { preset: 'dolly', from: [IL * 0.7 + 140 * S, top + 30 * S, shoreZ - 100 * S], to: [IL * 0.7 + 90 * S, top + 26 * S, IW + 400 * S], target: [0, top, 0] },
      seaLevel: { preset: 'orbit', center: [0, top, 0], radius: IL * 1.5, height: 4 * S, startDeg: 190, sweep: 16, lookUp: 0 },
      fillFront: { preset: 'zoomDetail', target: 'frontier', dir: [0.5, 0.5, -1], fromDist: 520 * S, toDist: 260 * S },
      barges: { preset: 'zoomDetail', target: 'frontier', dir: [-0.9, 0.3, -0.4], fromDist: 380 * S, toDist: 200 * S },
      drains: { preset: 'orbit', center: [-IL * 0.4, sea, 0], radius: 360 * S, height: 120 * S - sea, startDeg: 230, sweep: 16 },
      mainland: { preset: 'orbit', center: [0, 0, IW + (shoreZ - IW) * 0.5], radius: 900 * S, height: 220 * S, startDeg: 290, sweep: 18 },
      cutEnd: { preset: 'sectionCut', axis: 'x', cutFrom: XW * 0.6, cutTo: IL * 0.85, center: [IL * 0.85, sea * 0.5, -IW * 0.7], radius: R * 0.28, height: 15 * S, startDeg: 75, sweep: 10 },
      cutHigh: { preset: 'sectionCut', axis: 'x', cutFrom: XW * 0.6, cutTo: -IL * 0.3, center: [-IL * 0.3, sea * 0.5, 0], radius: R * 0.5, height: 160 * S, startDeg: 60, sweep: 12 },
    });
  }
  api.setProgress(1);
  return api;
}
