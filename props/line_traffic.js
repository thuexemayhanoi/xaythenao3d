// Vehicles running along a bridge deck or a line route once it is open (progress >= showFrom).
// Cars follow building.roadway {x0, x1, y(x)}; trains follow building.track {x0, x1, y(x), z: [..]} (or roadway).
// Motion uses ctx.t (seconds from the episode start) so it is continuous across shots and repeatable.
// { "id": "traffic", "type": "line_traffic", "kind": "cars|shinkansen|hsr|old", "lanes": [-5, -1.7, 1.7, 5],
//   "perLane": 12, "speed": 22, "showFrom": 0.99, "cars": 8, "track": 0 }
import * as THREE from 'three';
import { rng } from '../kit/noise.js';
import { trainNoseGeo } from '../kit/train_nose.js';

const CAR_COLORS = [0xf3f0e6, 0xd8382b, 0x2f7fd6, 0x2b2f36, 0xf2b705, 0x9aa3ad, 0x1d8f6a, 0xffffff, 0xe56b1f];

export default function lineTraffic(p) {
  const b = p.building, rand = rng(p.seed ?? 21);
  const group = new THREE.Group();
  const kind = p.kind ?? 'cars';
  const road = kind === 'cars' ? b.roadway : (b.track ?? b.roadway);
  const x0 = road.x0 + (p.margin ?? 10), x1 = road.x1 - (p.margin ?? 10), Lr = x1 - x0;
  const yAt = typeof road.y === 'function' ? road.y : () => road.y;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  // slope of the route under a vehicle of length l, as a rotation applied on top of its heading
  const qz = new THREE.Quaternion(), qo = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const pitch = (x, l, head) => { const h = l / 2; return qo.copy(qz.setFromAxisAngle(Z, Math.atan((yAt(Math.min(x1, x + h)) - yAt(Math.max(x0, x - h))) / l))).multiply(head); };
  let update, anchorFn = null;

  if (kind === 'cars') {
    const lanes = p.lanes ?? [-1.8, 1.8], per = p.perLane ?? 10;
    const list = [];
    lanes.forEach((z, li) => {
      for (let i = 0; i < per; i++) {
        const big = rand() < (p.trucks ?? 0.18);
        list.push({ z, dir: z < 0 ? 1 : -1, off: (i + rand() * 0.6) / per * Lr, v: (p.speed ?? 20) * (big ? 0.8 : 1) * (0.9 + rand() * 0.2), big,
          color: big ? [0xf28c28, 0x2f7fd6, 0xe9e5da][i % 3] : CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)], bike: !big && rand() < (p.bikes ?? 0) });
      }
    });
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), list.length);
    const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9fd4f2, roughness: 0.2 }), list.length);
    const c = new THREE.Color();
    list.forEach((it, i) => body.setColorAt(i, c.set(it.color)));
    body.castShadow = true;
    group.add(body, cab);
    update = ctx => {
      const on = ctx.progress >= (p.showFrom ?? 0.99);
      group.visible = group.visible && on;
      if (!on) return;
      list.forEach((it, i) => {
        const d = (it.off + it.v * ctx.t) % Lr, x = it.dir > 0 ? x0 + d : x1 - d, y = yAt(x);
        const [L, H, W] = it.bike ? [1.9, 1.3, 0.7] : it.big ? [11, 3.4, 2.5] : [4.4, 1.3, 1.85];
        body.setMatrixAt(i, m4.compose(v3.set(x, y + 0.45 + H / 2, it.z), pitch(x, L, it.dir > 0 ? q : qr), s3.set(L, H, W)));
        const cl = it.bike ? 0 : it.big ? 2.2 : 2.2;
        cab.setMatrixAt(i, m4.compose(v3.set(x + (it.big ? it.dir * (L / 2 - 1.2) : 0), y + 0.45 + H + 0.35, it.z), pitch(x, L, it.dir > 0 ? q : qr), s3.set(cl, it.bike ? 0.01 : 0.8, W * 0.9)));
      });
      body.instanceMatrix.needsUpdate = cab.instanceMatrix.needsUpdate = true;
    };
  } else {
    // trains: one consist per track
    const look = {
      shinkansen: { body: 0xf6f7f8, stripe: 0x1f4fa8, nose: 16, len: 25, h: 3.6, w: 3.38 },
      hsr: { body: 0xf3f4f6, stripe: 0xd8382b, nose: 13, len: 25, h: 3.9, w: 3.3 },
      old: { body: 0x2f5d3a, stripe: 0x7a4a2a, nose: 0, len: 18, h: 3.6, w: 2.9 },
      steam: { body: 0x5a3a2a, stripe: 0x2b2f36, nose: 0, len: 14, h: 3.4, w: 2.8, steam: true },
      vn: { body: 0x2f5fb0, stripe: 0xd8382b, nose: 0, len: 19, h: 3.7, w: 2.9 },
    }[kind];
    const nCars = p.cars ?? 8, tracks = road.z ?? [p.track ?? 0];
    const trains = tracks.map((z, ti) => ({ z, dir: ti % 2 ? -1 : 1, off: ti * Lr * 0.45 }));
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.35 }), nCars * trains.length);
    const stripe = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: look.stripe, roughness: 0.4 }), nCars * trains.length);
    const win = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x24303c, roughness: 0.2 }), nCars * trains.length);
    const nose = new THREE.InstancedMesh(trainNoseGeo(), new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.3, vertexColors: true, side: THREE.DoubleSide }), trains.length * 2);
    const chim = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x1b1d21 }), trains.length);
    const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 1, transparent: true, opacity: 0.8 }), trains.length * 5);
    group.add(chim, puff);
    const pant = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x3a3f46 }), trains.length);
    body.castShadow = nose.castShadow = true;
    group.add(body, stripe, win, nose, pant);
    const last = new THREE.Vector3(), lastMid = new THREE.Vector3();
    anchorFn = i => (i === 1 ? last.clone() : lastMid.clone());
    const speed = p.speed ?? 80, period = Lr + nCars * look.len + 400;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    update = ctx => {
      const on = ctx.progress >= (p.showFrom ?? 0.99);
      group.visible = group.visible && on;
      if (!on) return;
      trains.forEach((tr, ti) => {
        // sync 'shot': the first train crosses the frame during each shot (for close tracking shots of the train)
        const head = p.sync === 'shot' && ti === 0 ? Lr * ((p.syncFrom ?? 0.12) + 0.45 * ctx.u) + nCars * look.len * 0.5 : ((tr.off + speed * ctx.t) % period) - 200;
        if (ti === 0) { const xh = tr.dir > 0 ? x0 + head : x1 - head; last.set(xh, yAt(xh) + look.h * 0.6, tr.z); lastMid.set(xh - tr.dir * nCars * look.len * 0.35, yAt(xh) + look.h * 0.6, tr.z); }
        for (let k = 0; k < nCars; k++) {
          const d = head - k * (look.len + 0.6), x = tr.dir > 0 ? x0 + d : x1 - d, i = ti * nCars + k;
          const inside = x > x0 - 2 && x < x1 + 2;
          if (!inside) { body.setMatrixAt(i, zero); stripe.setMatrixAt(i, zero); win.setMatrixAt(i, zero); continue; }
          const L = look.len - (look.nose && (k === 0 || k === nCars - 1) ? look.nose * 0.55 : 0);
          const xc = x - tr.dir * (k === 0 && look.nose ? look.nose * 0.275 : 0) + (k === nCars - 1 && look.nose ? tr.dir * look.nose * 0.275 : 0);
          const y = yAt(xc) + (p.lift ?? 1.1), qc = pitch(xc, L, q);
          body.setMatrixAt(i, m4.compose(v3.set(xc, y + look.h / 2, tr.z), qc, s3.set(L, look.h, look.w)));
          stripe.setMatrixAt(i, m4.compose(v3.set(xc, y + look.h * 0.42, tr.z), qc, s3.set(L + 0.02, 0.35, look.w + 0.04)));
          win.setMatrixAt(i, m4.compose(v3.set(xc, y + look.h * 0.68, tr.z), qc, s3.set(L * 0.86, 0.6, look.w + 0.03)));
        }
        // noses at both ends
        for (const e of [0, 1]) {
          const k = e ? nCars - 1 : 0, d = head - k * (look.len + 0.6) + (e ? -look.len / 2 : look.len / 2);
          const x = tr.dir > 0 ? x0 + d : x1 - d, inside = look.nose && x > x0 && x < x1;
          const facing = (e === 0) === (tr.dir > 0) ? q : qr;
          const xn = x - (e === 0 ? 1 : -1) * tr.dir * look.nose * 0.55;
          nose.setMatrixAt(ti * 2 + e, inside ? m4.compose(v3.set(xn, yAt(xn) + (p.lift ?? 1.1), tr.z), pitch(xn, 6, facing), s3.set(look.nose * 0.55, look.h, look.w)) : zero);
        }
        { // steam locomotive: chimney and a trail of smoke puffs
          const xh = tr.dir > 0 ? x0 + head - look.len * 0.25 : x1 - head + look.len * 0.25, on = look.steam && xh > x0 && xh < x1;
          chim.setMatrixAt(ti, on ? m4.compose(v3.set(xh, yAt(xh) + (p.lift ?? 1.1) + look.h + 1, tr.z), q, s3.set(1, 1, 1)) : zero);
          for (let j = 0; j < 5; j++) {
            const xs = xh - tr.dir * j * 4, r = 1 + j * 0.6;
            puff.setMatrixAt(ti * 5 + j, on && xs > x0 ? m4.compose(v3.set(xs, yAt(xh) + look.h + 3 + j * 1.2, tr.z), q, s3.set(r, r * 0.8, r)) : zero);
          }
        }
        const xp = tr.dir > 0 ? x0 + head - look.len * 1.5 : x1 - head + look.len * 1.5;
        pant.setMatrixAt(ti, xp > x0 && xp < x1 && !['old', 'steam', 'vn'].includes(kind) ? m4.compose(v3.set(xp, yAt(xp) + (p.lift ?? 1.1) + look.h + 0.5, tr.z), q, s3.set(3, 0.3, 0.4)) : zero);
      });
      for (const m of [body, stripe, win, nose, pant, chim, puff]) m.instanceMatrix.needsUpdate = true;
    };
  }
  return {
    group, update,
    // anchor 0: middle of the route; for trains 1 = nose of the first train, 2 = its middle (as of the last update)
    anchor: i => { if (i && anchorFn) return anchorFn(i); const x = (x0 + x1) / 2; return new THREE.Vector3(x, yAt(x) + 2, 0); },
  };
}
