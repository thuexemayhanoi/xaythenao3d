// Gian máy nhà máy thủy điện, cắt ngang: buồng xoắn, tuabin, máy phát, cầu trục đang hạ rôto máy phát vào hố.
// { type: 'water_turbine', id, pos, rotY, units: 4, span: 38 (m, khoảng cách tổ máy), lower: [p0, p1] (cầu trục hạ rôto) }
// Gian máy chạy dọc trục x. Mặt trước (+z) mở để thấy bên trong như mặt cắt. Neo ":0" rôto đang hạ, ":1" tuabin, ":2" giữa gian.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';

export default function waterTurbine(p) {
  const n = p.units ?? 4, sp = p.span ?? 38, Lh = n * sp, Hh = 46, Dh = 36;
  const group = new THREE.Group();
  const b = (w, h, d, c, x, y, z, par = group) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); par.add(m); return m; };
  b(Lh + 30, 4, Dh + 30, 0xc9c9c4, 0, -24, 0);                  // base slab (below floor)
  b(Lh + 10, 50, 6, 0xd9d4c8, 0, -20, -Dh / 2);                  // back wall
  for (const s of [-1, 1]) b(6, 50, Dh, 0xd9d4c8, s * (Lh / 2 + 3), -20, 0);
  b(Lh + 10, 2, Dh, 0x8f979f, 0, 0, 0);                         // generator floor
  const cut = 0xffa04a;
  for (let i = 0; i < n; i++) {
    const x = -Lh / 2 + (i + 0.5) * sp;
    // spiral case (torus) + draft tube, drawn half-cut on the open side
    const sc = mesh(new THREE.TorusGeometry(9, 3.2, 10, 24, Math.PI * 1.6), mat(0x2f8fd0)); sc.rotation.x = Math.PI / 2; sc.position.set(x, -9, 0); group.add(sc);
    const dt = mesh(new THREE.CylinderGeometry(4, 6, 14, 16), mat(0x2b6ea8)); dt.position.set(x, -19, 0); group.add(dt);
    const run = new THREE.Group(); run.position.set(x, -9, 0); group.add(run);
    run.add(mesh(new THREE.CylinderGeometry(4.5, 3.5, 3, 16), mat(0xf2c14e)));
    for (let k = 0; k < 9; k++) { const bl = mesh(new THREE.BoxGeometry(5.5, 2.4, 0.6), mat(0xe0a83a)); bl.rotation.y = k / 9 * Math.PI * 2; bl.position.set(Math.cos(k / 9 * Math.PI * 2) * 3, 0, -Math.sin(k / 9 * Math.PI * 2) * 3); run.add(bl); }
    const shaft = mesh(new THREE.CylinderGeometry(1, 1, 10, 10), mat(0x7d8a96)); shaft.position.set(x, -3, 0); group.add(shaft);
    // stator ring on the floor (rotor drops into it)
    const st = mesh(new THREE.CylinderGeometry(10, 10, 6, 28, 1, true), mat(0x3d6fb0, { side: THREE.DoubleSide })); st.position.set(x, 5, 0); group.add(st);
    group.userData['run' + i] = run;
    b(sp * 0.8, 0.4, 3, cut, x, -24, Dh / 2 - 1.5);              // cut-face marker strips
  }
  // overhead crane on rails along the hall
  for (const s of [-1, 1]) b(Lh + 10, 2, 2, 0x4b5560, 0, Hh - 6, s * (Dh / 2 - 3));
  const bridge = b(4, 3, Dh - 4, 0xffc21a, 0, Hh - 5, 0);
  const trolley = b(6, 3, 6, 0xd9a400, 0, Hh - 2.5, 0);
  const cable = b(0.4, 1, 0.4, 0x222222, 0, 0, 0);
  const rotor = new THREE.Group(); group.add(rotor);
  rotor.add(mesh(new THREE.CylinderGeometry(8.6, 8.6, 5, 28), mat(0xb33a2e)));
  rotor.add(mesh(new THREE.CylinderGeometry(2, 2, 8, 12), mat(0x7d8a96)));
  // roof only over the back half so the open side reads as a section
  b(Lh + 10, 2, Dh * 0.5, 0x4fae7a, 0, Hh, -Dh * 0.25);
  const target = Math.min(n - 1, p.unit ?? n - 1), tx = -Lh / 2 + (target + 0.5) * sp;
  let ry = Hh - 12;
  return {
    group,
    update(ctx) {
      const w = p.lower ?? [0.7, 0.86];
      const f = THREE.MathUtils.clamp((ctx.progress - w[0]) / (w[1] - w[0]), 0, 1);
      const k = f < 0.4 ? f / 0.4 : 1, d = f < 0.4 ? 0 : (f - 0.4) / 0.6;
      const x = THREE.MathUtils.lerp(-Lh / 2 - 8, tx, k);
      ry = THREE.MathUtils.lerp(Hh - 14, 5.5, d * d * (3 - 2 * d));
      bridge.position.x = x; trolley.position.x = x; rotor.position.set(x, ry, 0);
      cable.position.set(x, ry + 2.5, 0); cable.scale.y = Math.max(0.1, Hh - 4 - ry - 2.5); cable.position.y = ry + 2.5;
      for (let i = 0; i < n; i++) group.userData['run' + i].rotation.y = i < target ? ctx.t * 2 : 0;
    },
    anchor(i) { group.updateMatrixWorld(true); return group.localToWorld([new THREE.Vector3(rotor.position.x, ry, 0), new THREE.Vector3(-Lh / 2 + sp * 0.5, -9, 0), new THREE.Vector3(0, 10, 0)][i] || new THREE.Vector3()); },
  };
}
