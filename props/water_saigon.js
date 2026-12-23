// Đoạn sông Sài Gòn với phố hai bờ cho hầm dìm Thủ Thiêm: bờ quận 1 nhà cao tầng, bờ Thủ Thiêm nhà thấp (mọc dần nếu
// có grow), đường dẫn hai bờ có xe. Mặt nước trong mờ để thấy rãnh và các đốt hầm dưới đáy.
// { type: 'water_saigon', id, pos, rotY, river: 420, mode: 'tow'|'dredge'|'sink'|'join'|'done', elements: 4,
//   win: [p0,p1] (progress cho chuyển động của cảnh; trống = theo u), placed: 2 (số đốt đã nằm trong rãnh), grow: [p0,p1] }
// Sông chạy dọc x, tuyến hầm cắt ngang sông theo z (quận 1 ở -z, Thủ Thiêm ở +z).
// tow: một đốt hầm nổi, 4 tàu kéo dắt dọc sông, thợ trên nóc đốt. dredge: tàu hút bùn đi dọc tuyến, rãnh sẫm dần.
// sink: đốt treo dưới phao, hạ từ từ xuống rãnh cạnh các đốt đã đặt. join: đốt cuối khép khe hở, cả tuyến sáng lên.
// done: rãnh đã lấp, tàu chạy trên sông, xe vào hầm hai đầu.
// Neo ":0" giữa sông trên tuyến, ":1" đốt đang kéo/hạ, ":2" bờ quận 1, ":3" bờ Thủ Thiêm, ":4" tàu hút bùn, ":5" đầu hầm.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeElement } from './water_drydock.js';
import { rng } from '../kit/noise.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
function tug() {
  const g = new THREE.Group();
  const h = mesh(new THREE.BoxGeometry(22, 3.6, 8), mat(PALETTE.truckOrange)); h.position.y = 0.6; g.add(h);
  const c = mesh(new THREE.BoxGeometry(6, 5, 6), mat(0xf3f0e6)); c.position.set(-2, 4.6, 0); g.add(c);
  return g;
}

export default function waterSaigon(p) {
  const R = p.river ?? 420, mode = p.mode ?? 'tow', n = p.elements ?? 4, EL = 92, EW = 33, EH = 9, group = new THREE.Group(), r = rng(p.seed ?? 36);
  const bed = -14, trenchY = -22, lineL = n * EL, z0 = -lineL / 2;
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  const XL = 3200;
  // river bed with a trench across along z, banks, water
  bx(XL, 6, R, 0x7d6a4e, 0, bed - 6, 0);
  const trench = bx(EW + 30, 0.6, R, 0x4a3e30, 0, bed + 0.01, 0); trench.rotation.y = Math.PI / 2; trench.scale.set(1, 1, 1);
  trench.geometry = new THREE.BoxGeometry(EW + 30, 0.6, R); trench.rotation.y = 0; trench.scale.set(1, 1, 1);
  trench.position.set(0, bed + 0.3, 0); trench.rotation.y = 0;
  // banks: quay walls and city
  for (const s of [-1, 1]) { bx(XL, 18, 1400, s < 0 ? 0xbdb6a6 : 0xc9b88f, 0, bed, s * (R / 2 + 700)); bx(XL, 1, 20, 0x9a948a, 0, 4, s * (R / 2 + 10)); }
  const water = bx(XL, 1, R, 0x3a8fbf, 0, -0.5, 0, { transparent: true, opacity: 0.55 });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), 260), m4 = new THREE.Matrix4(), col = new THREE.Color();
  const cityH = [];
  let k = 0;
  for (let i = 0; i < 260; i++) {
    const s = i % 2 ? 1 : -1, x = (r() - 0.5) * XL * 0.9, z = s * (R / 2 + 70 + r() * 620);
    if (Math.abs(x) < 70) continue;                          // approach roads stay clear
    const h = s < 0 ? 30 + r() * 110 : 8 + r() * 30, w = s < 0 ? 22 + r() * 18 : 18 + r() * 20;
    cityH.push([x, z, w, h, s, r()]);
    city.setColorAt(k, col.setHex(s < 0 ? [0xdfe6ee, 0x9fb8cc, 0xb9c4cf, 0xe9e1d0][i % 4] : [0xf3e2b8, 0xe9e4d6, 0xd8cfbf][i % 3])); k++;
  }
  city.count = k; city.castShadow = true; group.add(city);
  // approach roads on both banks with cars
  for (const s of [-1, 1]) bx(40, 0.8, 600, 0x3a3d42, 0, 4, s * (R / 2 + 320));
  const cars = Array.from({ length: 24 }, (_, i) => { const c = mesh(new THREE.BoxGeometry(2.2, 1.6, 4.6), mat([0xd8382b, 0xf3f0e6, 0x2f7fd6, 0xf2b705][i % 4])); group.add(c); return c; });
  // placed elements in the trench + the active one
  const placed = [], active = makeElement(EL, EW, EH); group.add(active);
  for (let i = 0; i < n; i++) { const e = makeElement(EL, EW, EH); e.rotation.y = Math.PI / 2; e.position.set(0, trenchY, z0 + EL / 2 + i * EL); group.add(e); placed.push(e); }
  active.rotation.y = Math.PI / 2;
  const glow = mesh(new THREE.BoxGeometry(EW + 2, 0.5, lineL + 200), mat(0xffd21f, { emissive: 0xffb000, emissiveIntensity: 0.8, transparent: true, opacity: 0.6 })); glow.position.set(0, trenchY + EH + 0.6, 0); group.add(glow);
  // pontoons for sinking (two yellow barges with winch towers)
  const pont = new THREE.Group(); group.add(pont);
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(8, 3.4, EL * 0.8), mat(0xf2b705)); b.position.set(s * (EW / 2 + 8), 1, 0); pont.add(b); const t = mesh(new THREE.BoxGeometry(4, 10, 4), mat(0xe07a1f)); t.position.set(s * (EW / 2 + 8), 7, 0); pont.add(t); }
  const cables = [-1, 1].map(s => { const c = mesh(new THREE.BoxGeometry(0.3, 1, 0.3), mat(0x222222)); group.add(c); return c; });
  const tugs = Array.from({ length: 4 }, () => { const t = tug(); group.add(t); return t; });
  const lines = tugs.map(() => { const l = mesh(new THREE.BoxGeometry(1, 0.3, 0.3), mat(0x222222)); group.add(l); return l; });
  const crew = Array.from({ length: 6 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); group.add(w); return w; });
  // dredger: hull with a ladder dipping to the trench
  const dredger = new THREE.Group(); group.add(dredger);
  { const h = mesh(new THREE.BoxGeometry(14, 4, 60), mat(0xd8382b)); h.position.y = 0.5; dredger.add(h); const c = mesh(new THREE.BoxGeometry(10, 8, 12), mat(0xf3f0e6)); c.position.set(0, 6, -20); dredger.add(c);
    const lad = mesh(new THREE.BoxGeometry(2, 2, 28), mat(PALETTE.steelDark)); lad.position.set(0, -6, 30); lad.rotation.x = 0.55; dredger.add(lad); }
  const ships = Array.from({ length: 3 }, (_, i) => { const s = new THREE.Group(); const h = mesh(new THREE.BoxGeometry(70, 6, 12), mat([0x34495e, 0x8a5a30, 0x2e8b57][i])); h.position.y = 1; s.add(h); const c = mesh(new THREE.BoxGeometry(10, 8, 10), mat(0xf3f0e6)); c.position.set(-25, 8, 0); s.add(c); group.add(s); return s; });
  const A = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(), new THREE.Vector3(0, 6, -R / 2 - 40), new THREE.Vector3(0, 6, R / 2 + 40), new THREE.Vector3(), new THREE.Vector3(0, 5, R / 2 + 60)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, g = p.win ? clamp01((ctx.progress - p.win[0]) / (p.win[1] - p.win[0])) : clamp01((ctx.u ?? 0) * 1.1);
      const gr = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : 1;
      cityH.forEach(([x, z, w, h, s, q], i) => { const hh = s > 0 ? h * clamp01(gr * 1.5 - q * 0.5) : h; m4.makeScale(w, Math.max(0.01, hh), w); m4.setPosition(x, 4 + hh / 2, z); city.setMatrixAt(i, m4); });
      city.instanceMatrix.needsUpdate = true;
      const nPlaced = mode === 'done' || mode === 'join' ? n - (mode === 'join' ? 1 : 0) : mode === 'sink' ? (p.placed ?? 2) : 0;
      placed.forEach((e, i) => { e.visible = i < nPlaced; });
      glow.visible = mode === 'join' && g > 0.8;
      trench.material = mat(mode === 'done' ? 0x7d6a4e : 0x3a3026);
      // active element
      active.visible = mode === 'tow' || mode === 'sink' || mode === 'join';
      pont.visible = mode === 'sink' || mode === 'join';
      let ax = 0, ay = -EH + 1.2, az = z0 + EL / 2 + nPlaced * EL;
      if (mode === 'tow') { ax = -600 + g * 900; az = 0; active.rotation.y = 0; }
      else { active.rotation.y = Math.PI / 2; const sink = mode === 'join' ? 1 : g; ay = (-EH + 1.2) + (trenchY - (-EH + 1.2)) * sink; if (mode === 'join') az += (1 - g) * 6; }
      active.position.set(ax, ay, az); pont.position.set(ax, 0, az); pont.rotation.y = active.rotation.y - Math.PI / 2 + Math.PI / 2;
      pont.rotation.y = 0;
      cables.forEach((c, i) => { const s = i ? 1 : -1; c.visible = pont.visible; c.scale.y = Math.max(0.5, 7 - (ay + EH)); c.position.set(ax + s * (EW / 2 - 3), (7 + ay + EH) / 2, az); });
      A[1].set(ax, ay + EH, az);
      // tugs: around the towed element / holding the pontoons
      tugs.forEach((tg, i) => {
        const on = mode === 'tow' || mode === 'sink'; tg.visible = on;
        const off = mode === 'tow' ? [[EL / 2 + 60, -14], [EL / 2 + 60, 14], [-EL / 2 - 40, -20], [-EL / 2 - 40, 20]][i] : [[0, -EW - 40], [0, EW + 40], [-80, 0], [80, 0]][i];
        const tx = ax + off[0], tz = (mode === 'tow' ? 0 : az) + off[1]; tg.position.set(tx, 0, tz); tg.rotation.y = mode === 'tow' ? 0 : (i < 2 ? Math.PI / 2 : 0);
        const L = lines[i]; L.visible = on; const ex = ax + Math.sign(off[0]) * EL / 2 * (mode === 'tow' ? 1 : 0), ez = (mode === 'tow' ? 0 : az);
        const dx = tx - ex, dz = tz - ez; L.scale.x = Math.hypot(dx, dz); L.position.set((tx + ex) / 2, 1.5, (tz + ez) / 2); L.rotation.y = Math.atan2(-dz, dx);
      });
      crew.forEach((w, i) => { w.visible = mode === 'tow' || mode === 'sink'; w.position.set(ax - 30 + i * 12, (mode === 'tow' ? ay : 0) + EH + (mode === 'sink' ? 3.4 - EH : 0), (mode === 'tow' ? 0 : az) + (i % 2 ? 6 : -6)); setWorkerPose(w, i % 2 ? 'walk' : 'stand', t + i); });
      dredger.visible = mode === 'dredge'; const dz2 = -R / 2 + 30 + g * (R - 60); dredger.position.set(0, 0, dz2); A[4].set(0, 4, dz2);
      ships.forEach((s, i) => { s.visible = mode === 'done' || mode === 'dredge'; s.position.set(((t * 6 + i * 900) % XL) - XL / 2, 0, (i - 1) * 90); });
      cars.forEach((c, i) => { const s = i % 2 ? 1 : -1, f = (t * 0.04 + i / cars.length) % 1; c.position.set((i % 4 < 2 ? -8 : 8), 5.2, s * (R / 2 + 620 - f * 600)); c.visible = mode === 'done'; });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
