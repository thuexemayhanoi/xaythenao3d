// Mặt cắt đáy biển nông có khối đá đổ ngổn ngang (hải đăng Alexandria, cảng cổ), thợ lặn, cửa đá granite dựng lại,
// và tuỳ chọn một sà lan cẩu nhấc một khối đá lên khỏi mặt nước theo tiến độ cảnh (lift: [p0, p1]).
// { type: 'tower_seabed', id, pos: [x,0,z], size: 60, depth: 15, blocks: 40, divers: 3, door: 12, lift: [0.9, 1] }
// Mặt nước là khối trong suốt; quay từ cạnh khối (máy ở ngoài khối) để thấy "lát cắt" dưới nước.
// Neo: "<id>:0" = giữa đáy, "<id>:1" = cửa granite, "<id>:2" = khối đang được nhấc.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

export default function towerSeabed({ size = 60, depth = 15, level = -0.8, blocks = 40, divers = 3, door = 12, lift = null, seed = 7 }) {
  const g = new THREE.Group(), r = rng(seed), floorY = level - depth;
  const bed = mesh(new THREE.BoxGeometry(size, 1.5, size), mat(0xd9c08a)); bed.position.y = floorY - 0.75; g.add(bed);
  const water = new THREE.Mesh(new THREE.BoxGeometry(size, depth, size), new THREE.MeshStandardMaterial({ color: 0x2f8fc8, transparent: true, opacity: 0.32, roughness: 0.2, depthWrite: false }));
  water.position.y = floorY + depth / 2; water.renderOrder = 3; g.add(water);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), blocks);
  for (let i = 0; i < blocks; i++) {
    const s = 1.5 + r() * 3, x = (r() - 0.5) * size * 0.85, z = (r() - 0.5) * size * 0.85;
    im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, floorY + s * 0.4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.6, r() * 3, r() * 0.6)), new THREE.Vector3(s * 1.8, s, s)));
    im.setColorAt(i, new THREE.Color(r() < 0.3 ? 0xa66a5a : PALETTE.limestone).multiplyScalar(0.75 + r() * 0.2)); // granite đỏ + đá vôi, phủ rêu tối
  }
  im.castShadow = true; g.add(im);
  // Cửa granite dựng lại: hai trụ + đà ngang, cao `door` m.
  const dg = new THREE.Group(); dg.position.set(size * 0.2, floorY, -size * 0.2); g.add(dg);
  for (const x of [-3, 3]) { const p = mesh(new THREE.BoxGeometry(1.6, door, 1.6), mat(0xa66a5a)); p.position.set(x, door / 2, 0); dg.add(p); }
  const lin = mesh(new THREE.BoxGeometry(8.4, 1.4, 1.8), mat(0xa66a5a)); lin.position.y = door + 0.7; dg.add(lin);
  const people = [];
  for (let i = 0; i < divers; i++) {
    const w = makeWorker({ shirt: 0x1d2733, pants: 0x1d2733, hat: 'none' }); setWorkerPose(w, 'stand', 0);
    w.rotation.x = -Math.PI / 2 + 0.2; w.position.set((r() - 0.5) * size * 0.5, floorY + 3 + r() * 3, (r() - 0.5) * size * 0.5);
    g.add(w); people.push(w);
  }
  // Sà lan cẩu + khối đá được nhấc.
  const crane = new THREE.Group(); crane.position.set(-size * 0.25, level, size * 0.1); g.add(crane);
  const hull = mesh(new THREE.BoxGeometry(18, 2, 8), mat(0x34495e)); hull.position.y = 0.6; crane.add(hull);
  const mast = mesh(new THREE.BoxGeometry(1, 16, 1), mat(PALETTE.craneYellow)); mast.position.set(-6, 9, 0); crane.add(mast);
  const jib = mesh(new THREE.BoxGeometry(14, 0.8, 0.8), mat(PALETTE.craneYellow)); jib.position.set(1, 16.5, 0); crane.add(jib);
  const cable = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), mat(PALETTE.steelDark)); crane.add(cable);
  const stone = mesh(new THREE.BoxGeometry(4.5, 2.4, 2.4), mat(PALETTE.limestone)); crane.add(stone);
  crane.visible = !!lift;
  const anchors = [new THREE.Vector3(0, floorY + 2, 0), new THREE.Vector3(size * 0.2, floorY + door * 0.6, -size * 0.2), new THREE.Vector3(-size * 0.25 + 7, level, size * 0.1)];
  return {
    group: g,
    update({ progress, t }) {
      people.forEach((w, i) => { w.position.y += Math.sin(t * 1.3 + i) * 0.002; });
      if (lift) {
        const k = THREE.MathUtils.clamp((progress - lift[0]) / (lift[1] - lift[0]), 0, 1);
        const y = THREE.MathUtils.lerp(-depth + 1.2, 6, k); // từ đáy lên quá mặt nước
        stone.position.set(7, y, 0);
        cable.scale.y = Math.max(0.1, 16 - y); cable.position.set(7, (16 + y) / 2 + 1.2, 0);
        anchors[2].set(-size * 0.25 + 7, level + y, size * 0.1);
      }
    },
    anchor: i => g.localToWorld(anchors[i % 3].clone()),
  };
}
