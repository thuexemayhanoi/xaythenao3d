// Moai of Rapa Nui: carved lying in the tuff of the Rano Raraku quarry, slid down the slope and stood upright,
// "walked" to the coast upright by three rope teams rocking it side to side, raised onto the ahu, pukao added.
// Typical moai ~4 m, ~12.5 t (largest erected, Paro, ~10 m); ~1,000 statues, ~95% from Rano Raraku tuff;
// pukao of red scoria from Puna Pau. The "walking" method is a well-supported hypothesis (Lipo & Hunt 2013 field
// test with a 4.35 m, ~4.35 t replica and 18 people), not a settled fact.
// Sources: Lipo, Hunt & Rapu Haoa, J. Archaeol. Sci. 2013; Britannica "Easter Island"; Hunt & Lipo,
// "The Statues That Walked" (2011).
// Layout (local): quarry slope around x = -70, ahu platform at x = +70 (facing inland, back to the sea at +x).
// params: { carve, lower, walk, erect, pukao: [from, to] progress windows; placed: statues already on the ahu (0-6) }
import * as THREE from 'three';
import { mat } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const sm = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const win = (p, [a, b]) => clamp01((p - a) / (b - a));
const TUFF = 0xa39686, RED = 0xa4472d, ROCK = 0x9b8f82;

// One moai, origin at the base, facing +z. Height ~4.5 m.
export function makeMoaiMesh(m, red) {
  const g = new THREE.Group();
  const part = (geo, x, y, z, mm = m) => { const s = new THREE.Mesh(geo, mm); s.position.set(x, y, z); s.castShadow = s.receiveShadow = true; g.add(s); return s; };
  part(new THREE.CylinderGeometry(1.0, 1.25, 2.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.62).translate(0, 1.2, 0), 0, 0, 0); // torso
  part(new THREE.BoxGeometry(1.5, 2.1, 1.1).translate(0, 1.05, 0), 0, 2.35, 0.05);                                            // head
  part(new THREE.BoxGeometry(1.6, 0.35, 0.45), 0, 3.85, 0.55);       // heavy brow
  part(new THREE.BoxGeometry(0.42, 1.0, 0.5), 0, 3.25, 0.68);        // long nose
  part(new THREE.BoxGeometry(1.2, 0.5, 0.25), 0, 2.55, 0.55);        // chin/lips
  for (const s of [-1, 1]) { part(new THREE.BoxGeometry(0.2, 1.3, 0.35), s * 0.82, 3.1, -0.05); part(new THREE.BoxGeometry(0.22, 1.4, 0.2), s * 0.9, 0.8, 0.25); } // ears, arms
  const hat = part(new THREE.CylinderGeometry(0.85, 0.95, 0.9, 16).translate(0, 0.45, 0), 0, 4.45, -0.05, red);
  hat.visible = false;
  g.userData.hat = hat;
  return g;
}

export default function moai(p) {
  const W = { carve: [0, 0.3], lower: [0.3, 0.42], walk: [0.42, 0.75], erect: [0.75, 0.9], pukao: [0.9, 1], ...p };
  const placed = p.placed ?? 4, slots = 7;
  const g = new THREE.Group();
  const tuff = mat(TUFF), red = mat(RED), rock = mat(ROCK), timber = mat(0x8a5a2b), rope = mat(0xd8c08a), ahuM = mat(0x77706a);
  if (p.building?.addCutMaterials) p.building.addCutMaterials([tuff, red, rock, ahuM]);

  // Quarry slope: a wedge of tuff rising toward -x, with niches.
  const QX = -70, slopeLen = 40, slopeH = 18;
  const V = (x, y) => new THREE.Vector2(x, y);
  const sh = new THREE.Shape([V(QX, 0), V(QX - 25, slopeH), V(QX - 36, slopeH), V(QX - 90, 1), V(QX - 90, 0)]); // narrow crest, back slope under the hill
  const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 70, bevelEnabled: false }).translate(0, 0, -35), rock);
  wedge.castShadow = wedge.receiveShadow = true; g.add(wedge);
  // The wedge is the quarry face cut into the flank of the Rano Raraku cone: grassy mounds hide its box edges
  // (sides and back) so it reads as part of a hill, not a slab standing on the plain.
  {
    const hillM = new THREE.MeshStandardMaterial({ color: 0x7f9a52, roughness: 1 });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [x, y, z, r, sy] of [[QX - 46, -9, -46, 42, 0.6], [QX - 46, -9, 46, 42, 0.6], [QX - 88, -16, 0, 62, 0.55], [QX - 80, -12, -78, 50, 0.5], [QX - 80, -12, 78, 50, 0.5]]) {
      const geo = new THREE.SphereGeometry(r, 40, 20), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const k = 1 + (rnd() - 0.5) * 0.03; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k); }
      geo.computeVertexNormals();
      const h = new THREE.Mesh(geo, hillM); h.scale.set(1, sy, 1); h.position.set(x, y, z); h.receiveShadow = true; g.add(h);
    }
  }
  const ang = Math.atan2(slopeH, 25);
  // point on the slope at fraction s (0 = foot at x = QX, 1 = top)
  const slopeAt = s => new THREE.Vector3(QX - 25 * s, slopeH * s, 0);

  // Carving niches and half-cut outlines all over the face (darker hollows), so the slope reads as a worked quarry
  {
    const nM = new THREE.MeshStandardMaterial({ color: 0x7d7166, roughness: 1 }), nG = new THREE.BoxGeometry(4.8, 0.3, 1.9);
    const im = new THREE.InstancedMesh(nG, nM, 34), q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4();
    let sd = 11; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) {
      const f = 0.12 + r() * 0.8, z = (r() - 0.5) * 62, pos = slopeAt(f);
      e.set(0, 0, -ang); q.setFromEuler(e); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4));
      m4.compose(new THREE.Vector3(pos.x, pos.y + 0.05, z), q, new THREE.Vector3(0.6 + r() * 0.6, 1, 0.7 + r() * 0.5)); im.setMatrixAt(i, m4);
    }
    im.receiveShadow = true; g.add(im);
  }
  // Static statues in the quarry at different stages (decor): lying in the slope, some upright at its foot
  // (finished there before transport), the ~21.6 m unfinished giant ("El Gigante"), and statues abandoned on the road.
  const quarry = p.quarryStatues ?? [[0.55, -12], [0.55, 13], [0.75, -24], [0.42, 24], [0.85, 4]];
  for (const [f, z] of quarry) {
    const s = makeMoaiMesh(tuff, red), pos = slopeAt(f);
    s.position.set(pos.x, pos.y + 0.6, z); s.rotation.set(0, Math.PI / 2, 0); s.rotateX(-(Math.PI / 2 - ang)); g.add(s);
  }
  for (const [x, z, ry] of p.footStatues ?? [[QX + 4, -16, 0.3], [QX + 3, 18, -0.2], [QX + 7, 27, 0.1]]) {
    const s = makeMoaiMesh(tuff, red); s.position.set(x, -1.2, z); s.rotation.y = Math.PI / 2 + ry; g.add(s);
  }
  if (p.giant !== false) {
    const s = makeMoaiMesh(tuff, red), pos = slopeAt(0.5);
    s.scale.setScalar(21.6 / 4.5); s.position.set(pos.x + 1, pos.y + 1.5, -6); s.rotation.set(0, Math.PI / 2, 0); s.rotateX(-(Math.PI / 2 - ang)); g.add(s);
    g.userData.giant = new THREE.Vector3(pos.x, pos.y + 4, -6);
  }
  for (const [x, z, ry] of p.roadside ?? [[-25, 7, 0.4], [18, -6, -0.3]]) { // fallen face down beside the road
    const s = makeMoaiMesh(tuff, red); s.position.set(x, 0.75, z); s.rotation.set(0, Math.PI / 2 + ry, 0); s.rotateX(Math.PI / 2); g.add(s);
  }

  // Ahu platform + statues already standing on it (backs to the sea at +x, facing inland -x).
  const AX = 70, ahuH = 1.6;
  const ahu = new THREE.Mesh(new THREE.BoxGeometry(6, ahuH, slots * 4 + 4).translate(0, ahuH / 2, 0), ahuM);
  ahu.position.x = AX; ahu.castShadow = ahu.receiveShadow = true; g.add(ahu);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, slots * 4 + 4).translate(0, 0.3, 0), mat(0xa49a8e)); ramp.position.set(AX - 5, 0, 0); g.add(ramp);
  const slotZ = k => (k - (slots - 1) / 2) * 4;
  const standing = [];
  for (let k = 0; k < slots; k++) {
    if (k === placed) continue;
    const s = makeMoaiMesh(tuff, red);
    s.position.set(AX, ahuH, slotZ(k)); s.rotation.y = -Math.PI / 2;
    s.userData.k = k; standing.push(s); g.add(s);
  }
  // Ocean behind the ahu
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f8fd0, roughness: 0.3 }));
  sea.position.set(AX + 30 + 700, 0.6, 0); sea.receiveShadow = true; g.add(sea);

  // Hero statue
  const hero = makeMoaiMesh(tuff, red); g.add(hero);
  // rock still around the statue while it is carved, and the keel joining its back to the bedrock (children of the statue)
  const rockCover = new THREE.Mesh(new THREE.BoxGeometry(3.0, 5.2, 2.0).translate(0, 2.5, -0.2), rock);
  rockCover.castShadow = true; hero.add(rockCover);
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.8, 0.9).translate(0, 2.2, -0.95), rock); hero.add(keel);
  const target = new THREE.Vector3(AX, ahuH, slotZ(placed));
  const pathStart = new THREE.Vector3(QX + 6, 0, 0);

  const crew = []; for (let k = 0; k < 16; k++) { const w = makeWorker({ shirt: k % 2 ? 0xe9dfc8 : 0xc8643c, pants: 0x9c6b43, hat: 'none' }); g.add(w); crew.push(w); }
  const ropes = []; for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5).translate(0, 0.5, 0), rope); g.add(r); ropes.push(r); }
  const tmpA = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const setRope = (r, a, b) => { tmpA.subVectors(b, a); r.position.copy(a); r.scale.set(1, tmpA.length(), 1); r.quaternion.setFromUnitVectors(up, tmpA.normalize()); r.visible = true; };
  const work = new THREE.Vector3();

  return {
    group: g,
    anchor: () => work.clone().add(new THREE.Vector3(0, 2.5, 0)),
    update({ progress: P, t }) {
      const c = win(P, W.carve), lo = win(P, W.lower), wk = win(P, W.walk), er = win(P, W.erect), pk = win(P, W.pukao);
      crew.forEach(w => { w.visible = false; }); ropes.forEach(r => { r.visible = false; });
      keel.visible = false; rockCover.visible = false;
      hero.userData.hat.visible = false;
      hero.rotation.set(0, 0, 0); hero.position.set(0, 0, 0);
      const lie = slopeAt(0.3);
      if (P < W.lower[0]) {
        // lying face up in the slope, head uphill; rock around it is cut away, then the keel under the back
        hero.position.copy(lie).add(new THREE.Vector3(0, 0.9, 0));
        hero.rotation.set(0, Math.PI / 2, 0); hero.rotateX(-(Math.PI / 2 - ang));
        hero.visible = true;
        const e1 = clamp01(c / 0.8);
        rockCover.visible = e1 < 1; rockCover.scale.set(1 - 0.35 * e1, 1, Math.max(0.01, 1 - e1));
        keel.visible = c < 1; keel.scale.set(1, 1, 1 - clamp01((c - 0.8) / 0.2) * 0.99);
        work.copy(lie);
        crew.slice(0, 6).forEach((w, k) => { w.visible = true; w.position.copy(lie).add(new THREE.Vector3(-1 - k * 0.8, 0.5 + k * 0.4, k % 2 ? 2.2 : -2.2)); w.rotation.y = k % 2 ? Math.PI : 0; setWorkerPose(w, 'pull', t * 1.5 + k * 0.3); });
        return;
      }
      if (P < W.walk[0]) {
        // slid down the slope and tilted upright into a pit at the foot (back finished there)
        const e = sm(lo);
        hero.position.lerpVectors(lie.clone().add(new THREE.Vector3(0, 0.9, 0)), pathStart.clone().setY(-1.2 * e), e);
        hero.rotation.set(0, Math.PI / 2, 0); hero.rotateX(-(Math.PI / 2 - ang) * (1 - e));
        work.copy(hero.position);
        crew.slice(0, 8).forEach((w, k) => { w.visible = true; w.position.copy(hero.position).add(new THREE.Vector3(6 + (k >> 1) * 1.3, 0, k % 2 ? 1 : -1)).setY(0); w.rotation.y = Math.PI / 2; setWorkerPose(w, 'pull', t + k * 0.2); });
        return;
      }
      if (P < W.erect[0]) {
        // walking: rocked side to side by two rope teams, steadied by a third behind; it pivots forward on each rock
        const pos = new THREE.Vector3().lerpVectors(pathStart, target.clone().setY(0).add(new THREE.Vector3(-7, 0, 0)), wk);
        const steps = wk * 70, ph = steps * Math.PI;
        hero.position.copy(pos);
        hero.rotation.set(0, Math.PI / 2 + Math.sin(ph) * 0.18, 0, 'YXZ');
        hero.rotation.z = Math.sin(ph) * 0.1; hero.rotation.x = 0.06;
        work.copy(pos);
        const head = pos.clone().add(new THREE.Vector3(0, 3.6, 0));
        const teams = [[0, 1], [0, -1], [-1, 0]];
        crew.forEach((w, k) => {
          const team = k < 6 ? 0 : k < 12 ? 1 : 2, i = team < 2 ? k % 6 : k - 12;
          const [fx, fz] = teams[team];
          const lead = pos.clone().add(new THREE.Vector3(fx ? -7 : 4, 0, fz * 7));
          w.visible = true;
          w.position.copy(lead).add(new THREE.Vector3(fx ? -i * 1.1 : 1.2 * (i % 2) + i * 0.6, 0, fz ? fz * i * 1.1 : (i % 2 ? 0.6 : -0.6)));
          const pull = team === 2 ? 0 : (team === 0 ? 1 : -1) * Math.sin(ph) > 0 ? 1 : 0;
          w.rotation.y = fx ? -Math.PI / 2 : (fz > 0 ? 0 : Math.PI);
          setWorkerPose(w, pull || team === 2 ? 'pull' : 'stand', t * 1.2 + k * 0.15);
          if (i === 0) setRope(ropes[team], head, w.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
        });
        return;
      }
      // raised onto the ahu along a ramp of stones (tilted back while levered up), then the pukao on top
      const e = sm(er);
      const from = target.clone().setY(0).add(new THREE.Vector3(-7, 0, 0));
      hero.position.lerpVectors(from, target, e);
      hero.position.y = ahuH * e;
      hero.rotation.set(0, -Math.PI / 2, 0); hero.rotation.z = 0; hero.rotation.x = 0;
      hero.rotateX(-Math.sin(e * Math.PI) * 0.35);
      work.copy(hero.position);
      const hat = hero.userData.hat;
      hat.visible = pk > 0;
      hat.position.y = 4.45 + (1 - sm(pk)) * 0; // placed with the statue tilted (one hypothesis): appears seated
      hat.scale.setScalar(pk > 0 ? 1 : 0.001);
      if (pk > 0 && pk < 1) { hat.position.y = 4.45 + (1 - sm(pk)) * 1.2; }
      crew.slice(0, 8).forEach((w, k) => { w.visible = er < 1 || pk < 1; w.position.copy(hero.position).add(new THREE.Vector3(-4 - (k >> 1), 0, k % 2 ? 1.5 : -1.5)).setY(0); w.rotation.y = Math.PI / 2; setWorkerPose(w, k % 3 ? 'pull' : 'carry', t + k * 0.3); });
    },
  };
}
