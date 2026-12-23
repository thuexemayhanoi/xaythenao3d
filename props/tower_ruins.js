// Tháp đổ nát (vd. hải đăng Alexandria sau động đất 1303): khi đạo cụ hiện trong cảnh, các tầng từ `floor` trở lên
// biến mất (building.ruinFloor) và các khối đá rơi rải quanh chân tháp, một phần chìm dưới nước.
// { type: 'tower_ruins', id: 'ruins', floor: 6, count: 160, spread: 70, water: { dir: [0, -1], from: 60 }, color }
// Ẩn đạo cụ ("hide": ["ruins"]) ở mọi cảnh tháp còn nguyên.
import * as THREE from 'three';
import { rng } from '../kit/noise.js';
import { PALETTE } from '../kit/materials.js';

export default function towerRuins({ building, floor = 6, count = 160, spread = 70, seaLevel = -0.8, color = PALETTE.limestone, seed = 13 }) {
  const group = new THREE.Group(), r = rng(seed);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }), count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = 14 + Math.pow(r(), 0.7) * spread, sc = 1.2 + r() * 2.8;
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    const under = d > spread * 0.75; // xa chân tháp: chìm dưới nước
    q.setFromEuler(e.set(r() * 0.8, r() * 3, r() * 0.8));
    m4.compose(new THREE.Vector3(x, (under ? seaLevel - 2 : 0) + sc * 0.35, z), q, new THREE.Vector3(sc * 1.4, sc, sc));
    im.setMatrixAt(i, m4);
    im.setColorAt(i, new THREE.Color(color).multiplyScalar(0.85 + r() * 0.2));
  }
  im.castShadow = im.receiveShadow = true;
  group.add(im);
  return {
    group,
    update(ctx) {
      if (!building) return;
      const want = group.visible ? floor : null;
      if (building.ruinFloor !== want) { building.ruinFloor = want; }
      building.setProgress(ctx.progress); // dựng lại tháp theo trạng thái đổ nát (hoặc nguyên vẹn)
    },
  };
}
