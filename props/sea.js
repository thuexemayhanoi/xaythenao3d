// Shared water surface for the whole channel (sea, reservoir, river, lock chamber).
// makeWater() is used directly by builders; the default export is the episode prop "sea".
//
// Prop params (episode.json):  { "type": "sea", "level": 0, "rect": [x0, z0, x1, z1] | "polygon": [[x,z],...],
//   "depth": 0 (0 = flat surface, > 0 = water volume down to level - depth, shows in section cuts),
//   "color": 0x2f9bd8, "opacity": 0.88, "waves": 1 (ripple strength, 0 = still),
//   "levels": [[p, y], ...]  (optional: level keyed on construction progress, linear between keys) }
// Waves are drawn in the fragment shader from world position and time, so the mesh stays light and every
// frame is a pure function of (t, level).
import * as THREE from 'three';

export const WATER = { sea: 0x2b93d1, deep: 0x1f74b4, river: 0x3aa0d8, lake: 0x2f8fd0, muddy: 0x8fa66a, foam: 0xf4fbff };

function shapeOf({ rect, polygon }) {
  const pts = polygon || (rect && [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]]) ||
    [[-3000, -3000], [3000, -3000], [3000, 3000], [-3000, 3000]];
  // Shape lives in XY; after rotateX(-90deg) shape (x, y) lands on world (x, 0, -y), so store y = -z.
  return new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
}

const waterMats = new Set();
export function makeWaterMaterial({ color = WATER.sea, opacity = 0.88, waves = 1, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 0.45, metalness: 0.0, transparent: opacity < 1, opacity, side,
  });
  m.userData.uTime = { value: 0 };
  m.userData.uWave = { value: waves };
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = m.userData.uTime;
    sh.uniforms.uWave = m.userData.uWave;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform float uTime; uniform float uWave;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 q = vWPos.xz;
          float t = uTime;
          float dx = cos(q.x * 0.045 + t * 1.3) * 0.6 + cos((q.x + q.y) * 0.11 - t * 1.9) * 0.35 + cos(q.x * 0.31 + q.y * 0.07 + t * 2.7) * 0.15;
          float dz = cos(q.y * 0.05 - t * 1.1) * 0.6 + cos((q.y - q.x) * 0.09 + t * 1.7) * 0.35 + cos(q.y * 0.27 - q.x * 0.05 - t * 2.3) * 0.15;
          // only the upward-facing surface ripples; cut faces of a volume stay flat
          float up = smoothstep(0.6, 0.9, abs((inverse(viewMatrix) * vec4(normal, 0.0)).y));
          vec3 pert = (viewMatrix * vec4(dx, 0.0, dz, 0.0)).xyz * 0.05 * uWave * up;
          normal = normalize(normal + pert);
        }`);
  };
  m.customProgramCacheKey = () => 'xtn-water';
  waterMats.add(m);
  return m;
}

// Builders cannot see shot time; any water-aware prop (sea, ship) calls this so every water surface ripples.
export function setWaterTime(t) { for (const m of waterMats) m.userData.uTime.value = t; }

// rect / polygon in world x,z; level = surface y; depth > 0 makes a volume (for section cuts).
export function makeWater({ rect, polygon, level = 0, depth = 0, color, opacity, waves = 1, renderOrder = 1 } = {}) {
  const shape = shapeOf({ rect, polygon });
  let geo;
  if (depth > 0) {
    geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); // extrude axis +Z -> +Y; spans y 0..1
  } else {
    geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
  }
  const material = makeWaterMaterial({ color, opacity, waves, side: depth > 0 ? THREE.DoubleSide : THREE.FrontSide });
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = renderOrder;
  const api = {
    mesh, material, level, depth,
    setLevel(y) {
      api.level = y;
      if (depth > 0) { mesh.position.y = y - depth; mesh.scale.y = depth; } else mesh.position.y = y;
    },
    // Volume whose bottom stays put while the surface moves (reservoir filling).
    setSpan(bottom, top) {
      api.level = top;
      mesh.visible = top > bottom + 0.01;
      mesh.position.y = bottom; mesh.scale.y = Math.max(0.01, top - bottom);
    },
    setTime(t) { material.userData.uTime.value = t; },
    setClip(planes) { material.clippingPlanes = planes; },
  };
  api.setLevel(level);
  return api;
}

const lerpKeys = (keys, p) => {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) {
    const [a, ya] = keys[i - 1], [b, yb] = keys[i];
    return ya + (yb - ya) * THREE.MathUtils.smoothstep(p, a, b);
  }
  return keys[keys.length - 1][1];
};

export default function sea(p) {
  const w = makeWater({ ...p, color: p.color ?? WATER.sea, opacity: p.opacity ?? 0.88, waves: p.waves ?? 1 });
  const group = new THREE.Group();
  group.add(w.mesh);
  return {
    group, water: w,
    update(ctx) {
      setWaterTime(ctx.t);
      if (p.levels) w.setLevel(lerpKeys(p.levels, ctx.progress));
    },
    anchor() { return new THREE.Vector3(0, w.level, 0); },
  };
}
