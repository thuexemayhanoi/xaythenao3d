// Đoàn thuyền chở lương thực theo kênh cập bến kinh đô: thuyền gỗ chất đầy bao gạo nối đuôi nhau, bến đá, kho thóc lớn
// mái ngói, phu khuân bao từ thuyền vào kho.
// { type: 'water_grain', id, pos, rotY, boats: 7, length: 420, width: 36, granaries: 4,
//   modern: true → sà lan thép chở cát đá nối đuôi, thành phố cao tầng hai bờ (cảnh kênh ngày nay) }
// Kênh chạy dọc x, thuyền đi về +x tới bến ở cuối (x > length*0.25), kho ở bờ +z. Neo ":0" giữa, ":1" thuyền đầu, ":2" kho, ":3" phu, ":4" đoàn thuyền xa.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

function grainBoat(len) {
  const g = new THREE.Group();
  const hull = mesh(new THREE.BoxGeometry(len, 1.8, 4.4), mat(0x7a4f2a)); hull.position.y = 0.5; g.add(hull);
  const bow = mesh(new THREE.CylinderGeometry(0.1, 2.2, 3, 4), mat(0x7a4f2a)); bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.z = 0.7; bow.position.set(len / 2 + 1.4, 0.8, 0); g.add(bow);
  const sacks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.7, 0.9), mat(0xeadcb4), 30), m4 = new THREE.Matrix4();
  let k = 0; for (let l = 0; l < 2; l++) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { m4.makeRotationY((i + j + l) * 0.25); m4.setPosition(-len * 0.3 + i * 1.5 + l * 0.6, 1.8 + l * 0.7, -1.2 + j * 1.2); sacks.setMatrixAt(k++, m4); }
  sacks.count = k; sacks.castShadow = true; g.add(sacks);
  const mast = mesh(new THREE.CylinderGeometry(0.15, 0.15, 9, 6), mat(0x5a3d22)); mast.position.set(len * 0.25, 5.5, 0); g.add(mast);
  const sail = mesh(new THREE.PlaneGeometry(4, 6), mat(0xd8c9a0, { side: THREE.DoubleSide })); sail.position.set(len * 0.25, 6.5, 0); sail.rotation.y = Math.PI / 2; g.add(sail);
  return g;
}
function sandBarge(len) {
  const g = new THREE.Group();
  const hull = mesh(new THREE.BoxGeometry(len, 2.6, 7), mat(0x34495e)); hull.position.y = 0.6; g.add(hull);
  const rim = mesh(new THREE.BoxGeometry(len * 0.8, 0.8, 6), mat(0x22303d)); rim.position.set(-len * 0.05, 2.2, 0); g.add(rim);
  const pile = mesh(new THREE.ConeGeometry(3.2, 3, 10), mat(0xd8b77a)); pile.scale.x = len * 0.11; pile.position.set(-len * 0.05, 3.4, 0); g.add(pile);
  const cab = mesh(new THREE.BoxGeometry(4, 4, 5), mat(0xf3f0e6)); cab.position.set(len / 2 - 3, 3.8, 0); g.add(cab);
  const win = mesh(new THREE.BoxGeometry(4.1, 1, 5.1), mat(PALETTE.glass)); win.position.set(len / 2 - 3, 5, 0); g.add(win);
  return g;
}
function granary(w, d) {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(w + 2, 1.2, d + 2), mat(0xbdb5a4)); base.position.y = 0.6; g.add(base);
  const wall = mesh(new THREE.BoxGeometry(w, 8, d), mat(0xc9553f)); wall.position.y = 5.2; g.add(wall);
  const roof = mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 2, 6, 4), mat(0x4f5a66)); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.5, 1, d / Math.hypot(w, d) * 1.5); roof.position.y = 12; g.add(roof);
  const door = mesh(new THREE.BoxGeometry(3, 5, 0.3), mat(0x3a2416)); door.position.set(0, 3.7, -d / 2 - 0.1); g.add(door);
  return g;
}

export default function waterGrain(p) {
  const n = p.boats ?? 7, L = p.length ?? 420, W = p.width ?? 36, group = new THREE.Group();
  const bx = (w, h, d, c, x, y0, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y0 + h / 2, z); group.add(m); return m; };
  for (const s of [-1, 1]) bx(L + 120, 6, 160, 0x8fb45a, 0, -4.5, s * (W / 2 + 80));
  bx(L + 120, 3, W, 0x6e604a, 0, -6, 0);
  bx(L + 120, 3, W, PALETTE.water, 0, -3, 0, { transparent: true, opacity: 0.9 });
  const qx = L * 0.32, modern = !!p.modern;
  if (modern) {
    const tw = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), 80), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < 80; i++) { const s2 = i % 2 ? 1 : -1, h = 20 + ((i * 37) % 60), x = -L / 2 + ((i >> 1) % 20) * (L / 20) + 8, z = s2 * (W / 2 + 26 + ((i * 13) % 3) * 22);
      m.makeScale(14, h, 14); m.setPosition(x, 1.5 + h / 2, z); tw.setMatrixAt(i, m); tw.setColorAt(i, c.setHex([0xdfe6ee, 0x9fb8cc, 0xe9e1d0, 0xb9c4cf][i % 4])); }
    tw.castShadow = true; group.add(tw);
    for (const s2 of [-1, 1]) bx(L + 120, 0.6, 6, 0x9aa1a8, 0, 1.5, s2 * (W / 2 + 6));
  }
  if (!modern) {
  bx(120, 6.5, 14, 0xb8ae9c, qx, -4.5, W / 2 + 7);                    // stone quay
  for (let i = 0; i < 10; i++) bx(0.8, 2, 0.8, 0x5a3d22, qx - 55 + i * 12, 1, W / 2 + 0.8);  // bollards
  const ng = p.granaries ?? 4, gran = [];
  for (let i = 0; i < ng; i++) { const g = granary(26, 16); g.position.set(qx - 45 + i * 32, 1.5, W / 2 + 34); group.add(g); gran.push(g); }
  const piles = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.7, 0.9), mat(0xeadcb4), 60), m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { m4.makeRotationY(i * 0.4); m4.setPosition(qx - 50 + (i % 20) * 5, 2.4 + Math.floor(i / 20) * 0.7, W / 2 + 10 + (i % 3)); piles.setMatrixAt(i, m4); }
  group.add(piles);
  }
  const boats = Array.from({ length: n }, (_, i) => { const b = modern ? sandBarge(40) : grainBoat(16); group.add(b); return b; });
  const porters = Array.from({ length: modern ? 0 : 10 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0x2f4f7f : 0xd6c9a8, pants: 0x3a3a3a, hat: 'cloth' }); group.add(w);
    const s = mesh(new THREE.BoxGeometry(1, 0.6, 0.7), mat(0xeadcb4)); s.position.y = 1.95; w.add(s); w.userData.sack = s; return w; });
  const A = [new THREE.Vector3(0, 6, 0), new THREE.Vector3(), new THREE.Vector3(qx, 10, W / 2 + 34), new THREE.Vector3(qx, 3, W / 2 + 12), new THREE.Vector3(qx - 100, 3, 0)];
  return {
    group,
    update(ctx) {
      const t = ctx.t;
      boats.forEach((b, i) => {
        // docked boats at the quay first, the rest of the convoy coming up the canal
        const docked = !modern && i < 3;
        const x = modern ? L / 2 - 30 - i * 55 + ((t * 2) % 55) * (i % 2 ? -1 : 1) * 0 + ((t * 2) % 55) : docked ? qx + 30 - i * 22 : qx - 70 - (i - 3) * 30 + ((t * 1.2) % 30);
        b.position.set(x, 0, modern ? (i % 2 ? 7 : -7) : docked ? W / 2 - 4 : -4 + (i % 2) * 6); b.rotation.y = 0;
        b.position.y = Math.sin(t * 0.8 + i) * 0.15;
      });
      A[1].copy(boats[Math.min(3, n - 1)].position).add(new THREE.Vector3(0, 3, 0));
      porters.forEach((w, i) => {
        const f = (t * 0.06 + i / porters.length) % 1, back = f > 0.5, g = back ? (1 - f) * 2 : f * 2;
        w.position.set(qx - 40 + (i % 5) * 18, 1.5, W / 2 + 2 + g * 22); w.rotation.y = back ? Math.PI : 0;
        w.userData.sack.visible = !back; setWorkerPose(w, back ? 'walk' : 'carry', t * 2 + i);
      });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
