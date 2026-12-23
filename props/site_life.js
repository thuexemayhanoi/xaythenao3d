// Người và máy ở công trường, cỡ thật, để quay CẬN CẢNH (ở góc toàn cảnh người 1,75 m gần như không thấy).
// { type: 'site_life', id, era: 'modern'|'ancient', pos: [x,y,z], rotY, workers: 14, spread: 16, work: 'mix'|'haul'|'carry'|'stand',
//   vehicles: [{ kind: 'dump'|'flatbed'|'mixer'|'excavator', from: [x,z], to: [x,z], speed: 4 }], stacks: 3, scaffold: true,
//   follow: 'frontier' }      // follow: đi theo điểm đang thi công thay vì đứng ở pos
// Neo cho máy quay/nhãn: "<id>:0" = giữa nhóm (cao 1 m), "<id>:1..n" = từng người, "<id>:100+i" = xe thứ i.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeDumpTruck, makeFlatbedTruck } from '../kit/truck.js';
import { makeScaffold } from '../kit/scaffold.js';
import { makeStoneBlock } from '../kit/stone.js';
import { rng } from '../kit/noise.js';

const box = (w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); return m; };

function makeMixer() {
  const g = makeFlatbedTruck({ color: PALETTE.truckOrange });
  const drum = new THREE.Group();
  drum.add(mesh(new THREE.CylinderGeometry(0.75, 1.25, 3.6, 14), mat(PALETTE.concrete)));
  for (let i = 0; i < 3; i++) { const r = mesh(new THREE.TorusGeometry(1.12 - i * 0.14, 0.06, 6, 18), mat(PALETTE.truckOrange)); r.rotation.x = Math.PI / 2; r.position.y = -1 + i; drum.add(r); }
  const tilt = new THREE.Group();
  tilt.add(drum); tilt.rotation.x = -1.25; tilt.position.set(0, 2.6, -1.1);
  g.add(tilt); g.userData.drum = drum;
  return g;
}

function makeExcavator() {
  const g = new THREE.Group(), top = new THREE.Group(), boom = new THREE.Group(), arm = new THREE.Group();
  for (const x of [-1.1, 1.1]) g.add(box(0.6, 0.9, 4, PALETTE.tire, x, 0.45, 0));
  top.position.y = 1; g.add(top);
  top.add(box(2.6, 1.3, 3, PALETTE.craneYellow, 0, 0.75, -0.5), box(1, 1.5, 1.4, PALETTE.glass, -0.7, 1.7, 0.6));
  boom.position.set(0.4, 1, 1); top.add(boom);
  boom.add(box(0.4, 0.5, 4.6, PALETTE.craneYellow, 0, 0, 2.3));
  arm.position.z = 4.5; boom.add(arm);
  arm.add(box(0.32, 0.4, 3, PALETTE.craneYellow, 0, 0, 1.5), box(1.1, 0.9, 0.9, PALETTE.steelDark, 0, -0.2, 3.1));
  g.userData = { top, boom, arm };
  return g;
}

const VEHICLES = { dump: () => makeDumpTruck(), flatbed: () => makeFlatbedTruck(), mixer: makeMixer, excavator: makeExcavator };

export default function siteLife({ era = 'modern', workers = 14, spread = 16, work = 'mix', vehicles = [], stacks = 3, scaffold = false, follow, seed = 21, building } = {}) {
  const g = new THREE.Group(), rand = rng(seed), people = [], cars = [];
  const modern = era === 'modern';
  const vests = modern ? [0xf47b20, 0xd8e022, 0xf47b20, PALETTE.shirtBlue] : [PALETTE.shirtWhite, 0xd9b98a, 0xc9a26a];
  for (let i = 0; i < workers; i++) {
    const w = makeWorker({ shirt: vests[i % vests.length], pants: modern ? 0x2f4058 : 0xf2ead6, skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark,
      hat: modern ? 'hardhat' : (rand() > 0.5 ? 'cloth' : 'none') });
    const team = Math.floor(i / 5), a = team * 2.4, r = spread * (0.25 + 0.75 * ((team * 0.37) % 1));  // từng tốp 5 người, không rải đều
    const x = Math.cos(a) * r + (rand() - 0.5) * 5, z = Math.sin(a) * r + (rand() - 0.5) * 5;
    const kind = work === 'mix' ? ['carry', 'stand', 'walk', 'stand', 'pull'][i % 5] : work === 'haul' ? 'pull' : work;
    if (kind === 'carry') { const load = modern ? box(0.5, 0.35, 0.35, PALETTE.wood, 0, 1.95, 0.3) : makeStoneBlock({ w: 0.45, h: 0.3, d: 0.3, color: PALETTE.limestone }); if (!modern) load.position.set(0, 1.8, 0.3); w.add(load); }
    w.userData.site = { x, z, dir: rand() * Math.PI * 2, kind, ph: rand(), walk: kind === 'walk' || kind === 'carry' ? 4 + rand() * 4 : 0 };
    g.add(w); people.push(w);
  }
  for (let k = 0; k < stacks; k++) {
    const a = 1 + k * 2.1, x = Math.cos(a) * spread * 0.8, z = Math.sin(a) * spread * 0.8;
    for (let i = 0; i < 6; i++) {
      const o = modern ? box(5, 0.28, 0.5, k % 2 ? PALETTE.steelDark : PALETTE.wood, x, 0.16 + Math.floor(i / 3) * 0.32, z + (i % 3) * 0.7)
        : makeStoneBlock({ w: 1.5, h: 1.1, d: 1.1, color: PALETTE.limestone });
      if (!modern) o.position.set(x + (i % 3) * 1.65, Math.floor(i / 3) * 1.12, z);
      g.add(o);
    }
  }
  if (scaffold) { const s = makeScaffold({}); s.position.set(-spread * 0.7, 0, -spread * 0.5); g.add(s); }
  for (const v of vehicles) { const m = VEHICLES[v.kind || 'dump'](); m.userData.v = v; g.add(m); cars.push(m); }
  const tmp = new THREE.Vector3();
  return {
    group: g,
    anchor: i => (i === 0 ? g.localToWorld(tmp.set(0, 1, 0)).clone()
      : i >= 100 ? cars[(i - 100) % cars.length].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 2, 0))
        : people[(i - 1) % people.length].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0))),
    update({ t, progress }) {
      if (follow === 'frontier' && building?.frontier) g.position.copy(building.frontier(progress));
      for (const w of people) {
        const s = w.userData.site, L = s.walk;
        let d = 0, back = false;
        if (L) { const k = (t * 0.9 / L + s.ph * 2) % 2; back = k > 1; d = (back ? 2 - k : k) * L - L / 2; }  // đi qua đi lại
        w.position.set(s.x + Math.sin(s.dir) * d, 0, s.z + Math.cos(s.dir) * d);
        w.rotation.y = s.dir + (back ? Math.PI : 0);
        setWorkerPose(w, s.kind, t * 0.9 + s.ph);
      }
      for (const m of cars) {
        const { from = [-spread, spread], to = [spread, spread], speed = 4, kind } = m.userData.v;
        const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz) || 1, k = kind === 'excavator' ? 0 : (t * speed / len) % 1;
        m.position.set(from[0] + dx * k, 0, from[1] + dz * k);
        m.rotation.y = Math.atan2(dx, dz);
        if (m.userData.drum) m.userData.drum.rotation.y = t * 1.5;
        if (kind === 'excavator') {
          const c = Math.sin(t * 0.55);
          m.userData.top.rotation.y = c * 0.9; m.userData.boom.rotation.x = -0.55 + 0.25 * Math.cos(t * 1.1); m.userData.arm.rotation.x = 1.25 + 0.35 * Math.sin(t * 1.1);
        }
      }
      g.updateMatrixWorld(true);
    },
  };
}
