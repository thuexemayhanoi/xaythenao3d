// Fit-out and traffic inside the bores of a "tunnel" building, real size (m), cut with the building's section
// plane so a cross cut shows what is inside each tube (seats, cars on a shuttle wagon, the service vehicle).
//   { "type": "bridge_bores", "x0": -480, "x1": 480, "from": 0.9,
//     "items": [ { "bore": "north", "kind": "eurostar", "speed": 30, "cars": 8 },
//                { "bore": "south", "kind": "shuttle", "speed": -24, "cars": 6 },
//                { "bore": "service", "kind": "service", "speed": 8 } ],
//     ("dy": floor height relative to the bore axis, default -0.62 R; "noTrack": vehicles only, no fit-out)
//     ("at": x keeps the head near x, moving "move" metres during each shot, instead of running at "speed")
//     "passages": [-300, -50, 200], "between": ["north", "south"] }
// kinds: eurostar (white/yellow passenger train, seats and people inside), shuttle (tall white wagons carrying
// cars on two decks / lorries), service (small yellow service vehicle), metro (generic train), car (road traffic).
// Track or road, a walkway and a light strip go into every listed bore; `passages` join the two `between`
// bores with small cross passages (through the service tunnel in the middle). Shown from progress `from`.
// anchor(i) = the head of item i.
import * as THREE from 'three';

export default function bridgeBores(p) {
  const B = p.building, clip = B?.clipPlanes || [];
  const cache = new Map();
  const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide, clippingPlanes: clip, clipShadows: true, ...o })); return cache.get(k); };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const group = new THREE.Group();
  const add = (g, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const x0 = p.x0 ?? -450, x1 = p.x1 ?? 450, from = p.from ?? 0.9;
  const bore = id => B?.bore?.(id);
  const fixed = new THREE.Group(); group.add(fixed);
  const seg = 20;
  // track / road, walkway and lights along each bore
  for (const it of p.items || []) {
    const b = bore(it.bore); if (!b || it.noTrack) continue;
    const R = b.R, z = b.z, road = it.kind === 'car' || it.kind === 'service';
    for (let x = x0; x < x1; x += seg) {
      const xc = x + seg / 2, fy = b.axisY(xc) - R * 0.62;
      const slope = Math.atan2(b.axisY(xc + 1) - b.axisY(xc - 1), 2);
      const g = new THREE.Group(); g.position.set(xc, fy, z); g.rotation.z = slope; fixed.add(g);
      add(g, M(road ? 0x3a3d42 : 0x8e8a82), seg + 0.1, 0.5, R * 1.25, 0, -0.25, 0);                      // slab
      if (!road) for (const s of [-1, 1]) add(g, M(0xb8bcc2, { metalness: 0.6, roughness: 0.3 }), seg + 0.1, 0.18, 0.12, 0, 0.1, s * 0.72);
      else add(g, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.3 }), seg * 0.5, 0.03, 0.15, 0, 0.02, 0);
      add(g, M(0xc9c4b8), seg + 0.1, 0.9, R * 0.35, 0, 0.2, (z >= 0 ? 1 : -1) * R * 0.72);                   // walkway
      add(g, M(0xfff2c0, { emissive: 0xffe9a8, emissiveIntensity: 1.4 }), seg * 0.9, 0.15, 0.3, 0, R * 1.45, 0); // light strip
      if (!road && R > 3.5) add(g, M(0x2b2b2b), seg + 0.1, 0.08, 0.08, 0, R * 1.25, 0);                     // contact wire
    }
  }
  // cross passages
  const [ba, bb] = (p.between || []).map(bore);
  if (ba && bb) for (const x of p.passages || []) {
    const y = (ba.axisY(x) + bb.axisY(x)) / 2, len = Math.abs(ba.z - bb.z);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, len, 18, 1, true), M(0xd9d3c6));
    c.rotation.x = Math.PI / 2; c.position.set(x, y - 0.5, (ba.z + bb.z) / 2); fixed.add(c);
    add(fixed, M(0x7cc46a, { emissive: 0x3aa04a, emissiveIntensity: 1 }), 1.2, 0.5, 0.1, x, y + 1.2, ba.z + Math.sign(bb.z - ba.z) * (ba.R - 0.3));
  }
  // vehicles
  const people = [0xd8382b, 0x2f7fd6, 0xf2b705, 0x3c8d5a, 0x6b4fa0];
  const wagon = (it, idx) => {
    const g = new THREE.Group(), k = it.kind;
    if (k === 'service') { add(g, M(0xf2b705), 7, 2.2, 2.2, 0, 1.4, 0); add(g, M(0x9fc4d8, { roughness: 0.2 }), 1.6, 0.9, 2.0, 2.6, 2.0, 0); add(g, M(0xff8a1a, { emissive: 0xff6a00, emissiveIntensity: 1 }), 0.5, 0.3, 0.5, 0, 2.7, 0); return { g, len: 8 }; }
    if (k === 'car') { add(g, M(people[idx % 5]), 4.4, 1.3, 1.9, 0, 0.9, 0); return { g, len: 9 }; }
    const shuttle = k === 'shuttle', L = shuttle ? 26 : 20, H = shuttle ? 5.0 : 3.9, W = shuttle ? 3.6 : 2.9, base = 1.0;
    const body = M(shuttle ? 0xf1f1ee : 0xf4f4f2, { roughness: 0.4 }), stripe = M(k === 'eurostar' ? 0xf2c400 : 0x1b3f8f);
    add(g, body, L, 0.3, W, 0, base, 0); add(g, body, L, 0.3, W, 0, base + H, 0);                          // floor, roof
    for (const s of [-1, 1]) {
      add(g, body, L, H, 0.12, 0, base + H / 2, s * W / 2);                                                   // sides
      add(g, M(0x22313f, { roughness: 0.15 }), L * 0.9, 0.8, 0.14, 0, base + (shuttle ? H * 0.72 : H * 0.62), s * W / 2);
      add(g, stripe, L, 0.35, 0.15, 0, base + 0.6, s * W / 2);
    }
    add(g, M(0x2b2f36), L * 0.9, 0.8, W * 0.8, 0, base - 0.4, 0);                                            // bogies/underframe
    if (shuttle) {
      add(g, body, L, 0.2, W, 0, base + H * 0.5, 0);                                                          // upper deck
      for (let d = 0; d < 2; d++) for (let i = 0; i < 4; i++) add(g, M(people[(i + d * 2) % 5], { roughness: 0.4 }), 4.3, 1.3, 1.75, -L / 2 + 3.5 + i * 6.2, base + 0.8 + d * H * 0.5, 0);
    } else {
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
        add(g, M(0x2c4a7a), 0.6, 1.0, 0.9, -L / 2 + 1.5 + i * 2.4, base + 0.65, s * 0.75);                     // seats
        if ((i + (s > 0 ? 1 : 0)) % 2 === 0) add(g, M(people[(i * 2 + (s > 0)) % 5]), 0.45, 0.9, 0.5, -L / 2 + 1.7 + i * 2.4, base + 1.4, s * 0.75); // passengers
      }
    }
    return { g, len: L + 0.6 };
  };
  const runs = [];
  for (const it of p.items || []) {
    const b = bore(it.bore); if (!b) continue;
    const n = it.cars ?? (it.kind === 'service' ? 1 : it.kind === 'car' ? 10 : 8), cars = [];
    for (let i = 0; i < n; i++) { const w = wagon(it, i); group.add(w.g); cars.push(w); }
    runs.push({ it, b, cars });
  }
  const head = [];
  return {
    group,
    update({ t = 0, u = 0.5, progress = 1 }) {
      group.visible = progress >= from - 1e-6;
      runs.forEach((r, ri) => {
        const v = r.it.speed ?? 20, span = x1 - x0, gap = r.it.kind === 'car' ? 22 : 0;
        // "at": head parked near that x and moving `move` metres through the shot (so a cross cut always meets it)
        let s = r.it.at != null ? r.it.at - x0 + Math.sign(v || 1) * (r.it.move ?? 25) * (u - 0.5) : ((r.it.offset ?? 0) + t * v) % span;
        s = ((s % span) + span) % span;
        let acc = 0;
        for (const c of r.cars) {
          let x = x0 + ((s - acc * Math.sign(v || 1)) % span + span) % span;
          const y = r.b.axisY(x) + (r.it.dy ?? -r.b.R * 0.62);
          c.g.position.set(x, y, r.b.z + (r.it.kind === 'car' ? (r.it.lane ?? 0) : 0));
          c.g.rotation.z = Math.atan2(r.b.axisY(x + 1) - r.b.axisY(x - 1), 2); c.g.rotation.y = v < 0 ? Math.PI : 0;
          c.g.visible = x > x0 + 2 && x < x1 - 2;
          acc += c.len + gap;
        }
        head[ri] = r.cars[0]?.g.position;
      });
    },
    anchor: i => (head[i] ? head[i].clone().add(new THREE.Vector3(0, 3, 0)) : new THREE.Vector3()),
  };
}
