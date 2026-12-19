// Dump truck and flatbed truck, facing +z.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from './materials.js';

function wheels(g, xs, zs, r = 0.55) {
  const geo = new THREE.CylinderGeometry(r, r, 0.45, 16);
  for (const x of xs) for (const z of zs) {
    const w = mesh(geo, mat(PALETTE.tire));
    w.rotation.z = Math.PI / 2;
    w.position.set(x, r, z);
    g.add(w);
  }
}

function cabin(g, color, z) {
  const cab = mesh(new THREE.BoxGeometry(2.4, 2.0, 1.9), mat(color));
  cab.position.set(0, 1.9, z);
  g.add(cab);
  const ws = mesh(new THREE.BoxGeometry(2.1, 0.9, 0.05), mat(PALETTE.glass, { roughness: 0.15 }));
  ws.position.set(0, 2.3, z + 0.96);
  g.add(ws);
}

export function makeDumpTruck({ color = PALETTE.truckOrange, bedColor = PALETTE.craneYellow, tilt = 0 } = {}) {
  const g = new THREE.Group();
  const chassis = mesh(new THREE.BoxGeometry(2.2, 0.5, 7), mat(PALETTE.steelDark));
  chassis.position.y = 0.9;
  g.add(chassis);
  cabin(g, color, 2.4);
  const bedPivot = new THREE.Group();
  bedPivot.position.set(0, 1.2, -3.4);
  g.add(bedPivot);
  const bed = mesh(new THREE.BoxGeometry(2.4, 1.4, 4.4), mat(bedColor));
  bed.position.set(0, 0.7, 2.2);
  bedPivot.add(bed);
  bedPivot.rotation.x = -tilt;
  wheels(g, [-1.1, 1.1], [2.4, -1.4, -2.7]);
  g.userData.bed = bedPivot;
  return g;
}

export function makeFlatbedTruck({ color = PALETTE.shirtBlue } = {}) {
  const g = new THREE.Group();
  const chassis = mesh(new THREE.BoxGeometry(2.2, 0.5, 8), mat(PALETTE.steelDark));
  chassis.position.y = 0.9;
  g.add(chassis);
  cabin(g, color, 2.9);
  const deck = mesh(new THREE.BoxGeometry(2.5, 0.25, 5.2), mat(PALETTE.wood));
  deck.position.set(0, 1.27, -1.0);
  g.add(deck);
  wheels(g, [-1.1, 1.1], [2.9, -2.0, -3.2]);
  return g;
}
