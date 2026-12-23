// Shared parts for builders/bridge.js and builders/linear.js (not a builder itself: no default export).
// Batch = one InstancedMesh whose items appear on a progress schedule, so setProgress(p) stays pure.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
export const smooth = k => k * k * (3 - 2 * k);
export const clamp01 = k => Math.min(1, Math.max(0, k));
export const lerp = THREE.MathUtils.lerp;

// Item fields: p (Vector3 centre when finished), q (Quaternion), s (Vector3 scale), t0/t1 (progress window),
// mode: 'pop' | 'grow' (local +y, anchored at bottom) | 'lift' (comes down from above by `lift` m) |
//       'rise' (comes up from below by `lift` m) | 'line' (a->b, grows from a; s.x = thickness) | 'thick' (radius grows),
// r0/r1 optional removal window (shrinks away), c optional Vector3 used for the section-cut test, color optional.
export class Batch {
  constructor(geo, material, items, { shadow = true, receive = true } = {}) {
    this.items = items;
    this.mesh = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = receive;
    this.mesh.frustumCulled = false;
    if (items.some(i => i.color != null)) {
      const c = new THREE.Color();
      items.forEach((it, k) => this.mesh.setColorAt(k, c.set(it.color ?? 0xffffff)));
    }
    for (const it of items) {
      if (it.mode === 'line') {
        _d.subVectors(it.b, it.a);
        it.len = _d.length();
        it.q = new THREE.Quaternion().setFromUnitVectors(Y, _d.clone().normalize());
        it.p = it.a.clone().add(it.b).multiplyScalar(0.5);
      }
      it.q ??= new THREE.Quaternion();
      it.s ??= new THREE.Vector3(1, 1, 1);
      it.c ??= it.p;
      it.t1 ??= it.t0;
    }
    this.cut = null;
  }
  // amount 0..1 of item k at progress p (0 = not there yet / removed)
  static k(it, p) {
    if (it.r0 != null && p >= it.r0) {
      if (p >= (it.r1 ?? it.r0)) return 0;
      return 1 - (p - it.r0) / ((it.r1 ?? it.r0) - it.r0 || 1);
    }
    if (p < it.t0) return 0;
    if (p >= it.t1) return 1;
    return (p - it.t0) / (it.t1 - it.t0 || 1);
  }
  matrixOf(it, k) {
    if (k <= 0 || (this.cut && it.c[this.cut.axis] > this.cut.offset)) return _m.makeScale(0, 0, 0);
    _p.copy(it.p); _q.copy(it.q); _s.copy(it.s);
    if (it.r0 != null && this.p >= it.r0) { _s.multiplyScalar(Math.max(1e-3, k)); return _m.compose(_p, _q, _s); }
    const e = smooth(k);
    switch (it.mode) {
      case 'grow':
        _s.y *= Math.max(1e-3, k);
        _o.set(0, -(1 - k) * it.s.y / 2, 0).applyQuaternion(it.q);
        _p.add(_o);
        break;
      case 'line':
        _s.set(it.s.x, it.len * Math.max(1e-3, k), it.s.z);
        _p.copy(it.a).lerp(it.b, k / 2);
        break;
      case 'lift': if (k < 1) _p.y += (1 - e) * (it.lift ?? 6); break;
      case 'rise': if (k < 1) _p.y -= (1 - e) * (it.lift ?? 6); break;
      case 'thick': { const r = 0.12 + 0.88 * k; _s.x *= r; _s.z *= r; break; }
      default: break; // pop
    }
    return _m.compose(_p, _q, _s);
  }
  update(p) {
    this.p = p;
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      const it = this.items[i];
      this.mesh.setMatrixAt(i, this.matrixOf(it, Batch.k(it, p)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Orientation helper for straight members a->b drawn with a unit Y-up geometry.
export function lineItem(a, b, thick, t0, t1, extra = {}) {
  return { a: a.clone(), b: b.clone(), s: new THREE.Vector3(thick, 1, thick), mode: 'line', t0, t1, ...extra };
}
// Fixed member a->b that pops in (no growth), e.g. truss members.
export function beamItem(a, b, thick, t0, t1, extra = {}) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  return { p: a.clone().add(b).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()),
    s: new THREE.Vector3(thick, len, thick), mode: 'lift', lift: 3, t0, t1, ...extra };
}
export function boxItem(x, y, z, sx, sy, sz, t0, t1, mode = 'pop', extra = {}) {
  return { p: new THREE.Vector3(x, y, z), s: new THREE.Vector3(sx, sy, sz), t0, t1, mode, ...extra };
}

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
};

// Cross-section (points in (z, y), y down from the deck top at 0) extruded 1 m along x, centred on x = 0.
// Geometry groups: 0 = the two cross-section faces (cut colour), 1 = the long faces.
export function sectionGeo(outer, holes = []) {
  const shape = new THREE.Shape(outer.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 });
  g.rotateY(Math.PI / 2);
  g.translate(-0.5, 0, 0);
  g.computeVertexNormals();
  return g;
}

// Deck cross-sections (W = width, D = depth). Returns [outer, holes].
export function deckSection(kind, W, D) {
  if (kind === 'box') {
    const Wt = W * 0.6, Wb = W * 0.42;
    const outer = [[-W / 2, 0], [W / 2, 0], [W / 2, -0.3], [Wt / 2, -0.75], [Wb / 2, -D], [-Wb / 2, -D], [-Wt / 2, -0.75], [-W / 2, -0.3]];
    const ht = 0.35, hb = D - 0.35, hw = 0.55;
    const hole = [[-(Wt / 2 - hw - 0.2), -ht - 0.05], [-(Wb / 2 - hw), -hb], [Wb / 2 - hw, -hb], [Wt / 2 - hw - 0.2, -ht - 0.05]];
    return [outer, D > 1.4 ? [hole] : []];
  }
  if (kind === 'steelbox') {
    const outer = [[-W / 2, 0], [W / 2, 0], [W / 2 + 0.6, -0.9], [W * 0.22, -D], [-W * 0.22, -D], [-W / 2 - 0.6, -0.9]];
    const hole = [[-W / 2 + 0.7, -0.25], [-W * 0.22 + 0.45, -D + 0.25], [W * 0.22 - 0.45, -D + 0.25], [W / 2 - 0.7, -0.25]];
    return [outer, [hole]];
  }
  if (kind === 'girder') { // slab on two plate girders (Tacoma 1940)
    return [[[-W / 2, 0], [W / 2, 0], [W / 2, -D], [W / 2 - 0.5, -D], [W / 2 - 0.5, -0.35], [-W / 2 + 0.5, -0.35], [-W / 2 + 0.5, -D], [-W / 2, -D]], []];
  }
  if (kind === 'slab') return [[[-W / 2, 0], [W / 2, 0], [W / 2, -D], [-W / 2, -D]], []];
  if (kind === 'tee') { // precast twin-T / I girders under a slab (approach viaducts)
    const n = Math.max(2, Math.round(W / 3)), outer = [[-W / 2, 0], [W / 2, 0], [W / 2, -0.25]];
    for (let i = n - 1; i >= 0; i--) {
      const zc = -W / 2 + (i + 0.5) * W / n;
      outer.push([zc + 0.35, -0.25], [zc + 0.35, -D], [zc - 0.35, -D], [zc - 0.35, -0.25]);
    }
    outer.push([-W / 2, -0.25]);
    return [outer, []];
  }
  throw new Error(`deck kind ${kind}`);
}

// Two materials for extruded sections: [cut faces, long faces]. setCutLook(true) paints the cut faces.
export function sectionMats(color, cutColor = 0xff7a59, opts = {}) {
  const side = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });
  const cap = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });
  const mats = [cap, side];
  mats.setCutLook = on => cap.color.set(on ? cutColor : color);
  return mats;
}

// Simple tower crane (few meshes, cheap on CPU). Origin at the base; jib along +x.
export function simpleCrane(height, jib = 40, color = 0xffc21a) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4b5560, roughness: 0.7 });
  const add = (geo, mm, x, y, z) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(2.2, height, 2.2), m, 0, height / 2, 0);
  add(new THREE.BoxGeometry(jib + 14, 1.4, 1.4), m, (jib - 14) / 2, height + 1, 0);
  add(new THREE.BoxGeometry(4, 3, 2.4), dark, -11, height + 0.3, 0);
  add(new THREE.BoxGeometry(2.4, 2.4, 2.4), m, 0, height - 0.5, 1.8);
  add(new THREE.BoxGeometry(1, 6, 1), m, 0, height + 4, 0);
  const hook = add(new THREE.BoxGeometry(0.15, 1, 0.15), dark, jib * 0.7, height, 0);
  g.userData.hook = hook;
  g.userData.setHook = (trolley, drop) => {
    hook.position.x = 4 + trolley * (jib - 4);
    hook.scale.y = Math.max(0.5, drop);
    hook.position.y = height + 0.3 - drop / 2;
  };
  g.userData.setHook(0.7, 10);
  return g;
}

// Seeded random colour jitter for masonry etc.
export function jitter(color, rand, amt = 0.06) {
  const c = new THREE.Color(color);
  c.multiplyScalar(1 - amt + rand() * amt * 2);
  return c.getHex();
}

// Piecewise-linear profile [[x, y], ...] -> function.
export function profileFn(pts, fallback = 0) {
  if (!pts || !pts.length) return () => fallback;
  const P = [...pts].sort((a, b) => a[0] - b[0]);
  return x => {
    if (x <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++) {
      if (x <= P[i][0]) {
        const [x0, y0] = P[i - 1], [x1, y1] = P[i];
        const t = (x - x0) / (x1 - x0), e = t * t * (3 - 2 * t);
        return y0 + (y1 - y0) * e;
      }
    }
    return P[P.length - 1][1];
  };
}

// Per-subject camera setups '<kind>@<name>' (near, far, up, top, foot, pass, over) for a list of
// focus points {name, x, y0, y1, s?}: used by bridge.js and linear.js so every episode has many distinct angles.
export function focusViews(foc, W) {
  const out = {};
  for (const F of foc) {
    const hgt = Math.max(1, F.y1 - F.y0), sc = F.s ?? Math.max(hgt, W * 2.2, 24), ym = (F.y0 + F.y1) / 2;
    Object.assign(out, {
      [`near@${F.name}`]: { preset: 'orbit', center: [F.x, F.y0 + hgt * 0.35, 0], radius: sc * 1.15, height: sc * 0.22, startDeg: 38, sweep: 14 },
      [`far@${F.name}`]: { preset: 'orbit', center: [F.x, ym, 0], radius: sc * 2.8 + 40, height: sc * 0.55, startDeg: 215, sweep: 10 },
      [`up@${F.name}`]: { preset: 'orbit', center: [F.x, ym, 0], radius: Math.max(22, sc * 0.42), height: -hgt * 0.5 + 3, startDeg: 18, sweep: 10, lookUp: hgt * 0.3, fov: 50 },
      [`top@${F.name}`]: { preset: 'orbit', center: [F.x, F.y1, 0], radius: Math.max(20, sc * 0.38), height: sc * 0.16 + 5, startDeg: 300, sweep: 12, fov: 44 },
      [`foot@${F.name}`]: { preset: 'zoomDetail', target: [F.x, F.y0 + 2, 0], dir: [0.75, 0.32, 1], fromDist: Math.max(40, sc * 0.6), toDist: Math.max(18, sc * 0.25) },
      [`pass@${F.name}`]: { preset: 'dolly', from: [F.x - sc * 1.3, ym + hgt * 0.1, sc * 1.1], to: [F.x + sc * 1.3, ym + hgt * 0.1, sc * 1.1], target: [F.x - sc * 0.3, ym, 0], targetEnd: [F.x + sc * 0.3, ym, 0], easing: 'linear', fov: 40 },
      [`over@${F.name}`]: { preset: 'orbit', center: [F.x, F.y0, 0], radius: sc * 0.25 + 6, height: sc * 1.4 + 30, startDeg: 90, sweep: 18 },
    });
  }
  return out;
}

// Layered ground block for section cuts: a wall of soil layers that fills the frame below the ground line,
// with a translucent water band where the ground is below water. axis 'z': wall in the xy-plane at z = at,
// spanning x in [a0, a1]; axis 'x': wall in the yz-plane at x = at, spanning z in [a0, a1] (ground at that x).
// layers: [[thickness m, color], ...] from the ground surface down.
export const STRATA = {
  river: [[6, 0x4f3f30], [20, 0x6b5440], [30, 0x8a6a4a], [30, 0xc9a66b], [120, 0x7f776e]],
  plain: [[1.5, 0x7a6a4a], [16, 0x5e4a3a], [17, 0xc9a66b], [60, 0x857a6e]],
};
export function strataWall(groundAt, { axis = 'z', at = 0, a0, a1, layers = STRATA.plain, chunk = 15, waterLevel = 0, thick = 1.5 }) {
  const g = new THREE.Group();
  const mats = layers.map(([, c]) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  const wat = new THREE.MeshStandardMaterial({ color: 0x4aa6cf, transparent: true, opacity: 0.6, roughness: 0.3, depthWrite: false });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  for (let u = a0; u < a1; u += chunk) {
    const c = Math.min(chunk, a1 - u), um = u + c / 2;
    const top = axis === 'z' ? groundAt(um) : groundAt(at);
    let y = top;
    layers.forEach(([t], i) => {
      const m = new THREE.Mesh(geo, mats[i]);
      if (axis === 'z') { m.scale.set(c + 0.05, t, thick); m.position.set(um, y - t / 2, at); } else { m.scale.set(thick, t, c + 0.05); m.position.set(at, y - t / 2, um); }
      g.add(m); y -= t;
    });
    if (top < waterLevel - 0.2) {
      const w = new THREE.Mesh(geo, wat), h = waterLevel - top;
      if (axis === 'z') { w.scale.set(c + 0.05, h, thick); w.position.set(um, top + h / 2, at); } else { w.scale.set(thick, h, c + 0.05); w.position.set(at, top + h / 2, um); }
      w.renderOrder = 2; g.add(w);
    }
  }
  return g;
}
