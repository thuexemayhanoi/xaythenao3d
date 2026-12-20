// Tiện ích dùng chung cho các đạo cụ đường hầm (không phải đạo cụ: không dùng làm "type").
import * as THREE from 'three';

// Vật liệu có mặt phẳng cắt của builder (để đạo cụ cũng bị cắt cùng mặt cắt).
export function clipMat(clipPlanes) {
  const cache = new Map();
  return (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, clippingPlanes: clipPlanes || [], clipShadows: true, side: THREE.DoubleSide, ...o }));
    return cache.get(k);
  };
}

// Gắn mặt phẳng cắt cho cả cây đối tượng (vd. xe/người lấy từ kit/): nhân bản vật liệu một lần.
export function applyClip(root, clipPlanes) {
  if (!clipPlanes) return root;
  const done = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!done.has(m)) { const c = m.clone(); c.clippingPlanes = clipPlanes; c.clipShadows = true; done.set(m, c); }
    o.material = done.get(m);
  });
  return root;
}

export function box(m, w, h, d, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.castShadow = me.receiveShadow = true;
  return me;
}
export function cyl(m, r, len, x = 0, y = 0, z = 0, axis = 'x', seg = 24) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  if (axis === 'x') me.rotation.z = Math.PI / 2;
  if (axis === 'z') me.rotation.x = Math.PI / 2;
  me.position.set(x, y, z);
  me.castShadow = me.receiveShadow = true;
  return me;
}

// Vị trí trên trục hầm: điểm (x, y(x), z) và góc dốc.
export function onAxis(bore, x) {
  const y = bore.axisY(x), sl = Math.atan2(bore.axisY(x + 1) - bore.axisY(x - 1), 2);
  return { x, y, z: bore.z, slope: sl };
}
