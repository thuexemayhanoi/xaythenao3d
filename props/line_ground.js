// Ground for long line routes (builders/linear.js): flat corridor at y = 0, rice paddies with dikes (or plain
// fields), villages, optional mountains on one side, sea on the other, and a distant volcano (Fuji).
// Registers its material with building.clipTargets so section cuts open the ground too.
// { "id": "ground", "type": "line_ground", "size": 5000, "fields": "paddy|plain", "mountains": {"side": -1, "z": 500, "height": 400},
//   "sea": {"side": 1, "z": 700}, "houses": 120, "trees": 600, "fuji": [-1800, -2600] }
import * as THREE from 'three';
import { fbm, rng, noise2 } from '../kit/noise.js';

export default function lineGround(p) {
  const b = p.building, size = p.size ?? 5000, depth = p.depth ?? 4000, n = p.seg ?? 220;
  const corridor = p.corridor ?? (b?.width ?? 14) + 30, seed = p.seed ?? 12, rand = rng(seed);
  const mt = p.mountains, sea = p.sea;
  const heightAt = (x, z) => {
    let y = 0;
    const away = THREE.MathUtils.smoothstep(Math.abs(z), corridor, corridor * 3);
    y += (fbm(x / 300, z / 300, seed, 3) - 0.5) * 2.5 * away;
    if (mt && Math.sign(z) === mt.side) {
      const d = Math.abs(z) - mt.z;
      if (d > 0) y += mt.height * THREE.MathUtils.smoothstep(d, 0, mt.width ?? 600) * (0.45 + fbm(x / 420, z / 420, seed + 5, 4));
    }
    if (sea && Math.sign(z) === sea.side && Math.abs(z) > sea.z) y = Math.min(y, -2 - (Math.abs(z) - sea.z) * 0.05);
    return y;
  };
  const geo = new THREE.PlaneGeometry(size, depth, n, Math.round(n * depth / size));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const paddy = [0x7fc35a, 0x9fd26a, 0x6db04e, 0xb8d77a, 0x8fc860], dike = new THREE.Color(0xc9b07a);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = heightAt(x, z);
    pos.setY(i, y);
    if (y < -0.5) c.set(0xd8c08a);
    else if (y > 25) c.set(0x5f8f45).lerp(new THREE.Color(0x8a8070), THREE.MathUtils.clamp((y - 150) / 300, 0, 1));
    else if (Math.abs(z) < corridor) c.set(0x93b86a);
    else if ((p.fields ?? 'paddy') === 'paddy') {
      const cx = Math.floor(x / 42), cz = Math.floor(z / 30);
      const fx = x / 42 - cx, fz = z / 30 - cz;
      c.set(paddy[Math.floor(noise2(cx * 1.7, cz * 2.3, seed) * paddy.length) % paddy.length]);
      if (fx < 0.06 || fz < 0.08) c.copy(dike);
    } else c.set(0x86b85e).lerp(new THREE.Color(0xa7c874), fbm(x / 120, z / 120, seed + 2, 3));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  b?.clipTargets?.push(mat);
  const group = new THREE.Group();
  const land = new THREE.Mesh(geo, mat); land.receiveShadow = true; group.add(land);
  if (sea) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.5, depth, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2a8fc6, roughness: 0.3, transparent: true, opacity: 0.9 }));
    w.rotation.x = -Math.PI / 2; w.position.set(0, -0.3, sea.side * (sea.z + depth / 2)); group.add(w);
  }
  if (p.fuji) {
    const [fx, fz] = p.fuji;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1300, 1000, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x6f7fa0, roughness: 1, fog: false }));
    cone.position.set(fx, 420, fz); group.add(cone);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(420, 330, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 1, fog: false }));
    snow.position.set(fx, 420 + 335, fz); group.add(snow);
  }
  const clear = p.clear ?? []; // [[x, z, r]] zones without houses or trees (for charts and props)
  const free = (x, z) => !clear.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r);
  const keep = (x, z) => free(x, z) && Math.abs(z) > corridor + 10 && heightAt(x, z) > -0.3 && heightAt(x, z) < 20;
  if (p.houses) {
    const list = [];
    let tries = 0;
    while (list.length < p.houses && tries++ < p.houses * 50) {
      // villages: clusters around a few centres
      const vc = Math.floor(rand() * 6), vx = (noise2(vc, 1, seed) - 0.5) * size * 0.7, vz = (noise2(vc, 2, seed) > 0.5 ? 1 : -1) * (corridor + 60 + noise2(vc, 3, seed) * 300);
      const x = vx + (rand() - 0.5) * 220, z = vz + (rand() - 0.5) * 160;
      if (!keep(x, z)) continue;
      list.push([x, heightAt(x, z), z, 7 + rand() * 6, 4 + rand() * (p.houseH ?? 8), 8 + rand() * 8]);
    }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff }), list.length);
    const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff }), list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color();
    const walls = [0xf3ead8, 0xf6f1e6, 0xf0d9a8, 0xe9e2d0], roofs = p.roofs ?? [0xc4553a, 0xb8483a, 0x4a5f7a, 0x6d7f8a];
    list.forEach(([x, y, z, w, h, d], i) => {
      bm.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(w, h, d)));
      rm.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + h + 0.3, z), q, new THREE.Vector3(w + 0.6, 0.8, d + 0.6)));
      bm.setColorAt(i, cc.set(walls[i % walls.length])); rm.setColorAt(i, cc.set(roofs[(i * 3) % roofs.length]));
    });
    bm.castShadow = true;
    group.add(bm, rm);
  }
  if (p.trees) {
    const list = [];
    let tries = 0;
    while (list.length < p.trees && tries++ < p.trees * 30) {
      const x = (rand() - 0.5) * size * 0.9, z = (rand() - 0.5) * depth * 0.9;
      const y = heightAt(x, z);
      if (Math.abs(z) < corridor + 8 || y < 0 || y > 300 || !free(x, z)) continue;
      list.push([x, y, z, 4 + rand() * 5]);
    }
    const cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color();
    list.forEach(([x, y, z, s], i) => { cr.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + s * 0.7, z), q, new THREE.Vector3(s * 0.55, s * 0.75, s * 0.55))); cr.setColorAt(i, cc.set(0x3f7f34).multiplyScalar(0.8 + rand() * 0.4)); });
    cr.castShadow = true;
    group.add(cr);
  }
  return { group, update() {} };
}
