// Mặt cắt hẻm núi với các đường hầm dẫn dòng khoan xuyên vách đá (kiểu đập Hoover).
// { type: 'water_tunnels', id, pos, rotY, mode: 'bore'|'divert'|'reuse'|'lining', grow: [p0, p1] (theo progress, bỏ trống thì theo u),
//   width: 110 (lòng sông), length: 160 (dọc hầm), wall: 150 (cao vách), radius: 7.5, xray: true (đá trong suốt để thấy hầm), scalers: 0 }
// bore: 4 hầm (mỗi bên 2) dài dần, xe khoan ở gương hầm. divert: hầm đã xong, nước chảy vào hầm, lòng sông giữa khô dần.
// reuse: hai hầm trong lắp ống thép, hai hầm ngoài bịt bê tông một nửa. lining: cận cảnh một hầm, lớp bê tông ốp dày dần vào trong.
// scalers: số thợ treo dây trên vách hẻm (cảnh "thợ treo mình trên vách").
// Neo ":0" giữa mặt cắt, ":1" cửa hầm trong bên trái, ":2" cửa hầm ngoài bên phải, ":3" xe khoan / gương ốp, ":4" lòng sông, ":5" thợ treo.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeDumpTruck } from '../kit/truck.js';

const clamp01 = x => Math.min(1, Math.max(0, x));

function jumbo() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(3, 2, 7), mat(PALETTE.craneYellow)); body.position.y = 1.6; g.add(body);
  for (const x of [-1.4, 1.4]) for (const z of [-2.4, 2.4]) { const w = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 12), mat(PALETTE.tire)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.8, z); g.add(w); }
  for (const [x, y] of [[-1, 3.4], [1, 3.4], [0, 5]]) { const b = mesh(new THREE.BoxGeometry(0.35, 0.35, 6), mat(PALETTE.steelDark)); b.position.set(x, y, 5); b.rotation.x = -0.15; g.add(b); }
  const plat = mesh(new THREE.BoxGeometry(4, 0.3, 2.5), mat(PALETTE.truckOrange)); plat.position.set(0, 3.2, -1); g.add(plat);
  return g;
}

export default function waterTunnels(p) {
  const mode = p.mode ?? 'bore', W = p.width ?? 110, L = p.length ?? 160, Hw = p.wall ?? 150, R = p.radius ?? 7.5;
  const group = new THREE.Group();
  const rockM = p.xray === false ? mat(p.rockColor ?? 0x9a5e44) : new THREE.MeshStandardMaterial({ color: p.rockColor ?? 0x9a5e44, roughness: 0.9, transparent: true, opacity: 0.6, depthWrite: false });
  const anchors = [new THREE.Vector3(0, Hw * 0.3, L / 2), null, null, null, new THREE.Vector3(0, 2, 0), null];
  const tunnels = [], workers = [];
  let jumbos = [], water = null, riverWater = null, lining = null, form = null;

  if (mode === 'lining') {
    // close-up: rock block with a bored hole, lining poured ring by ring
    const Rx = R + 1.2, D = 60;
    const sh = new THREE.Shape(); sh.moveTo(-40, -20); sh.lineTo(40, -20); sh.lineTo(40, 40); sh.lineTo(-40, 40); sh.lineTo(-40, -20);
    const hole = new THREE.Path(); hole.absarc(0, R, Rx, 0, Math.PI * 2, true); sh.holes.push(hole);
    const rock = mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 40 }), mat(p.rockColor ?? 0x9a5e44)); rock.position.z = -D / 2; group.add(rock);
    // dark rough excavation ring
    const ex = mesh(new THREE.CylinderGeometry(Rx + 0.01, Rx + 0.01, D, 40, 1, true), mat(0x5b3a2c, { side: THREE.BackSide })); ex.rotation.x = Math.PI / 2; ex.position.y = R; group.add(ex);
    const ringS = th => { const s = new THREE.Shape(); s.absarc(0, R, Rx, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, R, Rx - th, 0, Math.PI * 2, true); s.holes.push(h); return s; };
    lining = [];
    for (let k = 1; k <= 4; k++) { const m = mesh(new THREE.ExtrudeGeometry(ringS(k * 0.45), { depth: 1, bevelEnabled: false, curveSegments: 40 }), mat(k % 2 ? 0xd4d0c6 : 0xc8c3b8)); group.add(m); lining.push(m); }
    form = new THREE.Group();
    for (let a = 0; a < 3; a++) { const t = mesh(new THREE.TorusGeometry(Rx - 1.9, 0.18, 6, 40), mat(PALETTE.steelDark)); t.position.set(0, R, a * 1.2); form.add(t); }
    group.add(form);
    const floor = mesh(new THREE.BoxGeometry(2 * Rx - 4, 0.4, D), mat(0x6f6a62)); floor.position.set(0, R - Rx + 2.4, 0); group.add(floor);
    for (let i = 0; i < 4; i++) { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); group.add(w); workers.push(w); }
    anchors[0] = new THREE.Vector3(0, R, D / 2); anchors[1] = new THREE.Vector3(0, R, D / 2 - 4); anchors[2] = anchors[1]; anchors[3] = new THREE.Vector3(0, R, 0); anchors[5] = anchors[0];
    const Dz = D;
    return {
      group,
      update(ctx) {
        const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01(ctx.u * 1.1);
        // lining thickness grows inward with g; poured length runs along the tunnel
        const thIdx = Math.min(3, Math.floor(g * 4)), len = Dz * clamp01(0.25 + g * 0.75);
        lining.forEach((m, k) => { m.visible = k === thIdx; m.scale.z = len; m.position.z = Dz / 2 - len; });
        form.position.z = Dz / 2 - len - 3;
        anchors[3].set(0, R, Dz / 2 - len);
        workers.forEach((w, i) => { w.position.set(-3 + i * 2, R - Rx + 2.6, Dz / 2 - len - 6 - (i % 2) * 3); w.rotation.y = Math.PI; setWorkerPose(w, i % 2 ? 'stand' : 'walk', ctx.t + i); });
      },
      anchor(i) { group.updateMatrixWorld(true); return (anchors[i] || anchors[0]).clone().applyMatrix4(group.matrixWorld); },
    };
  }

  // canyon section: two rock walls along z, river between
  const wallShape = side => {
    const s = new THREE.Shape(), x0 = side * W / 2, x1 = side * (W / 2 + 40), x2 = side * (W / 2 + 160);
    s.moveTo(x0, 0); s.lineTo(x1, Hw); s.lineTo(x2, Hw); s.lineTo(x2, -6); s.lineTo(x0, -6); s.lineTo(x0, 0);
    return s;
  };
  for (const side of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(wallShape(side), { depth: L, bevelEnabled: false });
    if (side > 0) { geo.scale(1, 1, 1); }
    const m = new THREE.Mesh(geo, rockM); m.position.z = -L / 2; m.castShadow = p.xray === false; m.receiveShadow = true; group.add(m);
  }
  if (p.xray === false) { // rock strata bands on the canyon faces
    const ang = Math.atan2(40, Hw), sl = Math.hypot(40, Hw), nb = 9;
    for (const side of [-1, 1]) for (let k = 0; k < nb; k++) {
      const b = mesh(new THREE.BoxGeometry(0.8, sl / nb * (0.5 + (k % 3) * 0.2), L), mat([0xb06a48, 0x7e4a36, 0xc28a62][k % 3]));
      const f = (k + 0.5) / nb; b.position.set(side * (W / 2 + 40 * f) - side * 0.3, Hw * f, 0); b.rotation.z = -side * ang; group.add(b);
    }
  }
  const bed = mesh(new THREE.BoxGeometry(W + 340, 4, L + 400), mat(0x8a7560)); bed.position.y = -8; group.add(bed);
  const top = mesh(new THREE.BoxGeometry(W + 340, 1, L), mat(p.topColor ?? 0xb3906a)); top.position.y = Hw + 0.5; group.add(top);
  top.scale.x = 1; top.position.x = 0; top.visible = false;
  riverWater = mesh(new THREE.BoxGeometry(W - 2, 3, L + 300), mat(PALETTE.water, { transparent: true, opacity: 0.88 })); riverWater.position.y = 1.5; group.add(riverWater);
  const sand = mesh(new THREE.BoxGeometry(W, 0.6, L + 300), mat(0xcaa678)); sand.position.y = 0; group.add(sand);

  const pos = [[-1, W / 2 + 22, 14], [-1, W / 2 + 52, 22], [1, W / 2 + 22, 14], [1, W / 2 + 52, 22]];
  if (p.tunnels !== false) pos.forEach(([s, dx, y], i) => {
    const x = s * dx, t = new THREE.Group(); t.position.set(x, y, 0); group.add(t);
    const inner = mesh(new THREE.CylinderGeometry(R, R, 1, 28), mat(0x3a332e)); inner.rotation.x = Math.PI / 2; t.add(inner);
    const lin = mesh(new THREE.CylinderGeometry(R + 0.9, R + 0.9, 1, 28, 1, true), mat(0xcfcac0, { side: THREE.DoubleSide })); lin.rotation.x = Math.PI / 2; t.add(lin);
    const portal = mesh(new THREE.TorusGeometry(R + 0.6, 0.9, 8, 28), mat(0xd8d3c8)); portal.position.z = L / 2 + 0.3; t.add(portal);
    const w = mesh(new THREE.CylinderGeometry(R * 0.85, R * 0.85, 1, 24), mat(PALETTE.water)); w.rotation.x = Math.PI / 2; w.visible = false; t.add(w);
    const pipe = mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.6, 1, 24), mat(0x5f7d95, { metalness: 0.3 })); pipe.rotation.x = Math.PI / 2; pipe.visible = false; t.add(pipe);
    const plug = mesh(new THREE.CylinderGeometry(R, R, 1, 24), mat(0xbdb7aa)); plug.rotation.x = Math.PI / 2; plug.visible = false; t.add(plug);
    tunnels.push({ t, inner, lin, portal, w, pipe, plug, x, y, i, inside: dx < W / 2 + 30 });
  });
  anchors[1] = new THREE.Vector3(-(W / 2 + 22), 14, L / 2);
  anchors[2] = new THREE.Vector3(W / 2 + 52, 22, L / 2);
  if (mode === 'bore') {
    jumbos = tunnels.map(tn => { const j = jumbo(); group.add(j); return j; });
    const trucks = [makeDumpTruck(), makeDumpTruck()]; trucks.forEach((t, i) => { t.scale.setScalar(1.3); t.position.set(-20 + i * 30, 0.4, L / 2 + 30); t.rotation.y = i ? 0.4 : -0.6; group.add(t); });
  }
  // high-scalers hanging on ropes down the canyon face
  const nS = p.scalers ?? 0;
  const ropes = [];
  for (let i = 0; i < nS; i++) {
    const side = i % 2 ? 1 : -1, w = makeWorker({ shirt: i % 3 ? 0xf3f0e6 : 0x2f7fd6, pants: 0x4a4038, hat: 'hardhat' });
    group.add(w); workers.push(w);
    const plank = mesh(new THREE.BoxGeometry(1.2, 0.25, 3.2), mat(PALETTE.wood)); group.add(plank); w.userData.plank = plank;
    const rope = mesh(new THREE.BoxGeometry(0.15, 1, 0.15), mat(PALETTE.rope)); group.add(rope); ropes.push(rope);
    w.userData.s = { side, z: L / 2 - 6 - (i * 7) % (L * 0.5), h: Hw * 0.35 + (i * 11) % (Hw * 0.45), ph: i * 1.7 };
  }
  if (nS) anchors[5] = new THREE.Vector3(-(W / 2 + 40 * 0.6), Hw * 0.55, L / 2 - 6);
  else anchors[5] = anchors[0];

  return {
    group,
    update(ctx) {
      const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01(ctx.u * 1.1);
      const order = [1, 3, 0, 2];
      tunnels.forEach((tn, k) => {
        let f = 1;
        if (mode === 'bore') f = clamp01((g - order[k] * 0.12) / 0.55);
        const len = Math.max(0.01, L * f);
        // tunnels bored from the downstream portal (+z) inward
        [tn.inner, tn.lin].forEach(m => { m.scale.y = len; m.position.z = L / 2 - len / 2; m.visible = f > 0.005; });
        tn.portal.visible = f > 0.01;
        if (jumbos[k]) { jumbos[k].position.set(tn.x, tn.y - R + 0.2, L / 2 - len + 6); jumbos[k].rotation.y = Math.PI; jumbos[k].visible = f < 0.99; }
        if (mode === 'divert') { tn.w.visible = true; const wl = L * clamp01(g * 1.6); tn.w.scale.y = Math.max(0.01, wl); tn.w.position.z = -L / 2 + wl / 2; }
        if (mode === 'reuse') {
          const h = clamp01(g * 1.3);
          if (tn.inside) { tn.pipe.visible = true; tn.pipe.scale.y = Math.max(0.01, L * h); tn.pipe.position.z = L / 2 - L * h / 2; }
          else { tn.plug.visible = true; const pl = L * 0.5 * h; tn.plug.scale.y = Math.max(0.01, pl); tn.plug.position.z = -pl / 2 + L * 0.0; }
        }
      });
      if (mode === 'bore') { const j = jumbos[1]; anchors[3] = j.position.clone().add(new THREE.Vector3(0, 3, 0)); }
      else anchors[3] = anchors[1];
      // river: diverted -> bed between dries out
      if (mode === 'divert') { const d = clamp01(g * 1.4 - 0.3); riverWater.scale.y = Math.max(0.05, 1 - d); riverWater.position.y = 1.5 * (1 - d); riverWater.visible = d < 0.97; }
      else if (mode === 'reuse') riverWater.visible = false;
      workers.forEach((w, i) => {
        const u = w.userData.s, xw = u.side * (W / 2 + 40 * (u.h / Hw)) - u.side * 1.2, y = u.h + Math.sin(ctx.t * 0.3 + u.ph) * 2;
        w.position.set(xw, y - 1.6, u.z); w.rotation.set(0, u.side > 0 ? -Math.PI / 2 : Math.PI / 2, u.side * 0.3);
        setWorkerPose(w, 'stand', ctx.t + u.ph);
        const r = ropes[i], top = Hw; r.scale.y = top - y; r.position.set(xw - u.side * 0.4, (top + y) / 2, u.z);
        w.userData.plank.position.set(xw + u.side * 0.2, y - 1.75, u.z); w.userData.plank.rotation.z = -u.side * Math.atan2(40, Hw);
        if (i === 0) anchors[5] = new THREE.Vector3(xw, y, u.z);
      });
    },
    anchor(i) { group.updateMatrixWorld(true); return (anchors[i] || anchors[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
