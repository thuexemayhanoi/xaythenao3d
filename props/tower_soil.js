// Khối đất cắt lớp dưới công trình: thay một ô vuông của địa hình (kit/terrain) bằng một khối đất nhiều lớp,
// để mặt cắt nhìn thấy cọc, móng bè và các tầng địa chất. Bị cắt cùng công trình (building.clipTargets).
// Tham số: size (m, cạnh ô), depth (m), top (màu mặt bằng công trường), layers [{h, color}], hole (true: khoét địa hình).
import * as THREE from 'three';
import { capMaterial } from '../builders/tower.js';

export default function soilBlock({ size = 300, depth = 80, top = 0xb9a27c, hole = true, scene, building,
  layers = [{ h: 12, color: 0xd9b979 }, { h: 30, color: 0xc49a5e }, { h: 38, color: 0x9a8670 }] }) {
  const group = new THREE.Group();
  const mats = [];
  // Lớp đất trên cùng bắt đầu thấp hơn mặt bằng một chút: nếu hai mặt trên trùng nhau (cùng y) sẽ nhấp nháy
  // z-fighting, hiện thành vệt/tấm màu đất trên bãi cỏ khi không có mặt cắt.
  let y = -0.06;
  const total = layers.reduce((a, l) => a + l.h, 0), sc = depth / total;
  for (const l of layers) {
    const h = l.h * sc, c = new THREE.Color(l.color);
    const m = capMaterial(l.color, { cap: c.clone().multiplyScalar(0.88).getHex(), roughness: 0.95 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(size, h, size), m);
    b.position.y = y - h / 2 - 0.02;
    b.receiveShadow = true;
    group.add(b);
    mats.push(m);
    y -= h;
  }
  // Mặt bằng công trường (lớp mỏng trên cùng).
  const padMat = capMaterial(top, { cap: new THREE.Color(top).multiplyScalar(0.85).getHex(), roughness: 0.95 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(size, 0.3, size), padMat);
  pad.position.y = -0.17;
  pad.receiveShadow = true;
  group.add(pad);
  mats.push(padMat);
  if (building?.clipTargets) building.clipTargets.push(...mats);

  // Khoét ô vuông khỏi địa hình (mặt phẳng nhiều đỉnh có vertexColors) bằng giao 4 mặt phẳng cắt.
  if (hole && scene) {
    const half = size / 2 - 0.5;
    scene.traverse(o => {
      if (o.isMesh && o.geometry?.type === 'PlaneGeometry' && o.material?.vertexColors) {
        o.material.clipIntersection = true;
        o.material.clippingPlanes = [
          new THREE.Plane(new THREE.Vector3(1, 0, 0), -half), new THREE.Plane(new THREE.Vector3(-1, 0, 0), -half),
          new THREE.Plane(new THREE.Vector3(0, 0, 1), -half), new THREE.Plane(new THREE.Vector3(0, 0, -1), -half)];
      }
    });
  }
  return { group, update() {} };
}
