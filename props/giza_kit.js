// Bối cảnh riêng cho XTN01: thuyền chở đá trên sông Nile, mỏ đá, làng thợ, khối granit lớn, ruột tháp, dốc xoắn trong, chóp Lincoln, đồi đá gốc.
// { type: 'giza_kit', part: 'boats'|'quarry'|'town'|'granite'|'inside'|'innerRamp'|'spire'|'papyrus'|'mound', pos, rotY }
// Kích thước xấp xỉ, chỉ để minh họa. 'inside' đặt ở mặt cắt x = 0 của tháp, chỉ hiện khi đang cắt.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeStoneBlock, makeSledge } from '../kit/stone.js';
import { rng } from '../kit/noise.js';

const MUD = 0xc79a62, MUD2 = 0xb98a55, REED = 0xc9a24e, GRANITE = 0xb5776a, DARK = 0x3a2a20;
const box = (w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); return m; };
const person = (rand, x, y, z, rot) => {
  const w = makeWorker({ shirt: rand() > 0.5 ? PALETTE.shirtWhite : 0xd9b98a, pants: 0xf2ead6, skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark, hat: rand() > 0.5 ? 'cloth' : 'none' });
  w.position.set(x, y, z); w.rotation.y = rot; w.userData.ph = rand();
  return w;
};
const at = (g, x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));

function boats(g, rand, { count = 4, speed = 2.2, span = 420 }) {
  const list = [], crew = [];
  for (let i = 0; i < count; i++) {
    const b = new THREE.Group(), L = 26, s = new THREE.Shape();
    s.moveTo(-L / 2, 2.4); s.quadraticCurveTo(-L * 0.3, -0.9, 0, -0.9); s.quadraticCurveTo(L * 0.3, -0.9, L / 2, 3); s.lineTo(L * 0.38, 1.2); s.lineTo(-L * 0.38, 1.2); s.closePath();
    const hull = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.8, bevelSegments: 2, curveSegments: 10 });
    hull.translate(0, 0, -3); hull.rotateY(-Math.PI / 2);
    b.add(mesh(hull, mat(PALETTE.wood)), box(5.6, 0.2, 18, REED, 0, 1.1, 0));
    for (let k = 0; k < 4; k++) { const st = makeStoneBlock({ w: 2.2, h: 1.4, d: 1.6, color: PALETTE.casing }); st.position.set(k % 2 ? 1.2 : -1.2, 1.3, -3 + Math.floor(k / 2) * 2.4); b.add(st); }
    b.add(box(0.25, 11, 0.25, PALETTE.wood, 0, 1.2, 3));
    const sail = mesh(new THREE.PlaneGeometry(9, 6.5, 6, 6), mat(0xf5ead0, { side: THREE.DoubleSide }));
    const p = sail.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, 1.3 * (1 - (p.getX(k) / 4.5) ** 2));
    sail.geometry.computeVertexNormals(); sail.position.set(0, 8.4, 3.1); b.add(sail);
    b.add(box(0.12, 0.12, 6, PALETTE.wood, 1.6, 2, -11));
    for (const [x, z, r] of [[-2, 6, 0], [2, 6, 0], [1.4, -7.5, 0], [-2.2, -6.5, 0.6], [0, 8, 0]]) { const w = person(rand, x, 1.3, z, r); b.add(w); crew.push(w); }
    g.add(b); list.push(b);
  }
  return { update: t => {
    list.forEach((b, i) => { b.position.set((i % 2 ? 22 : -16), -1.1 + 0.12 * Math.sin(t + i), ((i / count) * span + t * speed) % span - span / 2); b.rotation.z = 0.02 * Math.sin(t * 0.8 + i); });
    crew.forEach(w => setWorkerPose(w, 'stand', 0));
  }, anchor: i => at(list[i % count], 0, 3, 0) };
}

function quarry(g, rand, { pad } = {}) {
  if (pad) g.add(box(104, pad, 122, 0xcfae74, 0, -pad, 17));   // nền mỏ phẳng cho chỗ đất dốc
  // Vách bậc quay về +z, khối đã tách nằm trước vách.
  for (let s = 0; s < 4; s++) g.add(box(90 - s * 8, 5, 14, s % 2 ? PALETTE.limestone : 0xd8b57a, 0, s * 5, -s * 9));
  for (let i = 0; i < 26; i++) g.add(box(0.12, 4.6, 0.3, DARK, -42 + i * 3.4, 0.1, 7));
  const crew = [], teams = [];
  for (let i = 0; i < 16; i++) {
    const st = makeStoneBlock({ w: 1.8, h: 1.3, d: 1.3, color: PALETTE.limestone });
    st.position.set(-34 + (i % 8) * 9 + rand() * 2, 0, 12 + Math.floor(i / 8) * 7); st.rotation.y = rand() * 0.6; g.add(st);
    const w = person(rand, -34 + (i % 8) * 9 - 1.6, 0, 12 + Math.floor(i / 8) * 7 + rand(), 1.4 + rand()); w.userData.pose = i % 3 ? 'pull' : 'stand'; g.add(w); crew.push(w);
    if (i < 10) { const h = person(rand, -38 + i * 8, 0, 8.4, Math.PI); h.userData.pose = 'carry'; g.add(h); crew.push(h); }
  }
  const sl = makeSledge({ ropeLength: 9 }); g.add(sl); teams.push(sl);
  for (let k = 0; k < 8; k++) { const w = person(rand, k % 2 ? 0.6 : -0.6, 0, sl.userData.ropeStart + 1.6 + Math.floor(k / 2) * 1.5, 0); w.userData.pose = 'pull'; sl.add(w); crew.push(w); }
  return { update: t => { sl.position.set(6, 0, 28 + (t * 0.9) % 30); crew.forEach(w => setWorkerPose(w, w.userData.pose, t * 0.8 + w.userData.ph)); },
    anchor: i => (i === 1 ? at(sl, 0, 1.2, 4) : i === 2 ? at(g, -20, 2, 10) : at(g, 0, 6, 0)) };
}

function town(g, rand) {
  const crew = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) {
    const w = 8 + rand() * 3, d = 7 + rand() * 3, h = 3 + rand() * 1.2, x = -60 + c * 14, z = -34 + r * 15;
    if (r === 2 && c > 2 && c < 6) continue; // sân lò bánh
    g.add(box(w, h, d, rand() > 0.5 ? MUD : MUD2, x, 0, z), box(w + 0.4, 0.35, d + 0.4, REED, x, h, z), box(1.2, 2, 0.15, DARK, x + 1, 0, z + d / 2));
    if (rand() > 0.6) g.add(box(w * 0.45, 2.2, d * 0.5, MUD2, x - w * 0.2, h, z));
  }
  for (let i = 0; i < 5; i++) { // lò bánh hình chuông, hũ bia, bàn bánh
    const o = mesh(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(MUD2)); o.position.set(-14 + i * 5, 0, -6); o.scale.y = 1.25; g.add(o);
    const mouth = mesh(new THREE.CircleGeometry(0.55, 14), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); mouth.position.set(-14 + i * 5, 0.75, -4.6); g.add(mouth);
    g.add(box(2.6, 0.8, 1.1, PALETTE.wood, -14 + i * 5, 0, 0));
    for (let k = 0; k < 8; k++) { const l = mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xc98a3c)); l.scale.set(1.3, 0.8, 1); l.position.set(-15 + i * 5 + (k % 4) * 0.6, 0.95, -0.25 + Math.floor(k / 4) * 0.5); g.add(l); }
    for (let k = 0; k < 3; k++) { const j = mesh(new THREE.CylinderGeometry(0.22, 0.32, 1, 12), mat(0xa65a33)); j.position.set(-15 + i * 5 + k * 0.8, 0.5, 2.6); g.add(j); }
    for (let k = 0; k < 3; k++) { const w = person(rand, -15 + i * 5 + k * 1.3, 0, k === 1 ? -2.6 : 1.3, k === 1 ? Math.PI : Math.PI * rand()); w.userData.pose = k === 2 ? 'carry' : 'stand'; g.add(w); crew.push(w); }
  }
  return { update: t => crew.forEach(w => setWorkerPose(w, w.userData.pose, t * 0.6 + w.userData.ph)), anchor: i => (i === 1 ? at(g, -4, 1.4, -1) : at(g, 0, 3, 0)) };
}

function granite(g, rand) {
  const block = { w: 3.4, h: 2.4, d: 6.8 }, sl = makeSledge({ block, ropeLength: 40 }), crew = [];
  const st = makeStoneBlock({ ...block, w: block.w * 1.005, h: block.h * 1.005, d: block.d * 1.005, color: GRANITE }); st.position.y = 0.32; sl.add(st);
  for (let k = 0; k < 56; k++) { const w = person(rand, [-1.8, -0.6, 0.6, 1.8][k % 4], 0, sl.userData.ropeStart + 2 + Math.floor(k / 4) * 1.5, 0); sl.add(w); crew.push(w); }
  g.add(sl);
  return { update: t => { sl.position.z = -20 + (t * 0.5) % 30; crew.forEach(w => setWorkerPose(w, 'pull', t * 0.6 + w.userData.ph * 0.3)); },
    anchor: i => (i === 1 ? at(sl, 0, 1.4, 16) : at(sl, 0, 1.6, 0)) };
}

// Hình phẳng dán vào mặt cắt x = 0: trục ngang = z, trục đứng = y.
function inside(g) {
  const flat = (pts, c, x) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))); const m = mesh(new THREE.ShapeGeometry(s), mat(c, { side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.x = x; g.add(m); };
  const lane = (a, b, w, c) => { const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), nz = -dy / l * w / 2, ny = dz / l * w / 2; flat([[a[0] + nz, a[1] + ny], [b[0] + nz, b[1] + ny], [b[0] - nz, b[1] - ny], [a[0] - nz, a[1] - ny]], c, 3.2); };
  flat([[-78, 0], [-52, 7], [-20, 11], [14, 12], [46, 8], [80, 0]], 0x9b7448, 3);           // đồi đá gốc
  lane([-108, 17], [-30, -20], 2.2, DARK);                                                       // lối xuống
  lane([-74, 1], [-38, 22], 2.2, DARK); lane([-38, 24], [0, 43], 5, DARK);                       // lối lên, hành lang lớn
  lane([-38, 22], [2, 22], 2, DARK); flat([[-3, 20], [3, 20], [3, 26], [0, 28], [-3, 26]], DARK, 3.3); // phòng hoàng hậu
  flat([[-3, 40], [13, 40], [13, 66], [5, 71], [-3, 66]], GRANITE, 3.3);                       // khối granit bao phòng vua
  flat([[0, 43], [10, 43], [10, 49], [0, 49]], DARK, 3.4);
  for (let k = 0; k < 4; k++) flat([[0.5, 52 + k * 3.4], [9.5, 52 + k * 3.4], [9.5, 53.2 + k * 3.4], [0.5, 53.2 + k * 3.4]], DARK, 3.4);
  return { update: () => {}, anchor: i => at(g, 4, i === 1 ? 6 : i === 2 ? 34 : 46, i === 1 ? 0 : i === 2 ? -18 : 5) };
}

function innerRamp(g) {
  // Dải xoắn bám sát trong mặt tháp, từ 1/3 chiều cao lên gần đỉnh; vẽ nổi ra ngoài mặt để nhìn thấy.
  const pts = [], H = 146.6, B = 115.15;
  for (let k = 0; k <= 26; k++) { const y = 46 + (k / 26) * 84, r = B * (1 - y / H) + 1.6, c = [[1, 1], [1, -1], [-1, -1], [-1, 1]][k % 4]; pts.push(new THREE.Vector3(c[0] * r, y, c[1] * r)); }
  const m = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0x662200, roughness: 0.7 }), segs = [];
  for (let k = 0; k < 26; k++) { const a = pts[k], b = pts[k + 1], s = mesh(new THREE.BoxGeometry(2.6, 2.6, a.distanceTo(b)), m); s.position.copy(a).lerp(b, 0.5); s.lookAt(b); g.add(s); segs.push(s); }
  return { update: (t, u) => segs.forEach((s, k) => { s.visible = k / 26 <= 0.15 + u * 1.1; }), anchor: () => pts[6].clone() };
}

function spire(g) {
  g.add(box(150, 24, 26, 0xcfc8b8, -40, 0, 0), box(30, 82, 30, 0xd8d1c0, 0, 0, 0));
  for (const [x, z] of [[-13, -13], [13, -13], [13, 13], [-13, 13]]) { const c = mesh(new THREE.ConeGeometry(3, 14, 6), mat(0x7f8a94)); c.position.set(x, 89, z); g.add(c); }
  for (let i = 0; i < 4; i++) g.add(box(4, 22, 30.6, 0x6f7a86, -9 + i * 6, 54, 0));
  const c = mesh(new THREE.ConeGeometry(15, 78, 8), mat(0x7f8a94)); c.position.y = 121; g.add(c);
  return { update: () => {}, anchor: () => at(g, 0, 160, 0) };
}

function papyrus(g, rand) {
  g.add(box(3.4, 0.7, 1.8, PALETTE.wood, 0, 0, 0));
  const sheet = box(2.6, 0.04, 1.2, 0xe8cf92, 0, 0.72, 0); g.add(sheet);
  for (const x of [-1.35, 1.35]) { const r = mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 12), mat(0xd9b970)); r.rotation.x = Math.PI / 2; r.position.set(x, 0.82, 0); g.add(r); }
  const ink = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 16; c++) { const m = box(0.05 + rand() * 0.07, 0.01, 0.05 + rand() * 0.05, rand() > 0.85 ? 0x9c2f1f : 0x2a1c12, -1.12 + c * 0.15, 0.765, -0.48 + r * 0.16); g.add(m); ink.push(m); }
  const w = person(rand, 0.4, -0.35, -1.5, 0); g.add(w);
  return { update: (t, u) => { ink.forEach((m, k) => { m.visible = k / ink.length < 0.25 + u; }); setWorkerPose(w, 'stand', 0); }, anchor: () => at(g, 0, 0.8, 0) };
}

function mound(g) {
  const geo = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), q = geo.attributes.position, r = rng(5);
  for (let i = 0; i < q.count; i++) { const k = 0.93 + 0.12 * Math.sin(q.getX(i) * 9 + q.getZ(i) * 7) + r() * 0.03; q.setXYZ(i, q.getX(i) * 82 * k, q.getY(i) * 13 * k, q.getZ(i) * 78 * k); }
  geo.computeVertexNormals(); g.add(mesh(geo, mat(0x9b7448, { flatShading: true })));
  return { update: () => {}, anchor: () => at(g, 0, 13, 0) };
}

const PARTS = { mound, boats, quarry, town, granite, inside, innerRamp, spire, papyrus };

export default function gizaKit(p) {
  const group = new THREE.Group(), part = PARTS[p.part](group, rng(p.seed ?? 31), p);
  return { group, anchor: part.anchor, update({ t, u }) { group.updateMatrixWorld(true); part.update(t, u); group.updateMatrixWorld(true); } };
}
