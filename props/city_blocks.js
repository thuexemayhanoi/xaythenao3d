// Thành phố nhiều tòa nhà (InstancedMesh): làm nền đô thị hoặc chính là chủ thể (Kangbashi, Ordos).
// Lưới ô phố (cell, đường rộng road) trong vành [inner, outer] quanh gốc; mỗi ô vài khối nhà.
// Tham số chính:
//   style: 'modern' (tháp văn phòng/căn hộ) | 'residential' (dãy căn hộ bản mỏng 12–30 tầng) | 'low' (nhà thấp)
//   grow: [p0, p1] → các tòa mọc lên lần lượt theo tiến độ (từ trung tâm ra); không có = luôn đứng sẵn
//   empty: true → cửa sổ tối, không đèn (thành phố bỏ trống); lit: tỉ lệ cửa sổ sáng (0..1)
//   avoid: [{x, z, w, d}] vùng chừa trống (công trình chính, sông, quảng trường)
//   axis: {width} trục quảng trường dọc z ở giữa (kiểu Kangbashi)
import * as THREE from 'three';
import { rng } from '../kit/noise.js';

const STYLES = {
  modern: { minF: 8, maxF: 40, tallF: 70, tallP: 0.12, colors: [0xdfe7ee, 0xc9d8e6, 0xeef0f2, 0xb9cbe0, 0xe9e1d3], foot: [22, 40], per: [1, 3] },
  residential: { minF: 12, maxF: 30, tallF: 34, tallP: 0.08, colors: [0xf2e6cf, 0xefe9de, 0xe6d3b8, 0xf4efe6, 0xd9cdb8], foot: [14, 52], per: [2, 4], slab: true },
  low: { minF: 2, maxF: 6, tallF: 9, tallP: 0.1, colors: [0xf1e4cc, 0xe8d7bd, 0xf5f0e6, 0xd8c7ad], foot: [12, 22], per: [3, 6] },
};
const CLASSES = [{ rows: 6, max: 8 }, { rows: 16, max: 22 }, { rows: 34, max: 1e9 }];
const FLOOR = 3.2;

function facadeTexture(rows, { lit = 0, seed = 1 }) {
  const cv = document.createElement('canvas'), cols = 8, cw = 16, rh = 16;
  cv.width = cols * cw; cv.height = rows * rh;
  const g = cv.getContext('2d'), r = rng(seed);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    g.fillStyle = r() < lit ? '#ffe39a' : (r() < 0.5 ? '#8ea3b6' : '#a3b5c4');
    g.fillRect(x * cw + 3, y * rh + 4, cw - 6, rh - 7);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export default function cityBlocks({ seed = 4, inner = 300, outer = 1400, cell = 120, road = 24, style = 'modern', density = 0.9,
  grow = null, empty = false, lit = 0, avoid = [], axis = null, roads = true, trees = true, heightScale = 1 }) {
  const S = STYLES[style] || STYLES.modern, rand = rng(seed);
  const group = new THREE.Group();
  const blds = [], roadSegs = [], treePts = [];
  const blocked = (x, z, m = 0) => avoid.some(a => Math.abs(x - a.x) < a.w / 2 + m && Math.abs(z - a.z) < a.d / 2 + m)
    || (axis && Math.abs(x) < axis.width / 2 + m);
  const n = Math.ceil(outer / cell);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const cx = i * cell, cz = j * cell, r = Math.hypot(cx, cz);
    if (r < inner || r > outer) continue;
    if (roads && !avoid.some(a => Math.abs(cx - a.x) < a.w / 2 + cell / 2 && Math.abs(cz - a.z) < a.d / 2 + cell / 2)) { roadSegs.push([cx - cell / 2, cz, cell, road, 0]); roadSegs.push([cx, cz - cell / 2, road, cell, 0]); }
    if (blocked(cx, cz, cell * 0.35) || rand() > density) continue;
    const k = S.per[0] + Math.floor(rand() * (S.per[1] - S.per[0] + 1)), inside = cell - road - 6;
    for (let b = 0; b < k; b++) {
      let w, d;
      if (S.slab) { w = S.foot[1] * (0.7 + rand() * 0.3); d = S.foot[0]; if (rand() < 0.5) [w, d] = [d, w]; }
      else { w = S.foot[0] + rand() * (S.foot[1] - S.foot[0]); d = S.foot[0] + rand() * (S.foot[1] - S.foot[0]); }
      w = Math.min(w, inside); d = Math.min(d, inside);
      const x = cx + (rand() - 0.5) * (inside - w), z = cz + (rand() - 0.5) * (inside - d);
      if (blds.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 4 && Math.abs(o.z - z) < (o.d + d) / 2 + 4)) continue;
      const tall = rand() < S.tallP;
      const floors = Math.round((tall ? S.maxF + rand() * (S.tallF - S.maxF) : S.minF + rand() * (S.maxF - S.minF)) * heightScale);
      blds.push({ x, z, w, d, floors, color: S.colors[Math.floor(rand() * S.colors.length)], r: Math.hypot(x, z), jit: rand() });
    }
    if (trees) for (let t = 0; t < 4; t++) treePts.push([cx - cell / 2 + road * 0.9 + rand() * (cell - road), cz - cell / 2 + road * 0.75]);
  }
  // Thứ tự mọc: gần tâm trước, có xáo trộn.
  const rs = blds.map(b => b.r), r0 = Math.min(...rs), r1 = Math.max(...rs);
  blds.forEach(b => (b.t = THREE.MathUtils.clamp(((b.r - r0) / (r1 - r0 + 1)) * 0.75 + b.jit * 0.25, 0, 1)));

  // Thân nhà: 3 lớp theo số tầng để cửa sổ đúng tỉ lệ.
  const geo = new THREE.BoxGeometry(1, 1, 1), c = new THREE.Color();
  const classes = CLASSES.map((cl, ci) => {
    const list = blds.filter(b => b.floors <= cl.max && (ci === 0 || b.floors > CLASSES[ci - 1].max));
    list.forEach(b => (b.floors = Math.max(2, b.floors)));
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: facadeTexture(cl.rows, { lit: empty ? 0 : lit, seed: seed + ci }), roughness: 0.75 });
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    im.count = list.length;
    im.castShadow = im.receiveShadow = true;
    list.forEach((b, i) => im.setColorAt(i, c.set(b.color)));
    group.add(im);
    return { list, im };
  });
  const roofs = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.9 }), Math.max(1, blds.length));
  roofs.castShadow = true;
  group.add(roofs);
  if (roadSegs.length) {
    const rm = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6b6e73, roughness: 0.95 }), roadSegs.length);
    roadSegs.forEach(([x, z, w, d], i) => rm.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 0.08, z), new THREE.Quaternion(), new THREE.Vector3(w + 0.1, 0.16, d + 0.1))));
    rm.receiveShadow = true;
    group.add(rm);
  }
  if (treePts.length) {
    const tm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5fae4a, roughness: 0.9 }), treePts.length);
    treePts.forEach(([x, z], i) => tm.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 3, z), new THREE.Quaternion(), new THREE.Vector3(3.2, 3.4, 3.2))));
    tm.castShadow = true;
    group.add(tm);
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let lastF = -1;
  const place = f => {
    let ri = 0;
    for (const { list, im } of classes) {
      list.forEach((b, i) => {
        const g = grow ? THREE.MathUtils.clamp((f - b.t) / 0.06, 0, 1) : 1;
        const h = b.floors * FLOOR * g;
        im.setMatrixAt(i, g > 0 ? m4.compose(p.set(b.x, h / 2, b.z), q, s.set(b.w, h, b.d)) : m4.makeScale(0, 0, 0));
        roofs.setMatrixAt(ri++, g >= 1 ? m4.compose(p.set(b.x, h + 0.4, b.z), q, s.set(b.w + 0.6, 0.8, b.d + 0.6)) : m4.makeScale(0, 0, 0));
      });
      im.instanceMatrix.needsUpdate = true;
    }
    roofs.instanceMatrix.needsUpdate = true;
  };
  place(1);
  return {
    group,
    update({ progress }) {
      if (!grow) return;
      const f = THREE.MathUtils.clamp((progress - grow[0]) / (grow[1] - grow[0]), 0, 1.2);
      if (f !== lastF) { place(f); lastF = f; }
    },
    anchor(i) { const b = blds[i % blds.length]; return new THREE.Vector3(b.x, b.floors * FLOOR, b.z); },
    count: blds.length,
  };
}
