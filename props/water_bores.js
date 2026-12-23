// Hai ống hầm đơn song song trong khối đá (kiểu Gotthard: ống Đông và ống Tây cách nhau ~40 m), nối ngang mỗi 325 m (thu gọn).
// Khối đá kéo dài theo -z từ mặt cắt ở z = 0; máy quay có thể bay giữa hai ống. Có đường ray, đèn, tàu chạy (train: true).
// { type: 'water_bores', id, pos, rotY, gap: 40, radius: 5, length: 600, passages: 6, train: true, mode: 'done'|'lining' }
// lining: thành hầm cận cảnh: lớp bê tông phun, lưới thép, neo đá, vỏ bê tông cuối (theo u).
// Neo ":0" giữa hai ống ở mặt cắt, ":1" ống Đông, ":2" ống Tây, ":3" một hầm nối, ":4" thành hầm (lining).
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const E = (c, e = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, emissive: c, emissiveIntensity: e });

export default function waterBores(p) {
  const G = p.gap ?? 40, R = p.radius ?? 5, L = p.length ?? 600, np = p.passages ?? 6, group = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-160, -120); sh.lineTo(160, -120); sh.lineTo(160, 120); sh.lineTo(-160, 120); sh.lineTo(-160, -120);
  for (const s of [-1, 1]) { const h = new THREE.Path(); h.absarc(s * G / 2, 0, R + 0.6, 0, Math.PI * 2, true); sh.holes.push(h); }
  const rg = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 40 }); rg.translate(0, 0, -L);
  const rock = mesh(rg, E(0x7f786c, 0.25)); group.add(rock);
  for (let k = 0; k < 6; k++) { const b = mesh(new THREE.BoxGeometry(320, 0.8, 0.3), E(0x6a6359, 0.2)); b.position.set(0, -110 + k * 40, 0.2); group.add(b); }
  const tubes = [];
  for (const s of [-1, 1]) {
    const x = s * G / 2;
    const lin = mesh(new THREE.CylinderGeometry(R + 0.6, R + 0.6, L, 40, 1, true), E(0xd6d1c6, 0.3)); lin.material.side = THREE.BackSide; lin.rotation.x = Math.PI / 2; lin.position.set(x, 0, -L / 2); group.add(lin);
    const ring = mesh(new THREE.TorusGeometry(R + 0.3, 0.4, 8, 40), E(0xbdb7aa)); ring.position.set(x, 0, 0.3); group.add(ring);
    const bed = mesh(new THREE.BoxGeometry(2 * R * 0.85, 1.2, L), E(0x8a8478, 0.2)); bed.position.set(x, -R * 0.62, -L / 2); group.add(bed);
    for (const dz of [-0.75, 0.75]) { const r = mesh(new THREE.BoxGeometry(0.15, 0.2, L), mat(0x9aa3ad, { metalness: 0.5 })); r.position.set(x + dz, -R * 0.62 + 0.7, -L / 2); group.add(r); }
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.3, 1.2), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), 30), m4 = new THREE.Matrix4();
    for (let i = 0; i < 30; i++) { m4.makeTranslation(x + R * 0.7, R * 0.45, -i * L / 30); lamps.setMatrixAt(i, m4); }
    group.add(lamps);
    const wire = mesh(new THREE.BoxGeometry(0.08, 0.08, L), mat(0x222222)); wire.position.set(x, R * 0.75, -L / 2); group.add(wire);
    tubes.push(x);
  }
  // cross passages (lit yellow so they read from the gap)
  for (let i = 0; i < np; i++) { const z = -40 - i * (L - 60) / np; const c = mesh(new THREE.BoxGeometry(G - 2 * R, 4, 4), E(0xffc21a, 0.6)); c.position.set(0, -R * 0.3, z); group.add(c); }
  const trains = tubes.map((x, i) => { const t = new THREE.Group(); for (let k = 0; k < 6; k++) { const car = mesh(new THREE.BoxGeometry(3, 3.6, 24), E(i ? 0xe8473d : 0xf3f0e6, 0.45)); car.position.set(0, 0, -k * 25); t.add(car); } t.position.x = x; group.add(t); return t; });
  // lining close-up on the east tube wall: layers stepped along the tunnel so all show at once
  // (bare rock near the face → shotcrete → steel mesh → rock bolts → final concrete lining further in)
  const layers = new THREE.Group(); group.add(layers);
  const arc = (r, z0, z1, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 48, 1, true, Math.PI / 2 - 1.1, 2.2), m); o.material.side = THREE.DoubleSide; o.rotation.x = Math.PI / 2; o.position.set(-G / 2, 0, -(z0 + z1) / 2); layers.add(o); return o; };
  const rockW = arc(R + 0.55, 0, 40, E(0x5e574e, 0.25));
  const shot = arc(R + 0.4, 6, 40, E(0xa7ab9c, 0.3));
  const mesh1 = arc(R + 0.25, 13, 40, new THREE.MeshBasicMaterial({ color: 0x2b2f35, wireframe: true }));
  mesh1.geometry = new THREE.CylinderGeometry(R + 0.25, R + 0.25, 27, 60, 14, true, Math.PI / 2 - 1.1, 2.2);
  const fin = arc(R + 0.05, 26, 40, E(0xeeeae0, 0.35));
  const bolts = []; for (let i = 0; i < 12; i++) { const b = mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), mat(PALETTE.truckOrange, { emissive: 0xff7a1a, emissiveIntensity: 0.4 })); const a2 = -0.8 + (i % 4) * 0.53; b.rotation.z = Math.PI / 2 + a2; b.position.set(-G / 2 + Math.cos(a2) * (R + 0.9), Math.sin(a2) * (R + 0.9), -16 - Math.floor(i / 4) * 3.5); layers.add(b); bolts.push(b); }
  const A = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-G / 2, 0, 0), new THREE.Vector3(G / 2, 0, 0), new THREE.Vector3(0, -R * 0.3, -40), new THREE.Vector3(-G / 2 + R * 0.8, 0, -16)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, lin = p.mode === 'lining', u = clamp01((ctx.u ?? 0) * 1.1);
      trains.forEach((tr, i) => { tr.visible = p.train !== false && !lin; tr.position.z = i ? -((t * 18) % (L + 150)) + 150 : -L + ((t * 18 + 300) % (L + 150)); tr.position.y = -R * 0.62 + 2.6; tr.children.forEach(c => (c.visible = tr.position.z + c.position.z < -14)); });
      layers.visible = lin;
      if (lin) { shot.visible = u > 0.05; mesh1.visible = u > 0.25; bolts.forEach((b, i) => (b.visible = u > 0.4 + i * 0.02)); fin.visible = u > 0.65; }
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
