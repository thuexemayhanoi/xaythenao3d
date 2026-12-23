// Dãy âu thuyền đứng riêng (không cần builder canal): buồng âu bậc thang, tường, cửa chữ V, nước từng buồng,
// một tàu đi lên từng bậc theo thời gian (cửa sau đóng, nước dâng, cửa trước mở). Dùng cho âu 5 bậc Tam Hiệp,
// âu Neopanamax (đặt kèm buồng âu cũ nhỏ hơn để so sánh: ref).
// { type: 'water_locks', id, pos, rotY, chambers: 3, length: 427, width: 55, lift: 9, depth: 18, cycle: 60 (giây/lượt),
//   ship: { kind: 'cargo', length: 360, beam: 51 } | null, ref: { length: 305, width: 33.5, offset: -140 } | null, pad: true }
// Âu chạy dọc +x, thấp ở -x. Neo ":0" giữa dãy (mặt trên), ":1" tàu, ":2" cửa giữa, ":3" buồng âu tham chiếu.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { makeWater, WATER } from './sea.js';
import shipProp from './ship.js';

const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function flight(group, { n, L, W, lift, D, wall = 12, gateL = 14, color = 0xdcd8cf, z = 0 }) {
  const total = n * (L + gateL) + gateL, x0 = -total / 2, top = n * lift + 4;
  const cx = i => x0 + gateL + i * (L + gateL);
  const wm = mat(color);
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) {
    const xa = i === 0 ? x0 - 60 : cx(i - 1) + L / 2, xb = i === n ? x0 + total + 60 : cx(i) + L / 2;
    const lvl = Math.min(n, i) * lift, ht = lvl + 4 + D + 4;
    const w = mesh(new THREE.BoxGeometry(xb - xa, ht, wall), wm); w.position.set((xa + xb) / 2, lvl + 4 - ht / 2, z + s * (W / 2 + wall / 2)); group.add(w);
  }
  const waters = [], gates = [];
  for (let i = 0; i < n; i++) {
    const fl = mesh(new THREE.BoxGeometry(L + gateL, 3, W), wm); fl.position.set(cx(i) + L / 2 - gateL / 2, i * lift - D - 1.5, z); group.add(fl);
    const w = makeWater({ rect: [cx(i) - gateL / 2, z - W / 2, cx(i) + L + gateL / 2, z + W / 2], depth: 1, color: WATER.river });
    group.add(w.mesh); waters.push({ w, i });
  }
  const gm = mat(0x3d6fb0);
  for (let j = 0; j <= n; j++) {
    const gx = x0 + j * (L + gateL) + gateL / 2, lh = lift + D + 3, leaves = [];
    for (const s of [-1, 1]) {
      const pv = new THREE.Group(), leaf = mesh(new THREE.BoxGeometry(2, lh, W * 0.56), gm);
      leaf.position.set(0, 0, -s * W * 0.28); pv.add(leaf); pv.position.set(gx, (j - 1) * lift - D + lh / 2, z + s * W / 2); pv.userData.s = s;
      group.add(pv); leaves.push(pv);
    }
    gates.push({ j, leaves });
  }
  // approaches: low pool and high pool
  const lo = makeWater({ rect: [x0 - 400, z - W * 1.5, x0 + gateL / 2, z + W * 1.5], depth: 1, color: WATER.sea }); lo.setSpan(-D - 2, 0); group.add(lo.mesh);
  const hi = makeWater({ rect: [x0 + total - gateL / 2, z - W * 1.5, x0 + total + 500, z + W * 1.5], depth: 1, color: WATER.lake }); hi.setSpan(n * lift - D - 2, n * lift); group.add(hi.mesh);
  return { total, x0, cx, top, waters, gates };
}

export default function waterLocks(p) {
  const n = p.chambers ?? 3, L = p.length ?? 427, W = p.width ?? 55, lift = p.lift ?? 9, D = p.depth ?? 18, T = p.cycle ?? 60;
  const group = new THREE.Group();
  const F = flight(group, { n, L, W, lift, D });
  let R = null;
  if (p.ref) R = flight(group, { n, L: p.ref.length ?? 305, W: p.ref.width ?? 33.5, lift, D: p.ref.depth ?? 13, z: p.ref.offset ?? -(W / 2 + 90), color: 0xc9c2b3 });
  if (p.pad !== false) { // stepped ground beside each chamber, flush with its wall top; long flat land past the upper end
    const zr = p.ref ? (p.ref.offset ?? -(W / 2 + 90)) : 0, wr = p.ref ? (p.ref.width ?? 33.5) : 0;
    const zLo = R ? zr - wr / 2 - 12 : -W / 2 - 12;
    for (let i = 0; i <= n; i++) {
      const xa = i === 0 ? F.x0 - 500 : F.cx(i - 1) + L / 2, xb = i === n ? F.x0 + F.total + (p.upperLand ?? 1200) : F.cx(i) + L / 2;
      const top = Math.min(n, i) * lift + 4;
      for (const [z0, z1] of [[-1400, zLo], [W / 2 + 12, 1400]]) {
        const g = mesh(new THREE.BoxGeometry(xb - xa, 40, z1 - z0), mat(i % 2 ? 0x7fb35a : 0x77ab52)); g.position.set((xa + xb) / 2, top - 20, (z0 + z1) / 2); g.receiveShadow = true; group.add(g);
      }
      if (R) { const g = mesh(new THREE.BoxGeometry(xb - xa, 40, Math.abs(zr + wr / 2 + 12 - (-W / 2 - 12))), mat(0x7fb35a)); g.position.set((xa + xb) / 2, top - 20, (zr + wr / 2 + 12 - W / 2 - 12) / 2); group.add(g); }
    }
  }
  const nUnits = 2 * n + 1;
  const stations = [F.x0 - L * 0.6, ...Array.from({ length: n }, (_, i) => F.cx(i) + L / 2), F.x0 + F.total + L * 0.7];
  const cyc = t => { const u = ((t / T) % 1) * nUnits; const k = Math.min(nUnits - 1, Math.floor(u)); return { k, f: u - k }; };
  const lvl = (i, t) => { const { k, f } = cyc(t), fk = 2 * i + 1; return k < fk ? i * lift : k === fk ? i * lift + lift * sm(f, 0.1, 0.9) : (i + 1) * lift; };
  const open = (j, t) => { const { k, f } = cyc(t), mk = 2 * j; return k === mk ? 1 : k === mk - 1 ? sm(f, 0.85, 1) : k === mk + 1 ? 1 - sm(f, 0, 0.15) : 0; };
  let ship = null, sx = 0, sy = 0;
  if (p.ship !== null) { ship = shipProp({ kind: 'cargo', length: Math.min(L * 0.85, 330), beam: Math.min(W * 0.85, 49), ...(p.ship || {}), slot: 0 }); group.add(ship.group); }
  const fake = { shipAt: () => ({ x: sx, z: 0, heading: 0, y: sy, moving: true }) };
  let tNow = 0;
  return {
    group,
    update(ctx) {
      const t = ctx.t; tNow = t;
      for (const { w, i } of F.waters) w.setSpan(i * lift - D - 1, lvl(i, t));
      for (const g of F.gates) for (const pv of g.leaves) pv.rotation.y = pv.userData.s * THREE.MathUtils.lerp(-0.36, Math.PI / 2 - 0.05, open(g.j, t));
      if (R) { for (const { w, i } of R.waters) w.setSpan(i * lift - 14, (i + (i % 2)) * lift * 0.5 + i * lift * 0.5); for (const g of R.gates) for (const pv of g.leaves) pv.rotation.y = pv.userData.s * -0.36; }
      const { k, f } = cyc(t);
      sx = k % 2 === 0 ? THREE.MathUtils.lerp(stations[k / 2], stations[k / 2 + 1], sm(f, 0.05, 0.95)) : stations[(k + 1) / 2];
      const ci = Math.floor((sx - F.x0 - 7) / (L + 14));
      sy = sx < F.x0 + 7 ? 0 : ci >= n ? n * lift : lvl(Math.max(0, ci), t);
      if (ship) ship.update({ ...ctx, building: fake });
    },
    anchor(i) {
      group.updateMatrixWorld(true);
      const v = [new THREE.Vector3(0, n * lift + 4, 0), new THREE.Vector3(sx, sy + 20, 0), new THREE.Vector3(F.x0 + Math.floor(n / 2) * (L + 14) + 7, n * lift * 0.5, 0),
        new THREE.Vector3(0, n * lift, p.ref?.offset ?? -(W / 2 + 90))][i] || new THREE.Vector3();
      return group.localToWorld(v);
    },
  };
}
