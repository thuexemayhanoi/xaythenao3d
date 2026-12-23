// Tháp tầng lặp: một builder cho mọi tòa tháp của nhóm c1-towers.
//
// Hai cách xây (params.method):
//  - 'concrete' (tháp siêu cao bê tông/thép): móng cọc + bè; LÕI bê tông leo trước bằng ván khuôn leo
//    (lead tầng), SÀN + cột theo sau, VÁCH KÍNH lắp chậm hơn (lag tầng); cần cẩu tháp leo theo lõi;
//    cuối cùng kích chóp thép lên. Cắt ngang thấy lõi (cam), sàn (đỏ), phòng (xanh đậm).
//  - 'masonry' (tháp đá: Pisa, hải đăng Alexandria): xây từng tầng/từng hàng đá từ dưới lên, giàn giáo
//    vòng theo mép đang xây; có thể NGHIÊNG DẦN theo tiến độ (tilt) với tầng trên xây "sửa nghiêng".
//
// Tiết diện (params.plan / preset): 'box' (vuông, có thể vát + cột siêu lớn), 'y' (chữ Y ba cánh kiểu
// Burj/Jeddah, có bậc lùi hoặc thuôn đều), 'stack' (Taipei 101: chân thuôn + 8 khối loe), 'bundle'
// (Landmark 81: bó 9 ống vuông cao thấp khác nhau), 'round' (Pisa: trụ tròn + hàng cột), 'tiers'
// (Alexandria: vuông → bát giác → trụ tròn + đèn).
//
// Dở dang: params.timeline = [[p, s], ...] ánh xạ tiến độ phim p → trạng thái thi công s (đoạn phẳng =
// dừng thi công). params.ghost = true vẽ phần thiết kế chưa xây bằng khối mờ. params.age = {from}
// làm bẩn/cũ dần bề mặt sau khi bỏ hoang.
//
// Mọi số đo là mét, xấp xỉ theo nguồn ghi ở PRESETS (và building.note trong episode.json).
import * as THREE from 'three';
import { PALETTE } from '../kit/materials.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';
import { rng } from '../kit/noise.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = THREE.MathUtils.lerp;

// Màu mặt cắt: mỗi loại cấu kiện một màu để mặt cắt "đọc" được cấu tạo.
export const CUT = { slab: 0xe2553f, core: 0xf39a2b, raft: 0xd8463a, pile: 0x8a5a3c, room: 0x4f7397, steel: 0x6c7a89 };

// Vật liệu "bịt mặt cắt": mặt sau (lộ ra khi bị mặt phẳng cắt) tô phẳng màu cap → khối đặc có lát cắt màu.
export function capMaterial(color, { cap = CUT.slab, ...opts } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, side: cap == null ? THREE.FrontSide : THREE.DoubleSide, ...opts });
  if (cap != null) {
    const c = new THREE.Color(cap);
    m.onBeforeCompile = sh => {
      sh.uniforms.capColor = { value: c };
      sh.fragmentShader = 'uniform vec3 capColor;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor = vec4(capColor, 1.0);');
    };
    m.customProgramCacheKey = () => 'cap' + c.getHex();
  }
  return m;
}

// ---------- bộ phận (part): {k: loại, g: 'box'|'cylN'|'sph', x, y (đáy, tính từ sàn tầng), z, w, h, d, rot, rz, c} ----------
const box = (k, x, y, z, w, h, d, rot = 0, extra) => ({ k, g: 'box', x, y, z, w, h, d, rot, ...extra });
const cyl = (k, s, x, y, z, w, h, extra) => ({ k, g: 'cyl' + s, x, y, z, w, h, d: w, rot: 0, ...extra });
const dir = a => [Math.sin(a), Math.cos(a)];

// Thành đa giác rỗng (lõi bê tông, tường đá): n tấm tường, bán kính ngoại tiếp R, dày t.
function ringWalls(k, n, R, t, y, h, rot0 = 0) {
  const out = [], ap = R * Math.cos(Math.PI / n), L = 2 * R * Math.sin(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a = rot0 + (i + 0.5) * 2 * Math.PI / n, [sx, sz] = dir(a);
    out.push(box(k, sx * (ap - t / 2), y, sz * (ap - t / 2), L + t * 0.6, h, t, a));
  }
  return out;
}
function ringOf(k, n, r, size, y, h, sides = 10, rot0 = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const [sx, sz] = dir(rot0 + i * 2 * Math.PI / n); out.push(cyl(k, sides, sx * r, y, sz * r, size, h)); }
  return out;
}
// Mặt bằng một tầng = danh sách mảnh {g, x, z, w, d, rot}; dùng chung cho sàn, kính, móng bè.
const piece = (g, x, z, w, d, rot = 0) => ({ g, x, z, w, d, rot });
function insidePiece(pc, px, pz) {
  const dx = px - pc.x, dz = pz - pc.z;
  if (pc.g !== 'box') return Math.hypot(dx, dz) < pc.w / 2;
  const c = Math.cos(pc.rot), s = Math.sin(pc.rot);
  const lx = dx * c - dz * s, lz = dx * s + dz * c; // về hệ trục mảnh
  return Math.abs(lx) < pc.w / 2 && Math.abs(lz) < pc.d / 2;
}

// Một tầng bê tông/kính: sàn, vách kính, cột, (cột siêu lớn), lõi.
function concreteFloor(P, fp, h, { glass = 'glass', core = true, megaCols = false, cols = true } = {}) {
  const parts = [], st = P.slabT;
  for (const pc of fp) {
    const mk = (k, sc, y, hh) => pc.g === 'box' ? box(k, pc.x, y, pc.z, pc.w * sc, hh, pc.d * sc, pc.rot) : { ...cyl(k, 0, pc.x, y, pc.z, pc.w * sc, hh), g: pc.g };
    parts.push(mk('slab', 1.0, h - st, st));
    if (glass) parts.push(mk(glass, 0.982, 0, h - st));
    if (cols && pc.g === 'box') {
      const c = Math.cos(pc.rot), s = Math.sin(pc.rot);
      for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = ax * (pc.w / 2 - 1.2), lz = az * (pc.d / 2 - 1.2);
        parts.push(box('col', pc.x + lx * c + lz * s, 0, pc.z - lx * s + lz * c, P.colW, h - st, P.colW, pc.rot));
      }
    }
  }
  if (megaCols) {
    const pc = fp[0], m = P.mega;
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(box('mega', ax * (pc.w / 2 - m * 0.25), 0, az * (pc.d / 2 - m * 0.25), m, h, m));
  }
  if (core && P.core) parts.push(...ringWalls('core', P.core.sides, P.core.R, P.core.t, 0, h, P.core.rot ?? 0));
  return parts;
}

// ---------- tiết diện theo loại ----------
const PLANS = {
  // Vuông (có thể thuôn theo profile [[f, w], ...]); crown = các tầng đỉnh khung thép.
  box(P) {
    const floors = [], N = P.floors;
    const wAt = f => interp(P.profile, f / N);
    for (let f = 0; f < N; f++) {
      const w = wAt(f), d = w * (P.aspect ?? 1);
      const parts = concreteFloor(P, [piece('box', 0, 0, w, d)], P.floorH, { megaCols: !!P.mega });
      if (P.beltEvery && f % P.beltEvery === P.beltEvery - 1) parts.push(box('belt', 0, P.floorH - 2.2, 0, w * 1.012, 2.2, d * 1.012));
      floors.push({ h: P.floorH, parts, fp: [piece('box', 0, 0, w, d)] });
    }
    if (P.crown) addCrown(P, floors, wAt(N));
    return floors;
  },
  // Chữ Y: 3 cánh quanh lõi lục giác. setbacks: bậc lùi xoắn (Burj); taper: thuôn đều, mỗi cánh dừng ở wingTops (Jeddah).
  y(P) {
    const floors = [], N = P.floors, { L0, Lc, width } = P.wing;
    const wingLen = (k, f) => {
      if (P.wing.taper) { const top = P.wing.tops[k] * N; return f >= top ? 0 : lerp(L0, Lc, f / top); }
      const nb = P.wing.setbacks, per = nb / 3, start = P.wing.start ?? 18, step = (N - start - 8) / nb;
      const done = f < start ? 0 : Math.min(nb, Math.floor((f - start) / step) + 1);
      const mine = Math.floor(done / 3) + (done % 3 > k ? 1 : 0);
      return mine >= per ? 0 : lerp(L0, Lc, mine / per);
    };
    for (let f = 0; f < N; f++) {
      const fp = [piece('cyl6', 0, 0, P.wing.hub, P.wing.hub)];
      for (let k = 0; k < 3; k++) {
        const L = wingLen(k, f), a = k * 2 * Math.PI / 3, [sx, sz] = dir(a);
        const wf = P.wing.taper ? lerp(width, width * 0.55, f / N) : width;
        if (L > P.wing.hub / 2 + 1) fp.push(piece('box', sx * L / 2, sz * L / 2, wf, L, a));
        if (L > P.wing.hub / 2 + 1 && P.wing.round) fp.push(piece('cyl16', sx * L, sz * L, wf, wf));
      }
      floors.push({ h: P.floorH, parts: concreteFloor(P, fp, P.floorH), fp });
    }
    return floors;
  },
  // Taipei 101: chân 25 tầng thuôn vào, 8 khối x 8 tầng loe ra (như đốt tre / tháp chùa), phần đỉnh nhỏ.
  stack(P) {
    const floors = [], { baseFloors, modules, perModule, topFloors } = P.stack;
    const add = w => { const fp = [piece('box', 0, 0, w, w)];
      const parts = concreteFloor(P, fp, P.floorH, { megaCols: !!P.mega });
      floors.push({ h: P.floorH, parts, fp }); };
    for (let f = 0; f < baseFloors; f++) add(lerp(P.stack.base0, P.stack.base1, f / baseFloors));
    for (let m = 0; m < modules; m++) for (let f = 0; f < perModule; f++) {
      add(lerp(P.stack.mod0, P.stack.mod1, f / (perModule - 1)));
      if (f === perModule - 1) floors.at(-1).parts.push(box('belt', 0, P.floorH - 1.2, 0, P.stack.mod1 * 1.02, 1.4, P.stack.mod1 * 1.02));
    }
    for (let f = 0; f < topFloors; f++) add(lerp(P.stack.top0, P.stack.top1, f / topFloors));
    if (P.damper) { // tầng chứa quả lắc: bỏ lõi để nhìn thấy quả cầu trong mặt cắt
      const d = P.damper;
      for (let f = d.floor; f < d.floor + d.floors && f < floors.length; f++) floors[f].parts = floors[f].parts.filter(p => p.k !== 'core');
    }
    return floors;
  },
  // Landmark 81: bó 3x3 ống vuông, mỗi ống một chiều cao (tầng).
  bundle(P) {
    const floors = [], N = Math.max(...P.bundle.tops.flat()), s = P.bundle.tube;
    for (let f = 0; f < N; f++) {
      const fp = [];
      P.bundle.tops.forEach((row, i) => row.forEach((top, j) => { if (f < top) fp.push(piece('box', (j - 1) * s, (i - 1) * s, s, s)); }));
      floors.push({ h: P.floorH, parts: concreteFloor(P, fp, P.floorH, { cols: false }), fp });
    }
    return floors;
  },
  // Pisa: tầng trệt tường đặc + cột ốp; 6 tầng hành lang cột; tầng chuông nhỏ hơn.
  round(P) {
    const floors = [], R = P.round;
    for (const lv of R.levels) {
      const parts = [], h = lv.h;
      const wallD = lv.wall, out = lv.outer ?? R.outer;
      parts.push(...ringWalls('stone', 32, wallD / 2, lv.t ?? 2.6, 0, h - 0.9)); // tường rỗng (cầu thang xoắn nằm trong tường)
      if (lv.cols) parts.push(...ringOf('col', lv.cols, out / 2 - 0.55, lv.colD ?? 0.75, 0.5, h - 1.6, 10, Math.PI / lv.cols));
      if (lv.cols) parts.push(cyl('stone', 32, 0, 0, 0, out, 0.5)); // gờ chân hành lang
      parts.push(cyl('cornice', 32, 0, h - 0.9, 0, out + 0.4, 0.9)); // gờ mái hành lang
      if (lv.roof) parts.push(cyl('roof', 32, 0, h, 0, lv.roof, 1.2));
      floors.push({ h, parts, fp: [piece('cyl32', 0, 0, out, out)] });
    }
    return floors;
  },
  // Hải đăng Alexandria: tầng vuông rỗng có dốc xoắn bên trong → bát giác → trụ tròn → đèn + tượng.
  tiers(P) {
    const floors = [], T = P.tiers;
    // Tầng vuông: tường 4 phía + trụ giữa + dốc xoắn vuông giữa hai lớp.
    for (let f = 0; f < T.base.courses; f++) {
      const h = T.base.h / T.base.courses, w = lerp(T.base.w0, T.base.w1, f / T.base.courses), t = T.base.wallT;
      const parts = ringWalls('stone', 4, w / Math.SQRT2, t, 0, h, Math.PI / 4);
      parts.push(box('shaft', 0, 0, 0, T.base.shaft, h, T.base.shaft));
      const mid = (w / 2 - t + T.base.shaft / 2) / 2, gap = w / 2 - t - T.base.shaft / 2, L = 2 * mid;
      for (let s = 0; s < 4; s++) { // 4 đoạn dốc, mỗi đoạn lên h/4
        const a = s * Math.PI / 2, [sx, sz] = dir(a + Math.PI / 2);
        const [ox, oz] = dir(a);
        parts.push(box('ramp', ox * mid, h * (s + 0.5) / 4 - 0.4, oz * mid, L, 0.8, gap * 0.92, a, { rz: Math.atan2(h / 4, L) }));
        void sx; void sz;
      }
      if (f % 2 === 1 && f < T.base.courses - 1) for (let s = 0; s < 4; s++) { // cửa sổ
        const a = s * Math.PI / 2, [ox, oz] = dir(a), [tx, tz] = dir(a + Math.PI / 2);
        for (const o of [-0.22, 0.22]) parts.push(box('win', ox * (w / 2 + 0.05) + tx * o * w, h * 0.3, oz * (w / 2 + 0.05) + tz * o * w, 1.6, 2.6, 0.5, a));
      }
      if (f === T.base.courses - 1) parts.push(box('cornice', 0, h - 0.8, 0, w + 1.6, 0.8, w + 1.6));
      floors.push({ h, parts, fp: [piece('box', 0, 0, w, w)] });
    }
    for (let f = 0; f < T.mid.courses; f++) {
      const h = T.mid.h / T.mid.courses, w = lerp(T.mid.w0, T.mid.w1, f / T.mid.courses);
      const parts = [{ ...cyl('stone', 8, 0, 0, 0, w, h), rot: Math.PI / 8 }];
      if (f === T.mid.courses - 1) parts.push({ ...cyl('cornice', 8, 0, h - 0.6, 0, w + 1.2, 0.6), rot: Math.PI / 8 });
      floors.push({ h, parts, fp: [piece('cyl8', 0, 0, w, w)] });
    }
    for (let f = 0; f < T.top.courses; f++) {
      const h = T.top.h / T.top.courses;
      floors.push({ h, parts: [cyl('stone', 24, 0, 0, 0, T.top.w, h)], fp: [piece('cyl24', 0, 0, T.top.w, T.top.w)] });
    }
    // Đèn: 8 cột, mái chóp, ngọn lửa, tượng.
    const lh = T.lantern.h, parts = [cyl('stone', 24, 0, 0, 0, T.top.w + 0.6, 0.6)];
    parts.push(...ringOf('col', 8, T.top.w / 2 - 0.5, 0.7, 0.6, lh - 1.6, 10));
    parts.push(cyl('fire', 12, 0, 0.6, 0, T.top.w * 0.45, lh * 0.55));
    parts.push(cyl('cornice', 24, 0, lh - 1, 0, T.top.w + 0.8, 1));
    parts.push(cyl('statue', 12, 0, lh, 0, 1.6, 1.2));
    parts.push(cyl('statue', 10, 0, lh + 1.2, 0, 1.1, T.lantern.statue * 0.7));
    parts.push(cyl('statue', 10, 0, lh + 1.2 + T.lantern.statue * 0.7, 0, 0.8, T.lantern.statue * 0.18));
    floors.push({ h: lh + T.lantern.statue, parts, fp: [piece('cyl24', 0, 0, T.top.w, T.top.w)] });
    return floors;
  },
};

// Vương miện khung thép (Goldin): các tầng đỉnh thu nhỏ dần, khung lộ, kính lắp sau cùng.
function addCrown(P, floors, w0) {
  const C = P.crown, n = C.levels, h = C.h / n;
  for (let i = 0; i < n; i++) {
    const f = i / n, w = w0 * (C.shape === 'diamond' ? Math.max(0.12, 1 - f * f) : 1 - f * 0.85), parts = [];
    parts.push(box('slab', 0, h - 0.5, 0, w, 0.5, w));
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(box('frame', ax * (w / 2 - 0.4), 0, az * (w / 2 - 0.4), 0.8, h, 0.8));
    for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, [ox, oz] = dir(a); parts.push(box('frame', ox * (w / 2 - 0.3), h * 0.5, oz * (w / 2 - 0.3), w, 0.5, 0.5, a)); }
    parts.push(box('glass', 0, 0, 0, w * 0.97, h - 0.5, w * 0.97));
    floors.push({ h, parts, fp: [piece('box', 0, 0, w, w)], crown: true });
  }
}

function interp(table, x) {
  if (!Array.isArray(table)) return table;
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (x <= table[i][0]) {
    const [a, va] = table[i - 1], [b, vb] = table[i];
    return b === a ? vb : lerp(va, vb, (x - a) / (b - a));
  }
  return table.at(-1)[1];
}
// Ngược của bảng đơn điệu không giảm: p đầu tiên đạt giá trị s.
function inverse(table, s) {
  if (s <= table[0][1]) return table[0][0];
  for (let i = 1; i < table.length; i++) if (s <= table[i][1] + 1e-9) {
    const [a, va] = table[i - 1], [b, vb] = table[i];
    return vb === va ? a : lerp(a, b, (s - va) / (vb - va));
  }
  return table.at(-1)[0];
}

// ---------- preset: số đo xấp xỉ của từng công trình ----------
export const PRESETS = {
  // Burj Khalifa: 828 m, 163 tầng (~585 m) + chóp thép ~240 m; mặt bằng Y, 27 bậc lùi xoắn ốc; lõi lục giác.
  // Móng: ~192 cọc khoan nhồi Ø1,5 m dài ~43 m, bè dày 3,7 m (SOM; Wikipedia "Burj Khalifa").
  burj: { method: 'concrete', plan: 'y', floors: 163, floorH: 3.6, slabT: 0.45, colW: 1.1,
    wing: { L0: 52, Lc: 14, width: 27, hub: 30, setbacks: 27, start: 20, round: true },
    core: { sides: 6, R: 12, t: 0.9 }, lead: 7, lag: 14, cranes: 3,
    spire: { h: 243, r: 10, color: 0xc7d0d8 },
    foundation: { piles: 192, pileD: 1.5, pileL: 43, raftT: 3.7 }, glass: 0xa9c7e2 },
  // Jeddah Tower: thiết kế ≥1.000 m (Adrian Smith + Gordon Gill), ba cánh thuôn đều, mỗi cánh dừng ở độ cao khác nhau.
  jeddah: { method: 'concrete', plan: 'y', floors: 157, floorH: 4.4, slabT: 0.5, colW: 1.2,
    wing: { L0: 56, Lc: 10, width: 30, hub: 26, taper: true, tops: [0.66, 0.84, 1.0], round: true },
    core: { sides: 6, R: 11, t: 1.0 }, lead: 6, lag: 16, cranes: 3,
    spire: { h: 309, r: 8, color: 0xc7d0d8 },
    foundation: { piles: 270, pileD: 1.8, pileL: 105, raftT: 4.5 }, glass: 0xb5d2e8 },
  // Taipei 101: 508 m, 101 tầng; chân thuôn 25 tầng + 8 khối x 8 tầng loe; quả lắc 660 t Ø5,5 m tầng 87–92.
  taipei: { method: 'concrete', plan: 'stack', floorH: 4.42, slabT: 0.45, colW: 1.4, mega: 3.4,
    stack: { baseFloors: 25, base0: 66, base1: 50, modules: 8, perModule: 8, mod0: 44, mod1: 54, topFloors: 12, top0: 38, top1: 26 },
    core: { sides: 4, R: 16, t: 1.0, rot: Math.PI / 4 }, lead: 6, lag: 12, cranes: 4,
    damper: { floor: 86, floors: 6, D: 5.5 },
    spire: { h: 60, r: 3.2, color: 0xd9dfe4 },
    foundation: { piles: 380, pileD: 1.5, pileL: 70, raftT: 3.5 }, glass: 0x72bfae },
  // Landmark 81: 461,2 m, 81 tầng; bó 9 ống vuông (ý tưởng bó tre) cao thấp khác nhau, đỉnh có chóp.
  landmark: { method: 'concrete', plan: 'bundle', floorH: 4.9, slabT: 0.4, colW: 1.0,
    bundle: { tube: 18, tops: [[56, 70, 48], [74, 81, 66], [44, 62, 52]] },
    core: { sides: 4, R: 13, t: 0.9, rot: Math.PI / 4 }, lead: 6, lag: 10, cranes: 3,
    spire: { h: 64, r: 4, color: 0xdfe6ec },
    foundation: { piles: 140, pileD: 1.5, pileL: 75, raftT: 6, barrette: true }, glass: 0x7db4e4 },
  // Goldin Finance 117: ~597 m, 117 tầng + vương miện kim cương; 4 cột siêu lớn ở góc, giằng đai.
  goldin: { method: 'concrete', plan: 'box', floors: 117, floorH: 4.3, slabT: 0.45, colW: 1.1,
    profile: [[0, 66], [0.6, 56], [1, 44]], mega: 5.5, beltEvery: 20,
    core: { sides: 4, R: 20, t: 1.2, rot: Math.PI / 4 }, lead: 8, lag: 26, cranes: 4,
    crown: { h: 94, levels: 18, shape: 'diamond' },
    foundation: { piles: 240, pileD: 1.5, pileL: 85, raftT: 6 }, glass: 0x8aa6c2 },
  // Khối căn hộ điển hình ở Kangbashi (Ordos): ~26 tầng, bản mỏng.
  slabBlock: { method: 'concrete', plan: 'box', floors: 26, floorH: 3, slabT: 0.3, colW: 0.6,
    profile: 42, aspect: 0.42, core: { sides: 4, R: 5, t: 0.4, rot: Math.PI / 4 }, lead: 3, lag: 5, cranes: 1,
    craneH: 30, craneJib: 32, foundation: { piles: 40, pileD: 0.8, pileL: 20, raftT: 1.5 }, glass: 0xf1e3c6 },
  // Tháp nghiêng Pisa: cao ~56 m, Ø ngoài ~15,5 m, 8 tầng (trệt + 6 hành lang + tầng chuông), 207 cột.
  pisa: { method: 'masonry', plan: 'round', stone: 0xf3efe4, stoneCut: 0xd9b98a,
    round: { outer: 15.5, levels: [
      { h: 10.5, wall: 15.5, cols: 15, colD: 1.0 },
      ...Array.from({ length: 6 }, () => ({ h: 6.3, wall: 12.2, cols: 30, colD: 0.7 })),
      { h: 7.7, wall: 10.6, outer: 12.6, cols: 12, colD: 0.7, roof: 11.6 }] },
    foundation: { ring: 19.6, raftT: 3 } },
  // Hải đăng Alexandria (~280 TCN): ước tính 100–137 m; ba tầng vuông–bát giác–tròn (mô tả của al-Balawi, 1166).
  alexandria: { method: 'masonry', plan: 'tiers', stone: 0xf0e2c2, stoneCut: 0xd4924a,
    tiers: { base: { h: 56, courses: 12, w0: 30.5, w1: 28, wallT: 5, shaft: 7 },
      mid: { h: 27.5, courses: 6, w0: 18.3, w1: 17 }, top: { h: 7.3, courses: 2, w: 9 },
      lantern: { h: 8, statue: 6 } },
    foundation: { podium: 46, raftT: 4 } },
};

// ---------- builder ----------
export default function buildTower(params = {}) {
  const P = { method: 'concrete', floorH: 4, slabT: 0.4, colW: 1, lead: 6, lag: 10, cranes: 2, craneH: 46, craneJib: 42,
    ...(PRESETS[params.preset] || {}), ...params };
  const floors = PLANS[P.plan](P);
  const N = floors.length;
  const masonry = P.method === 'masonry';
  const sF = P.sFound ?? (masonry ? 0.08 : 0.12), sS = P.sStruct ?? (masonry ? 0.97 : 0.9);
  const lead = masonry ? 0 : P.lead, lag = masonry ? 0 : P.lag;
  const X = N + lead + lag; // số "tầng" mặt trận phải đi qua trong pha kết cấu
  const tl = P.timeline || [[0, 0], [1, 1]];
  const stateAt = p => interp(tl, p);

  // Cao độ đáy từng tầng (khi đứng thẳng).
  const floorY = []; let acc = 0;
  for (const fl of floors) { floorY.push(acc); acc += fl.h; }
  const structTop = acc;
  const spireH = P.spire?.h ?? 0;
  const topY = structTop + spireH;
  const fp0 = floors[0].fp;
  const footR = Math.max(...fp0.map(pc => Math.hypot(pc.x, pc.z) + Math.max(pc.w, pc.d) / 2));
  const radius = P.radius ?? Math.max(footR * 1.6, topY * 0.55);

  const group = new THREE.Group();
  const clipPlanes = [], mats = [];
  const reg = m => { mats.push(m); return m; };
  const stoneCut = P.stoneCut ?? PALETTE.coreStone;
  const MAT = {
    pile: { color: 0x9c968c, cap: CUT.pile }, raft: { color: 0xb9b5ac, cap: CUT.raft },
    core: { color: 0xcfcac0, cap: CUT.core }, slab: { color: 0xf1eee8, cap: CUT.slab }, col: { color: masonry ? 0xece8dc : 0xdedad2, cap: masonry ? stoneCut : CUT.slab },
    mega: { color: 0xbfc3c9, cap: 0xc0392b }, belt: { color: 0x56677a, cap: 0x8e44ad },
    glass: { color: P.glass ?? PALETTE.glass, cap: CUT.room, roughness: 0.3, metalness: 0.05, emissive: P.glass ?? PALETTE.glass, emissiveIntensity: 0.22 },
    frame: { color: 0x7d8894, cap: CUT.steel, metalness: 0.3, roughness: 0.5 },
    stone: { color: P.stone ?? PALETTE.limestone, cap: stoneCut }, cornice: { color: P.stone ?? PALETTE.limestone, cap: stoneCut },
    shaft: { color: 0xe2cfa6, cap: 0xb5544a }, ramp: { color: 0xc49a62, cap: 0xc4602b },
    win: { color: 0x3b3328, cap: null }, roof: { color: 0xb9653f, cap: 0x8a4a2e },
    fire: { color: 0xffb03a, cap: null, emissive: 0xff7a1a, emissiveIntensity: 1.4 },
    statue: { color: 0xc9953f, cap: 0x8a6526, metalness: 0.5, roughness: 0.4 },
  };
  const materials = {};
  const matFor = k => materials[k] ||= reg(capMaterial(MAT[k].color, { ...MAT[k] }));

  // Gom bộ phận theo (loại, hình) → InstancedMesh.
  const geos = {};
  const geoFor = g => geos[g] ||= g === 'box' ? new THREE.BoxGeometry(1, 1, 1) : g === 'sph' ? new THREE.SphereGeometry(0.5, 24, 16)
    : new THREE.CylinderGeometry(0.5, 0.5, 1, +g.slice(3) || 24);
  const buckets = {};
  const addPart = (pt, f, phase) => {
    const key = pt.k + '|' + pt.g;
    (buckets[key] ||= { k: pt.k, g: pt.g, items: [] }).items.push({ pt, f, phase });
  };
  floors.forEach((fl, f) => fl.parts.forEach(pt => addPart(pt, f, 'floor')));

  // Móng: cọc + bè (concrete) hoặc vành móng/bệ (masonry). f = -1.
  const F = P.foundation || {};
  const raftT = F.raftT ?? 3;
  if (masonry) {
    if (F.ring) addPart(cyl('raft', 32, 0, -raftT + 0.3, 0, F.ring, raftT), -1, 'found');
    if (F.podium) { addPart(box('stone', 0, -raftT + 0.3, 0, F.podium, raftT, F.podium), -1, 'found');
      addPart(box('stone', 0, 0.3, 0, F.podium * 0.82, 2.2, F.podium * 0.82), -1, 'found'); }
  } else {
    for (const pc of fp0) {
      const sc = 1.06, pt = pc.g === 'box' ? box('raft', pc.x, -raftT + 0.25, pc.z, pc.w * sc, raftT, pc.d * sc, pc.rot)
        : { ...cyl('raft', 0, pc.x, -raftT + 0.25, pc.z, pc.w * sc, raftT), g: pc.g };
      addPart(pt, -1, 'raft');
    }
    // Cọc: lưới đều trong mặt bằng tầng trệt, xếp theo khoảng cách tới tâm.
    const want = F.piles ?? 100, pts = [];
    let step = Math.sqrt((footR * footR * 1.4) / want);
    for (let it = 0; it < 12; it++) {
      pts.length = 0;
      for (let x = -footR; x <= footR; x += step) for (let z = -footR; z <= footR; z += step)
        if (fp0.some(pc => insidePiece({ ...pc, w: pc.w * 0.98, d: pc.d * 0.98 }, x, z))) pts.push([x, z]);
      if (Math.abs(pts.length - want) < want * 0.06) break;
      step *= Math.sqrt(pts.length / want);
    }
    pts.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    pts.forEach(([x, z], i) => addPart(F.barrette ? box('pile', x, -raftT - F.pileL + 0.25, z, F.pileD * 1.9, F.pileL, F.pileD)
      : cyl('pile', 10, x, -raftT - F.pileL + 0.25, z, F.pileD, F.pileL), -1, 'pile' + (i / pts.length)));
  }

  const rand = rng(P.seed ?? 21);
  const inst = Object.values(buckets).map(b => {
    const im = new THREE.InstancedMesh(geoFor(b.g), matFor(b.k), b.items.length);
    im.castShadow = im.receiveShadow = true;
    const c = new THREE.Color();
    b.items.forEach((it, i) => {
      const v = b.k === 'glass' ? 0.97 + rand() * 0.05 : b.k === 'stone' ? 0.95 + rand() * 0.06 : 0.97 + rand() * 0.04;
      c.set(it.pt.c ?? 0xffffff).multiplyScalar(v);
      im.setColorAt(i, c);
    });
    im.frustumCulled = false;
    group.add(im);
    return { ...b, im };
  });

  // Bóng ma thiết kế (phần chưa xây) cho tháp dở dang.
  let ghost = null;
  if (P.ghost) {
    const gm = reg(new THREE.MeshStandardMaterial({ color: 0xdff1ff, transparent: true, opacity: 0.07, depthWrite: false, roughness: 0.4 }));
    const items = [];
    floors.forEach((fl, f) => fl.fp.forEach(pc => items.push({ pc, f })));
    ghost = { items, ims: {}, group: new THREE.Group() };
    group.add(ghost.group);
    for (const g of new Set(items.map(i => i.pc.g))) {
      const its = items.filter(i => i.pc.g === g);
      const im = new THREE.InstancedMesh(geoFor(g), gm, its.length);
      im.frustumCulled = false; im.renderOrder = 2;
      ghost.group.add(im);
      ghost.ims[g] = { im, its };
    }
    if (spireH) {
      ghost.spire = new THREE.Mesh(new THREE.CylinderGeometry(P.spire.r * 0.1, P.spire.r, spireH, 12), gm);
      ghost.spire.position.y = structTop + spireH / 2;
      ghost.group.add(ghost.spire);
    }
  }

  // Chóp thép (kích dần lên từ trong lõi).
  let spire = null;
  if (spireH) {
    spire = new THREE.Group();
    const sm = reg(capMaterial(P.spire.color ?? 0xc7d0d8, { cap: CUT.steel, metalness: 0.4, roughness: 0.35 }));
    const a = new THREE.Mesh(new THREE.CylinderGeometry(P.spire.r * 0.35, P.spire.r, spireH * 0.75, 12), sm);
    a.geometry.translate(0, spireH * 0.375, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, P.spire.r * 0.35, spireH * 0.25, 8), sm);
    b.geometry.translate(0, spireH * 0.875, 0);
    for (const m of [a, b]) { m.castShadow = true; spire.add(m); }
    group.add(spire);
  }

  // Quả lắc giảm chấn (Taipei 101): treo bằng 8 cáp, không bị cắt để luôn thấy trong mặt cắt.
  let damper = null;
  if (P.damper) {
    const d = P.damper, y0 = floorY[d.floor], y1 = floorY[Math.min(N - 1, d.floor + d.floors)];
    damper = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(d.D / 2, 32, 20), new THREE.MeshStandardMaterial({ color: 0xf2b632, metalness: 0.55, roughness: 0.3 }));
    ball.position.y = y0 + d.D / 2 + 2;
    ball.castShadow = true;
    damper.add(ball);
    const cm = new THREE.MeshStandardMaterial({ color: 0x39424c });
    for (let i = 0; i < 8; i++) {
      const [sx, sz] = dir(i * Math.PI / 4), top = y1 - 0.5, bot = ball.position.y;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, top - bot, 6), cm);
      c.position.set(sx * d.D * 0.42, (top + bot) / 2, sz * d.D * 0.42);
      damper.add(c);
    }
    for (let i = 0; i < 8; i++) { // pít-tông giảm chấn bên dưới
      const [sx, sz] = dir(i * Math.PI / 4 + 0.2);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, d.D * 0.75, 8), cm);
      c.position.set(sx * d.D * 0.65, y0 + 1.2, sz * d.D * 0.65);
      c.rotation.set(Math.PI / 2 - 0.25, 0, 0); c.rotation.y = i * Math.PI / 4 + 0.2;
      damper.add(c);
    }
    group.add(damper);
  }

  // Ván khuôn leo trên đỉnh lõi + cần cẩu leo theo.
  let form = null; const cranes = [];
  if (!masonry && P.core) {
    form = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, P.core.sides), reg(capMaterial(0xff8a1f, { cap: 0xcc5a00 })));
    form.rotation.y = P.core.rot ?? 0;
    form.castShadow = true;
    group.add(form);
    for (let i = 0; i < P.cranes; i++) {
      const c = makeTowerCrane({ height: P.craneH, jib: P.craneJib, counterJib: 12 });
      group.add(c);
      cranes.push(c);
    }
  }
  // Giàn giáo gỗ quanh tầng đang xây (masonry).
  let scaf = null;
  if (masonry) {
    const n = 28;
    scaf = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 5), reg(capMaterial(PALETTE.wood, { cap: null })), n * 2 + 1);
    scaf.frustumCulled = false; scaf.castShadow = true;
    group.add(scaf);
  }

  // Phần phụ theo công trình (cứu tháp Pisa...).
  const extras = (P.extras || []).map(name => EXTRAS[name](P, { group, reg, floorY, structTop }));

  // ---------- tư thế từng tầng (nghiêng) ----------
  const tiltAt = p => (P.tilt ? THREE.MathUtils.degToRad(interp(P.tilt.curve, p)) : 0);
  const floorS = f => sF + ((f + lead) / X) * (sS - sF); // s khi lõi/đá của tầng f bắt đầu
  const builtTilt = floors.map((_, f) => tiltAt(inverse(tl, floorS(f))));
  const frames = floors.map(() => new THREE.Matrix4());
  const foundFrame = new THREE.Matrix4();
  const Xax = new THREE.Vector3(1, 0, 0);
  function computeFrames(p) {
    const th = tiltAt(p), k = P.tilt?.correct ?? 0;
    foundFrame.makeRotationAxis(Xax, th);
    const pos = new THREE.Vector3();
    for (let f = 0; f < N; f++) {
      const a = th - k * builtTilt[f];
      frames[f].makeRotationAxis(Xax, a).setPosition(pos);
      pos.add(new THREE.Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(floors[f].h));
    }
    return pos; // đỉnh kết cấu
  }

  // ---------- tiến độ ----------
  const m4 = new THREE.Matrix4(), lm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const KIND_LAG = { core: 0, glass: lead + lag, frame: lead, slab: lead, col: lead, mega: lead, belt: lead + 2 };
  let cur = { s: 0, x: 0, fp: 0, sp: 0, top: new THREE.Vector3() };
  const built = k => masonry ? cur.x : cur.x - (KIND_LAG[k] ?? lead);
  function partMatrix(pt, f, frac) {
    const h = pt.h * frac;
    e.set(0, pt.rot || 0, pt.rz || 0, 'YXZ');
    q.setFromEuler(e);
    pv.set(pt.x, pt.y + h / 2, pt.z);
    if (pt.rz) pv.y = pt.y + pt.h / 2; // dốc: giữ tâm
    if (pt.k === 'pile') pv.y = pt.y + pt.h - h / 2; // cọc khoan từ trên xuống
    sv.set(pt.w, Math.max(h, 1e-3), pt.d);
    lm.compose(pv, q, sv);
    return m4.multiplyMatrices(f < 0 ? foundFrame : frames[f], lm);
  }

  const api = {
    group, radius, topY, structTop, floors: N, floorY,
    stateAt,
    setProgress(p) {
      const s = stateAt(p);
      cur.s = s;
      cur.fp = clamp01(s / sF);
      cur.x = clamp01((s - sF) / (sS - sF)) * X;
      cur.sp = clamp01((s - sS) / (1 - sS));
      cur.top.copy(computeFrames(p));
      for (const b of inst) {
        b.items.forEach((it, i) => {
          let frac;
          if (it.f < 0) {
            if (it.phase === 'raft' || it.phase === 'found') frac = masonry ? cur.fp : clamp01((cur.fp - 0.6) / 0.4);
            else frac = clamp01((cur.fp - +it.phase.slice(4) * 0.55) / 0.05); // cọc khoan lần lượt, từ tâm ra
          } else frac = api.ruinFloor != null && it.f >= api.ruinFloor ? 0 : clamp01(built(b.k) - it.f);
          b.im.setMatrixAt(i, frac > 0 ? partMatrix(it.pt, it.f, frac) : ZERO);
        });
        b.im.instanceMatrix.needsUpdate = true;
      }
      // Bóng ma: tầng chưa có kính/đá.
      if (ghost) {
        const shown = masonry ? cur.x : cur.x - lead - lag;
        for (const { im, its } of Object.values(ghost.ims)) {
          its.forEach((it, i) => {
            if (it.f < shown - 0.5) return im.setMatrixAt(i, ZERO);
            const pc = it.pc;
            e.set(0, pc.rot || 0, 0); q.setFromEuler(e);
            pv.set(pc.x, floorY[it.f] + floors[it.f].h / 2, pc.z); sv.set(pc.w * 1.003, floors[it.f].h, pc.d * 1.003);
            im.setMatrixAt(i, m4.compose(pv, q, sv));
          });
          im.instanceMatrix.needsUpdate = true;
        }
        if (ghost.spire) ghost.spire.visible = cur.sp < 1;
      }
      if (spire) { spire.visible = cur.sp > 0; spire.scale.set(1, Math.max(cur.sp, 1e-3), 1); spire.position.copy(cur.top); }
      if (damper) damper.visible = built('slab') > P.damper.floor + P.damper.floors;
      // Ván khuôn + cần cẩu theo đỉnh lõi.
      const coreF = Math.min(N, cur.x), building = cur.s > sF && coreF < N - 0.01;
      const coreTopY = coreF >= N ? structTop : floorY[Math.floor(coreF)] + floors[Math.floor(coreF)].h * (coreF % 1);
      if (form) {
        form.visible = building;
        const fr = P.core.R * 2 + 2.4;
        form.scale.set(fr, P.floorH * 1.7, fr);
        form.position.set(0, coreTopY - P.floorH * 0.5, 0);
      }
      const halted = (P.cranesStay ?? !!P.timeline) && cur.s < 1;
      cranes.forEach((c, i) => {
        c.visible = cur.s > sF && (cur.sp < 0.6 || halted);
        const a = i * 2 * Math.PI / cranes.length + 0.5, r = (P.core.R + 4) * (cranes.length > 1 ? 1 : 0);
        const slabTop = Math.max(0, built('slab'));
        const yTop = Math.max(coreTopY, slabTop >= N ? structTop : floorY[Math.min(N - 1, Math.floor(slabTop))] ?? 0);
        c.position.set(Math.sin(a) * r, Math.max(0.3, yTop - P.craneH + 14), Math.cos(a) * r);
        setCrane(c, { slewDeg: (i * 137 + p * 2600) % 360, trolley: 0.35 + 0.45 * Math.abs(Math.sin(p * 40 + i)), drop: 0.25 + 0.2 * Math.abs(Math.cos(p * 33 + i)) });
      });
      if (scaf) {
        const fx = Math.min(N - 1, Math.floor(cur.x)), on = cur.s > sF && cur.x < N - 0.02;
        scaf.visible = on;
        if (on) {
          const fl = floors[fx], pc = fl.fp[0], R = Math.max(pc.w, pc.d) / 2 + 1.4, n = (scaf.count - 1) / 2;
          for (let i = 0; i < n; i++) {
            const a = i * 2 * Math.PI / n, h = fl.h * 1.4;
            for (const [j, rr] of [[0, R], [1, R + 1.2]]) {
              lm.compose(pv.set(Math.sin(a) * rr, h / 2 - 0.5, Math.cos(a) * rr), q.identity(), sv.set(1, h, 1));
              scaf.setMatrixAt(i * 2 + j, m4.multiplyMatrices(frames[fx], lm));
            }
          }
          lm.compose(pv.set(0, fl.h * (cur.x - fx) + 0.2, 0), q.identity(), sv.set((R + 0.6) * 2, 0.25, (R + 0.6) * 2));
          scaf.setMatrixAt(scaf.count - 1, ZERO);
          scaf.instanceMatrix.needsUpdate = true;
        }
      }
      // Bề mặt cũ dần sau khi bỏ hoang.
      if (P.age) {
        const a = clamp01((p - P.age.from) / (1 - P.age.from)) * (P.age.amount ?? 0.35);
        for (const k of ['core', 'slab', 'col', 'mega', 'frame', 'glass']) if (materials[k]) materials[k].color.set(MAT[k].color).lerp(new THREE.Color(0x6e6556), a);
      }
      extras.forEach(x => x.update(p, s));
    },
    heightAt(p) { api.setProgress(p); return cur.top.y; },
    frontier(p) {
      api.setProgress(p);
      const f = Math.min(N - 1, Math.max(0, Math.floor(cur.x)));
      if (cur.s < sF) return new THREE.Vector3(footR * 0.5, 0, footR * 0.5);
      if (cur.sp > 0) return new THREE.Vector3(0, structTop + spireH * cur.sp, 0);
      const y = masonry ? cur.x - f : 1;
      return new THREE.Vector3(0, floors[f].h * y, 0).applyMatrix4(frames[f]);
    },
    // Mặt cắt: bỏ phần có toạ độ > offset theo trục; mặt sau các khối tô màu cấu kiện.
    setCut(c) {
      const key = c ? c.axis + c.offset : null;
      if (key === api._cutKey) return;
      api._cutKey = key;
      const planes = c ? [new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset)] : [];
      api.setClip(planes);
    },
    setClip(planes) {
      clipPlanes.length = 0; clipPlanes.push(...planes);
      for (const m of [...mats, ...api.clipTargets]) m.clippingPlanes = clipPlanes.length ? clipPlanes : null;
    },
    ruinFloor: null, // props/tower_ruins.js: các tầng từ đây trở lên coi như đã đổ
    ghostGroup: ghost?.group ?? null, // props/tower_ghost.js đưa nhóm này ra làm đạo cụ để ẩn được theo cảnh
    clipTargets: [], // vật liệu của đạo cụ muốn bị cắt cùng công trình (vd. khối đất props/tower_soil)
    // Dao động gió (props/tower_sway): lệch đỉnh dx (m) và quả lắc ngược pha.
    setSway(dx = 0, damp = 0) {
      const a = Math.atan2(dx, structTop);
      group.rotation.z = -a;
      if (damper) damper.children[0].position.x = -damp;
    },
  };

  // ---------- giai đoạn & góc máy ----------
  const toP = s => inverse(tl, s);
  const segS = masonry
    ? [['foundation', 'Móng', 0, sF], ['lower', 'Các tầng dưới', sF, sF + (sS - sF) * 0.4], ['upper', 'Các tầng trên', sF + (sS - sF) * 0.4, sS * 0.97], ['top', 'Tầng đỉnh', sS * 0.97, 1]]
    : [['foundation', 'Móng cọc và bè', 0, sF], ['core', 'Lõi bê tông leo trước', sF, sF + (sS - sF) * 0.35],
      ['floors', 'Sàn và vách kính theo sau', sF + (sS - sF) * 0.35, sF + (sS - sF) * 0.8], ['topout', 'Cất nóc', sF + (sS - sF) * 0.8, sS],
      ['spire', spireH ? 'Kích chóp và hoàn thiện' : 'Hoàn thiện', sS, 1]];
  const sEnd = tl.at(-1)[1];
  api.stages = segS.filter(([, , a]) => a < sEnd - 1e-6).map(([id, label, a, b]) => ({ id, label, from: toP(a), to: Math.min(1, toP(Math.min(b, sEnd))) }));
  for (let i = 1; i < tl.length; i++) if (tl[i][1] === tl[i - 1][1] && tl[i][0] > tl[i - 1][0])
    api.stages.push({ id: api.stages.some(s => s.id === 'halt') ? 'halt2' : 'halt', label: 'Dừng thi công', from: tl[i - 1][0], to: tl[i][0] });
  api.stages.sort((a, b) => a.from - b.from);

  // Tháp dở dang: góc máy theo phần đã xây ở cuối phim (cộng một phần bóng ma), không theo chiều cao thiết kế.
  api.setProgress(1);
  const endTop = cur.top.y, unfinished = sEnd < sS;
  const Hs = unfinished ? Math.min(structTop, endTop * 1.15) : structTop, H = unfinished ? Hs * 1.1 : topY, cy = H * 0.47, R = footR;
  const big = Math.max(H, R * 3);
  api.views = {
    hero: { preset: 'orbit', center: [0, cy, 0], radius: big * 1.5, height: -cy + H * 0.3, startDeg: 30, sweep: 25, lookUp: 0, fov: 38 },
    wide: { preset: 'orbit', center: [0, H * 0.42, 0], radius: big * 2.1, height: H * 0.15, startDeg: 140, sweep: 35 },
    low: { preset: 'orbit', center: [0, 2, 0], radius: R * 2.6 + 20, height: 0, startDeg: 210, sweep: 18, lookUp: Hs * 0.55, fov: 55 },
    top: { preset: 'orbit', center: [0, Hs * 0.7, 0], radius: R * 3 + Hs * 0.15, height: Hs * 0.55, startDeg: 0, sweep: 30, lookUp: Hs * 0.1 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: R * 0.35, cutTo: 0, center: [0, Math.min(cy, R * 2.2), 0], radius: Math.min(big * 1.4, R * 5 + 60), height: R * 0.8, startDeg: 82, sweep: 14, fov: 40 },
    cutWide: { preset: 'sectionCut', axis: 'x', cutFrom: R * 0.35, cutTo: 0, center: [0, cy, 0], radius: big * 1.4, height: -cy + Hs * 0.45, startDeg: 85, sweep: 10, fov: 38 },
    foundation: { preset: 'sectionCut', axis: 'x', cutFrom: 0.01, cutTo: 0, center: [0, -(F.pileL ?? raftT * 3) * 0.35, 0], radius: R * 2.4 + 30, height: R * 0.7 + 20, startDeg: 55, sweep: 16, fov: 40 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.45, 0.9], fromDist: R * 4 + 40, toDist: R * 1.6 + 15 },
    crown: { preset: 'orbit', center: [0, Hs * 0.92, 0], radius: R * 3.2 + 60, height: Hs * 0.08, startDeg: 300, sweep: 25, lookUp: spireH * 0.25 },
    // Thêm góc khác hẳn nhau cho cảnh nhiều đoạn (đợt 2).
    profile: { preset: 'orbit', center: [0, H * 0.5, 0], radius: big * 4.2, height: -H * 0.3, startDeg: 250, sweep: 5, fov: 16 },
    aerial: { preset: 'orbit', center: [0, 0, 0], radius: big * 1.1, height: big * 1.5, startDeg: 200, sweep: 22, lookUp: H * 0.1, fov: 45 },
    street: { preset: 'orbit', center: [0, Hs * 0.3, 0], radius: big * 0.95, height: -Hs * 0.3 + 14, startDeg: 330, sweep: 10, fov: 50 },
    facade: { preset: 'dolly', from: [R * 2.6 + 30, Hs * 0.3, -R * 1.6 - 20], to: [R * 2.6 + 30, Hs * 0.42, R * 1.6 + 20], target: [0, Hs * 0.33, -R * 0.4], targetEnd: [0, Hs * 0.45, R * 0.4], fov: 45 },
    riseDolly: { preset: 'dolly', from: [R * 2.3 + 20, 4, R * 1.4 + 10], to: [R * 2.3 + 20, Hs * 0.92, R * 1.4 + 10], target: [0, Hs * 0.15, 0], targetEnd: [0, Hs * 0.98, 0], fov: 50 },
    spireUp: { preset: 'orbit', center: [0, Hs * 0.96, 0], radius: R * 1.1 + 30, height: -6, startDeg: 160, sweep: 20, lookUp: Math.max(spireH * 0.3, 8), fov: 44 },
    pilesClose: { preset: 'sectionCut', axis: 'x', cutFrom: 0.01, cutTo: 0, center: [0, -(F.pileL ?? raftT * 3) * 0.6, 0], radius: R * 1.1 + 15, height: 4, startDeg: 80, sweep: 12, fov: 46 },
    raftTop: { preset: 'orbit', center: [0, 0, 0], radius: R * 1.5 + 30, height: 22, startDeg: 300, sweep: 20, fov: 44 },
    baseClose: { preset: 'orbit', center: [0, 12, 0], radius: R * 1.9 + 25, height: 8, startDeg: 120, sweep: 20, lookUp: 10, fov: 45 },
    midClose: { preset: 'orbit', center: [0, Hs * 0.5, 0], radius: R * 2.2 + 30, height: 12, startDeg: 20, sweep: 25, fov: 42 },
    cutZ: { preset: 'sectionCut', axis: 'z', cutFrom: R * 0.35, cutTo: 0, center: [0, Math.min(cy, R * 2.2), 0], radius: Math.min(big * 1.4, R * 5 + 60), height: R * 0.5, startDeg: 5, sweep: 14, fov: 40 },
    cutTop: { preset: 'sectionCut', axis: 'x', cutFrom: R * 0.35, cutTo: 0, center: [0, Hs * 0.82, 0], radius: R * 3.6 + 50, height: 6, startDeg: 80, sweep: 10, fov: 40 },
    topDown: { preset: 'orbit', center: [0, 0, 0], radius: R * 0.25 + 4, height: H * 1.15 + 120, startDeg: 30, sweep: 40, fov: 38 },
    designWide: { preset: 'orbit', center: [0, topY * 0.45, 0], radius: topY * 1.45, height: -topY * 0.3, startDeg: 30, sweep: 20, fov: 38 }, // toàn bộ thiết kế (cả phần bóng mờ)
    foundation2: { preset: 'sectionCut', axis: 'z', cutFrom: 0.01, cutTo: 0, center: [0, -(F.pileL ?? raftT * 3) * 0.5, 0], radius: R * 2 + 25, height: R * 0.4 + 10, startDeg: 10, sweep: 18, fov: 42 },
    coreClose: { preset: 'zoomDetail', target: 'frontier', dir: [-0.8, 0.35, 0.6], fromDist: R * 1.7 + 25, toDist: R * 0.8 + 12, fovFrom: 45, fovTo: 38 },
  };
  if (P.damper) {
    const dy = floorY[P.damper.floor] + 5;
    api.views.damper = { preset: 'sectionCut', axis: 'x', cutFrom: 0.01, cutTo: 0, center: [0, dy, 0], radius: 70, height: 4, startDeg: 70, sweep: 12, fov: 40 };
    api.views.damper2 = { preset: 'sectionCut', axis: 'z', cutFrom: 0.01, cutTo: 0, center: [0, dy + 2, 0], radius: 34, height: -3, startDeg: 330, sweep: 14, fov: 50 };
    api.views.damperWide = { preset: 'sectionCut', axis: 'x', cutFrom: 0.01, cutTo: 0, center: [0, dy, 0], radius: 190, height: 50, startDeg: 120, sweep: 10, fov: 40 };
    api.views.damperUp = { preset: 'sectionCut', axis: 'x', cutFrom: 0.01, cutTo: 0, center: [0, dy + 6, 0], radius: 26, height: -10, startDeg: 40, sweep: 16, fov: 55 };
  }
  api.setProgress(1);
  return api;
}

// ---------- phần phụ ----------
const EXTRAS = {
  // Cứu tháp Pisa (1990–2001): 600 t thỏi chì phía bắc (1993), cáp thép neo, khoan rút đất dưới móng phía bắc (1999–2001).
  // Hướng nghiêng: +z = nam; đối trọng/khoan đặt ở -z (bắc).
  pisaRescue(P, { group, reg }) {
    const R = P.rescue, g = new THREE.Group(); group.add(g);
    const lead = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.55, 0.8), reg(capMaterial(0x5d6670, { cap: 0x3c434a, metalness: 0.4 })), 60);
    let i = 0;
    for (let l = 0; l < 6; l++) for (let k = 0; k < 10; k++) {
      const a = Math.PI + (k - 4.5) * 0.11;
      lead.setMatrixAt(i++, new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * 10.6, 0.3 + l * 0.58, Math.cos(a) * 10.6),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(1, 1, 1)));
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.6, 8, 48, Math.PI * 0.55), reg(capMaterial(0xb9b5ac, { cap: CUT.raft })));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI * 0.225; ring.position.y = 0.3;
    const cm = reg(capMaterial(0x2b3036, { cap: null }));
    const cables = [-1, 1].map(sg => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), cm);
      c.userData.sg = sg; g.add(c); return c;
    });
    const anchors = [-1, 1].map(sg => { const a = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 4), reg(capMaterial(0x7a8590, { cap: CUT.steel })));
      a.position.set(sg * 14, 3, -95); g.add(a); return a; });
    const drills = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 6), reg(capMaterial(0x404850, { cap: 0x22262a })), 12);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 6), reg(capMaterial(0x8b8f94, { cap: CUT.raft })));
    pit.position.set(0, -1.6, -24);
    g.add(lead, ring, drills, pit);
    const dirV = new THREE.Vector3();
    return {
      update(p) {
        const gone = p >= (R.removeAt ?? 2); // tháo đối trọng, cáp, khoan sau khi xong
        lead.visible = ring.visible = p >= R.counterweight && !gone;
        const cOn = p >= R.cables && !gone;
        cables.forEach((c, k) => {
          c.visible = cOn;
          const from = new THREE.Vector3(anchors[k].position.x * 0.2, 17, -7.6), to = anchors[k].position.clone().add(new THREE.Vector3(0, 2.5, 0));
          c.position.copy(from).add(to).multiplyScalar(0.5);
          dirV.subVectors(to, from); c.scale.set(1, dirV.length(), 1);
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.normalize());
        });
        anchors.forEach(a => (a.visible = cOn));
        const dOn = p >= R.drill, df = clamp01((p - R.drill) / Math.max(1e-3, 1 - R.drill));
        drills.visible = pit.visible = dOn && !gone;
        for (let k = 0; k < 12; k++) { // ống khoan nghiêng từ hố phía bắc chui xuống dưới móng
          const x = (k - 5.5) * 1.1, L = 8 + 14 * Math.min(1, df * 3);
          const from = new THREE.Vector3(x, -1.5, -22), to = new THREE.Vector3(x, -6.5, -22 + L);
          dirV.subVectors(to, from);
          drills.setMatrixAt(k, new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5),
            new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.clone().normalize()), new THREE.Vector3(1, dirV.length(), 1)));
        }
        drills.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
