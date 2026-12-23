// Water + banks for bridges: a heightfield whose profile along the bridge axis (x) comes from the builder's
// groundAt(x) (building.ground in episode.json), so pier footings always sit on the terrain. Water is a flat
// sheet at y = 0 (river, sea or muddy delta water). Optional trees and houses on dry land.
// { "id": "water", "type": "bridge_water", "size": 6000, "depth": 4000, "color": "river|sea|red|mekong|0xRRGGBB",
//   "land": "grass|rock|dry", "meander": 120, "rough": 6, "trees": 500, "houses": 80, "coastZ": null,
//   "clear": [[x, z, r]] }
import * as THREE from 'three';
import { fbm, rng } from '../kit/noise.js';

const WATER = { river: 0x3a9fd0, sea: 0x2a8fc6, red: 0xc4875a, mekong: 0x86b0a2, lake: 0x4aa7cf };

// Subtle ripple streaks so a flat sheet reads as water (canvas texture, repeated).
function rippleTexture(color, seed) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), c = new THREE.Color(color), r = rng(seed);
  g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = r() * 256, y = r() * 256, w = 6 + r() * 26, light = r() < 0.65;
    g.strokeStyle = light ? 'rgba(255,255,255,0.16)' : 'rgba(0,30,60,0.10)'; g.lineWidth = 1 + r() * 1.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
    g.beginPath(); g.moveTo(x + w - 256, y); g.lineTo(x - 256, y); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const LAND = {
  grass: { low: 0x6fa64c, high: 0x98c86a, rock: 0x9b8a78, bank: 0xd8c08a, bed: 0x7d7a5f },
  rock: { low: 0x8f8370, high: 0xb3a58c, rock: 0x857563, bank: 0xd6c49a, bed: 0x6e6a58 },
  dry: { low: 0xb8a36a, high: 0xd4c084, rock: 0xa88f70, bank: 0xe0cf9c, bed: 0x8a7b5a },
  delta: { low: 0x5f9e45, high: 0x86bd5c, rock: 0x8a9a6a, bank: 0xa89060, bed: 0x6a5a40 },
};

export default function bridgeWater(p) {
  const b = p.building;
  const size = p.size ?? 6000, depth = p.depth ?? size * 0.7;
  const nx = p.segX ?? 260, nz = p.segZ ?? 160;
  const ground = b?.groundAt ?? (() => -10);
  const L = LAND[p.land ?? 'grass'];
  const seed = p.seed ?? 4, rough = p.rough ?? 6, meander = p.meander ?? 0, corridor = p.corridor ?? (b?.width ?? 30) + 40;
  const ox = p.offsetX ?? (b ? (b.xMin + b.xMax) / 2 : 0);
  const coast = p.coastZ; // optional: land rises again far away in z (e.g. far shore)
  const heightAt = (x, z) => {
    const away = THREE.MathUtils.smoothstep(Math.abs(z), corridor, corridor * 4);
    const xm = x + meander * Math.sin(z / 380) * away;
    let y = ground(xm);
    const n = fbm(x / 260, z / 260, seed, 4) - 0.5;
    y += n * rough * 2 * (0.25 + 0.75 * away) * (y > 0 ? 1 : 0.4);
    if (coast) { const c = THREE.MathUtils.smoothstep(Math.abs(z), coast[0], coast[1]); y = THREE.MathUtils.lerp(y, Math.max(y, coast[2] + n * 30), c); }
    return y;
  };
  const geo = new THREE.PlaneGeometry(size, depth, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const cLow = new THREE.Color(L.low), cHigh = new THREE.Color(L.high), cRock = new THREE.Color(L.rock), cBank = new THREE.Color(L.bank), cBed = new THREE.Color(L.bed);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + ox, z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setX(i, x);
    pos.setY(i, y);
    const slope = Math.abs(heightAt(x + 8, z) - y) + Math.abs(heightAt(x, z + 8) - y);
    if (y < -0.5) c.copy(cBed);
    else if (y < 1.8) c.copy(cBank);
    else c.copy(cLow).lerp(cHigh, THREE.MathUtils.clamp(fbm(x / 90, z / 90, seed + 9, 3) * 1.6 - 0.3, 0, 1));
    if (y > 2 && slope > 9) c.lerp(cRock, THREE.MathUtils.clamp((slope - 9) / 10, 0, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const group = new THREE.Group();
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  land.receiveShadow = true;
  group.add(land);

  const wc = typeof p.color === 'number' ? p.color : (WATER[p.color] ?? WATER.river);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.6, depth * 1.6, 1, 1),
    new THREE.MeshStandardMaterial({ map: rippleTexture(wc, seed), roughness: 0.3, metalness: 0.05, transparent: true, opacity: p.opacity ?? 0.88, depthWrite: false }));
  water.material.map.repeat.set(size * 1.6 / 90, depth * 1.6 / 90);
  water.rotation.x = -Math.PI / 2;
  water.position.set(ox, p.level ?? 0, 0);
  water.receiveShadow = true;
  water.renderOrder = 1;
  group.add(water);
  // soft lighter band where water meets land (reads as shallow water at the shoreline)
  const rand = rng(seed + 3);
  const clear = p.clear ?? []; // [[x, z, r], ...] zones kept free of trees and houses (charts, props)
  const keep = (x, z) => !clear.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r) && (Math.abs(z) > corridor * 0.9 || x < (b?.xMin ?? -1e9) - 40 || x > (b?.xMax ?? 1e9) + 40);

  if (p.trees) {
    const trunk = [], crown = [];
    let tries = 0;
    while (crown.length < p.trees && tries++ < p.trees * 30) {
      const x = ox + (rand() - 0.5) * size * 0.8, z = (rand() - 0.5) * depth * 0.8;
      const y = heightAt(x, z);
      if (y < 2.5 || !keep(x, z)) continue;
      if (Math.abs(heightAt(x + 6, z) - y) > 4) continue;
      const s = 4 + rand() * 5;
      trunk.push([x, y, z, s]); crown.push([x, y, z, s]);
    }
    const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 5), new THREE.MeshStandardMaterial({ color: 0x7a5a3a }), trunk.length);
    const cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.9 }), crown.length);
    const m = new THREE.Matrix4(), cc = new THREE.Color();
    trunk.forEach(([x, y, z, s], i) => {
      tr.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + s * 0.3, z), new THREE.Quaternion(), new THREE.Vector3(s * 0.2, s * 0.6, s * 0.2)));
      cr.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + s * 0.85, z), new THREE.Quaternion(), new THREE.Vector3(s * 0.5, s * 0.55, s * 0.5)));
      cr.setColorAt(i, cc.set(p.treeColor ?? 0x4f8f3a).multiplyScalar(0.8 + rand() * 0.4));
    });
    cr.castShadow = true;
    group.add(tr, cr);
  }
  if (p.houses) {
    const box = [], roof = [];
    let tries = 0;
    const near = p.housesNear ?? null; // [xMin, xMax] band where houses cluster
    while (box.length < p.houses && tries++ < p.houses * 40) {
      const x = near ? near[0] + rand() * (near[1] - near[0]) : ox + (rand() - 0.5) * size * 0.6;
      const z = (rand() - 0.5) * (p.housesDepth ?? depth * 0.5);
      const y = heightAt(x, z);
      if (y < 2 || !keep(x, z) || Math.abs(heightAt(x + 10, z) - y) > 2.5) continue;
      const w = 8 + rand() * 8, d = 8 + rand() * 10, h = 5 + rand() * (p.houseH ?? 10);
      box.push([x, y, z, w, h, d]);
    }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), box.length);
    const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), box.length);
    const m = new THREE.Matrix4(), cc = new THREE.Color();
    const walls = [0xf3ead8, 0xf6f1e6, 0xf0d9a8, 0xe9e2d0, 0xf4e3c2], roofs = [0xc4553a, 0xb8483a, 0x8a5a44, 0x6d7f8a];
    box.forEach(([x, y, z, w, h, d], i) => {
      bm.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + h / 2 - 0.5, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
      rm.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + h + 0.2, z), new THREE.Quaternion(), new THREE.Vector3(w + 0.6, 0.8, d + 0.6)));
      bm.setColorAt(i, cc.set(walls[i % walls.length]));
      rm.setColorAt(i, cc.set(roofs[(i * 7) % roofs.length]));
    });
    bm.castShadow = rm.castShadow = true;
    group.add(bm, rm);
  }
  return { group, update() {}, anchor: () => new THREE.Vector3(ox, 0, 0) };
}
