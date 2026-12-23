// Hẻm đào xuyên đồi (Culebra / Gaillard Cut của kênh Panama): đồi cắt bậc, máy xúc hơi nước trên các bậc, đường ray và
// đoàn tàu chở đất chạy dọc, sạt lở, và vết đào nông bỏ dở của người Pháp có cây leo phủ.
// { type: 'water_cut', id, pos, rotY, cut: true, length: 900, hill: 64 (m, đỉnh đồi), depth: 46 (m, độ sâu cuối),
//   floor: 90 (m, rộng đáy), benches: 6, keys: [[p, depth], ...] (độ sâu theo tiến độ), slide: [p0, p1], french: [p0, p1] }
// Hẻm chạy dọc trục x của đạo cụ. Neo: "<id>:0" giữa đáy hẻm, ":1" bậc giữa sườn, ":2" đỉnh đồi, ":3" khối sạt, ":4" máy xúc Pháp.
// Có "cut": true thì mặt cắt (trục x) lộ lớp đồi tô màu nhờ kit/section.js.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { addSectionCaps } from '../kit/section.js';
import { rng } from '../kit/noise.js';

const EARTH = 0xb4834f, EARTH2 = 0x9c6c3f, GRASS = 0x5f9e45, RAIL = 0x3a3d42, RUST = 0x8a4b2a, STEAM = 0x2f3a45;
const lerpKeys = (keys, p) => {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) {
    const [a, ya] = keys[i - 1], [b, yb] = keys[i], t = (p - a) / (b - a || 1);
    return ya + (yb - ya) * t * t * (3 - 2 * t);
  }
  return keys[keys.length - 1][1];
};

function shovel(color = STEAM) {
  const g = new THREE.Group();
  const b = (w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); g.add(m); return m; };
  b(6, 1.2, 9, 0x222428, 0, 0.6, 0);            // tracks / bogie
  b(5.5, 4, 7, color, 0, 3.2, -0.5);            // house
  b(1, 3, 1, 0x222428, 0, 6.5, -2.5);           // stack
  const boom = new THREE.Group(); boom.position.set(0, 3, 3); boom.rotation.x = -0.75; g.add(boom);
  const bm = mesh(new THREE.BoxGeometry(0.9, 0.9, 11), mat(color)); bm.position.z = 5.5; boom.add(bm);
  const dip = mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), mat(0x222428)); dip.position.set(0, -1.2, 10.5); boom.add(dip);
  g.userData.boom = boom;
  return g;
}

export default function waterCut(p) {
  const L = p.length ?? 900, H = p.hill ?? 64, D = p.depth ?? 46, W0 = p.floor ?? 90, nb = p.benches ?? 6;
  const Z = p.halfWidth ?? Math.max(600, W0 * 4);
  const keys = p.keys ?? [[0, 0], [0.02, 0.5], [0.1, 6], [0.2, 6], [0.3, D]];
  const group = new THREE.Group(), r = rng(p.seed ?? 12);
  const hillY = z => H * Math.max(0, Math.cos(Math.min(1, Math.abs(z) / Z) * Math.PI / 2)) ** 0.8;
  const bh = D / nb, bw = (p.bench ?? 22);
  // half width of the notch at height y above the current floor yf
  const notchHW = (y, yf) => W0 / 2 + Math.max(0, Math.ceil((y - yf) / bh - 1e-6)) * bw + Math.max(0, (y - yf)) * 0.35;
  const hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), clip = [];
  let hill = null, lastD = -1;
  const caps = [];
  const rebuild = d => {
    if (hill) { group.remove(hill); hill.geometry.dispose(); }
    const yf = H - d, pts = [];
    const N = 160;
    for (let k = 0; k <= N; k++) {
      const z = -Z + (2 * Z) * k / N;
      let y = hillY(z);
      if (d > 0.2) {
        // stepped walls: inside the notch the ground is at the bench level of that width
        const az = Math.abs(z);
        for (let s = 0; s <= nb + 2; s++) {
          const ys = yf + s * bh;
          if (az < notchHW(ys + 0.01, yf)) { y = Math.min(y, ys); break; }
        }
      }
      pts.push(new THREE.Vector2(z, Math.max(0.5, y)));
    }
    const sh = new THREE.Shape([new THREE.Vector2(-Z, -30), ...pts, new THREE.Vector2(Z, -30)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 1 });
    geo.rotateY(Math.PI / 2); // shape x(=z) -> -z ... extrude -> +x
    geo.translate(-L / 2, 0, 0);
    { // green where the hill is untouched, earth in the cut, lighter on bench tops
      const pa = geo.attributes.position, nrm = (geo.computeVertexNormals(), geo.attributes.normal), col = new Float32Array(pa.count * 3), cc = new THREE.Color();
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i), z = pa.getZ(i), top = hillY(-z);
        if (y >= top - 0.6 && nrm.getY(i) > 0.3) cc.set(GRASS); else if (nrm.getY(i) > 0.8) cc.set(0xcfa66a); else cc.set(EARTH);
        col.set([cc.r, cc.g, cc.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    hill = mesh(geo, hillMat);
    group.add(hill);
    addSectionCaps(hill, clip, { color: 0xffa04a });
    lastD = d;
  };
  // grass cap on the untouched hill top (thin, shown as colour by a second slightly larger mesh would be costly: use vertex-free trick)
  const grass = mesh(new THREE.PlaneGeometry(L, 2 * Z, 1, 1), mat(GRASS)); grass.rotation.x = -Math.PI / 2; grass.position.y = -29; group.add(grass);
  // trees on the slopes (outside the final notch)
  const tg = new THREE.ConeGeometry(1, 1, 6); tg.translate(0, 0.5, 0);
  const trees = new THREE.InstancedMesh(tg, mat(0x3b7a35), 500), m4 = new THREE.Matrix4();
  let tk = 0;
  for (let i = 0; i < 2000 && tk < 500; i++) {
    const z = (r() * 2 - 1) * Z, x = (r() - 0.5) * L;
    if (Math.abs(z) < notchHW(H, H - D) + 15) continue;
    const h = 9 + r() * 8; m4.makeScale(h * 0.4, h, h * 0.4); m4.setPosition(x, hillY(z) - 0.5, z); trees.setMatrixAt(tk++, m4);
  }
  trees.count = tk; trees.castShadow = true; group.add(trees);
  // rails on every bench + floor, trains, shovels
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(RAIL), (nb + 1) * 2);
  rails.castShadow = false; group.add(rails);
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x6b4a2f), 60), loads = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(EARTH2), 60);
  const locos = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x1f2328), 6);
  cars.castShadow = loads.castShadow = locos.castShadow = true; group.add(cars, loads, locos);
  const shovels = Array.from({ length: p.shovels ?? 8 }, () => { const s = shovel(); group.add(s); return s; });
  const french = Array.from({ length: 3 }, () => { const s = shovel(RUST); s.scale.multiplyScalar(1.4); group.add(s); return s; });
  const vines = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(0x4f8f3a), 60); vines.castShadow = true;
  group.add(vines);
  const vr = Array.from({ length: 60 }, () => [r(), r(), r()]);
  // slide: many rocks and clods tumbling from one wall onto the floor, over a low spreading mound
  const NS = 70, slide = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(EARTH2), NS); slide.castShadow = true; group.add(slide);
  const slideMound = mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(EARTH2)); group.add(slideMound);
  const sr = Array.from({ length: NS }, () => [r(), r(), r(), r()]);
  // French era camp: wooden huts with rusty roofs, a derelict flatcar on a short track
  const huts = new THREE.Group(); group.add(huts);
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Group(); h.position.set(-L * 0.2 + [-24, -8, 10, 26][i], 0, [12, 18, 14, 10][i]); h.rotation.y = i * 0.3; huts.add(h);
    const w = mesh(new THREE.BoxGeometry(10, 4, 7), mat(0x8a6a44)); w.position.y = 2; h.add(w);
    const roof = mesh(new THREE.BoxGeometry(11, 0.4, 8.4), mat(RUST)); roof.position.y = 4.4; roof.rotation.z = 0.12; h.add(roof);
    const door = mesh(new THREE.BoxGeometry(1.6, 2.6, 0.2), mat(0x3a2a1a)); door.position.set(0, 1.3, 3.6); h.add(door);
  }
  const fc = mesh(new THREE.BoxGeometry(9, 1.4, 3.2), mat(RUST)); fc.position.set(-L * 0.2 + 40, 1.2, -26); fc.rotation.z = 0.15; huts.add(fc);
  const tr = mesh(new THREE.BoxGeometry(40, 0.3, 2), mat(0x4a3a2a)); tr.position.set(-L * 0.2 + 40, 0.15, -26); huts.add(tr);
  // measuring rod (64 m, red/white)
  const rod = new THREE.Group();
  for (let i = 0; i < 8; i++) { const m = mesh(new THREE.BoxGeometry(1.6, H / 8, 1.6), mat(i % 2 ? 0xffffff : 0xe8473d)); m.position.y = H / 16 + i * H / 8; rod.add(m); }
  rod.position.set(p.rodX ?? -6, 0, p.rodZ ?? 0); group.add(rod);
  const benchY = (d, s) => H - d + s * bh, benchZ = (d, s) => notchHW(benchY(d, s) - 0.01, H - d) - bw * 0.5;
  let dNow = 0;
  const locoPos = new THREE.Vector3();
  const api = {
    group,
    update(ctx) {
      const d = lerpKeys(keys, ctx.progress);
      dNow = d;
      const dq = Math.round(d * 2) / 2;
      if (dq !== lastD) rebuild(dq);
      const us = ctx.progress >= (p.usFrom ?? 0.2);
      // rails & trains on visible benches (US era only)
      const steps = Math.max(0, Math.min(nb, Math.floor(d / bh)));
      let k = 0;
      for (let s = 0; s <= nb; s++) for (const side of [-1, 1]) {
        const on = us && s <= steps && (s > 0 || side > 0);
        m4.makeScale(on ? L : 0, on ? 0.4 : 0, on ? 2.2 : 0); m4.setPosition(0, benchY(dq, s) + 0.2, side * (s === 0 ? W0 * 0.25 : benchZ(dq, s)));
        rails.setMatrixAt(k++, m4);
      }
      rails.instanceMatrix.needsUpdate = true;
      let c = 0;
      for (let tI = 0; tI < 6; tI++) {
        const s = tI % Math.max(1, steps + 1), side = tI % 2 ? 1 : -1, on = us && steps > 0;
        const zz = side * (s === 0 ? W0 * 0.25 : benchZ(dq, s)), yy = benchY(dq, s) + 0.4;
        const x0 = ((ctx.t * (6 + tI) + tI * 170) % (L * 1.2)) - L * 0.6;
        m4.makeScale(on ? 9 : 0, on ? 4 : 0, on ? 3.4 : 0); m4.setPosition(x0, yy + 2, zz); locos.setMatrixAt(tI, m4);
        if (tI === 1) locoPos.set(Math.max(-L * 0.4, Math.min(L * 0.4, x0)), yy + 3, zz);
        for (let j = 0; j < 8; j++) {
          const xx = x0 - 9 - j * 9.5, vis = on && Math.abs(xx) < L / 2;
          m4.makeScale(vis ? 8.5 : 0, vis ? 2 : 0, vis ? 3.2 : 0); m4.setPosition(xx, yy + 1.4, zz); cars.setMatrixAt(c, m4);
          m4.makeScale(vis ? 7.5 : 0, vis ? 1.4 : 0, vis ? 2.6 : 0); m4.setPosition(xx, yy + 3, zz); loads.setMatrixAt(c, m4); c++;
        }
      }
      for (const im of [cars, loads, locos]) im.instanceMatrix.needsUpdate = true;
      shovels.forEach((sv, i) => {
        const s = i % Math.max(1, steps + 1), side = i % 2 ? 1 : -1;
        sv.visible = us && d > 3;
        sv.position.set(-L * 0.35 + (i / shovels.length) * L * 0.75, benchY(dq, s), side * ((s === 0 ? W0 * 0.1 : benchZ(dq, s)) + 6));
        sv.rotation.y = side > 0 ? Math.PI : 0;
        sv.userData.boom.rotation.x = -0.75 + 0.25 * Math.sin(ctx.t * 0.9 + i);
      });
      const fw = p.french ?? [0, 0.2];
      const fv = ctx.progress >= fw[0] && ctx.progress < fw[1];
      french.forEach((sv, i) => { sv.visible = fv; sv.position.set(-L * 0.2 + [0, 40, -45][i], Math.max(0.5, H - Math.min(d, 6)), [-6, -24, -18][i]); sv.rotation.set(0.06 * (i - 1), i * 1.1, 0.08); });
      huts.visible = fv; huts.position.y = Math.max(0.5, H - Math.min(d, 6));
      const vg = THREE.MathUtils.clamp((ctx.progress - 0.1) / 0.1, 0, 1) * (fv ? 1 : 0);
      for (let i = 0; i < 60; i++) {
        const sz = vg * (1.5 + vr[i][2] * 2.5), onHut = i % 4 === 3, sv = onHut ? null : french[i % 3];
        const bx0 = onHut ? huts.children[i % 4].position : sv.position, by0 = onHut ? huts.position.y : sv.position.y;
        m4.makeScale(sz, sz, sz); m4.setPosition(bx0.x + (vr[i][0] - 0.5) * 12, by0 + vr[i][1] * 6, bx0.z + (vr[i][2] - 0.5) * 12); vines.setMatrixAt(i, m4);
      }
      vines.instanceMatrix.needsUpdate = true; vines.visible = vg > 0.01;
      const sw = p.slide ?? [0.26, 0.3], sg = THREE.MathUtils.clamp((ctx.progress - sw[0]) / (sw[1] - sw[0]), 0, 1);
      const son = sg > 0.02 && d > 10; slide.visible = slideMound.visible = son;
      const wallZ = notchHW(H - d * 0.4, H - d), floorY = H - d;
      for (let i = 0; i < NS; i++) {
        const [a, b, c, e] = sr[i], f = THREE.MathUtils.clamp(sg * 1.6 - a * 0.6, 0, 1), sz = 2 + c * 5;
        const z = wallZ - f * (wallZ - W0 * 0.1 - b * 30), y = floorY + (d * (0.25 + 0.5 * e)) * (1 - f) ** 2 + sz * 0.5;
        m4.makeRotationFromEuler(new THREE.Euler(f * 4 + a * 6, b * 6, f * 3)); m4.scale(new THREE.Vector3(sz, sz * 0.8, sz)); m4.setPosition(L * 0.1 + (a - 0.5) * 150, y, z); slide.setMatrixAt(i, m4);
      }
      slide.instanceMatrix.needsUpdate = true;
      slideMound.scale.set(90, Math.max(0.5, d * 0.22 * sg), Math.max(1, 40 * sg)); slideMound.position.set(L * 0.1, floorY, W0 * 0.45 + 20 - 20 * sg);
      rod.visible = !!p.rod;
    },
    anchor(i) {
      group.updateMatrixWorld(true);
      const v = [new THREE.Vector3(0, H - dNow + 2, 0), new THREE.Vector3(0, H - dNow * 0.5, notchHW(H - dNow * 0.5, H - dNow)),
        new THREE.Vector3(0, H + 2, 0), new THREE.Vector3(L * 0.1, H - dNow * 0.8, W0 * 0.3), new THREE.Vector3(-L * 0.2, H, 0), locoPos.clone()][i] || new THREE.Vector3();
      return group.localToWorld(v);
    },
  };
  rebuild(0);
  return api;
}
