// Di dời đền Abu Simbel (1964–1968): mặt tiền ~35 × 30 m, 4 tượng ngồi ~20 m tạc theo dáng chung, cắt thành 1.036 khối, đưa lên cao hơn 65 m, lùi 208 m;
// chỗ mới có vòm bê tông rồi phủ đá thành đồi nhân tạo; hồ Nasser dâng ngập chỗ cũ. Nguồn: XTN66 trong bảng nguồn.
import { THREE, assemble, S, C, landGeo, VC, win, smooth } from '../kit/build.js';

const UP = 65, BACK = -208, W0 = 6;   // cao độ nền đền cũ so với sông
function pieces(emit) {   // emit(key, x, y, z, sx, sy, sz, màu, rx)
  const st = 0xdca06a, sd = 0xc98a57, lt = 0xe8b782;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 11; j++) { const y = j * 2.9, w = 36 - j * 0.55; emit('box', ((i + 0.5) / 12 - 0.5) * w, y, -2 - j * 0.12, w / 12 - 0.12, 2.8, 3.4, (i * 7 + j * 3) % 5 ? st : sd); }
  for (let i = 0; i < 22; i++) emit('box', -14 + i * 1.33, 31.9, -1.6, 0.7, 1.7, 0.9, lt);   // dãy khỉ đầu chó
  for (const [k, cx] of [-13.2, -5.4, 5.4, 13.2].entries()) {
    const a = (key, x, y, z, sx, sy, sz, c = lt, rx = 0) => emit(key, cx + x, y, z, sx, sy, sz, c, rx);
    a('box', 0, 0, 5, 7, 2.2, 9.5, sd); a('box', 0, 2.2, 2.2, 6, 5.6, 4, st);
    for (const e of [-1, 1]) { a('box', e * 1.35, 2.2, 6.9, 1.7, 6, 1.7); a('box', e * 1.35, 2.2, 8.4, 1.6, 0.8, 2.4); a('box', e * 1.35, 7.6, 5, 1.9, 1.9, 5); a('box', e * 2.7, 9.2, 2.6, 1.25, 5.2, 1.5); a('box', e * 2.1, 9.3, 4.6, 1.1, 0.9, 3.8); }
    if (k !== 1) { a('box', 0, 9, 2.4, 4.4, 3, 2.4); a('box', 0, 12, 2.4, 5.4, 2.8, 2.4); a('ball', 0, 16.4, 3.1, 2.6, 3.2, 2.7); a('box', 0, 14.6, 2, 3.9, 3.6, 1.4, st); a('taper', 0, 17.7, 2.7, 2.7, 2.8, 2.7, st); a('box', 0, 13.6, 4.3, 0.6, 1.5, 0.6, st); }
    else { a('box', 0, 9, 2.4, 4.2, 1.6, 2.2, st); a('box', 1.6, 0, 12.5, 4.6, 2.4, 2.6, st, 0.2); a('box', -2.4, 0, 13.5, 2.6, 2.1, 2.2, sd, 0.5); }
  }
}
export default function relocate() {
  return assemble({ radius: 150, topY: 100, center: [0, -90], stages: S(['old', 'Đền ở chỗ cũ, nước hồ sắp dâng', 0, 0.08], ['coffer', 'Đê quai chắn nước', 0.08, 0.18], ['cutup', 'Cắt đền thành khối', 0.18, 0.5], ['store', 'Chở lên bãi trên cao', 0.24, 0.56], ['rebuild', 'Ráp lại cao hơn 65 m', 0.5, 0.8], ['dome', 'Vòm bê tông và đồi nhân tạo', 0.72, 0.92], ['flood', 'Nước hồ ngập chỗ cũ', 0.84, 1]),
    views: { hero: { preset: 'orbit', center: [0, 45, -100], radius: 250, height: 75, startDeg: 28, sweep: 24, fov: 42 }, oldSite: { preset: 'orbit', center: [0, 18, 0], radius: 78, height: 12, startDeg: -22, sweep: 40, fov: 42 }, newSite: { preset: 'orbit', center: [0, W0 + UP + 16, BACK], radius: 88, height: 16, startDeg: -24, sweep: 44, fov: 42 }, side: { preset: 'orbit', center: [0, 40, -100], radius: 260, height: 20, startDeg: 82, sweep: 14, fov: 42 }, domeCut: { preset: 'sectionCut', axis: 'x', cutFrom: 40, cutTo: 0.5, center: [0, W0 + UP + 16, BACK - 24], radius: 105, height: 14, startDeg: 74, sweep: 18, fov: 42 }, colossi: { preset: 'dolly', from: [-30, 14, 36], to: [18, 18, 32], target: [0, 16, 0], fov: 46 }, statuesNew: { preset: 'dolly', from: [-34, W0 + UP + 8, BACK + 40], to: [20, W0 + UP + 14, BACK + 34], target: [0, W0 + UP + 13, BACK], fov: 46 } } }, K => {
    const w = K.w, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const land = (x, z) => { const n = Math.sin(x * 0.031) * 3 + Math.sin(z * 0.043 + x * 0.02) * 3 + Math.sin(x * 0.11 + z * 0.09) * 1.2; let y = -14 + 20 * sm(74, 44, z); const hill = 1 - sm(60, 250, Math.abs(x + 20)); y += (sm(-4, -70, z) * 55 + sm(-70, -160, z) * 10) * (0.55 + 0.45 * hill) + n * sm(-6, -50, z); if (z < -128 && Math.abs(x) < 95) y = y + (W0 + UP - y) * sm(-128, -150, z) * sm(95, 70, Math.abs(x)); if (Math.abs(x) < 24 && z > -8 && z < 44) y = W0; return y; };
    K.mesh(landGeo(900, 900, 200, 200, land, (x, z, y) => (y < 1 ? 0xb98d5c : y < 9 ? 0xdcb880 : (Math.sin(y * 0.9) > 0.3 ? 0xd49c66 : 0xe0b27c)), 0, -140), 0xffffff, [0, 0], { ...VC, mode: 'none', cap: 0xb97f4e });
    // vách đá quanh đền cũ (bị cắt mở dần), hầm trong
    for (let i = 0; i < 46; i++) { const e = i % 2 ? 1 : -1, y = Math.floor(i / 6) * 5.4, x = e * (20 + (i % 3) * 7 + y * 0.12); K.box(x, W0 + y, -8 - (i % 3) * 3, 8, 6, 16, i % 3 ? 0xd49c66 : 0xc88f5a, [0, 0], { ry: i, jitter: 0.12 }); }
    for (let i = 0; i < 14; i++) K.box(-22 + i * 3.4, W0 + 33, -10, 5, 7 + (i % 3) * 2, 13, 0xd49c66, [0, 0], { ry: i, r0: w('cutup', 0, 0)[0], r1: w('cutup', 0, 0.12)[1], out: 'shrink', jitter: 0.12 });
    K.box(0, W0, -5.6, 38, 33, 1, 0x4c2f1d, [0, 0]);
    const P = []; pieces((...a) => P.push(a)); P.sort((a, b) => b[2] - a[2]);
    const N = P.length, yard = i => [62 + (i % 14) * 6.4, W0 + UP + 0.4, BACK + 44 - Math.floor(i / 14) * 7];
    P.forEach(([key, x, y, z, sx, sy, sz, c, rx], i) => {
      const f = i / N, [a, b] = w('cutup', 0.1 + f * 0.8, 0.18 + f * 0.8), g = 1 - (y / 34), [t0, t1] = w('rebuild', Math.max(0, 0.86 - f * 0.86), 0.12 + 0.86 - f * 0.86);
      K[key](x, W0 + y, z, sx, sy, sz, c, [0, 0], { rx, r0: a, r1: b, out: 'lift', lift: 26, quiet: true });
      const q = yard(i); K[key](q[0], q[1] + (key === 'ball' ? sy / 2 : 0), q[2], Math.min(sx, 5.4), Math.min(sy, 3.4), Math.min(sz, 5), c, [b, b + 0.004], { r0: t0 - 0.004, r1: t0, quiet: true, mode: 'drop', lift: 16 });
      K[key](x, W0 + UP + y, BACK + z, sx, sy, sz, c, [t0, t1], { rx, mode: 'drop', lift: 24, quiet: i % 9 });
    });
    // đê quai, cần cẩu, đường công vụ
    for (let i = 0; i < 40; i++) { const f = i / 39, a = Math.PI * f, x = -Math.cos(a) * 62, z = 14 + Math.sin(a) * 42; K.frus(x, -10, z, 15, 23, 15, i % 2 ? 0xb98d5c : 0xc79a66, w('coffer', f * 0.8, f * 0.8 + 0.2), { ry: a, jitter: 0.1 }); }
    for (const [x, z, y] of [[-30, 24, W0], [30, 24, W0], [-34, BACK + 26, W0 + UP], [36, BACK + 26, W0 + UP]]) { const t = y > 40 ? w('rebuild', 0, 0.05) : w('cutup', 0, 0.05), r = { r0: y > 40 ? w('dome', 0.6)[0] : w('flood', 0)[0], r1: y > 40 ? w('dome', 0.7)[1] : w('flood', 0.1)[1], out: 'sink' }; K.box(x, y, z, 2, 42, 2, C.yellow, t, r); K.beam([x * 1.35, y + 41, z], [x * -0.15, y + 47, z - 24], 1.3, C.yellow, t, r); K.box(x * 1.35, y + 38, z, 4, 4, 3, C.concreteDark, t, r); K.beam([x * 0.1, y + 46, z - 19], [x * 0.1, y + 34, z - 19], 0.25, C.black, t, r); }
    // vòm bê tông và đồi phủ
    const Y = W0 + UP, dome = new THREE.SphereGeometry(30, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), di = new THREE.SphereGeometry(28.2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    K.mesh(dome.clone().scale(1, 0.86, 0.95), 0xd3cfc4, w('dome', 0, 0.45), { at: [0, Y, BACK - 34], cap: null }); K.mesh(di.scale(1, 0.86, 0.95), 0xbdb7a8, w('dome', 0, 0.45), { at: [0, Y, BACK - 34], cap: null, opts: { side: THREE.BackSide } });
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) if (i < 6) { K.box(e * 4.6, Y, BACK - 7 - i * 4, 1.6, 8, 1.6, 0xe8b782, w('rebuild', 0.6, 0.9), { quiet: true }); K.ball(e * 4.6, Y + 9.2, BACK - 7 - i * 4, 1.5, 1.8, 1.5, 0xe8b782, w('rebuild', 0.6, 0.9), { quiet: true }); } K.box(0, Y + 10.6, BACK - 22, 18, 1, 32, 0xdca06a, w('rebuild', 0.85, 1)); K.box(0, Y, BACK - 40, 18, 11, 1.4, 0xdca06a, w('rebuild', 0.8, 1)); for (let i = 0; i < 4; i++) K.taper(-3.6 + i * 2.4, Y, BACK - 38.6, 1.6, 4, 1.6, 0xf0c896, w('rebuild', 0.9, 1));
    const hill = (x, z) => { const d = Math.hypot(x / 62, (z + 38) / 52), k = Math.max(0, 1 - d * d); let y = 47 * k ** 0.62 + Math.sin(x * 0.4 + z * 0.3) * 1.2 * k; if (z > -9 - Math.max(0, Math.abs(x) - 19) * 0.25 && Math.abs(x) < 60) y = Math.min(y, z > -4 ? 0 : 36 * sm(-3, -7, z)); return y; };
    K.mesh(landGeo(150, 118, 90, 80, hill, (x, z, y) => (Math.sin(y * 0.8) > 0.2 ? 0xd49c66 : 0xe0b27c), 0, -38), 0xffffff, w('dome', 0.45, 1), { ...VC, at: [0, Y - 0.6, BACK], cap: null, opts: { vertexColors: true, side: THREE.DoubleSide } });
    // nước
    const wt = K.mesh(new THREE.PlaneGeometry(2400, 1500).rotateX(-Math.PI / 2), C.water, [0, 0], { mode: 'none', cap: null, at: [0, 0, 460], opts: { opacity: 0.86, roughness: 0.25 } }); K.on(p => { wt.position.y = -2 + 9 * smooth(win(p, w('coffer')[0], w('coffer')[1])) + 47 * smooth(win(p, ...w('flood'))); });
    K.box(0, -40, -190, 1, 1, 1, C.rock);
  });
}
