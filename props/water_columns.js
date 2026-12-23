// Đổ bê tông đập theo các cột khối xen kẽ (kiểu Hoover): cột cao thấp khác nhau như bậc thang, lớp mới toả nhiệt (đỏ cam),
// ống làm nguội xanh dương chạy trong từng lớp, cáp treo vắt qua với xô bê tông đung đưa thả xuống cột thấp nhất.
// { type: 'water_columns', id, pos, rotY, nx: 8, nz: 5, block: 15, lift: 3, lifts: 14, grow: [p0, p1] (progress; bỏ trống = theo u),
//   heat: true (lớp mới màu nóng), xray: false (bê tông trong suốt để thấy ống), pipes: true, cable: true, thermo: 'up'|'down'|null,
//   level: 0.55 (độ cao khi không có grow, 0..1) }
// Neo ":0" giữa mặt các cột, ":1" đỉnh cột thấp đang đổ, ":2" xô bê tông, ":3" nhiệt kế, ":4" góc thấp nhìn bậc thang, ":5" đỉnh tháp cáp.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWorker, setWorkerPose } from '../kit/worker.js';

const clamp01 = x => Math.min(1, Math.max(0, x));

export default function waterColumns(p) {
  const nx = p.nx ?? 8, nz = p.nz ?? 5, B = p.block ?? 15, lh = p.lift ?? 3, NL = p.lifts ?? 14;
  const group = new THREE.Group(), gap = 0.6;
  const X0 = -nx * B / 2 + B / 2, Z0 = -nz * B / 2 + B / 2, Hmax = NL * lh;
  if (p.ground !== false) { const g = mesh(new THREE.BoxGeometry(nx * B + 260, 4, nz * B + 220), mat(0x9a7a5e)); g.position.y = -2; group.add(g); }
  const cm = p.xray ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, transparent: true, opacity: 0.32, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const N = nx * nz * NL, blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, N);
  blocks.castShadow = !p.xray; blocks.receiveShadow = true; group.add(blocks);
  const pipesOn = p.pipes ?? !!p.xray;
  const runs = 3, pipes = pipesOn ? new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 8), mat(0x1f6fd6), N * runs) : null;
  if (pipes) group.add(pipes);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), one = new THREE.Vector3(1, 1, 1);
  const target = (i, j, g) => Math.max(0, Math.min(NL, Math.floor(g * NL * 1.35 - ((i + j) % 2) * 2.2 - Math.abs(i - nx / 2) * 0.5 - (j % 3) * 0.7)));
  // cableway
  const cable = p.cable !== false ? new THREE.Group() : null;
  let trolley, hoist, bucket, towers = [];
  const TY = Hmax + 70, span = nx * B + 160;
  if (cable) {
    group.add(cable);
    for (const s of [-1, 1]) {
      const t = mesh(new THREE.BoxGeometry(4, TY, 4), mat(PALETTE.steelDark)); t.position.set(s * span / 2, TY / 2, 0); cable.add(t); towers.push(t);
      const h = mesh(new THREE.BoxGeometry(10, 3, 6), mat(PALETTE.craneYellow)); h.position.set(s * span / 2, TY, 0); cable.add(h);
    }
    const line = mesh(new THREE.BoxGeometry(span, 0.3, 0.3), mat(0x2b2f35)); line.position.set(0, TY - 2, 0); cable.add(line);
    trolley = mesh(new THREE.BoxGeometry(5, 2, 2.5), mat(PALETTE.truckOrange)); cable.add(trolley);
    hoist = mesh(new THREE.BoxGeometry(0.2, 1, 0.2), mat(0x2b2f35)); cable.add(hoist);
    bucket = new THREE.Group();
    const bk = mesh(new THREE.CylinderGeometry(1.6, 1.1, 2.6, 14), mat(0x4b5560)); bk.position.y = -1.6; bucket.add(bk);
    const fill = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 14), mat(0x9d978a)); fill.position.y = -0.4; bucket.add(fill);
    const bail = mesh(new THREE.TorusGeometry(1.6, 0.12, 6, 16, Math.PI), mat(PALETTE.steel)); bail.position.y = -0.3; bucket.add(bail);
    cable.add(bucket);
  }
  // thermometer
  let thermo = null, fillT;
  if (p.thermo) {
    thermo = new THREE.Group(); thermo.position.set(nx * B / 2 + 30, 0, nz * B / 2 - 6); group.add(thermo);
    const tube = mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); tube.position.y = 24; thermo.add(tube);
    const bulb = mesh(new THREE.SphereGeometry(3.6, 16, 12), mat(0xe8473d)); bulb.position.y = 3.6; thermo.add(bulb);
    fillT = mesh(new THREE.CylinderGeometry(1.5, 1.5, 1, 12), mat(0xe8473d)); thermo.add(fillT);
    for (let k = 0; k < 8; k++) { const tk = mesh(new THREE.BoxGeometry(2, 0.3, 0.3), mat(0x2b2f35)); tk.position.set(-2.8, 8 + k * 4.5, 0); thermo.add(tk); }
  }
  const crew = Array.from({ length: 6 }, (_, i) => { const w = makeWorker({ shirt: i % 2 ? 0xf47b20 : 0xd8e022, pants: 0x2f4058, hat: 'hardhat' }); group.add(w); return w; });
  const A = [new THREE.Vector3(0, Hmax * 0.5, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(nx * B / 2 + 30, 24, nz * B / 2 - 6), new THREE.Vector3(-nx * B / 2, 4, nz * B / 2), new THREE.Vector3(-span / 2, TY, 0)];
  return {
    group,
    update(ctx) {
      const g = p.grow ? clamp01((ctx.progress - p.grow[0]) / (p.grow[1] - p.grow[0])) : (p.level ?? 0.55);
      let k = 0, pk = 0, low = null;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const n = target(i, j, g), x = X0 + i * B, z = Z0 + j * B;
        if (n < NL && (!low || n < low.n || (n === low.n && Math.abs(i - nx / 2) < Math.abs(low.i - nx / 2)))) low = { n, i, j, x, z };
        for (let l = 0; l < NL; l++, k++) {
          if (l < n) {
            m4.compose(new THREE.Vector3(x, l * lh + lh / 2, z), new THREE.Quaternion(), new THREE.Vector3(B - gap, lh * 0.97, B - gap));
            const age = n - 1 - l;
            if (p.heat !== false && age < 3) col.setHex(age === 0 ? 0xff5a2a : age === 1 ? 0xff9a3c : 0xf2c79a);
            else if (p.xray && age < 6) col.setHex(age < 4 ? 0x9cc3e6 : 0xc4d3df);
            else col.setHex((l + i + j) % 2 ? 0xdedad1 : 0xcfcac0);
          } else { m4.makeScale(0, 0, 0); col.setHex(0xffffff); }
          blocks.setMatrixAt(k, m4); blocks.setColorAt(k, col);
          if (pipes) for (let r = 0; r < runs; r++, pk++) {
            if (l < n) m4.compose(new THREE.Vector3(x, l * lh + 0.4, z - B / 2 + (r + 0.5) * B / runs), q, new THREE.Vector3(1, B - 1.5, 1));
            else m4.makeScale(0, 0, 0);
            pipes.setMatrixAt(pk, m4);
          }
        }
      }
      blocks.instanceMatrix.needsUpdate = true; blocks.instanceColor.needsUpdate = true;
      if (pipes) pipes.instanceMatrix.needsUpdate = true;
      if (!low) low = { n: NL, i: 0, j: 0, x: X0, z: Z0 };
      const topY = low.n * lh;
      A[1].set(low.x, topY + 1, low.z); A[0].y = Math.max(8, g * Hmax * 0.8);
      if (cable) {
        cable.position.z = low.z;
        // bucket cycle: travel in, lower, dump, rise
        const c = (ctx.t * 0.06) % 1, down = c < 0.5 ? Math.sin(c / 0.5 * Math.PI / 2) : Math.cos((c - 0.5) / 0.5 * Math.PI / 2);
        const by = TY - 6 - down * (TY - 6 - topY - 4);
        trolley.position.set(low.x, TY - 3, 0); hoist.scale.y = Math.max(0.5, TY - 3 - by); hoist.position.set(low.x, (TY - 3 + by) / 2, 0);
        bucket.position.set(low.x, by, 0); bucket.rotation.z = Math.sin(ctx.t * 0.9) * 0.08 * (1 - down * 0.7); bucket.rotation.x = Math.sin(ctx.t * 0.7) * 0.05;
        A[2].set(low.x, by - 1.5, low.z);
      } else A[2].copy(A[1]);
      if (thermo) {
        const lvl = p.thermo === 'up' ? clamp01(0.15 + (ctx.u ?? 0) * 0.85) : clamp01(0.95 - (ctx.u ?? 0) * 0.8);
        const h = 4 + lvl * 38; fillT.scale.y = h; fillT.position.y = 4 + h / 2;
        fillT.material = mat(lvl > 0.5 ? 0xe8473d : 0x2f7fd6);
      }
      crew.forEach((w, i) => { w.position.set(low.x - B / 2 + 2 + (i % 3) * 5, topY, low.z - 4 + Math.floor(i / 3) * 8); w.rotation.y = i * 1.3; setWorkerPose(w, i % 2 ? 'stand' : 'walk', ctx.t + i); });
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
