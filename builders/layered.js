// Layered (course-by-course) builder: pyramids, city walls.
// Returns { group, total, radius, setProgress(p), heightAt(p), frontier(p), setCut(cut), setClip(planes) }.
// Progress p in 0..1 = construction progress: blocks are laid course by course, bottom up,
// so the structure gains height slowly at first (the lower courses hold most of the stone).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from '../kit/noise.js';
import { PALETTE } from '../kit/materials.js';

function pyramidBlocks({ base = 230.3, height = 146.6, courses = 48 }) {
  const h = height / courses, out = [];
  for (let i = 0; i < courses; i++) {
    const L = base * (1 - (i + 0.5) / courses);
    const n = Math.max(1, Math.round(L / (h * 1.3)));
    const w = L / n;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const shell = a === 0 || b === 0 || a === n - 1 || b === n - 1 || i === courses - 1;
      out.push({ x: -L / 2 + (a + 0.5) * w, y: i * h, z: -L / 2 + (b + 0.5) * w, sx: w, sy: h, sz: w, course: i, shell,
        ring: Math.min(a, b, n - 1 - a, n - 1 - b) });
    }
  }
  return { blocks: out, courseH: h, radius: base * 0.75 };
}

// path: [[x,z], ...]; wall tapers from thickBottom to thickTop; crenellations on top.
// path: [[x, z, y?], ...] (y = cao độ chân tường, để tường bám sườn núi); paths: nhiều đường gấp khúc (chừa lối cổng).
// skin: thickness of the facing on each side (m). With it, every block is split into outer skin, earth/rubble core
// (shell: false, drawn in coreColor) and inner skin, so a section cut shows the core between two faces.
function wallBlocks({ path = [[-60, 0], [60, 0]], paths = null, height = 8, thickBottom = 6.5, thickTop = 5, courses = 12, blockLen = 2.4, skin = 0 }) {
  const h = height / courses, out = [];
  const lines = paths || [path];
  const segs = lines.flatMap(pl => pl.slice(1).map((p, k) => [pl[k], p]));
  for (let i = 0; i <= courses; i++) {
    const crest = i === courses;
    const t = crest ? 0.6 : THREE.MathUtils.lerp(thickBottom, thickTop, i / courses);
    for (const [[x1, z1, y1 = 0], [x2, z2, y2 = 0]] of segs) {
      const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / blockLen));
      const rot = Math.atan2(x2 - x1, z2 - z1);
      const nx = Math.cos(rot), nz = -Math.sin(rot); // outward normal
      for (let k = 0; k < n; k++) {
        if (crest && k % 2) continue;
        const f = (k + 0.5) / n, off = crest ? thickTop / 2 - 0.3 : 0;
        const base = { x: x1 + (x2 - x1) * f + nx * off, y: i * h + y1 + (y2 - y1) * f, z: z1 + (z2 - z1) * f + nz * off,
          sx: t, sy: crest ? h * 1.4 : h, sz: len / n, rotY: rot, course: i };
        if (!skin || crest || t <= 2 * skin + 0.5) { out.push(base); continue; }
        const core = t - 2 * skin;
        for (const [o, w, shell] of [[-(core + skin) / 2, skin, true], [0, core, false], [(core + skin) / 2, skin, true]])
          out.push({ ...base, x: base.x + nx * o, z: base.z + nz * o, sx: w, shell });
      }
    }
  }
  const r = Math.max(...lines.flat().map(([x, z]) => Math.hypot(x, z)));
  return { blocks: out, courseH: h, radius: r + thickBottom };
}

const SHAPES = { pyramid: pyramidBlocks, wall: wallBlocks };

export function buildLayered(params = {}) {
  const { shape = 'pyramid', color = PALETTE.limestone, casing = shape === 'pyramid', seed = 11 } = params;
  const { blocks, courseH, radius } = SHAPES[shape](params);
  const group = new THREE.Group();
  const clipPlanes = [];

  const blockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const geo = new RoundedBoxGeometry(1, 1, 1, 1, 0.06);
  const inst = new THREE.InstancedMesh(geo, blockMat, blocks.length);
  inst.castShadow = inst.receiveShadow = true;
  const rand = rng(seed), base = new THREE.Color(color), c = new THREE.Color();
  const core = new THREE.Color(params.coreColor ?? PALETTE.coreStone);
  blocks.forEach((b, k) => {
    const v = 0.94 + rand() * 0.1;
    c.copy(b.shell === false ? core : base).multiplyScalar(v); // core stone shows only in section cuts
    c.offsetHSL((rand() - 0.5) * 0.02, 0, 0);
    inst.setColorAt(k, c);
  });
  group.add(inst);
  // Every block's matrix and colour, in laying order; draw() copies only the visible ones into the mesh.
  const mats = new Float32Array(blocks.length * 16), cols = inst.instanceColor.array.slice();

  const total = blocks.length;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  let cut = null; // { axis: 'x'|'z', offset }: whole blocks beyond the cut are hidden (clean Lego-style section)
  const isCut = b => cut && b[cut.axis] > cut.offset;
  const place = (k, lift = 0) => {
    const b = blocks[k];
    q.setFromAxisAngle(Y, b.rotY || 0);
    const k0 = isCut(b) ? 0 : 0.97;
    s.set(b.sx * k0, b.sy * k0, b.sz * k0);
    p.set(b.x, b.y + b.sy / 2 + lift, b.z);
    m4.compose(p, q, s);
    m4.toArray(mats, k * 16);
  };
  blocks.forEach((_, k) => place(k));

  // Tens of thousands of core blocks are walled in by their neighbours: skipping them renders many times faster.
  // Drawn: the two outer rings, the two newest courses, and the slab just behind a section cut.
  const draw = n => {
    const top = blocks[Math.min(n, total - 1)].course, M = inst.instanceMatrix.array, C = inst.instanceColor.array;
    let j = 0;
    for (let k = 0; k <= n && k < total; k++) {
      const b = blocks[k];
      if (isCut(b)) continue;
      if (b.ring >= 2 && b.course <= top - 2 && !(cut && b[cut.axis] > cut.offset - 2.5 * b.sx)) continue;
      for (let i = 0; i < 16; i++) M[j * 16 + i] = mats[k * 16 + i];
      for (let i = 0; i < 3; i++) C[j * 3 + i] = cols[k * 3 + i];
      j++;
    }
    inst.count = j;
    inst.instanceMatrix.needsUpdate = inst.instanceColor.needsUpdate = true;
  };

  let casingMesh = null;
  const casingClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  if (casing && shape === 'pyramid') {
    const H = params.height ?? 146.6, B = params.base ?? 230.3;
    const cone = new THREE.ConeGeometry(B / Math.SQRT2 * 1.01, H * 1.005, 4, 1);
    cone.rotateY(Math.PI / 4);
    cone.translate(0, H / 2, 0);
    casingMesh = new THREE.Mesh(cone, new THREE.MeshStandardMaterial({
      color: PALETTE.casing, roughness: 0.55, flatShading: true, clippingPlanes: [casingClip], clipShadows: true, side: THREE.DoubleSide }));
    casingMesh.castShadow = casingMesh.receiveShadow = true;
    group.add(casingMesh);
  }

  const BLOCK_SHARE = casingMesh ? 0.9 : 1.0; // last 10% of progress = casing stones, bottom up
  const topY = Math.max(...blocks.map(b => b.y + b.sy));

  let laid = total - 1; // last block drawn
  let lifted = -1; // index of the block currently being hoisted into place
  const api = {
    group, total, radius, courseH, topY, blocks,
    setProgress(pr) {
      const f = THREE.MathUtils.clamp(pr / BLOCK_SHARE, 0, 1) * total;
      const n = Math.floor(f);
      if (lifted >= 0 && lifted < total) place(lifted);
      if (n < total) { place(n, (1 - (f - n)) * courseH * 2.5); lifted = n; }
      draw(laid = Math.min(n, total - 1));
      if (casingMesh) {
        const cp = THREE.MathUtils.clamp((pr - BLOCK_SHARE) / (1 - BLOCK_SHARE), 0, 1);
        casingMesh.visible = cp > 0;
        casingClip.constant = cp * topY * 1.01;
        casingMesh.material.clippingPlanes = [casingClip, ...clipPlanes];
      }
    },
    heightAt(pr) {
      const n = Math.min(total - 1, Math.floor(THREE.MathUtils.clamp(pr / BLOCK_SHARE, 0, 1) * (total - 1)));
      return blocks[n].y + blocks[n].sy;
    },
    frontier(pr) {
      const n = Math.min(total - 1, Math.floor(THREE.MathUtils.clamp(pr / BLOCK_SHARE, 0, 1) * (total - 1)));
      const b = blocks[n];
      return new THREE.Vector3(b.x, b.y + b.sy, b.z);
    },
    // Section cut. Blocks are removed whole; the thin casing shell is clipped by a plane.
    setCut(c) {
      const same = (c && cut && c.axis === cut.axis && c.offset === cut.offset) || (!c && !cut);
      if (same) return;
      cut = c;
      blocks.forEach((_, k) => place(k));
      draw(laid);
      lifted = -1;
      const n = c && new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0);
      api.setClip(c ? [new THREE.Plane(n, c.offset)] : []);
    },
    // Clip planes keep the side the normal points to (three.js convention).
    setClip(planes) {
      clipPlanes.length = 0;
      clipPlanes.push(...planes);
      if (casingMesh) casingMesh.material.clippingPlanes = [casingClip, ...clipPlanes];
    },
  };
  if (shape === 'pyramid') {
    const H = params.height ?? 146.6, B = params.base ?? 230.3;
    api.faceAt = y => (B / 2) * (1 - y / H); // z of the +z face at height y
  }
  // Named phases and camera setups for the shot planner (see docs/BUILDER_CONTRACT.md).
  api.stages = [
    { id: 'base', label: 'Các lớp đáy', from: 0, to: BLOCK_SHARE * 0.3 },
    { id: 'body', label: 'Thân công trình lên cao', from: BLOCK_SHARE * 0.3, to: BLOCK_SHARE * 0.85 },
    { id: 'top', label: 'Những lớp trên cùng', from: BLOCK_SHARE * 0.85, to: BLOCK_SHARE },
    ...(casingMesh ? [{ id: 'casing', label: 'Ốp lớp vỏ ngoài', from: BLOCK_SHARE, to: 1 }] : []),
  ];
  const R = radius, cy = topY * 0.3;
  api.views = {
    hero: { preset: 'orbit', center: [0, cy, 0], radius: R * 2.2, height: topY * 0.7, startDeg: 30, sweep: 25 },
    wide: { preset: 'orbit', center: [0, cy, 0], radius: R * 3, height: topY * 1.2, startDeg: 120, sweep: 40 },
    low: { preset: 'orbit', center: [0, topY * 0.5, 0], radius: R * 1.6, height: 4, startDeg: 200, sweep: 20, lookUp: topY * 0.2 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: R * 0.6, height: R * 3.2, startDeg: 0, sweep: 30 },
    cut: { preset: 'sectionCut', axis: 'x', cutFrom: R * 0.6, cutTo: 0, center: [0, cy, 0], radius: R * 1.9, height: topY * 0.55, startDeg: 58, sweep: 12 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [1, 0.6, 0.8], fromDist: 90, toDist: 35 },
  };
  api.setProgress(1);
  return api;
}

export default buildLayered;
