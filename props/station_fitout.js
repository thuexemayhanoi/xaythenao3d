// Nội thất ga ngầm (dùng với builder "tunnel", ga dựng bằng structures type "box"): ke ga cạnh đường ray,
// thang cuốn nối các tầng, cửa chắn ke ga, đèn trần, hành khách đi lại. Hiện từ tiến độ "at".
// Mặt cắt của builder nằm ở z = cut (giữ phần z < cut), nên đặt ke ga và thang ở phía z âm.
// { "type": "station_fitout", "at": 0.9, "stations": [
//     { "x0": -432, "x1": -304, "zBack": -13.8, "zEdge": -10.8, "platformY": -23.6, "floors": [-20, -11, -2], "base": -28.8 } ],
//   "people": 60, "seed": 4 }
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

export default function stationFitout(p) {
  const B = p.building, M = clipMat(B?.clipPlanes);
  const rand = rng(p.seed ?? 4), group = new THREE.Group();
  const add = (geo, color, x, y, z, o) => { const m = new THREE.Mesh(geo, M(color, o)); m.position.set(x, y, z); m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, color, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o);
  const walkers = [];
  for (const s of p.stations || []) {
    const { x0, x1, zBack, zEdge, platformY, floors = [], base = platformY - 5 } = s, xm = (x0 + x1) / 2, W = x1 - x0;
    // platform: raised slab from the base, yellow safety line, screen doors along the edge
    box(W, platformY - base, zEdge - zBack, 0xd9d6cf, xm, base, (zBack + zEdge) / 2);
    box(W, 0.02, 0.4, 0xffd21f, xm, platformY, zEdge - 0.5);
    for (let k = 0; k < Math.floor(W / 4); k++) {
      const dx = x0 + 2 + k * 4;
      box(0.15, 2.2, 0.15, 0x9aa3ad, dx - 1.9, platformY, zEdge - 0.08);
      box(3.6, 2.0, 0.05, 0x9fd7f0, dx, platformY + 0.1, zEdge - 0.08, { transparent: true, opacity: 0.45 });
    }
    // floors' fit-out: tiled floor tops, ceiling light strips on every level
    const lev = [platformY, ...floors.slice(0, -1).map(y => y + 0.6)];
    const tops = [floors[0] ?? platformY + 3, ...floors.slice(1)];
    lev.forEach((y, i) => {
      const ceil = (tops[i] ?? y + 4) - 0.35;
      for (let k = 0; k < Math.floor(W / 10); k++) box(6, 0.12, 0.5, 0xffffff, x0 + 5 + k * 10, ceil - 0.12, (zBack + zEdge) / 2 - (i ? 0 : 0), { emissive: 0xfff4d0, emissiveIntensity: 1 });
    });
    // escalators between levels near each end: inclined truss with step band and handrails
    lev.forEach((y, i) => {
      if (i >= lev.length - 1 && !s.toStreet) return;
      const yTop = i < lev.length - 1 ? lev[i + 1] : (floors[floors.length - 1] ?? y + 9) + 0.6;
      const rise = yTop - y, run = rise / Math.tan(30 * Math.PI / 180), ex = (i % 2 ? x1 - 8 - run / 2 : x0 + 8 + run / 2), ez = zBack + 1.6;
      const len = Math.hypot(rise, run), ang = Math.atan2(rise, run) * (i % 2 ? -1 : 1);
      const truss = box(len, 0.6, 1.6, 0x7d8792, 0, 0, 0); truss.geometry.translate(0, -0.3, 0); truss.position.set(ex, y + rise / 2, ez); truss.rotation.z = ang;
      const band = box(len, 0.08, 1.1, 0x30343a, 0, 0, 0); band.position.set(ex, y + rise / 2 + 0.05, ez); band.rotation.z = ang;
      for (const dz of [-0.75, 0.75]) { const hr = box(len, 0.9, 0.08, 0x2a2f36, 0, 0, 0); hr.position.set(ex, y + rise / 2 + 0.1, ez + dz); hr.rotation.z = ang; }
    });
    // passengers: on the platform and on the concourse levels
    const nP = s.people ?? p.people ?? 40;
    for (let k = 0; k < nP; k++) {
      const li = k % lev.length, y = lev[li], w = makeWorker({ shirt: [0xd8312a, 0x2a62c8, 0xf2f2f2, 0x1f8a4c, 0xf2b01e, 0x6a4a8a][k % 6], pants: [0x2a2f36, 0x3a4a6a, 0xe0d6c0][k % 3], hat: 'none' });
      w.scale.setScalar(0.95 + rand() * 0.1);
      const zz = li === 0 ? zBack + 0.8 + rand() * (zEdge - zBack - 1.6) : zBack + 0.8 + rand() * 4;
      w.position.set(x0 + 4 + rand() * (W - 8), y, zz);
      w.userData.walk = { x0: x0 + 3, x1: x1 - 3, bx: w.position.x - (x0 + 3), v: (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.6), ph: rand() * 10, stand: rand() < 0.35 };
      group.add(w); walkers.push(w);
    }
    const lamp = new THREE.PointLight(0xfff1d8, 400, W * 0.9, 1.6); lamp.position.set(xm, (lev[1] ?? platformY + 4) - 1, (zBack + zEdge) / 2); group.add(lamp);
    const lamp2 = new THREE.PointLight(0xfff1d8, 300, W * 0.9, 1.6); lamp2.position.set(xm, platformY + 3, (zBack + zEdge) / 2); group.add(lamp2);
  }
  const at = p.at ?? 0.9;
  return {
    group,
    anchor: i => { const s = (p.stations || [])[i % Math.max(1, (p.stations || []).length)] || { x0: 0, x1: 0, zBack: 0, zEdge: 0, platformY: 0 }; return new THREE.Vector3((s.x0 + s.x1) / 2, s.platformY + 1.6, (s.zBack + s.zEdge) / 2); },
    update({ t, progress }) {
      group.visible = progress >= at;
      if (!group.visible) return;
      walkers.forEach(w => {
        const d = w.userData.walk;
        if (d.stand) { setWorkerPose(w, 'stand', 0); return; }
        const span = d.x1 - d.x0, u = (((d.bx + d.v * t) % span) + span) % span;   // pure function of t
        w.position.x = d.x0 + u; w.rotation.y = d.v > 0 ? Math.PI / 2 : -Math.PI / 2;
        setWorkerPose(w, 'walk', t * 0.9 + d.ph);
      });
    },
  };
}
