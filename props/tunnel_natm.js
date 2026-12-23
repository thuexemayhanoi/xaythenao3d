// Đội máy khoan nổ (NATM) ở gương hầm, chạy theo chu kỳ của builder "tunnel" (method "natm"):
//   khoan lỗ mìn (xe khoan jumbo nhiều cần) → nạp mìn, rút máy → NỔ (chớp sáng + khói) → xúc đất đá (máy xúc + xe ben)
//   → phun bê tông (robot phun) → khoan neo đá → chu kỳ sau. Gương tiến từng bước = chiều dài một chu kỳ (round).
// { "type": "tunnel_natm", "bore": "main", "drive": 0, "scale": 1 }
import * as THREE from 'three';
import { clipMat, box, cyl, applyClip } from './tunnel_common.js';
import { makeDumpTruck } from '../kit/truck.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

const C = { jumbo: 0xffc21a, jumboDark: 0xd98a00, boom: 0x4b5560, loader: 0xff7a1a, robot: 0x2f7fd6, flash: 0xffd060, smoke: 0xb9bcc0, muck: 0x8f6a4a, spray: 0xd6d8cf, vest: 0xff7a1a };

export default function natmProp(p) {
  const B = p.building, bore = B.bore(p.bore), R = bore.R;
  const k = p.scale ?? THREE.MathUtils.clamp(R / 6, 0.6, 1.2);
  const M = clipMat(B.clipPlanes);
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);

  // --- xe khoan jumbo ---
  const jumbo = new THREE.Group();
  jumbo.add(box(M(C.jumbo), 10, 1.6, 2.6, -5, 1.4, -0.2));
  jumbo.add(box(M(C.jumboDark), 2.2, 2.2, 2.2, -9.5, 2.6, -0.2));
  jumbo.add(box(M(0x9fd4f2, { roughness: 0.2 }), 0.1, 1.2, 1.8, -8.35, 2.9, -0.2));
  for (const x of [-8.5, -2]) for (const z of [-1.3, 0.9]) jumbo.add(cyl(M(0x22252a), 0.65, 0.5, x, 0.65, z, 'z', 14));
  const booms = [];
  const targets = [[2.2, -1.6], [4.0, -0.2], [2.4, 1.2], [0.9, -2.6]];
  for (const [ty, tz] of targets) {
    const b = new THREE.Group();
    b.position.set(-0.5, 2.0, -0.2);
    const arm = box(M(C.boom), 1, 0.28, 0.28, 0.5, 0, 0);
    const bit = box(M(0xe2332b), 0.5, 0.18, 0.18, 1.0, 0, 0);
    b.add(arm, bit);
    b.userData = { ty, tz, arm, bit };
    jumbo.add(b);
    booms.push(b);
  }
  rig.add(jumbo);

  // --- máy xúc lật ---
  const loader = new THREE.Group();
  loader.add(box(M(C.loader), 5, 1.8, 2.4, -2.5, 1.5, 0));
  loader.add(box(M(C.loader), 1.6, 1.6, 1.8, -3.8, 3.0, 0));
  loader.add(box(M(C.boom), 0.4, 0.4, 2.6, 0.4, 1.4, 0));
  loader.add(box(M(C.boom), 0.9, 1.1, 2.6, 0.9, 0.8, 0));
  for (const x of [-4, -1]) for (const z of [-1.3, 1.3]) loader.add(cyl(M(0x22252a), 0.75, 0.5, x, 0.75, z, 'z', 14));
  rig.add(loader);
  // --- xe ben (kit) ---
  const truck = applyClip(makeDumpTruck({}), B.clipPlanes);
  truck.rotation.y = Math.PI / 2;
  rig.add(truck);
  // --- robot phun bê tông ---
  const robot = new THREE.Group();
  robot.add(box(M(C.robot), 7, 1.5, 2.4, -3.5, 1.3, -0.3));
  for (const x of [-6, -1.5]) for (const z of [-1.4, 0.8]) robot.add(cyl(M(0x22252a), 0.6, 0.5, x, 0.6, z, 'z', 14));
  const sArm = new THREE.Group(); sArm.position.set(-0.5, 2.1, -0.3);
  sArm.add(box(M(C.boom), 4.2, 0.3, 0.3, 2.1, 0, 0));
  robot.add(sArm);
  const spray = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.2, 20, 1, true), M(C.spray, { transparent: true, opacity: 0.55, depthWrite: false }));
  spray.rotation.z = -Math.PI / 2;
  sArm.add(spray);
  rig.add(robot);
  // --- đống đất đá sau nổ, chớp nổ, khói ---
  const pile = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(C.muck, { roughness: 1, flatShading: true }));
  pile.castShadow = pile.receiveShadow = true;
  rig.add(pile);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: C.flash, transparent: true, opacity: 0.85, clippingPlanes: B.clipPlanes, depthWrite: false }));
  rig.add(flash);
  const smoke = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M(C.smoke, { transparent: true, opacity: 0.55, depthWrite: false }));
    s.userData.i = i;
    smoke.add(s);
  }
  rig.add(smoke);
  // --- công nhân ---
  const workers = [0, 1, 2, 3, 4].map(i => {
    const w = applyClip(makeWorker({ shirt: C.vest, hat: 'hardhat' }), B.clipPlanes);
    w.rotation.y = Math.PI / 2;
    rig.add(w);
    return w;
  });
  rig.scale.setScalar(1);
  [jumbo, loader, truck, robot, ...workers].forEach(o => o.scale.multiplyScalar(k));

  function update(ctx) {
    const ds = B.driveState(p.bore, p.drive ?? 0, ctx.progress);
    const show = ds && ds.started && !ds.done && !(p.hideAfter != null && ctx.progress > p.hideAfter);
    group.visible = !!show;
    if (!show) return;
    const x = ds.heading, c = bore.axisY(x);
    rig.position.set(x, c, bore.z);
    rig.rotation.set(0, ds.dir < 0 ? Math.PI : 0, ds.dir * ds.slope, 'YZX');
    const phi = ds.phi, r = ds.round, t = ctx.t;
    // gương hiện tại: sau nổ, gương đã lùi thêm một round so với vị trí máy vừa khoan
    const blasted = phi >= 0.35;
    const faceLocal = 0;
    // mặt đứng: trên bậc còn chưa đào, hoặc dưới đáy hầm ở đoạn bậc đã đào xong
    const dug = bore.drives.map((_, i) => B.driveState(p.bore, i, ctx.progress)).filter(d => d?.started);
    const floorAt = lx => bore.shape === 'horseshoe' && dug.some(d => d.dir * (x + ds.dir * lx - d.bench) < 0) ? -bore.hInv : 0;
    // jumbo
    let jx;
    if (phi < 0.3) jx = faceLocal - 0.6;
    else if (phi < 0.35) jx = faceLocal - 0.6 - (phi - 0.3) / 0.05 * 30;
    else if (phi >= 0.86) jx = faceLocal - 0.6 - Math.max(0, (0.9 - phi) / 0.04) * 30;
    else jx = -40;
    jumbo.position.set(jx, 0, 0);
    jumbo.visible = jx > -38;
    const bolting = phi >= 0.86;
    booms.forEach((b, i) => {
      const { ty, tz, arm, bit } = b.userData;
      const tyy = bolting ? R * 0.85 - 2 : ty * k, tzz = bolting ? (i - 1.5) * 1.2 : tz * k;
      const dx = (bolting ? 3 : 0.7) / k, dy = (tyy - 2.0 * k) / k, dz = (tzz + 0.2 * k) / k;
      const len = Math.hypot(dx, dy, dz);
      b.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX');
      const drill = phi < 0.3 || bolting ? Math.sin(t * 9 + i) * 0.08 : -0.4;
      arm.scale.x = len; arm.position.x = len / 2;
      bit.position.x = len + drill;
    });
    // nổ
    const fl = phi >= 0.35 && phi < 0.39 ? (phi - 0.35) / 0.04 : 0;
    flash.visible = fl > 0;
    flash.scale.setScalar(Math.max(0.01, R * 0.9 * Math.sin(fl * Math.PI)));
    flash.position.set(-r * 0.45, R * 0.35, -0.5);
    const sm = phi >= 0.35 && phi < 0.52 ? (phi - 0.35) / 0.17 : 0;
    smoke.visible = sm > 0;
    smoke.children.forEach(s => {
      const i = s.userData.i;
      s.position.set(-sm * (6 + i * 3) - r * 0.4, R * 0.3 + (i % 3) * 0.8, -1 - (i % 2));
      s.scale.setScalar(Math.max(0.01, (1.2 + i * 0.3) * Math.sin(Math.min(1, sm * 1.3) * Math.PI) * k * 1.4));
    });
    // đống đá & xúc
    const muck = phi >= 0.35 && phi < 0.7 ? 1 - THREE.MathUtils.clamp((phi - 0.42) / 0.28, 0, 1) : 0;
    pile.visible = muck > 0.02;
    pile.scale.set(r * 0.9, Math.max(0.01, R * 0.35 * muck), R * 0.75 * muck + 0.01);
    pile.position.set(-r * 0.55, 0, -0.3);
    const mucking = phi >= 0.42 && phi < 0.72;
    loader.visible = mucking;
    loader.position.set(-r - 3 - Math.abs(Math.sin(t * 0.8)) * 5, 0, -0.4);
    truck.visible = mucking || (phi >= 0.38 && phi < 0.8);
    const tx = -r - 16 - (phi > 0.7 ? (phi - 0.7) * 300 : 0);
    truck.position.set(tx, floorAt(tx), -0.6);
    // phun bê tông
    const shot = phi >= 0.7 && phi < 0.86;
    robot.visible = shot;
    robot.position.set(-2.5 - r * 0.1, 0, 0);
    const sw = Math.sin(t * 1.6);
    sArm.rotation.set(0, 0.25 * sw, 0.55 + 0.25 * Math.cos(t * 1.1));
    spray.position.set(4.2 + 1.6, 0, 0);
    spray.visible = shot;
    // công nhân: nạp mìn trước khi nổ
    workers.forEach((w, i) => {
      const atFace = i < 2 ? (phi >= 0.25 && phi < 0.34) || phi >= 0.86 : false;
      w.visible = i < 2 ? atFace || phi < 0.25 || phi >= 0.72 : true;
      if (atFace) w.position.set(-1.2 - i * 1.5, 0, -1.2 + i * 0.6);
      else { const wx = -r - 9 - i * 3.2; w.position.set(wx, floorAt(wx), -2.2 + (i % 3) * 1.4); }
      setWorkerPose(w, 'stand', t + i);
    });
    void blasted;
  }

  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  return {
    group, update,
    anchor() {
      const ds = B.driveState(p.bore, p.drive ?? 0);
      return new THREE.Vector3(ds?.heading ?? 0, bore.axisY(ds?.heading ?? 0) + R * 0.9, bore.z);
    },
  };
}
