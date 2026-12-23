// Light builder: just a prepared ground plan. The real action is in a prop (megaliths, moai, terracotta_army).
// params: { radius, topY, pad: {r, color} | null, henge: {r, width, bank} | null, stages: [...], views: {...} }
//   pad    flat levelled disc (work area) of radius r
//   pit    rectangular excavation {w, d, depth, groundW, groundD, top}: diorama ground with a hole (no world.terrain)
//   mound  stepped earth mound {x, z, base, top, height, steps, color}: e.g. a tumulus (Qin Shi Huang ~350 m, ~50 m)
//   henge  circular ditch with an outer bank (Stonehenge enclosure ~110 m across, ditch ~6 m wide)
// Stages default to one 'build' stage; episodes give their own (episode.json "stages").
import * as THREE from 'three';
import { ClipSet, defaultViews, diorama } from './ancient_kit.js';

export default function buildSite(P = {}) {
  const clip = new ClipSet();
  const group = new THREE.Group();
  const radius = P.radius ?? 60, topY = P.topY ?? 10;
  if (P.pad) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(P.pad.r, P.pad.r + 1, 0.3, 64), clip.mat(P.pad.color ?? 0xc9b48a));
    pad.position.y = 0.05; pad.receiveShadow = true; group.add(pad);
  }
  if (P.pit) {
    const { w = 100, d = 60, depth = 5, groundW = 600, groundD = 600, top = 0xb9a77c } = P.pit;
    const hole = new THREE.Path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector2(x * w / 2, z * d / 2)));
    group.add(diorama(clip, { w: groundW, d: groundD, depth, holes: [hole], top, soil: 0xa8794a, pitColor: 0x9a7650 }));
  }
  if (P.mound) {
    const { x = 0, z = 0, base = 300, top = 60, height = 50, steps = 7, color = 0x93b35e, side = 0xa88c5f } = P.mound;
    for (let k = 0; k < steps; k++) {
      const w = base + (top - base) * k / (steps - 1), h = height / steps;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w).translate(0, h / 2, 0), [clip.mat(side), clip.mat(side), clip.mat(color), clip.mat(side), clip.mat(side), clip.mat(side)]);
      m.position.set(x, k * h, z); m.castShadow = m.receiveShadow = true; group.add(m);
    }
  }
  if (P.henge) {
    const { r = 50, width = 6, bank = 2 } = P.henge;
    const ditch = new THREE.Mesh(new THREE.RingGeometry(r - width / 2, r + width / 2, 96).rotateX(-Math.PI / 2), clip.mat(P.henge.ditchColor ?? 0xe8e4d6));
    ditch.position.y = 0.06; ditch.receiveShadow = true; group.add(ditch); // chalk shows white where dug
    const prof = [[r + width / 2, 0], [r + width / 2 + 3, bank], [r + width / 2 + 7, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    const b = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), clip.mat(P.henge.bankColor ?? 0x86b45c));
    b.castShadow = b.receiveShadow = true; group.add(b);
  }
  const api = {
    group, radius, topY,
    stages: P.stages || [{ id: 'build', label: 'Thi công', from: 0, to: 1 }],
    views: { ...defaultViews(radius, topY), ...(P.views || {}) },
    addCutMaterials: (...m) => clip.add(...m),
    setProgress() {},
    setCut(c) { clip.setCut(c); },
    frontier: () => new THREE.Vector3(0, topY * 0.5, 0),
  };
  api.heightAt = () => topY;
  return api;
}
