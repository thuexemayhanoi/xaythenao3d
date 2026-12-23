// Tàu du lịch đã đóng xong nằm trên biển (tách khỏi builder ụ đóng tàu): thân xanh than, các tầng boong trắng có dải kính,
// ống khói, mái kính, hồ bơi; hoặc một khối hàng đóng sẵn (khối động cơ, bồn khí) nằm trên sà lan.
// { type: 'tower_liner', id, pos: [x, mặt nước, z], kind: 'liner'|'module', length: 365, decks: 12, rotY,
//   color (thân), deckColor, ghost: 0..1 (bóng mờ), path: [[x,z], [x,z]] + move: [u0, u1] (chạy theo thời gian cảnh),
//   tugs: 0 (số tàu lai kéo phía trước), smoke: false (khói nhẹ từ ống khói + hạt metan li ti), moduleColor }
// Mũi tàu hướng +x của đạo cụ. Neo: "<id>:0" = giữa boong trên cùng, "<id>:1" = đỉnh ống khói, "<id>:2" = mũi tàu.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { rng } from '../kit/noise.js';

export default function towerLiner({ kind = 'liner', length = 365, decks = 12, color = 0x1b2f5c, deckColor = 0xf7f7f4, ghost = 0,
  path = null, move = [0, 1], tugs = 0, smoke = false, moduleColor = 0xff8a2a, seed = 5 }) {
  const L = length, B = L * 0.132, Hh = L * 0.06, dH = L * 0.0088, draft = L * 0.025;
  const o = ghost ? { transparent: true, opacity: 1 - ghost * 0.6, depthWrite: !ghost } : undefined;
  const g = new THREE.Group(), ship = new THREE.Group(); g.add(ship);
  const box = (w, h, d, c, x, y, z, op = o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, op)); m.position.set(x, y, z); ship.add(m); return m; };
  let top = 0, funnelTop = new THREE.Vector3(), bow = new THREE.Vector3(L / 2, Hh * 0.5, 0);
  if (kind === 'module') {
    // sà lan phẳng + khối hàng lớn (động cơ) hoặc bồn khí nằm ngang
    box(L, Hh * 0.35, B * 1.1, 0x3b4048, 0, Hh * 0.17 - draft, 0);
    box(L * 0.7, Hh * 1.4, B * 0.8, moduleColor, -L * 0.05, Hh * 0.35 + Hh * 0.7 - draft, 0);
    top = Hh * 1.75 - draft;
  } else {
    // thân: hộp thuôn dần về mũi (3 đoạn), sọc xanh, đáy đỏ dưới mớn nước
    const seg = [[-0.5, 0.25, 1], [0.25, 0.42, 0.8], [0.42, 0.5, 0.45]];
    for (const [a, b, w] of seg) box((b - a) * L, Hh, B * w, color, (a + b) / 2 * L, Hh / 2 - draft, 0);
    box(L * 0.75, draft * 0.9, B * 0.98, 0xb0302a, -L * 0.12, draft * 0.45 - draft, 0);
    box(L * 0.9, 1.4, B + 0.4, 0x2bb7e8, -L * 0.03, Hh - 2 - draft, 0);
    for (let d = 0; d < decks; d++) {
      const len = L * (0.82 - d * 0.018), w = B * (1.08 - d * 0.012), y = Hh - draft + d * dH + dH / 2;
      box(len, dH - 0.4, w, deckColor, -L * 0.04, y, 0);
      box(len + 0.2, 1, w + 0.2, 0x3c8fd0, -L * 0.04, y + 0.2, 0);
    }
    top = Hh - draft + decks * dH;
    box(22 * L / 365, 14 * L / 365, 12 * L / 365, 0xf4f4f0, -L * 0.18, top + 7 * L / 365, 0);
    funnelTop.set(-L * 0.18, top + 14 * L / 365, 0);
    for (const f of [0.12, 0.26]) box(26 * L / 365, 0.6, 16 * L / 365, 0x46d3ff, L * f - L * 0.1, top + 0.4, 0);
    const dome = mesh(new THREE.SphereGeometry(16 * L / 365, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3c8fd0, { roughness: 0.2, ...(o || {}) }));
    dome.position.set(L * 0.3, top, 0); ship.add(dome);
    bow.set(L / 2, Hh * 0.6 - draft, 0);
  }
  // tàu lai phía trước, dây kéo
  for (let i = 0; i < tugs; i++) {
    const s = i % 2 ? 1 : -1, tx = L / 2 + 60 + i * 25, tz = tugs > 1 ? s * B * 0.6 : 0;
    const t = mesh(new THREE.BoxGeometry(30, 7, 10), mat(0xd8452e)); t.position.set(tx, 1, tz); g.add(t);
    const c = mesh(new THREE.BoxGeometry(9, 6, 7), mat(0xf2f2ee)); c.position.set(tx - 3, 7, tz); g.add(c);
    const ln = new THREE.Vector3(tx - 15, 3, tz).sub(new THREE.Vector3(L / 2, 3, 0));
    const rope = mesh(new THREE.BoxGeometry(ln.length(), 0.5, 0.5), mat(0x222222));
    rope.position.set((tx - 15 + L / 2) / 2, 3, tz / 2); rope.rotation.y = -Math.atan2(ln.z, ln.x); g.add(rope);
  }
  // khói nhẹ và hạt metan
  const puffs = [], dots = [];
  if (smoke && kind === 'liner') {
    const r = rng(seed);
    for (let i = 0; i < 10; i++) { const p = mesh(new THREE.SphereGeometry(1, 12, 8), mat(0xe8e8ea, { transparent: true, opacity: 0.45, depthWrite: false })); p.userData.k = i / 10; ship.add(p); puffs.push(p); }
    for (let i = 0; i < 70; i++) { const d = mesh(new THREE.SphereGeometry(0.9, 6, 4), mat(0x7fd6ff, { transparent: true, opacity: 0.8 })); d.userData.v = [(r() - 0.5) * L * 0.8, r(), (r() - 0.5) * B * 1.6]; ship.add(d); dots.push(d); }
  }
  ship.traverse(m => { if (m.isMesh) m.castShadow = !ghost; });
  return {
    group: g,
    update({ u = 0 }) {
      if (path) {
        const k = THREE.MathUtils.clamp((u - move[0]) / ((move[1] - move[0]) || 1), 0, 1);
        const [a, b] = path;
        g.position.x = THREE.MathUtils.lerp(a[0], b[0], k); g.position.z = THREE.MathUtils.lerp(a[1], b[1], k);
        g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      }
      for (const p of puffs) { const t = (p.userData.k + u * 0.8) % 1, s = 4 + t * 16 * L / 365; p.scale.setScalar(s); p.position.set(funnelTop.x - t * 40, funnelTop.y + t * 45 * L / 365, 0); p.material.opacity = 0.5 * (1 - t); }
      for (const d of dots) { const [x, k, z] = d.userData.v, t = (k + u * 0.6) % 1; d.position.set(x, top + 4 + t * 60 * L / 365, z); }
    },
    anchor: i => ship.localToWorld((i === 1 ? funnelTop : i === 2 ? bow : new THREE.Vector3(0, top, 0)).clone()),
  };
}
