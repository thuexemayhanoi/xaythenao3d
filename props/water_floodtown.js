// Khu dân cư thấp tầng bị ngập do mưa lớn (mô phỏng minh họa): lưới phố, nhà 1–3 tầng, xe, mặt nước dâng theo u.
// { type: 'water_floodtown', id, pos, rotY, size: 700, level: [0, 1.4] (m, dâng theo u), area: 1 (tỉ lệ vùng ngập 0..1), seed }
// area < 1: chỉ một vùng trũng giữa khu bị ngập (vd. năm 2006 ngập ít hơn). Neo ":0" giữa khu, ":1" ngã tư ngập, ":2" mép vùng ngập.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { rng } from '../kit/noise.js';

export default function waterFloodtown(p) {
  const S = p.size ?? 700, group = new THREE.Group(), r = rng(p.seed ?? 12), area = p.area ?? 1, lv = p.level ?? [0, 1.4];
  const g = mesh(new THREE.BoxGeometry(S * 4, 2, S * 4), mat(0x86a95a)); g.position.y = -1; group.add(g);
  const cell = 46, road = 10, n = Math.floor(S / cell);
  const roads = mesh(new THREE.BoxGeometry(S, 0.1, S), mat(0x5a5e63)); roads.position.y = 0.05; group.add(roads);
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), n * n * 4), m4 = new THREE.Matrix4(), col = new THREE.Color();
  let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = -S / 2 + cell / 2 + i * cell, cz = -S / 2 + cell / 2 + j * cell;
    const pad = mesh(new THREE.BoxGeometry(cell - road, 0.3, cell - road), mat(0xbab4a8)); pad.position.set(cx, 0.15, cz); group.add(pad);
    for (let q = 0; q < 4; q++) {
      const h = 4 + Math.floor(r() * 3) * 3, w = 9 + r() * 5;
      m4.makeScale(w, h, w); m4.setPosition(cx + (q % 2 ? 9 : -9), h / 2 + 0.3, cz + (q < 2 ? -9 : 9)); blocks.setMatrixAt(k, m4);
      blocks.setColorAt(k++, col.setHex([0xf3e2b8, 0xe9e4d6, 0xd8cfbf, 0xc9d3df, 0xb5482e][Math.floor(r() * 5)]));
    }
  }
  blocks.count = k; blocks.castShadow = true; group.add(blocks);
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1.5, 4.4), mat(0xffffff), 60);
  for (let i = 0; i < 60; i++) { const a = Math.floor(r() * n), x = -S / 2 + a * cell, z = -S / 2 + r() * S; m4.makeTranslation(x + (i % 2 ? 2.5 : -2.5), 0.85, z); if (i % 2) m4.makeRotationY(Math.PI / 2).setPosition(z, 0.85, x); cars.setMatrixAt(i, m4); cars.setColorAt(i, col.setHex([0xd8382b, 0xf3f0e6, 0x2f7fd6, 0x222222][i % 4])); }
  group.add(cars);
  const water = mesh(new THREE.BoxGeometry(S * area, 1, S * area), mat(0x9a7f52, { transparent: true, opacity: 0.85 })); group.add(water);
  const A = [new THREE.Vector3(0, 2, 0), new THREE.Vector3(-S / 2 + cell * Math.floor(n / 2), 1, -S / 2 + cell * Math.floor(n / 2)), new THREE.Vector3(S * area / 2, 1, 0)];
  return {
    group,
    update(ctx) {
      const u = Math.min(1, Math.max(0, (ctx.u ?? 0) * 1.2)), h = lv[0] + (lv[1] - lv[0]) * u;
      water.visible = h > 0.05; water.scale.y = Math.max(0.05, h); water.position.y = h / 2 + 0.1;
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
