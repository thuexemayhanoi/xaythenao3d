// Dốc trượt đôi (double slipway) cổ: hai mặt dốc đất phủ đá nối kênh thấp và kênh cao; thuyền kéo bằng tời (người đẩy
// cần tời quay vòng) lên mặt dốc, sà lan nghiêng khi qua đỉnh, một chiếc vỡ dưới chân dốc; bóng người cướp bên bờ.
// { type: 'water_slipway', id, pos, rotY, lift: 4 (m chênh hai kênh), width: 60, bandits: 4 }
// Kênh thấp ở -x, kênh cao ở +x. Neo ":0" giữa đỉnh dốc, ":1" thuyền đang kéo, ":2" tời, ":3" thuyền vỡ, ":4" người cướp.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

function boat(len = 14, color = 0x8a5a30, load = true) {
  const g = new THREE.Group();
  const hull = mesh(new THREE.BoxGeometry(len, 1.6, 3.6), mat(color)); hull.position.y = 0.8; g.add(hull);
  for (const s of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.01, 1.8, 3.2, 4, 1), mat(color)); e.rotation.z = s * Math.PI / 2; e.rotation.x = Math.PI / 4; e.scale.set(1, 1, 0.6); e.position.set(s * (len / 2 + 1.5), 1.1, 0); g.add(e); }
  const roof = mesh(new THREE.CylinderGeometry(1.7, 1.7, len * 0.35, 12, 1, false, 0, Math.PI), mat(0x5a4632)); roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.rotation.set(0, 0, Math.PI / 2); roof.position.set(-len * 0.12, 1.6, 0); g.add(roof);
  if (load) for (let i = 0; i < 6; i++) { const s = mesh(new THREE.BoxGeometry(1.4, 0.8, 1), mat(0xe8d9b0)); s.position.set(len * 0.12 + (i % 3) * 1.5, 2, -0.7 + Math.floor(i / 3) * 1.4); g.add(s); }
  return g;
}

export default function waterSlipway(p) {
  const H = p.lift ?? 4, W = p.width ?? 60, group = new THREE.Group();
  const ang = Math.atan2(H + 3, 22), crest = H + 3, Lr = Math.hypot(22, crest);
  // ground and two canals: lower canal (-x) surface y=0, upper canal (+x) surface y=H
  const bx = (w, h, d, c, x, y0, y1, z) => { const m = mesh(new THREE.BoxGeometry(w, y1 - y0, d), mat(c, c === PALETTE.water ? { transparent: true, opacity: 0.9 } : {})); m.position.set(x, (y0 + y1) / 2, z); group.add(m); return m; };
  const bw = 100;
  for (const s of [-1, 1]) { bx(180, 0, bw, 0x8fb45a, -120, -6, 1.5, s * (W / 2 + bw / 2)); bx(180, 0, bw, 0x8fb45a, 120, -6, H + 1.5, s * (W / 2 + bw / 2)); }
  bx(180, 0, W, 0x7a6a50, -120, -7, -4, 0); bx(180, 0, W, PALETTE.water, -120, -4, 0, 0);
  bx(180, 0, W, 0x7a6a50, 120, -7, H - 4, 0); bx(180, 0, W, PALETTE.water, 120, H - 4, H, 0);
  // embankment with two stone-faced ramps (x from -30 to +30), crest at x=0
  const emb = new THREE.Shape(); emb.moveTo(-30, -5); emb.lineTo(-8, crest); emb.lineTo(8, crest); emb.lineTo(30, H - 3); emb.lineTo(30, -5); emb.lineTo(-30, -5);
  const eg = new THREE.ExtrudeGeometry(emb, { depth: W + 2 * bw, bevelEnabled: false }); eg.translate(0, 0, -(W + 2 * bw) / 2);
  const e = mesh(eg, mat(0xa08058)); group.add(e);
  const lanes = [-W * 0.22, W * 0.22];
  lanes.forEach(z => {
    const r1 = mesh(new THREE.BoxGeometry(Lr + 2, 0.5, 9), mat(0xbcb3a2)); r1.position.set(-19, crest / 2 - 2.5, z); r1.rotation.z = Math.atan2(crest + 5, 22); group.add(r1);
    const r2 = mesh(new THREE.BoxGeometry(24, 0.5, 9), mat(0xbcb3a2)); r2.position.set(19, (crest + H - 1) / 2, z); r2.rotation.z = -Math.atan2(crest - H + 1, 22); group.add(r2);
    for (let k = 0; k < 7; k++) { const sl = mesh(new THREE.BoxGeometry(0.6, 0.4, 8), mat(PALETTE.wood)); const f = k / 6; sl.position.set(-30 + f * 22, -5 + f * (crest + 5) + 0.4, z); sl.rotation.z = Math.atan2(crest + 5, 22); group.add(sl); }
  });
  // capstans (winches) on the crest
  const caps = lanes.map(z => {
    const c = new THREE.Group(); c.position.set(4, crest, z + (z > 0 ? 9 : -9));
    const drum = mesh(new THREE.CylinderGeometry(0.9, 1.1, 2.4, 12), mat(PALETTE.wood)); drum.position.y = 1.2; c.add(drum);
    for (let k = 0; k < 4; k++) { const bar = mesh(new THREE.BoxGeometry(7, 0.25, 0.25), mat(0x6b4a2a)); bar.position.y = 1.9; bar.rotation.y = k * Math.PI / 4; c.add(bar); }
    group.add(c);
    const men = Array.from({ length: 6 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0x6e5a3e : 0xd6c9a8, pants: 0x4a3c2c, hat: 'cloth' }); group.add(w); return w; });
    return { c, men };
  });
  // boats
  const hauled = boat(); group.add(hauled);
  const tilt = boat(13, 0x7a4f2a); group.add(tilt);
  const ropes = [0, 1].map(() => { const r = mesh(new THREE.BoxGeometry(1, 0.12, 0.12), mat(PALETTE.rope)); group.add(r); return r; });
  // broken barge at the foot of ramp 2 side (lower canal), halves and floating planks
  const wreck = new THREE.Group(); wreck.position.set(-44, -0.6, lanes[1] + 6); group.add(wreck);
  const h1 = boat(7, 0x6a4526, false); h1.rotation.set(0.5, 0.3, -0.35); h1.position.set(-3, 0, 0); wreck.add(h1);
  const h2 = boat(7, 0x6a4526, false); h2.rotation.set(-0.4, 2.6, 0.5); h2.position.set(4, -0.5, 2); wreck.add(h2);
  for (let i = 0; i < 8; i++) { const pl = mesh(new THREE.BoxGeometry(3, 0.2, 0.5), mat(PALETTE.wood)); pl.position.set(-8 + i * 2.3, 0.3, -4 + (i * 5) % 9); pl.rotation.y = i; wreck.add(pl); }
  for (let i = 0; i < 5; i++) { const s = mesh(new THREE.BoxGeometry(1.4, 0.8, 1), mat(0xe8d9b0)); s.position.set(-6 + i * 3, 0.2, 4 - i); s.rotation.y = i * 0.7; wreck.add(s); }
  // bandits on the far bank: dark clothes, spears
  const nb = p.bandits ?? 4, bandits = [];
  for (let i = 0; i < nb; i++) {
    const w = makeWorker({ shirt: 0x1f1f24, pants: 0x1a1a1e, hat: 'cloth' }); w.position.set(-60 + i * 4, 1.5, -W / 2 - 12 - (i % 2) * 3); w.rotation.y = 0.2; group.add(w);
    const sp = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 5), mat(0x3a2a1a)); sp.position.set(0.4, 1.4, 0); w.add(sp); bandits.push(w);
  }
  const A = [new THREE.Vector3(0, crest + 2, 0), new THREE.Vector3(), new THREE.Vector3(4, crest + 2, lanes[0] - 9), new THREE.Vector3(-44, 0, lanes[1] + 6), new THREE.Vector3(-54, 1, -W / 2 - 13)];
  const onRamp = (s, z) => { // s 0..1 up ramp 1 to the crest, 1..2 down ramp 2
    if (s <= 1) return { x: -30 + s * 22, y: -5 + s * (crest + 5) + 0.6, r: Math.atan2(crest + 5, 22) };
    const f = Math.min(1, s - 1); return { x: 8 + f * 22, y: crest - f * (crest - H + 1) + 0.6, r: -Math.atan2(crest - H + 1, 22) };
  };
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      const s0 = 0.15 + ((t * 0.02) % 0.8), q0 = onRamp(s0, lanes[0]);
      hauled.position.set(q0.x, q0.y, lanes[0]); hauled.rotation.z = q0.r;
      const s1 = 0.95 + ((t * 0.015) % 0.35), q1 = onRamp(s1, lanes[1]);
      tilt.position.set(q1.x, q1.y, lanes[1]); tilt.rotation.z = q1.r * 1.25; tilt.rotation.x = 0.12;
      [[hauled, caps[0]], [tilt, caps[1]]].forEach(([b, cp], i) => {
        const bow = new THREE.Vector3(i ? -7 : 7, 1.2, 0).applyEuler(b.rotation).add(b.position), cpos = cp.c.position.clone().setY(crest + 1.2);
        const r = ropes[i], d = cpos.clone().sub(bow); r.scale.x = d.length(); r.position.copy(bow).add(cpos).multiplyScalar(0.5);
        r.rotation.set(0, Math.atan2(-d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z)));
        cp.c.rotation.y = t * 0.4;
        cp.men.forEach((w, k) => { const a = t * 0.4 + k * Math.PI / 3; w.position.set(cp.c.position.x + Math.cos(a) * 3.1, crest, cp.c.position.z - Math.sin(a) * 3.1); w.rotation.y = a + Math.PI; setWorkerPose(w, 'pull', t * 2 + k); });
      });
      A[1].set(q0.x, q0.y + 2, lanes[0]);
      bandits.forEach((w, i) => setWorkerPose(w, i % 2 ? 'walk' : 'stand', t + i));
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
