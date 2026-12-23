// Đảo công trường giữa cửa sông với hố đúc khô sâu dưới mực nước biển: đê bao giữ nước, cốt thép rồi bê tông đổ vào khuôn,
// trụ đúc sẵn xếp hàng; cuối cùng hố được cho ngập để tàu cẩu vào lấy trụ.
// { type: 'water_casting', id, pos, rotY, island: [p0, p1] (đảo mọc lên), cast: [p0, p1] (đúc trụ), flood: [p0, p1], rows: 3, cols: 6, vScale: 1 }
// Neo ":0" giữa hố đúc, ":1" trụ đang đổ bê tông, ":2" đê bao.
import * as THREE from 'three';
import { mat, mesh } from '../kit/materials.js';
import { makeWater, WATER } from './sea.js';

const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export default function waterCasting(p) {
  const rows = p.rows ?? 3, cols = p.cols ?? 6, bw = cols * 60 + 60, bd = rows * 55 + 60, depth = 15, top = 6;
  const group = new THREE.Group();
  const isl = new THREE.Group(); group.add(isl);
  // island ring (four dikes) and ground pad around the basin
  const ring = mat(0x86b85c), sand = mat(0xe6c98a);
  const pad = (w, d, x, z) => { const m = mesh(new THREE.BoxGeometry(w, top + 20, d), ring); m.position.set(x, top - (top + 20) / 2, z); isl.add(m); };
  pad(bw + 260, 130, 0, -(bd / 2 + 65)); pad(bw + 260, 130, 0, bd / 2 + 65); pad(130, bd, -(bw / 2 + 65), 0); pad(130, bd, bw / 2 + 65, 0);
  const beach = mesh(new THREE.CylinderGeometry(bw * 0.95, bw * 1.15, 22, 40), sand); beach.position.y = -10; beach.scale.z = (bd + 260) / (bw * 1.9); isl.add(beach);
  const floor = mesh(new THREE.BoxGeometry(bw, 2, bd), mat(0xb9b2a5)); floor.position.y = -depth - 1; isl.add(floor);
  for (const [w, d, x, z] of [[bw, 4, 0, -bd / 2], [bw, 4, 0, bd / 2], [4, bd, -bw / 2, 0], [4, bd, bw / 2, 0]]) { const m = mesh(new THREE.BoxGeometry(w, depth + top, d), mat(0xa58a60)); m.position.set(x, (top - depth) / 2, z); isl.add(m); }
  // piers being cast: rebar cage (wire frame) -> concrete
  const piers = [];
  for (let i = 0; i < rows * cols; i++) {
    const x = -bw / 2 + 60 + (i % cols) * 60, z = -bd / 2 + 55 + Math.floor(i / cols) * 55;
    const g = new THREE.Group(); g.position.set(x, -depth, z); isl.add(g);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(18, 38, 8, 4, 8, 2), new THREE.MeshBasicMaterial({ color: 0xb5543b, wireframe: true })); cage.position.y = 19 + 6; g.add(cage);
    const foot = mesh(new THREE.BoxGeometry(40, 6, 22), mat(0xdcd8cf)); foot.position.y = 3; g.add(foot);
    const shaft = mesh(new THREE.BoxGeometry(18, 1, 8), mat(0xdcd8cf)); g.add(shaft);
    piers.push({ g, cage, shaft, foot, i });
  }
  const crane = new THREE.Group(); isl.add(crane);
  const leg = (x) => { const m = mesh(new THREE.BoxGeometry(3, 60, 3), mat(0xffc21a)); m.position.set(x, top + 30, 0); crane.add(m); };
  leg(-bw / 2 - 20); leg(bw / 2 + 20);
  const jib = mesh(new THREE.BoxGeometry(bw + 46, 4, 5), mat(0xffc21a)); jib.position.y = top + 60; crane.add(jib);
  const water = makeWater({ rect: [-bw / 2, -bd / 2, bw / 2, bd / 2], depth: 1, color: WATER.sea }); isl.add(water.mesh);
  let cur = 0;
  return {
    group,
    update(ctx) {
      const pr = ctx.progress;
      const iw = p.island ?? [0, 0.08], cw = p.cast ?? [0.1, 0.45], fw = p.flood ?? [0.45, 0.5];
      const g = sm(pr, iw[0], iw[1]); isl.position.y = (1 - g) * -(top + 22); isl.visible = g > 0.01;
      const c = Math.min(1, Math.max(0, (pr - cw[0]) / (cw[1] - cw[0]))) * piers.length;
      cur = Math.min(piers.length - 1, Math.floor(c));
      piers.forEach(o => { const k = c - o.i; const done = Math.min(1, Math.max(0, k)); o.g.visible = k > -1.5 && g > 0.5;
        o.cage.visible = k > -1.5 && done < 1; o.shaft.scale.y = Math.max(0.01, done * 38); o.shaft.position.y = 6 + done * 19; o.foot.visible = k > -1; });
      crane.position.z = -bd / 2 + 55 + Math.floor(cur / cols) * 55;
      const fl = sm(pr, fw[0], fw[1]); water.setSpan(-depth, -depth + fl * depth); water.mesh.visible = fl > 0.01;
    },
    anchor(i) { group.updateMatrixWorld(true); const o = piers[cur]; return [isl.localToWorld(new THREE.Vector3(0, -depth * 0.5, 0)), isl.localToWorld(o.g.position.clone().add(new THREE.Vector3(0, 25, 0))), isl.localToWorld(new THREE.Vector3(0, top, bd / 2 + 65))][i] || new THREE.Vector3(); },
  };
}
