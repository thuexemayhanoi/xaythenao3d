// Mặt cắt dọc dãy núi với đường hầm đáy (kiểu Gotthard), thu gọn chiều dài: núi đá nhiều lớp, cỏ trên đỉnh, hầm mới nằm thấp
// gần như phẳng, tuyến hầm cũ (cam) nằm cao trên sườn, giếng Sedrun từ đỉnh xuống có thang máy, hai trạm đa năng chia tuyến.
// { type: 'water_alpsec', id, pos, rotY, mode: 'base'|'old'|'heat'|'plan'|'drive'|'done', grow: [p0,p1] (drive; trống = theo u),
//   marks: [[x, y, 'chữ'], ...] }
// Mặt cắt quay về +z; tuyến chạy dọc x từ cửa Bắc (-x) tới cửa Nam (+x). Khối đá kéo sâu xuống để kín khung.
// Neo ":0" giữa hầm, ":1" cửa Bắc, ":2" cửa Nam, ":3" giếng Sedrun (đỉnh), ":4" điểm sâu nhất, ":5" điểm gặp nhau, ":6" tuyến cũ, ":7" đáy giếng.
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
const SURF = [[-1700, 0], [-1450, 0], [-1300, 120], [-1050, 380], [-800, 560], [-450, 760], [-200, 800], [50, 700], [350, 880], [600, 900], [850, 640], [1100, 380], [1300, 140], [1450, 0], [1700, 0]];
export const surfAt = x => { for (let i = 1; i < SURF.length; i++) if (x <= SURF[i][0]) { const [a, ya] = SURF[i - 1], [b, yb] = SURF[i]; return ya + (yb - ya) * (x - a) / (b - a); } return 0; };

export default function waterAlpsec(p) {
  const mode = p.mode ?? 'base', T = 260, BOT = -3000, group = new THREE.Group();
  const N0 = -1450, S0 = 1450, TY = 3, tunY = x => TY + 20 * (1 - Math.abs(x) / 1450);
  // rock block: surface profile extruded back along -z, vertex colours by depth (heat mode turns the deep core orange-red)
  const sh = new THREE.Shape(); sh.moveTo(SURF[0][0], BOT); SURF.forEach(([x, y]) => sh.lineTo(x, y)); sh.lineTo(SURF[SURF.length - 1][0], BOT); sh.lineTo(SURF[0][0], BOT);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 1, steps: 1 }); geo.translate(0, 0, -T);
  // subdivide colour by sampling a grid: ExtrudeGeometry has few vertices, so build the face as a fine plane instead
  const FH = 900 - BOT, nx = 170, ny = 200, face = new THREE.PlaneGeometry(3400, FH, nx, ny), pos = face.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const heat = mode === 'heat';
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), yy = pos.getY(i) + (FH / 2 + BOT), s = surfAt(x), y = Math.min(yy, s), d = s - y;
    pos.setY(i, y - (FH / 2 + BOT)); pos.setZ(i, 0.3);
    const band = Math.floor((y + x * 0.12 + Math.sin(x / 90) * 25) / 70) % 4;
    if (d < 14 && s > 5) c.setHex(s > 650 ? 0xf1f3f5 : 0x6f9e48);       // snow on the high tops, meadow below
    else c.setHex([0x8d8577, 0x867e71, 0x938a7c, 0x80796d][(band + 4) % 4]);
    if (heat && d > 60 && y > -250) c.lerp(new THREE.Color(0xff5a2a), clamp01((d - 60) / 700) * 0.85);
    col.set([c.r, c.g, c.b], i * 3);
  }
  face.setAttribute('color', new THREE.BufferAttribute(col, 3)); face.computeVertexNormals();
  const faceM = mesh(face, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: 0x222222 })); faceM.position.y = FH / 2 + BOT; group.add(faceM);
  const body = mesh(geo, mat(0x7f786c)); body.position.z = -0.1; group.add(body);
  // grass cap on top of the block (thin extruded ribbon of the surface)
  const top = new THREE.Shape(); SURF.forEach(([x, y], i) => (i ? top.lineTo(x, y) : top.moveTo(x, y))); for (let i = SURF.length - 1; i >= 0; i--) top.lineTo(SURF[i][0], SURF[i][1] - 6);
  const tg = new THREE.ExtrudeGeometry(top, { depth: T, bevelEnabled: false }); tg.translate(0, 0, -T);
  group.add(mesh(tg, mat(0x6f9e48)));
  // valley floors and lakes beyond both portals
  for (const s of [-1, 1]) { const v = mesh(new THREE.BoxGeometry(8000, 4, 14000), mat(0x7cae54)); v.position.set(s * (1700 + 4000), -2, 0); group.add(v); }
  { const v = mesh(new THREE.BoxGeometry(3400, 4, 7000), mat(0x7cae54)); v.position.set(0, -2, -T - 3500); group.add(v); }
  // new base tunnel: dark strip on the face (+ glow), only where it has been dug
  const tun = mesh(new THREE.BoxGeometry(1, 12, 1.2), mat(0x1f2328)); group.add(tun);
  const glow = mesh(new THREE.BoxGeometry(1, 4, 1.4), mat(0xffd21f, { emissive: 0xffb000, emissiveIntensity: 1 })); group.add(glow);
  const drives = [[N0, 1], [-200, -1], [-200, 1], [600, -1], [600, 1], [S0, -1]];   // portals, Sedrun, Faido
  const segs = drives.map(() => { const m = mesh(new THREE.BoxGeometry(1, 12, 1.2), mat(0x1f2328)); group.add(m); return m; });
  const tbms = drives.map(() => { const m = mesh(new THREE.BoxGeometry(26, 14, 2), mat(PALETTE.craneYellow, { emissive: 0xffaa00, emissiveIntensity: 0.4 })); group.add(m); return m; });
  // old tunnel: orange, high on the slope
  const old = mesh(new THREE.BoxGeometry(480, 9, 1.4), mat(0xff7a1a, { emissive: 0xff7a1a, emissiveIntensity: 0.5 })); old.position.set(-650, 470, 0.8); group.add(old);
  const oldRamp = [[-1450, 0, -900, 470], [-400, 470, 0, 470]].map(([a, ya, b, yb]) => { const m = mesh(new THREE.BoxGeometry(Math.hypot(b - a, yb - ya), 5, 1.4), mat(0xffb070)); m.position.set((a + b) / 2, (ya + yb) / 2 + 6, 0.7); m.rotation.z = Math.atan2(yb - ya, b - a); group.add(m); return m; });
  // Sedrun shaft + lift cage, multifunction stations
  const shaftTop = surfAt(-200), sh2 = mesh(new THREE.BoxGeometry(14, shaftTop - TY, 1.2), mat(0x2b2e33)); sh2.position.set(-200, (shaftTop + TY) / 2, 0.6); group.add(sh2);
  const cage = mesh(new THREE.BoxGeometry(12, 16, 1.6), mat(0xffd21f, { emissive: 0xffb000, emissiveIntensity: 0.6 })); group.add(cage);
  const head = mesh(new THREE.BoxGeometry(30, 40, 30), mat(0x9aa3ad)); head.position.set(-200, shaftTop + 20, -20); group.add(head);
  const stations = [-200, 600].map(x => { const m = mesh(new THREE.BoxGeometry(90, 22, 1.6), mat(0x2f7fd6, { emissive: 0x2f7fd6, emissiveIntensity: 0.5 })); m.position.set(x, tunY(x), 0.9); group.add(m); return m; });
  const secCols = [0xe8473d, 0x3aa856, 0xffc21a];
  const sections = [[N0, -200], [-200, 600], [600, S0]].map(([a, b], i) => { const m = mesh(new THREE.BoxGeometry(b - a, 6, 1.5), mat(secCols[i], { emissive: secCols[i], emissiveIntensity: 0.6 })); m.position.set((a + b) / 2, tunY((a + b) / 2) + 12, 1); group.add(m); return m; });
  // portals (concrete frames at the valley floors)
  for (const x of [N0, S0]) { const f = mesh(new THREE.BoxGeometry(30, 30, 40), mat(0xd6d1c6)); f.position.set(x + (x < 0 ? -12 : 12), 15, -14); group.add(f); const hole = mesh(new THREE.BoxGeometry(2, 14, 12), mat(0x111111)); hole.position.set(x + (x < 0 ? 3.2 : -3.2) , 13, 0); group.add(hole); }
  // trains (done)
  const trains = [0, 1].map(i => { const t = mesh(new THREE.BoxGeometry(80, 8, 1.6), mat(i ? 0xe8473d : 0xf3f0e6, { emissive: i ? 0xe8473d : 0xffffff, emissiveIntensity: 0.4 })); group.add(t); return t; });
  // labels
  (p.marks || []).forEach(([x, y, txt, h]) => { const t = textPlane(txt, h ?? 40); t.position.set(x, y, 3); group.add(t); });
  const meetX = 200;
  const flash = mesh(new THREE.SphereGeometry(22, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.85 })); flash.position.set(meetX, TY + 30, 2); group.add(flash);
  const A = [new THREE.Vector3(0, TY + 20, 0), new THREE.Vector3(N0, 15, 0), new THREE.Vector3(S0, 15, 0), new THREE.Vector3(-200, shaftTop, 0), new THREE.Vector3(600, 400, 0), new THREE.Vector3(meetX, tunY(meetX), 0), new THREE.Vector3(-650, 470, 0), new THREE.Vector3(-200, TY + 20, 0)];
  return {
    group,
    update(ctx) {
      const t = ctx.t, g = mode === 'drive' ? (p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01((ctx.u ?? 0) * 1.1)) : 1;
      const full = mode !== 'drive';
      tun.visible = full; tun.scale.x = S0 - N0; tun.position.set(0, TY + 10, 0.6);
      glow.visible = full && (mode === 'base' || mode === 'done' || mode === 'plan'); glow.scale.x = S0 - N0; glow.position.set(0, TY + 10, 0.9);
      // drive fronts: from each start toward the neighbouring meeting points
      const limits = [[-200, -1], [N0, 1], [meetX, -1], [-200, 1], [S0, -1], [meetX, 1]];
      drives.forEach(([x0, dir], i) => {
        const goal = i === 0 ? -200 : i === 1 ? N0 + 1 : i === 2 ? meetX : i === 3 ? -200 : i === 4 ? S0 - 1 : meetX;
        const span = Math.abs(goal - x0), len = span * g;
        const a = x0, b = x0 + Math.sign(goal - x0) * len;
        segs[i].visible = !full && len > 1; segs[i].scale.x = Math.max(1, len); segs[i].position.set((a + b) / 2, tunY((a + b) / 2) + 10, 0.6);
        tbms[i].visible = !full && g < 1 && span > 20; tbms[i].position.set(b, tunY(b) + 10, 1);
      });
      flash.visible = mode === 'drive' && g > 0.93; flash.scale.setScalar(0.6 + (g - 0.93) * 8);
      old.visible = oldRamp[0].visible = oldRamp[1].visible = mode === 'old' || mode === 'base';
      const showShaft = mode !== 'heat';
      sh2.visible = head.visible = cage.visible = showShaft;
      const cy = TY + 10 + (Math.sin(t * 0.25) * 0.5 + 0.5) * (shaftTop - TY - 20); cage.position.set(-200, cy, 1);
      stations.forEach(s => (s.visible = mode === 'plan' || mode === 'done'));
      sections.forEach(s => (s.visible = mode === 'plan'));
      trains.forEach((tr, i) => { tr.visible = mode === 'done'; const f = ((t * 0.03 + i * 0.5) % 1); const x = i ? S0 - f * (S0 - N0) : N0 + f * (S0 - N0); tr.position.set(x, tunY(x) + 10, 1.4); });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
