// Sơ đồ dòng tiền 3D: các trạm nối nhau bằng đường ray, đồng tiền vàng chạy tới, tiền xanh chạy ngược về (hoàn vốn).
// { type: 'water_flow', id, pos, rotY, stations: ['Ngân khố Mỹ', 'Công trường', 'Nhà máy điện', 'Người mua điện'], gap: 60, back: 'Hoàn vốn', pad: [w, d] (nền) }
// Trạm xếp dọc trục x, mặt chữ quay về +z. Neo ":0" giữa sơ đồ, ":1..n" từng trạm.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';

function textPlane(text, h, color, bg) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, font = `800 ${px}px 'Be Vietnam Pro', sans-serif`;
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 56; c.height = px * 1.5;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill(); }
  g.font = font; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 28, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(h * c.width / c.height, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false }));
}
const box = (par, w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); par.add(m); return m; };

function station(kind) {
  const g = new THREE.Group();
  if (kind === 0) { // treasury: classical building
    box(g, 26, 2, 16, 0xe9e4d6, 0, 0, 0); box(g, 22, 12, 12, 0xf1ede2, 0, 2, -1);
    for (let i = 0; i < 6; i++) { const c = mesh(new THREE.CylinderGeometry(0.8, 0.8, 11, 10), mat(0xffffff)); c.position.set(-10 + i * 4, 7.5, 6); g.add(c); }
    const roof = mesh(new THREE.ConeGeometry(15, 5, 4, 1), mat(0xd8d2c2)); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.6; roof.position.y = 16.5; g.add(roof);
  } else if (kind === 1) { // construction site: dam block + crane
    box(g, 24, 14, 12, 0xcfcac0, 0, 0, 0); box(g, 8, 6, 12, 0xff9a3c, -8, 14, 0);
    box(g, 1.2, 28, 1.2, PALETTE.craneYellow, 10, 0, 6); box(g, 22, 1.2, 1.2, PALETTE.craneYellow, 4, 27, 6);
  } else if (kind === 2) { // powerhouse with generators
    box(g, 26, 10, 14, 0xdcd6c8, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const c = mesh(new THREE.CylinderGeometry(2.4, 2.4, 3, 16), mat(0xe8473d)); c.position.set(-8 + i * 8, 11.5, 0); g.add(c); }
    for (let i = 0; i < 3; i++) box(g, 0.6, 14, 0.6, PALETTE.steelDark, -10 + i * 10, 10, -8);
  } else { // city of power buyers
    for (let i = 0; i < 6; i++) { const h = 6 + (i * 7) % 14; box(g, 6, h, 6, [0xf3e2b8, 0x9fd4f2, 0xe9e4d6][i % 3], -9 + (i % 3) * 9, 0, -4 + Math.floor(i / 3) * 9); }
    const bulb = mesh(new THREE.SphereGeometry(2.2, 14, 10), mat(0xffe066, { emissive: 0xffc21a, emissiveIntensity: 0.8 })); bulb.position.y = 24; g.add(bulb);
  }
  return g;
}

export default function waterFlow(p) {
  const names = p.stations ?? ['Ngân khố Mỹ', 'Công trường', 'Nhà máy điện', 'Người mua điện'], gap = p.gap ?? 60, n = names.length;
  const group = new THREE.Group();
  const W = (n - 1) * gap;
  const pad = p.pad ?? [W + 60, 70]; box(group, pad[0], 1, pad[1], 0xe8e2d4, 0, -1, 0);
  const xs = names.map((_, i) => -W / 2 + i * gap);
  names.forEach((nm, i) => {
    const s = station(i % 4); s.position.set(xs[i], 0, -10); group.add(s);
    const t = textPlane(nm, 5, '#ffffff', 'rgba(20,24,30,0.85)'); t.position.set(xs[i], 33, -10); group.add(t);
  });
  // forward track (front, raised) and return track (back)
  const fw = box(group, W, 0.8, 3, 0xffc21a, 0, 1, 14);
  const bk = box(group, W, 0.8, 3, 0x3aa856, 0, 1, -32);
  for (let i = 0; i < n - 1; i++) { const a = mesh(new THREE.ConeGeometry(2.4, 5, 3), mat(0xffc21a)); a.rotation.z = -Math.PI / 2; a.position.set(xs[i] + gap / 2, 3, 14); group.add(a); }
  const ab = mesh(new THREE.ConeGeometry(2.4, 5, 3), mat(0x3aa856)); ab.rotation.z = Math.PI / 2; ab.position.set(0, 3, -32); group.add(ab);
  const lb = textPlane(p.back ?? 'Hoàn vốn', 4.5, '#ffffff', 'rgba(58,168,86,0.92)'); lb.position.set(0, 9, -32); group.add(lb);
  const coinG = new THREE.CylinderGeometry(2, 2, 0.6, 18);
  const coins = Array.from({ length: 10 }, (_, i) => { const c = mesh(coinG, mat(0xffc21a, { metalness: 0.4, roughness: 0.4 })); c.rotation.x = Math.PI / 2; group.add(c); return c; });
  const back = Array.from({ length: 6 }, () => { const c = mesh(coinG, mat(0x4cc26a, { metalness: 0.3, roughness: 0.5 })); c.rotation.x = Math.PI / 2; group.add(c); return c; });
  const A = [new THREE.Vector3(0, 12, 0), ...xs.map(x => new THREE.Vector3(x, 12, -10))];
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      coins.forEach((c, i) => { const f = (t * 0.05 + i / coins.length) % 1; c.position.set(-W / 2 + f * W, 4 + Math.abs(Math.sin(f * 20)) * 2, 14); c.rotation.z = t * 2 + i; });
      back.forEach((c, i) => { const f = (t * 0.04 + i / back.length) % 1; c.position.set(W / 2 - f * W, 4, -32); c.rotation.z = t * 2 + i; });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
