// Tàu / xe chạy trong ống hầm đã xong (cảnh toàn cảnh khi vận hành).
// { "type": "tunnel_traffic", "bore": "north", "kind": "train" | "cars", "at": 0.95, "dir": 1, "speed": 20,
//   "cars": 8 (số toa hoặc số xe), "color": 16777215, "lanes": [-1.8], "dy": -2.2 (độ cao sàn so với tâm ống) }
import * as THREE from 'three';
import { clipMat } from './tunnel_common.js';

export default function trafficProp(p) {
  const B = p.building, bore = B.bore(p.bore), M = clipMat(B.clipPlanes);
  const kind = p.kind || 'train', group = new THREE.Group();
  const n = p.cars ?? (kind === 'train' ? 8 : 24);
  const len = kind === 'train' ? (p.carLen ?? 20) : 4.4, h = kind === 'train' ? (p.carH ?? Math.min(4, bore.R * 0.7)) : 1.5, w = kind === 'train' ? (p.carW ?? Math.min(3, bore.R * 0.55)) : 1.9;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(len * 0.96, h, w), M(0xffffff, { roughness: 0.4 }), n);
  const band = new THREE.InstancedMesh(new THREE.BoxGeometry(len * 0.965, h * 0.22, w * 1.02), M(p.stripe ?? 0xe2332b), n);
  body.castShadow = true;
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) body.setColorAt(i, c.set(kind === 'train' ? (p.color ?? 0xf3f0e6) : [0xe2332b, 0x2f7fd6, 0xffffff, 0xffc21a, 0x41b883, 0x30343a][i % 6]));
  group.add(body, band);
  const dy = p.dy ?? (bore.shape === 'box' ? -bore.h / 2 + (bore.lining?.t ?? 1.2) + 0.4 : -bore.R * 0.62 + 0.2);
  const lanes = p.lanes ?? (kind === 'train' ? [0] : [-1.8]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), ZA = new THREE.Vector3(0, 0, 1);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const x0 = p.x0 ?? bore.x0, x1 = p.x1 ?? bore.x1, span = x1 - x0;
  const head = new THREE.Vector3();
  function update(ctx) {
    group.visible = ctx.progress >= (p.at ?? 0.95);
    if (!group.visible) return;
    const sp = p.speed ?? (kind === 'train' ? 22 : 16), dir = p.dir ?? 1;
    for (let i = 0; i < n; i++) {
      let d;
      if (kind === 'train') d = ((ctx.t * sp) % (span + n * len * 2)) - n * len + i * len;
      else d = ((i * span / n * 1.37 + ctx.t * sp) % span);
      if (d < 0 || d > span) { body.setMatrixAt(i, zero); band.setMatrixAt(i, zero); continue; }
      const x = dir > 0 ? x0 + d : x1 - d, y = bore.axisY(x), sl = Math.atan2(bore.axisY(x + 1) - bore.axisY(x - 1), 2);
      q.setFromAxisAngle(ZA, sl);
      ps.set(x, y + dy + h / 2, bore.z + lanes[i % lanes.length]); m4.compose(ps, q, s1);
      body.setMatrixAt(i, m4);
      if (i === 0 || (kind === 'train' && i === n - 1 && head.x === 0)) head.set(x, y + dy + h, bore.z);
      ps.y -= h * 0.1; m4.compose(ps, q, s1); band.setMatrixAt(i, m4);
    }
    body.instanceMatrix.needsUpdate = band.instanceMatrix.needsUpdate = true;
  }
  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  return { group, update, anchor: () => head.clone() };
}
