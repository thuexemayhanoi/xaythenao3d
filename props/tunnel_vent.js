// Tháp thông gió trên đảo nhân tạo (kiểu "Tháp Gió" Kaze no Tō của Aqua-Line) hoặc nhà giếng đứng.
// { "type": "tunnel_vent", "pos": [x, y, z], "towers": [[0, 0, 9, 90], [24, 0, 8, 75]] ([dx, dz, bán kính, cao]),
//   "base": { "r": 50, "h": 4 }, "at": 0.3 (hiện khi tiến độ ≥ at), "rise": [0.3, 0.45] (mọc dần) }
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';

export default function ventProp(p) {
  const B = p.building, M = clipMat(B?.clipPlanes);
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const towers = p.towers || [[0, 0, 9, 90], [26, 0, 8, 75]];
  for (const [dx, dz, r, h] of towers) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 32), M(p.color ?? 0xf1efe8));
    t.position.set(dx, h / 2, dz); t.castShadow = t.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.84, h * 0.12, 32, 1, true), M(p.accent ?? 0x2f7fd6));
    cap.position.set(dx, h * 0.9, dz); cap.rotation.z = 0.18;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.83, r * 0.83, 1.2, 32), M(0x4b5560));
    ring.position.set(dx, h * 0.62, dz);
    inner.add(t, cap, ring);
  }
  if (p.base) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(p.base.r, p.base.r * 1.04, p.base.h ?? 4, 48), M(p.base.color ?? 0xcfccc4));
    b.position.y = -(p.base.h ?? 4) / 2; b.receiveShadow = true;
    inner.add(b);
  }
  return {
    group,
    update(ctx) {
      group.visible = ctx.progress >= (p.at ?? 0);
      const f = p.rise ? Math.min(1, Math.max(0, (ctx.progress - p.rise[0]) / (p.rise[1] - p.rise[0]))) : 1;
      inner.scale.y = Math.max(0.01, f);
    },
    anchor: () => group.position.clone().add(new THREE.Vector3(0, (towers[0][3] ?? 80) + 6, 0)),
  };
}
