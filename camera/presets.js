// Camera presets. Each preset maps local shot time u (0..1) to { pos, target, fov, clip? }.
// All positions are plain [x, y, z] arrays in metres so they can live in episode.json.
import * as THREE from 'three';

export const ease = {
  linear: u => u,
  inOut: u => u * u * (3 - 2 * u),
  out: u => 1 - (1 - u) ** 3,
};
const V = a => new THREE.Vector3(...a);
const deg = THREE.MathUtils.degToRad;

// Fly around a centre. sweep in degrees; height/radius may change during the move.
export function orbit({ center = [0, 0, 0], radius = 300, radiusEnd, height = 80, heightEnd, startDeg = 30, sweep = 40, lookUp = 0, fov = 40, easing = 'inOut' }, u) {
  const e = ease[easing](u);
  const r = THREE.MathUtils.lerp(radius, radiusEnd ?? radius, e);
  const h = THREE.MathUtils.lerp(height, heightEnd ?? height, e);
  const a = deg(startDeg + sweep * e);
  const c = V(center);
  return { pos: new THREE.Vector3(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r), target: c.clone().add(new THREE.Vector3(0, lookUp, 0)), fov };
}

// Straight move from -> to while looking at target (or targetEnd at the end).
export function dolly({ from, to, target, targetEnd, fov = 40, easing = 'inOut' }, u) {
  const e = ease[easing](u);
  return { pos: V(from).lerp(V(to), e), target: V(target).lerp(V(targetEnd ?? target), e), fov };
}

// Push in on a detail: camera travels along dir toward target from fromDist to toDist.
export function zoomDetail({ target, dir = [1, 0.5, 1], fromDist = 120, toDist = 15, fovFrom = 40, fovTo = 30, easing = 'out' }, u) {
  const e = ease[easing](u);
  const d = THREE.MathUtils.lerp(fromDist, toDist, e);
  const t = V(target);
  return { pos: t.clone().add(V(dir).normalize().multiplyScalar(d)), target: t, fov: THREE.MathUtils.lerp(fovFrom, fovTo, e) };
}

// Cutaway: a clip plane slides through the model (along axis) while the camera drifts around it.
// cutFrom/cutTo are plane offsets in metres; the camera sees the cut face (keepSide).
export function sectionCut({ center = [0, 0, 0], axis = 'x', cutFrom = 150, cutTo = 0, radius = 320, height = 60, startDeg = 70, sweep = 20, fov = 38, easing = 'inOut' }, u) {
  const e = ease[easing](u);
  const shot = orbit({ center, radius, height, startDeg, sweep, fov, easing }, u);
  // Everything with coordinate > offset is removed: the camera (on the + side) looks at the cut face.
  shot.cut = { axis, offset: THREE.MathUtils.lerp(cutFrom, cutTo, e) };
  return shot;
}

export const PRESETS = { orbit, dolly, zoomDetail, sectionCut };

export function cameraAt(spec, u) {
  const fn = PRESETS[spec.preset];
  if (!fn) throw new Error(`Unknown camera preset: ${spec.preset}`);
  return fn(spec, u);
}
