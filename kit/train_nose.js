// Streamlined high-speed train nose, unit size: base (the full car section) at x = 0, tip at x = 1,
// height 0..1, width -0.5..0.5. Scale it to nose length, car height, car width. Windscreen painted by vertex colour.
import * as THREE from 'three';

export function trainNoseGeo() {
  const NT = 18, NA = 24, pos = [], col = [], idx = [];
  for (let i = 0; i <= NT; i++) {
    const t = i / NT, top = 0.2 + 0.8 * Math.pow(1 - t ** 1.7, 0.9), hw = 0.5 * (0.3 + 0.7 * Math.sqrt(1 - t ** 3)), n = 9 - 6 * Math.min(1, t * 2);
    for (let j = 0; j <= NA; j++) {
      const a = Math.PI * j / NA, c = Math.cos(a), s = Math.sin(a);
      pos.push(t, top * Math.pow(Math.max(0, s), 2 / n), hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n));
      const glass = t > 0.2 && t < 0.46 && s > 0.72;
      col.push(...(glass ? [0.03, 0.05, 0.08] : [1, 1, 1]));
    }
  }
  const W = NA + 1;
  for (let i = 0; i < NT; i++) for (let j = 0; j < NA; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const tip = pos.length / 3; pos.push(1.01, 0.08, 0); col.push(1, 1, 1);
  for (let j = 0; j < NA; j++) idx.push(NT * W + j, NT * W + j + 1, tip);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
