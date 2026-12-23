// Người và máy ở công trường, cỡ thật, để quay CẬN CẢNH (ở góc toàn cảnh người 1,75 m gần như không thấy).
// { type: 'site_life', id, era: 'modern'|'early' (đầu thế kỷ 20: áo sơ mi, mũ vải, xẻng hơi nước, goòng chở đất)|'ancient', pos: [x,y,z], rotY, workers: 14, spread: 16, work: 'mix'|'haul'|'carry'|'stand',
//   vehicles: [{ kind: 'dump'|'flatbed'|'mixer'|'excavator', from: [x,z], to: [x,z], speed: 4 }], stacks: 3, scaffold: true,
//   band: 5,               // chỗ hẹp (đỉnh đê, mặt đập): mọi người nằm trong dải rộng band mét dọc trục x của nhóm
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

// steam shovel (early 1900s): black body on rail trucks, boiler, A-frame boom with dipper; used like 'excavator'
function makeSteamShovel() {
  const g = new THREE.Group(), top = new THREE.Group(), boom = new THREE.Group(), arm = new THREE.Group();
  for (const x of [-1.3, 1.3]) g.add(box(0.3, 0.3, 9, 0x5a4a3a, x, 0.15, 0));
  g.add(box(3, 1, 7, 0x2b2b2e, 0, 0.8, 0));
  top.position.y = 1.3; g.add(top);
  top.add(box(3.2, 3, 5.5, 0x3a3a3e, 0, 1.6, -0.8), box(3.4, 0.3, 6, 0x6b2f22, 0, 3.2, -0.8));
  const boiler = mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.4, 14), mat(0x1f1f22)); boiler.position.set(0, 1.4, -2.4); top.add(boiler);
  const stack = mesh(new THREE.CylinderGeometry(0.25, 0.3, 2.2, 10), mat(0x1f1f22)); stack.position.set(0, 4.3, -2.8); top.add(stack);
  boom.position.set(0, 1.4, 2); top.add(boom);
  boom.add(box(0.5, 0.5, 7, 0x3a3a3e, 0, 0, 3.5)); boom.rotation.x = -0.7;
  arm.position.z = 5; boom.add(arm);
  arm.add(box(0.35, 0.35, 4, 0x5a4a3a, 0, 0, 1.6), box(1.6, 1.4, 1.4, 0x2b2b2e, 0, -0.3, 3.4));
  g.userData = { top, boom, arm };
  return g;
}
// spoil train: small steam loco + 3 flat dump cars on a track
function makeSpoilTrain() {
  const g = new THREE.Group();
  g.add(box(1.6, 0.2, 30, 0x5a4a3a, 0, 0.1, -10));
  g.add(box(2.2, 1.8, 4, 0x1f1f22, 0, 1.3, 2.5), box(2.2, 1.2, 1.8, 0x2b2b2e, 0, 2.6, 1.2));
  const ch = mesh(new THREE.CylinderGeometry(0.2, 0.25, 1, 8), mat(0x1f1f22)); ch.position.set(0, 2.7, 4); g.add(ch);
  for (let k = 0; k < 3; k++) { g.add(box(2.4, 0.9, 5, 0x6b4a2a, 0, 0.9, -2.5 - k * 6), box(2.1, 0.8, 4.4, 0xa0794e, 0, 1.6, -2.5 - k * 6)); }
  return g;
}

const VEHICLES = { dump: () => makeDumpTruck(), flatbed: () => makeFlatbedTruck(), mixer: makeMixer, excavator: makeExcavator, steam: makeSteamShovel, train: makeSpoilTrain };

export default function siteLife({ era = 'modern', workers = 14, spread = 16, work = 'mix', vehicles = [], stacks = 3, scaffold = false, follow, band, seed = 21, building } = {}) {
  const g = new THREE.Group(), rand = rng(seed), people = [], cars = [];
  const early = era === 'early', modern = era === 'modern';
  const vests = modern ? [0xf47b20, 0xd8e022, 0xf47b20, PALETTE.shirtBlue] : early ? [PALETTE.shirtWhite, 0x6f8fb0, 0x9c8a6e, 0x4a5a6a] : [PALETTE.shirtWhite, 0xd9b98a, 0xc9a26a];
  for (let i = 0; i < workers; i++) {
    const w = makeWorker({ shirt: vests[i % vests.length], pants: modern ? 0x2f4058 : early ? 0x3a3530 : 0xf2ead6, skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark,
      hat: modern ? 'hardhat' : early ? 'cloth' : (rand() > 0.5 ? 'cloth' : 'none') });
    const team = Math.floor(i / 5), a = team * 2.4, r = spread * (0.25 + 0.75 * ((team * 0.37) % 1));  // từng tốp 5 người, không rải đều
    const x = Math.cos(a) * r + (rand() - 0.5) * 5, z = Math.sin(a) * r + (rand() - 0.5) * 5;
    const kind = work === 'mix' ? ['carry', 'stand', 'walk', 'stand', 'pull'][i % 5] : work === 'haul' ? 'pull' : work;
    if (kind === 'carry') { const load = modern || early ? box(0.5, 0.35, 0.35, PALETTE.wood, 0, 1.95, 0.3) : makeStoneBlock({ w: 0.45, h: 0.3, d: 0.3, color: PALETTE.limestone }); if (!modern && !early) load.position.set(0, 1.8, 0.3); w.add(load); }
    w.userData.site = { x, z: band ? Math.max(-band / 2, Math.min(band / 2, z * 0.4)) : z, dir: band ? (rand() > 0.5 ? 1 : -1) * Math.PI / 2 : rand() * Math.PI * 2, kind, ph: rand(), walk: kind === 'walk' || kind === 'carry' ? 4 + rand() * 4 : 0 };
    g.add(w); people.push(w);
  }
  for (let k = 0; k < stacks; k++) {
    const a = 1 + k * 2.1, x = Math.cos(a) * spread * 0.8, z = band ? -band / 2 : Math.sin(a) * spread * 0.8;
    for (let i = 0; i < 6; i++) {
      const o = modern || early ? box(5, 0.28, 0.5, k % 2 ? PALETTE.steelDark : PALETTE.wood, x, 0.16 + Math.floor(i / 3) * 0.32, z + (i % 3) * 0.7)
        : makeStoneBlock({ w: 1.5, h: 1.1, d: 1.1, color: PALETTE.limestone });
      if (!modern && !early) o.position.set(x + (i % 3) * 1.65, Math.floor(i / 3) * 1.12, z);
      g.add(o);
    }
  }
  if (scaffold) { const s = makeScaffold({}); s.position.set(-spread * 0.7, 0, -spread * 0.5); g.add(s); }
  for (const v of vehicles) { const m = VEHICLES[v.kind || 'dump'](); m.userData.v = v; g.add(m); cars.push(m); }
  const tmp = new THREE.Vector3();
  return {
    group: g,
    anchor: i => (i === 0 ? g.localToWorld(tmp.set(0, 1, 0)).clone()
      : i >= 100 && cars.length ? cars[(i - 100) % cars.length].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 2, 0))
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
        const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz) || 1, k = kind === 'excavator' || kind === 'steam' ? 0 : (t * speed / len) % 1;
        m.position.set(from[0] + dx * k, 0, from[1] + dz * k);
        m.rotation.y = Math.atan2(dx, dz);
        if (m.userData.drum) m.userData.drum.rotation.y = t * 1.5;
        if (kind === 'excavator' || kind === 'steam') {
          const c = Math.sin(t * 0.55);
          m.userData.top.rotation.y = c * 0.9; m.userData.boom.rotation.x = -0.55 + 0.25 * Math.cos(t * 1.1); m.userData.arm.rotation.x = 1.25 + 0.35 * Math.sin(t * 1.1);
        }
      }
      g.updateMatrixWorld(true);
    },
  };
}
