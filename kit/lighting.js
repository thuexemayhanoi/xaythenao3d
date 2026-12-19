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
  scene.add(new THREE.HemisphereLight(0xbfdcff, 0xc9a06a, 0.85));
  return key;
}
