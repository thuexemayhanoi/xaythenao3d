// So sánh khối đá đào ra (đống đá) với Đại Kim tự tháp Giza, cùng tỉ lệ thể tích: đống đá gấp `ratio` lần thể tích tháp.
// Băng tải chở đá từ cửa hầm ra đống; một phần đi vào trạm nghiền làm cốt liệu bê tông.
// { type: 'water_muck', id, pos, rotY, ratio: 5.8 (15 triệu m³ / ~2,6 triệu m³), scale: 0.5 }
// Neo ":0" giữa hai khối, ":1" đỉnh tháp, ":2" đỉnh đống đá, ":3" băng tải.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';

export default function waterMuck(p) {
  const k = p.scale ?? 0.5, ratio = p.ratio ?? 5.8, group = new THREE.Group();
  // pyramid: base 230 m, height 146 m → V ≈ 2.58 million m³
  const pb = 230 * k, ph = 146 * k;
  const pyr = mesh(new THREE.ConeGeometry(pb / Math.SQRT2, ph, 4, 1), mat(PALETTE.limestone)); pyr.rotation.y = Math.PI / 4; pyr.position.set(-pb * 0.9, ph / 2, 0); group.add(pyr);
  // rock pile: cone with the same height ratio as a natural spoil heap (h = 0.45 r), volume ratio × pyramid
  const Vp = pb * pb * ph / 3, Vr = Vp * ratio, r = Math.cbrt(3 * Vr / (Math.PI * 0.45)), h = 0.45 * r;
  const pile = mesh(new THREE.ConeGeometry(r, h, 28, 4), mat(0x8d8577, { flatShading: true })); pile.position.set(r * 0.9, h / 2, 0); group.add(pile);
  const g = mesh(new THREE.BoxGeometry(4000, 2, 4000), mat(0xb9a67e)); g.position.y = -1; group.add(g);
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(0x7a7266, { flatShading: true }), 120), m4 = new THREE.Matrix4();
  for (let i = 0; i < 120; i++) { const a = i * 2.4, rr = r * (0.3 + (i % 10) / 12); const y = Math.max(1, h * (1 - rr / r)); const s = 2 + (i % 4); m4.makeScale(s, s * 0.7, s); m4.setPosition(r * 0.9 + Math.cos(a) * rr, y, Math.sin(a) * rr); rocks.setMatrixAt(i, m4); }
  group.add(rocks);
  // conveyor from a portal to the pile top
  const portal = mesh(new THREE.BoxGeometry(30, 26, 30), mat(0xd6d1c6)); portal.position.set(r * 0.9 + r + 120, 13, -60); group.add(portal);
  const hill = mesh(new THREE.ConeGeometry(260, 220, 7), mat(0x6f9e48)); hill.position.set(r * 0.9 + r + 300, 110, -160); group.add(hill);
  const cx0 = r * 0.9 + r + 100, cx1 = r * 0.9 + r * 0.15, cy1 = h * 0.85, len = Math.hypot(cx0 - cx1, cy1);
  const conv = mesh(new THREE.BoxGeometry(len, 1.5, 4), mat(0x2b2f35)); conv.position.set((cx0 + cx1) / 2, cy1 / 2 + 2, -20); conv.rotation.z = -Math.atan2(cy1, cx0 - cx1); group.add(conv);
  const bits = Array.from({ length: 14 }, () => { const b = mesh(new THREE.DodecahedronGeometry(1.3, 0), mat(0x7a7266)); group.add(b); return b; });
  const crusher = mesh(new THREE.BoxGeometry(30, 22, 24), mat(PALETTE.craneYellow)); crusher.position.set(cx0 - 40, 11, 40); group.add(crusher);
  const A = [new THREE.Vector3(0, ph * 0.6, 0), new THREE.Vector3(-pb * 0.9, ph, 0), new THREE.Vector3(r * 0.9, h, 0), new THREE.Vector3((cx0 + cx1) / 2, cy1 / 2, -20)];
  return {
    group,
    update(ctx) {
      bits.forEach((b, i) => { const f = (ctx.t * 0.05 + i / bits.length) % 1; b.position.set(cx0 + (cx1 - cx0) * f, 3.5 + cy1 * f, -20); });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
