// Đất bao quanh khối đất cắt lớp của builder "tunnel" (hoặc mọi mô hình mặt cắt), để quanh và dưới mô hình
// không lộ trời: một nền dưới đáy, hai vách hai bên và một vách phía sau, đều có mặt cỏ ở y = 0 và vân lớp đất.
// Phía trước (z > z1) để trống thành một "hào" cho máy quay nhìn vào mặt cắt.
// { "type": "ground_frame", "x0": -460, "x1": 460, "z0": -90, "z1": 90, "bottom": -60,
//   "layers": [[color, bottomY], ...] (từ trên xuống; mặc định lấy theo building nếu có), "margin": 2400, "grass": 0x7fa85a }
import * as THREE from 'three';
import { mat } from '../kit/materials.js';
import { soilGrain } from './ground_section.js';

export default function groundFrame(p) {
  const B = p.building;
  const x0 = p.x0 ?? -(B?.L ?? 800) / 2, x1 = p.x1 ?? (B?.L ?? 800) / 2;
  const z0 = p.z0 ?? -(B?.D ?? 200) / 2, z1 = p.z1 ?? (B?.D ?? 200) / 2;
  const bottom = p.bottom ?? B?.bottom ?? -60, M = p.margin ?? 2400;
  const layers = p.layers || [[0x9b7a52, bottom]];
  const group = new THREE.Group();
  const mats = new Map();
  const soil = c => { if (!mats.has(c)) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }); soilGrain(m, { kind: 'soil' }); mats.set(c, m); } return mats.get(c); };
  const grassM = mat(p.grass ?? 0x7fa85a, { roughness: 0.95 });
  // box from (ax, ay, az) to (bx, by, bz)
  const slab = (ax, bx, ay, by, az, bz, m) => {
    if (bx - ax < 0.01 || by - ay < 0.01 || bz - az < 0.01) return;
    const me = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, bz - az), m);
    me.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); me.receiveShadow = true; group.add(me);
  };
  const block = (ax, bx, az, bz) => {
    let top = -0.25;
    for (const [c, bot] of layers) { slab(ax, bx, Math.max(bot, bottom), top, az, bz, soil(c)); top = Math.max(bot, bottom); if (top <= bottom) break; }
    if (top > bottom) slab(ax, bx, bottom, top, az, bz, soil(layers[layers.length - 1][0]));
    slab(ax, bx, -0.25, 0.15, az, bz, grassM);   // grass top a little above y = 0 (other ground planes at 0 would z-fight)
  };
  block(-M, x0, z0 - M, z1 + M);   // left (and its front part: the side walls of the viewing trench)
  block(x1, M, z0 - M, z1 + M);    // right
  block(x0, x1, z0 - M, z0);       // behind
  slab(-M, M, bottom - 60, bottom, z0 - M, z1 + M, soil(layers[layers.length - 1][0]));   // floor under everything
  return { group, update() {}, anchor: () => new THREE.Vector3((x0 + x1) / 2, bottom, z1) };
}
