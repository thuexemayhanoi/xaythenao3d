// Mặt cắt sơ đồ kênh xả ngầm kiểu G-Cans: sông nhỏ tràn vào giếng đứng, nước theo hầm sâu chảy tới bể điều áp,
// trạm bơm đẩy ra sông lớn. Khối đất nhiều lớp, mặt cắt quay về +z, kéo sâu xuống dưới để không lộ trời.
// { type: 'water_gsec', id, pos, rotY, flood: true (nước chạy theo u), marks: true (vạch độ sâu: giếng/hầm/bể) }
// Neo ":0" giữa mặt cắt, ":1" giếng, ":2" hầm, ":3" bể, ":4" trạm bơm, ":5" sông lớn.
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

export default function waterGsec(p) {
  const group = new THREE.Group(), D = 80, X0 = -460, X1 = 460;
  const box = (x0, x1, y0, y1, c, z0 = -D, z1 = 0, o) => { const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat(c, { emissive: c, emissiveIntensity: 0.3, ...o })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); group.add(m); return m; };
  // geometry of voids (x ranges): shaft, tunnel, tank, pump; they are cut out of the layers by building layers in pieces
  const SH = [-330, -298], TK = [100, 220], PU = [250, 290], TUy = [-55, -44], SHb = -72, TKb = -22;
  const layers = [[0, -12, 0x9c8a63], [-12, -30, 0x5e4632], [-30, -60, 0xc2a46a], [-60, -400, 0x7d6f5c]];
  const voids = [[SH[0], SH[1], SHb, 1], [TK[0], TK[1], TKb, 1], [PU[0], PU[1], -18, 1], [SH[1], TK[0], TUy[0], TUy[1]]];
  layers.forEach(([yt, yb, c]) => {
    // split x into segments avoiding vertical voids, and the tunnel band
    const cuts = [X0, SH[0], SH[1], TK[0], TK[1], PU[0], PU[1], X1];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1];
      const v = voids.find(([va, vb]) => va === a && vb === b && va !== SH[1]);
      if (v) { if (yb < v[2]) box(a, b, yb, Math.min(yt, v[2]), c); continue; }
      if (a === SH[1] && b === TK[0]) {   // tunnel band between shaft and tank
        if (yt > TUy[1]) box(a, b, Math.max(yb, TUy[1]), yt, c);
        if (yb < TUy[0]) box(a, b, yb, Math.min(yt, TUy[0]), c);
        continue;
      }
      box(a, b, yb, yt, c);
    }
  });
  // structures: shaft lining, tunnel lining, tank walls/columns, pump house
  const conc = 0xd6d1c6;
  box(SH[0] - 2, SH[0], SHb, 2, conc); box(SH[1], SH[1] + 2, SHb, 2, conc); box(SH[0], SH[1], SHb - 2, SHb, conc);
  box(SH[1], TK[0], TUy[1], TUy[1] + 1.2, conc); box(SH[1], TK[0], TUy[0] - 1.2, TUy[0], conc);
  box(TK[0] - 2, TK[0], TKb, 0, conc); box(TK[1], TK[1] + 2, TKb, 0, conc); box(TK[0], TK[1], TKb - 2, TKb, conc); box(TK[0] - 2, TK[1] + 2, -1.5, 0, conc);
  for (let i = 0; i < 6; i++) box(TK[0] + 10 + i * 20, TK[0] + 12 + i * 20, TKb, -3, conc, -D * 0.6, -D * 0.6 + 7);
  box(PU[0], PU[1], -18, 14, 0x9fb8cc); box(PU[0] - 4, PU[1] + 4, 14, 17, 0x5f7d95);
  for (let i = 0; i < 4; i++) box(PU[0] + 4 + i * 9, PU[0] + 10 + i * 9, -16, -8, 0xe8473d, -D * 0.5, -D * 0.5 + 8);
  // rivers: small river at the shaft (left), big river at the right end
  const small = box(SH[0] - 60, SH[0] - 6, -4, 0.5, PALETTE.water, -D, 0, { transparent: true, opacity: 0.9 });
  box(PU[1] + 60, X1, -14, -6, PALETTE.water, -D, 0, { transparent: true, opacity: 0.9 });
  box(PU[1] + 40, X1, -14, -13.5, 0x5e4632);
  // ground behind and town hint, so the background is land, not sky
  box(X0 - 1500, X1 + 1500, -2, 0, 0x86a95a, -2000, -D);
  for (const s of [-1, 1]) box(s > 0 ? X1 : X0 - 1500, s > 0 ? X1 + 1500 : X0, -400, 0, 0x7d6f5c, -D, 0);
  const town = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xe9e4d6), 160), m4 = new THREE.Matrix4();
  let seed = 3; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) { const h = 6 + rr() * 14, w = 10 + rr() * 10; m4.makeScale(w, h, w); m4.setPosition(X0 - 600 + rr() * (X1 - X0 + 1200), h / 2, -D - 40 - rr() * 900); town.setMatrixAt(i, m4); }
  group.add(town);
  // water: fills in order shaft → tunnel → tank, waterfall into the shaft, pumped out to the big river
  const W = c => mesh(new THREE.BoxGeometry(1, 1, D - 2), mat(0x2f8fd6, { transparent: true, opacity: 0.8 }));
  const wS = W(), wT = W(), wK = W(); [wS, wT, wK].forEach(m => { m.position.z = -D / 2; group.add(m); });
  const fall = mesh(new THREE.BoxGeometry(6, 1, D * 0.6), mat(0xe9f6ff, { transparent: true, opacity: 0.85 })); fall.position.z = -D / 2; group.add(fall);
  const out = mesh(new THREE.BoxGeometry(60, 1.5, 6), mat(0xe9f6ff, { transparent: true, opacity: 0.85 })); out.position.set(PU[1] + 30, 6, -D / 2); group.add(out);
  const arrows = Array.from({ length: 8 }, () => { const a = mesh(new THREE.ConeGeometry(2.4, 6, 10), mat(0x1f6fd6, { emissive: 0x1f6fd6, emissiveIntensity: 0.5 })); group.add(a); return a; });
  // depth marks
  if (p.marks) [[SHb, 'Giếng ~70 m', SH[0] - 40], [TUy[0], 'Hầm ~50 m', 0], [TKb, 'Bể ~22 m', TK[1] + 60]].forEach(([y, txt, x]) => {
    const l = mesh(new THREE.BoxGeometry(X1 - X0, 0.6, 0.4), mat(0xffd21f, { emissive: 0xffb000, emissiveIntensity: 0.6 })); l.position.set(0, y, 0.6); group.add(l);
    const tp = textPlane(txt, 9); tp.position.set(x, y + 7, 1); group.add(tp);
  });
  const A = [new THREE.Vector3(0, -30, 0), new THREE.Vector3((SH[0] + SH[1]) / 2, -35, 0), new THREE.Vector3(-100, -50, 0), new THREE.Vector3((TK[0] + TK[1]) / 2, -11, 0), new THREE.Vector3((PU[0] + PU[1]) / 2, 0, 0), new THREE.Vector3(X1 - 60, -8, 0)];
  return {
    group,
    update(ctx) {
      const g = p.flood === false ? 1 : clamp01((ctx.u ?? 0) * 1.15), t = ctx.t;
      const fS = clamp01(g / 0.3), fT = clamp01((g - 0.25) / 0.25), fK = clamp01((g - 0.45) / 0.4), fO = clamp01((g - 0.7) / 0.3);
      const set = (m, x0, x1, y0, y1) => { m.visible = y1 - y0 > 0.2 && x1 - x0 > 0.2; m.scale.set(Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), 1); m.position.x = (x0 + x1) / 2; m.position.y = (y0 + y1) / 2; };
      set(wS, SH[0], SH[1], SHb, SHb + (TUy[1] - SHb) * fS);
      set(wT, SH[1], SH[1] + (TK[0] - SH[1]) * fT, TUy[0], TUy[1]);
      set(wK, TK[0], TK[1], TKb, TKb + (-4 - TKb) * fK);
      fall.visible = g > 0.02 && g < 0.95; fall.scale.y = Math.max(1, 0 - (SHb + (TUy[1] - SHb) * fS)); fall.position.set(SH[0] + 6, -fall.scale.y / 2, -D / 2);
      out.visible = fO > 0.05;
      small.scale.y = 1 + (1 - g) * 0.4;
      arrows.forEach((a, i) => {
        const f = (t * 0.2 + i / arrows.length) % 1; a.visible = g > 0.05;
        if (f < 0.25) { a.position.set(SH[0] + 8, -f / 0.25 * 60, 2); a.rotation.set(0, 0, Math.PI); }
        else if (f < 0.75) { const k = (f - 0.25) / 0.5; a.position.set(SH[1] + k * (TK[0] - SH[1]), (TUy[0] + TUy[1]) / 2, 2); a.rotation.set(0, 0, -Math.PI / 2); }
        else { const k = (f - 0.75) / 0.25; a.position.set(PU[0] + 20 + k * 60, 8 + k * 2, 2); a.rotation.set(0, 0, -Math.PI / 2); }
      });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
