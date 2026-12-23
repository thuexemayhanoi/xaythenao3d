// Open sea world around a tunnel block (builder "tunnel"), real size (m). The block itself stays the builder's;
// this prop fills everything around it so no sky shows under or beside the cut model:
//   - layered ground masses on all four sides of the block, down to `deep`, cut by the builder's section plane
//     (building.clipPlanes), so a lengthwise or cross cut shows one continuous wall of layers;
//   - sea water from the bed up to the surface, a far horizon, two coasts and a few ships.
//   { "type": "bridge_strait", "layers": [[color, bottom], ...], "far": 5000, "deep": -700,
//     "coastL": { "x": -2600, "kind": "cliff", "height": 60 }, "coastR": { "x": 2600, "kind": "beach" },
//     "ships": 5, "sea": 0, "town": "left" }
// layers: top-down; bottom is an absolute height, or { "below": n } = n metres under the sea bed.
// coast kinds: cliff (white chalk cliff, green downs on top), beach (sand strip, low dunes, port blocks), city.
// anchor(0) = left coast top, anchor(1) = right coast top, anchor(2..) = ships.
import * as THREE from 'three';

export default function bridgeStrait(p) {
  const B = p.building || {}, clip = B.clipPlanes || [];
  const L = B.L ?? 1000, D = B.D ?? 140, far = p.far ?? 5000, deep = p.deep ?? ((B.bottom ?? -200) - 90), sea = p.sea ?? 0, bot = B.bottom ?? -200;
  const surf = x => (B.surfaceAt ? B.surfaceAt(THREE.MathUtils.clamp(x, -L / 2, L / 2)) : -40);
  const cache = new Map();
  const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide, clippingPlanes: clip, clipShadows: true, ...o })); return cache.get(k); };
  const group = new THREE.Group(), geo = new THREE.BoxGeometry(1, 1, 1);
  const box = (m, x0, x1, y0, y1, z0, z1, shadow = true) => {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return null;
    const o = new THREE.Mesh(geo, m); o.scale.set(x1 - x0, y1 - y0, z1 - z0); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    o.castShadow = false; o.receiveShadow = shadow; group.add(o); return o;
  };
  const layers = p.layers || [[0xc9b38a, { below: 3 }], [0xe9e1c8, -80], [0x7fb6d6, -113], [0x5d6a80, -140], [0x7e7590, -170]];
  const water = M(0x2f7fae, { transparent: true, opacity: 0.85, roughness: 0.15, depthWrite: false });
  // a column of ground + water over the rectangle [x0,x1]x[z0,z1], bed height `top`
  const column = (x0, x1, z0, z1, top) => {
    let y = top;
    layers.forEach(([c, b], i) => {
      let yb = typeof b === 'object' ? top - b.below : b;
      if (i === layers.length - 1) yb = deep;
      yb = Math.min(yb, y - 0.5);
      box(M(c), x0, x1, yb, y, z0, z1); y = yb;
    });
    if (y > deep) box(M(layers[layers.length - 1][0]), x0, x1, deep, y, z0, z1);
  };
  // under the block, and a floor at the very bottom (seen when looking down into the cut-away half)
  box(M(layers[layers.length - 1][0]), -L / 2, L / 2, deep, bot, -D / 2, D / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(far * 2, far * 2), new THREE.MeshStandardMaterial({ color: 0x3f3a4a, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = deep - 0.3; group.add(floor);
  // one water body per side (its lower part sits hidden inside the ground)
  let bedMin = 0; for (let i = 0; i <= 40; i++) bedMin = Math.min(bedMin, surf(-L / 2 + L * i / 40));
  if (!p.dry) for (const [x0, x1, z0, z1] of [[-far, -L / 2, -far, far], [L / 2, far, -far, far], [-L / 2, L / 2, -far, -D / 2], [-L / 2, L / 2, D / 2, far]]) {
    const w = box(water, x0, x1, bedMin - 1, sea, z0, z1, false); w.renderOrder = 2;
  }
  // dry mode with a town around the block: street grid and blocks of buildings
  if (p.city) {
    const c = p.city, R = c.radius ?? 1400, gap = c.margin ?? 30, cell = c.cell ?? 110, hs = c.heights ?? [12, 70];
    const cols = c.colors ?? [0xb9a48c, 0x9c6b4e, 0xd8cfc0, 0x7f8c99, 0xc9b79a, 0x6e5a4a, 0xa9b4bd];
    for (let gx = -R; gx < R; gx += cell) for (let gz = -R; gz < R; gz += cell) {
      const cx = gx + cell / 2, cz = gz + cell / 2;
      if (Math.abs(cx) < L / 2 + gap + cell / 2 && Math.abs(cz) < D / 2 + gap + cell / 2) continue;
      if (Math.hypot(cx, cz) > R) continue;
      const top = surf(cx) + 0.05;
      box(M(0x56585c), gx, gx + cell, top, top + 0.1, gz, gz + 14, false);               // street
      box(M(0x56585c), gx, gx + 14, top, top + 0.1, gz, gz + cell, false);
      const k = Math.abs(Math.round(cx * 7 + cz * 13)) % 97;
      const n = 2 + (k % 3);
      for (let i = 0; i < n; i++) {
        const w = (cell - 24) / n, x0 = gx + 18 + i * w, h = hs[0] + ((k * (i + 3) * 37) % 100) / 100 * (hs[1] - hs[0]) * (Math.hypot(cx, cz) < R * 0.5 ? 1 : 0.5);
        const b = box(M(cols[(k + i) % cols.length]), x0, x0 + w - 4, top, top + h, gz + 20, gz + cell - 6);
        if (b && h > 25) box(M(0x2f3b48, { roughness: 0.3 }), x0 + 1, x0 + w - 5, top + h * 0.1, top + h - 2, gz + 19.6, gz + 20.2, false); // glass front
      }
    }
  }
  const step = 50;
  column(-far, -L / 2, -far, far, surf(-L / 2));
  column(L / 2, far, -far, far, surf(L / 2));
  for (let x = -L / 2; x < L / 2; x += step) {
    const x1 = Math.min(L / 2, x + step), t = surf((x + x1) / 2);
    column(x, x1, -far, -D / 2, t);
    column(x, x1, D / 2, far, t);
  }
  // coasts
  const coastCaps = [];
  const coast = (c, s) => {
    if (!c) return null;
    const x = c.x, xo = s < 0 ? -far : far, kind = c.kind ?? 'cliff', H = c.height ?? (kind === 'cliff' ? 60 : 8);
    const xa = Math.min(x, xo), xb = Math.max(x, xo);
    if (kind === 'cliff') {
      box(M(0xf1eee4), xa, xb, surf(x) - 5, H, -far, far);                                 // chalk
      coastCaps.push([xa, xb, surf(x) - 5, H, 0xf1eee4], [xa, xb, H, H + 2, 0x6f9a4a]);
      box(M(0x6f9a4a), xa, xb, H, H + 2, -far, far);                                         // downs
      for (let k = 0; k < 14; k++) { const zz = -far * 0.8 + k * far * 0.12, xx = x + s * (80 + (k % 3) * 60); box(M(0xd9cbb5), xx - 12, xx + 12, H + 2, H + 9 + (k % 4) * 3, zz - 9, zz + 9); }
    } else if (kind === 'city') {
      box(M(0x9c9a93), xa, xb, surf(x) - 5, 4, -far, far);                                   // reclaimed quay
      coastCaps.push([xa, xb, surf(x) - 5, 4, 0x9c9a93]);
      for (let k = 0; k < 60; k++) {
        const zz = -far * 0.9 + (k % 20) * far * 0.09, xx = x + s * (40 + Math.floor(k / 20) * 110 + (k % 3) * 25);
        if (k % 4 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 18, 20), M(0xe6e3da)); t.position.set(xx, 13, zz); group.add(t); }
        else box(M([0xb9b4aa, 0x8e98a3, 0xd4cfc4, 0x6f7a86][k % 4]), xx - 18, xx + 18, 4, 14 + (k * 7) % 40, zz - 22, zz + 22);
      }
    } else {
      box(M(0xd9c48f), xa, xb, surf(x) - 5, 3, -far, far);                                   // sand
      coastCaps.push([xa, xb, surf(x) - 5, 3, 0xd9c48f]);
      box(M(0x86a85a), Math.min(x + s * 120, x + s * 900), Math.max(x + s * 120, x + s * 900), 3, H, -far, far);
      for (let k = 0; k < 18; k++) { const zz = -far * 0.85 + k * far * 0.1, xx = x + s * (160 + (k % 4) * 70); box(M([0xe8dcc8, 0xcfc3b0, 0xb7a58e][k % 3]), xx - 14, xx + 14, H, H + 8 + (k % 5) * 4, zz - 12, zz + 12); }
    }
    return new THREE.Vector3(x + s * 60, H, 0);
  };
  const cl = coast(p.coastL, -1), cr = coast(p.coastR, 1);
  // optional low sea bridge along x (z = 0) with an artificial island at its start (e.g. Umihotaru)
  if (p.bridge) {
    const { x0, x1, y = 12, width = 23, span = 80, island } = p.bridge;
    for (let x = x0; x < x1; x += span) {
      box(M(0xd6d3cb), x, Math.min(x + span, x1) + 0.2, y - 3, y, -width / 2, width / 2);
      box(M(0x2f3236), x, Math.min(x + span, x1) + 0.2, y, y + 0.3, -width / 2 + 1, width / 2 - 1);
      for (const zz of [-width / 4, width / 4]) box(M(0xbdb9b0), x - 2, x + 2, surf(x) - 2, y - 3, zz - 2, zz + 2);
    }
    if (island) {
      const [ia, ib] = island, iw = p.bridge.islandWidth ?? 100;
      box(M(0xa7a39a), ia, ib, surf(ia) - 2, 4, -iw / 2, iw / 2); coastCaps.push([ia, ib, surf(ia) - 2, 4, 0xa7a39a]);
      box(M(0xf0eee8), ia + 40, ib - 40, 4, 22, -iw / 3, iw / 3);
      box(M(0x7da6c4), ia + 40, ib - 40, 22, 24, -iw / 3, iw / 3);
    }
  }
  // ships on the strait (behind the cut plane, z < 0)
  const ships = [], rand = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < (p.ships ?? 5); i++) {
    const g = new THREE.Group(), len = 90 + rand() * 140, col = [0x8a2b25, 0x2d4f7c, 0x3b3f46, 0x1e6b52][i % 4];
    const hull = new THREE.Mesh(geo, M(col)); hull.scale.set(len, 10, len * 0.16); hull.position.y = 3; g.add(hull);
    const dk = new THREE.Mesh(geo, M(0x55595f)); dk.scale.set(len * 0.98, 1, len * 0.16); dk.position.y = 8.4; g.add(dk);
    const br = new THREE.Mesh(geo, M(0xf2f2ee)); br.scale.set(len * 0.12, 14, len * 0.15); br.position.set(-len * 0.38, 15, 0); g.add(br);
    for (let k = 0; k < Math.floor(len / 30); k++) { const ct = new THREE.Mesh(geo, M([0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60][(k + i) % 4])); ct.scale.set(22, 7, len * 0.14); ct.position.set(-len * 0.25 + k * 26, 12, 0); g.add(ct); }
    g.userData = { x0: (rand() * 2 - 1) * 2000, z: -(250 + rand() * 1800), v: (rand() < 0.5 ? -1 : 1) * (4 + rand() * 5) };
    g.rotation.y = g.userData.v < 0 ? Math.PI : 0;
    group.add(g); ships.push(g);
  }
  // caps: the section plane cuts the ground masses open; a layered wall closes them right at the plane
  const capMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.15 });
  const capWater = new THREE.MeshStandardMaterial({ color: 0x3d8fbf, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const stack = (g, a0, a1, top, along) => { // layered wall spanning [a0,a1] along `along` ('x' or 'z'), unit thickness
    let y = top;
    layers.forEach(([c, b], i) => {
      let yb = typeof b === 'object' ? top - b.below : b; if (i === layers.length - 1) yb = deep; yb = Math.min(yb, y - 0.5);
      const o = new THREE.Mesh(geo, capMat(c)); o.scale.set(along === 'x' ? a1 - a0 : 0.4, y - yb, along === 'z' ? a1 - a0 : 0.4);
      o.position.set(along === 'x' ? (a0 + a1) / 2 : 0, (y + yb) / 2, along === 'z' ? (a0 + a1) / 2 : 0); g.add(o); y = yb;
    });
    if (p.dry || top >= sea) return;
    const w = new THREE.Mesh(geo, capWater); w.scale.set(along === 'x' ? a1 - a0 : 0.4, sea - top, along === 'z' ? a1 - a0 : 0.4);
    w.position.set(along === 'x' ? (a0 + a1) / 2 : 0, (sea + top) / 2, along === 'z' ? (a0 + a1) / 2 : 0); w.renderOrder = 3; g.add(w);
  };
  const under = (g, a0, a1, along) => { const o = new THREE.Mesh(geo, capMat(layers[layers.length - 1][0])); o.scale.set(along === 'x' ? a1 - a0 : 0.4, bot - deep, along === 'z' ? a1 - a0 : 0.4); o.position.set(along === 'x' ? (a0 + a1) / 2 : 0, (bot + deep) / 2, along === 'z' ? (a0 + a1) / 2 : 0); g.add(o); };
  const capZ = new THREE.Group();
  for (const [xa, xb, ya, yb, c] of coastCaps) { const o = new THREE.Mesh(geo, capMat(c)); o.scale.set(xb - xa, yb - ya, 0.45); o.position.set((xa + xb) / 2, (ya + yb) / 2, 0.05); capZ.add(o); }
  stack(capZ, -far, -L / 2, surf(-L / 2), 'x'); stack(capZ, L / 2, far, surf(L / 2), 'x'); under(capZ, -L / 2, L / 2, 'x'); group.add(capZ);
  const capX = new THREE.Group(); group.add(capX);
  const capXFor = new Map(); // rebuilt only when the cut position changes (bed height depends on x)
  const plane = clip[0];
  return {
    group,
    update({ t = 0 }) {
      capZ.visible = capX.visible = false;
      if (plane && plane.constant < 1e4) {
        const off = plane.constant - 0.01;
        if (plane.normal.z < -0.5 && off < far) { capZ.visible = true; capZ.position.z = off - 0.25; }
        if (plane.normal.x < -0.5 && off > -L / 2 && off < L / 2) {
          const k = Math.round(off);
          if (!capXFor.has(k)) { const g = new THREE.Group(); stack(g, -far, -D / 2, surf(k), 'z'); stack(g, D / 2, far, surf(k), 'z'); under(g, -D / 2, D / 2, 'z'); capXFor.set(k, g); }
          capX.clear(); capX.add(capXFor.get(k)); capX.visible = true; capX.position.x = off - 0.25;
        }
      } for (const g of ships) { const d = g.userData, span = 4400; g.position.set(((d.x0 + d.v * t + span * 10 + span / 2) % span) - span / 2, sea, d.z); } },
    anchor: i => (i === 0 ? cl : i === 1 ? cr : ships[(i - 2) % ships.length]?.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 12, 0))) || new THREE.Vector3(),
  };
}
