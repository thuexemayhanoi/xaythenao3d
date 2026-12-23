// Mặt cắt đất nền đảo nhân tạo trên đáy vịnh (kiểu Kansai), chiều đứng phóng đại: nước, sét mềm, các tầng đất cứng;
// thảm cát phủ đáy, lưới giếng cát xuyên sét (nước thoát lên), đất đắp phía trên lún dần, vạch cao độ cũ mờ.
// { type: 'water_soil', id, pos, rotY, width: 120, vScale: 2, water: 18, clay: 20, mode: 'seabed'|'mat'|'drains'|'settle'|'deep',
//   grow: [p0, p1] (progress; bỏ trống = theo u), settle: 9.8 (m lún cuối), fill: 33 (m đất đắp),
//   labels: false | [nhãn lớp nước, nhãn lớp giữa, nhãn lớp dưới], clayColor }
// seabed: chỉ nước + các lớp đất. mat: sà lan rải thảm cát 1,5 m. drains: giếng cát mọc theo lưới, giọt nước thoát lên.
// settle: đất đắp đã có, lún dần, vạch cao độ ban đầu mờ. deep: thêm các tầng Pleistocene sâu tới ~400 m (nén tỷ lệ).
// Mặt cắt quay về +z. Neo ":0" giữa mặt cắt, ":1" một giếng cát, ":2" mặt đất đắp, ":3" đáy sâu, ":4" sà lan.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
function textPlane(text, h) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, font = `800 ${px}px 'Be Vietnam Pro', sans-serif`;
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 56; c.height = px * 1.5;
  g.fillStyle = 'rgba(20,24,30,0.85)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill();
  g.font = font; g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.fillText(text, 28, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(h * c.width / c.height, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, fog: false }));
}

export default function waterSoil(p) {
  const W = p.width ?? 120, V = p.vScale ?? 2, Hw = (p.water ?? 18) * V, Hc = (p.clay ?? 20) * V, D = 40, mode = p.mode ?? 'seabed';
  const group = new THREE.Group();
  const layer = (y0, y1, c, d = D, o) => { const m = mesh(new THREE.BoxGeometry(W, y1 - y0, d), mat(c, o)); m.position.set(0, (y0 + y1) / 2, -d / 2); group.add(m); return m; };
  // strata below clay
  const deep = mode === 'deep';
  const strata = deep ? [[0xb5946a, 30], [0x8f7653, 26], [0xa58a62, 34], [0x7d6648, 30], [0x9a8158, 40]] : [[0xb5946a, 14], [0x8f7653, 10]];
  let y = -Hc;
  strata.forEach(([c, h]) => { layer(y - h, y, c); y -= h; });
  const bottom = y;
  const clay = layer(-Hc, 0, p.clayColor ?? 0xc9a982);
  // layer labels + boundary lines on the cut face
  const lab = (txt, yy) => { const t = textPlane(txt, 4.5); t.position.set(W * 0.22, yy, 0.4); group.add(t); };
  const line = yy => { const l = mesh(new THREE.BoxGeometry(W, 0.5, 0.3), mat(0x3b2f24)); l.position.set(0, yy, 0.2); group.add(l); };
  if (p.labels !== false) {
    const LT = Array.isArray(p.labels) ? p.labels : [`nước sâu ~${p.water ?? 18} m`, `sét mềm ~${p.clay ?? 20} m`, deep ? 'các tầng Pleistocene, tới ~400 m' : 'đất cứng'];
    lab(LT[0], Hw * 0.5); lab(LT[1], -Hc * 0.5);
    lab(LT[2], deep ? (bottom - Hc) / 2 : -Hc - 12);
    line(0); line(-Hc); let yy = -Hc; strata.forEach(([, h]) => { yy -= h; line(yy); });
  }
  // water column
  const water = layer(0, Hw, PALETTE.water, D, { transparent: true, opacity: 0.55 });
  // sand mat
  const matL = layer(0, 1.5 * V, 0xe9d49b); matL.scale.x = 0.001;
  // sand drains: grid of vertical columns through the clay (front row on the cut face)
  const nd = 13, drains = [];
  for (let i = 0; i < nd; i++) for (let k = 0; k < 3; k++) {
    const d = mesh(new THREE.CylinderGeometry(1.3, 1.3, Hc, 10), mat(k === 0 ? 0xfff1c2 : 0xe8d49e)); d.position.set(-W / 2 + 6 + i * (W - 12) / (nd - 1), -Hc / 2, -1.2 - k * 8); group.add(d); drains.push(d);
  }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 6, 4), mat(0x2f8fd6), 60), m4 = new THREE.Matrix4(); group.add(drops);
  // fill above (island body), settling
  const fill = layer(0, 1, 0xd9b77a); fill.visible = false;
  const ghost = mesh(new THREE.BoxGeometry(W + 4, 0.6, D + 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); group.add(ghost); ghost.visible = false;
  const arrows = [];
  for (let i = 0; i < 4; i++) { const a = mesh(new THREE.ConeGeometry(1.6, 4, 8), mat(0xe8473d)); a.rotation.x = Math.PI; group.add(a); arrows.push(a); a.visible = false; }
  // barge spreading sand (mat mode)
  const barge = new THREE.Group(); group.add(barge); barge.visible = mode === 'mat';
  const hull = mesh(new THREE.BoxGeometry(22, 3, 12), mat(0x34495e)); barge.add(hull);
  const sandFall = mesh(new THREE.CylinderGeometry(1.5, 4, 1, 10, 1, true), mat(0xe9d49b, { transparent: true, opacity: 0.7, side: THREE.DoubleSide })); barge.add(sandFall);
  const FILL = (p.fill ?? 33) * V * 0.5, SET = (p.settle ?? 9.8) * V;
  const A = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(drains[6].position.x, -Hc / 2, 0.5), new THREE.Vector3(0, Hw, 0), new THREE.Vector3(0, bottom, 0), new THREE.Vector3()];
  return {
    group,
    update(ctx) {
      const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01(ctx.u * 1.15);
      const t = ctx.t;
      const showMat = mode !== 'seabed' && mode !== 'deep';
      const mf = mode === 'mat' ? g : showMat ? 1 : 0;
      matL.visible = mf > 0.01; matL.scale.x = Math.max(0.001, mf); matL.position.x = -W / 2 + W * mf / 2;
      barge.position.set(-W / 2 + W * mf, Hw + 1, -D / 2); sandFall.scale.y = Hw - 1.5 * V; sandFall.position.y = -(Hw - 1.5 * V) / 2 - 1;
      A[4].copy(barge.position);
      const df = mode === 'drains' ? g : (mode === 'settle' || mode === 'deep') ? 1 : 0;
      drains.forEach((d, i) => { const col = i / 3 | 0; const f = clamp01(df * 1.4 - col / 13 * 0.4); d.visible = f > 0.01; d.scale.y = Math.max(0.01, f); d.position.y = -Hc + Hc * f / 2; });
      // water drops rising through drains
      const wet = mode === 'drains' || mode === 'settle';
      for (let i = 0; i < 60; i++) {
        const d = drains[(i * 3) % drains.length], f = (t * 0.15 + i * 0.137) % 1;
        if (wet && d.visible && d.position.z > -2) m4.makeTranslation(d.position.x + Math.sin(i) * 0.3, -Hc + f * (Hc + 1.5 * V), 0.6); else m4.makeScale(0, 0, 0);
        drops.setMatrixAt(i, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
      // settling fill
      const settling = mode === 'settle' || mode === 'deep';
      fill.visible = settling; ghost.visible = settling;
      if (settling) {
        const s = SET * (mode === 'settle' ? g : 1);
        clay.scale.y = (Hc - s * 0.85) / Hc; clay.position.y = -Hc + (Hc - s * 0.85) / 2;
        const top = Hw + FILL * 0.25 - s;
        fill.scale.y = top - (1.5 * V - s * 0.85); fill.position.y = (top + 1.5 * V - s * 0.85) / 2;
        matL.position.y = 0.75 * V - s * 0.85;
        ghost.position.set(0, Hw + FILL * 0.25, -D / 2);
        arrows.forEach((a, i) => { a.visible = true; a.position.set(-W * 0.3 + i * W * 0.2, top + 6, 2); });
        A[2].set(0, top, 0);
      }
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
