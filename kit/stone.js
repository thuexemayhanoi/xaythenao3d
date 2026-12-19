// Stone blocks and the wooden sledge used to drag them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, mesh, PALETTE } from './materials.js';

export function makeStoneBlock({ w = 1.6, h = 1.2, d = 1.2, color = PALETTE.limestone } = {}) {
  const block = mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.06), mat(color));
  block.position.y = h / 2;
  const g = new THREE.Group();
  g.add(block);
  g.userData.size = { w, h, d };
  return g;
}

// Sledge carrying one block, with a tow rope running forward (+z) of given length.
export function makeSledge({ block = { w: 1.6, h: 1.2, d: 1.2 }, ropeLength = 8 } = {}) {
  const g = new THREE.Group();
  const runnerLen = block.d + 1.0;
  for (const x of [-block.w * 0.4, block.w * 0.4]) {
    const r = mesh(new THREE.BoxGeometry(0.18, 0.22, runnerLen), mat(PALETTE.wood));
    r.position.set(x, 0.11, 0);
    g.add(r);
  }
  for (const z of [-runnerLen * 0.35, 0, runnerLen * 0.35]) {
    const s = mesh(new THREE.BoxGeometry(block.w * 1.05, 0.1, 0.16), mat(PALETTE.wood));
    s.position.set(0, 0.27, z);
    g.add(s);
  }
  const stone = makeStoneBlock(block);
  stone.position.y = 0.32;
  g.add(stone);
  const rope = mesh(new THREE.CylinderGeometry(0.035, 0.035, ropeLength, 6), mat(PALETTE.rope));
  rope.rotation.x = Math.PI / 2;
  rope.position.set(0, 0.25, runnerLen / 2 + ropeLength / 2);
  g.add(rope);
  g.userData.ropeStart = runnerLen / 2;
  return g;
}
