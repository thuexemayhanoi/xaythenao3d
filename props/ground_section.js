// Khối đất cắt lớp (ground section): dựng các mặt cắt của một khối đất nhiều lớp màu, có lỗ khoét
// cho hầm/kết cấu, mặt trên theo địa hình (núi, đáy biển, phố) và lớp nước trong suốt.
//
// Dùng hai cách:
//  1. builders/tunnel.js gọi makeGroundSection(...) với hàm stack(x,z) mô tả cột đất tại mỗi điểm
//     (lớp tự nhiên đã bị đào, đất lấp, nước) và holes(x,z) (hầm, đốt hầm, tường vây...).
//  2. Đạo cụ độc lập "ground_section" trong episode.json: khối đất cắt lớp tĩnh, không hầm.
//     { "type": "ground_section", "L": 300, "D": 120, "bottom": -60, "surface": 0,
//       "layers": [{ "color": 8176474, "bottom": -2 }, { "color": 15253872, "bottom": -20 }, ...],
//       "water": { "level": 5 } }
//
// Hình học: mỗi mặt là dải cột theo một trục (s); trong mỗi cột, mỗi lớp là một hình thang
// [lo,hi] trừ đi các khoảng lỗ. Không cần phép toán khối (CSG), dựng lại mỗi khung rất rẻ.
import * as THREE from 'three';

export const SOIL = {
  grass: 0x7cc35a, topsoil: 0x9b7448, sand: 0xe8c170, silt: 0xd9b27c, clay: 0xc98a4b, softClay: 0x9c8a6e,
  gravel: 0xc7b299, chalk: 0xeee8d6, greyChalk: 0xd3cfbd, chalkMarl: 0x8fb0c4, gault: 0x5d6a80,
  weathered: 0xd09a62, rock: 0xa88f86, granite: 0xb98d8d, gneiss: 0x9c8fa6, deepRock: 0x7e7590,
  fill: 0xd8b98c, water: 0x2f9be0, asphalt: 0x50555c, seabed: 0xc9b48a,
};

// v: số | [[x,y],...] (nội suy tuyến tính, kẹp hai đầu) → hàm f(x)
export function profile(v, fallback = 0) {
  if (v == null) return () => fallback;
  if (typeof v === 'number') return () => v;
  if (typeof v === 'function') return v;
  const pts = [...v].sort((a, b) => a[0] - b[0]);
  return x => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
      }
    }
    return pts[pts.length - 1][1];
  };
}


// Vân đất: sỏi, vệt phân lớp, loang màu theo toạ độ thế giới (shader), để mặt cắt không trơn như tờ giấy.
// kind: 'soil' (mặt cắt) | 'top' (mặt đất trên: cỏ/đá lấm tấm)
export function soilGrain(material, { kind = 'soil', amount = 1 } = {}) {
  material.onBeforeCompile = sh => {
    sh.uniforms.grainAmt = { value: amount };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGW; uniform float grainAmt;
float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 p = vGW;
  float big = gn(p * 0.012) - 0.5;
  float fine = gn(p * 2.6) - 0.5, fine2 = gn(p * 6.5 + 3.0) - 0.5;
  float k = 1.0 + big * 0.1 + fine * 0.07 + fine2 * 0.05;
  ${kind === 'top' ? `k *= 1.0 - 0.07 * smoothstep(0.66, 0.72, gn(p * 0.9 + 7.0));`
    : `float strata = sin(p.y * 2.3 + gn(p * vec3(0.02, 0.0, 0.02)) * 10.0 + gn(p * 0.15) * 1.6);
  k *= 1.0 - 0.13 * smoothstep(0.9, 0.99, strata);
  float strata2 = sin(p.y * 7.1 + gn(p * vec3(0.05, 0.0, 0.05)) * 6.0);
  k *= 1.0 - 0.06 * smoothstep(0.85, 0.98, strata2);
  k *= 1.0 - 0.1 * smoothstep(0.8, 0.84, gn(p * 1.4 + 11.0));`}
  diffuseColor.rgb *= mix(1.0, k, grainAmt);
}`);
  };
  material.customProgramCacheKey = () => 'soilGrain-' + kind;
  return material;
}

// [lo,hi] trừ các khoảng lỗ (đã sắp, đã gộp) → danh sách đoạn còn lại
function subtract(lo, hi, holes, out) {
  out.length = 0;
  if (hi - lo < 1e-4) return out;
  let a = lo;
  for (const [h0, h1] of holes) {
    if (h1 <= a) continue;
    if (h0 >= hi) break;
    if (h0 > a) out.push([a, Math.min(h0, hi)]);
    a = Math.max(a, h1);
    if (a >= hi) break;
  }
  if (hi - a > 1e-4) out.push([a, hi]);
  return out;
}
export function mergeIntervals(list) {
  if (list.length < 2) return list.map(x => [x[0], x[1]]);
  list.sort((p, q) => p[0] - q[0]);
  const out = [list[0].slice()];
  for (let i = 1; i < list.length; i++) {
    const last = out[out.length - 1];
    if (list[i][0] <= last[1]) last[1] = Math.max(last[1], list[i][1]);
    else out.push(list[i].slice());
  }
  return out;
}

// Mẫu dọc trục: chia đều + các điểm gãy (nhân đôi ±eps để có cạnh đứng sắc).
export function samples(a, b, n, breaks = [], eps = 0.02) {
  const s = [];
  for (let i = 0; i <= n; i++) s.push(a + (b - a) * i / n);
  for (const x of breaks) for (const d of [-eps, eps]) if (x + d > a && x + d < b) s.push(x + d);
  s.sort((p, q) => p - q);
  return s.filter((x, i) => i === 0 || x - s[i - 1] > 1e-5);
}

// cfg: { keys: [{color, transparent?, opacity?}], stack(x,z) → {bands:[[lo,hi]...] theo keys, top, topKey, water},
//        holes(x,z) → {all:[[lo,hi]...], soft:[[lo,hi]...]} (soft: chỉ khoét đất lấp/nước), softKeys: Set key }
export function makeGroundSection(cfg) {
  const group = new THREE.Group();
  group.name = 'groundSection';
  const nK = cfg.keys.length;
  const mats = cfg.keys.map(k => new THREE.MeshStandardMaterial({
    color: k.color, roughness: 0.93, metalness: 0, side: THREE.DoubleSide,
    transparent: !!k.transparent, opacity: k.opacity ?? 1, depthWrite: !k.transparent,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  }));
  mats.forEach((m, k) => { if (!cfg.keys[k].transparent) soilGrain(m); });
  const faceMeshes = mats.map((m, k) => {
    const me = new THREE.Mesh(new THREE.BufferGeometry(), m);
    me.receiveShadow = true;
    me.renderOrder = cfg.keys[k].transparent ? 2 : 0;
    group.add(me);
    return me;
  });
  const topMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  soilGrain(topMat, { kind: 'top' });
  const top = new THREE.Mesh(new THREE.BufferGeometry(), topMat);
  top.receiveShadow = true; top.castShadow = true;
  group.add(top);
  const waterKey = cfg.keys.findIndex(k => k.water);
  const waterTop = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({
    color: waterKey >= 0 ? cfg.keys[waterKey].color : 0x2f9be0, roughness: 0.25, metalness: 0.05,
    transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  waterTop.renderOrder = 3;
  group.add(waterTop);
  const keyColors = cfg.keys.map(k => new THREE.Color(k.color));

  const softSet = cfg.softKeys || new Set();
  const segA = [], segB = [];
  // Một mặt phẳng: s chạy theo samples, ánh xạ (s,y) → xyz qua put(arr, s, y).
  function face(buf, ss, at, put) {
    const cols = ss.map(s => at(s));
    const tmpL = [], tmpR = [];
    for (let i = 0; i < ss.length - 1; i++) {
      const A = cols[i], B = cols[i + 1];
      for (let k = 0; k < nK; k++) {
        const [la, ha] = A.bands[k], [lb, hb] = B.bands[k];
        if (ha - la < 1e-4 && hb - lb < 1e-4) continue;
        const hA = softSet.has(k) ? A.hs : A.ha, hB = softSet.has(k) ? B.hs : B.ha;
        const L = subtract(la, ha, hA, segA).map(x => x.slice()), R = subtract(lb, hb, hB, segB).map(x => x.slice());
        const arr = buf[k];
        if (L.length === R.length) {
          for (let j = 0; j < L.length; j++) quad(arr, put, ss[i], ss[i + 1], L[j][0], R[j][0], R[j][1], L[j][1]);
        } else {
          // số đoạn khác nhau (mép lỗ): dùng mẫu giữa cột, vẽ hình chữ nhật
          const sm = (ss[i] + ss[i + 1]) / 2, M = at(sm);
          const [lm, hm] = M.bands[k];
          const MS = subtract(lm, hm, softSet.has(k) ? M.hs : M.ha, tmpL);
          for (const [p, q] of MS) quad(arr, put, ss[i], ss[i + 1], p, p, q, q);
        }
      }
    }
    void tmpR;
  }
  const P = [0, 0, 0];
  function quad(arr, put, s0, s1, a0, a1, b1, b0) {
    // (s0,a0) (s1,a1) (s1,b1) (s0,b0)
    const v = [];
    for (const [s, y] of [[s0, a0], [s1, a1], [s1, b1], [s0, b0]]) { put(P, s, y); v.push(P[0], P[1], P[2]); }
    arr.push(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[0], v[1], v[2], v[6], v[7], v[8], v[9], v[10], v[11]);
  }
  const evalAt = (x, z) => {
    const st = cfg.stack(x, z), h = cfg.holes(x, z);
    return { bands: st.bands.map(b => [b[0], b[1]]), ha: mergeIntervals(h.all), hs: mergeIntervals([...h.all, ...h.soft]) };
  };

  // box: {x0,x1,z0,z1,bottom}; xs/zs: mẫu đã có điểm gãy
  function rebuild({ x0, x1, z0, z1, bottom, xs, zs }) {
    const buf = cfg.keys.map(() => []);
    face(buf, xs, x => evalAt(x, z1), (o, s, y) => { o[0] = s; o[1] = y; o[2] = z1; });          // mặt trước (cắt dọc)
    face(buf, xs, x => evalAt(x, z0), (o, s, y) => { o[0] = s; o[1] = y; o[2] = z0; });          // mặt sau
    face(buf, zs, z => evalAt(x1, z), (o, s, y) => { o[0] = x1; o[1] = y; o[2] = s; });          // đầu phải (cắt ngang)
    face(buf, zs, z => evalAt(x0, z), (o, s, y) => { o[0] = x0; o[1] = y; o[2] = s; });          // đầu trái
    buf.forEach((arr, k) => {
      const g = faceMeshes[k].geometry;
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.deleteAttribute('normal');
      g.computeVertexNormals();
      g.computeBoundingSphere();
    });
    // mặt trên (địa hình sau khi đào/lấp) + mặt nước
    const nx = xs.length, nz = zs.length;
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), wpos = new Float32Array(nx * nz * 3);
    let anyWater = false;
    const wet = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = (j * nx + i) * 3, st = cfg.stack(xs[i], zs[j]);
      pos[o] = xs[i]; pos[o + 1] = st.top; pos[o + 2] = zs[j];
      const c = keyColors[st.topKey] || keyColors[0];
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      wpos[o] = xs[i]; wpos[o + 2] = zs[j];
      if (st.water != null) { wpos[o + 1] = st.water; anyWater = true; wet[j * nx + i] = 1; } else wpos[o + 1] = st.top - 0.6;
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      // ô vắt ngang mép hố tròn (giếng) trên lưới vuông: bỏ, kẻo thành tam giác dốc như gai. Mép đứng thật (điểm gãy ±eps) vẫn giữ.
      const ys = [pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]], dy = Math.max(...ys) - Math.min(...ys);
      if (dy > 6) {
        const dx = xs[i + 1] - xs[i], dz = zs[j + 1] - zs[j];
        const wall = (dx < 0.3 && Math.abs(ys[0] - ys[2]) < 1 && Math.abs(ys[1] - ys[3]) < 1) || (dz < 0.3 && Math.abs(ys[0] - ys[1]) < 1 && Math.abs(ys[2] - ys[3]) < 1);
        if (!wall && dy / Math.min(dx, dz) > 3) continue;
      }
      idx.push(a, c, b, b, c, d);
    }
    const tg = top.geometry;
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    tg.computeBoundingSphere();
    waterTop.visible = anyWater;
    if (anyWater) {
      const wg = waterTop.geometry;
      wg.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
      // chỉ dựng ô có nước ở cả 4 đỉnh: ô có đỉnh khô (giếng, đảo, bờ) mà nối vào sẽ thành tam giác dốc như gai
      const widx = [];
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        if (wet[a] && wet[b] && wet[c] && wet[d]) widx.push(a, c, b, b, c, d);
      }
      wg.setIndex(widx);
      wg.computeVertexNormals();
      wg.computeBoundingSphere();
    }
    void bottom;
  }
  return { group, rebuild, materials: mats };
}

// ---- Đạo cụ độc lập: khối đất cắt lớp tĩnh ----
export default function groundSectionProp(p) {
  const L = p.L ?? 300, D = p.D ?? 120, bottom = p.bottom ?? -60;
  const surf = profile(p.surface ?? 0);
  const layers = (p.layers || [{ color: SOIL.grass, bottom: -1.5 }, { color: SOIL.sand, bottom: -15 }, { color: SOIL.clay, bottom: -35 }, { color: SOIL.rock }]);
  const bot = layers.map((l, i) => (i === layers.length - 1 ? () => bottom
    : (l.bottom && l.bottom.below != null ? (x => surf(x) - l.bottom.below) : profile(l.bottom, bottom))));
  const wl = p.water?.level;
  const keys = [...layers.map(l => ({ color: l.color })), { color: p.water?.color ?? SOIL.water, transparent: true, opacity: 0.45, water: true }];
  const W = keys.length - 1;
  const bands = keys.map(() => [0, 0]);
  const g = makeGroundSection({
    keys, softKeys: new Set([W]),
    stack(x) {
      let hi = surf(x);
      const s0 = hi;
      for (let k = 0; k < layers.length; k++) { const lo = Math.min(hi, bot[k](x)); bands[k][0] = lo; bands[k][1] = hi; hi = lo; }
      const water = wl != null && s0 < wl ? wl : null;
      bands[W][0] = s0; bands[W][1] = water ?? s0;
      return { bands, top: s0, topKey: 0, water };
    },
    holes: () => ({ all: [], soft: [] }),
  });
  const pts = Array.isArray(p.surface) ? p.surface.map(q => q[0]) : [];
  g.rebuild({ x0: -L / 2, x1: L / 2, z0: -D / 2, z1: D / 2, bottom,
    xs: samples(-L / 2, L / 2, Math.min(300, Math.ceil(L / 2)), pts), zs: samples(-D / 2, D / 2, Math.min(80, Math.ceil(D / 3))) });
  return { group: g.group, update() {} };
}
