// Thung lũng sông bị chặn bằng đập đất, nước dâng thành hồ (hồ Gatun / hồ chứa nói chung).
// { type: 'water_valley', id, pos, rotY, size: 1600, depth: 40, damHeight: 32, levels: [[p, y], ...], trees: 600,
//   dam: false (không đập: hồ phủ cả lòng chảo, vd. hồ Đắng tràn nước biển), lowColor: 0xc2a77c (đáy), highColor: 0x6fa84f (sườn) }
// Sông chảy theo trục z; đập đất nằm ngang ở z = size*0.3. Neo ":0" mặt hồ, ":1" đỉnh đập, ":2" sườn đồi.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { fbm, rng } from '../kit/noise.js';
import { makeWater, WATER } from './sea.js';

export default function waterValley(p) {
  const S = p.size ?? 1600, D = p.depth ?? 40, dh = p.damHeight ?? 32, zd = S * 0.3;
  const levels = p.levels ?? [[0, 2], [0.1, 2], [0.3, dh - 5]];
  const group = new THREE.Group(), r = rng(p.seed ?? 5);
  const h = (x, z) => { const a = Math.abs(x) / (S * 0.5); return D * Math.min(1.2, a ** 1.4 * 2.2) + (fbm(x / 150, z / 150, 3, 3) - 0.5) * D * 0.5 * Math.min(1, a * 3); };
  const geo = new THREE.PlaneGeometry(S, S, 90, 90); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = h(pos.getX(i), pos.getZ(i)); pos.setY(i, y); c.set(y < 3 ? (p.lowColor ?? 0xc2a77c) : (p.highColor ?? 0x6fa84f)).multiplyScalar(0.9 + r() * 0.15); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; group.add(ground);
  const tg = new THREE.ConeGeometry(1, 1, 6); tg.translate(0, 0.5, 0);
  const n = p.trees ?? 600, trees = new THREE.InstancedMesh(tg, mat(0x3b7a35), n), m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < n * 4 && k < n; i++) { const x = (r() - 0.5) * S, z = (r() - 0.5) * S, y = h(x, z); if (y < dh + 2) continue; const s = 8 + r() * 8; m4.makeScale(s * 0.4, s, s * 0.4); m4.setPosition(x, y - 0.5, z); trees.setMatrixAt(k++, m4); }
  trees.count = k; trees.castShadow = true; group.add(trees);
  // earth dam: trapezoid across the valley
  const sh = new THREE.Shape([new THREE.Vector2(-dh * 3, 0), new THREE.Vector2(dh * 3, 0), new THREE.Vector2(8, dh), new THREE.Vector2(-8, dh)]);
  const dg = new THREE.ExtrudeGeometry(sh, { depth: S, bevelEnabled: false }); dg.translate(0, 0, -S / 2); dg.rotateY(Math.PI / 2);
  const dam = mesh(dg, mat(0xb08a57)); dam.position.z = zd; if (p.dam !== false) group.add(dam);
  const zl = p.dam === false ? S / 2 : zd;
  const lake = makeWater({ rect: [-S / 2, -S / 2, S / 2, zl], depth: 1, color: p.dam === false ? WATER.sea : WATER.lake, opacity: 0.9 }); group.add(lake.mesh);
  const river = makeWater({ rect: [-S / 2, zd, S / 2, S / 2], depth: 1, color: WATER.river, opacity: 0.9 }); river.setSpan(-2, 1.5); if (p.dam !== false) group.add(river.mesh);
  const key = pr => { if (pr <= levels[0][0]) return levels[0][1]; for (let i = 1; i < levels.length; i++) if (pr <= levels[i][0]) { const [a, ya] = levels[i - 1], [b, yb] = levels[i]; return ya + (yb - ya) * (pr - a) / (b - a || 1); } return levels[levels.length - 1][1]; };
  let lvl = 2;
  return {
    group,
    update(ctx) { lvl = key(ctx.progress); lake.setSpan(-2, lvl); const g = THREE.MathUtils.clamp((lvl - 2) / (dh - 7) * 1.4 + 0.15, 0.05, 1); dam.scale.y = g; },
    anchor(i) { group.updateMatrixWorld(true); return group.localToWorld([new THREE.Vector3(0, lvl, -S * 0.1), new THREE.Vector3(0, dh, zd), new THREE.Vector3(S * 0.3, D, 0)][i] || new THREE.Vector3()); },
  };
}
