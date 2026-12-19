// Tube scaffolding with planks: width along x, depth along z, built up in "lifts".
import * as THREE from 'three';
import { mat, PALETTE } from './materials.js';

export function makeScaffold({ width = 12, height = 10, depth = 1.5, bay = 2, lift = 2 } = {}) {
  const g = new THREE.Group();
  const nx = Math.round(width / bay), ny = Math.round(height / lift);
  const tube = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
  const parts = [];
  const add = (x1, y1, z1, x2, y2, z2) => parts.push([new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)]);
  for (let i = 0; i <= nx; i++) {
    const x = -width / 2 + i * bay;
    for (const z of [0, depth]) add(x, 0, z, x, ny * lift, z);
    for (let j = 1; j <= ny; j++) add(x, j * lift, 0, x, j * lift, depth);
    if (i < nx) for (let j = 0; j < ny; j++) if ((i + j) % 2 === 0) add(x, j * lift, depth, x + bay, (j + 1) * lift, depth);
  }
  for (let j = 1; j <= ny; j++) for (const z of [0, depth]) add(-width / 2, j * lift, z, width / 2, j * lift, z);

  const tubes = new THREE.InstancedMesh(tube, mat(PALETTE.steel, { metalness: 0.3, roughness: 0.5 }), parts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  parts.forEach(([a, b], k) => {
    const dir = b.clone().sub(a);
    q.setFromUnitVectors(up, dir.clone().normalize());
    m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, dir.length(), 1));
    tubes.setMatrixAt(k, m);
  });
  tubes.castShadow = tubes.receiveShadow = true;
  g.add(tubes);

  const plank = new THREE.BoxGeometry(width, 0.06, depth);
  for (let j = 1; j <= ny; j++) {
    const p = new THREE.Mesh(plank, mat(PALETTE.wood));
    p.position.set(0, j * lift + 0.05, depth / 2);
    p.castShadow = p.receiveShadow = true;
    g.add(p);
  }
  return g;
}
