// Vật thể kể chuyện cho các tập đường hầm (dùng với builder "tunnel"): mỗi "part" là một cảnh minh họa.
// { "type": "tunnel_story", "id", "part", "pos": [x,y,z], "rotY", ...tham số }
//   brunel    { }                         khiên Brunel 1825: giàn sắt chữ nhật 3 tầng × 4 ô, mỗi ô một thợ, trong hầm gạch tối
//   compare   { sizes: [[R, label, color]...] }   các đầu cắt tròn đặt cạnh nhau theo đúng tỉ lệ đường kính, người làm thước
//   pressure  { bore: "main" }            bám theo mũi đào của builder: buồng đất trước đầu cắt tô màu + mũi tên áp suất vào gương hầm
//   grout     { bore: "main", behind: [10, 60], gap: 0.4 }  vành vữa màu cam giữa vỏ hầm và đất, sau đuôi khiên (phóng to bề dày)
//   owner     { }                         sơ đồ ba khối: chủ đầu tư → nhà thầu → máy TBM (dùng lại / bán), có mũi tên
//   crew      { groups: [[n, color], ...] }   cabin điều khiển có màn hình + các nhóm người đứng theo màu
//   (bám mũi đào: pressure, grout bị mặt cắt cắt như hầm; các cảnh đứng riêng thì không, trừ khi "clip": true)
//   channel   { length: 120 }             dải eo biển, hai nhóm máy đào tiến từ hai bờ về phía nhau theo thời gian
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

const clamp01 = v => Math.min(1, Math.max(0, v));

function arrow(M, color, len = 4, r = 0.25) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len * 0.7, 10).translate(0, len * 0.35, 0), M(color, { emissive: color, emissiveIntensity: 0.35 }));
  const h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.4, len * 0.3, 12).translate(0, len * 0.85, 0), M(color, { emissive: color, emissiveIntensity: 0.35 }));
  g.add(s, h); return g; // points +y
}

const PARTS = {
  brunel(g, M, rand) {
    const brick = 0x8a4a32, iron = 0x3a3f45;
    // brick tunnel shell, open towards +z (the viewer), dark inside
    g.add(box(M, 14, 0.8, 30, brick, 0, 0, -15)); g.add(box(M, 14, 0.8, 30, brick, 0, 8.8, -15));
    for (const s of [-1, 1]) g.add(box(M, 0.8, 9.6, 30, brick, s * 6.6, 0, -15));
    g.add(box(M, 14, 9.6, 0.8, 0x2a1e18, 0, 0, -29.6));
    // the shield: 3 storeys × 4 bays of cast-iron frames against the clay face
    const W = 11.4, H = 8.2, z = -6;
    g.add(box(M, W + 0.4, H, 0.3, 0x6a5a48, 0, 0.8, z - 1.2));                    // clay face behind
    for (let i = 0; i <= 4; i++) g.add(box(M, 0.25, H, 1.4, iron, -W / 2 + i * W / 4, 0.8, z));
    for (let j = 0; j <= 3; j++) g.add(box(M, W, 0.25, 1.4, iron, 0, 0.8 + j * H / 3, z));
    const ws = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const w = makeWorker({ shirt: 0xd9c9a3, pants: 0x4a3a2a, hat: 'cloth' }); w.scale.setScalar(0.85);
      w.position.set(-W / 2 + (i + 0.5) * W / 4, 0.8 + j * H / 3 + 0.15, z - 0.2); w.rotation.y = Math.PI; g.add(w); ws.push(w);
    }
    const lamp = new THREE.PointLight(0xffb060, 60, 30, 1.5); lamp.position.set(0, 5, -1); g.add(lamp);
    return { update: ({ t }) => ws.forEach((w, k) => setWorkerPose(w, 'pull', t * 0.7 + k * 0.17)), anchor: () => g.localToWorld(new THREE.Vector3(0, 4.5, z)) };
  },
  compare(g, M, rand, p) {
    const sizes = p.sizes || [[3.4, 'TP.HCM', 0xffc21a], [8.75, 'Bertha', 0xd8312a]];
    let x = 0;
    sizes.forEach(([R, , c], i) => {
      x += R; const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.2, 48).rotateX(Math.PI / 2), M(c, { metalness: 0.3, roughness: 0.45 }));
      disc.position.set(x, R, 0); g.add(disc);
      for (let k = 0; k < 6; k++) { const spoke = box(M, R * 1.9, R * 0.08, 0.3, 0x3a3f45, 0, 0, 0); spoke.position.set(x, R, 0.7); spoke.rotation.z = k * Math.PI / 6; g.add(spoke); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.15, R * 0.15, 1.6, 20).rotateX(Math.PI / 2), M(0x30343a)); hub.position.set(x, R, 0.4); g.add(hub);
      const w = makeWorker({ shirt: 0xff7a1a, pants: 0x2a2f36, hat: 'hardhat' }); w.position.set(x - R - 1.2 + (i ? 0 : 0), 0, 1.5); g.add(w);
      x += R + 3;
    });
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(x / 2, (sizes[sizes.length - 1][0]), 0)) };
  },
  pressure(g, M, rand, p, B) {
    const bore = B.bore(p.bore ?? 0), R = bore.R;
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 1.1, 40).rotateZ(Math.PI / 2), M(0xc2843f, { emissive: 0x5a3010, emissiveIntensity: 0.4 }));
    g.add(ch);
    const arrows = [];
    for (let k = 0; k < 7; k++) { const a = arrow(M, 0xff3b30, 2.6, 0.13); a.rotation.z = -Math.PI / 2; g.add(a); arrows.push(a); }
    const face = new THREE.Vector3();
    return {
      update({ t, progress }) {
        face.copy(B.frontier(progress));
        const ds = B.driveState(p.bore ?? 0, 0, progress), dir = ds ? ds.dir : 1;
        ch.position.copy(face).add(new THREE.Vector3(-dir * 0.7, 0, 0));
        arrows.forEach((a, k) => {
          const ang = k / 7 * Math.PI * 2, r = k ? R * 0.55 : 0, pulse = 0.3 * Math.sin(t * 4 + k);
          a.position.set(face.x - dir * (1.9 - pulse), face.y + Math.sin(ang) * r, face.z + Math.cos(ang) * r);
          a.rotation.set(0, 0, dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        });
      },
      anchor: () => face.clone(),
    };
  },
  grout(g, M, rand, p, B) {
    const bore = B.bore(p.bore ?? 0), R = bore.R, gap = p.gap ?? 0.4, [b0, b1] = p.behind || [12, 70], len = b1 - b0;
    const geo = new THREE.CylinderGeometry(R, R, len, 48, 1, true).rotateZ(Math.PI / 2);
    const outer = new THREE.Mesh(geo, M(0xff8a1f, { emissive: 0x8a3a00, emissiveIntensity: 0.5 }));
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(R - gap, R - gap, len, 48, 1, true).rotateZ(Math.PI / 2), M(0xff8a1f, { emissive: 0x8a3a00, emissiveIntensity: 0.5 }));
    g.add(outer, inner);
    const c = new THREE.Vector3();
    return {
      update({ progress }) {
        c.copy(B.frontier(progress)); const ds = B.driveState(p.bore ?? 0, 0, progress), dir = ds ? ds.dir : 1;
        outer.position.set(c.x - dir * (b0 + len / 2), c.y, c.z); inner.position.copy(outer.position);
      },
      anchor: () => outer.position.clone(),
    };
  },
  owner(g, M) {
    const blocks = [[-14, 0x2a62c8], [0, 0xf2b01e], [14, 0x1f8a4c]];
    blocks.forEach(([x, c]) => g.add(box(M, 8, 5, 5, c, x, 0, 0)));
    for (const x of [-7, 7]) { const a = arrow(M, 0xffffff, 5, 0.3); a.rotation.z = -Math.PI / 2; a.position.set(x - 2.5, 2.5, 0); g.add(a); }
    const mini = new THREE.Group(); mini.position.set(14, 5.2, 0); g.add(mini);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 4, 24).rotateZ(Math.PI / 2), M(0x2a62c8, { metalness: 0.3 })); sh.position.y = 1.2; mini.add(sh);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.3, 24).rotateZ(Math.PI / 2), M(0xffc21a)); ch.position.set(2.1, 1.2, 0); mini.add(ch);
    const tag = box(M, 3.6, 2, 0.1, 0xfff3c4, 17.5, 6.5, 1.5); tag.rotation.z = -0.2; g.add(tag);
    return { update: ({ t }) => { ch.rotation.x = t * 2; }, anchor: i => g.localToWorld(new THREE.Vector3(i ? blocks[(i - 1) % 3][0] : 0, 3, 0)) };
  },
  crew(g, M, rand, p) {
    // control cabin: steel box with the operator seat and three pressure screens
    g.add(box(M, 4, 0.2, 3, 0x9aa3ad, 0, 0, 0)); g.add(box(M, 0.15, 2.4, 3, 0x9aa3ad, -2, 0, 0)); g.add(box(M, 4, 0.15, 3, 0x9aa3ad, 0, 2.4, 0));
    g.add(box(M, 4, 2.4, 0.15, 0x7d8792, 0, 0, -1.5));
    for (let k = 0; k < 3; k++) g.add(box(M, 1.0, 0.7, 0.08, 0x1d6fd6, -1 + k * 1.1, 1.3, -1.38, { emissive: 0x2a8aff, emissiveIntensity: 0.9 }));
    g.add(box(M, 2.6, 0.8, 0.8, 0x30343a, 0, 0.2, -0.9));
    const op = makeWorker({ shirt: 0xff7a1a, pants: 0x2a2f36, hat: 'hardhat' }); op.position.set(0, 0.2, 0.3); op.rotation.y = Math.PI; g.add(op);
    const groups = p.groups || [[17, 0xd8312a], [5, 0x2a62c8], [25, 0xf2b01e]];
    let gx = 6;
    groups.forEach(([n, c]) => {
      const cols = Math.ceil(Math.sqrt(n));
      for (let k = 0; k < n; k++) { const w = makeWorker({ shirt: c, pants: 0x2a2f36, hat: 'hardhat' }); w.position.set(gx + (k % cols) * 0.9, 0, -1 + Math.floor(k / cols) * 0.9); w.rotation.y = 0; g.add(w); }
      gx += cols * 0.9 + 2;
    });
    return { update() {}, anchor: i => g.localToWorld(new THREE.Vector3(i ? gx / 2 + 3 : 0, 1.4, 0)) };
  },
  channel(g, M, rand, p) {
    // a sectional diorama on a plinth: sea bed in section on the front face (+z), the strait on top,
    // the tunnel line in the chalk marl, and the two groups of machines closing in from each coast
    const L = p.length ?? 120, H = 12;
    g.add(box(M, L, H, 40, 0x8a6a48, 0, 0, 0));                                                   // soil / chalk marl block
    g.add(box(M, L * 0.76, 0.4, 40, 0x2e7fbf, 0, H, 0, { roughness: 0.3 }));                       // the strait (37,9 of 50,45 km)
    for (const s of [-1, 1]) g.add(box(M, L * 0.12, 1.6, 40, s < 0 ? 0x6f9c3a : 0x8fae4a, s * L * 0.44, H, 0));  // England / France
    g.add(box(M, L, 1.2, 0.2, 0x5a4636, 0, H * 0.45, 20.05));                                   // tunnel line on the section face
    const tbms = [];
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3, 16).rotateZ(Math.PI / 2), M(k < 3 ? 0x2a62c8 : 0xd8312a, { emissive: k < 3 ? 0x0a2050 : 0x501010 })); g.add(m); tbms.push(m); }
    return {
      update({ progress }) {
        const f = clamp01((progress - 0.1) / 0.8);
        tbms.forEach((m, k) => { const side = k < 3 ? -1 : 1, i = k % 3; m.position.set(side * (L / 2 - 2 - f * (L / 2 - 4) - i * 4), H * 0.45 + 0.6, 20.6); });
      },
      anchor: () => g.localToWorld(new THREE.Vector3(0, H * 0.5, 20)),
    };
  },
};

function box(M, w, h, d, c, x, y, z, o) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m; }

export default function tunnelStory(p) {
  const B = p.building, group = new THREE.Group(), rand = rng(p.seed ?? 21);
  const fn = PARTS[p.part];
  if (!fn) throw new Error(`tunnel_story: không có part ${p.part}`);
  const follow = p.part === 'pressure' || p.part === 'grout';
  // parts that ride on the bore are cut with the section; free-standing set pieces are not (default)
  const M = clipMat((p.clip ?? follow) ? B?.clipPlanes : []);
  if (!follow) { const [x, y, z] = p.pos || [0, 0, 0]; group.position.set(x, y, z); group.rotation.y = p.rotY ?? 0; }
  const part = fn(group, M, rand, p, B);
  return { group, update: ctx => part.update(ctx), anchor: i => (group.updateMatrixWorld(true), part.anchor(i)) };
}
