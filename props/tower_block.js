// Một khối đơn để kể chuyện sự cố: dầm bê tông rơi, mảng mái rách, vết nứt... Có thể rơi từ y0 xuống y1 trong lúc cảnh chạy.
// { type: 'tower_block', id, pos: [x,y,z], size: [w,h,d], color, opacity (tuỳ chọn: nước tràn...), rotY, fall: [y0, y1] (tuỳ chọn, theo u của cảnh), tilt: rad }
// Neo "<id>:0" = tâm khối.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';

export default function towerBlock({ size = [20, 2, 3], color = 0xbdb8ad, opacity = 1, fall = null, tilt = 0 }) {
  const g = new THREE.Group(), b = mesh(new THREE.BoxGeometry(...size), mat(color, opacity < 1 ? { transparent: true, opacity, depthWrite: false } : undefined));
  g.add(b);
  return {
    group: g,
    update({ u }) {
      if (fall) { const k = Math.min(1, (u ?? 0) * 1.4) ** 2; b.position.y = THREE.MathUtils.lerp(fall[0], fall[1], k); b.rotation.z = tilt * k; }
    },
    anchor: () => b.getWorldPosition(new THREE.Vector3()),
  };
}
