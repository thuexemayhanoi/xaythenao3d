// Cross-section model of an immersed tunnel, real size (m). The cut face looks toward -x (place the camera
// at smaller x and look +x); the model runs `depth` metres along +x behind the face.
//   { "type": "bridge_tunnelcut", "pos": [x, 0, z], "bed": -14, "width": 37.95, "height": 11.4,
//     "mode": "done" | "sink" | "trench", "sea": 0, "span": 170, "depth": 40 }
// done   : tube in the dredged trench, sand backfill on the sides, rock cover on top, cars driving in both bores
// sink   : trench open, the element hangs from a pontoon on the surface and is lowered as the shot plays (u)
// trench : trench only, dredger bucket over it
// Layers under the bed: silt, soft clay, sand, stiff clay. Sea water (see-through) from the bed up to `sea`.
// pos y is ignored for depths: bed/sea are absolute heights. anchor(0) = tube centre, anchor(1) = sea surface.
import * as THREE from 'three';

// the cut face is often turned away from the sun: a little self-light keeps the layers readable
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: c, emissiveIntensity: 0.45, ...o });

function prism(pts, depth, mat) { // polygon in (z, y), extruded along +x from 0 to depth
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  // ExtrudeGeometry extrudes along +z: turn it so the extrusion runs along +x and shape x stays world z
  const m = new THREE.Mesh(g, mat); m.rotation.y = Math.PI / 2; m.scale.x = -1;
  m.castShadow = m.receiveShadow = true; return m;
}
const boxAt = (g, mat, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };

export default function bridgeTunnelcut(p) {
  const group = new THREE.Group(), inner = new THREE.Group(); group.add(inner);
  const mode = p.mode ?? 'done', D = p.depth ?? 40, half = (p.span ?? 170) / 2;
  const tW = p.width ?? 37.95, tH = p.height ?? 11.4, bed = p.bed ?? -14, sea = p.sea ?? 0;
  const baseY = p.pos?.[1] ?? 0; inner.position.y = -baseY; // work in absolute heights
  const yTopTube = bed - 1.5, yBot = yTopTube - tH, yTrB = yBot - 1.2;   // trench floor under a gravel bed
  const hwB = tW / 2 + 5, slope = 2.2, hw = y => hwB + (y - yTrB) * slope;  // trench half width at height y
  const layers = [[3, 0x9c8a63, 'bùn'], [11, 0x5e4632, 'sét yếu'], [9, 0xc2a46a, 'cát'], [26, 0x7d6f5c, 'sét cứng']];
  let yt = bed;
  for (const [t, c] of layers) {
    const yb = yt - t, mat = M(c, { roughness: 1 });
    if (yt <= yTrB) inner.add(prism([[-half, yb], [half, yb], [half, yt], [-half, yt]], D, mat));
    else if (yb < yTrB) inner.add(prism([[-half, yb], [half, yb], [half, yt], [hw(yt), yt], [hwB, yTrB], [-hwB, yTrB], [-hw(yt), yt], [-half, yt]], D, mat));
    else for (const s of [-1, 1]) inner.add(prism(s > 0 ? [[hw(yb), yb], [half, yb], [half, yt], [hw(yt), yt]] : [[-half, yb], [-hw(yb), yb], [-hw(yt), yt], [-half, yt]], D, mat));
    yt = yb;
  }
  const bottom = yt;
  // gravel bed in the trench floor
  inner.add(prism([[-hwB, yTrB], [hwB, yTrB], [hw(yBot), yBot], [-hw(yBot), yBot]], D, M(0x9a9590, { roughness: 1 })));
  // the tube: outer box with two road bores and a small middle gallery
  const tube = new THREE.Group(), tm = M(0xd9d3c6, { roughness: 0.6 }), dark = M(0x2b2e33), road = M(0x3a3d42), lamp = M(0xfff2c0, { emissive: 0xffe9a8, emissiveIntensity: 1.2 });
  const wall = 1.3, slab = 1.5, gal = 3.2, boreW = (tW - 2 * wall - gal - 2 * 0.8) / 2;
  boxAt(tube, tm, D, slab, tW, D / 2, -slab / 2, 0);                       // roof
  boxAt(tube, tm, D, slab, tW, D / 2, -tH + slab / 2, 0);                  // floor
  for (const s of [-1, 1]) {
    boxAt(tube, tm, D, tH - 2 * slab, wall, D / 2, -tH / 2, s * (tW / 2 - wall / 2));          // outer walls
    boxAt(tube, tm, D, tH - 2 * slab, 0.8, D / 2, -tH / 2, s * (gal / 2 + 0.4));               // gallery walls
    const zc = s * (gal / 2 + 0.8 + boreW / 2);
    boxAt(tube, road, D, 0.25, boreW, D / 2, -tH + slab + 0.12, zc);                           // carriageway
    boxAt(tube, dark, 0.3, tH - 2 * slab, boreW, D, -tH / 2, zc);                              // back of the bore
    for (const dz of [-boreW / 3, boreW / 3]) boxAt(tube, lamp, D, 0.2, 0.5, D / 2, -slab - 0.15, zc + dz);
    for (let k = 1; k < 3; k++) boxAt(tube, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }), D, 0.03, 0.15, D / 2, -tH + slab + 0.26, zc - boreW / 2 + k * boreW / 3);
  }
  boxAt(tube, dark, 0.3, tH - 2 * slab, gal, D, -tH / 2, 0);
  tube.position.y = yTopTube; inner.add(tube);
  // cars in both bores, driving in opposite directions
  const cars = [], cols = [0xd8382b, 0xf3f0e6, 0x2f7fd6, 0xf2b705, 0x3c8d5a, 0x9aa3ad];
  for (const s of [-1, 1]) for (let lane = 0; lane < 3; lane++) for (let k = 0; k < 2; k++) {
    const c = new THREE.Group(), col = cols[(lane * 2 + k + (s > 0 ? 3 : 0)) % cols.length], big = (lane + k) % 4 === 3;
    boxAt(c, M(col, { roughness: 0.4 }), big ? 10 : 4.4, big ? 2.8 : 1.2, 2.0, 0, big ? 1.8 : 0.9, 0);
    if (!big) boxAt(c, M(0x9fc4d8, { roughness: 0.2 }), 2.4, 0.7, 1.8, -0.3, 1.8, 0);
    for (const dz of [-0.7, 0.7]) boxAt(c, M(0xff5a3c, { emissive: 0xff2a10, emissiveIntensity: 1 }), 0.1, 0.25, 0.35, s > 0 ? -(big ? 5 : 2.2) : (big ? 5 : 2.2), 0.9, dz);
    const zc = s * (gal / 2 + 0.8 + boreW / 2) + (lane - 1) * boreW / 3;
    c.userData = { s, x0: (k * 0.5 + lane * 0.17) * D, zc }; c.position.set(0, yTopTube - tH + slab + 0.25, zc); inner.add(c); cars.push(c);
  }
  // backfill and rock cover (done), pontoon and hanging element (sink), dredger (trench)
  const fill = new THREE.Group(); inner.add(fill);
  for (const s of [-1, 1]) fill.add(prism(s > 0 ? [[tW / 2, yBot], [hw(yBot), yBot], [hw(yTopTube), yTopTube], [tW / 2, yTopTube]] : [[-hw(yBot), yBot], [-tW / 2, yBot], [-tW / 2, yTopTube], [-hw(yTopTube), yTopTube]], D, M(0xd2bd88, { roughness: 1 })));
  fill.add(prism([[-hw(yTopTube), yTopTube], [hw(yTopTube), yTopTube], [hw(bed) * 0.8, bed + 0.5], [-hw(bed) * 0.8, bed + 0.5]], D, M(0x8d8e8c, { roughness: 1 })));
  const rk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M(0x7b7c7a, { roughness: 1, flatShading: true }), 60);
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(); let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) { const z = (r() * 2 - 1) * hw(bed) * 0.75; q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0)); const k = 0.8 + r() * 0.9; rk.setMatrixAt(i, m4.compose(v.set(r() * D, bed + 0.4 + r() * 0.5, z), q, sc.set(k, k * 0.7, k))); } }
  fill.add(rk);
  const pont = new THREE.Group(); inner.add(pont);
  for (const s of [-1, 1]) boxAt(pont, M(0xf2b705), D * 0.9, 4, 8, D / 2, sea + 1, s * (tW / 2 + 9));
  for (const x of [D * 0.2, D * 0.8]) boxAt(pont, M(0xe07a1f), 2.5, 2.5, tW + 26, x, sea + 9, 0);
  const cables = []; for (const x of [D * 0.2, D * 0.8]) for (const s of [-1, 1]) { const c = boxAt(pont, M(0x222222), 0.25, 1, 0.25, x, 0, s * (tW / 2 - 2)); cables.push(c); }
  const dredge = new THREE.Group(); inner.add(dredge);
  boxAt(dredge, M(0xc23b2b), D * 0.8, 5, 22, D / 2, sea + 1.5, -hw(bed) - 14);
  const arm = boxAt(dredge, M(0x444a52), 1.2, 1, 1.2, D / 2, 0, 0); const bucket = boxAt(dredge, M(0x5a6068), 5, 4, 5, D / 2, 0, 0);
  // sea water, with a dark back so the background never shows through below the surface
  const water = boxAt(inner, M(0x3f93bd, { transparent: true, opacity: 0.38, roughness: 0.2, depthWrite: false }), D, sea - bed, half * 2, D / 2, (sea + bed) / 2, 0);
  water.renderOrder = 3; water.castShadow = false;
  boxAt(inner, M(0x3a86b0, { roughness: 1 }), 0.5, sea - bottom, half * 2, D + 0.3, (sea + bottom) / 2, 0).castShadow = false;
  const surf = boxAt(inner, M(0x9fd2ea, { transparent: true, opacity: 0.7 }), D, 0.15, half * 2, D / 2, sea, 0); surf.castShadow = false;
  const smooth = t => t * t * (3 - 2 * t);
  return {
    group,
    update({ t = 0, u = 0 }) {
      const done = mode === 'done';
      fill.visible = done; pont.visible = mode === 'sink'; dredge.visible = mode === 'trench';
      tube.visible = mode !== 'trench';
      for (const c of cars) { c.visible = done; const x = ((c.userData.x0 + t * 11) % (D + 8)) - 4; c.position.x = c.userData.s > 0 ? x : D - x; c.rotation.y = c.userData.s > 0 ? 0 : Math.PI; }
      if (mode === 'sink') {
        const y = sea - 2 + (yTopTube - sea + 2) * smooth(Math.min(1, u * 1.1));
        tube.position.y = y;
        for (const c of cables) { const h = sea + 9 - y; c.scale.y = h; c.position.y = y + h / 2; }
      } else tube.position.y = yTopTube;
      if (mode === 'trench') { const yb = bed + 4 - 8 * Math.abs(Math.sin(t * 0.6)); bucket.position.set(D / 2, yb, -hwB + 3); arm.scale.y = sea + 3 - yb; arm.position.set(D / 2, (sea + 3 + yb) / 2, -hwB + 3); }
    },
    anchor: i => group.localToWorld(new THREE.Vector3(D / 2, (i ? sea : yTopTube - tH / 2) - baseY, 0)),
  };
}
