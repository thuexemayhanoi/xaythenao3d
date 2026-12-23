// Đào giếng đứng tròn (Ø 32 m, sâu ~70 m): tường vây bê tông dựng thành vòng quanh miệng giếng, rồi lòng giếng đào sâu dần,
// cẩu và gầu ngoạm đưa đất lên. Nửa trước của mặt đất cắt hở để thấy thành giếng và đáy đang đào.
// { type: 'water_shaft', id, pos, rotY, radius: 16, depth: 70, grow: [p0,p1] (trống = theo u) }
// Neo ":0" miệng giếng, ":1" đáy đang đào, ":2" cẩu.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

const clamp01 = x => Math.min(1, Math.max(0, x));

export default function waterShaft(p) {
  const R = p.radius ?? 16, Dp = p.depth ?? 70, group = new THREE.Group();
  const G = 2400;
  // ground slab with a round hole (extruded shape), earth block below cut open at the front (z > 0 half removed)
  const sh = new THREE.Shape(); sh.moveTo(-G / 2, -G / 2); sh.lineTo(G / 2, -G / 2); sh.lineTo(G / 2, G / 2); sh.lineTo(-G / 2, G / 2); sh.lineTo(-G / 2, -G / 2);
  const hole = new THREE.Path(); hole.absarc(0, 0, R + 1.2, 0, Math.PI * 2, true); sh.holes.push(hole);
  const gg = new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: false, curveSegments: 48 }); gg.rotateX(Math.PI / 2);
  const ground = mesh(gg, mat(0x86a95a)); group.add(ground);
  // earth layers around the shaft on the back half (front open as a cut): stacked half-annuli
  const layersC = [0x9c8a63, 0x5e4632, 0xc2a46a, 0x7d6f5c];
  for (let k = 0; k < 4; k++) {
    const y0 = -4 - k * (Dp + 10) / 4, h = (Dp + 10) / 4;
    const s2 = new THREE.Shape(); s2.absarc(0, 0, 140, 0, Math.PI, false); s2.lineTo(-R - 1.2, 0); s2.absarc(0, 0, R + 1.2, Math.PI, 0, true); s2.lineTo(140, 0);
    const g2 = new THREE.ExtrudeGeometry(s2, { depth: h, bevelEnabled: false, curveSegments: 40 }); g2.rotateX(Math.PI / 2);
    const m = mesh(g2, mat(layersC[k], { emissive: layersC[k], emissiveIntensity: 0.3 })); m.position.y = y0; m.rotation.y = Math.PI; group.add(m);
  }
  // diaphragm wall: ring of panels, built downward before digging
  const panels = [], NP = 24;
  for (let i = 0; i < NP; i++) {
    const a = (i + 0.5) / NP * Math.PI * 2, pn = mesh(new THREE.BoxGeometry(2 * Math.PI * R / NP * 0.98, 1, 1.2), mat(i % 2 ? 0xd6d1c6 : 0xc8c2b6));
    pn.position.set(Math.cos(a) * (R + 0.6), 0, Math.sin(a) * (R + 0.6)); pn.rotation.y = -a + Math.PI / 2; group.add(pn); panels.push(pn);
  }
  // excavation: earth core inside the ring, its top drops as digging goes on
  const core = mesh(new THREE.CylinderGeometry(R, R, 1, 40), mat(0x8a7356)); group.add(core);
  const floorBits = Array.from({ length: 8 }, (_, i) => { const c = mesh(new THREE.DodecahedronGeometry(1.5 + (i % 3) * 0.6), mat(0x6e5a42)); group.add(c); return c; });
  const crane = makeTowerCrane({ height: 50, jib: 40 }); crane.position.set(R + 12, 0, -R - 8); group.add(crane);
  const grab = mesh(new THREE.BoxGeometry(3, 3, 3), mat(PALETTE.steelDark)); group.add(grab);
  const line = mesh(new THREE.BoxGeometry(0.25, 1, 0.25), mat(0x222222)); group.add(line);
  const crew = Array.from({ length: 6 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); group.add(w); return w; });
  const A = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -10, 0), new THREE.Vector3(R + 12, 40, -R - 8)];
  return {
    group,
    update(ctx) {
      const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : clamp01((ctx.u ?? 0) * 1.1), t = ctx.t;
      const wf = clamp01(g / 0.4), df = clamp01((g - 0.35) / 0.65);
      panels.forEach((pn, i) => { const f = clamp01(wf * 1.6 - (i / NP) * 0.6), h = Dp * f; pn.visible = f > 0.01; pn.scale.y = Math.max(0.01, h); pn.position.y = -h / 2; });
      const dig = Dp * df; core.scale.y = Math.max(0.01, Dp - dig); core.position.y = -dig - (Dp - dig) / 2; core.visible = Dp - dig > 0.3;
      floorBits.forEach((b, i) => { b.position.set(Math.cos(i) * R * 0.5, -dig + 0.8, Math.sin(i * 1.7) * R * 0.5); b.visible = df > 0.02; });
      A[1].set(0, -dig, 0);
      setCrane(crane, { slewDeg: 225 + 10 * Math.sin(t * 0.3), trolley: 0.55, drop: 0.5 });
      const gy = -dig + 2 + (Math.sin(t * 0.4) * 0.5 + 0.5) * dig; grab.position.set(0, gy, 0); line.scale.y = Math.max(1, 45 - gy); line.position.set(0, (45 + gy) / 2, 0);
      crew.forEach((w, i) => { const a = i * 1.05 + 0.4; w.position.set(Math.cos(a) * (R + 5), 0, -Math.abs(Math.sin(a)) * (R + 5)); w.rotation.y = -a; setWorkerPose(w, i % 2 ? 'walk' : 'stand', t + i); });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
