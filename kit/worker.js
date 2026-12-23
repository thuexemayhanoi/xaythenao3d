// Low-poly construction worker. pose: 'stand' | 'walk' | 'pull' | 'carry'; animate with setWorkerPose.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from './materials.js';

export function makeWorker({ shirt = PALETTE.shirtWhite, pants = 0xe9dfc8, skin = PALETTE.skin,
  hat = 'none', height = 1.75 } = {}) {
  const s = height / 1.75;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), mat(shirt));
  torso.position.y = 1.18;
  body.add(torso);
  const head = mesh(new THREE.SphereGeometry(0.13, 14, 10), mat(skin));
  head.position.y = 1.62;
  body.add(head);
  if (hat === 'hardhat') {
    const hh = mesh(new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(PALETTE.hardhat));
    hh.position.y = 1.66;
    body.add(hh);
  } else if (hat === 'cloth') {
    const c = mesh(new THREE.SphereGeometry(0.138, 14, 8, 0, Math.PI * 2, 0, Math.PI / 1.9), mat(PALETTE.shirtWhite));
    c.position.y = 1.64;
    body.add(c);
  }

  const limb = (len, r, color) => {
    const pivot = new THREE.Group();
    const m = mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat(color));
    m.position.y = -len / 2 - r;
    pivot.add(m);
    return pivot;
  };
  const legL = limb(0.62, 0.075, pants), legR = limb(0.62, 0.075, pants);
  legL.position.set(-0.09, 0.9, 0); legR.position.set(0.09, 0.9, 0);
  const armL = limb(0.5, 0.06, skin), armR = limb(0.5, 0.06, skin);
  armL.position.set(-0.24, 1.4, 0); armR.position.set(0.24, 1.4, 0);
  body.add(legL, legR, armL, armR);

  g.scale.setScalar(s);
  g.userData = { worker: s, body, legL, legR, armL, armR, pose: 'stand' };
  return g;
}

// phase in cycles (1.0 = one full step cycle). Worker faces +z.
export function setWorkerPose(w, pose, phase = 0) {
  const { body, legL, legR, armL, armR } = w.userData;
  const a = Math.sin(phase * Math.PI * 2);
  body.rotation.x = 0; body.position.y = 0;
  legL.rotation.x = legR.rotation.x = armL.rotation.x = armR.rotation.x = 0;
  if (pose === 'walk' || pose === 'pull' || pose === 'carry') {
    legL.rotation.x = 0.5 * a; legR.rotation.x = -0.5 * a;
    body.position.y = Math.abs(Math.cos(phase * Math.PI * 2)) * 0.03;
  }
  if (pose === 'walk') { armL.rotation.x = -0.45 * a; armR.rotation.x = 0.45 * a; }
  if (pose === 'pull') { body.rotation.x = 0.35; armL.rotation.x = armR.rotation.x = -1.2; }
  if (pose === 'carry') { armL.rotation.x = armR.rotation.x = -2.6; }
}
