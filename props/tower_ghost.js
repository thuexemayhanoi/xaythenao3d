// Bóng mờ phần thiết kế chưa xây của tháp dở dang (builders/tower.js, "ghost": true), tách ra thành đạo cụ để
// ẩn được theo cảnh: "hide": ["ghost"] khi quay cận đỉnh (bóng mờ phủ trắng khung).
import * as THREE from 'three';

export default function towerGhost({ building }) {
  const group = new THREE.Group();
  if (building?.ghostGroup) group.add(building.ghostGroup);
  return { group, update() {} };
}
