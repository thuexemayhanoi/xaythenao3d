// Sân vận động có tháp nghiêng và mái treo (Sân vận động Olympic Montreal, Roger Taillibert).
// Cách xây thể hiện theo tiến độ:
//   1. Móng (cọc/bệ dưới chân các công-xôn và chân tháp).
//   2. Khán đài bậc + 34 CÔNG-XÔN bê tông đúc sẵn dựng lần lượt quanh hình elip (từng cặp đối xứng).
//   3. VÒNG KỸ THUẬT trên đỉnh các công-xôn khép kín.
//   4. Tháp nghiêng xây dở tới ~1/3 (kịp Thế vận hội 1976, không có mái) → DỪNG nhiều năm.
//   5. Tháp hoàn thành (1987), 6. Mái bạt kevlar treo bằng cáp từ đỉnh tháp, bung từ tháp ra phủ lỗ mở.
// Số đo xấp xỉ (m): tháp ~165 m nghiêng ~45° (tháp nghiêng cao nhất thế giới); mái ~18.500 m² → lỗ mở elip
// ~ 85 x 69 m bán trục; sân ~56.000 chỗ. Nguồn: Parc olympique de Montréal; Wikipedia "Olympic Stadium (Montreal)".
// Kích thước vành ngoài/độ cao công-xôn là ước lượng dựng hình, không phải số đo thiết kế.
import * as THREE from 'three';
import { capMaterial, CUT } from './tower.js';
import { makeTowerCrane, setCrane } from '../kit/crane.js';

const clamp01 = x => Math.min(1, Math.max(0, x));

export default function buildStadium(params = {}) {
  const P = { outerA: 170, outerB: 145, openA: 85, openB: 69, ringY: 52, consoles: 34, towerH: 165, towerBase: 205, towerTopX: 62,
    stopTower: 0.36, ...params };
  const S = { found: [0, 0.08], consoles: [0.08, 0.42], ring: [0.42, 0.5], tower1: [0.5, 0.6], halt: [0.6, 0.68], tower2: [0.68, 0.84], roof: [0.84, 1], ...(params.phases || {}) };
  const at = ([a, b], p) => clamp01((p - a) / (b - a));
  const group = new THREE.Group(), mats = [];
  const reg = m => (mats.push(m), m);
  const concrete = reg(capMaterial(0xe9e7e1, { cap: CUT.slab }));
  const concrete2 = reg(capMaterial(0xd6d3cb, { cap: CUT.core }));
  const seatMat = reg(new THREE.MeshStandardMaterial({ color: 0x3f86d8, roughness: 0.8, side: THREE.DoubleSide })); // khán đài là mặt hở, không bịt mặt cắt
  const ab = P.outerB / P.outerA;

  // Khán đài: mặt cắt bậc thang quay quanh trục (lathe) rồi nén theo z thành elip.
  const prof = [], steps = 14, r0 = P.openA * 1.12, r1 = P.outerA * 0.86, hTop = 34;
  prof.push(new THREE.Vector2(r0 - 4, 0));
  for (let i = 0; i <= steps; i++) {
    const r = r0 + (r1 - r0) * i / steps, y = 2 + hTop * (i / steps) ** 1.15;
    prof.push(new THREE.Vector2(r, y), new THREE.Vector2(r + (r1 - r0) / steps, y));
  }
  prof.push(new THREE.Vector2(r1 + 3, hTop + 2), new THREE.Vector2(r1 + 3, 0));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), seatMat);
  bowl.scale.set(1, 1, ab);
  bowl.castShadow = bowl.receiveShadow = true;
  group.add(bowl);
  const field = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 3, r0 - 3, 0.4, 64), reg(capMaterial(0x58b05a, { cap: 0x3d7d3e })));
  field.scale.set(1, 1, ab); field.position.y = 0.2; field.receiveShadow = true;
  group.add(field);

  // Công-xôn: thân cong từ chân ngoài lên đỉnh vòng kỹ thuật, mỗi chiếc 10 đoạn hộp.
  const seg = 10, ribGeo = new THREE.BoxGeometry(1, 1, 1);
  const ribs = new THREE.InstancedMesh(ribGeo, concrete, P.consoles * seg);
  ribs.castShadow = ribs.receiveShadow = true; ribs.frustumCulled = false;
  group.add(ribs);
  const ellip = (a, k) => [Math.sin(a) * P.outerA * k, Math.cos(a) * P.outerB * k];
  const ribCurve = t => { // t 0 (chân ngoài) → 1 (vòng kỹ thuật); trả [k bán kính tương đối, y]
    const k = THREE.MathUtils.lerp(1.06, P.openA / P.outerA * 1.02, t ** 0.85);
    const y = P.ringY * Math.sin(t * Math.PI / 2) ** 0.9;
    return [k, y];
  };
  // Thứ tự dựng: từng cặp đối xứng qua trục dài.
  const order = [];
  for (let i = 0; i < P.consoles / 2; i++) order.push(i, P.consoles - 1 - i);
  const ribT = new Array(P.consoles); order.forEach((c, i) => (ribT[c] = i / P.consoles));

  // Vòng kỹ thuật.
  const ringSeg = 68;
  const ring = new THREE.InstancedMesh(ribGeo, concrete2, ringSeg);
  ring.castShadow = true; ring.frustumCulled = false;
  group.add(ring);

  // Tháp nghiêng: cột sống cong (Bezier) từ chân (towerBase, 0) lên đỉnh (towerTopX, towerH), 26 đốt.
  const tSeg = 26;
  const spine = new THREE.QuadraticBezierCurve3(new THREE.Vector3(P.towerBase, 0, 0), new THREE.Vector3(P.towerBase - 18, P.towerH * 0.62, 0), new THREE.Vector3(P.towerTopX, P.towerH, 0));
  const tower = new THREE.InstancedMesh(ribGeo, concrete2, tSeg);
  tower.castShadow = tower.receiveShadow = true; tower.frustumCulled = false;
  group.add(tower);
  const obs = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), reg(capMaterial(0x8fc3e8, { cap: CUT.room, emissive: 0x8fc3e8, emissiveIntensity: 0.2 })));
  obs.castShadow = true;
  group.add(obs);
  const funi = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 8), reg(capMaterial(0xff5a3c, { cap: 0xa83020 })));
  group.add(funi);
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(60, 12, 46), concrete2);
  towerBase.position.set(P.towerBase + 6, -6, 0);
  group.add(towerBase);

  // Mái + cáp treo.
  const roofGeo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
  const rp = roofGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i); rp.setY(i, -(Math.hypot(x, z) ** 2) * 0.08 + (1 - Math.hypot(x, z)) * 0.02); }
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, reg(new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.7, side: THREE.DoubleSide })));
  roof.castShadow = roof.receiveShadow = true;
  group.add(roof);
  const nCable = 26;
  const cables = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.25, 1, 5), reg(new THREE.MeshStandardMaterial({ color: 0x3a4047 })), nCable);
  cables.frustumCulled = false;
  group.add(cables);
  const crane = makeTowerCrane({ height: 60, jib: 45 });
  group.add(crane);

  // Móng: các bệ dưới chân công-xôn.
  const pads = new THREE.InstancedMesh(ribGeo, reg(capMaterial(0xb9b5ac, { cap: CUT.raft })), P.consoles);
  pads.frustumCulled = false;
  group.add(pads);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const beam = (im, i, a, b, w, d, up = null) => {
    const dir = v.subVectors(b, a); const len = dir.length();
    q.setFromUnitVectors(Y, dir.clone().normalize());
    if (up) { const e = new THREE.Quaternion().setFromAxisAngle(Y, up); q.multiply(e); }
    im.setMatrixAt(i, m4.compose(a.clone().add(b).multiplyScalar(0.5), q, s.set(w, len, d)));
  };
  const towerAt = f => spine.getPoint(f);
  let towerF = 0;

  const api = {
    group, radius: P.outerA * 1.35, topY: P.towerH, clipTargets: [],
    setProgress(p) {
      const fp = at(S.found, p), cp = at(S.consoles, p), rgp = at(S.ring, p);
      towerF = Math.min(at(S.tower1, p) * P.stopTower + at(S.tower2, p) * (1 - P.stopTower), 1);
      const rf = at(S.roof, p);
      // móng
      for (let c = 0; c < P.consoles; c++) {
        const a = c * Math.PI * 2 / P.consoles, [x, z] = ellip(a, 1.06), g = clamp01(fp * 1.4 - ribT[c] * 0.4);
        pads.setMatrixAt(c, g > 0 ? m4.compose(v.set(x, -3 * g, z), q.setFromAxisAngle(Y, a), s.set(10, 6 * g, 16)) : ZERO);
      }
      pads.instanceMatrix.needsUpdate = true;
      // khán đài nâng dần theo công-xôn
      bowl.visible = cp > 0;
      bowl.scale.set(1, Math.max(0.02, clamp01(cp * 1.25)), ab);
      // công-xôn: chiếc thứ c dựng khi cp vượt ribT[c]; mỗi chiếc mọc từ chân lên
      for (let c = 0; c < P.consoles; c++) {
        const a = c * Math.PI * 2 / P.consoles, g = clamp01((cp - ribT[c]) * P.consoles / 2.5);
        for (let k = 0; k < seg; k++) {
          const i = c * seg + k, t0 = k / seg, t1 = (k + 1) / seg;
          if (g * seg <= k) { ribs.setMatrixAt(i, ZERO); continue; }
          const tt = Math.min(t1, g);
          const [k0, y0] = ribCurve(t0), [k1, y1] = ribCurve(tt), [x0, z0] = ellip(a, k0), [x1, z1] = ellip(a, k1);
          const w = THREE.MathUtils.lerp(7, 3.5, t0);
          beam(ribs, i, new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1), w, THREE.MathUtils.lerp(9, 5, t0), -a);
        }
      }
      ribs.instanceMatrix.needsUpdate = true;
      // vòng kỹ thuật: khép dần từ hai phía
      const [kr, yr] = ribCurve(1);
      for (let i = 0; i < ringSeg; i++) {
        const a0 = i * Math.PI * 2 / ringSeg, a1 = (i + 1) * Math.PI * 2 / ringSeg;
        const sym = Math.min(i, ringSeg - 1 - i) / (ringSeg / 2);
        if (sym > rgp) { ring.setMatrixAt(i, ZERO); continue; }
        const [x0, z0] = ellip(a0, kr), [x1, z1] = ellip(a1, kr);
        const A = new THREE.Vector3(x0, yr + 2, z0), B = new THREE.Vector3(x1, yr + 2, z1);
        const d = B.clone().sub(A), len = d.length();
        q.setFromAxisAngle(Y, Math.atan2(d.x, d.z));
        ring.setMatrixAt(i, m4.compose(A.add(B).multiplyScalar(0.5), q, s.set(9, 6, len + 0.6)));
      }
      ring.instanceMatrix.needsUpdate = true;
      // tháp
      for (let i = 0; i < tSeg; i++) {
        const f0 = i / tSeg, f1 = (i + 1) / tSeg;
        if (towerF <= f0) { tower.setMatrixAt(i, ZERO); continue; }
        const a = towerAt(f0), b = towerAt(Math.min(f1, towerF));
        beam(tower, i, a, b, THREE.MathUtils.lerp(40, 22, f0), THREE.MathUtils.lerp(34, 16, f0));
      }
      tower.instanceMatrix.needsUpdate = true;
      const done = towerF >= 0.999;
      obs.visible = done;
      if (done) { const a = towerAt(0.9), b = towerAt(1); obs.position.copy(a).add(b).multiplyScalar(0.5).add(new THREE.Vector3(-3, 0, 0));
        obs.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); obs.scale.set(24, b.distanceTo(a) + 4, 26); }
      // xe leo (funicular) chạy trên lưng tháp khi xong
      funi.visible = done;
      if (done) { const f = 0.15 + 0.7 * ((p * 7) % 1), pt = towerAt(f), tn = spine.getTangent(f);
        funi.position.copy(pt).add(new THREE.Vector3(tn.y, -tn.x, 0).multiplyScalar(-22)); funi.rotation.z = Math.atan2(-tn.x, tn.y); }
      // cần cẩu theo đỉnh tháp khi đang xây
      crane.visible = towerF > 0.01 && towerF < 0.999 && !(p > S.tower1[1] && p < S.tower2[0]);
      const tip = towerAt(Math.max(0.02, towerF));
      crane.position.set(tip.x - 20, Math.max(0, tip.y - 45), 30);
      setCrane(crane, { slewDeg: (p * 3000) % 360, trolley: 0.6, drop: 0.5 });
      // mái bung từ đỉnh tháp ra phủ lỗ mở
      roof.visible = cables.visible = rf > 0;
      const top = towerAt(1).add(new THREE.Vector3(-8, -6, 0));
      const k = 0.08 + 0.92 * rf;
      const cx = THREE.MathUtils.lerp(P.openA * 0.75, 0, rf);
      roof.position.set(cx, THREE.MathUtils.lerp(top.y - 20, yr + 4, rf ** 0.7), 0);
      roof.scale.set(P.openA * k, 40 * k, P.openB * k);
      for (let i = 0; i < nCable; i++) {
        const a = i * Math.PI * 2 / nCable, ex = cx + Math.sin(a) * P.openA * k * 0.98, ez = Math.cos(a) * P.openB * k * 0.98;
        beam(cables, i, top.clone(), new THREE.Vector3(ex, roof.position.y - (1 * 0.08) * 40 * k, ez), 0.4, 0.4);
      }
      cables.instanceMatrix.needsUpdate = true;
    },
    frontier(p) {
      api.setProgress(p);
      if (p < S.consoles[1]) { const c = order[Math.min(P.consoles - 1, Math.floor(at(S.consoles, p) * P.consoles))], a = c * Math.PI * 2 / P.consoles; const [x, z] = ellip(a, 0.8); return new THREE.Vector3(x, 25, z); }
      if (p < S.tower2[1] && p > S.ring[1]) return towerAt(Math.max(0.05, towerF));
      return new THREE.Vector3(0, P.ringY, 0);
    },
    heightAt(p) { api.setProgress(p); return Math.max(P.ringY, towerAt(towerF).y); },
    setCut(c) { api.setClip(c ? [new THREE.Plane(new THREE.Vector3(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0), c.offset)] : []); },
    setClip(planes) { for (const m of [...mats, ...api.clipTargets]) m.clippingPlanes = planes.length ? planes : null; },
  };
  api.stages = [
    { id: 'foundation', label: 'Móng', from: S.found[0], to: S.found[1] },
    { id: 'consoles', label: '34 công-xôn bê tông', from: S.consoles[0], to: S.consoles[1] },
    { id: 'ring', label: 'Khép vòng kỹ thuật', from: S.ring[0], to: S.ring[1] },
    { id: 'tower1976', label: 'Tháp dở dang kịp Thế vận hội 1976', from: S.tower1[0], to: S.tower1[1] },
    { id: 'halt', label: 'Dừng thi công', from: S.halt[0], to: S.halt[1] },
    { id: 'tower1987', label: 'Hoàn thành tháp nghiêng (1987)', from: S.tower2[0], to: S.tower2[1] },
    { id: 'roof', label: 'Mái bạt treo từ tháp', from: S.roof[0], to: S.roof[1] },
  ];
  const A = P.outerA;
  api.views = {
    hero: { preset: 'orbit', center: [30, 40, 0], radius: A * 3.1, height: 170, startDeg: 150, sweep: 30 },
    wide: { preset: 'orbit', center: [30, 30, 0], radius: A * 4.4, height: 380, startDeg: 200, sweep: 40 },
    low: { preset: 'orbit', center: [P.towerBase - 40, 2, 0], radius: 210, height: 0, startDeg: 100, sweep: 20, lookUp: 80, fov: 55 },
    top: { preset: 'orbit', center: [0, 0, 0], radius: 120, height: A * 3.4, startDeg: 0, sweep: 30 },
    cut: { preset: 'sectionCut', axis: 'z', cutFrom: P.outerB * 1.1, cutTo: 0, center: [40, 40, 0], radius: A * 2.6, height: 90, startDeg: 12, sweep: 14 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [-0.4, 0.5, 1], fromDist: 460, toDist: 290 },
    tower: { preset: 'orbit', center: [P.towerBase - 70, 90, 0], radius: 330, height: 20, startDeg: 30, sweep: 25, lookUp: 0 },
    cutX: { preset: 'sectionCut', axis: 'x', cutFrom: A * 1.1, cutTo: 0, center: [0, 30, 0], radius: A * 2.4, height: 70, startDeg: 70, sweep: 12 },
    towerTop: { preset: 'orbit', center: [P.towerTopX, P.towerH * 0.75, 0], radius: 120, height: 70, startDeg: 250, sweep: 25, lookUp: -40, fov: 50 },
    roofClose: { preset: 'orbit', center: [0, P.ringY, 0], radius: A * 1.3, height: 30, startDeg: 300, sweep: 25, fov: 45 },
    bowlInside: { preset: 'orbit', center: [0, 25, 0], radius: P.openA * 0.55, height: -22, startDeg: 200, sweep: 30, lookUp: 15, fov: 60 },
    consoleClose: { preset: 'orbit', center: [0, 20, P.outerB], radius: 70, height: 6, startDeg: 330, sweep: 30, lookUp: 15, fov: 50 },
    ringClose: { preset: 'orbit', center: [0, P.ringY, P.openB], radius: 60, height: 20, startDeg: 20, sweep: 25, fov: 48 },
    aerial: { preset: 'orbit', center: [0, 0, 0], radius: A * 2.5, height: A * 4, startDeg: 120, sweep: 25, fov: 45 },
    street: { preset: 'orbit', center: [40, 40, 0], radius: A * 5, height: -38, startDeg: 300, sweep: 10, fov: 30 },
    towerBase: { preset: 'orbit', center: [P.towerBase, 2, 0], radius: 70, height: 0, startDeg: 80, sweep: 20, lookUp: 70, fov: 58 },
    profile: { preset: 'orbit', center: [40, 60, 0], radius: A * 6, height: -40, startDeg: 0, sweep: 4, fov: 18 },
    topDown: { preset: 'orbit', center: [0, 0, 0], radius: 20, height: A * 4.5, startDeg: 90, sweep: 30, fov: 40 },
    funi: { preset: 'orbit', center: [P.towerBase - 70, 95, 0], radius: 110, height: 10, startDeg: 160, sweep: 20, fov: 45 },
  };
  api.setProgress(1);
  return api;
}
