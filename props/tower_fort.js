// Pháo đài trung cổ dựng trên nền tháp cũ (Qaitbay, 1477, xây trên nền hải đăng Alexandria): tường bao có lỗ châu mai,
// bốn tháp góc tròn, khối thành chính vuông. Khi hiện trong cảnh thì tháp cũ coi như đã đổ hết (building.ruinFloor = 0).
// { type: 'tower_fort', id: 'fort', size: 60, color }  — ẩn ở mọi cảnh khác ("hide": ["fort"]).
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';

export default function towerFort({ building, size = 60, color = 0xe2cfa0 }) {
  const g = new THREE.Group(), m = mat(color), h = 9;
  for (let s = 0; s < 4; s++) {
    const a = s * Math.PI / 2, w = mesh(new THREE.BoxGeometry(size, h, 2.4), m);
    w.position.set(Math.sin(a) * size / 2, h / 2, Math.cos(a) * size / 2); w.rotation.y = a; g.add(w);
    for (let k = 0; k < 12; k++) { const c = mesh(new THREE.BoxGeometry(2, 1.6, 2.6), m); const o = (k - 5.5) * size / 12;
      c.position.set(Math.sin(a) * size / 2 + Math.cos(a) * o, h + 0.8, Math.cos(a) * size / 2 - Math.sin(a) * o); c.rotation.y = a; g.add(c); }
    const t = mesh(new THREE.CylinderGeometry(4, 4.6, h + 4, 20), m); t.position.set(Math.sin(a + Math.PI / 4) * size * 0.707, (h + 4) / 2, Math.cos(a + Math.PI / 4) * size * 0.707); g.add(t);
  }
  const keep = mesh(new THREE.BoxGeometry(26, 20, 26), m); keep.position.y = 10; g.add(keep);
  for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2 + Math.PI / 4, t = mesh(new THREE.CylinderGeometry(3.2, 3.6, 24, 16), m); t.position.set(Math.sin(a) * 18.4, 12, Math.cos(a) * 18.4); g.add(t); }
  const minaret = mesh(new THREE.CylinderGeometry(1.4, 1.8, 14, 12), m); minaret.position.set(0, 27, 0); g.add(minaret);
  return {
    group: g,
    update(ctx) {
      if (!building || !g.visible) return;
      building.ruinFloor = 0;
      building.setProgress(ctx.progress);
    },
  };
}
