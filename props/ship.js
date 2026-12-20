// Ships for the water episodes: cargo (container ship), bulk, barge (sand/rock hopper), dredger (trailing suction
// hopper dredger that "rainbows" sand from its bow), tug, junk (wooden canal boat), craneship (heavy-lift gantry).
//
// Params: { "type": "ship", "kind": "cargo", "length": 120, "beam"?, "color"?, "level": 0,
//   "path": [[x,z],...], "move": { "by": "progress"|"time", "range": [a,b], "loop"?: true },
//   "ride": true           -> y follows building.waterAt(x,z) (reservoir, lock chamber, canal)
//   "slot": k              -> position comes from building.shipAt(progress, k) (lock transits, scripted moves)
//   "spray": { "to": [x,y,z] | "frontier", "rel"?: true (to is in the ship's own frame), "when": [p0,p1] }   (dredger rainbowing / barge dumping)
//   "dump": [p0,p1]        (barge: bottom doors open, load drops) }
// Ship's local +x is the bow. anchor(0) = deck centre, anchor(1) = bow nozzle / crane hook.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { rng } from '../kit/noise.js';
import { setWaterTime, WATER } from './sea.js';

const C = { hullRed: 0xc8423a, hullBlue: 0x23508f, hullBlack: 0x2a2f36, white: 0xf3f3ee, deck: 0x8b6b4a, sand: 0xe2bf7a,
  boot: 0xb33a2e, wood: 0x9a6a3c, sail: 0xe9d9b0, yellow: PALETTE.craneYellow, orange: 0xff8a1f, rock: 0x8d8478 };
const BOX_COLORS = [0xe8473d, 0x2f7fd6, 0xf2b630, 0x3aa856, 0xf28c28, 0x9b59b6, 0x1aa3a3, 0xdedede];

function hullGeo(L, B, D, bow = 0.18, stern = 0.04) {
  const s = new THREE.Shape();
  const xb = L / 2 - L * bow;
  s.moveTo(-L / 2, -B / 2 * (1 - stern));
  s.lineTo(xb, -B / 2);
  s.quadraticCurveTo(L / 2, -B * 0.3, L / 2, 0);
  s.quadraticCurveTo(L / 2, B * 0.3, xb, B / 2);
  s.lineTo(-L / 2, B / 2 * (1 - stern));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); // shape y -> -z, extrude -> +y
  return g;
}

function box(w, h, d, color, x, y, z) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y + h / 2, z);
  return m;
}

function buildShip(kind, L, B, p) {
  const g = new THREE.Group();
  let draft = 0.45, D = 0.9, nozzle = new THREE.Vector3(L / 2, 0, 0);
  const hullColor = p.color ?? { cargo: C.hullBlue, bulk: C.hullRed, barge: 0x5a6470, dredger: 0xe05a2a, tug: C.hullRed,
    junk: C.wood, craneship: 0x34495e }[kind] ?? C.hullBlue;
  const H = { cargo: 0.11, bulk: 0.11, barge: 0.09, dredger: 0.12, tug: 0.22, junk: 0.14, craneship: 0.12 }[kind] * L;
  draft = H * 0.45;
  const hull = mesh(hullGeo(L, B, H, kind === 'barge' || kind === 'craneship' ? 0.04 : 0.18), mat(hullColor));
  hull.position.y = -draft;
  g.add(hull);
  // boot topping (red antifouling band at the waterline)
  if (kind !== 'junk') {
    const band = mesh(hullGeo(L * 1.002, B * 1.01, draft * 0.5, kind === 'barge' || kind === 'craneship' ? 0.04 : 0.18), mat(C.boot));
    band.position.y = -draft * 0.25; g.add(band);
  }
  const deckY = H - draft;
  if (kind === 'cargo') {
    g.add(box(L * 0.1, H * 1.6, B * 0.9, C.white, -L * 0.38, deckY, 0)); // accommodation block aft
    g.add(box(L * 0.04, H * 0.8, B * 0.12, C.hullBlack, -L * 0.42, deckY + H * 1.6, 0)); // funnel
    const rows = Math.max(3, Math.round(L * 0.62 / 6.1)), cols = Math.max(2, Math.round(B * 0.85 / 2.44)), tiers = 3;
    const cw = L * 0.62 / rows, cd = B * 0.85 / cols, ch = Math.min(cw, cd) * 1.05;
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(cw * 0.94, ch * 0.94, cd * 0.94), mat(0xffffff), rows * cols * tiers);
    inst.castShadow = inst.receiveShadow = true;
    const r = rng(p.seed ?? 5), m4 = new THREE.Matrix4(), c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const n = 1 + Math.floor(r() * tiers);
      for (let t = 0; t < tiers; t++) {
        m4.makeTranslation(-L * 0.3 + (i + 0.5) * cw, deckY + (t + 0.5) * ch, -B * 0.425 + (j + 0.5) * cd);
        if (t >= n) m4.makeScale(0, 0, 0);
        inst.setMatrixAt(k, m4); inst.setColorAt(k, c.set(BOX_COLORS[Math.floor(r() * BOX_COLORS.length)])); k++;
      }
    }
    g.add(inst);
  } else if (kind === 'bulk') {
    g.add(box(L * 0.1, H * 1.5, B * 0.9, C.white, -L * 0.4, deckY, 0));
    for (let i = 0; i < 5; i++) g.add(box(L * 0.1, H * 0.25, B * 0.7, 0x7f8c8d, -L * 0.25 + i * L * 0.13, deckY, 0));
  } else if (kind === 'barge' || kind === 'dredger') {
    // open hopper with a sand load (scaled down while dumping)
    const load = mesh(new THREE.CylinderGeometry(B * 0.3, B * 0.42, 1, 4, 1), mat(p.loadColor ?? C.sand));
    load.rotation.y = Math.PI / 4; load.scale.set(L * 0.85 / B, H * 0.55, 1);
    load.position.set(kind === 'dredger' ? -L * 0.05 : 0, deckY + H * 0.2, 0);
    g.add(load); g.userData.load = load; g.userData.loadH = H * 0.55;
    if (kind === 'dredger') {
      g.add(box(L * 0.12, H * 1.4, B * 0.8, C.white, L * 0.3, deckY, 0)); // bridge forward
      g.add(box(L * 0.05, H * 0.7, B * 0.15, C.yellow, -L * 0.42, deckY, 0));
      // suction drag arm along the side
      const arm = mesh(new THREE.CylinderGeometry(B * 0.04, B * 0.04, L * 0.55, 8), mat(C.orange));
      arm.rotation.z = Math.PI / 2 - 0.35; arm.position.set(-L * 0.12, -draft * 0.6, B * 0.56); g.add(arm);
      // bow coupling + rainbow nozzle
      const noz = mesh(new THREE.CylinderGeometry(B * 0.05, B * 0.07, H * 0.8, 8), mat(C.orange));
      noz.position.set(L * 0.44, deckY + H * 0.4, 0); noz.rotation.z = -0.5; g.add(noz);
      nozzle = new THREE.Vector3(L * 0.47, deckY + H * 0.8, 0);
    }
  } else if (kind === 'tug') {
    g.add(box(L * 0.35, H * 0.9, B * 0.7, C.white, 0, deckY, 0));
    g.add(box(L * 0.08, H * 0.6, B * 0.15, C.yellow, -L * 0.05, deckY + H * 0.9, 0));
  } else if (kind === 'junk') {
    g.add(box(L * 0.25, H * 0.7, B * 0.8, 0x7a4f2a, -L * 0.25, deckY, 0)); // cabin
    const mast = mesh(new THREE.CylinderGeometry(0.06 * B, 0.08 * B, L * 0.6, 6), mat(C.wood));
    mast.position.set(L * 0.05, deckY + L * 0.3, 0); g.add(mast);
    const sail = mesh(new THREE.PlaneGeometry(L * 0.38, L * 0.5), mat(C.sail, { side: THREE.DoubleSide }));
    sail.position.set(L * 0.05, deckY + L * 0.33, 0.02 * B); g.add(sail);
    for (let i = 0; i < 4; i++) g.add(box(L * 0.4, L * 0.012, B * 0.04, C.wood, L * 0.05, deckY + L * (0.13 + i * 0.12), 0.03 * B));
  } else if (kind === 'craneship') {
    // twin-hull heavy-lift ship with a portal gantry (like the Ostrea that set the Oosterschelde piers)
    const legH = H * 3.2;
    for (const s of [-1, 1]) for (const x of [L * 0.15, L * 0.42]) g.add(box(L * 0.05, legH, B * 0.08, C.yellow, x, deckY, s * B * 0.42));
    g.add(box(L * 0.35, H * 0.5, B * 0.95, C.yellow, L * 0.285, deckY + legH, 0));
    g.add(box(L * 0.15, H * 1.0, B * 0.6, C.white, -L * 0.35, deckY, 0));
    nozzle = new THREE.Vector3(L * 0.5, deckY + legH, 0);
  }
  return { g, draft, nozzle, deckY };
}

const pathPoint = (path, f) => {
  const segs = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push(l); total += l; }
  let d = THREE.MathUtils.clamp(f, 0, 1) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const a = path[i], b = path[i + 1], k = segs[i] ? Math.min(1, d / segs[i]) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, heading: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
    }
    d -= segs[i];
  }
};

export default function ship(p) {
  const kind = p.kind || 'cargo';
  const L = p.length ?? { cargo: 200, bulk: 180, barge: 60, dredger: 140, tug: 30, junk: 18, craneship: 90 }[kind];
  const B = p.beam ?? L * { cargo: 0.15, bulk: 0.16, barge: 0.25, dredger: 0.2, tug: 0.33, junk: 0.25, craneship: 0.55 }[kind];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const { g, draft, nozzle } = buildShip(kind, L, B, p);
  body.add(g);

  // wake: pale wedge trailing the stern while moving
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: WATER.foam, transparent: true, opacity: 0.45, depthWrite: false }));
  wake.rotation.x = -Math.PI / 2; wake.scale.set(L * 0.9, B * 1.4, 1); wake.position.set(-L * 0.9, draft * 0.02 + 0.15, 0);
  wake.visible = false; g.add(wake);

  // spray arc (instanced blobs along a parabola from the nozzle to the target)
  const N = 60;
  const spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(p.sprayColor ?? 0xe9c98a), N);
  spray.frustumCulled = false; spray.visible = false; group.add(spray);
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  const r = rng(p.seed ?? 9);
  const jit = Array.from({ length: N }, () => [r(), r(), r()]);

  const inRange = (w, pr) => w && pr >= w[0] && pr <= w[1];
  const api = {
    group,
    update(ctx) {
      setWaterTime(ctx.t);
      let x = 0, z = 0, heading = 0, y = p.level ?? 0, moving = false, visible = true;
      if (p.slot != null && ctx.building?.shipAt) {
        const s = ctx.building.shipAt(ctx.progress, p.slot);
        if (!s) visible = false; else ({ x, z, heading } = s), y = s.y ?? y, moving = !!s.moving;
      } else if (p.path) {
        const mv = p.move || { by: 'progress', range: [0, 1] };
        const key = mv.by === 'time' ? ctx.t : ctx.progress;
        let f = (key - mv.range[0]) / (mv.range[1] - mv.range[0]);
        if (mv.loop) f = ((f % 1) + 1) % 1;
        moving = f > 0 && f < 1;
        ({ x, z, heading } = pathPoint(p.path, f));
        if (p.reverse) heading += Math.PI;
      }
      if (p.ride && ctx.building?.waterAt) {
        const gx = x + group.position.x, gz = z + group.position.z;
        const wl = ctx.building.waterAt(gx, gz);
        if (wl != null) y = wl - group.position.y; else visible = false;
      }
      if (p.visibleWhen) visible = visible && inRange(p.visibleWhen, ctx.progress);
      body.visible = visible;
      body.position.set(x, y, z);
      body.rotation.y = heading;
      wake.visible = moving && visible;
      // load: full until dumping/spraying window, then shrinks
      const load = g.userData.load;
      const w = p.dump || p.spray?.when;
      if (load) {
        const f = w ? THREE.MathUtils.clamp((ctx.progress - w[0]) / (w[1] - w[0]), 0, 1) : 0;
        const cyc = p.cycle ? 1 - Math.abs(((ctx.t / p.cycle) % 1) * 2 - 1) : 1 - f;
        load.visible = cyc > 0.05;
        load.scale.y = Math.max(0.05, cyc) * g.userData.loadH;
      }
      // spray / rainbow
      const on = visible && p.spray && (!p.spray.when || inRange(p.spray.when, ctx.progress));
      spray.visible = !!on;
      if (on) {
        group.updateMatrixWorld(true);
        const a = nozzle.clone().applyMatrix4(g.matrixWorld);
        group.worldToLocal(a);
        let b = p.spray.to === 'frontier' ? ctx.building.frontier(ctx.progress) : new THREE.Vector3(...(p.spray.to || [L * 1.6, 0, 0]));
        if (p.spray.rel) b = group.worldToLocal(b.clone().applyMatrix4(g.matrixWorld));
        else if (p.spray.to === 'frontier' || p.spray.world) b = group.worldToLocal(b.clone());
        const span = a.distanceTo(b), lift = p.spray.lift ?? span * 0.35, size = p.spray.size ?? B * 0.1;
        for (let i = 0; i < N; i++) {
          const f = ((i / N) + ctx.t * 0.35 + jit[i][0] * 0.02) % 1;
          v.lerpVectors(a, b, f);
          v.y += 4 * lift * f * (1 - f);
          v.x += (jit[i][1] - 0.5) * size * 3 * f; v.z += (jit[i][2] - 0.5) * size * 3 * f;
          const sz = size * (0.6 + f * 1.4);
          m4.compose(v, q, s3.set(sz, sz, sz));
          spray.setMatrixAt(i, m4);
        }
        spray.instanceMatrix.needsUpdate = true;
      }
    },
    anchor(i) {
      group.updateMatrixWorld(true);
      const local = i === 1 ? nozzle.clone() : new THREE.Vector3(0, L * 0.12, 0);
      return local.applyMatrix4(g.matrixWorld);
    },
  };
  return api;
}
