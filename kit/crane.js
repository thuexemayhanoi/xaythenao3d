// Tower crane: lattice mast, jib, counter-jib, trolley and hook. Control with setCrane().
import * as THREE from 'three';
import { mat, mesh, PALETTE } from './materials.js';

function lattice(len, size, color) {
  // Square lattice section along +y: 4 chords plus zig-zag diagonals.
  const g = new THREE.Group();
  const m = mat(color);
  const chord = new THREE.BoxGeometry(0.12, len, 0.12);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const c = mesh(chord, m);
    c.position.set(x * size / 2, len / 2, z * size / 2);
    g.add(c);
  }
  const step = size;
  const n = Math.max(1, Math.floor(len / step));
  const diagLen = Math.hypot(size, step);
  const diag = new THREE.BoxGeometry(0.06, diagLen, 0.06);
  for (let i = 0; i < n; i++) {
    for (let side = 0; side < 4; side++) {
      const d = mesh(diag, m);
      const ang = side * Math.PI / 2;
      const flip = i % 2 ? 1 : -1;
      d.position.set(Math.sin(ang) * size / 2, (i + 0.5) * step, Math.cos(ang) * size / 2);
      d.rotation.y = ang;
      d.rotateZ(flip * Math.atan2(size, step));
      g.add(d);
    }
  }
  return g;
}

export function makeTowerCrane({ height = 40, jib = 35, counterJib = 12, color = PALETTE.craneYellow } = {}) {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(5, 1, 5), mat(PALETTE.concrete));
  base.position.y = 0.5;
  g.add(base);
  const mast = lattice(height, 1.8, color);
  mast.position.y = 1;
  g.add(mast);

  const slew = new THREE.Group();
  slew.position.y = height + 1;
  g.add(slew);
  const cab = mesh(new THREE.BoxGeometry(1.6, 1.6, 1.8), mat(color));
  cab.position.set(1.4, 0.4, 0);
  slew.add(cab);
  const win = mesh(new THREE.BoxGeometry(0.05, 0.9, 1.4), mat(PALETTE.glass, { roughness: 0.2 }));
  win.position.set(2.22, 0.55, 0);
  slew.add(win);

  const jibArm = lattice(jib, 1.2, color);
  jibArm.rotation.z = -Math.PI / 2;
  jibArm.position.set(0, 1.4, 0);
  slew.add(jibArm);
  const cj = lattice(counterJib, 1.2, color);
  cj.rotation.z = Math.PI / 2;
  cj.position.set(0, 1.4, 0);
  slew.add(cj);
  const weight = mesh(new THREE.BoxGeometry(3, 2.2, 1.8), mat(PALETTE.concrete));
  weight.position.set(-counterJib + 1.8, 0.6, 0);
  slew.add(weight);
  const apex = lattice(6, 1.2, color);
  apex.position.y = 1.4;
  slew.add(apex);

  const trolley = new THREE.Group();
  trolley.position.y = 0.7;
  slew.add(trolley);
  trolley.add(mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), mat(PALETTE.steelDark)));
  const cable = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), mat(PALETTE.steelDark));
  trolley.add(cable);
  const hook = mesh(new THREE.BoxGeometry(0.6, 0.8, 0.4), mat(PALETTE.truckOrange));
  trolley.add(hook);

  g.userData = { slew, trolley, cable, hook, height, jib };
  setCrane(g, { slewDeg: 0, trolley: 0.6, drop: 0.5 });
  return g;
}

// slewDeg: rotation of jib; trolley: 0..1 along jib; drop: 0..1 of mast height the hook hangs down.
export function setCrane(c, { slewDeg = 0, trolley = 0.6, drop = 0.5 }) {
  const { slew, trolley: tr, cable, hook, height, jib } = c.userData;
  slew.rotation.y = THREE.MathUtils.degToRad(slewDeg);
  tr.position.x = 3 + trolley * (jib - 4);
  const len = Math.max(0.5, drop * height);
  cable.scale.y = len;
  cable.position.y = -len / 2;
  hook.position.y = -len - 0.4;
}
