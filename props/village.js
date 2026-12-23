// Làng xóm: nhà, ruộng, cây, người, dùng cho cảnh dân cư, tái định cư, lương thực, nhà bị ngập, "ai trả tiền".
// { type: 'village', id, pos: [x,y,z], rotY, style: 'viet'|'modern'|'ancient', houses: 14, spread: 60, fields: 6, trees: 24, people: 10, seed }
// Đứng trên mặt phẳng tại pos.y (chọn chỗ đất phẳng, hoặc đặt ground: true để có nền cỏ riêng, ground: 0xd9b27c để có nền màu khác). Mặt nhà quay về +z.
// Neo: "<id>:0" = giữa làng, "<id>:1" = sân làng nơi có người, "<id>:2" = ruộng.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

const box = (w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); return m; };
const STYLE = {
  viet: { wall: [0xf3e2b8, 0xf0d9a0, 0xe9e4d6], roof: [0xb5482e, 0xa63f2a, 0x9b5a3a], floors: 1 },
  modern: { wall: [0xf2efe6, 0xcfe0ea, 0xf0cfa6, 0xe6e6e6], roof: [0x5c6b78, 0xb5482e, 0x3f6f8f], floors: 3 },
  ancient: { wall: [0xc79a62, 0xb98a55], roof: [0xa98545, 0x96773c], floors: 1 },
};

function roof(w, d, h, c) {
  const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
  return mesh(g, mat(c));
}

export default function village({ style = 'viet', houses = 14, spread = 60, fields = 6, trees = 24, people = 10, ground = false, seed = 4 }) {
  const g = new THREE.Group(), r = rng(seed), S = STYLE[style] || STYLE.viet, pick = a => a[Math.floor(r() * a.length)], crew = [];
  if (ground) { const p = mesh(new THREE.CylinderGeometry(spread * 1.45, spread * 1.5, 1.5, 48), mat(ground === true ? PALETTE.grass : ground)); p.position.y = -0.74; g.add(p); }
  const cols = Math.ceil(Math.sqrt(houses * 1.6)), dx = spread * 1.5 / cols;
  for (let i = 0; i < houses; i++) {
    const w = 8 + r() * 3, d = 6 + r() * 2, f = 1 + Math.floor(r() * S.floors), h = 3.3 * f;
    const x = (i % cols - (cols - 1) / 2) * dx + (r() - 0.5) * 4, z = -spread * 0.12 - Math.floor(i / cols) * 16 + (r() - 0.5) * 4;
    const H = new THREE.Group(); H.position.set(x, 0, z); H.rotation.y = (r() - 0.5) * 0.3;
    H.add(box(w, h, d, pick(S.wall), 0, 0, 0), box(1.2, 2.1, 0.12, 0x6b4a30, 0, 0, d / 2));
    for (let k = 0; k < f; k++) for (const q of [-0.3, 0.3]) H.add(box(1.3, 1.1, 0.12, 0x4d7f9e, q * w, 1.2 + k * 3.3, d / 2));
    const R = roof(w + 1, d + 1.6, 2.3, pick(S.roof)); R.position.y = h; H.add(R); g.add(H);
  }
  for (let i = 0; i < fields; i++) {
    const x = (i % 3 - 1) * spread * 0.52, z = spread * 0.42 + Math.floor(i / 3) * spread * 0.38, w = spread * 0.48, d = spread * 0.34;
    g.add(box(w, 0.35, d, 0x8a6a3e, x, 0, z), box(w - 1.2, 0.12, d - 1.2, i % 2 ? 0xc9c24a : 0x6fbf4a, x, 0.32, z));
    const n = 10, rows = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 2, 0.55, 0.28), mat(i % 2 ? 0xe0c84a : 0x4f9e35), n), m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) rows.setMatrixAt(k, m.makeTranslation(x, 0.6, z - d / 2 + 1.2 + k * (d - 2.4) / (n - 1)));
    g.add(rows);
  }
  for (let i = 0; i < trees; i++) {
    const a = r() * Math.PI * 2, q = spread * (0.95 + r() * 0.35), x = Math.cos(a) * q, z = Math.sin(a) * q, h = 3 + r() * 2;
    g.add(box(0.5, h, 0.5, 0x7a5230, x, 0, z));
    const c = mesh(new THREE.IcosahedronGeometry(2.2 + r() * 1.2, 1), mat(r() > 0.5 ? 0x4e9e3a : 0x3f8a33, { flatShading: true })); c.position.set(x, h + 1.4, z); g.add(c);
  }
  for (let i = 0; i < people; i++) {
    const w = makeWorker({ shirt: pick([0xf3f0e6, 0x2f7fd6, 0xc0563c, 0x6a8f3c]), pants: 0x3a3a44, skin: r() > 0.5 ? PALETTE.skin : PALETTE.skinDark, hat: style === 'modern' ? 'none' : 'cloth' });
    w.userData.w = { x: (r() - 0.5) * spread * 0.7, z: spread * (0.02 + r() * 0.14), dir: r() * 6.28, ph: r(), pose: i % 3 ? 'walk' : 'stand' };
    g.add(w); crew.push(w);
  }
  const v = (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));
  return {
    group: g,
    anchor: i => (i === 1 ? v(0, 1.2, spread * 0.09) : i === 2 ? v(0, 1, spread * 0.6) : v(0, 3, 0)),
    update({ t }) {
      for (const w of crew) {
        const s = w.userData.w, L = 6, k = (t * 0.9 / L + s.ph * 2) % 2, back = k > 1, d = s.pose === 'walk' ? (back ? 2 - k : k) * L - L / 2 : 0;
        w.position.set(s.x + Math.sin(s.dir) * d, 0, s.z + Math.cos(s.dir) * d); w.rotation.y = s.dir + (back && d ? Math.PI : 0);
        setWorkerPose(w, s.pose, t * 0.9 + s.ph);
      }
      g.updateMatrixWorld(true);
    },
  };
}
