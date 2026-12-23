// Clean gradient sky dome with a soft sun glow and a few puffy clouds.
import * as THREE from 'three';
import { rng } from './noise.js';

export const SKIES = {
  day: { top: 0x3d8fe0, horizon: 0xcfe8f7, sun: 0xfff3d0 },
  golden: { top: 0x4a74b8, horizon: 0xffc98a, sun: 0xffb060 },
  dusk: { top: 0x5b6aa8, horizon: 0xffb7a0, sun: 0xff9a60 },
  storm: { top: 0x55626f, horizon: 0xaab5bd, sun: 0x000000 },
  night: { top: 0x16213f, horizon: 0x4a5f8f, sun: 0x000000 },
  space: { top: 0x02040c, horizon: 0x08122a, sun: 0xfff8ea },
};

export function makeSky({ preset = 'day', sunDir = new THREE.Vector3(0.5, 0.6, 0.4), clouds = preset === 'space' ? 0 : 14, seed = 7, radius = 3000 } = {}) {
  const p = SKIES[preset];
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(p.top) }, horizon: { value: new THREE.Color(p.horizon) },
        sunCol: { value: new THREE.Color(p.sun) }, sunDir: { value: sunDir.clone().normalize() },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, horizon, sunCol, sunDir; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y, 0.0, 1.0);
          vec3 c = mix(horizon, top, pow(h, 0.55));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += sunCol * (pow(s, 600.0) * 1.2 + pow(s, 12.0) * 0.18);
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  dome.renderOrder = -1;
  g.add(dome);

  const rand = rng(seed);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdfeaf5, emissiveIntensity: 0.35, fog: false });
  const puff = new THREE.SphereGeometry(1, 12, 8);
  for (let i = 0; i < clouds; i++) {
    const c = new THREE.Group();
    const a = rand() * Math.PI * 2, d = 900 + rand() * 1200;
    c.position.set(Math.cos(a) * d, 220 + rand() * 260, Math.sin(a) * d);
    const n = 4 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(puff, cloudMat);
      const r = 30 + rand() * 40;
      s.scale.set(r * 1.4, r * 0.7, r);
      s.position.set((k - n / 2) * 45 + rand() * 20, rand() * 15, rand() * 30);
      c.add(s);
    }
    c.lookAt(0, c.position.y, 0);
    g.add(c);
  }
  if (preset === 'space') {  // star field on the dome
    const pos = new Float32Array(2400 * 3);
    for (let i = 0; i < 2400; i++) {
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2, r = radius * 0.95, q = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * q * r, u * r, Math.sin(a) * q * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
  }
  Object.assign(g.userData, { sunDir: sunDir.clone().normalize(), dome, cloudMat });
  return g;
}
