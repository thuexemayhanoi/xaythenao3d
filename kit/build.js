// Khung dựng nhanh cho builder và đạo cụ đợt 2 (XTN56–XTN110). Không phải builder.
//
//   export default P => assemble({ stages, radius, topY, views }, K => { ...vẽ... })      builder
//   export default P => piece(P, K => { ...vẽ... }, { anchors })                          đạo cụ (chạy theo u của cảnh)
//
// K.w('stage', a, b)     khoảng tiến độ [t0, t1] nằm trong một giai đoạn (a, b: 0..1)
// K.box/cyl/cone/pyr/hip/gable/dome/ball/tube(x, y, z, sx, sy, sz, màu, [t0, t1], thêm)   gốc ở đáy, mọc lên theo tiến độ
// K.beam([a], [b], dày, màu, [t0,t1])      thanh nối hai điểm (dây, giằng, đinh ốc...)
// K.arch(tâm, nhịp, vươn, dày, sâu, màu, [t0,t1], {ry, n, point})   vòm (point > 0: vòm nhọn)
// K.mesh(geometry, màu, [t0,t1], { mode: 'grow'|'pop'|'drop'|'fade', cap, r: [r0,r1] })   khối riêng lẻ
// K.on(p => ...)         chuyển động riêng, phải thuần theo p
// Thêm (extra): { ry, rx, rz, mode, lift, r0, r1, out, jitter }: như Parts trong builders/ancient_kit.js
import * as THREE from 'three';
import { ClipSet, Parts, solid, boxGeo, cylGeo, clamp01, smooth, win, defaultViews, rng } from '../builders/ancient_kit.js';
export { THREE, clamp01, smooth, win, rng };

export const C = {
  stone: 0xe2cfa4, stoneDark: 0xb99c6b, marble: 0xf6f2ea, lime: 0xe9dcc0, brick: 0xc0623c, roofGold: 0xf0b429, roofGrey: 0x5d6771,
  redWall: 0xb5382c, redCol: 0xc23a2b, wood: 0xa8743f, woodDark: 0x7a5230, concrete: 0xd3cfc4, concreteDark: 0xa9a59b, steel: 0x8a96a3,
  steelDark: 0x4b5560, white: 0xf6f6f3, glass: 0x8cc6ea, glassDark: 0x3f7fae, water: 0x3aa0d8, deep: 0x1f6fa8, sand: 0xe8cf95, earth: 0xa0703f,
  soil: 0x7f5636, rock: 0x8d8175, rockDark: 0x675d54, grass: 0x86ba5c, green: 0x4d9a4a, asphalt: 0x4a4f57, yellow: 0xffc21a, orange: 0xff7a1a,
  red: 0xe8473d, blue: 0x2f7fd6, copper: 0xb87340, bronze: 0x9a6b3a, black: 0x23272d, ice: 0xd6efff, cut: 0xff8a3d, gold: 0xe6b422,
};

const half = new THREE.SphereGeometry(0.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);   // nửa cầu: bán kính 0,5, cao 0,5
const poly = (pts, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap(i => pts[i]), 3)); g.computeVertexNormals(); return g; };
const h5 = 0.5;
// mái hông: đáy 1×1, sống mái dài r theo x
const hipGeo = r => { const p = [[-h5, 0, h5], [h5, 0, h5], [h5, 0, -h5], [-h5, 0, -h5], [-r / 2, 1, 0], [r / 2, 1, 0]];
  return poly(p, [0, 1, 5, 0, 5, 4, 2, 3, 4, 2, 4, 5, 1, 2, 5, 3, 0, 4, 0, 3, 2, 0, 2, 1]); };
const GEO = () => ({
  box: boxGeo(), cyl: cylGeo(0.5, 0.5, 1, 24), cone: cylGeo(0, 0.5, 1, 24), taper: cylGeo(0.36, 0.5, 1, 20), oct: cylGeo(0.5, 0.5, 1, 8).rotateY(Math.PI / 8),
  pyr: cylGeo(0, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), frus: cylGeo(Math.SQRT1_2 * 0.8, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
  hip: hipGeo(0.6), hipS: hipGeo(0.2), gable: hipGeo(1), dome: half, ball: new THREE.SphereGeometry(0.5, 20, 14), hex: cylGeo(0.5, 0.5, 1, 6),
  tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0), ring: new THREE.TorusGeometry(0.5, 0.05, 8, 40).rotateX(Math.PI / 2),
});

function makeK(clip, group, stages, seed = 1, scaleHint = 1) {
  const parts = new Parts(clip, { seed, cutColor: C.cut }), geos = GEO(), used = new Set(), track = [], fns = [], anims = [];
  const st = Object.fromEntries((stages || []).map(s => [s.id, s]));
  const subs = [];
  const K = { clip, group, C, rand: rng(seed + 7), parts, THREE,
    w: (id, a = 0, b = 1) => { const s = st[id]; if (!s) throw new Error(`Không có giai đoạn ${id}`); return [s.from + (s.to - s.from) * a, s.from + (s.to - s.from) * b]; },
    add(key, x, y, z, sx, sy, sz, color, t = [0, 0], ex = {}) {
      if (!used.has(key)) { parts.geo(key, geos[key]); used.add(key); }
      const it = parts.add(key, { x, y, z, sx, sy, sz, color, t0: t[0], t1: t[1], ...ex });
      if (t[1] > 0 && !ex.quiet) track.push([t[0], x, y + (key === 'ball' ? 0 : sy / 2), z]);
      return it;
    },
    beam(a, b, th, color, t, ex = {}) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-6;
      return K.add(ex.round ? 'tube' : 'box', a[0], a[1], a[2], th, L, ex.th2 ?? th, color, t, { rx: Math.acos(clamp01((dy / L + 1) / 2) * 2 - 1), ry: Math.atan2(dx, dz), ...ex });
    },
    arch([x, y, z], span, rise, th, depth, color, t, { ry = 0, n = 9, point = 0, ...ex } = {}) {
      const P = [];
      for (let i = 0; i <= n; i++) { const f = i / n, a = Math.PI * f; P.push([-Math.cos(a) * span / 2, point ? rise * (1 - Math.abs(2 * f - 1) ** (1 + point)) ** 0.8 : Math.sin(a) * rise]); }
      const c = Math.cos(ry), s = Math.sin(ry);
      for (let i = 0; i < n; i++) K.beam([x + P[i][0] * c, y + P[i][1], z - P[i][0] * s], [x + P[i + 1][0] * c, y + P[i + 1][1], z - P[i + 1][0] * s], th, color, t, { th2: depth, ...ex });
    },
    mesh(geo, color, t = [0, 0], { mode = 'grow', cap = C.cut, r, opts, lift = 20, at } = {}) {
      const o = { ...opts }; if (o.opacity < 1) o.transparent = true;
      const m = solid(clip, geo, color, o.transparent || o.side != null ? null : cap, { matOpts: o });
      if (o.transparent) m.castShadow = false;
      if (at) m.position.set(...at);
      const y0 = m.position.y; group.add(m);
      if (t[1] > 0) { geo.computeBoundingSphere(); const c = geo.boundingSphere.center; track.push([t[0], c.x + m.position.x, c.y + y0, c.z + m.position.z]); }
      anims.push(p => {
        const e = win(p, t[0], t[1]), g = r ? win(p, r[0], r[1]) : 0;
        m.visible = e > 0 && g < 1;
        if (!m.visible) return;
        if (mode === 'grow') m.scale.y = Math.max(1e-3, e * (1 - g)); else if (mode === 'pop') m.scale.setScalar(Math.max(1e-3, smooth(e) * (1 - g)));
        else if (mode === 'drop') m.position.y = y0 + lift * (1 - smooth(e)) + lift * g;
        else if (mode === 'fade') m.material.opacity = (o.opacity ?? 1) * e * (1 - g);
      });
      return m;
    },
    on: f => fns.push(f),
    // cụm riêng có thể dời/xoay cả khối (tàu, giàn, đoàn tàu): const T = K.sub(); T.box(...); K.on(p => { T.group.position.y = ... })
    sub() { const g = new THREE.Group(); group.add(g); const m = makeK(clip, g, stages, seed + 11 + subs.length); subs.push(m); m.K.group = g; return m.K; },
    // các khối rơi, đổ: vẽ xong rồi gọi K.fall([items], t0, t1, { floor, spread, spin, delay(it) })
    fall(items, t0, t1, { floor = 0, spread = 4, spin = 3, delay } = {}) {
      const L = items.map((it, i) => ({ it, x: it.x, y: it.y, z: it.z, rx: it.rx || 0, rz: it.rz || 0, a: K.rand() - 0.5, b: K.rand() - 0.5, d: delay ? delay(it, i) : K.rand() * 0.3 }));
      fns.push(p => { const e = win(p, t0, t1); for (const o of L) { const q = clamp01((e - o.d) / (1 - Math.min(0.95, o.d))), h = Math.max(0, o.y - floor), k = Math.min(1, q * q * 1.6); o.it.y = o.y - h * k; o.it.x = o.x + o.a * spread * k * 2; o.it.z = o.z + o.b * spread * k * 2; o.it.rx = o.rx + o.a * spin * k; o.it.rz = o.rz + o.b * spin * k; } });
    },
    // hình riêng dùng lại nhiều lần: K.def('ten', geometry, opts) rồi K.ten(x, y, z, sx, sy, sz, màu, t, thêm)
    def(key, geometry, opts) { parts.geo(key, geometry, opts); used.add(key); K[key] = (...a) => K.add(key, ...a); },
    tree(x, y, z, h = 8, t = [0, 0], kind = 'round') {
      const q = { quiet: true };
      K.tube(x, y, z, h * 0.09, h * 0.45, h * 0.09, C.woodDark, t, q);
      if (kind === 'cone') K.cone(x, y + h * 0.15, z, h * 0.3, h * 0.85, h * 0.3, 0x3f7f45, t, { ...q, jitter: 0.25 });
      else if (kind === 'palm') for (let i = 0; i < 5; i++) K.box(x, y + h * 0.95, z, h * 0.07, h * 0.03, h * 0.75, 0x4f9a48, t, { ...q, ry: i * 0.63, rx: 0.25 });
      else K.ball(x, y + h * 0.65, z, h * 0.62, h * 0.7, h * 0.62, kind === 'sakura' ? 0xf3b6c8 : 0x5a9c4c, t, { ...q, jitter: 0.25 });
    },
    trees(n, r0, r1, h = 8, kind, skip = () => false, y = 0) {
      for (let i = 0; i < n; i++) { const a = K.rand() * Math.PI * 2, r = Math.sqrt(r0 * r0 + K.rand() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!skip(x, z)) K.tree(x, y, z, h * (0.7 + K.rand() * 0.6), [0, 0], kind); }
    },
    man(x, y, z, color = C.white, t = [0, 0], s = 1, ex = {}) {
      const q = { quiet: true, mode: 'pop', ...ex };
      K.tube(x, y, z, 0.5 * s, 1.35 * s, 0.4 * s, color, t, q); K.ball(x, y + 1.55 * s, z, 0.36 * s, 0.42 * s, 0.36 * s, 0xb87850, t, q);
    },
    // tường/dãy khối xây dọc cạnh hình chữ nhật w×d
    ringBlocks(x, y, z, w, d, h, th, len, color, t, ex = {}) {
      const list = [];
      for (const [ax, L, off] of [['x', w, d / 2 - th / 2], ['x', w, -d / 2 + th / 2], ['z', d - 2 * th, w / 2 - th / 2], ['z', d - 2 * th, -w / 2 + th / 2]]) {
        const n = Math.max(1, Math.round(L / len)), l = L / n;
        for (let i = 0; i < n; i++) { const s = -L / 2 + (i + 0.5) * l; list.push(ax === 'x' ? [x + s, z + off, l * 0.985, th] : [x + off, z + s, th, l * 0.985]); }
      }
      list.forEach(([px, pz, sx, sz], i) => { const a = t[0] + (t[1] - t[0]) * 0.75 * (i / list.length); K.box(px, y, pz, sx, h, sz, color, [a, a + (t[1] - t[0]) * 0.25], { mode: 'drop', lift: h * 2 + 1, jitter: 0.14, ...ex }); });
    },
    // khối bên ngoài (đạo cụ kit, nhóm THREE) xuất hiện trong khoảng t
    put(obj, t = [0, 0], r) { group.add(obj); anims.push(p => { obj.visible = p >= t[0] && (!r || p < r[0]); }); return obj; },
    lathe: (pts, seg = 48) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg),
    prism: (pts, depth) => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); },
    // tấm bản đồ/mặt bằng: đa giác [x,z] đùn cao h từ y
    slab: (pts, h, y = 0) => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], -q[1]))); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0); },
  };
  for (const g of Object.keys(geos)) K[g] = (...a) => K.add(g, ...a);
  const finish = () => { for (const m of subs) m.finish(); parts.build(group); track.sort((a, b) => a[0] - b[0]); };
  const run = p => { for (const f of fns) f(p); if (fns.length) parts.lastP = null; parts.update(p); for (const f of anims) f(p); for (const m of subs) m.run(p); };
  const frontier = p => { let k = 0; while (k + 1 < track.length && track[k + 1][0] <= p) k++; const q = track[k] || [0, 0, 5, 0]; return new THREE.Vector3(q[1], q[2], q[3]); };
  return { K, finish, run, frontier };
}

export function assemble({ stages, radius, topY, views = {}, seed = 1, center = [0, 0] }, draw) {
  const clip = new ClipSet(), group = new THREE.Group();
  const { K, finish, run, frontier } = makeK(clip, group, stages, seed);
  const extra = draw(K) || {};
  finish();
  const R = radius, H = topY, [cx, cz] = center, c = (y) => [cx, y, cz];
  const all = { ...defaultViews(R, H, { cx, cz }),
    aerial: { preset: 'orbit', center: c(0), radius: R * 1.5, height: R * 1.7, startDeg: 220, sweep: 25, fov: 45 },
    front: { preset: 'orbit', center: c(H * 0.45), radius: R * 2.2, height: H * 0.05 + 2, startDeg: -8, sweep: 16, fov: 38 },
    side: { preset: 'orbit', center: c(H * 0.45), radius: R * 2.2, height: H * 0.3, startDeg: 82, sweep: 16, fov: 38 },
    back: { preset: 'orbit', center: c(H * 0.4), radius: R * 2, height: H * 0.7, startDeg: 165, sweep: 25, fov: 40 },
    topDown: { preset: 'orbit', center: c(0), radius: R * 0.1, height: R * 2.9, startDeg: 0, sweep: 35, fov: 42 },
    crown: { preset: 'orbit', center: c(H * 0.88), radius: R * 0.9, height: H * 0.15, startDeg: 40, sweep: 35, fov: 42 },
    base: { preset: 'orbit', center: c(H * 0.1), radius: R * 1.15, height: H * 0.2 + 3, startDeg: 320, sweep: 25, fov: 45 },
    street: { preset: 'orbit', center: c(H * 0.3), radius: R * 1.5, height: Math.max(3 - H * 0.3, -H * 0.27), startDeg: 340, sweep: 14, lookUp: H * 0.15, fov: 52 },
    riseDolly: { preset: 'dolly', from: [cx + R * 1.5, 4, cz + R * 1.1], to: [cx + R * 1.5, H * 1.05, cz + R * 1.1], target: c(H * 0.15), targetEnd: c(H * 0.85), fov: 45 },
    flyover: { preset: 'dolly', from: [cx - R * 2.2, H * 1.3 + R * 0.4, cz + R * 1.6], to: [cx + R * 1.8, H * 1.1 + R * 0.3, cz + R * 1.2], target: c(H * 0.3), fov: 42 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: R * 1.05, cutTo: 0, center: c(H * 0.35), radius: R * 2.1, height: H * 0.5 + R * 0.25, startDeg: -14, sweep: 14, fov: 38 },
    cutClose: { preset: 'sectionCut', axis: 'x', cutFrom: R * 0.3, cutTo: 0, center: c(H * 0.4), radius: R * 1.25, height: H * 0.25, startDeg: 76, sweep: 14, fov: 42 },
    ...views };
  return { group, radius: R, topY: H, stages, views: all, setProgress: run, frontier, heightAt: p => H * p, setCut: x => clip.setCut(x), addCutMaterials: (...m) => clip.add(...m), ...extra };
}

// Đạo cụ: chạy theo u của cảnh (mặc định) hoặc theo progress khi P.grow = [p0, p1]. P.still: luôn ở trạng thái xong.
export function piece(P, draw, { anchors = [[0, 3, 0]] } = {}) {
  const clip = new ClipSet(), group = new THREE.Group();
  const { K, finish, run } = makeK(clip, group, [], P.seed ?? 3);
  const more = draw(K) || {}, A = more.anchors || anchors;
  finish();
  return { group, anchor: i => group.localToWorld(new THREE.Vector3(...A[Math.min(i, A.length - 1)])).clone(),
    update(ctx) { run(P.still ? 1 : P.grow ? win(ctx.progress, ...P.grow) : clamp01(ctx.u)); more.update?.(ctx); group.updateMatrixWorld(true); } };
}

export const S = (...rows) => rows.map(([id, label, from, to]) => ({ id, label, from, to }));

// Mái ngói cong kiểu Á Đông: đáy w×d, cao h, sống mái dài r (0..1 của w), đầu đao vểnh up. Sọc ngói bằng màu đỉnh.
export function roofGeo(w, d, h, { r = 0.55, up = 0.12, color = C.roofGold, dark = 0.72, m = 26, n = 7, gable = 0, base = 0.35 } = {}) {
  const P = [], N = [], c1 = new THREE.Color(color), c2 = c1.clone().multiplyScalar(dark);
  const pt = (side, f, s) => {   // f: 0..1 dọc cạnh, s: 0 mép..1 nóc
    const hw = w / 2 * (1 - s) + w * r / 2 * s, hd = d / 2 * (1 - s), k = Math.abs(2 * f - 1), lift = up * h * k ** 4 * (1 - s) ** 2, y = h * (0.45 * s + 0.55 * s * s) + lift;
    const e = 2 * f - 1;
    return side === 0 ? [e * hw, y, hd] : side === 1 ? [hw, y, -e * hd] : side === 2 ? [-e * hw, y, -hd] : [-hw, y, e * hd];
  };
  const quad = (a, b, c, e, col) => { P.push(...a, ...b, ...c, ...a, ...c, ...e); for (let i = 0; i < 6; i++) N.push(col.r, col.g, col.b); };
  for (let side = 0; side < 4; side++) { const M = side % 2 ? Math.max(4, Math.round(m * d / w)) : m;
    for (let i = 0; i < M; i++) for (let j = 0; j < n; j++) quad(pt(side, i / M, j / n), pt(side, (i + 1) / M, j / n), pt(side, (i + 1) / M, (j + 1) / n), pt(side, i / M, (j + 1) / n), i % 2 ? c1 : c2);
    for (let i = 0; i < M; i++) { const a = pt(side, i / M, 0), b = pt(side, (i + 1) / M, 0); quad([a[0], a[1] - base, a[2]], [b[0], b[1] - base, b[2]], b, a, c2);   // viền mái
      quad([0, base, 0], [b[0], b[1] - base, b[2]], [a[0], a[1] - base, a[2]], [0, base, 0], c2); } }   // mặt dưới
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(N, 3)); g.computeVertexNormals();
  return g;
}
// Địa hình lưới: y = f(x, z), màu = col(x, z, y) (THREE.Color hoặc số)
export function landGeo(w, d, nx, nz, f, col, cx = 0, cz = 0) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = g.attributes.position, A = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = f(x, z); p.setY(i, y); c.set(col(x, z, y)); A.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(A, 3)); g.computeVertexNormals();
  return g;
}
export const VC = { opts: { vertexColors: true, roughness: 0.95 }, cap: null };

// Khối dệt qua nhiều vòng điểm (mỗi vòng cùng số điểm [x,y,z]), bịt hai đầu. Thân tàu, tượng, trụ cong.
export function loft(rings, { cap = true, flip = false } = {}) {
  const n = rings[0].length, P = rings.flat(2), I = [], q = (a, b, c) => (flip ? I.push(a, c, b) : I.push(a, b, c));
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n + i, b = r * n + j, c = a + n, d = b + n; q(a, b, d); q(a, d, c); }
  if (cap) for (const [r, s] of [[0, 1], [rings.length - 1, 0]]) { const c = P.length / 3, m = [0, 0, 0]; rings[r].forEach(p => p.forEach((v, k) => { m[k] += v / n; })); P.push(...m); for (let i = 0; i < n; i++) { const j = (i + 1) % n; s ? q(c, r * n + j, r * n + i) : q(c, r * n + i, r * n + j); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals();
  return g;
}
export const oval = (y, rx, rz, cx = 0, cz = 0, n = 28, pow = 1) => Array.from({ length: n }, (_, i) => { const a = -i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [cx + Math.sign(c) * Math.abs(c) ** pow * rx, y, cz + Math.sign(s) * Math.abs(s) ** pow * rz]; });
// Mặt cong theo toạ độ cực: r(θ) bán kính mép, y(f, θ) với f = 0 tâm..1 mép; col(f, θ)
export function polar(nr, nt, rad, y, col, { f0 = 0, th = 0 } = {}) {
  const P = [], N = [], c = new THREE.Color(), pt = (i, j) => { const f = f0 + (1 - f0) * i / nr, t = j / nt * Math.PI * 2, r = rad(t) * f; return [Math.cos(t) * r, y(f, t), Math.sin(t) * r]; };
  for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) { const a = pt(i, j), b = pt(i, j + 1), d = pt(i + 1, j), e = pt(i + 1, j + 1); P.push(...a, ...b, ...e, ...a, ...e, ...d); if (th) { const u = q => [q[0], q[1] - th, q[2]]; P.push(...u(a), ...u(e), ...u(b), ...u(a), ...u(d), ...u(e)); } c.set(col ? col(f0 + (1 - f0) * (i + 0.5) / nr, (j + 0.5) / nt * Math.PI * 2, i, j) : 0xffffff); for (let k = 0; k < (th ? 12 : 6); k++) N.push(c.r, c.g, c.b); }
  if (th) for (let j = 0; j < nt; j++) for (const [i, s] of f0 ? [[0, 1], [nr, 0]] : [[nr, 0]]) { const a = pt(i, j), b = pt(i, j + 1), a2 = [a[0], a[1] - th, a[2]], b2 = [b[0], b[1] - th, b[2]]; P.push(...(s ? [a, a2, b2, a, b2, b] : [a, b2, a2, a, b, b2]).flat()); c.set(0xdddddd); for (let k = 0; k < 6; k++) N.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(N, 3)); g.computeVertexNormals();
  return g;
}
// chữ nhật bo góc / elip siêu bậc: bán kính theo góc
export const superR = (a, b, n = 4) => t => 1 / (Math.abs(Math.cos(t) / a) ** n + Math.abs(Math.sin(t) / b) ** n) ** (1 / n);
