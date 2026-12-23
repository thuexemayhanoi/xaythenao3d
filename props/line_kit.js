// Storytelling pieces for line routes (rail, expressway), real size in metres. One prop = one piece:
//   { "type": "line_kit", "kind": "station", "pos": [x, y, z], "len": 260, "width": 12, "towers": 26 }  station with platforms,
//       canopy roof and a cluster of high-rises around it (track along x through the station at y)
//   { "kind": "noses", "pos": [...] }          two train heads side by side: long "kingfisher" nose vs a short blunt nose
//   { "kind": "boom", "pos": [x, y, z], "dir": -1 }   pressure rings bursting out of a tunnel portal (toward dir along x)
//   { "kind": "flood", "pos": [x, y, z], "len": 300, "width": 160 }  flood water flowing (along z) under a viaduct stretch
//   { "kind": "vacuum", "pos": [x, y, z], "len": 120, "width": 34 }   sealed membrane, suction pipes, pumps, water arrows
//   { "kind": "hillcut", "pos": [x, y, z], "rotY": 0 }   hill being cut into benches, excavators and dump trucks
//   { "kind": "settle", "pos": [x, y, z], "len": 80, "width": 17 }  settlement arrows and red cracks on a road surface
//   { "kind": "drainflow", "pos": [x, y, z], "len": 30, "width": 30, "depth": 16 }  water rising up the wick drains
// anchor(0) = centre of the piece (a little above it).
import * as THREE from 'three';
import { rng } from '../kit/noise.js';
import { makeDumpTruck } from '../kit/truck.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const box = (g, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const arrowGeo = (() => { const g = new THREE.ConeGeometry(0.7, 1.8, 8); return g; })();

function station(p, rand) {
  const g = new THREE.Group(), L = p.len ?? 260, W = p.width ?? 12;
  const base = p.base ?? 0; // platforms reach down to the ground this far below the track
  for (const s of [-1, 1]) {
    box(g, M(0xd9d6ce), L, 1.1 + base, 7, 0, (1.1 - base) / 2, s * (W / 2 + 3.5));
    box(g, M(0xf2c230), L, 0.06, 0.4, 0, 1.12, s * (W / 2 + 0.4));
    for (let x = -L / 2 + 10; x < L / 2; x += 20) box(g, M(0xbfc4c9), 0.5, 7, 0.5, x, 4.5, s * (W / 2 + 6.5));
  }
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(W / 2 + 9, W / 2 + 9, L, 24, 1, true, -Math.PI / 2 + 0.35, Math.PI - 0.7), M(0xeef3f7, { side: THREE.DoubleSide, roughness: 0.4 }));
  roof.rotation.z = Math.PI / 2; roof.position.y = 1; roof.scale.set(1, 1, 0.55); roof.castShadow = true; g.add(roof);
  box(g, M(0x9fd4f2, { roughness: 0.15 }), 70, 16 + base, 24, 0, 8 - base / 2, -(W / 2 + 26));
  box(g, M(0xeef0f2), 74, 2, 28, 0, 17, -(W / 2 + 26));
  const n = p.towers ?? 26, cols = [0xe9edf2, 0xcfd8e3, 0xf4efe6, 0xb9c7d6, 0x9fb4c8];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, x = (rand() - 0.5) * L * 1.6, z = side * (60 + rand() * 170), h = 25 + rand() * (p.maxH ?? 110), w = 18 + rand() * 16;
    const t = box(g, M(cols[i % cols.length], { roughness: 0.5 }), w, h, w * (0.7 + rand() * 0.5), x, h / 2 - base, z);
    t.userData.tower = true;
    for (let k = 1; k < h / 4; k++) box(g, M(0x6f8fb0, { roughness: 0.2 }), w + 0.1, 0.5, w * 0.5, x, k * 4 - base, z);
  }
  return g;
}

function trainHead(len, h, w, color, stripe) {
  const g = new THREE.Group();
  box(g, M(color, { roughness: 0.3 }), 14, h, w, -7, h / 2, 0);
  box(g, M(stripe), 14.02, 0.4, w + 0.04, -7, h * 0.42, 0);
  box(g, M(0x24303c, { roughness: 0.2 }), 12, 0.6, w + 0.03, -7, h * 0.7, 0);
  const n = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(color, { roughness: 0.3 }));
  n.rotation.z = -Math.PI / 2; n.scale.set(h * 0.95, len, w / 2); n.position.set(0, h * 0.42, 0); n.castShadow = true; g.add(n);
  const c = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0x24303c, { roughness: 0.15 }));
  c.rotation.z = -Math.PI / 2; c.scale.set(h * 0.2, len * 0.25, w * 0.3); c.position.set(len * 0.25, h * 0.85, 0); g.add(c);
  return g;
}

function noses() {
  const g = new THREE.Group();
  box(g, M(0x22303f), 40, 0.6, 18, -4, 0.3, 0);
  const a = trainHead(15, 3.6, 3.4, 0xf6f7f8, 0x1f4fa8); a.position.set(0, 0.6, -4.5); g.add(a);
  const b = trainHead(3.2, 3.9, 3.4, 0xf3f0e6, 0x2f7fd6); b.position.set(0, 0.6, 4.5); g.add(b);
  return g;
}

export default function lineKit(p) {
  const rand = rng(p.seed ?? 77), kind = p.kind;
  let group = new THREE.Group(), update = () => {};
  if (kind === 'station') group = station(p, rand);
  else if (kind === 'noses') group = noses();
  else if (kind === 'boom') {
    const rings = [];
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(6, 0.5, 8, 32), M(0xffffff, { transparent: true, opacity: 0.7, emissive: 0x9fd4f2, emissiveIntensity: 0.5, depthWrite: false })); r.rotation.y = Math.PI / 2; group.add(r); rings.push(r); }
    const d = p.dir ?? -1;
    update = ({ t }) => rings.forEach((r, i) => { const k = ((t * 0.9 + i / 4) % 1); r.position.x = d * k * 40; r.scale.setScalar(0.6 + k * 2.4); r.material.opacity = 0.75 * (1 - k); });
  } else if (kind === 'flood') {
    const L = p.len ?? 300, Wd = p.width ?? 160;
    const w = new THREE.Mesh(new THREE.BoxGeometry(L, 1.6, Wd), M(0x5a8fb0, { transparent: true, opacity: 0.75, roughness: 0.2 })); w.position.y = 0.8; group.add(w);
    const arr = new THREE.InstancedMesh(arrowGeo, M(0xffffff, { emissive: 0x9fd4f2, emissiveIntensity: 0.5 }), 40); group.add(arr);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), v = new THREE.Vector3(), s = new THREE.Vector3(2, 2, 2);
    update = ({ t }) => { for (let i = 0; i < 40; i++) { const x = -L / 2 + (i % 8 + 0.5) * L / 8, z = ((t * 6 + Math.floor(i / 8) * Wd / 5) % Wd) - Wd / 2; arr.setMatrixAt(i, m4.compose(v.set(x, 2.2, z), q, s)); } arr.instanceMatrix.needsUpdate = true; };
  } else if (kind === 'vacuum') {
    const L = p.len ?? 120, Wd = p.width ?? 34;
    const mem = new THREE.Mesh(new THREE.BoxGeometry(L, 0.15, Wd), M(0x2f6b4a, { transparent: true, opacity: 0.85, roughness: 0.3 })); mem.position.y = 0.1; group.add(mem);
    for (const z of [-Wd / 2 - 1, Wd / 2 + 1]) box(group, M(0x6b5440), L, 1.2, 1.2, 0, 0.6, z);
    for (let i = 0; i < 3; i++) {
      const x = -L / 2 + 15 + i * (L - 30) / 2;
      box(group, M(0x2f7fd6), 3, 2.2, 2, x, 1.1, Wd / 2 + 6);
      box(group, M(0x4b5560), 0.5, 0.5, 6, x, 0.6, Wd / 2 + 2.5);
      for (let k = -2; k <= 2; k++) box(group, M(0x9aa3ad), L / 6, 0.25, 0.25, x + k * L / 10, 0.35, 0);
    }
    const arr = new THREE.InstancedMesh(arrowGeo, M(0x7fd0ff, { emissive: 0x2a9fc0, emissiveIntensity: 0.6 }), 12); group.add(arr);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1.6, 1.6, 1.6);
    update = ({ t }) => { for (let i = 0; i < 12; i++) { const x = -L / 2 + 15 + (i % 3) * (L - 30) / 2, z = Wd / 2 + 6 + ((t * 3 + i * 0.7) % 8); arr.setMatrixAt(i, m4.compose(v.set(x, 3 + (i % 4), z), q, s)); } arr.instanceMatrix.needsUpdate = true; };
  } else if (kind === 'hillcut') {
    const earth = [0xa8794e, 0x9c6e45, 0xb58654, 0x8f6a46];
    for (let k = 0; k < 5; k++) box(group, M(earth[k % 4], { roughness: 1 }), 120 - k * 20, 6, 90 - k * 12, -k * 6, 3 + k * 6, 0);
    const ex = makeDumpTruck(); ex.position.set(30, 6, 40); ex.rotation.y = 0.6; group.add(ex);
    const ex2 = makeDumpTruck({ tilt: 0.5 }); ex2.position.set(-40, 0, 52); ex2.rotation.y = -1.2; group.add(ex2);
    const dig = new THREE.Group(); box(dig, M(0xffc21a), 3.6, 1.6, 2.8, 0, 1.8, 0); box(dig, M(0x22252a), 4.2, 0.9, 3.2, 0, 0.45, 0);
    const arm = box(dig, M(0xffc21a), 0.6, 6, 0.6, 2.8, 4, 0); arm.rotation.z = -0.6;
    dig.position.set(20, 12, 26); group.add(dig);
  } else if (kind === 'settle') {
    const L = p.len ?? 80, Wd = p.width ?? 17;
    const arr = new THREE.InstancedMesh(arrowGeo, M(0xe8473d, { emissive: 0xa02018, emissiveIntensity: 0.5 }), 8); group.add(arr);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), v = new THREE.Vector3(), s = new THREE.Vector3(2.4, 2.4, 2.4);
    for (let i = 0; i < 14; i++) { const c = box(group, M(0xd8382b, { emissive: 0x801010, emissiveIntensity: 0.4 }), 5, 0.06, 0.3, -L / 3 + i * 3.4, 0.05, (i % 2 ? 1 : -1) * (i * 0.4 % 3)); c.rotation.y = (i % 2 ? 0.6 : -0.6); }
    update = ({ t }) => { for (let i = 0; i < 8; i++) { const x = -L / 2 + (i % 4 + 0.5) * L / 4, z = (i < 4 ? -1 : 1) * Wd / 4; arr.setMatrixAt(i, m4.compose(v.set(x, 6 - ((t * 2 + i * 0.3) % 4), z), q, s)); } arr.instanceMatrix.needsUpdate = true; };
  } else if (kind === 'drainflow') {
    const L = p.len ?? 30, Wd = p.width ?? 30, D = p.depth ?? 16, n = 40;
    const arr = new THREE.InstancedMesh(arrowGeo, M(0x7fd0ff, { emissive: 0x2a9fc0, emissiveIntensity: 0.6 }), n); group.add(arr);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(0.9, 0.9, 0.9);
    const qs = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2));
    update = ({ t }) => {
      for (let i = 0; i < n; i++) {
        const col = i % 8, x = -L / 2 + (col + 0.5) * L / 8, z = -Wd / 2 + ((i * 7) % 10) * Wd / 10;
        const k = ((t * 0.5 + i * 0.137) % 1), side = k > 0.8;
        arr.setMatrixAt(i, m4.compose(v.set(x + (side ? (k - 0.8) * 30 * (col < 4 ? -1 : 1) : 0), side ? -0.3 : -D + k * D / 0.8, z), side ? qs : q, s));
      }
      arr.instanceMatrix.needsUpdate = true;
    };
  }
  return { group, update, anchor: () => group.localToWorld(new THREE.Vector3(0, 4, 0)) };
}
