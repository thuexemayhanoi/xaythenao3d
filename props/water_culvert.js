// Mặt cắt ngang một buồng âu (kiểu Panama): đá nền, sàn bê tông dày, hai tường bê tông xếp khối, cống ngầm lớn chạy trong
// tường, ống nhánh dưới sàn và lỗ xả trên sàn; khi cho nước, nước chảy theo cống rồi trồi lên đều khắp buồng.
// { type: 'water_culvert', id, pos, rotY, width: 33.5, wall: 25, floor: 6, mode: 'floor'|'wall'|'flood', grow: [p0,p1] (progress; trống = theo u) }
// Mặt cắt quay về +z, buồng chạy dọc z. Neo ":0" giữa buồng, ":1" cống trong tường trái, ":2" sàn (thước đo), ":3" mặt nước.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

const clamp01 = x => Math.min(1, Math.max(0, x));

export default function waterCulvert(p) {
  const W = p.width ?? 33.5, Hw = p.wall ?? 25, F = p.floor ?? 6, D = 70, mode = p.mode ?? 'flood', group = new THREE.Group();
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  const base = 18, Wt = W + 2 * base;
  bx(Wt + 120, 24, D, 0x8a7a66, 0, -24, -D / 2);                       // bedrock
  for (let k = 0; k < 4; k++) bx(Wt + 120, 0.5, 0.3, 0x6a5a48, 0, -6 - k * 5, 0.05);   // rock strata lines on the face
  for (const s of [-1, 1]) bx(60, Hw, D, 0x9a8a72, s * (Wt / 2 + 30), 0, -D / 2);   // backfill outside walls
  bx(W, F, D, 0xcfcac0, 0, 0, -D / 2);                                 // floor slab
  // walls: stacked concrete lifts, stepped back on the outside
  const lifts = 8;
  for (const s of [-1, 1]) for (let k = 0; k < lifts; k++) {
    const t = base - (base - 3) * k / (lifts - 1), y = k * Hw / lifts;
    bx(t, Hw / lifts * 0.98, D, k % 2 ? 0xd8d3c8 : 0xc6c0b4, s * (W / 2 + t / 2), y, -D / 2);
  }
  // culverts in the walls: dark bore on the face + tube; laterals under the floor; ports on the floor
  const R = 2.8, cy = 5, cx = W / 2 + 8;
  const bores = [];
  for (const s of [-1, 1]) {
    const bore = mesh(new THREE.CircleGeometry(R, 24), mat(0x22262b)); bore.position.set(s * cx, cy, 0.06); group.add(bore);
    const ring = mesh(new THREE.TorusGeometry(R, 0.35, 6, 24), mat(0x9a948a)); ring.position.set(s * cx, cy, 0.08); group.add(ring);
    const wfill = mesh(new THREE.CircleGeometry(R * 0.95, 24), mat(0x2f8fd6)); wfill.position.set(s * cx, cy, 0.09); wfill.visible = false; group.add(wfill);
    bores.push(wfill);
    const lat = mesh(new THREE.BoxGeometry(cx - 2, 1.6, 1.6), mat(0x22262b)); lat.position.set(s * (cx / 2 + 1), 1.6, 0.07); group.add(lat);
  }
  const ports = [];
  for (let i = 0; i < 7; i++) { const x = -W / 2 + 3 + i * (W - 6) / 6; const pt = mesh(new THREE.BoxGeometry(1.4, 0.2, D * 0.9), mat(0x22262b)); pt.position.set(x, F + 0.05, -D / 2); group.add(pt); ports.push(x); }
  // thickness rod on the floor edge
  const rod = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = mesh(new THREE.BoxGeometry(0.8, 1, 0.8), mat(i % 2 ? 0xffffff : 0xe8473d)); m.position.y = 0.5 + i; rod.add(m); }
  rod.position.set(-W / 2 + 2, 0, 1.2); group.add(rod); rod.visible = mode === 'floor';
  // chamber water
  const water = mesh(new THREE.BoxGeometry(W - 0.4, 1, D - 1), mat(PALETTE.water, { transparent: true, opacity: 0.75 })); water.position.z = -D / 2; group.add(water);
  // flow arrows (along culvert face → laterals → up through ports) and upwelling bubbles
  const arrows = Array.from({ length: 9 }, () => { const a = mesh(new THREE.ConeGeometry(0.9, 2.4, 10), mat(0x1f6fd6)); group.add(a); return a; });
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 4), mat(0xe9f6ff), 80), m4 = new THREE.Matrix4(); group.add(bub);
  const crew = Array.from({ length: 3 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0x6f8fb0 : 0xf3f0e6, pants: 0x3a3530, hat: 'cloth' }); w.position.set(-6 + i * 5, F, -4 - i * 2); group.add(w); return w; });
  const A = [new THREE.Vector3(0, Hw * 0.5, 0), new THREE.Vector3(-cx, cy, 0), new THREE.Vector3(-W / 2 + 2, F * 0.5, 0), new THREE.Vector3(0, F + 2, 0)];
  return {
    group,
    update(ctx) {
      const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01(ctx.u * 1.1);
      const fl = mode === 'flood', lvl = fl ? F + 0.5 + g * (Hw - F - 3) : 0;
      water.visible = fl; water.scale.y = Math.max(0.01, lvl - F); water.position.y = F + (lvl - F) / 2;
      A[3].set(0, lvl, 0);
      bores.forEach(b => (b.visible = fl));
      crew.forEach((w, i) => { w.visible = !fl; setWorkerPose(w, i % 2 ? 'walk' : 'stand', ctx.t + i); });
      arrows.forEach((a, i) => {
        a.visible = fl;
        if (!fl) return;
        const f = (ctx.t * 0.25 + i / arrows.length) % 1, s = i % 2 ? 1 : -1;
        if (f < 0.4) { const k = f / 0.4; a.position.set(s * (cx - k * (cx - 2)), 1.6, 1.2); a.rotation.set(0, 0, s * Math.PI / 2); }
        else { const k = (f - 0.4) / 0.6, x = ports[(i * 3) % ports.length]; a.position.set(x, F + 1 + k * (lvl - F), 1.2); a.rotation.set(0, 0, 0); }
      });
      for (let i = 0; i < 80; i++) {
        const f = (ctx.t * 0.3 + i * 0.173) % 1, x = ports[i % ports.length] + Math.sin(i * 7) * 0.6, z = -2 - (i * 13) % (D - 6);
        if (fl) m4.makeTranslation(x, F + f * (lvl - F), z); else m4.makeScale(0, 0, 0);
        bub.setMatrixAt(i, m4);
      }
      bub.instanceMatrix.needsUpdate = true;
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
