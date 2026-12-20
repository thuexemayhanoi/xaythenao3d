// Small helpers shared by the water builders (dam, canal, reclaim). Not a builder itself (leading underscore).
import * as THREE from 'three';

export const COL = {
  concrete: 0xdcd8cf, concreteFresh: 0xb9b4a8, cut: 0xffb36b, cutDark: 0xf08a3c, gallery: 0x3b3f46, penstock: 0x2f8fd0,
  steel: 0x7d8a96, gate: 0x3d6fb0, roofGreen: 0x4fae7a, roofBlue: 0x3a78c2, earth: 0xb98d5c, earthDark: 0x8f6a43,
  rockCut: 0xa8836a, rockCutDark: 0x7b5c49, grout: 0xd2453b, gravel: 0xc2a77c, riprap: 0x8e8a84, armour: 0x6f6c69,
  clay: 0x8f7d6a, sandFill: 0xe8c98a, sandWet: 0xcaa66a, dike: 0x86b85c, road: 0x4b4f55, foam: 0xf6fbff, whiteWater: 0xeaf6ff,
};

// Every builder material is its own instance (not kit/materials.js's shared cache) so clip planes stay local.
export function makeMats() {
  const list = [];
  const M = (color, opts = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...opts });
    list.push(m);
    return m;
  };
  M.setClip = planes => { for (const m of list) m.clippingPlanes = planes; };
  M.list = list;
  return M;
}

export function addMesh(parent, geo, material, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const clamp01 = x => Math.min(1, Math.max(0, x));
export const ramp = (p, a, b) => clamp01((p - a) / (b - a));
export const smooth = (p, a, b) => THREE.MathUtils.smoothstep(p, a, b);

// Heightfield mesh from a function h(x,z) and colour function col(x,z,h,slope) -> THREE.Color.
export function heightfield({ x0, x1, z0, z1, nx, nz, h, col }) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, h(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    col(pos.getX(i), pos.getZ(i), pos.getY(i), 1 - nrm.getY(i), c);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// Vertical cap polygon in a plane x = const (axis 'x') or z = const (axis 'z'):
// pts are [u, y] with u = z (axis x) or u = x (axis z). Faces the + side of the axis.
export function capGeometry(pts, axis, offset) {
  // ShapeGeometry lies in XY facing +Z. For axis x store -u so rotateY(90deg) maps it to z = u, facing +X.
  const shape = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(axis === 'x' ? -u : u, y)));
  const g = new THREE.ShapeGeometry(shape);
  if (axis === 'x') { g.rotateY(Math.PI / 2); g.translate(offset, 0, 0); }
  else g.translate(0, 0, offset);
  return g;
}

// Extruded prism from a cross-section polygon pts [[a, y], ...] (a across, y up) running along x from xa to xb.
export function prismX(pts, xa, xb) {
  // Shape stores -a so that rotateY(90deg) ((x,y,z) -> (z,y,-x)) puts a on +z and the extrusion on +x.
  const shape = new THREE.Shape(pts.map(([a, y]) => new THREE.Vector2(-a, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: xb - xa, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(xa, 0, 0);
  return g;
}
