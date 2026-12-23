// Vật thể kể chuyện cho các tập cổ đại (nhóm C5): dựng đơn giản đúng thứ lời dẫn nhắc tới.
// { type: 'story_ancient', id, part, pos, rotY, ...tham số của part }
//   forest    { count: 60, spread: 80, inner: 0 }                  rừng nhiệt đới / cây rải rác
//   forest    palm: true → cây cọ (thân mảnh, tán xòe dẹt)
//   rats      { count: 40, spread: 8 }                             chuột Polynesia gặm hạt cọ trên mặt đất
//   tools     { }                                                   đục, búa, nêm gỗ cắm trong khe đá, gáo rót nước (giả thuyết tách đá)
//   rubble    { piles: [[x,z,r],...] }                              các đống đá vụn thải ra quanh hố
//   footprint { w: 69.5, d: 30.9, cols: [17, 8] }                  mặt bằng đền Hy Lạp (Parthenon): nền + hàng cột thấp, để so tỉ lệ
//   rain      { size: [w, h, d], count: 1200 }                      mưa: các vệt nước rơi trong một hộp
//   polywall  { w: 8, h: 3.2 }                                      tường đá đa giác ghép khít (kiểu Inca) + lưỡi dao không lách vào được
//   trapdoor  { }                                                   cửa hình thang trong tường dày chân, khối lớn nhất ở hàng dưới
//   fault     { }                                                   khối đất cắt có mặt đứt gãy đỏ; nửa trên rung và trượt nhẹ
//   warriors  { rows: 2, cols: 5, gap: 1.6, pose: 'spear'|'crossbow'|'mix', paint: false, explode: 0 }
//             tượng binh mã chi tiết cho cận cảnh: bệ, giày mũi vuông, xà cạp, áo giáp lá, cổ áo, tay, mặt, búi tóc lệch phải;
//             explode > 0 tách rời đầu / thân / tay / chân (chế tác từng phần rồi lắp)
//   weapons   { }                                                   giá vũ khí đồng: nỏ, giáo, kích, bó tên
//   tombcut   { }                                                   mặt cắt gò lăng: lớp đất nện, địa cung, sông thủy ngân ánh bạc
//   haul      { path, speed: 0.8, pullers: 16, stone: [w, h, d], color, moai }  khối đá nằm trên xe trượt gỗ, ray gỗ lót, hai hàng người kéo dây
//   kiln      { }                                                   lò nung cắt đôi: buồng lửa, tượng bên trong, khói
//   well      { }                                                   giếng làng giữa ruộng, ống xuống tới đầu tượng dưới đất
//   coil      { }                                                   tượng cắt dọc: chân đặc, thân rỗng gồm vòng đất cuộn
//   elephants { count: 2, path: [[x,z],...], speed: 1.2, load: 'log'|'stone' }  voi kéo gỗ/đá, có quản tượng
//   oxcarts   { count: 3, path, speed: 1.5 }                        xe bò chở đá
//   rafts     { count: 4, path, speed: 1.5, y: 0 }                  bè tre chở khối đá trên kênh/hào
//   canal     { path, width: 12, y: 0 }                             dải kênh nước có bờ đá ong
//   mortar    { }                                                   bếp lửa, nồi cháo gạo nếp, đống vôi, thùng trộn, thợ khuấy
//   bricks    { }                                                   hai chồng gạch: xếp khô (khe hở) và có vữa (mạch trắng)
//   crystal   { size: 6 }                                           mạng tinh thể canxi cacbonat + sợi amylopectin (vi mô)
//   route     { points: [[x,y,z],...], color, width: 2 }            đường tuyến/viền phát sáng màu vàng
//   scale     { sizes: [[w,h,d,label],...], color }                 dãy khối đá to dần, người đứng làm thước
//   camels    { count: 6, path, speed: 1.4 }                        đoàn lạc đà chở hàng, người dắt
//   siq       { length: 260, width: 5, height: 70, colors }         khe núi hẹp hai vách cao, uốn lượn (trục +z)
//   cistern   { }                                                   bể chứa nước đục vào đá + máng dẫn dọc vách
//   tomb      { }                                                   hầm mộ dưới sân: các hốc mộ trong lòng đá
// Neo: "<id>:0" = giữa, "<id>:1" = vật đang chuyển động (voi, bè, xe, lạc đà) hoặc chỗ đáng nhìn nhất.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeStoneBlock } from '../kit/stone.js';
import { rng } from '../kit/noise.js';
import { makeMoaiMesh } from './moai.js';

const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); return m; };
const person = (rand, opts = {}) => makeWorker({ shirt: rand() > 0.5 ? PALETTE.shirtWhite : 0xd9b98a, pants: 0xf2ead6, skin: rand() > 0.5 ? PALETTE.skin : PALETTE.skinDark, hat: rand() > 0.5 ? 'cloth' : 'none', ...opts });

// Point and heading at fraction f (0..1) along a polyline [[x,z],...] (local coordinates).
function along(path, f) {
  const segs = []; let L = 0;
  for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push(l); L += l; }
  let d = ((f % 1) + 1) % 1 * L;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const a = path[i], b = path[i + 1], k = Math.min(1, d / segs[i]);
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(b[0] - a[0], b[1] - a[1]), L };
    }
    d -= segs[i];
  }
  return { x: path[0][0], z: path[0][1], ry: 0, L };
}

function makeElephant() {
  const g = new THREE.Group(), grey = 0x8e8a86;
  const body = mesh(new THREE.SphereGeometry(1, 14, 10).scale(1.35, 1.15, 2.1), mat(grey)); body.position.y = 2.6; g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.85, 12, 10), mat(grey)); head.position.set(0, 3.1, 2.1); g.add(head);
  const trunk = mesh(new THREE.CylinderGeometry(0.18, 0.32, 2.2, 8), mat(grey)); trunk.position.set(0, 2, 2.7); trunk.rotation.x = 0.25; g.add(trunk);
  for (const s of [-1, 1]) { const ear = mesh(new THREE.CircleGeometry(0.8, 12), mat(0x7f7a76, { side: THREE.DoubleSide })); ear.position.set(s * 0.8, 3.2, 1.8); ear.rotation.y = s * 1.1; g.add(ear); }
  const legs = [];
  for (const [x, z] of [[-0.7, 1.2], [0.7, 1.2], [-0.7, -1.2], [0.7, -1.2]]) { const l = mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.8, 8), mat(grey)); l.position.set(x, 0.9, z); g.add(l); legs.push(l); }
  g.add(box(1.6, 0.15, 1.4, 0xb5482e, 0, 3.75, 0));
  g.userData.legs = legs;
  return g;
}

function movers(g, rand, { count, path, speed }, make, poseKind) {
  const list = [];
  for (let i = 0; i < count; i++) { const m = make(i); g.add(m); list.push(m); }
  const L = along(path, 0).L || 1;
  return {
    update: t => list.forEach((m, i) => {
      const p = along(path, t * speed / L + i / count);
      m.position.set(p.x, m.userData.y ?? 0, p.z); m.rotation.y = p.ry;
      (m.userData.walkers || []).forEach((w, k) => setWorkerPose(w, poseKind, t * 0.9 + k * 0.3));
      (m.userData.legs || []).forEach((l, k) => { l.rotation.x = 0.35 * Math.sin(t * 2.4 + k * Math.PI / 2); });
    }),
    anchor: i => (i === 0 ? g.localToWorld(new THREE.Vector3(...[path[0][0], 2, path[0][1]])) : list[(i - 1) % count].localToWorld(new THREE.Vector3(0, 2.5, 0))),
  };
}

const CLAY = 0x9c7a5e;
function figure(h = 1.85, c = CLAY) {
  const f = new THREE.Group();
  for (const x of [-0.13, 0.13]) f.add(box(0.2, h * 0.42, 0.22, c, x, 0, 0));
  const robe = mesh(new THREE.CylinderGeometry(0.24, 0.36, h * 0.38, 10), mat(c)); robe.position.y = h * 0.6; f.add(robe);
  const head = mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(c)); head.position.y = h * 0.87; f.add(head);
  return f;
}

function crossbow() {
  const g = new THREE.Group(), wood = 0x6a4a2a, bronze = 0xb08d3a;
  g.add(box(0.06, 0.06, 0.75, wood, 0, 0, 0));                       // stock along z
  const bow = mesh(new THREE.TorusGeometry(0.55, 0.025, 5, 16, Math.PI * 0.7), mat(wood)); bow.rotation.set(Math.PI / 2, 0, Math.PI * 0.15 + Math.PI); bow.position.set(0, 0.03, 0.55); g.add(bow);
  g.add(box(0.95, 0.005, 0.005, 0xe8dcc0, 0, 0.03, 0.2));             // string
  g.add(box(0.08, 0.08, 0.1, bronze, 0, 0.03, 0.05));                  // bronze trigger box
  return g;
}

// Detailed terracotta warrior (~1.9 m with plinth). pose: 'spear' (right hand raised, holding a spear), 'crossbow' (kneeling-less
// standing archer, crossbow held across), 'none'. explode: pieces pulled apart (made separately, then assembled).
function warrior(rand, pose = 'spear', paint = false, explode = 0) {
  const g = new THREE.Group(), e = explode;
  const clay = new THREE.Color(0x9c7a5e).offsetHSL(0, 0, (rand() - 0.5) * 0.06).getHex();
  const C = paint ? { coat: [0x8a2f2a, 0x2f5a8a, 0x3f7a4a, 0x7a3a7a][Math.floor(rand() * 4)], armor: 0x3a3430, skin: 0xd9b08a, trou: 0x4a6a8a } : { coat: clay, armor: new THREE.Color(clay).offsetHSL(0, 0, -0.06).getHex(), skin: clay, trou: clay };
  const part = (y) => { const p = new THREE.Group(); p.position.y = y; g.add(p); return p; };
  const plinth = part(0); plinth.add(box(0.75, 0.1, 0.65, 0x8e6e54, 0, 0, 0));
  const legs = part(0.1 + e * 0.1);
  for (const x of [-0.12, 0.12]) {
    legs.add(box(0.13, 0.08, 0.3, C.armor, x, 0, 0.04));                                   // square-toed shoe
    const shin = mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.45, 8), mat(C.trou)); shin.position.set(x, 0.3, 0); legs.add(shin);
    for (let k = 0; k < 3; k++) { const r = mesh(new THREE.TorusGeometry(0.075, 0.012, 4, 10), mat(C.armor)); r.rotation.x = Math.PI / 2; r.position.set(x, 0.15 + k * 0.1, 0); legs.add(r); } // puttees
    const thigh = mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.3, 8), mat(C.trou)); thigh.position.set(x, 0.66, 0); legs.add(thigh);
  }
  const body = part(0.92 + e * 0.35);
  const skirt = mesh(new THREE.CylinderGeometry(0.24, 0.33, 0.3, 14), mat(C.coat)); skirt.position.y = 0.0; body.add(skirt);
  const torso = mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.52, 14), mat(C.coat)); torso.position.y = 0.4; body.add(torso);
  for (let r = 0; r < 5; r++) for (let c = -3; c <= 3; c++) {                                     // lamellar armour plates on front and sides
    const a = c * 0.33; const pl = box(0.075, 0.085, 0.02, C.armor, Math.sin(a) * 0.255, 0.18 + r * 0.095, Math.cos(a) * 0.255); pl.rotation.y = a; body.add(pl);
    const pb = box(0.075, 0.085, 0.02, C.armor, Math.sin(a + Math.PI) * 0.255, 0.18 + r * 0.095, Math.cos(a + Math.PI) * 0.255); pb.rotation.y = a; body.add(pb);
  }
  for (const s of [-1, 1]) { const sh = box(0.16, 0.06, 0.22, C.armor, s * 0.27, 0.66, 0); sh.rotation.z = s * -0.35; body.add(sh); } // shoulder guards
  const collar = mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12), mat(C.coat)); collar.rotation.x = Math.PI / 2; collar.position.y = 0.7; body.add(collar);
  const arms = part(0.92 + e * 0.35);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * (0.31 + e * 0.35), 0.62, 0); arms.add(arm);
    const up = mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.3, 8), mat(C.coat)); up.position.y = -0.15; arm.add(up);
    const fore = new THREE.Group(); fore.position.y = -0.3; arm.add(fore);
    const lo = mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.28, 8), mat(C.coat)); lo.position.y = -0.14; fore.add(lo);
    const hand = mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(0.9, 1.2, 0.8), mat(C.skin)); hand.position.y = -0.31; fore.add(hand);
    if (pose === 'spear' && s > 0) { arm.rotation.x = -0.2; fore.rotation.x = -1.35; }
    else if (pose === 'crossbow') { arm.rotation.x = -0.5; fore.rotation.x = -1.0; arm.rotation.z = -s * 0.25; }
    else { fore.rotation.x = -0.25; }
    arm.userData.hand = hand;
    if (s > 0) arms.userData.right = arm; else arms.userData.left = arm;
  }
  const head = part(1.68 + e * 0.6);
  const neck = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8), mat(C.skin)); neck.position.y = -0.04; head.add(neck);
  const skull = mesh(new THREE.SphereGeometry(0.115, 14, 12).scale(0.95, 1.12, 1), mat(C.skin)); skull.position.y = 0.11; head.add(skull);
  head.add(box(0.03, 0.05, 0.04, C.skin, 0, 0.1, 0.11));                                        // nose
  for (const s of [-1, 1]) { head.add(box(0.035, 0.012, 0.01, 0x3a2a20, s * 0.045, 0.15, 0.108)); head.add(box(0.03, 0.05, 0.02, C.skin, s * 0.115, 0.11, 0)); } // eyes (incised), ears
  head.add(box(0.07, 0.012, 0.01, 0x5a3a2a, 0, 0.055, 0.105));                                  // moustache
  const hair = mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.98, 1.1, 1.02), mat(paint ? 0x1e1a18 : C.armor)); hair.position.y = 0.12; head.add(hair);
  const knot = mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(paint ? 0x1e1a18 : C.armor)); knot.position.set(0.07, 0.26, -0.03); head.add(knot); // topknot, offset to the right
  if (!e) {
    const hand = arms.userData.right.userData.hand, wp = new THREE.Vector3();
    g.updateMatrixWorld(true); hand.getWorldPosition(wp); g.worldToLocal(wp);
    if (pose === 'spear') { const sp = new THREE.Group(); sp.add(mesh(new THREE.CylinderGeometry(0.018, 0.022, 2.9, 6), mat(0x6a4a2a))); const tip = mesh(new THREE.ConeGeometry(0.04, 0.22, 6), mat(0xb08d3a, { metalness: 0.6, roughness: 0.35 })); tip.position.y = 1.55; sp.add(tip); sp.position.set(wp.x, wp.y + 0.3, wp.z); g.add(sp); }
    if (pose === 'crossbow') { const xb = crossbow(); xb.position.set(0, wp.y + 0.02, wp.z + 0.05); xb.rotation.y = 0; g.add(xb); }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

const PARTS = {
  tools(g, rand, { color = 0x4a4642 }) {
    const rock = color, wood = PALETTE.wood, iron = 0x5a5f66;
    g.add(box(6, 1.6, 3, rock, -1.6, 0, 0)); g.add(box(6, 1.6, 3, rock, 1.6, 0, -0.1));   // two halves of a block, split along a crack
    g.add(box(0.12, 1.2, 3.02, 0x1e1c1a, 0, 0.5, 0));                                   // the crack
    for (let k = 0; k < 4; k++) g.add(box(0.22, 0.6, 0.35, wood, 0, 1.35, -1.1 + k * 0.75)); // wooden wedges in the crack
    // carver kneeling-height on the block: left hand holds the chisel on the crack, right arm swings a mallet
    const w2 = person(rand); w2.position.set(1.1, 1.6, 0.9); w2.rotation.y = -Math.PI / 2; g.add(w2);
    const { armL, armR } = w2.userData;
    armL.rotation.x = -1.2;
    const chisel = mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.45, 6), mat(iron)); chisel.position.set(0, -0.55, 0.05); chisel.rotation.x = 0.4; armL.add(chisel);
    const hammer = new THREE.Group(); hammer.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), mat(wood))); hammer.add(box(0.12, 0.12, 0.26, iron, 0, 0.2, 0));
    hammer.position.set(0, -0.5, 0); armR.add(hammer);
    const jug = mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(0xa0583a)); jug.position.set(-0.4, 2.1, 1.4); g.add(jug);
    const drops = new THREE.Group(); g.add(drops);
    for (let k = 0; k < 6; k++) drops.add(mesh(new THREE.SphereGeometry(0.06, 6, 5), mat(0x5ab4ec)));
    const w = person(rand); w.position.set(-1.2, 1.6, 1.6); w.rotation.y = 2.4; g.add(w);
    w.userData.armR.rotation.x = -1.4; w.userData.armL.rotation.x = -1.2;
    return { update: t => { drops.children.forEach((d, k) => { const u = (t * 1.2 + k / 6) % 1; d.position.set(-0.25 + u * 0.25, 2 - u * 0.6, 1.2 - u * 1.1); }); armR.rotation.x = -2.6 + 1.5 * Math.max(0, Math.sin(t * 5)); }, anchor: () => g.localToWorld(new THREE.Vector3(0, 1.6, 0)) };
  },
  rubble(g, rand, { piles = [[0, 0, 8]] }) {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const n = piles.reduce((a, p) => a + Math.round(p[2] * p[2] * 1.2), 0), inst = new THREE.InstancedMesh(geo, mat(0xffffff), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let i = 0;
    for (const [x, z, r] of piles) {
      const cnt = Math.round(r * r * 1.2);
      for (let k = 0; k < cnt; k++) {
        const a = rand() * 6.283, d = Math.sqrt(rand()) * r, h = (1 - d / r) * r * 0.6, s = 0.4 + rand() * 0.9;
        m.compose(new THREE.Vector3(x + Math.cos(a) * d, h * rand() + s * 0.4, z + Math.sin(a) * d), q.setFromEuler(e.set(rand() * 3, rand() * 3, 0)), new THREE.Vector3(s, s * 0.8, s));
        inst.setMatrixAt(i, m); inst.setColorAt(i, c.setHex([0x4a4642, 0x5a5550, 0x3e3a37][k % 3])); i++;
      }
    }
    inst.castShadow = true; g.add(inst);
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(piles[i % piles.length][0], 2, piles[i % piles.length][1])) };
  },
  footprint(g, rand, { w = 69.5, d = 30.9, cols = [17, 8], color = 0xe8e2d4 }) {
    g.add(box(w, 1.2, d, color, 0, 0, 0));
    const [nx, nz] = cols, geo = new THREE.CylinderGeometry(0.9, 1, 4, 10), inst = new THREE.InstancedMesh(geo, mat(color), 2 * nx + 2 * (nz - 2));
    const m = new THREE.Matrix4(); let i = 0;
    const put = (x, z) => { m.makeTranslation(x, 3.2, z); inst.setMatrixAt(i++, m); };
    for (let k = 0; k < nx; k++) { const x = -w / 2 + 2 + k * (w - 4) / (nx - 1); put(x, -d / 2 + 2); put(x, d / 2 - 2); }
    for (let k = 1; k < nz - 1; k++) { const z = -d / 2 + 2 + k * (d - 4) / (nz - 1); put(-w / 2 + 2, z); put(w / 2 - 2, z); }
    g.add(inst);
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, 3, 0)) };
  },
  rain(g, rand, { size = [120, 80, 120], count = 1200 }) {
    const [W, H, D] = size, inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 3), new THREE.MeshBasicMaterial({ color: 0xa8c8e8, transparent: true, opacity: 0.6 }), count);
    const seeds = Array.from({ length: count }, () => [(rand() - 0.5) * W, rand() * H, (rand() - 0.5) * D]), m = new THREE.Matrix4();
    g.add(inst);
    return { update: t => { seeds.forEach(([x, y, z], i) => { m.makeTranslation(x, ((y - t * 22) % H + H) % H, z); inst.setMatrixAt(i, m); }); inst.instanceMatrix.needsUpdate = true; }, anchor: () => g.localToWorld(new THREE.Vector3(0, H / 2, 0)) };
  },
  polywall(g, rand, { w = 8, h = 3.2, color = 0x9d978a }) {
    // jittered grid -> each cell an extruded irregular polygon, tiny inset so the joints read as hairlines
    const nx = Math.round(w / 0.9), ny = Math.round(h / 0.75), V = [];
    for (let j = 0; j <= ny; j++) { V.push([]); for (let i = 0; i <= nx; i++) { const edge = i === 0 || i === nx || j === 0 || j === ny; V[j].push([i * w / nx + (edge ? 0 : (rand() - 0.5) * 0.5), j * h / ny + (edge && (j === 0 || j === ny) ? 0 : (rand() - 0.5) * 0.35)]); } }
    const c = new THREE.Color();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]], cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
      const shp = new THREE.Shape(q.map(([x, y]) => new THREE.Vector2(cx + (x - cx) * 0.985, cy + (y - cy) * 0.985)));
      const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
      const m = mesh(geo, mat(c.setHex(color).offsetHSL(0, 0, (rand() - 0.5) * 0.08).getHex())); m.position.set(-w / 2, 0, 0); m.castShadow = m.receiveShadow = true; g.add(m);
    }
    const knife = new THREE.Group(); g.add(knife);
    knife.add(box(0.02, 0.5, 0.45, 0xd8dde2, 0, 0, 0)); knife.add(box(0.06, 0.35, 0.12, 0x4a3020, 0, 0.5, 0.15));
    const jx = V[1][3][0] - w / 2, jy = V[1][3][1];
    return { update: t => { const u = (t * 0.5) % 1; knife.position.set(jx, jy - 0.3, 1.4 - Math.min(u, 0.5) * 0.9); knife.rotation.z = u > 0.5 ? Math.sin(t * 20) * 0.03 : 0; }, anchor: () => g.localToWorld(new THREE.Vector3(jx, jy, 0.9)) };
  },
  trapdoor(g, rand, { color = 0x9d978a }) {
    // wall with a battered (inward-leaning) face; trapezoid opening narrower at the top; big stones on the bottom course
    const W = 10, H = 4.4, dB = 1.4, dT = 0.9, ob = 1.9, ot = 1.0, oh = 2.9;
    const courses = [0.9, 0.75, 0.65, 0.6, 0.55, 0.5, 0.45];
    let y = 0; const c = new THREE.Color();
    for (let k = 0; k < courses.length && y < H; k++) {
      const ch = courses[k], f = (y + ch / 2) / H, d = dB + (dT - dB) * f, half = ob / 2 + (ot - ob) / 2 * Math.min(1, (y + ch / 2) / oh);
      let x = -W / 2;
      while (x < W / 2 - 0.05) {
        const len = Math.min(W / 2 - x, (k === 0 ? 1.4 : 0.7) + rand() * (k === 0 ? 0.6 : 0.5));
        const x2 = x + len, inOpen = y < oh;
        const pieces = inOpen && x < half && x2 > -half ? [[x, -half], [half, x2]].filter(([a, b]) => b - a > 0.05) : [[x, x2]];
        for (const [a, b] of pieces) { const m = mesh(new THREE.BoxGeometry(b - a - 0.02, ch - 0.02, d), mat(c.setHex(color).offsetHSL(0, 0, (rand() - 0.5) * 0.08).getHex())); m.position.set((a + b) / 2, y + ch / 2, -d / 2 + (dB - d) * 0.5); m.castShadow = m.receiveShadow = true; g.add(m); }
        x = x2;
      }
      y += ch;
    }
    const lintel = box(ot + 1.2, 0.5, 1.1, 0x8f897c, 0, oh, -0.55); g.add(lintel);
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, 1.6, 0)) };
  },
  fault(g, rand) {
    const soil = 0x8a6a48, rock = 0x7d7466;
    g.add(box(14, 4, 8, rock, 0, -4, 0));
    const lower = new THREE.Group(); g.add(lower); lower.add(box(7, 4, 8, soil, -3.5, 0, 0)); lower.add(box(7, 0.3, 8, 0x6d9447, -3.5, 4, 0));
    const upper = new THREE.Group(); g.add(upper); upper.add(box(7, 4, 8, soil, 3.5, 0, 0)); upper.add(box(7, 0.3, 8, 0x6d9447, 3.5, 4, 0));
    const plane = mesh(new THREE.PlaneGeometry(8.4, 8.4), new THREE.MeshBasicMaterial({ color: 0xd8312a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, toneMapped: false }));
    plane.rotation.y = Math.PI / 2; plane.position.set(0.02, 0.2, 0); g.add(plane);
    const wall = new THREE.Group(); upper.add(wall);
    for (let k = 0; k < 12; k++) wall.add(box(0.9, 0.55, 0.8, 0x9d978a, 1.5 + (k % 4) * 0.95, 4.3 + Math.floor(k / 4) * 0.57, 0));
    return { update: t => { const s = Math.sin(t * 9) * 0.12 * (0.5 + 0.5 * Math.sin(t * 0.7)); upper.position.set(s, Math.max(0, Math.sin(t * 0.35)) * 0.4, 0); wall.children.forEach((b, k) => b.rotation.z = Math.sin(t * 9 + k) * 0.03); }, anchor: () => g.localToWorld(new THREE.Vector3(0, 3, 0)) };
  },
  warriors(g, rand, { rows = 2, cols = 5, gap = 1.6, pose = 'mix', paint = false, explode = 0 }) {
    const list = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const w = warrior(rand, pose === 'mix' ? ((r + c) % 2 ? 'crossbow' : 'spear') : pose, paint, explode);
      w.position.set((c - (cols - 1) / 2) * gap, 0, -r * gap * 1.3); w.rotation.y = (rand() - 0.5) * 0.08; g.add(w); list.push(w);
    }
    return { update() {}, anchor: i => list[i % list.length].localToWorld(new THREE.Vector3(0, explode ? 1.4 : 1.6, 0)) };
  },
  weapons(g) {
    const bronze = 0xb08d3a, wood = 0x6a4a2a;
    g.add(box(3.2, 0.12, 0.6, wood, 0, 1.6, 0)); g.add(box(3.2, 0.12, 0.6, wood, 0, 0.5, 0));
    for (const x of [-1.5, 1.5]) g.add(box(0.12, 2.2, 0.6, wood, x, 0, 0));
    for (let k = 0; k < 3; k++) { // spears and halberds leaning on the rack
      const sp = new THREE.Group(); sp.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 3.2, 6).translate(0, 1.6, 0), mat(wood)));
      const tip = mesh(new THREE.ConeGeometry(0.05, 0.3, 6), mat(bronze, { metalness: 0.6, roughness: 0.35 })); tip.position.y = 3.35; sp.add(tip);
      if (k === 1) { const blade = box(0.25, 0.08, 0.02, bronze, 0.12, 3.0, 0); sp.add(blade); }
      sp.position.set(-1 + k * 0.6, 0, 0.35); sp.rotation.z = 0.12; g.add(sp);
    }
    const xb = crossbow(); xb.position.set(1, 1.75, 0.1); xb.rotation.set(-Math.PI / 2, 0, 0.2); g.add(xb);
    const xb2 = crossbow(); xb2.position.set(0.4, 0.62, 0.1); xb2.rotation.set(-Math.PI / 2, 0, -0.15); g.add(xb2);
    for (let k = 0; k < 24; k++) { const a = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 4), mat(wood)); a.position.set(1.2 + (k % 6) * 0.035, 0.95, -0.1 + Math.floor(k / 6) * 0.035); g.add(a);
      const h = mesh(new THREE.ConeGeometry(0.014, 0.05, 3), mat(bronze, { metalness: 0.6 })); h.position.set(a.position.x, 1.34, a.position.z); g.add(h); }
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, 1.2, 0)) };
  },
  tombcut(g) {
    // half of a stepped earth mound, cut on z = 0 and seen from +z: rammed layers, the burial palace, mercury rivers on its floor
    const W = 60, steps = 4, H = 24;
    for (let k = 0; k < 12; k++) { const y = k * H / 12, w = W - (k / 12) * (W - 18); g.add(box(w, H / 12, w / 2, k % 2 ? 0xa0784e : 0x8c6640, 0, y, -w / 4)); }
    for (let k = 0; k < steps; k++) { const w = W - k * 10; g.add(box(w, 0.3, w / 2, 0x6f9c3a, 0, H * (k + 1) / steps - 0.2, -w / 4)); }
    // ground under the mound, cut open on z = 0 around the palace chamber (x ±13, y -15.5..-8.5, 14 deep)
    const soil = 0x6e5034, GW = 160, GD = 60;
    g.add(box(GW, 44.5, GD, soil, 0, -60, -GD / 2));                               // below the chamber
    g.add(box(GW, 8.5, GD, 0x7a5a3c, 0, -8.5, -GD / 2));                            // above the chamber, up to ground level
    for (const sx of [-1, 1]) g.add(box(GW / 2 - 13, 7, GD, soil, sx * (13 + (GW / 2 - 13) / 2), -15.5, -GD / 2));
    g.add(box(26, 7, GD - 14, soil, 0, -15.5, -14 - (GD - 14) / 2));
    g.add(box(26, 0.4, 14, 0x5a4636, 0, -15.5, -7));                                // chamber floor
    g.add(box(26, 7, 0.3, 0x2e221a, 0, -15.5, -13.9));                              // back wall of the chamber
    const silver = mat(0xdfe6ee, { metalness: 0.5, roughness: 0.15, emissive: 0x6a7480 });
    const lamp = new THREE.PointLight(0xffe2b0, 120, 40, 1.5); lamp.position.set(0, -10, 2); g.add(lamp);
    const rivers = [[[-11, -3], [-6, -8], [-1, -4], [4, -6], [10, -3]], [[-10, -11], [-3, -12], [3, -11], [11, -12]]];
    for (const pts of rivers) { const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, -14.9, z))); g.add(mesh(new THREE.TubeGeometry(cv, 40, 0.35, 6), silver)); }
    g.add(box(4, 2, 2.5, 0x2a1e18, 0, -15.1, -8));                                // coffin chamber
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(0, i ? -10 : 8, -4)) };
  },
  haul(g, rand, { path = [[0, -40], [0, 40]], speed = 0.8, pullers = 16, stone = [1.1, 0.9, 3], color = 0x7f95a8, moai = false }) {
    const wood = PALETTE.wood;
    return movers(g, rand, { count: 1, path, speed }, () => {
      const e = new THREE.Group();
      for (const x of [-0.6, 0.6]) e.add(box(0.2, 0.25, stone[2] + 1.2, wood, x, 0.25, 0));          // sledge runners
      for (const z of [-1, 0, 1]) e.add(box(1.6, 0.12, 0.2, wood, 0, 0.5, z * stone[2] * 0.35));
      let st;
      if (moai) { st = makeMoaiMesh(mat(color, { flatShading: true })); st.scale.setScalar(stone[2] / 4.5); st.rotation.x = -Math.PI / 2; st.position.set(0, 0.62 + 0.75 * stone[2] / 4.5, stone[2] / 2); }  // lying face up, head to the back
      else { st = makeStoneBlock({ w: stone[0], h: stone[1], d: stone[2], color }); st.position.y = 0.62; }
      e.add(st);
      for (let k = -3; k <= 3; k++) e.add(box(2.2, 0.15, 0.25, wood, 0, 0, k * 1.6));               // timber rails under it
      const ws = [];
      const lead = 4 + Math.ceil(pullers / 2) * 1.1;
      for (const sx of [-0.7, 0.7]) { const r = mesh(new THREE.CylinderGeometry(0.03, 0.03, lead, 5).rotateX(Math.PI / 2), mat(PALETTE.rope)); r.position.set(sx, 0.95, stone[2] / 2 + lead / 2); e.add(r); }
      for (let k = 0; k < pullers; k++) {
        const w = person(rand); w.position.set(k % 2 ? 0.9 : -0.9, 0, stone[2] / 2 + 2.5 + Math.floor(k / 2) * 1.1); e.add(w); ws.push(w);
      }
      e.userData.walkers = ws;
      return e;
    }, 'pull');
  },
  kiln(g) {
    // half of a dome kiln cut on the x = 0 plane, seen from +x: fire box at the front, chamber with figures, chimney
    const brick = 0x9a5a40, inner = 0x5a2e22;
    const shell = mesh(new THREE.SphereGeometry(5, 20, 12, Math.PI, Math.PI, 0, Math.PI / 2), mat(brick, { side: THREE.DoubleSide })); g.add(shell);
    g.add(box(0.2, 0.3, 10, inner, -0.1, 0, 0));
    const fire = new THREE.Group(); g.add(fire);
    for (let k = 0; k < 7; k++) { const f = mesh(new THREE.ConeGeometry(0.35, 1.4, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff7a1a : 0xffc23a, toneMapped: false })); f.position.set(-1.2, 0.7, -3.2 + k * 0.4); fire.add(f); }
    g.add(box(2.4, 0.6, 3.2, 0x3a2a22, -1.4, 0, -2.6));
    for (let k = 0; k < 3; k++) { const f = figure(1.6); f.position.set(-2.4, 0.3, 0.5 + k * 1.3); g.add(f); }
    const glow = new THREE.PointLight(0xff8a30, 30, 12); glow.position.set(-1.5, 2, 0); g.add(glow);
    const chim = mesh(new THREE.CylinderGeometry(0.6, 0.8, 4, 10), mat(brick)); chim.position.set(-1, 6, 4); g.add(chim);
    const smoke = new THREE.Group(); g.add(smoke);
    for (let k = 0; k < 6; k++) smoke.add(mesh(new THREE.SphereGeometry(0.6, 8, 6), mat(0x9a9a9a, { transparent: true, opacity: 0.5 })));
    return {
      update: t => { fire.children.forEach((f, k) => f.scale.y = 0.8 + 0.4 * Math.abs(Math.sin(t * 7 + k))); smoke.children.forEach((s, k) => { const u = (t * 0.25 + k / 6) % 1; s.position.set(-1 + u * 2, 8 + u * 8, 4); s.scale.setScalar(0.6 + u * 2); }); },
      anchor: () => g.localToWorld(new THREE.Vector3(-1.5, 1.5, 0)),
    };
  },
  well(g, rand) {
    const ring = mesh(new THREE.CylinderGeometry(1, 1, 0.9, 16, 1, true), mat(0x9a8a76, { side: THREE.DoubleSide })); ring.position.y = 0.45; g.add(ring);
    g.add(box(0.15, 2.2, 0.15, PALETTE.wood, -1.1, 0, 0)); g.add(box(0.15, 2.2, 0.15, PALETTE.wood, 1.1, 0, 0)); g.add(box(2.4, 0.15, 0.15, PALETTE.wood, 0, 2.2, 0));
    const shaft = mesh(new THREE.CylinderGeometry(0.9, 0.9, 5, 16, 1, true), mat(0x6a5038, { side: THREE.BackSide })); shaft.position.y = -2.5; g.add(shaft);
    const head = figure(1.85); head.position.set(0.3, -6.6, 0); g.add(head);
    for (let k = 0; k < 3; k++) { const w = person(rand, { hat: 'cloth' }); w.position.set(2 + k * 0.8, 0, 1 + (k % 2)); w.rotation.y = -1.8; g.add(w); }
    for (let r = 0; r < 5; r++) g.add(box(30, 0.08, 1.2, 0x6f9c3a, 0, 0, -8 + r * 4)); // furrows of the wheat field
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(0, i ? -5 : 1, 0)) };
  },
  coil(g) {
    // one figure cut lengthwise: solid legs, hollow torso of stacked clay coils, head
    for (const x of [-0.35, 0.35]) g.add(box(0.5, 2.4, 0.55, CLAY, x, 0, 0));
    for (let k = 0; k < 12; k++) {
      const r = 0.95 - k * 0.02, ring = mesh(new THREE.TorusGeometry(r, 0.09, 6, 20, Math.PI), mat(k % 2 ? 0xa8836a : 0x8e6c52));
      ring.rotation.x = Math.PI / 2; ring.position.y = 2.5 + k * 0.18; g.add(ring);
    }
    const head = mesh(new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI), mat(CLAY, { side: THREE.DoubleSide })); head.rotation.y = Math.PI / 2; head.position.y = 5.2; g.add(head);
    g.add(box(1.4, 0.3, 1, 0x7a6048, 0, -0.3, 0));
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, 2.8, 0)) };
  },
  forest(g, rand, { count = 60, spread = 80, inner = 0, palm = false }) {
    const trunk = new THREE.CylinderGeometry(palm ? 0.22 : 0.4, palm ? 0.35 : 0.6, 1, 6).translate(0, 0.5, 0), crown = palm ? new THREE.ConeGeometry(1, 0.35, 9) : new THREE.SphereGeometry(1, 9, 7);
    const ti = new THREE.InstancedMesh(trunk, mat(0x7a5232), count), ci = new THREE.InstancedMesh(crown, mat(0xffffff), count);
    const m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = inner + Math.sqrt(rand()) * (spread - inner), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 6 + rand() * 9;
      const th = palm ? h : h * 0.6; m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, th, 1)); ti.setMatrixAt(i, m);
      const s = 2.5 + rand() * 2.5;
      m.compose(new THREE.Vector3(x, palm ? th : th + s * 0.6, z), q, palm ? new THREE.Vector3(s * 1.2, s, s * 1.2) : new THREE.Vector3(s, s * 1.1, s)); ci.setMatrixAt(i, m);
      ci.setColorAt(i, c.setHex([0x3f8a3a, 0x4f9c45, 0x2f7a35, 0x5aa84a][i % 4]));
    }
    ti.castShadow = ci.castShadow = true; ci.receiveShadow = true; g.add(ti, ci);
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, 8, 0)) };
  },
  rats(g, rand, { count = 40, spread = 8 }) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const r = new THREE.Group();
      const body = mesh(new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.8, 1.7), mat(0x6e625a)); body.position.y = 0.13; r.add(body);
      const head = mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0x6e625a)); head.position.set(0, 0.15, 0.27); r.add(head);
      const tail = mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.4, 4).rotateX(Math.PI / 2 - 0.2), mat(0xc89a8a)); tail.position.set(0, 0.08, -0.42); r.add(tail);
      const a = rand() * 6.283, d = Math.sqrt(rand()) * spread; r.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, ph: rand() * 6.283 };
      g.add(r); list.push(r);
    }
    for (let k = 0; k < count * 1.5; k++) { const nut = mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(k % 3 ? 0x7a4a26 : 0xd9c39a)); const a = rand() * 6.283, d = Math.sqrt(rand()) * spread; nut.position.set(Math.cos(a) * d, 0.08, Math.sin(a) * d); g.add(nut); }
    return {
      update: t => list.forEach(r => { const u = r.userData, w = t * 0.5 + u.ph; r.position.set(u.x + Math.cos(w) * 0.8, 0, u.z + Math.sin(w * 1.3) * 0.8); r.rotation.y = w + Math.sin(t * 6 + u.ph) * 0.3; }),
      anchor: () => g.localToWorld(new THREE.Vector3(0, 0.3, 0)),
    };
  },
  elephants(g, rand, p) {
    return movers(g, rand, { count: p.count ?? 2, path: p.path ?? [[0, -40], [0, 40]], speed: p.speed ?? 1.2 }, () => {
      const e = new THREE.Group(), el = makeElephant(); e.add(el);
      const mahout = person(rand); mahout.position.set(0, 3.8, 0.4); mahout.scale.setScalar(0.9); e.add(mahout);
      const load = p.load === 'stone' ? makeStoneBlock({ w: 1.6, h: 1.1, d: 2.2, color: 0xcdbb98 }) : mesh(new THREE.CylinderGeometry(0.45, 0.45, 7, 8).rotateX(Math.PI / 2), mat(PALETTE.wood));
      load.position.set(0, 0.45, -6.5); e.add(load);
      const rope = mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 5).rotateX(Math.PI / 2), mat(PALETTE.rope)); rope.position.set(0, 1.4, -3.5); e.add(rope);
      const w = person(rand); w.position.set(1.4, 0, 2.5); e.add(w);
      e.userData = { legs: el.userData.legs, walkers: [w] };
      return e;
    }, 'walk');
  },
  oxcarts(g, rand, p) {
    return movers(g, rand, { count: p.count ?? 3, path: p.path ?? [[0, -40], [0, 40]], speed: p.speed ?? 1.5 }, () => {
      const e = new THREE.Group();
      for (const s of [-0.7, 0.7]) { const ox = mesh(new THREE.BoxGeometry(0.8, 1.1, 2.2), mat(0x8a6a4a)); ox.position.set(s, 1.1, 3.2); e.add(ox); const h = mesh(new THREE.BoxGeometry(0.5, 0.55, 0.7), mat(0x7a5a3a)); h.position.set(s, 1.5, 4.5); e.add(h); }
      e.add(box(2.2, 0.25, 3.2, PALETTE.wood, 0, 1.0, 0));
      for (const s of [-1.2, 1.2]) { const wh = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 12).rotateZ(Math.PI / 2), mat(0x6a4a2a)); wh.position.set(s, 0.75, 0); e.add(wh); }
      const st = makeStoneBlock({ w: 1.6, h: 0.9, d: 1.4, color: p.color ?? 0xcdbb98 }); st.position.y = 1.25; e.add(st);
      e.add(box(0.12, 0.12, 2.6, PALETTE.wood, 0, 1.3, 2.4));
      const w = person(rand); w.position.set(1.6, 0, 3.4); e.add(w);
      e.userData.walkers = [w];
      return e;
    }, 'walk');
  },
  rafts(g, rand, p) {
    const y = p.y ?? 0;
    return movers(g, rand, { count: p.count ?? 4, path: p.path ?? [[0, -60], [0, 60]], speed: p.speed ?? 1.5 }, () => {
      const e = new THREE.Group();
      for (let k = 0; k < 9; k++) { const b = mesh(new THREE.CylinderGeometry(0.22, 0.22, 9, 6).rotateX(Math.PI / 2), mat(0xc9b06a)); b.position.set(-2 + k * 0.5, 0.1, 0); e.add(b); }
      for (let k = 0; k < 3; k++) { const st = makeStoneBlock({ w: 1.3, h: 0.7, d: 1.8, color: 0xcdbb98 }); st.position.set(k === 1 ? 0 : (k ? 1 : -1) * 1, 0.3, (k - 1) * 2.2); e.add(st); }
      const w = person(rand); w.position.set(0, 0.3, 3.8); e.add(w);
      const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 5), mat(PALETTE.wood)); pole.position.set(0.5, 2.3, 4.2); pole.rotation.x = -0.5; e.add(pole);
      e.userData = { y, walkers: [w] };
      return e;
    }, 'pull');
  },
  canal(g, rand, { path = [[0, -100], [0, 100]], width = 12, y = 0 }) {
    for (let i = 1; i < path.length; i++) {
      const [x1, z1] = path[i - 1], [x2, z2] = path[i], L = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
      const s = new THREE.Group(); s.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); s.rotation.y = ry;
      const w = mesh(new THREE.BoxGeometry(width, 0.2, L + width * 0.3), mat(0x3a9ad8, { roughness: 0.3 })); w.position.y = 0.05; s.add(w);
      for (const k of [-1, 1]) s.add(box(1.2, 0.8, L + width * 0.3, 0xb5562f, k * (width / 2 + 0.6), -0.3, 0));
      g.add(s);
    }
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(...(i ? [path[1][0], 1, path[1][1]] : [path[0][0], 1, path[0][1]]))) };
  },
  mortar(g, rand) {
    const fire = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
    const crew = [];
    for (const [x, z] of [[-3, 0], [3, 0]]) {
      g.add(box(2.4, 0.6, 2.4, 0x6e5a48, x, 0, z));
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.2, 8), fire); f.position.set(x, 0.9, z); g.add(f);
      const pot = mesh(new THREE.CylinderGeometry(1.3, 1.0, 1.4, 18, 1, true), mat(0x3a3530, { side: THREE.DoubleSide })); pot.position.set(x, 1.9, z); g.add(pot);
      const gruel = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 18), mat(0xf4f0e2)); gruel.position.set(x, 2.45, z); g.add(gruel);
      const w = person(rand); w.position.set(x + 1.8, 0, z + 0.6); w.rotation.y = -Math.PI / 2; g.add(w); crew.push(w);
      const stick = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), mat(PALETTE.wood)); stick.position.set(x + 0.7, 2.6, z + 0.3); stick.rotation.z = 0.6; g.add(stick);
    }
    const lime = mesh(new THREE.ConeGeometry(2.4, 1.8, 14), mat(0xf7f6f0)); lime.position.set(0, 0.9, -5); g.add(lime);
    const trough = box(5, 0.8, 2.2, PALETTE.wood, 0, 0, 5); g.add(trough);
    g.add(box(4.6, 0.1, 1.8, 0xe9e4d4, 0, 0.75, 5));
    for (let k = 0; k < 2; k++) { const w = person(rand); w.position.set(-1.5 + k * 3, 0, 6.8); w.rotation.y = Math.PI; g.add(w); crew.push(w); }
    for (let k = 0; k < 4; k++) { const s = mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.8, 10), mat(0xd9c38a)); s.position.set(5 + (k % 2) * 1.1, 0.4, -3 + Math.floor(k / 2) * 1.1); g.add(s); } // bao gạo
    return { update: t => crew.forEach((w, k) => setWorkerPose(w, k < 2 ? 'pull' : 'carry', t * 0.7 + k * 0.4)), anchor: i => g.localToWorld(new THREE.Vector3(i ? 3 : 0, 2, 0)) };
  },
  bricks(g) {
    const B = [1.0, 0.25, 0.5];
    for (const [x, mortar] of [[-2.5, false], [2.5, true]]) {
      for (let r = 0; r < 8; r++) for (let k = 0; k < 3; k++) {
        const off = r % 2 ? 0.5 : 0, gap = mortar ? 0.08 : 0.05;
        const b = mesh(new THREE.BoxGeometry(B[0] - gap, B[1] - (mortar ? 0.06 : 0.02), B[2]), mat(0x8f8a84));
        b.position.set(x - 1 + k * 1.0 + off - 0.25, 0.13 + r * B[1] + (mortar ? 0.03 : 0), 0); g.add(b);
      }
      if (mortar) g.add(box(3.4, 8 * B[1], 0.42, 0xf4f1e6, x + 0.0, 0, 0)); // mạch vữa trắng phía trong
    }
    const water = mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(0x3a9ad8)); water.position.set(-2.5, 1.2, 0.35); g.add(water);
    return { update: t => { water.position.y = 2.2 - ((t * 0.5) % 2); }, anchor: i => g.localToWorld(new THREE.Vector3(i ? 2.5 : -2.5, 1, 0)) };
  },
  crystal(g, rand, { size = 6 }) {
    const n = 5, step = size / (n - 1), atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 8), mat(0xffffff), n * n * n);
    const m = new THREE.Matrix4(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) {
      m.makeTranslation(-size / 2 + i * step, j * step + 0.5, -size / 2 + l * step); atoms.setMatrixAt(k, m); atoms.setColorAt(k++, c.setHex((i + j + l) % 2 ? 0xf2f2f2 : 0xe8473d));
    }
    g.add(atoms);
    const fibre = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(-size / 2 + i * size / 8, 0.5 + step * 1.5 + Math.sin(i) * step * 0.5, Math.cos(i * 1.3) * step)));
    g.add(mesh(new THREE.TubeGeometry(fibre, 60, 0.14, 8), mat(0xffc21a)));
    const fibre2 = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.1) * step, 0.5 + step * 2.5 + Math.cos(i) * step * 0.4, -size / 2 + i * size / 8)));
    g.add(mesh(new THREE.TubeGeometry(fibre2, 60, 0.14, 8), mat(0xffc21a)));
    return { update: t => { g.rotation.y = t * 0.15; }, anchor: () => g.localToWorld(new THREE.Vector3(0, size / 2, 0)) };
  },
  route(g, rand, { points = [[0, 0, -50], [0, 0, 50]], color = 0xffd21f, width = 2 }) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1] + 0.6, p[2])));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(40, points.length * 12), width / 2, 6), new THREE.MeshBasicMaterial({ color, toneMapped: false })));
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(...points[Math.min(i, points.length - 1)])) };
  },
  scale(g, rand, { sizes = [[2, 1, 1], [3, 1.2, 1.2], [4.5, 1.5, 1.3], [6, 1.7, 1.5], [7, 2, 1.6]], color = 0x9aa39a }) {
    let x = 0;
    sizes.forEach(([w, h, d]) => { const b = makeStoneBlock({ w, h, d, color }); b.position.set(x + w / 2, 0, 0); g.add(b); x += w + 1.2; });
    const w = person(rand); w.position.set(-1.2, 0, 0.3); g.add(w);
    const w2 = person(rand); w2.position.set(x - 0.4, 0, 0.6); w2.rotation.y = -0.5; g.add(w2);
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(i ? x - 4 : x / 2, 1.5, 0)) };
  },
  camels(g, rand, p) {
    return movers(g, rand, { count: p.count ?? 6, path: p.path ?? [[0, -80], [0, 80]], speed: p.speed ?? 1.4 }, i => {
      const e = new THREE.Group(), tan = 0xc9a26a;
      const body = mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.7, 0.75, 1.4), mat(tan)); body.position.y = 2.1; e.add(body);
      const hump = mesh(new THREE.SphereGeometry(0.55, 10, 8), mat(tan)); hump.position.set(0, 2.8, 0); e.add(hump);
      const neck = mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 8), mat(tan)); neck.position.set(0, 2.7, 1.4); neck.rotation.x = 0.6; e.add(neck);
      const head = mesh(new THREE.BoxGeometry(0.35, 0.35, 0.8), mat(tan)); head.position.set(0, 3.4, 1.95); e.add(head);
      const legs = [];
      for (const [x, z] of [[-0.35, 0.8], [0.35, 0.8], [-0.35, -0.8], [0.35, -0.8]]) { const l = mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 6), mat(tan)); l.position.set(x, 0.8, z); e.add(l); legs.push(l); }
      for (const s of [-1, 1]) e.add(box(0.5, 0.7, 1.2, [0xb5482e, 0x2f7fd6, 0xe8b13a][i % 3], s * 0.8, 1.7, 0)); // bao hàng: nhũ hương, một dược
      e.userData.legs = legs;
      if (i === 0) { const w = person(rand, { hat: 'cloth' }); w.position.set(0.9, 0, 3); e.add(w); e.userData.walkers = [w]; }
      return e;
    }, 'walk');
  },
  siq(g, rand, { length = 260, width = 5, height = 70, wind = 6, colors = [0xc8735a, 0xd98a6e, 0xbd6a52, 0xe09a78] }) {
    // two winding walls along +z from 0 to length; built from slanted slabs
    const n = 26;
    for (let i = 0; i < n; i++) {
      const z = i * length / n, cx = Math.sin(i * 0.55) * wind, w = width + Math.sin(i * 1.3) * 1.5;
      for (const s of [-1, 1]) {
        const h = height * (0.75 + 0.25 * Math.sin(i * 0.9 + s));
        const slab = mesh(new THREE.BoxGeometry(18, h, length / n + 0.5), mat(colors[(i + (s > 0 ? 1 : 0)) % colors.length]));
        slab.position.set(cx + s * (w / 2 + 9), h / 2, z); slab.rotation.z = s * 0.03; g.add(slab);
      }
    }
    g.add(box(width + 4, 0.1, length, 0xd9b27a, 0, 0, length / 2));
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(0, 2, i ? length * 0.5 : 4)) };
  },
  cistern(g) {
    const rock = 0xc8735a;
    g.add(box(30, 10, 6, rock, 0, 0, -3));
    const basin = mesh(new THREE.BoxGeometry(10, 3, 7), mat(0xa85e4a)); basin.position.set(0, 1.5, 4); g.add(basin);
    const water = mesh(new THREE.BoxGeometry(9.2, 0.2, 6.2), mat(0x3a9ad8, { roughness: 0.3 })); water.position.set(0, 3.06, 4); g.add(water);
    // channel cut along the cliff, sloping down into the basin
    const ch = mesh(new THREE.BoxGeometry(26, 0.5, 0.8), mat(0x8a4a3a)); ch.position.set(-6, 6.5, 0.4); ch.rotation.z = -0.15; g.add(ch);
    const flow = mesh(new THREE.BoxGeometry(26, 0.12, 0.5), mat(0x3a9ad8)); flow.position.set(-6, 6.82, 0.4); flow.rotation.z = -0.15; g.add(flow);
    // terracotta pipe on the other side
    const pipe = mesh(new THREE.CylinderGeometry(0.3, 0.3, 22, 10).rotateZ(Math.PI / 2 - 0.12), mat(0xc0603c)); pipe.position.set(10, 5, 0.5); g.add(pipe);
    const drops = new THREE.Group(); g.add(drops);
    for (let k = 0; k < 8; k++) { const d = mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0x5ab4ec)); drops.add(d); }
    return { update: t => drops.children.forEach((d, k) => { const f = (t * 0.4 + k / 8) % 1; d.position.set(-18 + f * 24, 8.4 - f * 3.4 + 0.3, 0.4); }), anchor: i => g.localToWorld(new THREE.Vector3(i ? -6 : 0, i ? 7 : 3, 3)) };
  },
  tomb(g) {
    // cutaway seen from the front (+z): rock behind and below, the burial chamber open towards the camera
    const rock = 0xc8735a, dark = 0x7a4434;
    g.add(box(30, 14, 10, rock, 0, -14, -9));      // back wall of the cut
    g.add(box(30, 3, 20, dark, 0, -15.5, 0));       // floor rock under the chamber
    g.add(box(4, 11, 20, rock, -15, -12.5, 0)); g.add(box(4, 11, 20, rock, 15, -12.5, 0));
    g.add(box(12, 4.2, 9, 0x3a2620, 0, -12, -4));    // chamber
    for (let k = 0; k < 4; k++) g.add(box(2, 1.3, 2.4, 0x5a3a2c, -4.5 + k * 3, -13.2, -6.6)); // loculi
    g.add(box(2.2, 8, 2.2, 0x3a2620, 0, -6, -4));    // shaft up to the courtyard floor
    g.add(box(30, 0.6, 20, 0xd9b27a, 0, -0.3, 0));   // courtyard floor slab (cut edge)
    return { update() {}, anchor: () => g.localToWorld(new THREE.Vector3(0, -11, -2)) };
  },
};

export default function storyAncient(p) {
  const group = new THREE.Group(), rand = rng(p.seed ?? 61);
  const fn = PARTS[p.part];
  if (!fn) throw new Error(`story_ancient: không có part ${p.part}`);
  const part = fn(group, rand, p);
  return { group, update: ({ t }) => part.update(t), anchor: i => (group.updateMatrixWorld(true), part.anchor(i)) };
}
