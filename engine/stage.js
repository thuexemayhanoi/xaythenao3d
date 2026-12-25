// Builds one episode's world from episode.json and exposes window.renderAt(shotId, u) for the capture script.
// No animation loop: every frame is a pure function of (shot, u), so renders are repeatable.
import * as THREE from 'three';
import { makeSky } from '../kit/sky.js';
import { makeFarGround } from '../kit/farground.js';
import { makeFooting } from '../kit/footing.js';
import { makeTerrain } from '../kit/terrain.js';
import { setupLighting, moodSetter } from '../kit/lighting.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';
import { makeDumpTruck, makeFlatbedTruck } from '../kit/truck.js';
import { makeScaffold } from '../kit/scaffold.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeStoneBlock, makeSledge } from '../kit/stone.js';
import { makeStraightRamp, makeHaulTeams, makeCrowd, makeBlockPiles } from '../kit/site.js';
import { cameraAt } from '../camera/presets.js';
import { mountOverlays, loadMapData } from '../overlays/overlays.js';
import { SKIES } from '../kit/sky.js';

const VN_GROUP = 'Siêu dự án Việt Nam';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 1920), H = +(q.get('h') || 1080);
const src = q.get('json') || `/episodes/${q.get('ep')}/episode.json`;
const ep = await (await fetch(src)).json();

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
document.getElementById('wrap').prepend(renderer.domElement);
document.getElementById('ov').style.cssText += `width:${W}px;height:${H}px`;

const scene = new THREE.Scene();
const world = ep.world || {};
const skyPreset = world.sky || 'day';
const sunDir = new THREE.Vector3(...(world.sun || [0.55, 0.7, 0.45])).normalize();
const sky = makeSky({ preset: skyPreset, sunDir });
scene.add(sky);
scene.fog = new THREE.Fog(SKIES[skyPreset].horizon, world.fogNear ?? 900, world.fogFar ?? 3200);
if (world.terrain) scene.add(makeTerrain(world.terrain));

// Builders and props load by name: builders/<builder>.js and props/<type>.js export a default factory.
const building = ep.building ? (await import(`../builders/${ep.building.builder}.js`)).default(ep.building) : null;
if (building) scene.add(building.group);
const subjectRadius = building?.radius ?? 120;
const lights = setupLighting(scene, { sunDir, subjectRadius, preset: skyPreset });
const setSky = moodSetter({ scene, sky, lights, sunDir, subjectRadius, base: skyPreset, skies: SKIES });

const farGround = skyPreset === 'space' || world.farGround === false ? null : makeFarGround({ scene, sky, renderer, level: world.groundY ?? 0 });

// Props: static kit pieces and progress-driven site props.
const props = {}, propSpec = {};
const place = (obj, p) => {
  if (p.pos) obj.position.set(...p.pos);
  if (p.rotY) obj.rotation.y = THREE.MathUtils.degToRad(p.rotY);
  if (p.scale) obj.scale.setScalar(p.scale);
  return obj;
};
const STATIC = {
  crane: p => { const c = makeTowerCrane(p); setCrane(c, p.state || {}); return c; },
  dumpTruck: p => makeDumpTruck(p), flatbedTruck: p => makeFlatbedTruck(p), scaffold: p => makeScaffold(p),
  worker: p => { const w = makeWorker(p); setWorkerPose(w, p.pose || 'stand', p.phase || 0); return w; },
  stone: p => makeStoneBlock(p), sledge: p => makeSledge(p),
};
for (const p of ep.props || []) {
  let prop;
  if (STATIC[p.type]) prop = { group: STATIC[p.type](p), update() {} };
  else if (p.type === 'straightRamp') prop = makeStraightRamp({ ...p, faceAt: building.faceAt });
  else if (p.type === 'haulTeams') prop = makeHaulTeams({ ...p, ramp: props[p.ramp] });
  else if (p.type === 'crowd') prop = makeCrowd(p);
  else if (p.type === 'blockPiles') prop = makeBlockPiles(p);
  else prop = (await import(`../props/${p.type}.js`)).default({ ...p, building, props, scene });
  place(prop.group, p);
  scene.add(prop.group);
  const pid = p.id || p.type + Object.keys(props).length;
  props[pid] = prop; propSpec[pid] = p;
}

const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 8000);
await loadMapData();
await document.fonts.ready;

const isVN = ep.meta?.group === VN_GROUP;
// Named construction phases ('stage') and camera setups ('view'): the builder's defaults, overridden by episode.json.
const stages = Object.fromEntries([...(building?.stages || []), ...(ep.stages || [])].map(s => [s.id, s]));
const views = { ...(building?.views || {}), ...(ep.views || {}) };
const progressOf = pr => {
  if (pr == null) return [1, 1];
  const at = (x, end) => {  // "stage" = đầu giai đoạn, "stage:end" = cuối giai đoạn
    const id = x.endsWith(':end') ? x.slice(0, -4) : x;
    if (!stages[id]) throw new Error(`No stage ${id}`);
    return x.endsWith(':end') || end ? stages[id].to : stages[id].from;
  };
  if (typeof pr === 'string') return pr.endsWith(':end') ? [at(pr), at(pr)] : [at(pr), at(pr, true)];  // "x:end" = đứng ở cuối giai đoạn
  return pr.map(x => (typeof x === 'string' ? at(x) : x));
};
const cameraOf = c => {
  if (!c?.view) return c;
  if (!views[c.view]) throw new Error(`No view ${c.view}`);
  const { view, ...rest } = c;
  return { ...views[view], ...rest };
};
const starts = {};
let acc = 0;
for (const s of ep.shots) { starts[s.id] = acc; acc += s.dur; }

let current = null, updateOverlays = null;
const v = new THREE.Vector3();
// Named 3D points: 'frontier' (block being placed) or '<propId>:<index>' (e.g. 'teams:2').
function anchor(at, progress) {
  if (Array.isArray(at)) return new THREE.Vector3(...at);
  if (at === 'frontier') return building.frontier(progress);
  const [id, i] = at.split(':');
  if (!props[id]?.anchor) throw new Error(`No anchor ${at}`);
  return props[id].anchor(+(i || 0));
}
function project(at, progress, offset) {
  const p = anchor(at, progress);
  if (offset) p.add(new THREE.Vector3(...offset));
  v.copy(p).project(cam);
  return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, visible: v.z < 1 };
}

window.shotList = ep.shots.map(s => ({ id: s.id, dur: s.dur }));
window.stageList = Object.values(stages);
window.viewList = Object.keys(views);
window.viewSpecs = views;
window.propList = Object.entries(props).map(([id, p]) => ({ id, anchor: !!p.anchor }));
const footing = makeFooting({ renderer, scene, skip: [sky] });
const isCrew = id => propSpec[id]?.type === 'site_life';
window.renderAt = (shotId, u) => {
  const shot = ep.shots.find(s => s.id === shotId);
  if (!shot) throw new Error(`No shot ${shotId}`);
  if (current !== shotId) {
    const ovs = [...(shot.overlays || [])];
    if (isVN && !ovs.some(o => o.type === 'disclaimer')) ovs.push({ type: 'disclaimer', text: 'Mô phỏng minh họa' });
    updateOverlays = mountOverlays(ovs);
    setSky(shot.sky);
    if (farGround) {
      building?.setProgress(1); building?.setCut?.(null);
      for (const prop of Object.values(props)) { prop.group.visible = true; prop.update({ t: 0, u: 1, progress: 1, building }); }
      farGround.measure(shot.sky || skyPreset);
    }
    current = shotId;
  }
  const [p0, p1] = progressOf(shot.progress);
  // Cận cảnh nhóm thợ đi theo chỗ đang thi công: giữ tiến độ ở giữa đoạn, nếu không cả nhóm nhảy từ khối này sang khối khác.
  const crew = String(cameraOf(shot.camera).target ?? '').split(':')[0];
  const follows = propSpec[crew]?.follow === 'frontier';
  const progress = p0 + (p1 - p0) * (follows ? 0.5 : u);
  const t = starts[shotId] + u * shot.dur;
  const ctx = { t, u, progress, building };
  if (building) building.setProgress(progress);
  building?.setTime?.(t);
  // Đoạn ngay trước của cùng phần đã quay đạo cụ này: biểu đồ giữ nguyên, không mọc lại từ đầu.
  const prev = ep.shots[ep.shots.indexOf(shot) - 1], prevCam = prev && prev.id.split('~')[0] === shotId.split('~')[0] ? JSON.stringify(cameraOf(prev.camera)) : '';
  for (const [id, prop] of Object.entries(props).sort(([a], [b]) => isCrew(a) - isCrew(b))) {  // nhóm thợ sau cùng: dò mặt đứng trên cảnh đã xong
    prop.group.visible = !(shot.hide || []).includes(id);
    prop.update({ ...ctx, shown: prevCam.includes(`"${id}:`), shotId, p0, close: id === crew, footing });
  }
  const camSpec = { ...cameraOf(shot.camera) };
  for (const k of ['target', 'center']) if (typeof camSpec[k] === 'string') camSpec[k] = anchor(camSpec[k], progress).toArray();
  if (camSpec.targetOffset) camSpec.target = camSpec.target.map((x, i) => x + camSpec.targetOffset[i]);
  const c = cameraAt(camSpec, u);
  cam.position.copy(c.pos);
  // Khung dọc (Shorts): mở góc nhìn để công trình không bị cắt hai bên; shot.fit lớn hơn thì thấy rộng hơn.
  cam.fov = W < H ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * (shot.fit ?? 1.6))) : c.fov;
  cam.updateProjectionMatrix();
  cam.lookAt(c.target);
  if (building) building.setCut(c.cut || null);
  // Thợ, xe đứng ở nửa công trình bị cắt đi thì ẩn, kẻo lơ lửng.
  if (c.cut) for (const [id, prop] of Object.entries(props)) if (isCrew(id) && prop.group.visible) for (const o of prop.group.children)
    if (o.getWorldPosition(new THREE.Vector3())[c.cut.axis] > c.cut.offset - 0.4) o.visible = false;
  // Đạo cụ có "cut": true bị cắt cùng công trình (bỏ phần có toạ độ > offset trên trục cắt).
  const planes = c.cut ? [new THREE.Plane(new THREE.Vector3(c.cut.axis === 'x' ? -1 : 0, 0, c.cut.axis === 'z' ? -1 : 0), c.cut.offset)] : null;
  for (const [id, prop] of Object.entries(props)) if (propSpec[id]?.cut) prop.group.traverse(o => {
    for (const m of [].concat(o.material || [])) m.clippingPlanes = planes;
  });
  sky.position.copy(cam.position); // vòm trời đi theo máy quay: công trình dài vài km không ra ngoài vòm
  cam.updateMatrixWorld();
  farGround?.aim(cam);
  updateOverlays(shot.dur * u, { ...ctx, project: (at, off) => project(at, progress, off) });
  renderer.render(scene, cam);
  return true;
};
// Chấm khung hình (render.mjs --audit): tỉ lệ khung có công trình/đạo cụ, độ chi tiết, và ảnh thu nhỏ để dò góc lặp.
const probe = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
const grab = () => { probeCtx.drawImage(renderer.domElement, 0, 0, 160, 90); return probeCtx.getImageData(0, 0, 160, 90).data; };
// Nền xa: phần khung dưới đường chân trời không có mô hình, chỉ có nền vẽ sẵn của vòm trời (kit/farground.js).
const holeAt = () => {
  const bg = scene.background, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  scene.background = null; sky.visible = false; renderer.setClearColor(0xff00ff, 1);
  renderer.render(scene, cam);
  const c = grab(), d = new THREE.Vector3();
  scene.background = bg; sky.visible = true; renderer.setClearColor(clear, alpha);
  let n = 0;
  for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
    const i = (y * 160 + x) * 4;
    if (Math.min(c[i], c[i + 2]) - c[i + 1] < 150) continue;
    d.set((x + 0.5) / 80 - 1, 1 - (y + 0.5) / 45, 0.5).unproject(cam).sub(cam.position).normalize();
    if (d.y < -0.05) n++;
  }
  return n / 14400;
};
window.auditAt = (shotId, u) => {
  window.renderAt(shotId, u);
  const a = grab(), groups = [building?.group, ...Object.values(props).map(p => p.group)].filter(g => g?.visible);
  groups.forEach(g => { g.visible = false; });
  renderer.render(scene, cam);
  const b = grab();
  groups.forEach(g => { g.visible = true; });
  const lum = i => 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
  let subject = 0, edges = 0;
  for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
    const i = (y * 160 + x) * 4;
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) subject++;
    if (x < 159 && y < 89 && Math.abs(lum(i) - lum(i + 4)) + Math.abs(lum(i) - lum(i + 640)) > 14) edges++;
  }
  const thumb = [];
  for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) {
    let sum = 0;
    for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) sum += lum(((y * 5 + j) * 160 + x * 5 + k) * 4);
    thumb.push(Math.round(sum / 25));
  }
  // máy quay nằm dưới mặt địa hình (tia thẳng lên chạm mặt đất lớn)
  const up = new THREE.Raycaster(cam.position.clone(), new THREE.Vector3(0, 1, 0), 0, 600), big = [];
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o !== sky && o.visible && !o.material?.isShaderMaterial && o.material?.side !== THREE.BackSide) { o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); const c = o.material?.color, grass = c && c.g > c.r * 1.15 && c.g > c.b * 1.15; if (o.geometry.boundingSphere.radius > (grass ? 40 : 120) && (grass || (o.geometry.attributes.position?.count || 0) > 1500)) big.push(o); } });
  const old = big.map(o => o.material.side); big.forEach(o => { o.material.side = THREE.DoubleSide; });
  const under = up.intersectObjects(big, false).length > 0; big.forEach((o, i) => { o.material.side = old[i]; });
  return { under, subject: subject / 14400, edges: edges / 14400, hole: skyPreset === 'space' ? 0 : holeAt(), thumb };
};
// Dò chỗ đứng (render.mjs --stand): thợ đủ lớn trong khung mà lơ lửng hoặc bị chôn, và máy quay nằm dưới mặt đất.
window.standAt = (shotId, u) => {
  window.renderAt(shotId, u);
  scene.updateMatrixWorld(true);
  const solid = [], workers = [];
  (function walk(o) {
    if (!o.visible || o === sky) return;
    if (o.userData.worker) { workers.push(o); return; }
    const m = [].concat(o.material || [])[0];
    if (o.isMesh && m && !m.isShaderMaterial && m.side !== THREE.BackSide) {
      if (o.isInstancedMesh) o.boundingSphere = null; else if (o.geometry.type === 'BufferGeometry') o.geometry.boundingSphere = o.geometry.boundingBox = null;
      solid.push(o);
    }
    o.children.forEach(walk);
  })(scene);
  const ray = new THREE.Raycaster(), P = new THREE.Vector3(), N = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  const seen = [];
  for (const w of workers) {
    w.getWorldPosition(P); const s = w.getWorldScale(N).y * w.userData.worker;
    N.copy(P).setY(P.y + s).project(cam);
    const px = 1.75 * s / (2 * Math.tan(cam.fov * Math.PI / 360) * P.distanceTo(cam.position));   // chiều cao người / chiều cao khung
    if (Math.abs(N.x) < 0.95 && Math.abs(N.y) < 0.95 && N.z < 1 && px > 0.035) seen.push({ P: P.clone(), s, px });
  }
  seen.sort((a, b) => b.px - a.px);
  const r = { n: seen.length, float: 0, buried: 0, gap: 0, under: false };
  for (const { P, s } of seen.slice(0, 12)) {
    ray.set(P.clone().setY(P.y + 1.7 * s), down); ray.far = 60;
    const h = ray.intersectObjects(solid, false)[0], gap = h ? h.distance / s - 1.7 : 60;
    if (gap > 0.5) { r.float++; r.gap = Math.max(r.gap, +(gap * s).toFixed(1)); } else if (gap < -0.7) r.buried++;
  }
  ray.set(cam.position, new THREE.Vector3(0, 1, 0)); ray.far = 400;
  const big = solid.filter(o => { if (o.isInstancedMesh) return false; o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius > 250 && o.geometry.attributes.position.count > 2000; });
  const sides = big.map(o => [o.material, o.material.side]); sides.forEach(([m]) => { m.side = THREE.DoubleSide; });
  r.under = ray.intersectObjects(big, false).length > 0; sides.forEach(([m, v]) => { m.side = v; });
  return r;
};
// Vùng bao của vật thể nhân bản chỉ được tính một lần, còn bản sao thì di chuyển theo tiến độ: không loại theo khung nhìn,
// kẻo thợ, tàu, xe, lớp đổ bê tông biến mất giữa cảnh.
scene.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
window.ready = true;
