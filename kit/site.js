// Construction-site props that react to the building's progress: ramps, haul teams, crowds, block piles.
// Each make* returns { group, update(ctx) } where ctx = { t (s), u (0..1), progress, building }.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from './materials.js';
import { makeWorker, setWorkerPose } from './worker.js';
import { makeSledge, makeStoneBlock } from './stone.js';
import { rng } from './noise.js';

// Straight ramp against one face of a pyramid (+z face), rising with the current height.
// faceAt(y) gives the face's z at height y. slope = rise/run.
export function makeStraightRamp({ width = 14, slope = 0.12, faceAt, color = 0xb98b5a, minHeight = 4 }) {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0, 1)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.rotateY(-Math.PI / 2); // profile now in the z-y plane: high end at z=0, low end at z=+1
  const ramp = mesh(geo, mat(color));
  const g = new THREE.Group();
  g.add(ramp);
  const state = { top: 0, z0: 0, len: 1 };
  return {
    group: g, state,
    update({ progress, building }) {
      const top = Math.max(minHeight, building.heightAt(progress) - building.courseH);
      state.top = top; state.z0 = faceAt(top) - 2; state.len = top / slope;
      ramp.scale.set(width, top, state.len);
      ramp.position.set(0, 0, state.z0);
    },
    // Point on the ramp surface at fraction s (0 = top, 1 = foot).
    pointAt(s) { return new THREE.Vector3(0, state.top * (1 - s), state.z0 + state.len * s); },
    angle() { return Math.atan2(state.top, state.len); },
  };
}

// One haul team: sledge + block + `pullers` workers on a rope, facing +z locally.
function makeTeam(pullers, seed) {
  const g = new THREE.Group();
  const sledge = makeSledge({ ropeLength: 2.2 + Math.ceil(pullers / 2) * 1.3 });
  g.add(sledge);
  const rand = rng(seed), crew = [];
  for (let k = 0; k < pullers; k++) {
    const w = makeWorker({ shirt: PALETTE.shirtWhite, pants: 0xf2ead6, skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark, hat: rand() > 0.6 ? 'cloth' : 'none' });
    w.position.set(k % 2 ? 0.55 : -0.55, 0, sledge.userData.ropeStart + 1.6 + Math.floor(k / 2) * 1.3);
    w.userData.phase0 = rand();
    g.add(w);
    crew.push(w);
  }
  g.userData.crew = crew;
  return g;
}

// Haul teams climbing a ramp. Teams are spaced evenly and move up at `speed` ramp-fractions per second.
export function makeHaulTeams({ ramp, teams = 5, pullers = 8, speed = 0.01, seed = 5 }) {
  const g = new THREE.Group();
  const list = Array.from({ length: teams }, (_, i) => { const t = makeTeam(pullers, seed + i); g.add(t); return t; });
  return {
    group: g,
    anchor: i => list[i % teams].getWorldPosition(new THREE.Vector3()),
    update({ t }) {
      const ang = ramp.angle();
      list.forEach((team, i) => {
        const s = 1 - (((i / teams) + t * speed) % 1); // 1 = foot of ramp, 0 = top
        const p = ramp.pointAt(Math.min(0.97, Math.max(0.03, s)));
        team.position.copy(p);
        team.rotation.set(-ang, Math.PI, 0, 'YXZ');
        team.userData.crew.forEach(w => setWorkerPose(w, 'pull', t * 0.8 + w.userData.phase0));
      });
    },
  };
}

// Scattered workers in a ring around the site (stand / walk).
// avoid: [{x, z, w, d}] rectangles to keep clear (e.g. the ramp).
export function makeCrowd({ count = 40, inner = 130, outer = 190, seed = 9, hat = 'cloth', shirts = [PALETTE.shirtWhite], avoid = [] }) {
  const g = new THREE.Group(), rand = rng(seed), people = [];
  for (let i = 0; i < count; i++) {
    const w = makeWorker({ shirt: shirts[i % shirts.length], skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark, hat: rand() > 0.5 ? hat : 'none' });
    const a = rand() * Math.PI * 2, r = inner + rand() * (outer - inner);
    w.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (avoid.some(b => Math.abs(w.position.x - b.x) < b.w / 2 && Math.abs(w.position.z - b.z) < b.d / 2)) w.position.x += Math.sign(w.position.x || 1) * 40;
    w.rotation.y = rand() * Math.PI * 2;
    w.userData.walk = rand() > 0.5; w.userData.phase0 = rand();
    g.add(w); people.push(w);
  }
  return {
    group: g,
    update({ t }) { people.forEach(w => setWorkerPose(w, w.userData.walk ? 'walk' : 'stand', t * 0.9 + w.userData.phase0)); },
  };
}

// Neat stacks of blocks waiting near the site.
export function makeBlockPiles({ piles = [[60, 140]], rows = 3, cols = 4, layers = 2, color = PALETTE.limestone }) {
  const g = new THREE.Group();
  for (const [x, z] of piles) for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const b = makeStoneBlock({ w: 1.6, h: 1.2, d: 1.2, color });
    b.position.set(x + c * 1.75, l * 1.22, z + r * 1.35);
    g.add(b);
  }
  return { group: g, update() {} };
}
