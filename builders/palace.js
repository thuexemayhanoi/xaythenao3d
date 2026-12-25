// Kiến trúc gỗ Đông Á. kind: 'forbidden' (Tử Cấm Thành: trục trung tâm, điện Thái Hòa 64 × 37 m trên nền ba bậc cẩm thạch, tường, hào, 4 góc lầu),
// 'himeji' (Lâu đài Himeji 1601–1609: nền đá cong ~15 m, tháp chính 6 tầng ngoài + tầng hầm, ~46 m tính từ chân nền đá; 3 tháp nhỏ; 2 cột trụ xuyên tầng).
// Bố cục rút gọn. Nguồn: XTN59, XTN67 trong bảng nguồn.
import { THREE, assemble, S, C, roofGeo, VC } from '../kit/build.js';

// một tòa điện: nền, cột đỏ, tường, đấu củng, mái (1 hoặc 2 tầng mái)
function hall(K, x, y, z, W, D, H, t, { double = false, ry = 0, bays = 9, roof = C.roofGold, col = C.redCol, wall = C.redWall, r = 0.55 } = {}) {
  const L = (a, b) => [t[0] + (t[1] - t[0]) * a, t[0] + (t[1] - t[0]) * b], c = Math.cos(ry), s = Math.sin(ry), at = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c];
  const B = (px, yy, pz, sx, sy, sz, cc, tt, ex = {}) => { const [X, Z] = at(px, pz); K.box(X, y + yy, Z, sx, sy, sz, cc, tt, { ry, ...ex }); };
  B(0, 0, 0, W + 3, 1, D + 3, 0xf0ede4, L(0, 0.12));
  const rows = [-0.5, -0.28, 0.28, 0.5];
  for (let i = 0; i <= bays; i++) for (const f of rows) { const [X, Z] = at((i / bays - 0.5) * (W - 2), f * (D - 2)); K.tube(X, y + 1, Z, Math.max(0.5, H * 0.085), H, Math.max(0.5, H * 0.085), col, L(0.12 + 0.2 * i / bays, 0.2 + 0.2 * i / bays), { quiet: true }); }
  for (const f of rows) B(0, 1 + H * 0.9, f * (D - 2), W - 1, H * 0.1, 0.7, 0x2f7f8f, L(0.38, 0.45));
  for (let i = 0; i <= bays; i++) B((i / bays - 0.5) * (W - 2), 1 + H * 0.82, 0, 0.5, H * 0.09, D - 2, 0x2f8f5f, L(0.4, 0.46), { quiet: true });
  B(0, 1, -0.28 * D, W - 3, H * 0.92, 0.7, wall, L(0.82, 0.9)); for (const e of [-1, 1]) B(e * (W / 2 - 1.2), 1, 0, 0.7, H * 0.92, D * 0.6, wall, L(0.82, 0.9));
  for (let i = 0; i < bays; i++) { const px = ((i + 0.5) / bays - 0.5) * (W - 2); B(px, 1, 0.28 * D, (W - 2) / bays * 0.82, H * 0.86, 0.35, 0x8e2f22, L(0.86, 0.94), { quiet: true }); B(px, 1 + H * 0.35, 0.28 * D + 0.22, (W - 2) / bays * 0.62, H * 0.42, 0.12, 0xd9a441, L(0.92, 0.98), { quiet: true }); }
  const nd = Math.round(W / 2.2); for (let i = 0; i < nd; i++) for (const e of [-1, 1]) B((i / (nd - 1) - 0.5) * W, 1 + H, e * D / 2, 0.8, H * 0.1, 1.6, i % 2 ? 0x2f7f8f : 0x3b9c6b, L(0.45, 0.52), { quiet: true });
  const put = (w, d, h, yy, tt, o) => { const m = K.mesh(roofGeo(w, d, h, { color: roof, ...o }), 0xffffff, tt, { ...VC, opts: { vertexColors: true, roughness: 0.55 }, mode: 'pop', at: [x, y + yy, z] }); m.rotation.y = ry; return m; };
  const y1 = 1 + H * 1.1, rh = D * 0.33;
  // khung vì kèo gỗ thấy trước khi lợp
  for (let i = 0; i <= bays; i += 2) for (let k = 0; k < 3; k++) B((i / bays - 0.5) * W * 0.7, y1 + (double ? H * 0.45 : 0) + k * rh * 0.3, 0, 0.5, 0.5, D * (0.8 - k * 0.27), C.wood, L(0.52 + k * 0.03, 0.56 + k * 0.03), { quiet: true });
  if (double) { put(W * 1.13, D * 1.2, rh * 0.75, y1, L(0.6, 0.7), { r: 0.8, up: 0.16 }); B(0, y1 + rh * 0.3, 0, W * 0.84, H * 0.42, D * 0.72, col, L(0.52, 0.58)); put(W * 0.98, D * 0.96, rh, y1 + H * 0.52, L(0.7, 0.8), { r, up: 0.14 }); }
  else put(W * 1.12, D * 1.24, rh, y1, L(0.6, 0.8), { r, up: 0.15 });
  const ty = y1 + (double ? H * 0.52 : 0) + rh, rw = (double ? W * 0.98 : W * 1.12) * r; B(0, ty - 0.35, 0, rw, H * 0.13, H * 0.1, 0xd68f1c, L(0.8, 0.84)); for (const e of [-1, 1]) B(e * rw / 2, ty - 0.35, 0, H * 0.1, H * 0.33, H * 0.18, 0xd68f1c, L(0.82, 0.86));
}
function forbidden(K) {
  const w = K.w, LX = 250, LZ = 330;
  K.box(0, 0, 0, LX * 2, 0.4, LZ * 2, 0xb9b3a5, w('plan', 0, 0.5));
  for (const [x, z, sx, sz] of [[0, LZ + 28, LX * 2 + 100, 36], [0, -LZ - 28, LX * 2 + 100, 36], [LX + 28, 0, 36, LZ * 2 + 20], [-LX - 28, 0, 36, LZ * 2 + 20]]) K.box(x, 0, z, sx, 0.3, sz, C.water, w('moat'), { jitter: 0 });
  K.ringBlocks(0, 0.4, 0, LX * 2, LZ * 2, 10, 8, 18, C.redWall, w('wall'), { jitter: 0.05, lift: 6 }); K.ringBlocks(0, 10.4, 0, LX * 2 + 1, LZ * 2 + 1, 1.6, 9, 40, C.roofGold, w('wall', 0.7, 1), { jitter: 0.05 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { K.box(x * (LX - 4), 0.4, z * (LZ - 4), 18, 11.5, 18, C.redWall, w('wall', 0.4, 0.7)); hall(K, x * (LX - 4), 11.9, z * (LZ - 4), 13, 13, 6, w('side', 0, 0.5), { double: true, bays: 3, r: 0.2 }); }
  // nền ba bậc cẩm thạch hình chữ 土
  const T = [[120, 236, 2.7], [108, 224, 2.7], [96, 212, 2.7]]; T.forEach(([a, b, h], i) => { K.box(0, 0.4 + i * 2.7, -10, a, h, b, 0xf2efe7, w('terrace', i / 3, i / 3 + 0.25)); K.box(0, 0.4 + i * 2.7, 74, a * 1.18, h, 80 - i * 10, 0xf2efe7, w('terrace', i / 3, i / 3 + 0.25));
    const n = 40; for (let k = 0; k < n; k++) for (const e of [-1, 1]) { K.box(e * (a * 1.18 / 2 - 0.4), 3.1 + i * 2.7, 74 + (k / n - 0.5) * (80 - i * 10), 0.6, 1.5, 0.6, C.white, w('terrace', i / 3 + 0.25, i / 3 + 0.33), { quiet: true }); K.box((k / n - 0.5) * a * 1.18, 3.1 + i * 2.7, 74 + (40 - i * 5) - 0.4, 0.6, 1.5, 0.6, C.white, w('terrace', i / 3 + 0.25, i / 3 + 0.33), { quiet: true }); } });
  for (let i = 0; i < 12; i++) for (const x of [-15, 0, 15]) K.box(x, 0.4, 122 - i * 1.6, x ? 8 : 12, (i + 1) * 0.67, 1.7, x ? 0xe9e5da : 0xcfc9ba, w('terrace', 0.85, 1), { quiet: true });
  hall(K, 0, 8.5, 66, 64, 37, 12.5, w('main', 0, 0.55), { double: true, bays: 11 });
  hall(K, 0, 8.5, 2, 26, 26, 9, w('main', 0.4, 0.75), { bays: 5, r: 0.12 });
  hall(K, 0, 8.5, -72, 50, 26, 11, w('main', 0.55, 1), { double: true, bays: 9 });
  hall(K, 0, 0.4, 178, 58, 24, 10, w('gate', 0.3, 0.8), { double: true, bays: 9 });   // Thái Hòa môn
  // Ngọ Môn hình chữ U
  for (const [x, z, sx, sz] of [[0, LZ - 6, 126, 30], [-52, LZ + 32, 24, 74], [52, LZ + 32, 24, 74]]) K.box(x, 0.4, z, sx, 13, sz, C.redWall, w('gate', 0, 0.3));
  for (const x of [-18, 0, 18]) K.box(x, 0.4, LZ + 9.1, 6, 8, 0.5, 0x3a2620, w('gate', 0.3, 0.35)); hall(K, 0, 13.4, LZ - 6, 60, 24, 10, w('gate', 0.3, 0.9), { double: true, bays: 9 }); for (const [x, z] of [[-52, LZ + 60], [52, LZ + 60], [-52, LZ + 2], [52, LZ + 2]]) hall(K, x, 13.4, z, 17, 17, 6, w('gate', 0.4, 1), { double: true, bays: 3, r: 0.1 });
  // sông Kim Thủy và năm cầu
  for (let i = 0; i < 30; i++) { const x = -145 + i * 10; K.box(x, 0.35, 246 - Math.cos(x / 95) * 16, 10.6, 0.18, 8, C.water, w('gate', 0.8, 0.9), { quiet: true, jitter: 0 }); } for (const x of [-26, -13, 0, 13, 26]) K.box(x, 0.4, 246 - Math.cos(x / 95) * 16, x ? 5 : 7, 1.4, 14, 0xf2efe7, w('gate', 0.85, 0.95));
  // hậu cung và dãy nhà nhỏ hai bên
  for (const [z, W, D, H] of [[-150, 40, 20, 8], [-180, 18, 18, 6], [-208, 40, 18, 8], [-262, 36, 16, 7]]) hall(K, 0, 2.4, z, W, D, H, w('main', 0.7, 1), { double: z === -150, bays: 7, r: z === -180 ? 0.12 : 0.55 }); K.box(0, 0.4, -180, 62, 2, 90, 0xeeeae0, w('terrace', 0.6, 1));
  K.def('sroof', roofGeo(1, 1, 1, { color: C.roofGold, m: 8, n: 4, r: 0.72, base: 0.05 }), { cap: null, matOpts: { vertexColors: true } });
  const small = (x, z, W, D, ry, t) => { K.box(x, 0.4, z, W, 5, D, 0xa8382b, t, { ry, quiet: true }); K.sroof(x, 5.4, z, W * 1.14, D * 0.42, D * 1.35, 0xffffff, [t[1], t[1] + 0.01], { ry, mode: 'pop', quiet: true, jitter: 0.1 }); };
  for (const e of [-1, 1]) { for (let i = 0; i < 11; i++) small(e * 112, 150 - i * 25, 24, 10, Math.PI / 2, w('side', i / 14, i / 14 + 0.15)); for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { const x = e * (136 + i * 19), z = 290 - j * 51 + (i % 2) * 9, q = K.rand(); small(x, z, 13 + q * 4, 8, i % 3 ? 0 : Math.PI / 2, w('side', 0.2 + j / 18, 0.28 + j / 18)); K.box(x, 0.4, z + 21, 15, 3, 0.8, C.redWall, w('side', 0.2 + j / 18, 0.28 + j / 18), { quiet: true }); } for (let j = 0; j < 7; j++) small(e * 60, -140 - j * 26, 20, 10, 0, w('side', 0.5 + j / 20, 0.6 + j / 20)); }
  for (const e of [-1, 1]) for (let i = 0; i < 26; i++) K.tree(e * (LX + 62 + K.rand() * 40), 0, -LZ + i * 26, 11);
}
function himeji(K) {
  const w = K.w, G = 0x59636d, wh = 0xf6f5f0, st = 0xb3aa9a;
  const ishi = (x, z, W, D, H, y0, t) => {   // nền đá cong (quạt)
    const n = Math.round(H / 1.25); for (let i = 0; i < n; i++) { const f = i / n, o = 6.5 * (1 - f) ** 2; const a = t[0] + (t[1] - t[0]) * f; K.box(x, y0 + i * H / n, z, W + 2 * o - 1.4, H / n, D + 2 * o - 1.4, 0x9c7b58, [a, a + (t[1] - t[0]) / n]); K.ringBlocks(x, y0 + i * H / n, z, W + 2 * o, D + 2 * o, H / n, 1.2, 2.1, st, [a, a + (t[1] - t[0]) / n], { jitter: 0.3, lift: 3 }); } };
  K.mesh(new THREE.CylinderGeometry(92, 135, 16, 48).translate(0, 8, 0), 0x79a656, [0, 0], { cap: 0x9a6b43 });
  const y0 = 16; ishi(0, 0, 30, 24, 14.8, y0, w('stone'));
  const F = [[29, 23, 5.2], [27, 21, 4.8], [23, 17.5, 5], [19, 14.5, 4.6], [14.5, 11, 5.4]]; let y = y0 + 14.8; const base = y;
  // hai cột trụ xuyên tầng
  for (const x of [-4.6, 4.6]) K.taper(x, y0 + 13.8, 0, 1.3, 25.6, 1.3, 0xb5834a, w('frame', x < 0 ? 0 : 0.1, x < 0 ? 0.2 : 0.3), { mode: 'drop', lift: 14 });
  F.forEach(([W, D, h], i) => {
    const a = i / F.length, b = (i + 1) / F.length;
    for (let k = 0; k <= 6; k++) for (const f of [-0.5, -0.17, 0.17, 0.5]) K.box((k / 6 - 0.5) * (W - 1), y, f * (D - 1), 0.5, h, 0.5, C.wood, w('frame', 0.2 + a * 0.75, 0.25 + a * 0.75), { quiet: true });
    K.box(0, y - 0.15, 0, W, 0.35, D, 0xc79a62, w('frame', 0.18 + a * 0.75, 0.22 + a * 0.75));
    for (const [px, pz, sx, sz] of [[0, D / 2, W, 0.5], [0, -D / 2, W, 0.5], [W / 2, 0, 0.5, D], [-W / 2, 0, 0.5, D]]) K.box(px, y, pz, sx, h + 0.4, sz, wh, w('wall', a, b));
    const nW = Math.round(W / 3.2), nD = Math.round(D / 3.2); for (let k = 0; k < nW; k++) for (const e of [-1, 1]) K.box(((k + 0.5) / nW - 0.5) * W, y + h * 0.4, e * (D / 2 + 0.22), 1.3, h * 0.33, 0.3, 0x6c5a46, w('wall', b - 0.03, b), { quiet: true }); for (let k = 0; k < nD; k++) for (const e of [-1, 1]) K.box(e * (W / 2 + 0.22), y + h * 0.4, ((k + 0.5) / nD - 0.5) * D, 0.3, h * 0.33, 1.3, 0x6c5a46, w('wall', b - 0.03, b), { quiet: true });
    const top = i === 4, rw = top ? W + 5 : W + 6, rd = top ? D + 5 : D + 6, rh = top ? 5.6 : 2.9, nx = F[i + 1];
    K.mesh(roofGeo(rw, rd, top ? rh : rh * 1.75, { color: G, dark: 0.82, up: 0.16, r: top ? 0.62 : 0.72, base: 0.25 }), 0xffffff, w('roof', a, b), { ...VC, mode: 'pop', at: [0, y + h + 0.2, 0] });
    // đầu hồi tam giác (chidori) và cong (karahafu)
    if (!top) for (const e of [-1, 1]) { const s = i % 2 ? 7 : 9; const g = new THREE.ExtrudeGeometry(new THREE.Shape([[-s / 2, 0], [s / 2, 0], [s * 0.2, s * 0.3], [0, s * 0.48], [-s * 0.2, s * 0.3]].map(q => new THREE.Vector2(...q))), { depth: 3.4, bevelEnabled: false }); const xs = i === 0 ? [-6.5, 6.5] : [0];
      for (const x of xs) { K.mesh(g.clone().scale(1, 1, e), G, w('roof', b - 0.05, b), { mode: 'pop', cap: null, opts: { side: THREE.DoubleSide }, at: [x, y + h + 0.7, e * (rd / 2 - 3.6)] }); K.box(x, y + h + 0.8, e * (rd / 2 - 0.1), s * 0.42, s * 0.24, 0.24, wh, w('roof', b - 0.03, b)); } }
    y += h + (top ? 0 : 1.5);
  });
  for (const e of [-1, 1]) { K.box(e * 5.9, y + 5.5, 0, 0.6, 2, 0.9, 0x3d454d, w('roof', 0.97, 1), { rz: e * 0.35 }); }
  // ba tháp nhỏ, hành lang nối, tường thành và cổng
  const small = (x, z, W, D, n, H0, t) => { ishi(x, z, W, D, H0, y0, [t[0], t[0] + (t[1] - t[0]) * 0.3]); let yy = y0 + H0; for (let i = 0; i < n; i++) { const s = 1 - i * 0.2, a = 0.3 + 0.7 * i / n, L = [t[0] + (t[1] - t[0]) * a, t[0] + (t[1] - t[0]) * (a + 0.6 / n)]; K.box(x, yy, z, W * s, 4.4, D * s, wh, L); for (let k = 0; k < 3; k++) for (const e of [-1, 1]) K.box(x + (k - 1) * W * s * 0.28, yy + 1.7, z + e * D * s / 2, 1, 1.4, 0.3, 0x6c5a46, L, { quiet: true }); K.mesh(roofGeo(W * s + 4, D * s + 4, i === n - 1 ? 4.2 : 3.6, { color: G, dark: 0.82, up: 0.18, r: 0.55, m: 14, n: 5, base: 0.2 }), 0xffffff, [L[1], L[1] + 0.02], { ...VC, mode: 'pop', at: [x, yy + 4.4, z] }); yy += 5.6; } };
  small(-31, 3, 12, 11, 3, 9, w('small', 0, 0.6)); small(-31, -26, 13, 12, 3, 9, w('small', 0.2, 0.8)); small(2, -30, 12, 11, 3, 9, w('small', 0.4, 1));
  for (const [x, z, sx, sz] of [[-19, 2, 14, 7], [-31, -12, 7, 18], [-15, -28, 24, 7], [3, -18, 7, 14]]) { K.box(x, y0, z, sx, 9, sz, 0xa79d8c, w('small', 0.5, 0.7)); K.box(x, y0 + 9, z, sx, 4.4, sz, wh, w('small', 0.7, 0.85)); K.mesh(roofGeo(sx + 3, sz + 3, 2.6, { color: G, dark: 0.82, r: 0.6, m: 12, n: 4, base: 0.2 }), 0xffffff, w('small', 0.85, 0.95), { ...VC, mode: 'pop', at: [x, y0 + 13.4, z] }); }
  const pts = [[-70, 48], [-20, 66], [40, 62], [74, 26], [72, -30], [30, -66], [-40, -66], [-78, -20]];
  K.def('wroof', roofGeo(1, 1, 1, { color: G, dark: 0.82, m: 10, n: 3, r: 0.95, up: 0, base: 0.05 }), { cap: null, matOpts: { vertexColors: true } });
  pts.forEach((p, i) => { const q = pts[(i + 1) % 8], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ry = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, t = w('garden', i / 10, i / 10 + 0.12); K.box(mx, 10, mz, L, 9, 3.4, st, t, { ry }); K.box(mx, 19, mz, L, 3, 1.2, wh, t, { ry }); K.wroof(mx, 22, mz, L, 1.2, 3.4, 0xffffff, [t[1], t[1] + 0.02], { ry, mode: 'pop' });
    K.box(p[0], 10, p[1], 11, 9.5, 11, st, t, { ry }); K.box(p[0], 19.5, p[1], 9, 5.4, 9, wh, t, { ry }); K.sroof(p[0], 24.9, p[1], 13, 4.2, 13, 0xffffff, [t[1], t[1] + 0.02], { ry, mode: 'pop' }); });
  for (let i = 0; i < 90; i++) { const a = K.rand() * 6.28, r = 45 + K.rand() * 75, x = Math.cos(a) * r, z = Math.sin(a) * r; K.tree(x, r < 92 ? 16 : Math.max(0, 16 - (r - 92) * 0.37), z, 6 + K.rand() * 4, w('garden', 0.6, 1), i % 3 ? 'sakura' : 'round'); }
  K.trees(130, 150, 300, 10);
}
const KIND = {
  forbidden: { draw: forbidden, radius: 330, topY: 46, stages: S(['plan', 'San nền, vạch trục', 0, 0.06], ['moat', 'Đào hào', 0.04, 0.12], ['terrace', 'Nền ba bậc cẩm thạch', 0.1, 0.28], ['wall', 'Tường thành', 0.16, 0.36], ['main', 'Ba điện lớn trên trục', 0.28, 0.66], ['gate', 'Ngọ Môn và Thái Hòa Môn', 0.45, 0.78], ['side', 'Dãy nhà hai bên', 0.6, 1]),
    views: { hall: { preset: 'orbit', center: [0, 20, 66], radius: 105, height: 22, startDeg: 14, sweep: 30, fov: 40 }, court: { preset: 'dolly', from: [22, 14, 158], to: [10, 17, 140], target: [0, 24, 66], fov: 46 }, hallCut: { preset: 'sectionCut', axis: 'z', cutFrom: 84.4, cutTo: 66, center: [0, 22, 66], radius: 95, height: 12, startDeg: -14, sweep: 18, fov: 42 }, gateV: { preset: 'orbit', center: [0, 18, 330], radius: 170, height: 30, startDeg: -20, sweep: 35, fov: 42 }, axis: { preset: 'dolly', from: [0, 120, 560], to: [0, 80, 380], target: [0, 10, 0], fov: 44 }, corner: { preset: 'orbit', center: [246, 16, 326], radius: 85, height: 14, startDeg: 30, sweep: 40, fov: 40 } } },
  himeji: { draw: K => { K.def('sroof', roofGeo(1, 1, 1, { color: 0x59636d, dark: 0.82, m: 10, n: 5, r: 0.3, up: 0.2, base: 0.05 }), { cap: null, matOpts: { vertexColors: true } }); himeji(K); }, radius: 78, topY: 66, center: [-6, 0], stages: S(['stone', 'Xếp nền đá cong', 0, 0.25], ['frame', 'Khung gỗ và hai cột trụ xuyên tầng', 0.25, 0.55], ['wall', 'Tường trát vữa trắng', 0.45, 0.7], ['roof', 'Mái ngói từng tầng', 0.5, 0.8], ['small', 'Ba tháp nhỏ', 0.7, 0.9], ['garden', 'Tường thành và vườn', 0.8, 1]),
    views: { keep: { preset: 'orbit', center: [0, 44, 0], radius: 72, height: 10, startDeg: 25, sweep: 40, fov: 42 }, keepCut: { preset: 'sectionCut', axis: 'z', cutFrom: 20, cutTo: 0, center: [0, 42, 0], radius: 68, height: 6, startDeg: -14, sweep: 18, fov: 42 }, roofTop: { preset: 'orbit', center: [0, 58, 0], radius: 36, height: 12, startDeg: 60, sweep: 50, fov: 42 } } },
};
export default function palace({ kind = 'forbidden' } = {}) { const { draw, ...o } = KIND[kind]; return assemble(o, draw); }
