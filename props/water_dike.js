// Đê biển và vùng đất trũng (polder) phía sau: mặt cắt đất thấp dưới mực nước biển, hoặc đêm bão 1953 nước tràn đê, đê vỡ,
// nước tràn vào làng. { type: 'water_dike', id, pos, rotY, length: 900, crest: 5 (m trên mực biển), polder: -2.5,
//   night: false (vòm trời tối + mưa bao quanh cảnh), storm: false (nước dâng qua đỉnh đê, có chỗ vỡ, ruộng ngập dần theo u),
//   houses: 18, vScale: 3 }
// Biển ở phía -z, polder ở +z. Neo ":0" đỉnh đê, ":1" chỗ vỡ, ":2" làng, ":3" mặt biển.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { makeWater, WATER } from './sea.js';
import { rng } from '../kit/noise.js';

export default function waterDike(p) {
  const L = p.length ?? 900, V = p.vScale ?? 3, crest = (p.crest ?? 5) * V, pol = (p.polder ?? -2.5) * V, storm = !!p.storm;
  const group = new THREE.Group(), r = rng(p.seed ?? 6);
  // dike prism along x
  const sh = new THREE.Shape([new THREE.Vector2(-40 * V / 3, pol - 6), new THREE.Vector2(40 * V / 3, pol - 6), new THREE.Vector2(6, crest), new THREE.Vector2(-6, crest)]);
  const mk = (x0, x1) => { const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(x0, 0, 0); const m = mesh(g, mat(0x7fb35a)); group.add(m); return m; };
  const gap = storm ? [L * 0.08, L * 0.18] : null;
  if (gap) { mk(-L / 2, gap[0]); mk(gap[1], L / 2); } else mk(-L / 2, L / 2);
  for (const [a, b] of gap ? [[-L / 2, gap[0]], [gap[1], L / 2]] : [[-L / 2, L / 2]]) {  // đường trên mặt đê, đứt ở chỗ vỡ
    const road = mesh(new THREE.BoxGeometry(b - a, 0.3, 6), mat(0x4b4f55)); road.position.set((a + b) / 2, crest + 0.15, 0); group.add(road);
  }
  // polder land (+z) and sea floor (-z)
  const land = mesh(new THREE.BoxGeometry(L, 4, 800), mat(0x86b85c)); land.position.set(0, pol - 2, 420); land.receiveShadow = true; group.add(land);
  const ditches = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.2, 1), mat(0x3aa0d8), 12), m4 = new THREE.Matrix4();
  for (let i = 0; i < 12; i++) { m4.makeScale(L, 1, 2.5); m4.setPosition(0, pol + 0.05, 60 + i * 60); ditches.setMatrixAt(i, m4); }
  group.add(ditches);
  const fields = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1), mat(0xffffff), 40), c = new THREE.Color();
  for (let i = 0; i < 40; i++) { m4.makeScale(70, 1, 50); m4.setPosition(-L / 2 + 50 + (i % 10) * 90, pol + 0.1, 90 + Math.floor(i / 10) * 60 + 25); fields.setMatrixAt(i, m4); fields.setColorAt(i, c.set([0xa8c95c, 0xd9c26a, 0x7fb35a, 0x9bc46a][i % 4])); }
  group.add(fields);
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xf1e6cf), p.houses ?? 18), roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1, 4), mat(0xb5523b), p.houses ?? 18);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
  for (let i = 0; i < (p.houses ?? 18); i++) {
    const x = -L * 0.05 + (r() - 0.5) * 260, z = 120 + r() * 160, w = 9 + r() * 4;
    m4.makeScale(w, 6, w * 0.8); m4.setPosition(x, pol + 3, z); houses.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, pol + 6 + w * 0.22, z), q, new THREE.Vector3(w * 0.95, w * 0.45, w * 0.75)); roofs.setMatrixAt(i, m4);
  }
  houses.castShadow = roofs.castShadow = true; group.add(houses, roofs);
  const church = mesh(new THREE.ConeGeometry(4, 30, 6), mat(0x9b5a3a)); church.position.set(L * 0.02, pol + 15, 200); group.add(church);
  // sea and (storm) flood
  const seaW = makeWater({ rect: [-L / 2, -900, L / 2, -2], depth: 1, color: storm ? 0x2c5f86 : WATER.sea, opacity: 0.93 }); group.add(seaW.mesh);
  const flood = makeWater({ rect: [-L / 2, 10, L / 2, 820], depth: 1, color: storm ? 0x46708f : WATER.sea, opacity: 0.88 }); group.add(flood.mesh);
  // sea-level reference line on the land side (country view)
  const ref = mesh(new THREE.BoxGeometry(L, 0.6, 0.6), mat(0x2f7fd6)); ref.position.set(0, 0, 300); ref.visible = !storm && !!p.levelLine; group.add(ref);
  // nước tràn qua chỗ vỡ: mặt nước dốc từ biển xuống ruộng, vệt bọt trắng trôi theo dòng
  const jet = new THREE.Group(), gw = gap ? gap[1] - gap[0] : 1, FOAM = 46; group.add(jet); jet.visible = false;
  const slab = mesh(new THREE.BoxGeometry(gw, 1.5, 1), mat(0x4f86ab)); jet.add(slab);
  const foam = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.6, 1), mat(0xeaf5fb), FOAM); foam.frustumCulled = false; jet.add(foam);
  const foamAt = Array.from({ length: FOAM }, () => [r() - 0.5, r(), 2 + r() * 5]);
  // night dome + rain
  let rain = null;
  if (p.night) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0d1626, side: THREE.BackSide, fog: false }));
    group.add(dome);
    group.add(new THREE.HemisphereLight(0x5b78a8, 0x101820, 0.6));
    rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 6, 0.15), new THREE.MeshBasicMaterial({ color: 0xa8c4e0, transparent: true, opacity: 0.5 }), 900);
    rain.frustumCulled = false; group.add(rain);
  }
  const drops = Array.from({ length: 900 }, () => [r() * 2 - 1, r(), r() * 2 - 1]);
  let lvl = 0;
  return {
    group,
    update(ctx) {
      const u = ctx.u ?? 0;
      lvl = storm ? THREE.MathUtils.lerp(crest - 2.5 * V, crest + 0.4 * V, Math.min(1, u * 1.6)) : 0;
      seaW.setSpan(pol - 30, lvl);
      const fl = storm ? THREE.MathUtils.lerp(pol - 1, pol + 3.5 * V, Math.max(0, u - 0.25) / 0.75) : pol - 1;
      flood.setSpan(pol - 6, fl); flood.mesh.visible = storm && u > 0.25;
      if (gap) { jet.visible = u > 0.25; const z0 = -14, z1 = 75, y1 = Math.max(pol, fl) + 0.5, len = Math.hypot(z1 - z0, lvl - y1);
        jet.position.set((gap[0] + gap[1]) / 2, (lvl + y1) / 2, (z0 + z1) / 2); jet.rotation.x = Math.atan2(lvl - y1, z1 - z0); slab.scale.z = len;
        for (let i = 0; i < FOAM; i++) { const f = foamAt[i], k = (f[1] + ctx.t * 0.35) % 1; m4.makeScale(f[2] * 0.35, 1, f[2] * (1 + k)); m4.setPosition(f[0] * (gw - 4), 1, (k - 0.5) * len); foam.setMatrixAt(i, m4); }
        foam.instanceMatrix.needsUpdate = true; }
      if (rain) for (let i = 0; i < 900; i++) { const d = drops[i]; m4.makeTranslation(d[0] * 500, ((d[1] * 200 - ctx.t * 60) % 200 + 200) % 200, d[2] * 400 + 50); rain.setMatrixAt(i, m4); }
      if (rain) rain.instanceMatrix.needsUpdate = true;
    },
    anchor(i) { group.updateMatrixWorld(true); return group.localToWorld([new THREE.Vector3(0, crest, 0), new THREE.Vector3(gap ? (gap[0] + gap[1]) / 2 : 0, crest, 0), new THREE.Vector3(-L * 0.05, pol + 4, 200), new THREE.Vector3(0, lvl, -200)][i] || new THREE.Vector3()); },
  };
}
