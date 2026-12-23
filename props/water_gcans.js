// Bể điều áp ngầm kiểu G-Cans (Tokyo): hộp bê tông 177 × 78 × 25 m dưới đất, 59 cột 2 × 7 × 18 m đỡ mái.
// { type: 'water_gcans', id, pos, rotY, mode: 'build'|'inside'|'flood'|'cover', grow: [p0,p1] (build; trống = theo u),
//   visitors: 14 }
// build: hố đào → sàn → tường → cột mọc → mái đậy. inside: bể xong, đèn, khách tham quan đi giữa rừng cột.
// flood: nước đổ vào từ đầu -x (thác từ cửa hầm), mực nước dâng theo u. cover: mái lấp đất, sân bóng trên mặt, mặt trước
// cắt hở để thấy bể bên dưới. Mặt đất ở y = 0, sàn bể ở y = -25.
// Neo ":0" giữa bể (cao 2 m trên sàn), ":1" hàng cột gần, ":2" mái nhìn từ dưới, ":3" cửa nước vào, ":4" khách, ":5" sân bóng.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const C = (c, e = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: c, emissiveIntensity: e });

export default function waterGcans(p) {
  const mode = p.mode ?? 'inside', L = 177, W = 78, H = 25.4, group = new THREE.Group(), r = rng(35);
  const y0 = -H;
  const add = (w, h, d, m, x, y, z) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); group.add(o); return o; };
  // ground around (four slabs leave the pit), deep earth below
  const G = 3000, grass = mat(0x86a95a), earth = mat(0x8a7356);
  add(G, 8, (G - W) / 2 - 4, grass, 0, -4, -(W / 2 + 4 + ((G - W) / 2 - 4) / 2));
  const front = add(G, 8, (G - W) / 2 - 4, grass, 0, -4, W / 2 + 4 + ((G - W) / 2 - 4) / 2);
  for (const s of [-1, 1]) add((G - L) / 2 - 4, 8, W + 8, grass, s * (L / 2 + 4 + ((G - L) / 2 - 4) / 2), -4, 0);
  add(L + 40, 60, W + 40, earth, 0, y0 - 31, 0);
  if (mode === 'cover') { add(G, 40, 60, earth, 0, y0 - 20.6, W / 2 + 34); for (const s2 of [-1, 1]) add((G - L) / 2, H + 8, 60, earth, s2 * (L / 2 + (G - L) / 4), -H / 2 - 4, W / 2 + 34); }
  // town houses far around
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), 300), m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 300; i++) { let x, z; do { x = (r() - 0.5) * 1800; z = (r() - 0.5) * 1800; } while (Math.abs(x) < 200 && Math.abs(z) < 140); const h = 6 + r() * 12, w = 10 + r() * 10; m4.makeScale(w, h, w); m4.setPosition(x, h / 2, z); houses.setMatrixAt(i, m4); houses.setColorAt(i, col.setHex([0xf3e2b8, 0xe9e4d6, 0xd8cfbf, 0xc9d3df][i % 4])); }
  houses.castShadow = true; group.add(houses);
  // tank
  const cm = C(0xcfcac0, 0.22), dm = C(0x7d786e, 0.08), wm = C(0xb5afa4, 0.12), rm = C(0x6f6a62, 0.05);
  const floor = add(L, 1.2, W, dm, 0, y0 - 0.6, 0);
  const walls = [add(L, H, 1.5, wm, 0, y0 + H / 2, -W / 2 - 0.75), add(L, H, 1.5, wm, 0, y0 + H / 2, W / 2 + 0.75), add(1.5, H, W, wm, -L / 2 - 0.75, y0 + H / 2, 0), add(1.5, H, W, wm, L / 2 + 0.75, y0 + H / 2, 0)];
  const roof = add(L + 3, 1.5, W + 3, rm, 0, -0.75, 0);
  // inflow opening (tunnel mouth) on the -x wall
  const mouth = mesh(new THREE.CircleGeometry(5.3, 24), mat(0x1f2328)); mouth.rotation.y = Math.PI / 2; mouth.position.set(-L / 2 + 0.05, y0 + 7, 0); group.add(mouth);
  // 59 columns: 6 rows × 10, minus one
  const cols = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
    if (i === 9 && j === 5) continue;
    const x = -L / 2 + 12 + i * (L - 24) / 9, z = -W / 2 + 9 + j * (W - 18) / 5;
    const c = add(2, 18, 7, cm, x, y0 + 9, z); cols.push(c);
    const beam = add(2.4, 7.4, 7.4, cm, x, y0 + 18 + 3.7, z); c.userData.beam = beam;   // column capital up to the roof
  }
  // lamps on columns
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), cols.length); group.add(lamps);
  cols.forEach((c, i) => { m4.makeTranslation(c.position.x + 1.2, y0 + 6, c.position.z); lamps.setMatrixAt(i, m4); });
  // staircase from the roof hatch (visitors come in)
  const stair = add(4, 0.6, 30, mat(0x6b6f75), L / 2 - 8, y0 + H / 2, W / 2 - 6); stair.rotation.x = 0.7;
  // visitors (helmets) and a guide
  const vis = Array.from({ length: p.visitors ?? 14 }, (_, i) => { const w = makeWorker({ shirt: [0x2f7fd6, 0xe8473d, 0xf3f0e6, 0x3aa856][i % 4], pants: 0x2f4058, hat: 'hardhat' }); group.add(w); return w; });
  // water (flood): level grows with u, inflow sheet from the tunnel mouth
  const water = add(L, 1, W, mat(0x5a8a6a, { transparent: true, opacity: 0.85 }), 0, y0, 0);
  const fall = mesh(new THREE.PlaneGeometry(10, 1), mat(0xe9f6ff, { transparent: true, opacity: 0.8, side: THREE.DoubleSide })); fall.rotation.y = Math.PI / 2; group.add(fall);
  // cover: soccer field on the roof (grass, lines, goals)
  const field = new THREE.Group(); group.add(field);
  { const g = mesh(new THREE.BoxGeometry(L - 20, 0.6, W - 10), mat(0x4f9a3f)); g.position.y = 0.3; field.add(g);
    const line = (w, d, x, z) => { const l = mesh(new THREE.BoxGeometry(w, 0.1, d), mat(0xffffff)); l.position.set(x, 0.65, z); field.add(l); };
    line(L - 30, 0.5, 0, -(W - 20) / 2); line(L - 30, 0.5, 0, (W - 20) / 2); line(0.5, W - 20, -(L - 30) / 2, 0); line(0.5, W - 20, (L - 30) / 2, 0); line(0.5, W - 20, 0, 0);
    for (const s of [-1, 1]) { const g2 = mesh(new THREE.BoxGeometry(1, 2.5, 7.5), mat(0xffffff)); g2.position.set(s * (L - 30) / 2, 1.5, 0); field.add(g2); } }
  const players = Array.from({ length: 10 }, (_, i) => { const w = makeWorker({ shirt: i < 5 ? 0xe8473d : 0x2f7fd6, pants: 0xf3f0e6 }); field.add(w); return w; });
  const A = [new THREE.Vector3(0, y0 + 2, 0), new THREE.Vector3(-L / 2 + 12, y0 + 6, W / 2 - 9), new THREE.Vector3(0, -2, 0), new THREE.Vector3(-L / 2 + 1, y0 + 7, 0), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, u = ctx.u ?? 0;
      const g = mode === 'build' ? (p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01(u * 1.1)) : 1;
      // build order: floor 0-0.25, walls 0.25-0.5, columns 0.5-0.8, roof 0.8-1
      floor.visible = g > 0.05;
      const wf = clamp01((g - 0.25) / 0.25); walls.forEach(w => { w.visible = wf > 0.01; w.scale.y = Math.max(0.01, wf); w.position.y = y0 + H * wf / 2; });
      const cf = clamp01((g - 0.5) / 0.3); cols.forEach((c, i) => { const f = clamp01(cf * 1.5 - (i / cols.length) * 0.5); c.visible = f > 0.01; c.scale.y = Math.max(0.01, f); c.position.y = y0 + 9 * f; c.userData.beam.visible = f >= 1; });
      roof.visible = g >= 0.8 && (mode !== 'build' || g > 0.85);
      lamps.visible = mode === 'inside' || mode === 'flood';
      if (mode === 'cover') { walls[1].visible = false; front.position.z = W / 2 + 64 + ((G - W) / 2 - 4) / 2; }
      field.visible = mode === 'cover';
      players.forEach((w, i) => { const a = t * 0.3 + i; w.position.set(Math.sin(a) * 50 * ((i % 5) / 5 + 0.3), 0.6, Math.cos(a * 1.3) * 25); w.rotation.y = a; setWorkerPose(w, 'walk', t * 2 + i); });
      // visitors walk in a file along the column rows
      vis.forEach((w, i) => {
        w.visible = mode === 'inside';
        const f = (t * 0.015 + i * 0.03) % 1, x = L / 2 - 20 - f * (L - 40), z = (i % 2) * 1.6 - 0.8;
        w.position.set(x, y0, z); w.rotation.y = -Math.PI / 2; setWorkerPose(w, 'walk', t * 1.5 + i);
      });
      A[4].copy(vis[0].position).setY(y0 + 1.5);
      const fl = mode === 'flood', lvl = fl ? y0 + 0.2 + u * (H - 6) : y0;
      water.visible = fl; water.scale.y = Math.max(0.05, lvl - y0); water.position.y = y0 + (lvl - y0) / 2;
      fall.visible = fl; fall.scale.y = Math.max(0.5, y0 + 7 - lvl); fall.position.set(-L / 2 + 4, (y0 + 7 + lvl) / 2, 0);
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
