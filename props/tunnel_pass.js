// Bối cảnh quanh hầm xuyên núi (dùng với builder "tunnel"): đường đèo cũ uốn lượn có xe leo dốc, trạm thu phí ở cửa hầm,
// cầu dẫn vào cửa hầm, cờ khánh thành.
// { "type": "tunnel_pass", "part": "road", "x0": -820, "x1": 820, "z": -150, "wiggle": 60, "turns": 7, "trucks": 5 }
// { "type": "tunnel_pass", "part": "toll", "x": -850, "z": -16, "lanes": 6, "queue": 14, "flagsAt": 0.95 }
// { "type": "tunnel_pass", "part": "bridges", "x0": -900, "x1": -1180, "y": 2.4, "z": -3, "span": 40, "carsAt": 0.96 }
// Neo: "<id>:0" = giữa đạo cụ; road: "<id>:1..n" = xe tải thứ n.
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';
import { makeDumpTruck, makeFlatbedTruck } from '../kit/truck.js';

const CAR_COL = [0xe2332b, 0x2f7fd6, 0xffffff, 0xffc21a, 0x41b883, 0x30343a, 0xf28c28];

function ribbon(pts, width, m, lift = 0.5) {
  const pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l * width / 2, nz = tx / l * width / 2;
    pos.push(pts[i].x + nx, pts[i].y + lift, pts[i].z + nz, pts[i].x - nx, pts[i].y + lift, pts[i].z - nz);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.receiveShadow = true;
  return me;
}

export default function passProp(p) {
  const B = p.building, M = clipMat(p.clip ? B?.clipPlanes : null);   // "clip": true để bị cắt cùng mặt cắt
  const group = new THREE.Group();
  const top = (x, z) => (B ? B.topAt(x, z) : 0);
  const anchors = [];
  let update = () => {};
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);

  if (p.part === 'road') {
    const x0 = p.x0 ?? -800, x1 = p.x1 ?? 800, zc = p.z ?? -150, wig = p.wiggle ?? 60, turns = p.turns ?? 7, N = 520;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, x = x0 + (x1 - x0) * s, z = zc + wig * Math.sin(s * Math.PI * turns) * (0.4 + 0.6 * Math.sin(s * Math.PI));
      pts.push({ x, z, y: p.y ?? top(x, z) });
    }
    group.add(ribbon(pts, p.width ?? 9, M(0x6b7079, { roughness: 0.9 }), 0.8));
    group.add(ribbon(pts, 0.4, M(0xfff3c4), 0.86));
    // độ dài tích luỹ để xe chạy đều
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
    const total = acc[acc.length - 1];
    const at = d => {
      d = ((d % total) + total) % total;
      let i = 1; while (i < acc.length - 1 && acc[i] < d) i++;
      const f = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1), a = pts[i - 1], b = pts[i];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, dx: b.x - a.x, dy: b.y - a.y, dz: b.z - a.z };
    };
    const trucks = [];
    for (let i = 0; i < (p.trucks ?? 5); i++) {
      const tr = i % 2 ? makeFlatbedTruck({ color: CAR_COL[i % CAR_COL.length] }) : makeDumpTruck({ color: CAR_COL[(i + 2) % CAR_COL.length] });
      const holder = new THREE.Group(); holder.add(tr); group.add(holder); trucks.push(holder);
    }
    update = ctx => {
      trucks.forEach((h, i) => {
        const dir = i % 2 ? -1 : 1, d = (i / trucks.length) * total + dir * ctx.t * (p.speed ?? 6);
        const a = at(d);
        h.position.set(a.x, a.y + 0.55, a.z);
        h.rotation.set(0, Math.atan2(a.dx * dir, a.dz * dir), 0);
        h.children[0].rotation.x = -Math.atan2(a.dy * dir, Math.hypot(a.dx, a.dz));
      });
    };
    anchors.push(() => new THREE.Vector3((x0 + x1) / 2, top((x0 + x1) / 2, zc) + 4, zc), ...[0, 1, 2, 3, 4, 5].map(i => () => trucks[i % trucks.length].position.clone().add(new THREE.Vector3(0, 2, 0))));
  }

  if (p.part === 'toll') {
    const x = p.x ?? -850, z = p.z ?? -16, lanes = p.lanes ?? 6, lw = 4.2, W = lanes * lw, y = top(x, z);
    const plaza = ribbon([{ x: x - 70, y, z }, { x: x + 40, y, z }], W + 8, M(0x5a5f66, { roughness: 0.9 }), 0.3);
    group.add(plaza);
    const roof = new THREE.Mesh(unit, M(0x2f7fd6)); roof.scale.set(12, 1.4, W + 4); roof.position.set(x, y + 7.5, z); roof.castShadow = true; group.add(roof);
    const sign = new THREE.Mesh(unit, M(0xffc21a)); sign.scale.set(0.4, 1.1, W + 4); sign.position.set(x - 6.1, y + 7.5, z); group.add(sign);
    for (let i = 0; i <= lanes; i++) {
      const zz = z - W / 2 + i * lw;
      const booth = new THREE.Mesh(unit, M(0xf3f0e6)); booth.scale.set(4, 2.6, 1.3); booth.position.set(x, y + 1.6, zz); booth.castShadow = true; group.add(booth);
      const col = new THREE.Mesh(unit, M(0xb9b4aa)); col.scale.set(0.5, 6.2, 0.5); col.position.set(x, y + 4.3, zz); group.add(col);
    }
    const nq = p.queue ?? 14, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 1.5, 1.9), M(0xffffff, { roughness: 0.4 }), nq);
    const c = new THREE.Color();
    for (let i = 0; i < nq; i++) cars.setColorAt(i, c.set(CAR_COL[i % CAR_COL.length]));
    cars.castShadow = true; group.add(cars);
    const flags = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), M(0xdcd8cf)); pole.position.set(x + 20 + i * 3.2, y + 4.5, z - W / 2 - 3); flags.add(pole);
      const f = new THREE.Mesh(unit, M(i % 2 ? 0xe2332b : 0xffc21a)); f.scale.set(2.2, 1.4, 0.05); f.position.set(x + 21.1 + i * 3.2, y + 8.2, z - W / 2 - 3); flags.add(f);
    }
    group.add(flags);
    update = ctx => {
      flags.visible = p.flagsAt != null && ctx.progress >= p.flagsAt;
      const open = ctx.progress >= (p.openAt ?? 0.95);
      cars.visible = open || p.always;
      for (let i = 0; i < nq; i++) {
        const lane = i % lanes, row = Math.floor(i / lanes), slide = (ctx.t * 1.3 + lane * 2.7) % 6.5;
        ps.set(x - 12 - row * 6.5 - slide + (i % 3), y + 1.1, z - W / 2 + (lane + 0.5) * lw);
        q.identity(); m4.compose(ps, q, s1); cars.setMatrixAt(i, m4);
      }
      cars.instanceMatrix.needsUpdate = true;
    };
    anchors.push(() => new THREE.Vector3(x, y + 6, z));
  }

  if (p.part === 'bridges') {
    const x0 = p.x0 ?? -900, x1 = p.x1 ?? -1180, y = p.y ?? 2.4, z = p.z ?? -3, span = p.span ?? 40, W = p.width ?? 12;
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / span)), sx = (x1 - x0) / n, gy = p.groundY ?? (B ? B.bottom : -40);
    for (let i = 0; i < n; i++) {
      const xm = x0 + sx * (i + 0.5);
      const deck = new THREE.Mesh(unit, M(0xd6d3ca)); deck.scale.set(Math.abs(sx) * 0.995, 1.6, W); deck.position.set(xm, y - 0.8, z); deck.castShadow = deck.receiveShadow = true; group.add(deck);
      const road = new THREE.Mesh(unit, M(0x5a5f66)); road.scale.set(Math.abs(sx) * 0.995, 0.1, W - 1.5); road.position.set(xm, y + 0.05, z); group.add(road);
      for (const e of [-1, 1]) { const rail = new THREE.Mesh(unit, M(0xf3f0e6)); rail.scale.set(Math.abs(sx), 1.1, 0.35); rail.position.set(xm, y + 0.55, z + e * (W / 2 - 0.2)); group.add(rail); }
      const pier = new THREE.Mesh(unit, M(0xcfccc4)); const h = y - 1.6 - gy;
      pier.scale.set(2.4, h, W * 0.55); pier.position.set(x0 + sx * (i + 1), gy + h / 2, z); pier.castShadow = true; group.add(pier);
    }
    const nc = 10, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 1.5, 1.9), M(0xffffff, { roughness: 0.4 }), nc);
    const c = new THREE.Color();
    for (let i = 0; i < nc; i++) cars.setColorAt(i, c.set(CAR_COL[i % CAR_COL.length]));
    group.add(cars);
    const len = Math.abs(x1 - x0);
    update = ctx => {
      cars.visible = ctx.progress >= (p.carsAt ?? 0.96);
      for (let i = 0; i < nc; i++) {
        const dir = i % 2 ? 1 : -1, d = ((i * len / nc + ctx.t * 15) % len);
        ps.set(dir > 0 ? Math.min(x0, x1) + d : Math.max(x0, x1) - d, y + 0.9, z + (dir > 0 ? -2 : 2));
        q.setFromAxisAngle(Y, 0); m4.compose(ps, q, s1); cars.setMatrixAt(i, m4);
      }
      cars.instanceMatrix.needsUpdate = true;
    };
    anchors.push(() => new THREE.Vector3((x0 + x1) / 2, y + 3, z));
  }

  if (p.part === 'muck') {
    // đống đá đào ra cạnh mô hình kim tự tháp, tỉ lệ thể tích theo ratio (mặc định 4,5 lần)
    const y = p.y ?? 0, pb = p.pyramidBase ?? 46, ph = pb * 0.637, ratio = p.ratio ?? 4.5, hh = p.pileH ?? 40;
    const pr = Math.sqrt(ratio * pb * pb * ph / (Math.PI * hh));
    const pile = new THREE.Mesh(new THREE.ConeGeometry(pr, hh, 18, 3), M(0x8f8378, { flatShading: true, roughness: 1 }));
    pile.position.set(0, y + hh / 2, 0); pile.castShadow = pile.receiveShadow = true; group.add(pile);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(pb / Math.SQRT2, ph, 4, 1).rotateY(Math.PI / 4), M(0xe6c88f, { flatShading: true }));
    pyr.position.set(pr + pb * 0.9, y + ph / 2, 0); pyr.castShadow = true; group.add(pyr);
    const belt = new THREE.Mesh(unit, M(0x2b2f35)); belt.scale.set(pr * 1.4, 0.8, 1.6); belt.position.set(-pr * 0.9, y + hh * 0.45, 0); belt.rotation.z = -0.5; group.add(belt);
    anchors.push(() => group.localToWorld(new THREE.Vector3(pb * 0.6, y + hh * 0.5, 0)));
  }

  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  return { group, update: ctx => update(ctx), anchor: i => (anchors[i] || anchors[0])() };
}
