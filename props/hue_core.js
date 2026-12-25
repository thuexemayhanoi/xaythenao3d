// Lõi Kinh thành Huế (XTN64), đặt trong vòng thành của builders/layered.js: Kỳ Đài ba tầng ở mặt nam, Hoàng thành, Ngọ Môn (lầu Ngũ Phụng), điện, sông Ngự Hà.
// { type: 'hue_core', pos: [0,0,0], grow: [0.6, 1], side: 900 }  Kích thước trong vòng thành thu ngang theo side; chi tiết tòa nhà theo tỉ lệ riêng.
import { piece, C, roofGeo, VC } from '../kit/build.js';
export default function hue_core(P) {
  const H = (P.side ?? 900) / 2;
  return piece(P, K => {
    K.def('rf', roofGeo(1, 1, 1, { color: 0xd98e2b, m: 10, n: 4, r: 0.6, up: 0.2, base: 0.05 }), { cap: null, matOpts: { vertexColors: true } }); const hall = (x, z, w, d, h, t, n = 1) => { K.box(x, 0, z, w + 6, 1.6, d + 6, 0xd9cfba, t); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) K.tube(x + (i / 8 - 0.5) * w, 1.6, z + e * d / 2, 1.1, h, 1.1, C.redCol, t, { quiet: true }); K.box(x, 1.6, z, w * 0.94, h, d * 0.7, 0x9d3528, t); for (let k = 0; k < n; k++) K.rf(x, 1.6 + h + k * h * 0.8, z, w * (1.14 - k * 0.3), h * 0.75, d * (1.36 - k * 0.3), 0xffffff, [t[1], t[1] + 0.02], { mode: 'pop', jitter: 0 }); };
    // Kỳ Đài
    [[96, 78, 7], [72, 58, 7], [50, 40, 7]].forEach(([a, b, h], i) => K.box(0, i * 7, H - 46, a, h, b, i % 2 ? 0xa5664a : 0xb5745a, [i * 0.08, i * 0.08 + 0.1])); K.tube(0, 21, H - 46, 1.6, 46, 1.6, C.white, [0.3, 0.36]); K.box(9, 56, H - 46, 18, 11, 0.5, C.yellow, [0.36, 0.38], { jitter: 0 });
    // Hoàng thành
    const S = H * 0.36, z0 = H * 0.18; K.box(0, 0, z0, S * 2 + 60, 0.4, S * 2 + 60, 0x4fa3c0, [0.2, 0.3], { jitter: 0 }); K.box(0, 0.2, z0, S * 2 + 14, 0.8, S * 2 + 14, 0xb9ae90, [0.25, 0.35]); K.ringBlocks(0, 1, z0, S * 2, S * 2, 9, 5, 26, 0xa85a42, [0.3, 0.5], { jitter: 0.08 });
    K.box(0, 1, z0 + S, 90, 12, 26, 0xa85a42, [0.5, 0.58]); for (const e of [-1, 1]) K.box(e * 36, 1, z0 + S + 24, 18, 12, 30, 0xa85a42, [0.5, 0.58]); hall(0, z0 + S, 44, 13, 7, [0.6, 0.7], 2); for (const e of [-1, 1]) hall(e * 36, z0 + S + 24, 14, 22, 5, [0.62, 0.72]); for (const x of [-14, 0, 14]) K.box(x, 1, z0 + S + 13.2, 7, 7, 0.4, 0x3a2620, [0.58, 0.6]);
    hall(0, z0 + S * 0.45, 64, 30, 9, [0.68, 0.78], 2); hall(0, z0, 52, 24, 8, [0.72, 0.82]); hall(0, z0 - S * 0.4, 46, 22, 8, [0.76, 0.86]); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) hall(e * S * 0.6, z0 + S * (0.6 - i * 0.4), 34, 16, 6, [0.76 + i * 0.03, 0.86 + i * 0.03]);
    // Ngự Hà và phường nhà trong thành
    for (let i = 0; i < 24; i++) K.box(-H + 24 + i * (H * 2 - 40) / 24, 0.1, -H * 0.42 + Math.sin(i * 0.5) * 18, (H * 2) / 23, 0.35, 20, 0x4fa3c0, [0.1 + i / 80, 0.16 + i / 80], { jitter: 0, quiet: true }); for (let i = 0; i < 190; i++) { const x = (K.rand() - 0.5) * H * 1.8, z = (K.rand() - 0.5) * H * 1.8; if (Math.abs(x) < S + 40 && z > z0 - S - 40 || Math.abs(z + H * 0.42) < 40) continue; K.box(x, 0, z, 17, 5, 11, 0xe9dcc0, [0.7 + K.rand() * 0.2, 0.95], { quiet: true }); K.gable(x, 5, z, 20, 5, 14, 0x9d4a32, [0.72 + K.rand() * 0.2, 0.97], { quiet: true }); if (i % 2) K.tree(x + 16, 0, z + 8, 10); }
  }, { anchors: [[0, 40, H - 46], [0, 12, 0]] });
}
