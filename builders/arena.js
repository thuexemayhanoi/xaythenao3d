// Roman builder, two forms sharing one construction logic (ring by ring, scaffold + wooden centering):
//   form: 'amphitheatre'  elliptical arena of stacked arcades (Colosseum)
//   form: 'rotunda'       brick-faced concrete drum + coffered concrete dome with an oculus (Pantheon)
//
// Colosseum (Flavian Amphitheatre, 70-80 CE): outer ellipse 189 x 156 m, arena 83 x 48 m, wall 48 m high,
// 80 bays, 3 arcaded storeys (Doric, Ionic, Corinthian half-columns) + solid attic with velarium masts.
// Concrete ring foundation ~12 m deep; travertine piers first, tuff radial walls, brick-faced concrete vaults,
// marble seating last; hypogeum added under Domitian. Four contractors worked four sectors at once.
// Sources: Britannica "Colosseum"; Parco archeologico del Colosseo; Lancaster, "Concrete Vaulted Construction
// in Imperial Rome" (2005).
// Pantheon (c. 113-125 CE): interior diameter = height = 43.3 m, oculus 8.2-8.9 m, drum wall ~6 m thick,
// dome thins from ~6.4 m to ~1.2 m; concrete aggregate gets lighter upward (travertine/tuff -> brick -> pumice);
// 140 coffers in 5 rings of 28; portico of 16 monolithic granite columns ~11.9 m (shafts).
// Sources: Britannica "Pantheon"; Mark & Hutchinson, "On the Structure of the Roman Pantheon" (Art Bulletin 1986);
// Lancaster 2005.
import * as THREE from 'three';
import { ClipSet, Parts, solid, boxGeo, cylGeo, win, smooth, clamp01, diorama, ellipsePath, defaultViews, ANCIENT } from './ancient_kit.js';

const TAU = Math.PI * 2;

// --------------------------------------------------------------------------------------------- amphitheatre
function amphitheatre(P, clip, group) {
  const A0 = P.arenaA ?? 41.5, B0 = P.arenaB ?? 24, D = P.depth ?? 53; // outer = (A0 + D, B0 + D)
  const bays = P.bays ?? 80;
  const storeys = P.storeys ?? [10.5, 11.8, 11.6]; // arcaded storeys; attic above
  const atticH = P.atticH ?? 14;
  const lv = [0]; storeys.forEach(h => lv.push(lv[lv.length - 1] + h));
  const H = lv[lv.length - 1] + atticH;
  const pt = (th, d) => [(A0 + d) * Math.cos(th), (B0 + d) * Math.sin(th)];
  const tan = (th, d) => [-(A0 + d) * Math.sin(th), (B0 + d) * Math.cos(th)];
  const rotT = (th, d) => { const [tx, tz] = tan(th, d); return Math.atan2(-tz, tx); };
  const bayLen = (th, d) => Math.hypot(...tan(th, d)) * TAU / bays;
  const seatH = d => 4 + (d - 10) * 0.72;

  // Stages (fractions of progress)
  const S = P.stages || {};
  const st = {
    foundation: S.foundation ?? [0, 0.12], piers: S.piers ?? [0.12, 0.3], arches: S.arches ?? [0.3, 0.55],
    cavea: S.cavea ?? [0.55, 0.8], attic: S.attic ?? [0.8, 0.9], arena: S.arena ?? [0.9, 1],
  };
  // 4 crews, one per quarter, each working around its own sector.
  const sectorFrac = j => (j % (bays / 4)) / (bays / 4);
  const at = (range, f, span = 0.25) => { const [a, b] = range; const t0 = a + (b - a) * f * (1 - span); return [t0, t0 + (b - a) * span]; };

  // --- ground and foundation
  group.add(diorama(clip, { w: P.groundW ?? 420, d: P.groundD ?? 380, depth: 14, holes: [ellipsePath(A0 + D + 3, B0 + D + 3)], top: P.groundColor ?? 0xb9c98a, soil: ANCIENT.earth }));
  const parts = new Parts(clip, { cutColor: ANCIENT.cut, seed: 4 });
  // Arch panel: one bay of a storey (local x = along the ring, y up, z = thickness), opening with round head.
  const arch = (W, Hh, ow, spring, t) => {
    // U-shaped outline (no hole touching the edge, which would triangulate badly)
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(-ow / 2, 0); s.lineTo(-ow / 2, spring);
    s.absarc(0, spring, ow / 2, Math.PI, 0, true);
    s.lineTo(ow / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, Hh); s.lineTo(-W / 2, Hh); s.lineTo(-W / 2, 0);
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -t / 2);
  };
  parts.geo('arch', arch(1, 1, 0.62, 0.48, 1), { cap: 0xd9b56f });
  parts.geo('found', boxGeo(), { cap: 0x8d8a85 });
  parts.geo('vault', boxGeo(), { cap: 0xc4502c });
  parts.geo('seat', boxGeo(), { cap: 0xcfc8bb });
  const atticShape = (() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 1), new THREE.Vector2(-0.5, 1)]);
    const h = new THREE.Path([new THREE.Vector2(-0.12, 0.45), new THREE.Vector2(0.12, 0.45), new THREE.Vector2(0.12, 0.62), new THREE.Vector2(-0.12, 0.62)]);
    s.holes.push(h);
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  })();
  parts.geo('attic', atticShape, { cap: 0xd9b56f });
  parts.geo('box', boxGeo(), { cap: ANCIENT.cut });
  parts.geo('col', cylGeo(0.5, 0.5, 1, 10), { cap: ANCIENT.cut });
  const wedge = (() => { // radial wall: local z = outward 0..1, height rises from 0.15 to 1
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 0.15)]);
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(-Math.PI / 2);
  })();
  parts.geo('wedge', wedge, { cap: 0xb27a45 });
  const centering = (() => { // wooden half-ring former on two legs
    const s = new THREE.Shape(); s.absarc(0, 0, 0.5, 0, Math.PI, false); s.lineTo(-0.42, 0);
    const h = new THREE.Path(); h.absarc(0, 0, 0.42, Math.PI, 0, true); s.holes.push(h);
    return new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.075);
  })();
  parts.geo('centering', centering, { cap: null });

  // Foundation ring: concrete poured in 4 sectors x 10 lifts, from -12 m up to ground.
  const lifts = 8;
  for (let j = 0; j < bays; j++) for (let l = 0; l < lifts; l++) {
    const th = (j + 0.5) / bays * TAU, d = D / 2 + 1;
    const [x, z] = pt(th, d);
    const [t0, t1] = at(st.foundation, (l + sectorFrac(j)) / lifts, 0.2);
    parts.add('found', { x, y: -12 + l * 12 / lifts, z, sx: bayLen(th, d) * 1.02, sy: 12 / lifts, sz: D + 4, ry: rotT(th, d),
      color: l === lifts - 1 ? ANCIENT.travertine : ANCIENT.concrete, t0, t1, mode: 'grow', jitter: 0.04 });
  }

  // Arcade rings: [d, number of storeys, thickness, colour]
  const rings = [[D, storeys.length, 2.4, ANCIENT.travertine], [D - 6, 3, 1.8, ANCIENT.tuff], [D - 12, 2, 1.6, ANCIENT.tuff]];
  const orders = [0xe4d7b6, 0xe9dcbc, 0xeee2c4];
  for (let j = 0; j < bays; j++) {
    const th = (j + 0.5) / bays * TAU, thP = j / bays * TAU;
    rings.forEach(([d, ns, t, color], ri) => {
      for (let s = 0; s < ns; s++) {
        const stage = s === 0 ? st.piers : st.arches;
        const f = s === 0 ? (ri / 3 + sectorFrac(j)) / 1.4 : ((s - 1) / (ns > 1 ? Math.max(1, storeys.length - 1) : 1) * 0.6 + sectorFrac(j) * 0.4);
        const [t0, t1] = at(stage, clamp01(f), 0.12);
        const [x, z] = pt(th, d);
        const ry = rotT(th, d), L = bayLen(th, d), sh = storeys[s];
        parts.add('arch', { x, y: lv[s], z, sx: L, sy: sh, sz: t, ry, color: ri === 0 ? orders[s] : color, t0, t1, mode: 'grow' });
        // wooden centering under the arch while it is being turned
        parts.add('centering', { x, y: lv[s] + sh * 0.48, z, sx: L * 0.62, sy: L * 0.62, sz: t * 1.1, ry, color: ANCIENT.timber,
          t0: t0 - 0.01, t1: t0, r0: t1 + 0.03, r1: t1 + 0.05, mode: 'pop', jitter: 0 });
        if (ri === 0) { // half-columns, cornice, scaffold poles on the facade
          const [cx, cz] = pt(thP, d + t / 2);
          parts.add('col', { x: cx, y: lv[s], z: cz, sx: 0.9, sy: sh * 0.92, sz: 0.9, color: orders[s], t0, t1, mode: 'grow' });
          parts.add('box', { x, y: lv[s + 1] - 0.9, z, sx: L * 1.02, sy: 0.9, sz: t + 0.8, ry, color: 0xf1e7cf, t0: t1, t1: t1 + 0.01, mode: 'grow' });
          const [sx, sz] = pt(th, d + t / 2 + 2.2);
          parts.add('box', { x: sx, y: lv[s], z: sz, sx: 0.25, sy: sh + 1.5, sz: 0.25, ry, color: ANCIENT.timber, t0: t0 - 0.02, t1: t0,
            r0: Math.min(st.attic[1], t1 + 0.12), r1: Math.min(st.attic[1], t1 + 0.14), mode: 'grow', jitter: 0.1 });
          parts.add('box', { x: sx, y: lv[s] + sh * 0.6, z: sz, sx: L, sy: 0.18, sz: 1.6, ry, color: ANCIENT.timber, t0: t0 - 0.02, t1: t0,
            r0: Math.min(st.attic[1], t1 + 0.12), r1: Math.min(st.attic[1], t1 + 0.14), mode: 'pop', jitter: 0.1 });
        }
      }
    });
    // Ambulatory vault floors between the outer rings (concrete)
    for (let s = 1; s < storeys.length; s++) {
      const [x, z] = pt(th, D - 6);
      const [t0, t1] = at(st.arches, (s - 1) / storeys.length + sectorFrac(j) * 0.4, 0.1);
      parts.add('vault', { x, y: lv[s] - 1, z, sx: bayLen(th, D - 6), sy: 1, sz: 12, ry: rotT(th, D - 6), color: ANCIENT.brick, t0, t1, mode: 'grow' });
    }
    // Radial tuff walls carrying the seating, from the podium (d = 10) to ring 3 (d = D - 12)
    {
      const [x, z] = pt(thP, 10), [x2, z2] = pt(thP, D - 12);
      const len = Math.hypot(x2 - x, z2 - z), ry = Math.atan2(x2 - x, z2 - z);
      const [t0, t1] = at(st.piers, 0.3 + sectorFrac(j) * 0.7, 0.2);
      parts.add('wedge', { x, y: 0, z, sx: 1.4, sy: seatH(D - 12), sz: len, ry, color: ANCIENT.tuff, t0, t1, mode: 'grow' });
    }
    // Seating: marble benches, laid row by row from the arena up
    const rows = [];
    for (let d = 10.8; d < D - 8; d += 1.7) rows.push([d, seatH(d)]);
    for (let k = 0; k < 3; k++) rows.push([D - 5 + k * 1.7, lv[storeys.length] + 1 + k * 1.2]);
    rows.forEach(([d, h], r) => {
      const [x, z] = pt(th, d);
      const [t0, t1] = at(st.cavea, r / rows.length * 0.85 + sectorFrac(j) * 0.15, 0.04);
      parts.add('seat', { x, y: h - 1.1, z, sx: bayLen(th, d) * 1.01, sy: 1.1, sz: 1.75, ry: rotT(th, d),
        color: r >= rows.length - 3 ? 0xd9c3a0 : ANCIENT.marble, t0, t1, mode: 'drop', lift: 2.5, jitter: 0.05 });
    });
    // Attic storey + velarium mast
    {
      const [x, z] = pt(th, D);
      const [t0, t1] = at(st.attic, sectorFrac(j), 0.25);
      parts.add('attic', { x, y: lv[storeys.length], z, sx: bayLen(th, D), sy: atticH, sz: 2.4, ry: rotT(th, D), color: 0xeadfc4, t0, t1, mode: 'grow' });
      const [mx, mz] = pt(thP, D + 1.5);
      parts.add('col', { x: mx, y: H - 4, z: mz, sx: 0.35, sy: 10, sz: 0.35, color: ANCIENT.timber, t0: t1, t1: t1 + 0.02, mode: 'grow' });
    }
  }
  // Podium wall around the arena
  for (let j = 0; j < bays; j++) {
    const th = (j + 0.5) / bays * TAU;
    const [x, z] = pt(th, 9.5);
    const [t0, t1] = at(st.piers, sectorFrac(j), 0.2);
    parts.add('box', { x, y: 0, z, sx: bayLen(th, 9.5), sy: 4, sz: 1.2, ry: rotT(th, 9.5), color: ANCIENT.marble, t0, t1 });
  }
  // Hypogeum (Domitian): parallel walls under the arena, then the wooden floor + sand on top.
  const hyp = [];
  for (let zz = -B0 + 3; zz <= B0 - 3; zz += 3.2) {
    const half = A0 * Math.sqrt(Math.max(0, 1 - (zz / B0) ** 2)) - 2;
    if (half > 4) hyp.push([zz, half]);
  }
  group.add(solid(clip, new THREE.CylinderGeometry(1, 1, 0.5, 48).scale(A0, 1, B0).translate(0, -6.25, 0), 0x8f7f6a, ANCIENT.earth));
  hyp.forEach(([zz, half], k) => {
    const [t0, t1] = at(st.arena, k / hyp.length * 0.5, 0.2);
    parts.add('vault', { x: 0, y: -6, z: zz, sx: half * 2, sy: 6, sz: 0.9, color: ANCIENT.brick, t0, t1 });
  });
  for (let k = 0; k < 28; k++) {
    const zz = -B0 + (k + 0.5) * (2 * B0 / 28);
    const half = A0 * Math.sqrt(Math.max(0, 1 - (zz / B0) ** 2));
    const [t0, t1] = at(st.arena, 0.6 + k / 28 * 0.35, 0.05);
    parts.add('box', { x: 0, y: -0.35, z: zz, sx: half * 2, sy: 0.35, sz: 2 * B0 / 28 * 0.97, color: k % 2 ? 0xe8cf98 : 0xe1c58b, t0, t1, mode: 'drop', lift: 2, jitter: 0.03 });
  }
  parts.build(group);

  const R = A0 + D;
  return {
    parts, radius: R, topY: H + 6,
    stages: [
      { id: 'foundation', label: 'Móng vòng bê tông sâu ~12 m', from: st.foundation[0], to: st.foundation[1] },
      { id: 'piers', label: 'Trụ đá travertine và tường hướng tâm', from: st.piers[0], to: st.piers[1] },
      { id: 'arches', label: 'Cuốn vòm trên khuôn gỗ, lên từng tầng', from: st.arches[0], to: st.arches[1] },
      { id: 'cavea', label: 'Lắp bậc ngồi bằng đá cẩm thạch', from: st.cavea[0], to: st.cavea[1] },
      { id: 'attic', label: 'Tầng attic và cột căng mái che', from: st.attic[0], to: st.attic[1] },
      { id: 'arena', label: 'Hầm ngầm và sàn đấu', from: st.arena[0], to: st.arena[1] },
    ],
    frontier(p) {
      let y = 0, d = D;
      if (p < st.foundation[1]) { y = -12 + 12 * win(p, ...st.foundation); d = D / 2; }
      else if (p < st.piers[1]) y = lv[1] * win(p, ...st.piers);
      else if (p < st.arches[1]) y = lv[1] + (lv[storeys.length] - lv[1]) * win(p, ...st.arches);
      else if (p < st.cavea[1]) { d = 10 + (D - 18) * win(p, ...st.cavea); y = seatH(d); }
      else if (p < st.attic[1]) y = H;
      else { d = -20; y = 0; }
      const th = 0.2;
      const [x, z] = pt(th, d);
      return new THREE.Vector3(x, y, z);
    },
  };
}

// --------------------------------------------------------------------------------------------- rotunda
function rotunda(P, clip, group) {
  const Ri = P.innerR ?? 21.65, wall = P.wall ?? 6.05, Ro = Ri + wall;
  const springY = P.springY ?? Ri;           // dome springs at half the interior height
  const oculus = P.oculus ?? 4.2;
  const S = P.stages || {};
  const st = {
    foundation: S.foundation ?? [0, 0.08], drum: S.drum ?? [0.08, 0.34], centering: S.centering ?? [0.34, 0.44],
    dome: S.dome ?? [0.44, 0.8], strike: S.strike ?? [0.8, 0.88], portico: S.portico ?? [0.88, 1],
  };
  const SEG = 8;
  group.add(diorama(clip, { w: P.groundW ?? 220, d: P.groundD ?? 220, depth: 8, holes: [ellipsePath(Ro + 1.2, Ro + 1.2)],
    top: P.groundColor ?? 0xd8cdb4, soil: ANCIENT.earth }));
  const lathe = (pts, phi0 = 0, phiL = TAU, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0, phiL);
  const timed = []; // { obj, t0, t1, r0?, r1?, mode }
  const add = (obj, t0, t1, mode = 'show', extra = {}) => { group.add(obj); timed.push({ obj, t0, t1, mode, ...extra }); return obj; };
  const ring = (r0, r1, y0, y1) => [[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]];
  // Lathe ring whose origin sits at its bottom (so 'grow' raises it from y0).
  const liftRing = (r0, r1, y0, y1, color, cap, phi0 = 0, phiL = TAU, seg = 64) => {
    const m = solid(clip, lathe(ring(r0, r1, 0, y1 - y0), phi0, phiL, seg), color, cap);
    m.position.y = y0;
    return m;
  };

  // Foundation: ring of concrete 7.3 m wide, 4.5 m deep, then the floor.
  for (let k = 0; k < SEG; k++) {
    const [a, b] = st.foundation, f = k / SEG;
    add(liftRing(Ri - 1.2, Ro + 1.2, -4.5, 0, ANCIENT.concrete, 0x9e9488, k / SEG * TAU, TAU / SEG, 8), a + (b - a) * f * 0.8, a + (b - a) * (f * 0.8 + 0.2), 'grow');
  }
  add(solid(clip, new THREE.CylinderGeometry(Ri - 1.2, Ri - 1.2, 3, 48).translate(0, -1.5, 0), 0xd9d2c4, ANCIENT.earth), st.foundation[1] - 0.01, st.foundation[1], 'grow');
  // Floor (marble discs pattern) appears with the portico
  add(solid(clip, new THREE.CylinderGeometry(Ri, Ri, 0.2, 48).translate(0, 0.1, 0), 0xe7dcc8, null), st.portico[0], st.portico[0] + 0.01, 'show');

  // Drum: 14 lifts of brick-faced concrete; aggregate gets lighter with height (travertine -> tuff -> tuff+brick).
  const drumTop = springY + 8; // outer wall rises above the springing to buttress the dome
  const nl = 14;
  for (let l = 0; l < nl; l++) {
    const y0 = l * drumTop / nl, y1 = (l + 1) * drumTop / nl;
    const capC = y1 < 12 ? 0x9e9488 : y1 < springY ? 0xc9a27a : 0xc8643c;
    const [a, b] = st.drum, f = l / nl;
    const inner = y0 >= springY ? Ri + (y0 - springY) * 0.0 + 0.01 : Ri;
    const T0 = a + (b - a) * f, T1 = a + (b - a) * (f + 1 / nl);
    add(liftRing(y0 >= springY ? Ri + 0.4 : inner, Ro - 0.35, y0, y1, 0xe4d9c6, capC), T0, T1, 'grow', { hideAt: b });
    add(liftRing(Ro - 0.35, Ro, y0, y1, ANCIENT.brick, 0xb4532f), T0, T1, 'grow', { hideAt: b }); // brick facing
    // cornice bands at storey lines
    if (l === 5 || l === 10) add(solid(clip, lathe(ring(Ro - 0.1, Ro + 0.5, y1 - 0.6, y1), 0, TAU, 64), 0xe6dcc6, 0xe6dcc6), a + (b - a) * (f + 1 / nl), a + (b - a) * (f + 1 / nl) + 0.005, 'show');
  }
  // Once the drum is finished, show it as three seamless zones (aggregate gets lighter with height) + facing.
  for (const [y0, y1, cap] of [[0, 12, 0x9e9488], [12, springY, 0xc9a27a], [springY, drumTop, 0xc8643c]]) {
    add(liftRing(y0 >= springY ? Ri + 0.4 : Ri, Ro - 0.35, y0, y1, 0xe4d9c6, cap), st.drum[1], st.drum[1], 'show');
  }
  add(liftRing(Ro - 0.35, Ro, 0, drumTop, ANCIENT.brick, 0xb4532f), st.drum[1], st.drum[1], 'show');
  // Interior: columned niches hint = 8 pairs of columns, marble revetment band
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + TAU / 16;
    for (const s of [-1, 1]) {
      const c = solid(clip, cylGeo(0.55, 0.55, 10.5, 12), 0xd8c9a5, null);
      c.position.set(Math.sin(a + s * 0.09) * (Ri - 0.7), 0, Math.cos(a + s * 0.09) * (Ri - 0.7));
      add(c, st.portico[0], st.portico[0] + 0.02, 'grow');
    }
  }

  // Dome: profile between inner sphere (radius Ri, centre springY) and outer surface (thickness 6 -> 1.3 m).
  // Poured in horizontal rings on the timber centering; each ring = SEG segments poured around the circle.
  const PHI_MAX = Math.acos(oculus / Ri);
  const nr = 14;
  const thick = phi => THREE.MathUtils.lerp(wall, 1.35, Math.pow(phi / PHI_MAX, 0.8));
  const band = phi => (phi < 0.33 ? 0 : phi < 0.8 ? 1 : 2);
  const BANDS = [
    { color: 0xc8643c, label: 'gạch vỡ + tuff' }, { color: 0xd9b26a, label: 'tuff + gạch' }, { color: 0xf3ead2, label: 'đá bọt (pumice)' },
  ];
  const domeRings = [];
  for (let r = 0; r < nr; r++) {
    const p0 = r / nr * PHI_MAX, p1 = (r + 1) / nr * PHI_MAX;
    const pts = [];
    const steps = 4;
    for (let k = 0; k <= steps; k++) { const ph = p0 + (p1 - p0) * k / steps; pts.push([Ri * Math.cos(ph), springY + Ri * Math.sin(ph)]); }
    for (let k = steps; k >= 0; k--) {
      const ph = p0 + (p1 - p0) * k / steps;
      let ro = (Ri + thick(ph)) * Math.cos(ph), yo = springY + (Ri + thick(ph)) * Math.sin(ph);
      // the lower outer surface is stepped (7 step-rings) and buttressed by the drum: keep it no wider than the drum
      ro = Math.min(ro, Ro);
      if (ph < 0.62) { const stepN = Math.floor((ph / 0.62) * 6); ro = Math.min(ro, Ro - stepN * 0.55); yo = Math.max(yo, drumTop + stepN * 0.9 * (ph > 0 ? 1 : 0)); yo = Math.min(yo, springY + (Ri + thick(ph)) * Math.sin(ph) + 6); }
      pts.push([ro, yo]);
    }
    pts.push(pts[0]);
    pts.reverse(); // counter-clockwise in (r, y) so lathe normals face out of the solid
    const capC = BANDS[band((p0 + p1) / 2)].color;
    const [a, b] = st.dome;
    for (let k = 0; k < SEG; k++) {
      const f = (r + k / SEG) / nr;
      const m = add(solid(clip, lathe(pts, k / SEG * TAU, TAU / SEG + 0.002, 10), ANCIENT.concrete, capC), a + (b - a) * f, a + (b - a) * (f + 1 / nr / SEG), 'show');
      domeRings.push(m);
    }
  }
  // Coffers: 5 rings x 28 recessed panels on the inner surface (shown as darker squares)
  const cof = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.3), clip.mat(0xb9ae98), 140);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let r = 0; r < 5; r++) for (let k = 0; k < 28; k++) {
    const ph = (0.1 + r * 0.135), a = (k + 0.5) / 28 * TAU, sz = 3.1 * (1 - r * 0.15);
    const rr = Ri - 0.12;
    e.set(-ph, a, 0, 'YXZ'); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.sin(a) * rr * Math.cos(ph), springY + rr * Math.sin(ph), Math.cos(a) * rr * Math.cos(ph)), q, new THREE.Vector3(sz, sz * 0.95, 1));
    cof.setMatrixAt(r * 28 + k, m4);
  }
  cof.material.side = THREE.DoubleSide;
  add(cof, st.strike[0], st.strike[0] + 0.02, 'show');
  // Bronze ring round the oculus
  add(solid(clip, new THREE.TorusGeometry(oculus + 0.3, 0.35, 8, 48).rotateX(Math.PI / 2).translate(0, springY + Ri * Math.sin(PHI_MAX) + 0.9, 0), 0xb8873b, null), st.dome[1] - 0.01, st.dome[1], 'show');
  // Lead/bronze roof sheathing over the dome, applied after the centering is struck
  {
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const ph = 0.62 + (PHI_MAX - 0.62) * k / 24;
      pts.push([(Ri + thick(ph) + 0.08) * Math.cos(ph), springY + (Ri + thick(ph) + 0.08) * Math.sin(ph)]);
    }
    add(solid(clip, lathe(pts, 0, TAU, 64), 0x93a1ad, null, { matOpts: { side: THREE.DoubleSide, metalness: 0.2, roughness: 0.6 } }), st.strike[0] + 0.02, st.strike[1], 'show');
  }

  // Timber centering: radial ribs following the inner sphere + a central tower, erected then struck.
  const parts = new Parts(clip, { cutColor: ANCIENT.timber, seed: 9 });
  parts.geo('beam', boxGeo(), { cap: null });
  const ribs = 32, rs = 12;
  for (let k = 0; k < ribs; k++) {
    const a = k / ribs * TAU;
    for (let s = 0; s < rs; s++) {
      const ph0 = s / rs * PHI_MAX, ph1 = (s + 1) / rs * PHI_MAX;
      const r0 = (Ri - 0.6) * Math.cos(ph0), y0 = springY + (Ri - 0.6) * Math.sin(ph0);
      const r1 = (Ri - 0.6) * Math.cos(ph1), y1 = springY + (Ri - 0.6) * Math.sin(ph1);
      const len = Math.hypot(r1 - r0, y1 - y0);
      const tilt = Math.atan2(r0 - r1, y1 - y0);
      const [a0, b0] = st.centering;
      const f = (s / rs) * 0.7 + (k / ribs) * 0.3;
      parts.add('beam', { x: Math.sin(a) * r0, y: y0, z: Math.cos(a) * r0, sx: 0.5, sy: len, sz: 0.6, ry: a, rx: -tilt, order: 'YXZ',
        color: ANCIENT.timber, t0: a0 + (b0 - a0) * f * 0.8, t1: a0 + (b0 - a0) * (f * 0.8 + 0.2), r0: st.strike[0] + (st.strike[1] - st.strike[0]) * (1 - s / rs) * 0.6, r1: st.strike[0] + (st.strike[1] - st.strike[0]) * ((1 - s / rs) * 0.6 + 0.2), mode: 'grow' });
    }
    // posts from the floor carrying the ribs
    for (const rr of [Ri - 1, Ri * 0.66, Ri * 0.33]) {
      const yTop = springY + Math.sqrt(Math.max(0, (Ri - 0.6) ** 2 - rr ** 2));
      if (k % 2 && rr < Ri - 1) continue;
      parts.add('beam', { x: Math.sin(a) * rr, y: 0, z: Math.cos(a) * rr, sx: 0.45, sy: yTop, sz: 0.45, ry: a, color: 0x8f6234,
        t0: st.centering[0], t1: st.centering[0] + (st.centering[1] - st.centering[0]) * 0.5, r0: st.strike[0] + 0.02, r1: st.strike[1] - 0.01, mode: 'grow' });
    }
  }
  // horizontal rings of the falsework
  for (let s = 1; s < 6; s++) {
    const ph = s / 6 * PHI_MAX, rr = (Ri - 0.9) * Math.cos(ph), y = springY + (Ri - 0.9) * Math.sin(ph);
    for (let k = 0; k < ribs; k++) {
      const a = (k + 0.5) / ribs * TAU, L = 2 * rr * Math.sin(Math.PI / ribs);
      parts.add('beam', { x: Math.sin(a) * rr, y, z: Math.cos(a) * rr, sx: L, sy: 0.35, sz: 0.35, ry: a, color: 0xb98652,
        t0: st.centering[0] + (st.centering[1] - st.centering[0]) * (0.4 + s * 0.1), t1: st.centering[1], r0: st.strike[0], r1: st.strike[0] + 0.02, mode: 'pop' });
    }
  }
  // Scaffold on the outside of the drum while it rises
  for (let k = 0; k < 40; k++) {
    const a = k / 40 * TAU;
    parts.add('beam', { x: Math.sin(a) * (Ro + 2), y: 0, z: Math.cos(a) * (Ro + 2), sx: 0.25, sy: drumTop + 2, sz: 0.25, ry: a, color: ANCIENT.timber,
      t0: st.drum[0], t1: st.drum[1], r0: st.dome[1], r1: st.strike[0] + 0.03, mode: 'grow' });
  }

  // Portico: intermediate block, 16 granite columns (8 front), entablature and pediment. Faces +z.
  const pz0 = Ro - 2, pDepth = 15.5, pW = 33.1, colH = 14.15, colR = 0.75;
  const [pa, pb] = st.portico;
  const block = solid(clip, boxGeo(pW + 1, drumTop, 7), ANCIENT.brick, 0xc9a27a);
  block.position.set(0, 0, pz0 + 1);
  add(block, st.drum[0] + 0.05, st.drum[1], 'grow');
  const cols = [];
  for (let i = 0; i < 8; i++) cols.push([-pW / 2 + colR + i * (pW - 2 * colR) / 7, pz0 + pDepth + 3]);
  for (const x of [-1, 1]) for (const zz of [pz0 + pDepth - 2.5, pz0 + 8]) { cols.push([x * 4.6, zz]); cols.push([x * 12.2, zz]); }
  parts.geo('shaft', cylGeo(0.5, 0.56, 1, 16), { cap: 0xa98f86 });
  cols.forEach(([x, z], i) => {
    const f = i / cols.length;
    parts.add('shaft', { x, y: 1.4, z, sx: colR * 2, sy: colH - 2.6, sz: colR * 2, color: i < 8 ? 0xc8b4ab : 0x9aa0a6, t0: pa + (pb - pa) * f * 0.55, t1: pa + (pb - pa) * (f * 0.55 + 0.1), mode: 'grow' });
    parts.add('beam', { x, y: 0, z, sx: 2, sy: 1.4, sz: 2, color: ANCIENT.marble, t0: pa, t1: pa + 0.01 });
    parts.add('beam', { x, y: colH - 1.2, z, sx: 2.1, sy: 1.2, sz: 2.1, color: 0xf2ead8, t0: pa + (pb - pa) * (f * 0.55 + 0.1), t1: pa + (pb - pa) * (f * 0.55 + 0.12) });
  });
  parts.add('beam', { x: 0, y: -0.2, z: pz0 + pDepth / 2 + 2, sx: pW + 2, sy: 1.6, sz: pDepth + 4, color: ANCIENT.marble, t0: pa, t1: pa + 0.02 });
  parts.add('beam', { x: 0, y: colH, z: pz0 + pDepth / 2 + 2, sx: pW + 1, sy: 2.6, sz: pDepth + 3, color: ANCIENT.marble, t0: pa + (pb - pa) * 0.7, t1: pa + (pb - pa) * 0.8 });
  parts.build(group);
  const ped = new THREE.Shape([new THREE.Vector2(-pW / 2 - 0.5, 0), new THREE.Vector2(pW / 2 + 0.5, 0), new THREE.Vector2(0, 7.2)]);
  const pedM = solid(clip, new THREE.ExtrudeGeometry(ped, { depth: pDepth + 3, bevelEnabled: false }), 0xeee6d4, 0xc9a27a);
  pedM.position.set(0, colH + 2.6, pz0 + 0.5);
  add(pedM, pa + (pb - pa) * 0.8, pb, 'grow');
  const roof = solid(clip, new THREE.ExtrudeGeometry(ped, { depth: pDepth + 2.6, bevelEnabled: false }).scale(1.01, 1.02, 1), 0x93a1ad, null);
  roof.position.set(0, colH + 2.62, pz0 + 0.3);
  add(roof, pb - 0.02, pb, 'grow');

  const topY = springY + Ri + 1.5;
  return {
    radius: Ro + 22, topY,
    update(p) {
      parts.update(p);
      for (const it of timed) {
        let e = it.t1 > it.t0 ? clamp01((p - it.t0) / (it.t1 - it.t0)) : (p >= it.t0 ? 1 : 0);
        it.obj.visible = e > 0 && !(it.hideAt != null && p >= it.hideAt);
        if (it.mode === 'grow') it.obj.scale.y = Math.max(1e-3, e);
      }
    },
    bands: BANDS,
    stages: [
      { id: 'foundation', label: 'Móng vòng bê tông rộng 7,3 m', from: st.foundation[0], to: st.foundation[1] },
      { id: 'drum', label: 'Tường trống bê tông ốp gạch, dày 6 m', from: st.drum[0], to: st.drum[1] },
      { id: 'centering', label: 'Dựng khuôn gỗ đỡ vòm', from: st.centering[0], to: st.centering[1] },
      { id: 'dome', label: 'Đổ bê tông vòm từng vành, cốt liệu nhẹ dần lên đỉnh', from: st.dome[0], to: st.dome[1] },
      { id: 'strike', label: 'Tháo khuôn, lợp mái', from: st.strike[0], to: st.strike[1] },
      { id: 'portico', label: 'Dựng 16 cột đá granite ở tiền sảnh', from: st.portico[0], to: st.portico[1] },
    ],
    frontier(p) {
      if (p < st.drum[0]) return new THREE.Vector3(0, 0, Ro);
      if (p < st.drum[1]) return new THREE.Vector3(0, drumTop * win(p, ...st.drum), Ro);
      if (p < st.dome[0]) return new THREE.Vector3(0, springY + 8, 0);
      if (p < st.dome[1]) { const ph = win(p, ...st.dome) * PHI_MAX; return new THREE.Vector3(0, springY + (Ri + 2) * Math.sin(ph), (Ri + 2) * Math.cos(ph)); }
      if (p < st.strike[1]) return new THREE.Vector3(0, topY, 0);
      return new THREE.Vector3(0, colH * 0.6, pz0 + pDepth + 3);
    },
  };
}

export default function buildArena(params = {}) {
  const clip = new ClipSet();
  const group = new THREE.Group();
  const form = params.form ?? 'amphitheatre';
  const impl = (form === 'rotunda' ? rotunda : amphitheatre)(params, clip, group);
  const { radius, topY } = impl;
  const api = {
    group, radius, topY, stages: impl.stages, frontier: impl.frontier,
    addCutMaterials: (...m) => clip.add(...m),
    setProgress(p) { if (impl.update) impl.update(p); else impl.parts.update(p); },
    setCut(c) { clip.setCut(c); },
    heightAt(p) { return impl.frontier(p).y; },
  };
  api.views = defaultViews(radius, topY);
  if (form === 'rotunda') {
    api.views.hero = { preset: 'orbit', center: [0, 22, 8], radius: 125, height: 40, startDeg: 20, sweep: 25 };
    api.views.wide = { preset: 'orbit', center: [0, 20, 5], radius: 190, height: 95, startDeg: 130, sweep: 40 };
    api.views.inside = { preset: 'orbit', center: [0, 30, 0], radius: 12, height: -22, startDeg: 0, sweep: 40, lookUp: 6, fov: 70 };
    api.views.cut = { preset: 'sectionCut', axis: 'x', cutFrom: 32, cutTo: 0, center: [0, 22, 0], radius: 120, height: 25, startDeg: 80, sweep: 14 };
    api.views.frontier = { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.7, 0.9], fromDist: 70, toDist: 34 };
    Object.assign(api.views, {
      aerial: { preset: 'orbit', center: [0, 25, 10], radius: 70, height: 110, startDeg: 200, sweep: 30 },
      piazza: { preset: 'dolly', from: [6, 1.7, 115], to: [3, 1.7, 78], target: [0, 16, 30] },
      portico: { preset: 'dolly', from: [-13, 2, 50], to: [13, 2, 50], target: [0, 8, 32] },
      columns: { preset: 'zoomDetail', target: [-9, 8, 44], dir: [-1, 0.15, 0.6], fromDist: 30, toDist: 14 },
      oculus: { preset: 'orbit', center: [0, 44, 0], radius: 3, height: -41, startDeg: 0, sweep: 60, fov: 75 },
      door: { preset: 'dolly', from: [0, 2, 24], to: [0, 2, 12], target: [0, 26, -18], fov: 60 },
      domeTop: { preset: 'orbit', center: [0, 40, 0], radius: 38, height: 22, startDeg: 300, sweep: 35 },
      drum: { preset: 'zoomDetail', target: [-20, 14, -20], dir: [-1, 0.2, -0.8], fromDist: 45, toDist: 20 },
      back: { preset: 'orbit', center: [0, 18, 0], radius: 85, height: 6, startDeg: 160, sweep: 30, lookUp: 6 },
      cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: 30, cutTo: 0, center: [0, 22, 0], radius: 110, height: 30, startDeg: 15, sweep: 14 },
      shell: { preset: 'sectionCut', axis: 'x', cutFrom: 0, cutTo: 0, center: [0, 38, -12], radius: 40, height: 6, startDeg: 90, sweep: 10 },
      centering: { preset: 'orbit', center: [0, 30, 0], radius: 14, height: -18, startDeg: 40, sweep: 40, fov: 70 },
    });
  } else {
    api.views.cut = { preset: 'sectionCut', axis: 'x', cutFrom: radius * 1.05, cutTo: 0, center: [0, 10, 0], radius: 200, height: 95, startDeg: 78, sweep: 14 };
    api.views.inside = { preset: 'orbit', center: [0, 20, 0], radius: 70, height: 18, startDeg: 160, sweep: 30, fov: 55 };
    api.views.frontier = { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.55, 0.9], fromDist: 120, toDist: 50 };
    const Bo = 78, Ao = radius;  // outer half-axes (z, x)
    Object.assign(api.views, {
      aerial: { preset: 'orbit', center: [0, 5, 0], radius: 280, height: 150, startDeg: 300, sweep: 25 },
      street: { preset: 'dolly', from: [70, 1.7, Bo + 45], to: [-30, 1.7, Bo + 30], target: [0, 24, Bo - 5] },
      facade: { preset: 'zoomDetail', target: [0, 20, Bo], dir: [0.25, 0.1, 1], fromDist: 70, toDist: 38 },
      bay: { preset: 'zoomDetail', target: [Ao * 0.7, 6, Bo * 0.72], dir: [0.8, 0.25, 1], fromDist: 30, toDist: 14 },
      corridor: { preset: 'dolly', from: [Ao - 3.5, 3, -24], to: [Ao - 3.5, 3, 24], target: [Ao - 6, 3, 60], fov: 60 },
      upperArc: { preset: 'zoomDetail', target: [-Ao * 0.6, 34, Bo * 0.8], dir: [-0.6, 0.45, 1], fromDist: 60, toDist: 30 },
      attic: { preset: 'zoomDetail', target: [Ao * 0.5, 44, -Bo * 0.86], dir: [0.4, 0.3, -1], fromDist: 55, toDist: 26 },
      seats: { preset: 'dolly', from: [0, 30, Bo - 22], to: [12, 26, Bo - 30], target: [0, 0, -10], fov: 50 },
      arenaFloor: { preset: 'orbit', center: [0, 9, 0], radius: 16, height: -7, startDeg: 90, sweep: 40, fov: 65 },
      hypogeum: { preset: 'orbit', center: [0, -5, 0], radius: 34, height: 26, startDeg: 300, sweep: 30 },
      radial: { preset: 'dolly', from: [10, 38, 52], to: [-10, 38, 52], target: [0, 8, 20], fov: 50 },
      cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: Bo * 1.05, cutTo: 0, center: [0, 10, 0], radius: 210, height: 80, startDeg: 12, sweep: 14 },
      section: { preset: 'sectionCut', axis: 'x', cutFrom: 0, cutTo: 0, center: [0, 14, Bo - 25], radius: 70, height: 10, startDeg: 90, sweep: 12 },
      foundationCut: { preset: 'sectionCut', axis: 'z', cutFrom: 0, cutTo: 0, center: [Ao - 26, -4, 0], radius: 60, height: 8, startDeg: 0, sweep: 14 },
    });
  }
  api.setProgress(1);
  return api;
}
