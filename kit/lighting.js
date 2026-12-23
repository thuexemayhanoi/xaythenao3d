// Soft key light with shadows + sky/ground fill. Shadow box follows the subject's size.
import * as THREE from 'three';

export function setupLighting(scene, { sunDir, subjectRadius = 150, preset = 'day' } = {}) {
  const warm = preset === 'golden' ? 0xffd7a0 : 0xfff4e0;
  const key = new THREE.DirectionalLight(warm, preset === "golden" ? 2.8 : 3.6);
  key.position.copy(sunDir).multiplyScalar(subjectRadius * 3);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  const r = subjectRadius * 1.4;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: subjectRadius * 8 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.6;
  scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(0xbfdcff, 0xc9a06a, 0.85);
  scene.add(hemi);
  return { key, hemi };
}

// Trời riêng cho một cảnh ("sky" trong shot hoặc part của episode.json): đổi vòm trời, mây, sương, nắng. low = nắng thấp, bóng dài.
const MOODS = {
  day: { key: [0xfff4e0, 3.6], hemi: 0.85, cloud: [0xffffff, 0xdfeaf5] },
  golden: { key: [0xffcf90, 3.0], hemi: 0.75, cloud: [0xffe6c8, 0xf3c79a], low: 0.42 },
  dusk: { key: [0xff9a5c, 2.4], hemi: 0.6, cloud: [0xd98a78, 0x8a5566], low: 0.3 },
  storm: { key: [0xc8d2dc, 1.5], hemi: 0.75, cloud: [0x6b7680, 0x4a545e] },
  night: { key: [0xb4c8ff, 1.5], hemi: 0.5, cloud: [0x3a4766, 0x1c2742] },
};
export function moodSetter({ scene, sky, lights, sunDir, subjectRadius, base, skies }) {
  const { dome, cloudMat } = sky.userData, { key, hemi } = lights, u = dome.material.uniforms;
  const start = { key: [key.color.getHex(), key.intensity], hemi: hemi.intensity, cloud: [cloudMat.color.getHex(), cloudMat.emissive.getHex()] };
  let current = base;
  return (name = base) => {
    if (name === current) return;
    const m = name === base ? start : MOODS[name], c = skies[name];
    if (!m || !c) throw new Error(`No sky ${name}`);
    current = name;
    u.top.value.set(c.top); u.horizon.value.set(c.horizon); u.sunCol.value.set(c.sun);
    scene.fog.color.set(c.horizon);
    key.color.set(m.key[0]); key.intensity = m.key[1]; hemi.intensity = m.hemi;
    cloudMat.color.set(m.cloud[0]); cloudMat.emissive.set(m.cloud[1]);
    const d = sunDir.clone();
    if (m.low) d.y = Math.hypot(d.x, d.z) * m.low;
    d.normalize();
    u.sunDir.value.copy(d);
    key.position.copy(d).multiplyScalar(subjectRadius * 3);
  };
}
