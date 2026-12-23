// Biểu đồ cột 3D đứng trong cảnh (tiền, sản lượng, chiều cao so sánh). Cột mọc lên lần lượt trong lúc cảnh chạy.
// { type: 'bars', id, pos: [x,y,z], rotY, height: 40 (m, cột cao nhất), max?, start?: 0.1, each?: 0.18,
//   items: [{ value: 180, text: '180 tỷ NDT', label: 'dự toán 2006', color?: 0x..., ghost?: true (cột mờ: ước tính) }] }
// Mặt chữ quay về +z của đạo cụ. Neo: "<id>:0" = giữa biểu đồ, "<id>:1..n" = đỉnh từng cột.
// Quay: { preset: 'orbit', center: '<id>:0', radius: height*2.6, height: height*0.4, startDeg: rotY-12, sweep: 20 }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, mesh } from '../kit/materials.js';

const COLORS = [0xffc21a, 0x2f7fd6, 0xe8473d, 0x3aa856, 0x9b59b6, 0xff7a1a];

function textPlane(text, h, color, bg) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, font = `800 ${px}px 'Be Vietnam Pro', sans-serif`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 56; c.height = px * 1.5;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill(); }
  g.font = font; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 28, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * c.width / c.height, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  m.userData.w = h * c.width / c.height;
  return m;
}
const fit = (m, w) => { if (m.userData.w > w) m.scale.setScalar(w / m.userData.w); return m; };

export default function bars({ items, height = 40, max, start = 0.1, each = 0.18 }) {
  const g = new THREE.Group(), n = items.length, w = height * 0.3, step = w * 1.75, top = max ?? Math.max(...items.map(i => i.value));
  const slab = mesh(new RoundedBoxGeometry(step * n + w * 0.5, height * 0.05, w * 2.4, 3, height * 0.015), mat(0x22303f));
  slab.position.y = height * 0.025; g.add(slab);
  const cols = items.map((it, i) => {
    const x = (i - (n - 1) / 2) * step, h = Math.max(0.02, it.value / top) * height, geo = new RoundedBoxGeometry(w, 1, w, 3, 0.02);
    geo.translate(0, 0.5, 0);
    const col = mesh(geo, mat(it.color ?? COLORS[i % COLORS.length], it.ghost ? { transparent: true, opacity: 0.45 } : {}));
    col.position.set(x, height * 0.05, 0); g.add(col);
    const val = fit(textPlane(it.text ?? String(it.value), height * 0.13, '#ffffff', 'rgba(20,24,30,.85)'), step * 0.96); g.add(val);
    const lab = it.label && fit(textPlane(it.label, height * 0.085, '#ffffff', 'rgba(20,24,30,.85)'), step * 0.96);
    if (lab) { lab.position.set(x, height * 0.13, w * 0.62); g.add(lab); }
    return { x, h, col, val };
  });
  const tmp = new THREE.Vector3();
  return {
    group: g,
    anchor: i => g.localToWorld(i ? tmp.set(cols[(i - 1) % n].x, cols[(i - 1) % n].h, 0) : tmp.set(0, height * 0.5, 0)).clone(),
    update({ u, shown }) { // shown: đoạn trước đã cho cột mọc xong
      cols.forEach((c, i) => {
        const k = shown ? 1 : THREE.MathUtils.clamp((u - start - i * each * (n > 5 ? 4 / n : 1)) / 0.22, 0, 1), e = 1 - (1 - k) ** 3;
        c.col.scale.y = Math.max(0.001, c.h * e);
        c.val.visible = k > 0.15;
        c.val.position.set(c.x, height * 0.05 + c.h * e + height * 0.09, 0);
      });
      g.updateMatrixWorld(true);
    },
  };
}
