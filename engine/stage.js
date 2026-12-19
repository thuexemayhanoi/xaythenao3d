// Builds one episode's world from episode.json and exposes window.renderAt(shotId, u) for the capture script.
// No animation loop: every frame is a pure function of (shot, u), so renders are repeatable.
import * as THREE from 'three';
import { makeSky } from '../kit/sky.js';
import { makeTerrain } from '../kit/terrain.js';
import { setupLighting } from '../kit/lighting.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';
import { makeDumpTruck, makeFlatbedTruck } from '../kit/truck.js';
import { makeScaffold } from '../kit/scaffold.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';
import { makeStoneBlock, makeSledge } from '../kit/stone.js';
import { makeStraightRamp, makeHaulTeams, makeCrowd, makeBlockPiles } from '../kit/site.js';
import { buildLayered } from '../builders/layered.js';
import { cameraAt } from '../camera/presets.js';
import { mountOverlays, loadMapData } from '../overlays/overlays.js';
import { SKIES } from '../kit/sky.js';

const BUILDERS = { layered: buildLayered };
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
scene.add(makeSky({ preset: skyPreset, sunDir }));
scene.fog = new THREE.Fog(SKIES[skyPreset].horizon, world.fogNear ?? 900, world.fogFar ?? 3200);
if (world.terrain) scene.add(makeTerrain(world.terrain));

const building = ep.building ? BUILDERS[ep.building.builder](ep.building) : null;
if (building) scene.add(building.group);
setupLighting(scene, { sunDir, subjectRadius: building?.radius ?? 120, preset: skyPreset });

// Props: static kit pieces and progress-driven site props.
const props = {};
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
  else throw new Error(`Unknown prop type: ${p.type}`);
  place(prop.group, p);
  scene.add(prop.group);
  props[p.id || p.type + Object.keys(props).length] = prop;
}

const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 8000);
await loadMapData();
await document.fonts.ready;

const isVN = ep.meta?.group === VN_GROUP;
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
window.renderAt = (shotId, u) => {
  const shot = ep.shots.find(s => s.id === shotId);
  if (!shot) throw new Error(`No shot ${shotId}`);
  if (current !== shotId) {
    const ovs = [...(shot.overlays || [])];
    if (isVN && !ovs.some(o => o.type === 'disclaimer')) ovs.push({ type: 'disclaimer', text: 'Mô phỏng minh họa' });
    updateOverlays = mountOverlays(ovs);
    current = shotId;
  }
  const [p0, p1] = shot.progress || [1, 1];
  const progress = p0 + (p1 - p0) * u;
  const t = starts[shotId] + u * shot.dur;
  const ctx = { t, u, progress, building };
  if (building) building.setProgress(progress);
  for (const [id, prop] of Object.entries(props)) {
    prop.group.visible = !(shot.hide || []).includes(id);
    prop.update(ctx);
  }
  const camSpec = { ...shot.camera };
  for (const k of ['target', 'center']) if (typeof camSpec[k] === 'string') camSpec[k] = anchor(camSpec[k], progress).toArray();
  if (camSpec.targetOffset) camSpec.target = camSpec.target.map((x, i) => x + camSpec.targetOffset[i]);
  const c = cameraAt(camSpec, u);
  cam.position.copy(c.pos);
  cam.fov = c.fov;
  cam.updateProjectionMatrix();
  cam.lookAt(c.target);
  if (building) building.setCut(c.cut || null);
  cam.updateMatrixWorld();
  updateOverlays(shot.dur * u, { ...ctx, project: (at, off) => project(at, progress, off) });
  renderer.render(scene, cam);
  return true;
};
window.ready = true;
