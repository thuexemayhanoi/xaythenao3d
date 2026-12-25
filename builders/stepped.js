// Kim tự tháp và đền bậc thang. kind: 'castillo' (El Castillo, Chichen Itza: đáy 55,3 m, cao 24 m, có đền 30 m, 9 tầng, 4 cầu thang 91 bậc,
// bên trong có kim tự tháp cũ hơn), 'borobudur' (đáy 123 × 123 m, 6 tầng vuông + 3 tầng tròn, 72 tháp chuông quanh đỉnh, cao ~35 m),
// 'teotihuacan' (Kim tự tháp Mặt Trời: đáy ~225 m, cao 65,5 m, 5 tầng dốc, lõi đất và đá vụn). Nguồn: cột "Nguồn kịch bản" XTN56, XTN57, XTN61.
import { THREE, assemble, S, C } from '../kit/build.js';

function castillo(K) {
  const W = 55.3, H = 24, n = 9, h = H / n, w = K.w;
  K.box(0, 0, 0, 72, 0.4, 72, 0xcdbf9d, w('base'));
  // kim tự tháp cũ bên trong (thấy trong mặt cắt)
  for (let i = 0; i < 9; i++) K.box(0, 0.4 + i * 1.9, 0, 33 - i * 2.6, 1.9, 33 - i * 2.6, 0xc65f3c, w('inner', i / 9, (i + 1) / 9), { jitter: 0.03 });
  K.box(0, 17.5, 0, 8, 3.6, 6, 0xb14e30, w('inner', 0.95, 1));
  for (let i = 0; i < n; i++) {
    const s = W - i * 4.4, y = 0.4 + i * h, a = i / n, b = (i + 1) / n;
    K.box(0, y, 0, s - 2.4, h, s - 2.4, 0xb98d5c, w('tiers', a, (a + b) / 2), { jitter: 0.05 });
    K.ringBlocks(0, y, 0, s, s, h - 0.35, 1.3, 2.2, C.lime, w('tiers', (a + b) / 2 - 0.02, b));
    K.box(0, y + h - 0.35, 0, s + 0.5, 0.35, s + 0.5, 0xf4ead2, w('tiers', b - 0.02, b));
    // ô trang trí lõm trên mỗi tầng
    for (const q of [0, 1, 2, 3]) for (const e of [-1, 1]) for (let k = 0; k < 3; k++) {
      const o = e * (6.5 + (k + 0.5) * (s / 2 - 7) / 3), c = Math.cos(q * Math.PI / 2), t = Math.sin(q * Math.PI / 2);
      K.box(o * c + (s / 2 + 0.08) * t, y + 0.5, -o * t + (s / 2 + 0.08) * c, (s / 2 - 7) / 3 * 0.62, h - 1.4, 0.3, 0xd2bf95, w('tiers', b - 0.02, b), { ry: q * Math.PI / 2, quiet: true });
    }
  }
  const steps = 45, run = (W - (n - 1) * 4.4) / 2, z0 = W / 2 + 5.2;
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(q * Math.PI / 2), t = Math.sin(q * Math.PI / 2), at = (x, y, z, ...r) => K.box(x * c + z * t, y, -x * t + z * c, ...r);
    for (let i = 0; i < steps; i++) { const f = i / steps, z = z0 - f * (z0 - run + 0.5); at(0, 0.4, z - 1.2, 8.8, (i + 1) * H / steps, 2.6, i % 2 ? 0xe9dcb9 : 0xd9c79d, K.w('stairs', f * 0.8, f * 0.8 + 0.2), { ry: q * Math.PI / 2, quiet: i % 9 }); }
    const L = Math.hypot(z0 - run, H), ang = Math.atan2(H, z0 - run);
    for (const e of [-1, 1]) {
      K.box((e * 5.3) * c + ((z0 + run) / 2) * t, 0.9 + H / 2 - 0.5, -(e * 5.3) * t + ((z0 + run) / 2) * c, 1.5, 1.4, L, 0xf4ead2, w('stairs', 0.85, 1), { ry: q * Math.PI / 2, rx: ang, mode: 'pop' });
      if (q === 0) { at(e * 5.3, 0.4, z0 + 1.6, 1.8, 1.9, 3.6, 0xe6d5ac, w('stairs', 0.9, 1)); at(e * 5.3, 2, z0 + 2.6, 1.5, 1, 2.2, 0xcdb98a, w('stairs', 0.9, 1)); }
    }
  }
  const y = H + 0.4;
  for (const [x, z, sx, sz] of [[0, -4.6, 13, 1.4], [-5.8, 0, 1.4, 10], [5.8, 0, 1.4, 10], [-4.2, 4.6, 4.6, 1.4], [4.2, 4.6, 4.6, 1.4]]) K.box(x, y, z, sx, 4.2, sz, C.lime, w('temple', 0, 0.6));
  for (const x of [-1, 1]) K.cyl(x, y, 4.6, 0.9, 4.2, 0.9, 0xd9c79d, w('temple', 0.3, 0.6));
  K.box(0, y + 4.2, 0, 13.8, 1.6, 11.4, 0xf4ead2, w('temple', 0.6, 0.9));
  for (let i = 0; i < 9; i++) K.box(-6 + i * 1.5, y + 5.8, 5.2, 0.7, 0.9, 0.5, 0xd2bf95, w('temple', 0.9, 1));
  K.trees(120, 62, 190, 11);
}

const redent = (w, k) => { const a = w / 2, b = a - k, c = a - 2 * k; return [[-c, -a], [c, -a], [c, -b], [b, -b], [b, -c], [a, -c], [a, c], [b, c], [b, b], [c, b], [c, a], [-c, a], [-c, b], [-b, b], [-b, c], [-a, c], [-a, -c], [-b, -c], [-b, -b], [-c, -b]]; };
function borobudur(K) {
  const w = K.w, st = 0x8f8b84, st2 = 0x7b776f, lt = 0xa8a49b;
  K.mesh(new THREE.ConeGeometry(100, 22, 48, 1, true).translate(0, 4.4, 0), 0x7fae55, w('hill'), { cap: 0x9a6b43 });   // gò đất lõi
  K.def('stupa', K.lathe([[0.5, 0], [0.5, 0.12], [0.44, 0.16], [0.46, 0.3], [0.4, 0.5], [0.26, 0.64], [0.12, 0.7], [0.12, 0.78], [0.04, 0.82], [0.03, 1], [0, 1]], 16));
  K.def('lattice', K.lathe([[0.4, 0.1], [0.43, 0.3], [0.37, 0.5], [0.25, 0.62], [0.12, 0.68]], 14), { matOpts: { wireframe: false } });
  let y = 0;
  const T = [[123, 4, 0], [113, 4.6, 1], [99, 4, 2], [87, 3.6, 3], [75, 3.4, 4], [63, 3.2, 5]];
  T.forEach(([s, h, i]) => {
    const a = i / 6, b = (i + 1) / 6;
    K.mesh(K.slab(redent(s, 7), h), st, w('square', a, a + 0.1), { at: [0, y, 0], cap: 0xb38a5e });
    if (i) {
      const poly = redent(s, 7);
      poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 4.6)), ry = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
        const o = 0.6; K.box((p[0] + q[0]) / 2 * (1 - o / s), y + h, (p[1] + q[1]) / 2 * (1 - o / s), L, 1.7, 1, lt, w('square', a + 0.1, b), { ry, quiet: j });
        for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f;
          K.box(x * 0.997, y + h + 1.7, z * 0.997, 2, 1.7, 1.5, st2, w('square', a + 0.12, b), { ry, quiet: true }); K.stupa(x * 0.997, y + h + 3.4, z * 0.997, 1.5, 2, 1.5, lt, w('square', a + 0.13, b), { quiet: true });
          K.ball(x * 1.004, y + h + 2.45, z * 1.004, 0.8, 1.2, 0.8, 0xc9c4b8, w('square', a + 0.13, b), { quiet: true });
          K.box(x * 1.002, y + 0.9, z * 1.002, 3.4, h - 1.6, 0.5, i % 2 ? 0xb3aea3 : 0x9d988d, w('square', a + 0.1, b), { ry, quiet: true }); } });
    }
    y += h;
  });
  for (let q = 0; q < 4; q++) for (let i = 0; i < 22; i++) { const f = i / 22, r = 64 - f * 35, c = Math.cos(q * Math.PI / 2), t = Math.sin(q * Math.PI / 2); K.box(r * t, 0, r * c, 5, (i + 1) * y / 22, 2.4, i % 2 ? 0xbab5a9 : 0xa19c91, w('square', 0.8 + f * 0.15, 0.85 + f * 0.15), { ry: q * Math.PI / 2, quiet: true }); }
  [[52, 32, 1.5], [40, 24, 1.5], [28, 16, 1.5]].forEach(([d, n, h], i) => {
    K.cyl(0, y, 0, d, h, d, i % 2 ? lt : st, w('round', i / 4, i / 4 + 0.12));
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = d / 2 - 3; K.stupa(Math.cos(a) * r, y + h, Math.sin(a) * r, 3.8, 4.2, 3.8, 0xa8a49b, w('round', i / 4 + 0.12, i / 4 + 0.25), { quiet: k % 6 });
      for (let e = 0; e < 7; e++) for (const [yy, rr] of [[1.1, 1.72], [1.75, 1.6]]) { const b = (e + yy) / 7 * Math.PI * 2; K.box(Math.cos(a) * r + Math.cos(b) * rr, y + h + yy, Math.sin(a) * r + Math.sin(b) * rr, 0.42, 0.42, 0.42, 0x3f3c38, w('round', i / 4 + 0.12, i / 4 + 0.25), { ry: -b, rx: 0.785, quiet: true }); } }
    y += h;
  });
  K.cyl(0, y, 0, 17, 1, 17, st, w('round', 0.75, 0.8)); K.stupa(0, y + 1, 0, 14.5, 12, 14.5, 0xb3aea3, w('round', 0.8, 1));
  K.trees(260, 85, 230, 12, 'palm'); K.trees(120, 90, 240, 13);
}

function teotihuacan(K) {
  const w = K.w, T = [[225, 17], [168, 15], [128, 13], [86, 11], [48, 9.5]]; let y = 0;
  const fr = (a, b, h) => new THREE.CylinderGeometry(b * Math.SQRT1_2, a * Math.SQRT1_2, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0);
  K.box(0, 0, 0, 300, 0.5, 300, 0xc9b892, w('base'));
  T.forEach(([s, h], i) => {
    const a = i / 5, b = (i + 1) / 5, top = s - h * 1.75;
    K.mesh(fr(s - 9, top - 9, h), 0xa5683f, w('core', a, b), { at: [0, y + 0.5, 0], cap: 0xb8743f });
    K.mesh(fr(s, top, h), 0xb3a48f, w('skin', a, b), { at: [0, y + 0.5, 0], mode: 'grow', cap: 0x7c6d5c });
    for (let k = 0; k < 260 - i * 40; k++) { const q = k % 4, f = K.rand(), v = K.rand(), hw = (s + (top - s) * v) / 2, x = (f - 0.5) * 2 * hw * 0.97, c = Math.cos(q * Math.PI / 2), t = Math.sin(q * Math.PI / 2);
      K.box(x * c + hw * t, y + v * h * 0.95, -x * t + hw * c, 1.6 + K.rand() * 1.8, 0.8, 0.9, [0xb7a690, 0x857462, 0xc9b9a2][k % 3], w('skin', a + 0.05, b), { ry: q * Math.PI / 2, quiet: true }); }
    y += h;
  });
  for (let i = 0; i < 60; i++) { const f = i / 60, z = 128 - f * 116; K.box(0, 0.5, z, 24 - f * 12, (i + 1) * 65.5 / 60 * (0.94), 3.4, i % 2 ? 0xcabaa0 : 0xad9c84, w('stairs', f * 0.85, f * 0.85 + 0.15), { quiet: i % 10 }); }
  K.box(0, 66, 0, 16, 5, 13, 0xc4472f, w('temple', 0, 0.7)); K.box(0, 71, 0, 18, 1.6, 15, 0xf0e2c0, w('temple', 0.7, 1));
  // đường hầm và hang dưới đáy
  K.box(18, -7.5, 0, 0.1, 0.1, 0.1, C.black);
  for (const [x, z] of [[-150, 90], [-150, 30], [-150, -30], [-150, -90], [150, 90], [150, 30], [150, -30], [150, -90], [-70, 175], [70, 175]]) { K.mesh(fr(30, 22, 7), 0xa89884, w('stairs', 0.5, 0.8), { at: [x, 0.5, z] }); K.box(x, 7.5, z, 18, 4, 14, 0xc4472f, w('stairs', 0.8, 1)); }
  K.trees(160, 215, 420, 7);
}

const KIND = {
  castillo: { draw: castillo, radius: 45, topY: 31, stages: S(['base', 'Nền sân', 0, 0.05], ['inner', 'Kim tự tháp cũ bên trong', 0.05, 0.22], ['tiers', 'Chín tầng mới bọc ngoài', 0.22, 0.7], ['stairs', 'Bốn cầu thang 91 bậc', 0.7, 0.88], ['temple', 'Đền trên đỉnh', 0.88, 1]),
    views: { stairs: { preset: 'orbit', center: [0, 11, 14], radius: 46, height: 4, startDeg: 22, sweep: 24, fov: 42 }, serpent: { preset: 'dolly', from: [26, 5, 52], to: [16, 3, 46], target: [5.3, 9, 24], fov: 44 } } },
  borobudur: { draw: borobudur, radius: 78, topY: 38, stages: S(['hill', 'Đắp gò đất', 0, 0.08], ['square', 'Sáu tầng vuông và hành lang phù điêu', 0.08, 0.7], ['round', 'Ba tầng tròn và 72 tháp chuông', 0.7, 1]),
    views: { stupas: { preset: 'orbit', center: [0, 26, 0], radius: 42, height: 12, startDeg: 20, sweep: 60, fov: 42 }, gallery: { preset: 'dolly', from: [-30, 14, 78], to: [22, 13, 74], target: [0, 9, 45], fov: 45 } } },
  teotihuacan: { draw: teotihuacan, radius: 150, topY: 74, stages: S(['base', 'San nền', 0, 0.05], ['core', 'Đắp lõi đất', 0.05, 0.5], ['skin', 'Ốp đá ngoài', 0.4, 0.75], ['stairs', 'Cầu thang và đền nhỏ quanh sân', 0.72, 0.92], ['temple', 'Đền trên đỉnh', 0.92, 1]),
    views: { avenue: { preset: 'dolly', from: [10, 6, 330], to: [0, 14, 230], target: [0, 34, 0], fov: 45 } } },
};
export default function stepped({ kind = 'castillo' } = {}) { const { draw, ...o } = KIND[kind]; return assemble(o, draw); }
