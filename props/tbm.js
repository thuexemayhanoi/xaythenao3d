// Máy đào hầm TBM (khiên đào hoặc TBM tì vách đá cứng), dùng lại cho mọi tập có builder "tunnel".
// Gắn vào một mũi đào của builder: { "type": "tbm", "bore": "east", "drive": 0, "kind": "shield" | "gripper" }
// - Đầu cắt quay (theo thời gian t, chỉ khi đang đào), khiên thép, kích đẩy, tay lắp vòng vỏ (erector)
//   quay theo chu kỳ lắp từng vòng, vít xoắn lấy đất, dàn hậu cần (backup) và băng tải đưa đất về giếng/cửa hầm.
// - kind "gripper": TBM đá cứng (Gotthard): khiên ngắn, guốc tì hai bên vách, không lắp vòng vỏ.
// Tham số: R (mặc định = bán kính ống hầm), shieldLen, backup (m), conveyor (true), speed (m/s băng tải),
//          hideBefore / hideAfter (tiến độ), parkAt: "start" (khi chưa đào đứng ở điểm xuất phát).
// Không đặt "pos": vị trí lấy từ builder theo tiến độ.
import * as THREE from 'three';
import { clipMat, box, cyl } from './tunnel_common.js';

const COL = { head: 0xffb81c, headDark: 0xd98a00, shield: 0x2f7fd6, shieldDark: 0x245fa3, steel: 0x8a96a3, steelDark: 0x4b5560,
  gantry: 0xff7a1a, tank: 0x41b883, cabin: 0xf3f0e6, belt: 0x2b2f35, muck: 0x8a5a33, seg: 0xdcd8cf, grip: 0xe2332b };

export default function tbmProp(p) {
  const B = p.building;
  const bore = B.bore(p.bore);
  const kind = p.kind || 'shield';
  const R = p.R ?? bore.R - 0.08;
  const Ls = p.shieldLen ?? bore.lining?.lag ?? 2 * R + 2;
  const backupLen = p.backup ?? Math.max(40, R * 9);
  const M = clipMat(B.clipPlanes);
  const group = new THREE.Group();
  group.name = 'tbm';

  const rig = new THREE.Group();
  group.add(rig);
  const body = new THREE.Group();   // lùi 0,6 m để mặt đầu cắt trùng gương đào
  body.position.x = -0.6;
  rig.add(body);

  // ---- đầu cắt ----
  const head = new THREE.Group();
  body.add(head);
  head.add(cyl(M(COL.head), R, 0.9, -0.45, 0, 0, 'x', 48));
  const spokes = 6;
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2, arm = new THREE.Group();
    arm.rotation.x = a;
    arm.add(box(M(COL.headDark), 0.5, R * 0.96, 0.75, 0.2, R * 0.5, 0));
    for (let k = 1; k <= Math.max(3, Math.round(R / 1.2)); k++) {
      const r = (k / (Math.max(3, Math.round(R / 1.2)) + 0.4)) * R;
      arm.add(cyl(M(COL.steelDark), 0.22, 0.3, 0.55, r, 0.18, 'x', 10));
    }
    head.add(arm);
  }
  // khe lấy đất (sẫm) giữa các nan
  for (let i = 0; i < spokes; i++) {
    const a = (i + 0.5) / spokes * Math.PI * 2, slot = new THREE.Group();
    slot.rotation.x = a;
    slot.add(box(M(0x3a2c22), 0.1, R * 0.55, 0.5, 0.02, R * 0.55, 0));
    head.add(slot);
  }
  // buồng đất áp lực (EPB): đất đã cắt, nằm giữa đầu cắt và vách ngăn
  body.add(cyl(M(COL.muck, { roughness: 0.95 }), R * 0.95, 1.2, -1.5, 0, 0, 'x', 32));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(R * 0.16, 0.9, 16), M(COL.steel));
  cone.rotation.z = -Math.PI / 2; cone.position.x = 0.4;
  head.add(cone);

  // ---- khiên ----
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.985, R * 0.985, Ls - 0.9, 48, 1, true), M(kind === 'gripper' ? COL.steel : COL.shield));
  shield.rotation.z = Math.PI / 2; shield.position.x = -0.9 - (Ls - 0.9) / 2;
  shield.castShadow = shield.receiveShadow = true;
  body.add(shield);
  body.add(cyl(M(COL.shieldDark), R * 0.99, 0.6, -1.3, 0, 0, 'x', 48));
  const bulk = cyl(M(COL.steelDark), R * 0.96, 0.35, -2.2, 0, 0, 'x', 40);
  body.add(bulk);
  // vít xoắn lấy đất (từ đáy buồng đào lên phía sau)
  const sc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.11, R * 0.11, Ls * 0.8, 14), M(COL.steel));
  sc.rotation.z = Math.PI / 2 - 0.12; sc.position.set(-2.2 - Ls * 0.38, -R * 0.42, -R * 0.15);
  body.add(sc);
  // kích đẩy
  const nj = 12;
  for (let i = 0; i < nj; i++) {
    const a = i / nj * Math.PI * 2;
    body.add(cyl(M(COL.steel), R * 0.05, Ls - 3, -2.4 - (Ls - 3) / 2, Math.sin(a) * R * 0.83, Math.cos(a) * R * 0.83, 'x', 8));
  }
  // tay lắp vòng vỏ
  const erector = new THREE.Group();
  erector.position.x = -Ls + 1.2;
  body.add(erector);
  erector.add(cyl(M(COL.head), R * 0.45, 0.5, 0, 0, 0, 'x', 32));
  erector.add(box(M(COL.head), 0.5, R * 0.55, 0.5, 0, R * 0.42, 0));
  const segment = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.93, R * 0.93, 1.4, 16, 1, true, -0.45, 0.9), M(COL.seg));
  segment.rotation.z = Math.PI / 2; segment.position.x = 0; segment.scale.set(1, 1, 1);
  const segWrap = new THREE.Group(); segWrap.add(segment); erector.add(segWrap);
  if (kind === 'gripper') {
    erector.visible = false;
    for (const s of [-1, 1]) body.add(box(M(COL.grip), Ls * 0.35, R * 0.8, 0.6, -Ls * 0.55, 0, s * (R * 0.98)));
    body.add(box(M(COL.steelDark), Ls * 0.9, R * 0.35, R * 0.35, -Ls * 0.55, 0, 0));
  }

  // ---- dàn hậu cần ----
  const back = new THREE.Group();
  back.position.x = -Ls;
  body.add(back);
  const nG = Math.max(3, Math.round(backupLen / 11)), gl = backupLen / nG;
  const floorY = -R * 0.72, deckY = R * 0.18;
  for (let i = 0; i < nG; i++) {
    const x = -i * gl - gl / 2;
    for (const s of [-1, 1]) {
      back.add(box(M(COL.gantry), gl * 0.92, 0.35, 0.35, x, deckY, s * R * 0.62));
      for (const e of [-0.4, 0.4]) back.add(box(M(COL.gantry), 0.3, deckY - floorY, 0.3, x + e * gl, (deckY + floorY) / 2, s * R * 0.62));
      back.add(cyl(M(COL.steelDark), 0.35, 0.3, x - 0.4 * gl, floorY + 0.35, s * R * 0.62, 'z', 12));
      back.add(cyl(M(COL.steelDark), 0.35, 0.3, x + 0.4 * gl, floorY + 0.35, s * R * 0.62, 'z', 12));
    }
    back.add(box(M(COL.steelDark), gl * 0.92, 0.2, R * 1.3, x, deckY, 0));
    const c = [COL.tank, COL.cabin, COL.shield, COL.head][i % 4];
    back.add(box(M(c), gl * 0.5, R * 0.32, R * 0.42, x, deckY + R * 0.27, -R * 0.3));
    if (i % 2 === 0) back.add(cyl(M(COL.tank), R * 0.14, gl * 0.6, x, deckY - R * 0.25, -R * 0.35, 'x', 12));
  }
  // vòng vỏ chờ lắp trên xe (khiên đào)
  if (kind !== 'gripper') for (let i = 0; i < 3; i++) back.add(box(M(COL.seg), 1.4, 0.35, R * 0.8, -gl * 0.6 - i * 1.6, floorY + 0.9, R * 0.1));

  // ---- băng tải: trên dàn hậu cần (trong khung rig) + dọc hầm về điểm xuất phát (khung thế giới) ----
  const beltZ = -R * 0.5, beltY = deckY + R * 0.45;
  back.add(box(M(COL.belt), backupLen + Ls * 0.4, 0.25, 0.9, -backupLen / 2 + Ls * 0.2, beltY, beltZ));
  const trail = new THREE.Group();
  group.add(trail);
  const SEG = 6, nSeg = Math.ceil(Math.abs((bore.drives[p.drive ?? 0]?.to ?? 0) - (bore.drives[p.drive ?? 0]?.from ?? 0)) / SEG) + 2;
  const beltIM = new THREE.InstancedMesh(new THREE.BoxGeometry(SEG, 0.25, 0.9), M(COL.belt), nSeg);
  const muckIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.42, 0), M(COL.muck, { roughness: 0.95 }), Math.min(1500, nSeg * 3 + 60));
  beltIM.castShadow = muckIM.castShadow = true;
  trail.add(beltIM, muckIM);
  if (p.conveyor === false) trail.visible = false;

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), ZA = new THREE.Vector3(0, 0, 1);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const speed = p.speed ?? 2.5;

  function update(ctx) {
    const ds = B.driveState(p.bore, p.drive ?? 0, ctx.progress);
    const hidden = !ds || (p.hideBefore != null && ctx.progress < p.hideBefore) || (p.hideAfter != null && ctx.progress > p.hideAfter);
    rig.visible = !hidden;
    trail.visible = !hidden && p.conveyor !== false && ds.started;
    if (hidden) return;
    const x = ds.x;
    rig.position.set(x, bore.axisY(x), bore.z);
    rig.rotation.set(0, ds.dir < 0 ? Math.PI : 0, ds.dir * ds.slope, 'YZX');
    const t = ctx.t;
    head.rotation.x = ds.active ? -t * 0.9 : 0;
    // chu kỳ lắp một vòng (theo quãng đã đào)
    const ringW = bore.ringW || 1.6, travelled = Math.abs(x - ds.from), fr = (travelled / ringW) % 1;
    erector.rotation.x = ds.active ? (fr - 0.5) * Math.PI * 1.6 : 0;
    segWrap.visible = ds.active;
    // băng tải dọc hầm: từ đuôi dàn hậu cần về điểm xuất phát
    const tail = x - ds.dir * (Ls + backupLen);
    const len = Math.max(0, (tail - ds.from) * ds.dir);
    const n = Math.min(nSeg, Math.ceil(len / SEG));
    for (let k = 0; k < nSeg; k++) {
      if (k >= n) { beltIM.setMatrixAt(k, zero); continue; }
      const xx = tail - ds.dir * (k + 0.5) * Math.min(SEG, len / Math.max(1, n));
      const yy = bore.axisY(xx), sl = Math.atan2(bore.axisY(xx + 1) - bore.axisY(xx - 1), 2);
      q.setFromAxisAngle(ZA, sl); ps.set(xx, yy + beltY, bore.z + beltZ * (ds.dir > 0 ? 1 : 1)); m4.compose(ps, q, s1);
      beltIM.setMatrixAt(k, m4);
    }
    beltIM.instanceMatrix.needsUpdate = true;
    // cục đất chạy trên băng (từ máy về sau)
    const total = len + Ls + backupLen, gap = 2.2, nm = muckIM.count;
    const moving = ds.active ? 1 : 0;
    for (let k = 0; k < nm; k++) {
      const d = ((k * gap + t * speed * moving) % (nm * gap));
      if (d > total || d < Ls + 2 || !ds.started) { muckIM.setMatrixAt(k, zero); continue; }
      const xx = x - ds.dir * (d + 2);
      const yy = bore.axisY(xx) + (d < Ls ? -R * 0.2 + (d / Ls) * (beltY + R * 0.2) : beltY) + 0.4;
      q.identity(); ps.set(xx, yy, bore.z + beltZ); const sz = 0.7 + ((k * 37) % 10) / 15;
      m4.compose(ps, q, new THREE.Vector3(sz, sz * 0.8, sz)); muckIM.setMatrixAt(k, m4);
    }
    muckIM.instanceMatrix.needsUpdate = true;
  }

  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  return {
    group, update,
    anchor(i) {
      const ds = B.driveState(p.bore, p.drive ?? 0);
      const x = ds ? ds.x : 0;
      const off = [0, -Ls * 0.5, -Ls - backupLen * 0.5][i] ?? 0;
      const xx = x + (ds?.dir ?? 1) * off;
      return new THREE.Vector3(xx, bore.axisY(xx) + R * 1.15, bore.z);
    },
  };
}
