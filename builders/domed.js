// Công trình mái vòm lớn. kind: 'hagia' (Hagia Sophia 532–537: 4 trụ, 4 vòm cuốn, vòm tam giác cầu, vòm Ø ~32 m; vòm đầu sập năm 558, vòm mới cao hơn 6,25 m,
// trong lòng cao 55,6 m), 'taj' (Taj Mahal: bệ 95 × 95 m, thân ~57 m, đỉnh ~73 m, 4 tháp ~43 m). Nguồn: XTN58, XTN60 trong bảng nguồn.
import { THREE, assemble, S, C, win, smooth } from '../kit/build.js';

function hagia(K) {
  const w = K.w, br = 0xd98e6c, st = 0xe8d8bd, pk = 0xe3a48b, lead = 0x8d99a3, R = 16.3, P = 18.5, yA = 41;
  K.box(0, 0, 0, 110, 1.2, 100, 0xcfc4ae, w('base'));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {   // bốn trụ chính và trụ ốp ngoài
    for (let i = 0; i < 12; i++) K.box(x * P, 1.2 + i * 1.95, z * P, 7.6, 1.95, 9, i % 2 ? st : 0xd9c6a4, w('piers', i / 12, (i + 1) / 12), { mode: 'drop', lift: 6 });
    K.box(x * P, 1.2, z * 33, 7.6, 35, 8.5, pk, w('buttress'));
    K.box(x * P, 28, z * 25, 6, 10, 9, pk, w('buttress', 0.5, 1));
  }
  // tường, gian bên và hàng cột
  for (const z of [-1, 1]) {
    K.box(0, 1.2, z * 36, 74, 22, 2, br, w('walls')); K.box(0, 22, z * 27.5, 72, 1.2, 19, lead, w('walls', 0.8, 1));
    for (let i = 0; i < 9; i++) { K.box(-32 + i * 8, 6, z * 37.1, 3, 6, 0.4, 0x47606e, w('walls', 0.9, 1)); K.box(-32 + i * 8, 15, z * 37.1, 3, 4.5, 0.4, 0x47606e, w('walls', 0.9, 1)); }
    for (let i = 0; i < 6; i++) { K.cyl(-12.5 + i * 5, 1.2, z * 16.4, 1.5, 11, 1.5, 0x4f8a68, w('walls', 0.2, 0.5)); }
    K.box(0, 12.2, z * 16.4, 30, 1.6, 2.4, C.white, w('walls', 0.5, 0.6));
    for (let i = 0; i < 7; i++) K.cyl(-13 + i * 4.3, 13.8, z * 16.4, 1.1, 8, 1.1, 0x9c5a5a, w('walls', 0.6, 0.75));
    K.box(0, 21.8, z * 16.4, 30, 3, 1.6, st, w('walls', 0.75, 0.9));
    // tường nhĩ dưới vòm cuốn nam, bắc
    K.mesh(K.prism([[-15, 0], [15, 0], [14, 7], [10.5, 12.2], [5, 15.6], [0, 16.4], [-5, 15.6], [-10.5, 12.2], [-14, 7]], 1.4), pk, w('arches', 0.6, 1), { at: [0, 24.6, z * 16.4], cap: C.cut });
    for (const [n, y, dx] of [[7, 27, 3.7], [5, 33, 3.7]]) for (let i = 0; i < n; i++) K.box((i - (n - 1) / 2) * dx, y, z * 17.2, 1.7, 3.8, 0.5, 0x47606e, w('arches', 0.95, 1));
  }
  for (const x of [-1, 1]) { K.box(x * 38, 1.2, 0, 2, 20, 74, br, w('walls')); }
  K.box(-46, 1.2, 0, 14, 15, 70, br, w('walls', 0.3, 0.8)); K.box(-46, 16.2, 0, 15, 1, 71, lead, w('walls', 0.8, 1));
  for (let i = 0; i < 9; i++) K.box(-53.1, 2, -28 + i * 7, 0.4, 7, 3, 0x6d4630, w('walls', 0.9, 1));
  // bốn vòm cuốn + giàn đỡ gỗ
  for (const [x, z, ry] of [[0, P - 1.5, 0], [0, -P + 1.5, 0], [P - 1.5, 0, Math.PI / 2], [-P + 1.5, 0, Math.PI / 2]]) {
    K.arch([x, 24.6, z], 31, 15.6, 2.2, 5, st, w('arches', 0.1, 0.7), { ry, n: 17 });
    for (let i = 0; i < 5; i++) { const o = -10 + i * 5; K.box(x + (ry ? 0 : o), 24.6, z + (ry ? o : 0), 0.7, 13 - Math.abs(o) * 0.35, 0.7, C.wood, [w('arches')[0], w('arches', 0.3)[1]], { r0: w('arches', 0.85)[0], r1: w('arches', 0.95)[1], quiet: true }); }
  }
  // vòm tam giác cầu (pendentive): phần mặt cầu bán kính R√2 nằm giữa bốn vòm cuốn
  const RR = R * Math.SQRT2, tri = [];
  for (let q = 0; q < 4; q++) for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) {
    const f = (a, v) => { const th = q * Math.PI / 2 + a * Math.PI / 2, r = R * Math.SQRT2 + (R - R * Math.SQRT2) * v, k = (a - 0.5) * Math.PI / 2; let X = Math.cos(th) * r, Z = Math.sin(th) * r; const m = R; X = Math.max(-m, Math.min(m, X)); Z = Math.max(-m, Math.min(m, Z)); const d = X * X + Z * Z; return [X, 24.6 + Math.sqrt(Math.max(0, RR * RR - d)), Z]; };
    const a = f(i / 14, j / 10), b = f((i + 1) / 14, j / 10), c = f((i + 1) / 14, (j + 1) / 10), d = f(i / 14, (j + 1) / 10); tri.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); pg.computeVertexNormals();
  K.mesh(pg, 0xe6b422, w('pend'), { mode: 'fade', cap: null, opts: { side: THREE.DoubleSide, opacity: 0.999 } });
  K.mesh(K.lathe([[R, 0], [R + 2.6, 0], [R + 2.6, 2.4], [R, 2.4]], 48), st, w('pend', 0.7, 1), { at: [0, yA, 0] });
  // vòm thứ nhất (thấp, 532–558) rồi sập; vòm thứ hai cao hơn 6,25 m
  const dome = (h, y, col, t, r) => {
    const N = 40, pts = [], pi = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push([(R + 1) * Math.cos(a), h * Math.sin(a)]); } for (let i = 14; i >= 0; i--) { const a = i / 14 * Math.PI / 2; pi.push([R * Math.cos(a), (h - 0.9) * Math.sin(a)]); }
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; K.box(Math.cos(a) * (R + 1.1), y, Math.sin(a) * (R + 1.1), 1.5, 3.2, 1.2, st, t, { ry: -a, ...(r ? { r0: r[0], r1: r[1], out: 'shrink' } : {}), quiet: i % 8 }); }
    return K.mesh(K.lathe([...pts, ...pi], 56), col, [t[0], t[1]], { at: [0, y + 1.2, 0], r, mode: 'grow', cap: C.cut });
  };
  dome(9.4, yA + 2.4, 0xc9967a, w('dome1'), w('fall', 0.15, 0.5)); dome(15.6, yA + 2.4, lead, w('dome2'));
  const [f0, f1] = w('fall'), deb = [];
  for (let i = 0; i < 90; i++) { const a = K.rand() * 6.28, r = Math.sqrt(K.rand()) * R; deb.push(K.box(Math.cos(a) * r, yA + 8, Math.sin(a) * r, 1.6 + K.rand() * 1.6, 1, 1.6, [0xc9967a, st, br][i % 3], [f0, f0 + 1e-4], { mode: 'pop', ry: a, r0: w('dome2', 0.1)[0], r1: w('dome2', 0.3)[1], quiet: true })); }
  deb.forEach(d => { d.y0 = d.y; d.v = K.rand() * 0.25; });
  K.on(p => { const e = win(p, f0 + (f1 - f0) * 0.15, f1); deb.forEach(d => { const q = Math.min(1, Math.max(0, e * 1.5 - d.v)); d.y = Math.max(1.4, d.y0 - q * q * 44); d.rx = q * 5; d.rz = q * 3; }); });
  // bán vòm đông, tây và vòm nhỏ
  const half = (r, h) => { const g = new THREE.SphereGeometry(r, 28, 10, 0, Math.PI, 0, Math.PI / 2); g.scale(1, h / r, 1); return g; };
  for (const x of [-1, 1]) { const g = half(R + 0.6, 15.5).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2); K.mesh(g, lead, w('semi'), { at: [x * (P + 0.5), 25, 0], cap: null, opts: { side: THREE.DoubleSide } });
    for (const z of [-1, 1]) K.dome(x * 30, 21, z * 11, 13, 8, 13, lead, w('semi', 0.5, 1)); K.cyl(x * 30, 1.2, 0, 15, 20, 15, br, w('walls', 0.3, 1)); K.dome(x * 33, 21, 0, 14, 8, 14, lead, w('semi', 0.5, 1)); }
  for (const [x, z] of [[-50, 44], [-50, -44], [46, 44], [46, -44]]) { K.box(x, 0, z, 7, 14, 7, st, w('minaret', 0, 0.3)); K.cyl(x, 14, z, 4.6, 34, 4.6, C.white, w('minaret', 0.3, 0.8)); K.cyl(x, 40, z, 6.4, 1.2, 6.4, st, w('minaret', 0.7, 0.85)); K.cone(x, 48, z, 4.6, 14, 4.6, 0x5d6771, w('minaret', 0.8, 1)); }
  K.beam([0, 60.5, 0], [0, 66, 0], 0.5, C.gold, w('dome2', 0.95, 1));
  K.trees(110, 85, 190, 10);
}

function taj(K) {
  const w = K.w, M = 0xf7f3ec, M2 = 0xe6dfd2, red = 0xbf5b3f, B = 95, H = 7;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) K.cyl(-45 + i * 9, -9, -45 + j * 9, 3.6, 9, 3.6, 0x9b6b48, w('wells', (i + j) / 24, (i + j + 4) / 24), { quiet: (i * j) % 7 });
  K.box(0, 0, 0, 122, 1.4, 150, red, w('plinth', 0, 0.2));
  K.box(0, 1.4, 0, B, H - 1.4, B, 0xb4552f, w('plinth', 0.2, 0.7), { jitter: 0 }); K.ringBlocks(0, 1.4, 0, B + 1.2, B + 1.2, H - 1.4, 0.8, 4.4, M, w('plinth', 0.6, 1)); K.box(0, H, 0, B + 1.2, 0.35, B + 1.2, M, w('plinth', 0.95, 1));
  const y = H + 0.3, a = 28.5, c = 8, h = 23, oct = s => [[-a + c, -a], [a - c, -a], [a, -a + c], [a, a - c], [a - c, a], [-a + c, a], [-a, a - c], [-a, -a + c]].map(p => [p[0] * s, p[1] * s]);
  for (let i = 0; i < 8; i++) K.mesh(K.slab(oct(0.965), h / 8), 0xb4552f, w('tomb', i / 10, (i + 1) / 10), { at: [0, y + i * h / 8, 0], cap: 0xc8643c });
  for (let q = 0; q < 4; q++) {
    const cq = Math.cos(q * Math.PI / 2), sq = Math.sin(q * Math.PI / 2), at = (x, z) => [x * cq + z * sq, -x * sq + z * cq], ry = q * Math.PI / 2, T = w('tomb', 0.55, 1);
    const wall = (x, z, sx, yy, hh, sz, col, t = T, r2 = 0) => { const [X, Z] = at(x, z); K.box(X, yy, Z, sx, hh, sz, col, t, { ry: ry + r2 }); };
    const niche = (x, z, yy, s, hh, r2 = 0) => { const [X, Z] = at(x, z); K.mesh(K.prism([[-s / 2, 0], [s / 2, 0], [s / 2, hh * 0.6], [s * 0.32, hh * 0.84], [0, hh], [-s * 0.32, hh * 0.84], [-s / 2, hh * 0.6]], 0.5).rotateY(ry + r2), 0x9aa3ad, w('tomb', 0.9, 1), { at: [X, yy, Z], mode: 'pop', cap: null }); };
    wall(0, a - 0.2, 18, y, h + 4.6, 1.8, M); for (const e of [-1, 1]) { wall(e * 14.8, a - 0.5, 11.6, y, h, 1.2, M); niche(e * 14.8, a + 0.15, y + 1.2, 6.4, 8.6); niche(e * 14.8, a + 0.15, y + 12, 6.4, 8.6); K.tube(...at(e * 9.3, a + 0.6).flatMap((v, i) => i ? [y, v] : [v]), 0.9, h + 8, 0.9, M2, T); }
    K.mesh(K.prism([[-6, 0], [6, 0], [6, 11.5], [4.6, 15.5], [0, 19.6], [-4.6, 15.5], [-6, 11.5]], 0.6).rotateY(ry), 0x7d8792, w('tomb', 0.9, 1), { at: (([X, Z]) => [X, y + 0.6, Z])(at(0, a + 0.75)), mode: 'pop', cap: null });
    niche(0, a + 1.1, y + 0.6, 4.4, 8.4); wall(0, a + 0.95, 13.6, y + 21.6, 0.5, 0.3, 0x47606e, w('tomb', 0.95, 1)); for (const e of [-1, 1]) wall(e * 7.2, a + 0.85, 0.6, y, h - 1, 0.3, 0x5b6b62, w('tomb', 0.95, 1));
    const d = a - c / 2, [X, Z] = [(cq + sq) * d, (cq - sq) * d]; K.box(X, y, Z, c * 1.4, h, 1.1, M, T, { ry: ry + Math.PI / 4 }); niche(d + 0.3, d + 0.3, y + 1.2, 6, 8.6, Math.PI / 4); niche(d + 0.3, d + 0.3, y + 12, 6, 8.6, Math.PI / 4);
    // chhatri và tháp minaret
    const ch = (px, pz, yy, s, t) => { for (let k = 0; k < 8; k++) K.tube(px + Math.cos(k * 0.785) * s * 0.42, yy, pz + Math.sin(k * 0.785) * s * 0.42, s * 0.09, s * 0.55, s * 0.09, M, t, { quiet: true }); K.cyl(px, yy + s * 0.55, pz, s * 1.15, s * 0.07, s * 1.15, M2, t); K.bulb(px, yy + s * 0.6, pz, s * 0.9, s * 0.85, s * 0.9, M, t); };
    ch((cq + sq) * 14.5, (cq - sq) * 14.5, y + h, 8, w('dome', 0.6, 1));
    const mx = (cq + sq) * 44, mz = (cq - sq) * 44; for (let i = 0; i < 3; i++) { K.taper(mx, H + i * 11.5, mz, 6 - i * 0.7, 11.5, 6 - i * 0.7, M, w('minaret', i / 4, (i + 1) / 4)); K.cyl(mx, H + (i + 1) * 11.5, mz, 6.4 - i * 0.7, 0.8, 6.4 - i * 0.7, M2, w('minaret', (i + 1) / 4 - 0.02, (i + 1) / 4)); } ch(mx, mz, H + 35.3, 4.4, w('minaret', 0.8, 1));
  }
  K.mesh(K.slab(oct(0.99), 0.7), M2, w('tomb', 0.95, 1), { at: [0, y + h - 0.2, 0] });
  K.cyl(0, y + h, 0, 21, 7.5, 21, M, w('dome', 0, 0.3)); K.cyl(0, y + h + 6.7, 0, 21.8, 0.9, 21.8, 0x5b6b62, w('dome', 0.28, 0.3));
  const D = [[10, 0], [11.4, 2.5], [12, 6], [11.6, 9.5], [10, 13.4], [7.2, 17.2], [3.8, 20.2], [1.6, 22], [0.9, 23.4], [0, 23.4]];
  const inner = [[0, 20], [3, 18.6], [6.2, 15.8], [8.8, 12], [10.2, 8], [10.4, 4], [9.2, 0]];
  K.mesh(K.lathe([...D, ...inner], 56), M, w('dome', 0.3, 0.8), { at: [0, y + h + 7.5, 0], cap: 0xc8643c });
  K.mesh(K.lathe([[0, 0], [0.5, 0.3], [0.9, 1.4], [0.4, 2.4], [0.8, 3.4], [0.3, 4.4], [0.15, 8.5], [0, 9]], 12), C.gold, w('dome', 0.85, 1), { at: [0, y + h + 30.2, 0], cap: null });
  K.mesh(K.lathe([[0, 9], [6, 8], [9, 4.5], [9.8, 0], [9.2, 0], [8.4, 4.1], [5.6, 7.3], [0, 8.2]], 40), M2, w('dome', 0.1, 0.3), { at: [0, y + 17, 0], cap: C.cut });
  // hai tòa sa thạch đỏ hai bên và vườn
  for (const e of [-1, 1]) { const x = e * 125, t = w('garden', 0, 0.5); K.box(x, 1.4, 0, 28, 17, 58, red, t); for (const z of [-19, 0, 19]) { K.cyl(x, 18.4, z, 13, 3, 13, red, t); K.bulb(x, 21.4, z, 15 - Math.abs(z) / 7, 14, 15 - Math.abs(z) / 7, M, t); } for (const z of [-20, 0, 20]) K.box(x - e * 14.2, 1.4, z, 0.6, z ? 9 : 14, z ? 9 : 13, 0x7c3524, t); for (const z of [-29, 29]) for (const q of [-14, 14]) K.oct(x + q, 1.4, z, 4, 20, 4, red, t); }
  K.box(0, 0, 190, 300, 0.35, 230, 0x7fbf5c, w('garden', 0.2, 0.4)); K.box(0, 0.35, 190, 14, 0.25, 225, 0xe6d6b8, w('garden', 0.4, 0.5)); K.box(0, 0.35, 190, 290, 0.25, 14, 0xe6d6b8, w('garden', 0.4, 0.5)); K.box(0, 0.6, 190, 6.5, 0.12, 222, C.water, w('garden', 0.5, 0.6)); K.box(0, 0.6, 190, 22, 1.2, 22, M, w('garden', 0.5, 0.6)); K.box(0, 1.85, 190, 18, 0.1, 18, C.water, w('garden', 0.55, 0.6));
  for (const e of [-1, 1]) for (let i = 0; i < 22; i++) if (Math.abs(i - 10.5) > 1.6) K.tree(e * 9.5, 0.4, 84 + i * 10, 7, w('garden', 0.6 + i / 80, 0.7 + i / 80), 'cone');
  K.box(0, -0.2, -190, 1400, 0.35, 190, 0x5d9fc0, [0, 0]);
  K.trees(150, 170, 330, 11, 'round', (x, z) => z < -70 || (z > 60 && Math.abs(x) < 155));
}
const KIND = {
  hagia: { draw: hagia, radius: 62, topY: 64, stages: S(['base', 'Nền móng', 0, 0.04], ['piers', 'Bốn trụ chính', 0.04, 0.16], ['walls', 'Tường, cột và gian bên', 0.14, 0.3], ['arches', 'Bốn vòm cuốn', 0.28, 0.42], ['pend', 'Vòm tam giác cầu', 0.4, 0.5], ['dome1', 'Vòm thứ nhất (537)', 0.5, 0.58], ['semi', 'Bán vòm đông và tây', 0.5, 0.6], ['fall', 'Vòm sập (558)', 0.64, 0.72], ['dome2', 'Vòm mới cao hơn 6,25 m', 0.75, 0.85], ['buttress', 'Trụ ốp gia cố', 0.85, 0.92], ['minaret', 'Bốn tháp minaret', 0.92, 1]),
    views: { domeIn: { preset: 'sectionCut', axis: 'z', cutFrom: 40, cutTo: 0, center: [0, 32, 0], radius: 72, height: 6, startDeg: -10, sweep: 16, fov: 42 }, pend: { preset: 'orbit', center: [0, 38, 0], radius: 58, height: 22, startDeg: 30, sweep: 40, fov: 40 } } },
  taj: { draw: K => { K.def('bulb', K.lathe([[0.42, 0], [0.5, 0.2], [0.49, 0.38], [0.4, 0.56], [0.24, 0.72], [0.08, 0.82], [0.03, 0.9], [0.02, 1], [0, 1]], 24)); taj(K); }, radius: 80, topY: 73, stages: S(['wells', 'Giếng móng bên bờ sông', 0, 0.12], ['plinth', 'Bệ đá cao 7 m', 0.12, 0.28], ['tomb', 'Lõi gạch rồi ốp cẩm thạch', 0.28, 0.58], ['dome', 'Vòm hai lớp', 0.55, 0.76], ['minaret', 'Bốn tháp', 0.72, 0.88], ['garden', 'Vườn, hồ và hai tòa sa thạch', 0.84, 1]),
    views: { axis: { preset: 'dolly', from: [0, 5, 270], to: [0, 9, 170], target: [0, 32, 0], fov: 40 }, river: { preset: 'orbit', center: [0, 28, 0], radius: 190, height: 20, startDeg: 160, sweep: 40, fov: 40 }, domeCut: { preset: 'sectionCut', axis: 'z', cutFrom: 50, cutTo: 0, center: [0, 34, 0], radius: 120, height: 8, startDeg: -12, sweep: 16, fov: 40 } } },
};
export default function domed({ kind = 'taj' } = {}) { const { draw, ...o } = KIND[kind]; return assemble(o, draw); }
