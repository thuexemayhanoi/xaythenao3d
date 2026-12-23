// Đạo cụ không gian cho tập trạm ISS (nhóm c1). Một file, nhiều loại theo "kind":
//   shuttle   tàu con thoi, khoang hàng mở, có thể chở module (payload: {len, r}) và tay robot trong khoang
//   rocket    Proton / Soyuz trên quỹ đạo: tầng, chóp mũi, lửa; cutaway: true mở nửa chóp để thấy module bên trong;
//             separate: true tầng dưới tách ra theo u của cảnh
//   astronaut phi hành gia; suit: 'eva' (bộ đồ trắng, mũ kính vàng) | 'crew' (áo xanh, trong trạm); pose: 'rail'|'float'|'work';
//             tether: [x,y,z] dây buộc tới điểm (toạ độ thế giới)
//   arm       tay robot Canadarm2: base, tip (toạ độ thế giới), holds: {len, r, axis:'x'|'y'|'z', color} module đang gắp
//   capsule   tàu ghé thăm: model 'soyuz'|'progress'|'dragon'|'tug'; burn: true có lửa động cơ
//   reentry   vệt plasma cam đỏ quanh một vật đang rơi vào khí quyển (size)
//   cables    ống cáp cam: points [[x,y,z],...] (toạ độ thế giới)
//   badges    5 biểu tượng cơ quan vũ trụ bay vòng quanh tâm (radius)
//   orbit     sơ đồ quỹ đạo: Trái Đất nhỏ, vòng quỹ đạo, quả cầu chạy theo u, mũi tên vận tốc
//   compare   sân bóng bầu dục Mỹ (109,7 m) và thân Boeing 747 (70,7 m) theo tỉ lệ
//   earth     Trái Đất riêng cho một cảnh (radius, sun: hướng Mặt Trời riêng, ví dụ để thấy phía đêm có đèn thành phố)
//   streams   các luồng dữ liệu xanh từ điểm cảm biến (from: [[x,y,z],...]) chạy về màn hình (to)
// Neo "<id>:0" = tâm đạo cụ (với arm: đầu kẹp; astronaut: mũ; orbit: quả cầu nhỏ).
import * as THREE from 'three';
import { fbm, rng } from '../kit/noise.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const beam = (g, a, b, r, mat) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 10), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---- Trái Đất: bản đồ ngày (biển, lục địa, băng), mây, đèn thành phố ban đêm. Dùng chung với builder station.
let EARTH = null;
export function earthTextures() {
  if (EARTH) return EARTH;
  const W = 1024, H = 512;
  const land = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lon = (x / W) * Math.PI * 2, lat = (y / H - 0.5) * Math.PI;
    const cx = Math.cos(lon) * Math.cos(lat), cz = Math.sin(lon) * Math.cos(lat), cy = Math.sin(lat);
    land[y * W + x] = fbm(cx * 4.5 + cy * 1.8 + 3, cz * 4.5 - cy * 2.6 + 7, 4, 5) * 0.7 + fbm(cx * 13 + 11, cz * 13 + cy * 6, 9, 3) * 0.3;
  }
  const day = canvasTex(W, H, (g) => {
    const img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, v = land[i], polar = Math.abs(y / H - 0.5) * 2;
      let r, gg, b;
      if (polar > 0.86) { r = 235; gg = 240; b = 245; }
      else if (v > 0.52) { const k = Math.min(1, (v - 0.52) * 5), dry = fbm(x / 60, y / 60, 21, 3); r = 70 + k * 40 + dry * 120; gg = 110 + k * 20 + dry * 50; b = 50 + dry * 40; }
      else { const k = Math.max(0, (v - 0.4) * 8); r = 18 + k * 20; gg = 70 + k * 60; b = 150 + k * 40; }
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  const clouds = canvasTex(W, H, (g) => {
    const img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, v = fbm(x / 26 + 50, y / 14, 33, 5), a = Math.max(0, Math.min(1, (v - 0.42) * 2.6));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = a * 235;
    }
    g.putImageData(img, 0, 0);
  });
  const lights = canvasTex(W, H, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const r = rng(77);
    for (let k = 0; k < 30000; k++) {
      const x = Math.floor(r() * W), y = Math.floor(H * (0.18 + r() * 0.64));
      if (land[y * W + x] > 0.55) { g.fillStyle = `rgba(255,${200 + r() * 40},${120 + r() * 60},${0.5 + r() * 0.5})`; g.fillRect(x, y, 1 + (r() < 0.4), 1 + (r() < 0.3)); }
    }
  });
  EARTH = { day, clouds, lights };
  return EARTH;
}
export function makeEarth(R, sun = [0.8, 0.15, 0.55]) {
  const T = earthTextures(), s = new THREE.Vector3(...sun).normalize();
  const g = new THREE.Group();
  const surf = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.ShaderMaterial({
    uniforms: { day: { value: T.day }, night: { value: T.lights }, sun: { value: s } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D day; uniform sampler2D night; uniform vec3 sun; varying vec2 vUv; varying vec3 vN;' +
      'void main(){ float d = dot(normalize(vN), sun); vec3 c = texture2D(day, vUv).rgb; vec3 l = texture2D(night, vUv).rgb;' +
      ' vec3 col = c * (0.05 + 1.05 * smoothstep(-0.08, 0.5, d)) + l * 3.5 * smoothstep(0.04, -0.12, d); gl_FragColor = vec4(col, 1.0); }',
  }));
  g.add(surf);
  const cl = new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 128, 96), new THREE.ShaderMaterial({
    uniforms: { map: { value: T.clouds }, sun: { value: s } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vN;' +
      'void main(){ vec4 t = texture2D(map, vUv); float d = smoothstep(-0.1, 0.4, dot(normalize(vN), sun)); gl_FragColor = vec4(vec3(0.97) * (0.08 + d), t.a * (0.15 + 0.85 * d)); }',
  }));
  cl.rotation.y = 0.7; g.add(cl);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 128, 96), new THREE.ShaderMaterial({
    uniforms: { sun: { value: s } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 sun; varying vec3 vN; varying vec3 vV;' +
      'void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 4.0); float d = smoothstep(-0.25, 0.3, dot(vN, sun)); gl_FragColor = vec4(vec3(0.35, 0.62, 1.0) * f * (0.2 + d) * 1.6, 1.0); }',
  }));
  g.add(atmo);
  return g;
}

// ---- tàu con thoi (trục +x là mũi)
function shuttle({ payload = null, arm = true }) {
  const g = new THREE.Group(), W = M(0xf4f4f0), K = M(0x23262b), G = M(0x8d9298);
  const L = 37;
  add(g, new THREE.CylinderGeometry(2.6, 2.6, L * 0.78, 20).rotateZ(Math.PI / 2), W, -1, 0, 0);
  add(g, new THREE.SphereGeometry(2.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(2.4, 1, 1), W, L * 0.39 - 1, 0, 0);
  add(g, new THREE.BoxGeometry(L * 0.9, 0.6, 5.0), K, 0, -2.35, 0);                    // bụng đen chịu nhiệt
  const wing = new THREE.Shape([new THREE.Vector2(-15, 0), new THREE.Vector2(6, 0), new THREE.Vector2(-15, 12)]);
  for (const s of [-1, 1]) {
    const w = add(g, new THREE.ExtrudeGeometry(wing, { depth: 0.5, bevelEnabled: false }).rotateX(Math.PI / 2), W, 0, -1.6, 0);
    w.scale.z = s; w.position.z = s * 2.2;
  }
  add(g, new THREE.BoxGeometry(6, 9, 0.5), W, -15, 5, 0);                                // đuôi đứng
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(1.1, 1.3, 5, 12).rotateZ(Math.PI / 2), W, -16, 1.4, s * 2.2); // OMS
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(1.0, 1.3, 2.2, 12).rotateZ(Math.PI / 2), G, -19.2, 0.2 + s * 0.2, s * 1.3);
  // khoang hàng mở: hai cánh cửa lật ra hai bên, mặt trong trắng tản nhiệt
  add(g, new THREE.BoxGeometry(18.3, 0.2, 4.6), M(0xc9ccd0), -2, 2.0, 0);
  for (const s of [-1, 1]) { const d = add(g, new THREE.BoxGeometry(18.3, 0.15, 3.4), M(0xeef2f5), -2, 3.3, s * 3.6); d.rotation.x = s * 0.35; }
  if (payload) {
    const p = add(g, new THREE.CylinderGeometry(payload.r ?? 2.2, payload.r ?? 2.2, payload.len ?? 9, 24).rotateZ(Math.PI / 2), M(payload.color ?? 0xe9e4d6), -2, 3.2, 0);
    for (const k of [-1, 1]) add(p, new THREE.TorusGeometry((payload.r ?? 2.2) * 0.98, 0.1, 6, 24).rotateY(Math.PI / 2), M(0x8d9298), k * (payload.len ?? 9) / 2, 0, 0);
  }
  if (arm) { beam(g, [6, 2.6, -2.2], [-4, 7, -2.6], 0.22, W); beam(g, [-4, 7, -2.6], [-11, 3, -2.4], 0.2, W); }
  return { g, anchor: new THREE.Vector3(0, 2, 0) };
}

// ---- tên lửa (trục +y là mũi)
function rocket({ model: type = 'proton', cutaway = false, flame = true, separate = false, module: mod = null }) {
  const g = new THREE.Group(), W = M(0xe9ebee), D = M(0x5f6670), F = M(0xf2f2f2, cutaway ? { side: THREE.DoubleSide } : {});
  const R = type === 'soyuz' ? 1.5 : 2.05, st = new THREE.Group(); g.add(st);
  add(g, new THREE.CylinderGeometry(R, R, 16, 24), W, 0, 8, 0);
  add(g, new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.6, 24), D, 0, 0.3, 0);
  // chóp mũi (fairing)
  const fr = R * 1.15, fh = 14;
  const fair = new THREE.Group(); fair.position.y = 16; g.add(fair);
  add(fair, new THREE.CylinderGeometry(fr, fr, fh * 0.7, 24, 1, cutaway, cutaway ? Math.PI : 0, cutaway ? Math.PI : Math.PI * 2), F, 0, fh * 0.35, 0);
  add(fair, new THREE.ConeGeometry(fr, fh * 0.3, 24, 1, cutaway, cutaway ? Math.PI : 0, cutaway ? Math.PI : Math.PI * 2), F, 0, fh * 0.85, 0);
  if (mod || cutaway) {
    const m = add(fair, new THREE.CylinderGeometry(fr * 0.78, fr * 0.78, fh * 0.62, 20), M(0xe9e4d6), 0, fh * 0.38, 0);
    for (const k of [-1, 1]) add(m, new THREE.TorusGeometry(fr * 0.77, 0.08, 6, 20).rotateX(Math.PI / 2), M(0x8d9298), 0, k * fh * 0.31, 0);
  }
  // tầng dưới
  add(st, new THREE.CylinderGeometry(R * 1.8, R * 1.8, 20, 24), W, 0, -10, 0);
  if (type === 'proton') for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(st, new THREE.CylinderGeometry(0.8, 0.8, 18, 12), D, Math.cos(a) * R * 2.1, -11, Math.sin(a) * R * 2.1); }
  else for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; add(st, new THREE.ConeGeometry(1.2, 18, 12).rotateX(Math.PI), M(0x74806a), Math.cos(a) * R * 2.0, -11, Math.sin(a) * R * 2.0); }
  const plume = new THREE.Mesh(new THREE.ConeGeometry(R * 2.4, 26, 20, 1, true).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  plume.position.y = -33; plume.visible = flame; st.add(plume);
  const plume2 = plume.clone(); plume2.scale.setScalar(0.45); plume2.position.y = -6; plume2.visible = false; g.add(plume2);
  return { g, anchor: new THREE.Vector3(0, 20, 0), update: u => { if (separate) { const k = Math.max(0, u - 0.3) / 0.7; st.position.y = -k * 30; st.rotation.z = k * 0.4; plume.visible = flame && k < 0.05; plume2.visible = k > 0.05; } } };
}

// ---- phi hành gia (cao ~1,8 m, đứng theo +y, mặt nhìn +z)
function astronaut({ suit = 'eva', pose = 'rail' }) {
  const g = new THREE.Group(), eva = suit === 'eva';
  const lit = eva ? {} : { emissive: 0x404040, emissiveIntensity: 0.6 };
  const S = M(eva ? 0xf5f5f2 : 0x2f6fb6, lit), P = M(eva ? 0xeeeeea : 0x8a7a5c, lit), Kn = M(0x9aa0a8);
  add(g, new THREE.BoxGeometry(0.56, 0.7, 0.34), S, 0, 1.2, 0);
  if (eva) { add(g, new THREE.BoxGeometry(0.6, 0.75, 0.3), M(0xe2e2dc), 0, 1.25, -0.32); add(g, new THREE.BoxGeometry(0.34, 0.18, 0.12), M(0x8fa3b8), 0, 1.3, 0.2); }
  const head = add(g, new THREE.SphereGeometry(eva ? 0.22 : 0.13, 16, 12), eva ? M(0xf7f7f5) : M(0xd6a47e, lit), 0, 1.75, 0);
  if (eva) add(head, new THREE.SphereGeometry(0.17, 16, 12, -Math.PI / 2, Math.PI, Math.PI * 0.25, Math.PI * 0.45), M(0xd9a520, { metalness: 0.8, roughness: 0.2 }), 0, 0, 0.07);
  const reach = pose === 'rail' ? [0, 0.2, 0.55] : pose === 'work' ? [0.1, -0.1, 0.5] : [0.45, -0.25, 0.1];
  for (const s of [-1, 1]) {
    beam(g, [s * 0.33, 1.5, 0], [s * (0.33 + reach[0]) * (pose === 'float' ? 1.4 : 1), 1.5 + reach[1] - 0.15, reach[2]], eva ? 0.09 : 0.06, S);
    beam(g, [s * 0.15, 0.85, 0], [s * (0.18 + (pose === 'float' ? 0.15 : 0)), 0.05, pose === 'rail' ? -0.25 : 0.1], eva ? 0.1 : 0.07, P);
  }
  if (eva) for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.16, 0.12, 0.26), Kn, s * 0.19, 0.04, pose === 'rail' ? -0.22 : 0.12);
  return { g, anchor: new THREE.Vector3(0, 1.75, 0) };
}

export default function towerSpace(p) {
  const kind = p.kind ?? 'astronaut';
  const g = new THREE.Group();
  let anchor = new THREE.Vector3(), update = null;
  const W = M(0xf2f2ee), Gm = M(0x9aa0a8, { metalness: 0.4 });
  if (kind === 'shuttle') { const s = shuttle(p); g.add(s.g); anchor = s.anchor; }
  else if (kind === 'rocket') { const s = rocket(p); g.add(s.g); anchor = s.anchor; update = s.update; }
  else if (kind === 'astronaut') {
    const s = astronaut(p); g.add(s.g); anchor = s.anchor;
    if (p.tether) { const t = new THREE.Group(); g.add(t); update = () => { t.clear(); const A = g.localToWorld(new THREE.Vector3(0, 1.0, -0.2)); const B = new THREE.Vector3(...p.tether); const a = g.worldToLocal(A.clone()), b = g.worldToLocal(B.clone()); beam(t, a.toArray(), b.toArray(), 0.02, M(0xffd34a)); }; }
  } else if (kind === 'arm') {
    // toạ độ thế giới: đặt nhóm ở gốc
    const base = new THREE.Vector3(...p.base), tip = new THREE.Vector3(...p.tip), mid = base.clone().add(tip).multiplyScalar(0.5);
    const span = tip.distanceTo(base), up = new THREE.Vector3(...(p.up ?? [0, 1, 0])).normalize();
    const elbow = mid.add(up.multiplyScalar(Math.sqrt(Math.max(1, (8.6 ** 2) - (span / 2) ** 2))));
    const J = M(0x9aa0a8, { metalness: 0.5 });
    for (const v of [base, elbow, tip]) add(g, new THREE.SphereGeometry(0.55, 14, 10), J, v.x, v.y, v.z);
    beam(g, base.toArray(), elbow.toArray(), 0.32, W); beam(g, elbow.toArray(), tip.toArray(), 0.32, W);
    add(g, new THREE.CylinderGeometry(0.6, 0.6, 1.4, 12), J, base.x, base.y - 0.7, base.z);
    if (p.holds) {
      const h = p.holds, len = h.len ?? 8, r = h.r ?? 2.1, ax = h.axis ?? 'x';
      const geo = new THREE.CylinderGeometry(r, r, len, 24); if (ax === 'x') geo.rotateZ(Math.PI / 2); if (ax === 'z') geo.rotateX(Math.PI / 2);
      const c = tip.clone().add(new THREE.Vector3(...(h.offset ?? [0, -r - 0.6, 0])));
      const m = add(g, geo, M(h.color ?? 0xe9e4d6), c.x, c.y, c.z);
      for (const k of [-1, 1]) { const ring = add(m, new THREE.TorusGeometry(r * 0.98, 0.1, 6, 24), Gm); if (ax === 'x') { ring.rotation.y = Math.PI / 2; ring.position.x = k * len / 2; } else if (ax === 'z') ring.position.z = k * len / 2; else { ring.rotation.x = Math.PI / 2; ring.position.y = k * len / 2; } }
    }
    anchor = tip.clone(); g.userData.world = true;
  } else if (kind === 'capsule') {
    const t = p.model ?? 'soyuz';
    if (t === 'dragon') { add(g, new THREE.ConeGeometry(2, 2.6, 24), W, 0, 1.3, 0); add(g, new THREE.CylinderGeometry(1.95, 1.95, 2.8, 24), M(0xdfe2e6), 0, -1.4, 0); add(g, new THREE.BoxGeometry(0.6, 2.4, 0.05), M(0x1d3f8f), 0, -1.4, 1.96); }
    else if (t === 'tug') { add(g, new THREE.CylinderGeometry(2.1, 2.1, 9, 20), M(0xdfe2e6), 0, 0, 0); add(g, new THREE.ConeGeometry(2.1, 2, 20), W, 0, 5.5, 0); }
    else {
      add(g, new THREE.SphereGeometry(1.3, 18, 12), M(t === 'progress' ? 0xcfd3d6 : 0x7f8f5a), 0, 2.4, 0);
      add(g, new THREE.ConeGeometry(1.1, 2.0, 18).rotateX(Math.PI), M(0x7f8f5a), 0, 0.6, 0);
      add(g, new THREE.CylinderGeometry(1.35, 1.35, 2.6, 18), M(0xe2e2dc), 0, -1.5, 0);
      for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(4.6, 0.05, 1.3), M(0x1d3f8f, { emissive: 0x0a1a40 }), s * 3.6, -1.5, 0);
    }
    if (p.burn) { const pl = add(g, new THREE.ConeGeometry(1.6, 9, 16, 1, true).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, -9, 0); pl.castShadow = false; }
  } else if (kind === 'reentry') {
    const s = p.size ?? 60, r = rng(5);
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(2 + r() * 5, s * (0.6 + r()), 12, 1, true), new THREE.MeshBasicMaterial({ color: [0xff6a2a, 0xffb347, 0xff3d1f][i % 3], transparent: true, opacity: 0.35 + r() * 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      c.position.set((r() - 0.5) * s, (r() - 0.5) * s * 0.3, (r() - 0.5) * s * 0.4); c.rotation.z = Math.PI / 2 + (r() - 0.5) * 0.3; g.add(c);
    }
  } else if (kind === 'cables') {
    const curve = new THREE.CatmullRomCurve3(p.points.map(q => new THREE.Vector3(...q)));
    for (const [k, c] of [[0, 0xff8a1f], [0.5, 0xffb347]]) { const m = add(g, new THREE.TubeGeometry(curve, 64, 0.09, 8), M(c, { emissive: c, emissiveIntensity: 0.25 })); m.position.y = k * 0.3; }
    g.userData.world = true; anchor = curve.getPoint(0.5);
  } else if (kind === 'badges') {
    const names = p.names ?? [['NASA', '#1d4fa8'], ['Roscosmos', '#c8372d'], ['ESA', '#2a87c8'], ['JAXA', '#e8e8e8'], ['CSA', '#d23a3a']];
    const R = p.radius ?? 45, ring = new THREE.Group(); g.add(ring);
    names.forEach(([n, col], i) => {
      const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = col; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = col === '#e8e8e8' ? '#c8372d' : '#fff'; c.font = `800 ${n.length > 5 ? 44 : 64}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 128, 132); });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex })); s.scale.set(14, 14, 1);
      const a = i / names.length * Math.PI * 2; s.position.set(Math.cos(a) * R, 8 + (i % 2) * 6, Math.sin(a) * R); ring.add(s);
    });
    update = u => { ring.rotation.y = u * 1.2; };
  } else if (kind === 'orbit') {
    const R = p.radius ?? 40, e = makeEarth(R, p.sun ?? [0.6, 0.35, 0.5]); g.add(e);
    const ro = R * 1.25;
    add(g, new THREE.TorusGeometry(ro, 0.35, 8, 160).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34a }));
    const dot = add(g, new THREE.SphereGeometry(2.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const arrow = new THREE.Group(); g.add(arrow);
    beam(arrow, [0, 0, 0], [0, 0, 16], 0.5, new THREE.MeshBasicMaterial({ color: 0xff5a3c }));
    add(arrow, new THREE.ConeGeometry(1.6, 4, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3c }), 0, 0, 17);
    update = u => { const a = 0.6 + u * 2.2; dot.position.set(Math.cos(a) * ro, 0, Math.sin(a) * ro); arrow.position.copy(dot.position); arrow.rotation.y = -a + Math.PI; };
    anchor = new THREE.Vector3(ro, 0, 0);
  } else if (kind === 'compare') {
    const tex = canvasTex(1024, 456, (c, w, h) => { c.fillStyle = '#3f8f3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#36803a'; for (let i = 0; i < 12; i++) if (i % 2) c.fillRect(w * (0.091 + i * 0.0757), 0, w * 0.0757, h); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); for (let i = 0; i <= 10; i++) { const x = w * (0.0833 + i * 0.0833); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = '#1f4fa0'; c.fillRect(6, 6, w * 0.0833 - 9, h - 12); c.fillStyle = '#c8372d'; c.fillRect(w - w * 0.0833 + 3, 6, w * 0.0833 - 9, h - 12); });
    const field = add(g, new THREE.BoxGeometry(109.7, 0.4, 48.8), [M(0x3f8f3a), M(0x3f8f3a), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), M(0x3f8f3a), M(0x3f8f3a), M(0x3f8f3a)]);
    field.position.set(0, 0, 0);
    const jet = new THREE.Group(); jet.position.set(0, 6, -36); g.add(jet);
    add(jet, new THREE.CylinderGeometry(3.25, 3.25, 60, 24).rotateZ(Math.PI / 2), W, 0, 0, 0);
    add(jet, new THREE.SphereGeometry(3.25, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(2.3, 1, 1), W, 30, 0, 0);
    add(jet, new THREE.SphereGeometry(2.2, 16, 10).scale(5, 0.9, 1), W, 20, 2.6, 0);
    add(jet, new THREE.ConeGeometry(3.25, 9, 20).rotateZ(Math.PI / 2), W, -34.5, 0.8, 0);
    add(jet, new THREE.BoxGeometry(9, 11, 0.6), M(0x1d3f8f), -33, 7, 0);
    for (let i = 0; i < 30; i++) add(jet, new THREE.BoxGeometry(0.6, 0.5, 0.1), M(0x253040), 24 - i * 1.7, 1.1, 3.22);
  } else if (kind === 'earth') {
    const e = makeEarth(p.radius ?? 6018, p.sun ?? [0.6, -0.05, 0.4]); if (p.rot) e.rotation.set(...p.rot); g.add(e);
    e.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  } else if (kind === 'streams') {
    const to = new THREE.Vector3(...p.to), r = rng(9), dotM = new THREE.MeshBasicMaterial({ color: 0x5ff0ff }), lineM = new THREE.MeshBasicMaterial({ color: 0x29c7e8, transparent: true, opacity: 0.55 });
    const screen = add(g, new THREE.BoxGeometry(14, 8, 0.4), new THREE.MeshBasicMaterial({ color: 0x0b2b45 }), to.x, to.y, to.z);
    add(screen, new THREE.BoxGeometry(13, 7, 0.1), new THREE.MeshBasicMaterial({ color: 0x1d8fc0 }), 0, 0, 0.25);
    const runs = [];
    for (const f of p.from) {
      const A = new THREE.Vector3(...f), mid = A.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 6 + r() * 6, 0));
      const c = new THREE.QuadraticBezierCurve3(A, mid, to);
      add(g, new THREE.TubeGeometry(c, 40, 0.08, 6), lineM);
      add(g, new THREE.SphereGeometry(0.5, 10, 8), dotM, A.x, A.y, A.z);
      const dots = [0, 1, 2].map(() => add(g, new THREE.SphereGeometry(0.35, 8, 6), dotM));
      runs.push({ c, dots, o: r() });
    }
    update = u => { for (const { c, dots, o } of runs) dots.forEach((d, k) => d.position.copy(c.getPoint((o + k / 3 + u * 1.5) % 1))); };
    g.userData.world = true; anchor = to;
  }
  g.traverse(o => { if (o.isMesh && o.material?.blending === THREE.AdditiveBlending) o.castShadow = false; });
  return {
    group: g,
    update(ctx) { if (update) update(ctx.u ?? 0); },
    anchor: () => (g.userData.world ? anchor.clone() : g.localToWorld(anchor.clone())),
  };
}
