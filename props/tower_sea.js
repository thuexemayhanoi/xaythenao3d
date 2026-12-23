// Biển + đảo/đất liền đơn giản (dùng chung cho công trình ven biển, trên đảo).
// Tham số: size (cạnh mặt biển, m), level (mặt nước, m), color,
//   islands: [{x, z, rx, rz, h, color}] đảo hình elip có bờ thoải,
//   lands: [{x, z, w, d, h, color}] dải đất liền (khối hộp phẳng),
//   rocks: số tảng đá chắn sóng quanh đảo đầu tiên,
//   causeways: [{from: [x,z], to: [x,z], width}] đê đắp nối đảo với đất liền (Heptastadion).
import * as THREE from 'three';
import { rng } from '../kit/noise.js';

export default function islandSea({ size = 7000, level = -0.8, color = 0x2f9bd8, islands = [], lands = [], rocks = 0, causeways = [], seed = 3 }) {
  const group = new THREE.Group();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.05 }));
  water.position.y = level;
  water.receiveShadow = true;
  group.add(water);
  for (const is of islands) {
    const h = is.h ?? 3, g = new THREE.CylinderGeometry(1, 1.25, h, 48, 1);
    g.translate(0, h / 2 + level - 0.4, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: is.color ?? 0xe8cf95, roughness: 0.95 }));
    m.scale.set(is.rx, 1, is.rz ?? is.rx);
    m.position.set(is.x ?? 0, 0, is.z ?? 0);
    m.receiveShadow = true;
    group.add(m);
    // Viền bãi cát nhạt sát mép nước.
    const beach = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.6, 48).translate(0, level + 0.1, 0),
      new THREE.MeshStandardMaterial({ color: 0xf3e2b3, roughness: 0.95 }));
    beach.scale.copy(m.scale); beach.position.copy(m.position);
    group.add(beach);
  }
  for (const l of lands) {
    const h = l.h ?? 3;
    const m = new THREE.Mesh(new THREE.BoxGeometry(l.w, h, l.d), new THREE.MeshStandardMaterial({ color: l.color ?? 0xdcc38a, roughness: 0.95 }));
    m.position.set(l.x, level - 0.4 + h / 2, l.z);
    m.receiveShadow = true;
    group.add(m);
  }
  for (const c of causeways) {
    const [x0, z0] = c.from, [x1, z1] = c.to, len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.width ?? 18, 3, len), new THREE.MeshStandardMaterial({ color: 0xd8bf88, roughness: 0.95 }));
    m.position.set((x0 + x1) / 2, level + 0.6, (z0 + z1) / 2); m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    m.receiveShadow = true; group.add(m);
  }
  if (rocks && islands[0]) {
    const r = rng(seed), is = islands[0];
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9b9184, roughness: 0.95, flatShading: true }), rocks);
    for (let i = 0; i < rocks; i++) {
      const a = r() * Math.PI * 2, k = 1.3 + r() * 0.12, sc = 2 + r() * 3;
      im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3((is.x ?? 0) + Math.sin(a) * is.rx * k, level, (is.z ?? 0) + Math.cos(a) * (is.rz ?? is.rx) * k),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), new THREE.Vector3(sc, sc * 0.7, sc)));
    }
    im.castShadow = true;
    group.add(im);
  }
  return { group, update() {} };
}
