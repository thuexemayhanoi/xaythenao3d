// Backdrop mountains / ridges (no construction progress). Each peak is a noisy cone: green slopes, rocky top.
// params: { peaks: [[x, z, radius, height, sharpness?], ...], green, rock, seed }
// Also handy as hills along a wall: a row of low peaks. Peaks are not cut by the section plane.
import * as THREE from 'three';
import { rng } from '../kit/noise.js';

// noise: 0 gives a smooth cone whose height is exactly h * (1 - (r / R)^(1 / sharpness)) (walls can follow it).
export default function ancientHills({ peaks = [], green = 0x6f9e4a, rock = 0x8c8174, snow = null, seed = 1, noise = 1 }) {
  const g = new THREE.Group();
  const rand = rng(seed);
  const cg = new THREE.Color(green), cr = new THREE.Color(rock), cs = snow != null ? new THREE.Color(snow) : null, c = new THREE.Color();
  for (const [x, z, r, h, sharp = 1.4] of peaks) {
    const geo = new THREE.ConeGeometry(r, h, 28, 10, true).translate(0, h / 2, 0);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const ph = rand() * 10;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const f = py / h, a = Math.atan2(pz, px);
      // concave profile (steep near the top) + angular noise
      const k = (1 - Math.pow(1 - f, sharp)) / Math.max(1e-3, f || 1);
      const n = 1 + noise * (0.16 * Math.sin(a * 3 + ph) + 0.09 * Math.sin(a * 7 + ph * 2) + 0.05 * Math.sin(py * 0.15 + a * 5));
      const s = f > 0.999 ? 0 : (1 - (1 - Math.pow(1 - f, sharp))) / Math.max(1e-3, 1 - f) * n;
      pos.setX(i, px * s); pos.setZ(i, pz * s);
      void k;
      const rocky = THREE.MathUtils.smoothstep(f, 0.45, 0.8);
      c.copy(cg).lerp(cr, rocky);
      if (cs && f > 0.85) c.copy(cs);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    m.position.set(x, -0.5, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return { group: g, update() {} };
}
