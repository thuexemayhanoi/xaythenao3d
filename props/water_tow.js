// Tàu lai kéo hai cụm thân tàu khổng lồ (khối động cơ, khối bồn khí) trên sà lan vượt biển về xưởng, nhìn từ trên cao.
// { type: 'water_tow', id, pos, rotY, speed: 2 }
// Đoàn đi về +x. Neo ":0" giữa đoàn, ":1" khối động cơ, ":2" khối bồn khí, ":3" tàu lai đầu.
import * as THREE from 'three';
import { mat, mesh, PALETTE } from '../kit/materials.js';
import { makeWater, WATER, setWaterTime } from './sea.js';

function tug() {
  const g = new THREE.Group();
  const h = mesh(new THREE.BoxGeometry(28, 4, 10), mat(PALETTE.truckOrange)); h.position.y = 1; g.add(h);
  const c = mesh(new THREE.BoxGeometry(8, 6, 7), mat(0xf3f0e6)); c.position.set(-2, 6, 0); g.add(c);
  return g;
}

export default function waterTow(p) {
  const group = new THREE.Group(), sp = p.speed ?? 2;
  const sea = makeWater({ rect: [-1500, -900, 1500, 900], depth: 1, color: WATER.sea, opacity: 0.95 }); group.add(sea.mesh);
  const units = [];
  [[0x8a96a3, 'engine'], [0xf3f0e6, 'tank']].forEach(([c, kind], i) => {
    const u = new THREE.Group(); group.add(u);
    const barge = mesh(new THREE.BoxGeometry(110, 6, 40), mat(0x34495e)); barge.position.y = 0; u.add(barge);
    if (kind === 'engine') { const b = mesh(new THREE.BoxGeometry(80, 26, 34), mat(0x1b2a4a)); b.position.y = 16; u.add(b); const s = mesh(new THREE.BoxGeometry(80, 3, 34), mat(0xe8473d)); s.position.y = 30; u.add(s); }
    else { const b = mesh(new THREE.BoxGeometry(84, 22, 34), mat(0x1b2a4a)); b.position.y = 14; u.add(b); for (const z of [-8, 8]) { const t = mesh(new THREE.CylinderGeometry(7, 7, 70, 20), mat(c)); t.rotation.z = Math.PI / 2; t.position.set(0, 30, z); u.add(t); } }
    const t1 = tug(); u.add(t1); t1.position.set(150, 0, 0);
    const t2 = tug(); u.add(t2); t2.position.set(-75, 0, 26); t2.rotation.y = 0.3;
    const line = mesh(new THREE.BoxGeometry(80, 0.6, 0.6), mat(0x2b2f35)); line.position.set(95, 3, 0); u.add(line);
    const wake = mesh(new THREE.PlaneGeometry(200, 30), mat(0xf4fbff, { transparent: true, opacity: 0.5 })); wake.rotation.x = -Math.PI / 2; wake.position.set(-160, 0.6, 0); u.add(wake);
    units.push(u);
  });
  const A = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    group,
    update(ctx) {
      setWaterTime(ctx.t);
      units.forEach((u, i) => { u.position.set(-250 + ((ctx.t * sp) % 200) - i * 330, 2, i * 120 - 60); });
      A[1].copy(units[0].position).setY(20); A[2].copy(units[1].position).setY(20); A[3].copy(units[0].position).add(new THREE.Vector3(150, 6, 0));
      A[0].copy(A[1]).add(A[2]).multiplyScalar(0.5);
    },
    anchor(i) { group.updateMatrixWorld(true); return (A[i] || A[0]).clone().applyMatrix4(group.matrixWorld); },
  };
}
