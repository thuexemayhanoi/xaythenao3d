// Wind across a bridge deck, for explaining aerodynamics: arrows streaming along +z through a section at x.
//   { "type": "bridge_wind", "pos": [x, y, z], "mode": "solid"|"open", "width": 12, "depth": 2.4, "span": 90, "rows": 5, "cols": 3 }
// solid: the flow bends over the girder and sheds rotating vortices behind it; open: it passes straight through.
// "model": "truss" adds a short open-truss girder segment at pos (for the side-by-side comparison).
import * as THREE from 'three';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });

export default function bridgeWind(p) {
  const group = new THREE.Group(), solid = (p.mode ?? 'solid') === 'solid';
  const W = p.width ?? 12, D = p.depth ?? 2.4, span = p.span ?? 90, rows = p.rows ?? 5, cols = p.cols ?? 3;
  const n = rows * cols * 6;
  const arrowGeo = new THREE.ConeGeometry(0.55, 2.2, 8); arrowGeo.rotateX(Math.PI / 2);
  const shaftGeo = new THREE.CylinderGeometry(0.16, 0.16, 5, 6); shaftGeo.rotateX(Math.PI / 2); shaftGeo.translate(0, 0, -3.5);
  const col = solid ? 0x7fd0ff : 0x8ef0b0;
  const heads = new THREE.InstancedMesh(arrowGeo, M(col, { emissive: col, emissiveIntensity: 0.35 }), n);
  const shafts = new THREE.InstancedMesh(shaftGeo, M(col, { emissive: col, emissiveIntensity: 0.35 }), n);
  group.add(heads, shafts);
  const vort = [];
  if (solid) for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(new THREE.TorusGeometry(D * 0.9, 0.18, 6, 20, Math.PI * 1.6), M(0xffc21a, { emissive: 0xffa000, emissiveIntensity: 0.4 }));
    v.rotation.y = Math.PI / 2; group.add(v); vort.push(v);
  }
  if (p.model === 'truss') {
    const g = new THREE.Group(), m = M(0x56606b), L = 30, H = D * 3;
    const beam = (a, b, t = 0.35) => { const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.BoxGeometry(t, d.length(), t), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(o); };
    for (const z of [-W / 2, W / 2]) {
      beam(new THREE.Vector3(-L / 2, 0, z), new THREE.Vector3(L / 2, 0, z)); beam(new THREE.Vector3(-L / 2, -H, z), new THREE.Vector3(L / 2, -H, z));
      for (let i = 0; i <= 6; i++) { const x = -L / 2 + i * L / 6; beam(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, -H, z)); if (i < 6) beam(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + L / 6, -H, z), 0.25); }
    }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, W), M(0xdcd8cf)); slab.position.y = 0.15; g.add(slab);
    for (let i = 0; i <= 6; i++) beam(new THREE.Vector3(-L / 2 + i * L / 6, -H, -W / 2), new THREE.Vector3(-L / 2 + i * L / 6, -H, W / 2), 0.25);
    g.traverse(o => { o.castShadow = true; }); group.add(g);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    group,
    update({ t }) {
      let k = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let j = 0; j < 6; j++) {
        const y0 = -D * 2 + (r / (rows - 1)) * D * 5, x = (c - (cols - 1) / 2) * 6;
        const z = ((t * 14 + j * span / 6 + r * 7 + c * 3) % span) - span / 2;
        let y = y0, pitch = 0;
        if (solid) {
          const near = Math.exp(-((z / (W * 0.7)) ** 2));
          const side = y0 > -D / 2 ? 1 : -1;
          y = y0 + side * near * D * 1.2 * (1 - Math.min(1, Math.abs(y0 + D / 2) / (D * 3)));
          pitch = -side * near * 0.7 * Math.sign(-z || 1);
          if (z > W / 2) y += Math.sin(t * 3 + z * 0.3) * D * 0.4 * Math.exp(-(z - W) / 25);
        }
        e.set(pitch, 0, 0); q.setFromEuler(e);
        m4.compose(v.set(x, y, z), q, one);
        heads.setMatrixAt(k, m4); shafts.setMatrixAt(k, m4); k++;
      }
      heads.instanceMatrix.needsUpdate = shafts.instanceMatrix.needsUpdate = true;
      vort.forEach((o, i) => { const z = W / 2 + 4 + ((t * 6 + i * 12) % 36); o.position.set(0, (i % 2 ? 1 : -1) * D * 0.7 - D / 2, z); o.rotation.x = t * 4 * (i % 2 ? 1 : -1); o.scale.setScalar(0.8 + (z - W / 2) / 40); });
    },
    anchor: () => group.localToWorld(new THREE.Vector3(0, 0, 0)),
  };
}
