// Shared helpers for the ancient-wonder builders (arena, temple, carved, terraces, site) and their props.
// NOT a builder itself (no default export): engine never loads it by name.
//
//  - ClipSet: every material that the section cut must slice registers here; setCut() updates them at once.
//    Props can register too, through building.addCutMaterials(mats), so one cut slices building + props.
//  - Parts: thousands of small pieces (blocks, columns, seats, voxels) in a few InstancedMeshes.
//    Each piece has an appear window [t0, t1] in construction progress and an optional removal window
//    [r0, r1] (scaffolding, centering, rock being carved away). update(p) is pure in p.
//    A back-face "cap" copy of every instanced mesh shows a flat colour where the cut slices a piece,
//    so the section reads as solid material with its own colour (concrete, rubble, fill...).
import * as THREE from 'three';
import { rng } from '../kit/noise.js';

export { rng };
export const clamp01 = x => Math.min(1, Math.max(0, x));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const win = (p, a, b) => (b <= a ? (p >= a ? 1 : 0) : clamp01((p - a) / (b - a)));

// Plane that keeps coordinate <= offset on axis (same convention as builders/layered.js).
export function cutPlane(c) {
  if (!c) return null;
  const n = new THREE.Vector3(c.axis === 'x' ? -1 : 0, c.axis === 'y' ? -1 : 0, c.axis === 'z' ? -1 : 0);
  return new THREE.Plane(n, c.offset);
}

export class ClipSet {
  constructor() { this.mats = new Set(); this.planes = []; this.key = 'none'; }
  add(...mats) {
    for (const m of mats.flat()) {
      if (!m) continue;
      m.userData.basePlanes ||= m.clippingPlanes ? [...m.clippingPlanes] : [];
      m.clipShadows = true;
      this.mats.add(m);
      m.clippingPlanes = [...m.userData.basePlanes, ...this.planes];
    }
  }
  // Standard matte material, registered for cutting.
  mat(color, opts = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
    this.add(m);
    return m;
  }
  // Flat back-face material: what the cut face looks like.
  capMat(color) {
    // polygonOffset pushes caps behind coplanar faces of neighbouring pieces (no z-fighting at shared faces)
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
    m.userData.cap = true;
    m.visible = this.planes.length > 0; // caps cost a full extra draw: only drawn while a section cut is on
    this.add(m);
    return m;
  }
  setCut(c) {
    const key = c ? `${c.axis}:${c.offset}` : 'none';
    if (key === this.key) return;
    this.key = key;
    const pl = cutPlane(c);
    this.planes = pl ? [pl] : [];
    for (const m of this.mats) {
      m.clippingPlanes = [...m.userData.basePlanes, ...this.planes];
      if (m.userData.cap) m.visible = this.planes.length > 0;
    }
  }
}

// Solid mesh + cap. Returns the front mesh; the cap is its child.
export function solid(clip, geo, color, capColor, { shadow = true, matOpts } = {}) {
  const m = new THREE.Mesh(geo, color.isMaterial ? color : clip.mat(color, matOpts));
  m.castShadow = m.receiveShadow = shadow;
  if (capColor != null) m.add(new THREE.Mesh(geo, clip.capMat(capColor)));
  return m;
}

// Geometry whose origin is at the bottom centre (so 'grow' scales up from the ground).
export const boxGeo = (w = 1, h = 1, d = 1) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const cylGeo = (rt = 0.5, rb = 0.5, h = 1, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

export class Parts {
  constructor(clip, { cutColor = 0xd98b5f, seed = 1 } = {}) {
    this.clip = clip; this.cutColor = cutColor; this.geos = {}; this.items = {}; this.meshes = {}; this.rand = rng(seed);
  }
  // opts: { cap: colour | null, roughness, shadow }
  geo(key, geometry, opts = {}) { this.geos[key] = { geometry, opts }; this.items[key] = []; return this; }
  // it: { x,y,z, sx,sy,sz (or s), rx,ry,rz, color, jitter, t0,t1, mode: grow|drop|pop|none, lift, r0,r1, out: vanish|shrink|sink }
  add(key, it) {
    if (it.s != null) it.sx = it.sy = it.sz = it.s;
    it.sx ??= 1; it.sy ??= 1; it.sz ??= 1; it.t0 ??= 0; it.t1 ??= it.t0;
    this.items[key].push(it);
    return it;
  }
  build(group) {
    const c = new THREE.Color();
    for (const [key, { geometry, opts }] of Object.entries(this.geos)) {
      const list = this.items[key];
      if (!list.length) continue;
      const mat = this.clip.mat(0xffffff, { roughness: opts.roughness ?? 0.85, ...(opts.matOpts || {}) });
      const inst = new THREE.InstancedMesh(geometry, mat, list.length);
      inst.castShadow = opts.shadow !== false; inst.receiveShadow = true;
      list.forEach((it, k) => {
        c.set(it.color ?? 0xcccccc);
        const j = it.jitter ?? 0.06;
        if (j) c.multiplyScalar(1 - j / 2 + this.rand() * j);
        inst.setColorAt(k, c);
      });
      inst.frustumCulled = false;
      group.add(inst);
      const cap = opts.cap === null ? null : new THREE.InstancedMesh(geometry, this.clip.capMat(opts.cap ?? this.cutColor), list.length);
      if (cap) { cap.instanceMatrix = inst.instanceMatrix; cap.frustumCulled = false; group.add(cap); }
      // update() packs only the visible pieces at the front of the buffers: hidden ones cost nothing to draw.
      this.meshes[key] = { inst, cap, list, cols: inst.instanceColor.array.slice() };
    }
    return this;
  }
  update(p) {
    if (p === this.lastP) return; // static shots: matrices already right
    this.lastP = p;
    for (const { inst, cap, list, cols } of Object.values(this.meshes)) {
      const C = inst.instanceColor.array;
      let j = 0;
      for (let k = 0; k < list.length; k++) {
        const it = list[k];
        const e = it.t1 > it.t0 ? clamp01((p - it.t0) / (it.t1 - it.t0)) : (p >= it.t0 ? 1 : 0);
        let gone = 0;
        if (it.r0 != null) gone = it.r1 > it.r0 ? clamp01((p - it.r0) / (it.r1 - it.r0)) : (p >= it.r0 ? 1 : 0);
        if (e <= 0 || gone >= 1) continue;
        const mode = it.mode || 'grow';
        let sy = it.sy, sx = it.sx, sz = it.sz, y = it.y;
        if (mode === 'grow') sy *= e;
        else if (mode === 'drop') y += (it.lift ?? 4) * (1 - smooth(e));
        else if (mode === 'pop') { const k2 = smooth(e); sx *= k2; sy *= k2; sz *= k2; }
        if (gone > 0) {
          const out = it.out || 'shrink';
          if (out === 'shrink') { const k2 = 1 - gone; sx *= k2; sy *= k2; sz *= k2; }
          else if (out === 'sink') sy *= 1 - gone;
          else if (out === 'lift') y += (it.lift ?? 4) * gone;
        }
        _e.set(it.rx || 0, it.ry || 0, it.rz || 0, it.order || 'YXZ');
        _q.setFromEuler(_e);
        _m.compose(_p.set(it.x, y, it.z), _q, _s.set(sx, sy, sz));
        inst.setMatrixAt(j, _m);
        C[j * 3] = cols[k * 3]; C[j * 3 + 1] = cols[k * 3 + 1]; C[j * 3 + 2] = cols[k * 3 + 2];
        j++;
      }
      inst.count = j; if (cap) cap.count = j;
      inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    }
  }
}

// Standard camera set from a radius and a top height (for builders and the light 'site' builder).
export function defaultViews(R, topY, { cx = 0, cz = 0 } = {}) {
  const cy = topY * 0.35;
  return {
    hero: { preset: 'orbit', center: [cx, cy, cz], radius: R * 2.3, height: topY * 0.9 + R * 0.25, startDeg: 30, sweep: 25 },
    wide: { preset: 'orbit', center: [cx, cy, cz], radius: R * 3.2, height: topY * 1.2 + R * 0.6, startDeg: 120, sweep: 40 },
    low: { preset: 'orbit', center: [cx, topY * 0.5, cz], radius: R * 1.6, height: 3, startDeg: 200, sweep: 20, lookUp: topY * 0.2 },
    top: { preset: 'orbit', center: [cx, 0, cz], radius: R * 0.5, height: R * 3.2, startDeg: 0, sweep: 30 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: R * 1.05, cutTo: 0, center: [cx, cy, cz], radius: R * 2.2, height: topY * 0.6 + R * 0.3, startDeg: 62, sweep: 12 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.6, 0.8], fromDist: R * 0.9, toDist: R * 0.35 },
  };
}

// Common colours for the ancient builders (extra to kit PALETTE; kept here so kit stays untouched).
export const ANCIENT = {
  travertine: 0xeadfc4, tuff: 0xc9a27a, brick: 0xc8643c, concrete: 0xbdb7a8, pumice: 0xe9e0cf, marble: 0xf5f1e8,
  sandstone: 0xd8b48a, laterite: 0xb5562f, earth: 0x9c6b43, fill: 0xd9a066, granite: 0xb9b4aa, graniteDark: 0x8f8a82,
  basalt: 0x7d6f66, petraRose: 0xe0937a, petraDeep: 0xc06a55, soil: 0x7a4e2d, gravel: 0xa9a197, sandFill: 0xe6cf97,
  thatch: 0xd6ad55, timber: 0xa8743f, water: 0x3aa0d8, grassTop: 0x7cc35a, cut: 0xff8a3d, cutCool: 0x6fb7e8,
};

// Diorama ground: a soil slab (cut by the section plane, soil-coloured cut face) with holes for the building's
// footprint, sitting in an outer ground plane that is never cut. Beyond the cut you look into a neat pit.
// holes: THREE.Path[] in plan (x, z) coordinates. Use instead of world.terrain (they would overlap at y = 0).
export function diorama(clip, { w = 400, d = 400, depth = 14, holes = [], top = 0x8fbf5f, soil = 0x8a5a3a,
  outer = 3200, outerColor, pitColor = 0x6e4a30 } = {}) {
  const g = new THREE.Group();
  const sq = (W, D) => new THREE.Shape([new THREE.Vector2(-W / 2, -D / 2), new THREE.Vector2(W / 2, -D / 2), new THREE.Vector2(W / 2, D / 2), new THREE.Vector2(-W / 2, D / 2)]);
  const s = sq(w, d);
  s.holes.push(...holes);
  // Shape (x, y) -> world (x, z = y) after rotateX(+90deg): extrude along +z becomes -y.
  const slabGeo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 64 }).rotateX(Math.PI / 2);
  const slab = solid(clip, slabGeo, top, soil);
  slab.castShadow = false;
  g.add(slab);
  const o = sq(outer, outer);
  o.holes.push(sq(w, d));
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(o).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: outerColor ?? top, roughness: 0.95, side: THREE.DoubleSide }));
  ground.receiveShadow = true;
  g.add(ground);
  const pitMat = new THREE.MeshStandardMaterial({ color: pitColor, roughness: 1, side: THREE.DoubleSide });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, -depth - 0.02, 0), pitMat);
  floor.receiveShadow = true;
  g.add(floor);
  for (const [px, pz, ry, len] of [[w / 2, 0, Math.PI / 2, d], [-w / 2, 0, Math.PI / 2, d], [0, d / 2, 0, w], [0, -d / 2, 0, w]]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, depth).translate(0, -depth / 2, 0), pitMat);
    wall.position.set(px, 0, pz); wall.rotation.y = ry;
    g.add(wall);
  }
  return g;
}

export const ellipsePath = (a, b, cx = 0, cz = 0) => { const p = new THREE.Path(); p.absellipse(cx, cz, a, b, 0, Math.PI * 2, true); return p; };

// Rock in horizontal strata without stacking boxes (stacked boxes show their seams in a section cut):
// the colour is picked per fragment from world height. Works for the front material and the cut cap.
export function strataMaterial(clip, colors, { bandH = 3.2, wobble = 0.6, cap = false, shade = 0.72 } = {}) {
  const m = cap
    ? new THREE.MeshBasicMaterial({ color: new THREE.Color(shade, shade, shade), side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const cols = [0, 1, 2, 3].map(i => new THREE.Color(colors[i % colors.length]));
  m.onBeforeCompile = sh => {
    cols.forEach((c, i) => { sh.uniforms[`uB${i}`] = { value: c }; });
    sh.uniforms.uBandH = { value: bandH }; sh.uniforms.uWob = { value: wobble };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBandPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBandPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBandPos;\nuniform vec3 uB0, uB1, uB2, uB3;\nuniform float uBandH, uWob;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `float bi = floor(vBandPos.y / uBandH + sin(vBandPos.x * 0.15 + vBandPos.z * 0.05) * uWob);
        float k = mod(bi, 4.0);
        vec3 bc = k < 0.5 ? uB0 : k < 1.5 ? uB1 : k < 2.5 ? uB2 : uB3;
        vec4 diffuseColor = vec4( bc * diffuse, opacity );`);
  };
  m.customProgramCacheKey = () => `strata${cap}${colors.join()}${bandH}`;
  if (cap) { m.userData.cap = true; m.visible = clip.planes.length > 0; }
  clip.add(m);
  return m;
}

// Mesh + cap, both in strata.
export function strataSolid(clip, geo, colors, opts = {}) {
  const m = new THREE.Mesh(geo, strataMaterial(clip, colors, opts));
  m.castShadow = m.receiveShadow = true;
  m.add(new THREE.Mesh(geo, strataMaterial(clip, colors, { ...opts, cap: true })));
  return m;
}
