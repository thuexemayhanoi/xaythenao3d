// Ming-style brick watchtower (also fine as a stone corner tower): stone footing, solid brick base, a vaulted
// guard room with arched windows, crenellated parapet, optional small pavilion roof. Rises course by course
// (a horizontal clip plane) inside its build window.
// params: { size, height, color, stone, build: [from, to], roof: bool }
// Ming watchtowers (e.g. Badaling, Jinshanling): ~10-12 m square, ~10-15 m high, two levels. Source: Britannica
// "Great Wall of China"; Lovell, "The Great Wall" (2006).
import * as THREE from 'three';

export default function ancientWatchtower(p) {
  const S = p.size ?? 10, H = p.height ?? 12, [b0, b1] = p.build ?? [0, 1];
  const g = new THREE.Group();
  const lift = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); // keeps y < constant (local -> set per update in world)
  const mk = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, clippingPlanes: [lift], clipShadows: true });
  const brick = mk(p.color ?? 0x8f8a84), stone = mk(p.stone ?? 0xb7b0a2), dark = mk(0x3a3530), roofM = mk(0x5d6b78), red = mk(0xa8322a);
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  box(S + 1, 1.6, S + 1, stone);
  box(S, H * 0.55 - 1.6, S, brick, 0, 1.6);
  const r0 = H * 0.55, rh = H * 0.33;
  for (const [x, z, w, d] of [[0, S / 2 - 0.5, S, 1], [0, -S / 2 + 0.5, S, 1], [S / 2 - 0.5, 0, 1, S - 2], [-S / 2 + 0.5, 0, 1, S - 2]]) box(w, rh, d, brick, x, r0, z);
  // arched windows (dark recesses) 3 per side
  for (let k = -1; k <= 1; k++) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const w = box(nz ? 1.2 : 0.2, rh * 0.5, nz ? 0.2 : 1.2, dark, nx * (S / 2 + 0.02) + (nz ? k * S * 0.3 : 0), r0 + rh * 0.25, nz * (S / 2 + 0.02) + (nx ? k * S * 0.3 : 0));
    void w;
  }
  box(S + 0.6, 0.4, S + 0.6, stone, 0, r0 + rh);
  for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) {
    const a = k * Math.PI / 2, s = -S / 2 + 1 + j * (S - 2) / 4;
    box(1, 1.2, 0.6, brick, Math.cos(a) * s - Math.sin(a) * (S / 2), r0 + rh + 0.4, Math.sin(a) * s + Math.cos(a) * (S / 2));
  }
  if (p.roof) {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.4, 2.6, 0.4, red, x * S * 0.25, r0 + rh + 0.4, z * S * 0.25);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(S * 0.5, 2.4, 4).rotateY(Math.PI / 4).translate(0, 1.2, 0), roofM);
    roof.position.y = r0 + rh + 3; roof.castShadow = true; g.add(roof);
  }
  const top = p.roof ? r0 + rh + 5.4 : r0 + rh + 1.6;
  const v = new THREE.Vector3();
  return {
    group: g,
    anchor: () => g.getWorldPosition(v).clone().add(new THREE.Vector3(0, top, 0)),
    update({ progress }) {
      const e = Math.min(1, Math.max(0, (progress - b0) / (b1 - b0)));
      g.visible = e > 0;
      g.updateMatrixWorld();
      const y0 = g.getWorldPosition(v).y;
      lift.constant = y0 + top * e * 1.001 + (e >= 1 ? 100 : 0);
    },
  };
}
