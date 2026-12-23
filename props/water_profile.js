// Mặt cắt dọc toàn tuyến kênh dạng bậc thang (sơ đồ 3D): đất nâu, nước xanh theo từng mức.
// { type: 'water_profile', id, pos, rotY, steps: [[len, level], ...] (m), base: -20, width: 60, vScale: 6,
//   marks: [{ at: k, text: 'Nam Vượng ~42 m' }] (cờ cắm trên đoạn k) }
// Mặc định: biển → 3 bậc lên → hồ → 3 bậc xuống → biển (Panama). Neo "<id>:k" = mặt nước đoạn thứ k.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { makeWater, WATER } from './sea.js';

function textPlane(text, h) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, font = `800 ${px}px 'Be Vietnam Pro', sans-serif`;
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 56; c.height = px * 1.5;
  g.fillStyle = 'rgba(20,24,30,0.88)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill();
  g.font = font; g.fillStyle = '#ffd21f'; g.textBaseline = 'middle'; g.fillText(text, 28, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(h * c.width / c.height, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false }));
}

export default function waterProfile(p) {
  const V = p.vScale ?? 6, wd = p.width ?? 60, base = (p.base ?? -14) * V;
  const steps = p.steps ?? [[300, 0], [90, 8.7], [90, 17.4], [600, 26], [90, 17.4], [90, 8.7], [300, 0]];
  const group = new THREE.Group(), tops = [];
  const total = steps.reduce((a, s) => a + s[0], 0);
  let x = -total / 2;
  steps.forEach(([len, lvl], i) => {
    const y = lvl * V, depth = (i === 0 || i === steps.length - 1 ? 13 : 13) * V;
    const ground = mesh(new THREE.BoxGeometry(len, y - depth - base, wd * 1.6), mat(i % 2 ? 0xa8754a : 0x9c6b42));
    ground.position.set(x + len / 2, base + (y - depth - base) / 2, 0); group.add(ground);
    const bank = mesh(new THREE.BoxGeometry(len, depth + 3 * V, wd * 0.3), mat(0x7cb35a));
    bank.position.set(x + len / 2, y - depth + (depth + 3 * V) / 2, -wd * 0.65); group.add(bank);
    const w = makeWater({ rect: [x, -wd / 2, x + len, wd / 2], depth: 1, color: i === 3 ? WATER.lake : WATER.sea, opacity: 0.92 });
    w.setSpan(y - depth, y); group.add(w.mesh);
    if (i > 0 && i < steps.length - 1 && steps[i - 1][1] !== lvl) {
      const wall = mesh(new THREE.BoxGeometry(6, depth + Math.abs(lvl - steps[i - 1][1]) * V + 3 * V, wd * 1.3), mat(0xdcd8cf));
      wall.position.set(x, Math.max(y, steps[i - 1][1] * V) - (depth + Math.abs(lvl - steps[i - 1][1]) * V + 3 * V) / 2 + 3 * V, 0); group.add(wall);
    }
    tops.push(new THREE.Vector3(x + len / 2, y + 4, 0));
    x += len;
  });
  if (p.fill) { // nền đất kín khung bên dưới và biển kéo dài hai đầu, để sơ đồ không lơ lửng giữa trời
    const F = p.fill, L = total + F * 6, top = -13 * V;
    [[F * 0.18, 0x8a5a35], [F * 0.3, 0x74492b], [F, 0x5c3a24]].reduce((y, [h, c]) => {
      const m = mesh(new THREE.BoxGeometry(L, h, wd * 1.6 + 2), mat(c)); m.position.set(0, y - h / 2, 0); group.add(m); return y - h;
    }, base);
    for (const s of [-1, 1]) {
      const xe = s * (total / 2 + F * 1.5), g = mesh(new THREE.BoxGeometry(F * 3, top - base, wd * 1.6), mat(0x9c6b42)); g.position.set(xe, (top + base) / 2, 0); group.add(g);
      const w = makeWater({ rect: [xe - F * 1.5, -wd / 2, xe + F * 1.5, wd / 2], depth: 1, color: WATER.sea, opacity: 0.92 }); w.setSpan(top, 0); group.add(w.mesh);
      const b = mesh(new THREE.BoxGeometry(F * 3, 16 * V, wd * 0.3), mat(0x7cb35a)); b.position.set(xe, top + 8 * V, -wd * 0.65); group.add(b);
    }
  }
  (p.marks || []).forEach(m => {
    const tp = tops[m.at] || tops[0], hgt = m.height ?? 60;
    const pole = mesh(new THREE.CylinderGeometry(0.8, 0.8, hgt, 8), mat(0xe8473d)); pole.position.set(tp.x, tp.y + hgt / 2, wd * 0.2); group.add(pole);
    const t = textPlane(m.text, m.size ?? 14); t.position.set(tp.x, tp.y + hgt + 8, wd * 0.2); group.add(t);
  });
  return { group, update() {}, anchor(i) { group.updateMatrixWorld(true); return group.localToWorld((tops[i] || tops[0]).clone()); } };
}
