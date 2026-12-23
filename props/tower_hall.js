// Sảnh nhà ga dựng cảnh (diorama đặt riêng, quay từ bên trong): sàn, lưới cột, quầy làm thủ tục, khách, trần có dải
// cửa trời. Tuỳ chọn kể chuyện: smoke (tầng hầm có ống hút khói đi XUỐNG dưới sàn, khói xám, mặt cắt mở một bên),
// cables (máng cáp chằng chịt trên trần), defects (dấu đỏ rải trên tường, trần), people: 0 (nhà ga vắng).
// { type: 'tower_hall', id, pos, size: [w, d], h: 14, people: 40, counters: 4, smoke, cables, defects: 0, roof: 'lotus'|'box', seed }
// Neo: "<id>:0" = giữa sảnh ngang tầm mắt, "<id>:1" = cụm quầy, "<id>:2" = ống khói dưới sàn.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { rng } from '../kit/noise.js';

const box = (w, h, d, c, x, y, z, o) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y, z); return m; };

export default function towerHall({ size = [90, 60], h = 14, people = 40, counters = 4, smoke = false, cables = false, defects = 0, roof = 'box', seed = 9 }) {
  const g = new THREE.Group(), r = rng(seed), [W, D] = size;
  g.add(box(W, 0.6, D, 0xd9d6cf, 0, -0.3, 0));                         // sàn đá sáng
  g.add(box(W, 0.8, 1, 0x9fb3c4, 0, h, -D / 2));                      // dầm biên sau
  const ceil = roof === 'lotus' ? 0xe8d2a8 : 0xf2f2ee;
  for (let i = 0; i < 6; i++) g.add(box(W, 0.6, D / 6 - 2, ceil, 0, h + 0.3, -D / 2 + (i + 0.5) * D / 6)); // trần, khe cửa trời giữa các tấm
  const glass = { transparent: true, opacity: 0.55, roughness: 0.1 };
  g.add(box(W, h, 0.4, PALETTE.glass, 0, h / 2, -D / 2, glass), box(W, h, 0.4, PALETTE.glass, 0, h / 2, D / 2, glass)); // vách kính bốn phía
  g.add(box(0.4, h, D, PALETTE.glass, -W / 2, h / 2, 0, glass), box(0.4, h, D, PALETTE.glass, W / 2, h / 2, 0, glass));
  for (const z of [-D / 2, D / 2]) g.add(box(W, 1.2, 0.6, 0x5b6b7c, 0, 0.6, z));    // chân tường
  for (const x of [-W / 2, W / 2]) g.add(box(0.6, 1.2, D, 0x5b6b7c, x, 0.6, 0));
  const colGeo = new THREE.CylinderGeometry(0.6, 0.8, h, 12);
  for (let x = -W / 2 + 8; x <= W / 2 - 8; x += 16) for (let z = -D / 2 + 10; z <= D / 2 - 10; z += 18) {
    const c = mesh(colGeo, mat(0xffffff)); c.position.set(x, h / 2, z); g.add(c);
  }
  for (let k = 0; k < counters; k++) {                                // dãy quầy thủ tục
    const z = -D / 2 + 12 + k * 7;
    g.add(box(W * 0.55, 1.1, 1.4, 0x2f7fd6, -W * 0.1, 0.55, z), box(W * 0.55, 0.12, 1.6, 0xf0efe9, -W * 0.1, 1.16, z));
    g.add(box(1.2, 2.6, 0.2, 0x1d2733, -W * 0.1 - W * 0.25, 2.4, z));  // bảng số quầy
  }
  const shirts = [0xe8473d, 0x2f7fd6, 0xf3f0e6, 0x3aa856, 0xffc21a, 0x9b59b6, 0x1d2733];
  for (let i = 0; i < people; i++) {
    const w = makeWorker({ shirt: shirts[i % shirts.length], pants: r() > 0.5 ? 0x2f4058 : 0x6b5a4a, hat: 'none', skin: r() > 0.5 ? PALETTE.skin : PALETTE.skinDark });
    setWorkerPose(w, r() > 0.5 ? 'walk' : 'stand', r());
    w.position.set((r() - 0.5) * W * 0.85, 0, (r() - 0.4) * D * 0.8); w.rotation.y = r() * 6.28;
    if (r() > 0.6) w.add(box(0.45, 0.6, 0.3, 0x34495e, 0.35, 0.3, 0)); // vali
    g.add(w);
  }
  if (cables) {                                                       // máng cáp chằng chịt dưới trần
    const cols = [0xe8473d, 0xffc21a, 0x2f7fd6, 0x3aa856, 0xff7a1a, 0x1d2733];
    for (let k = 0; k < 7; k++) {
      const z = -D / 2 + 8 + k * (D - 16) / 6, y = h - 1.4 - (k % 3) * 0.7;
      g.add(box(W * 0.9, 0.15, 1.2, PALETTE.steel, 0, y, z));
      for (let c = 0; c < 6; c++) { const cb = box(W * 0.9, 0.12, 0.12, cols[(c + k) % 6], 0, y + 0.15, z - 0.45 + c * 0.18); cb.rotation.y = (r() - 0.5) * 0.06; g.add(cb); }
      for (let c = 0; c < 3; c++) { const d = box(0.12, 2.2, 0.12, cols[(c + k) % 6], (r() - 0.5) * W * 0.8, y - 1.1, z); d.rotation.z = (r() - 0.5) * 0.8; g.add(d); } // cáp thả lòng thòng
    }
  }
  if (defects) {
    const m = mat(0xe8473d, { emissive: 0xe8473d, emissiveIntensity: 0.6 });
    for (let i = 0; i < defects; i++) {
      const s = mesh(new THREE.SphereGeometry(0.9, 10, 8), m);
      const onWall = r() < 0.5;
      s.position.set((r() - 0.5) * W * 0.9, onWall ? 1 + r() * (h - 2) : h - 0.3, onWall ? -D / 2 + 0.4 : (r() - 0.5) * D * 0.9);
      g.add(s);
    }
  }
  let puffs = null;
  if (smoke) {                                                        // tầng hầm + ống hút khói đi xuống
    g.add(box(W, 0.6, D, 0x8a8f94, 0, -9, 0));
    g.add(box(0.6, 9, D, 0x6c7a89, -W / 2, -4.6, 0), box(W, 9, 0.6, 0x6c7a89, 0, -4.6, D / 2));
    const duct = mesh(new THREE.BoxGeometry(3, 3, D * 0.7), mat(0xb9bcc2)); duct.position.set(0, -6.5, 0); g.add(duct);
    const riser = mesh(new THREE.BoxGeometry(3, 9, 3), mat(0xb9bcc2)); riser.position.set(0, -2.6, -D * 0.35); g.add(riser);
    const fan = mesh(new THREE.CylinderGeometry(2, 2, 1, 16), mat(PALETTE.truckOrange)); fan.rotation.x = Math.PI / 2; fan.position.set(0, -6.5, D * 0.36); g.add(fan);
    puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8c8c8c, transparent: true, opacity: 0.55, roughness: 1 }), 40);
    g.add(puffs);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const A = [new THREE.Vector3(0, 1.7, 0), new THREE.Vector3(-W * 0.1, 1.5, -D / 2 + 14), new THREE.Vector3(0, -6.5, -D * 0.35)];
  return {
    group: g,
    update({ t }) {
      if (!puffs) return;
      for (let i = 0; i < 40; i++) {                                   // khói bốc dưới trần rồi bị hút xuống ống
        const k = ((t * 0.15 + i / 40) % 1), x = Math.sin(i * 7.3) * W * 0.3 * (1 - k);
        const y = k < 0.5 ? h - 2 - k * 4 : h - 4 - (k - 0.5) * 2 * (h + 2.5);
        const z = -D * 0.35 + Math.cos(i * 3.1) * D * 0.2 * (1 - k);
        const s = 1.2 + 1.5 * (1 - k);
        puffs.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
    anchor: i => g.localToWorld(A[i % 3].clone()),
  };
}
