// Deck motion for suspension bridges (Tacoma Narrows 1940): torsional twisting, vertical waves, collapse.
// Applies only while visible (hide it in shots where the deck should be still). Calls building.setMotion().
// { "id": "twist", "type": "bridge_motion", "torsionDeg": 28, "nodes": 1, "freq": 0.2,
//   "vertical": 0, "vNodes": 3, "vFreq": 0.6, "ramp": [0, 0.4], "collapse": [0.5, 1] }
// ramp: amplitude grows over that part of the shot (u); collapse: main span falls over that part of the shot.
// cycles: n -> the motion runs n full swings per shot, timed by u, so the middle frame of every shot is at a peak.
import * as THREE from 'three';

export default function bridgeMotion(p) {
  const group = new THREE.Group();
  const k = (u, r) => (r ? THREE.MathUtils.clamp((u - r[0]) / (r[1] - r[0]), 0, 1) : 1);
  return {
    group,
    update(ctx) {
      if (!group.visible || !p.building?.setMotion) return;
      const a = k(ctx.u, p.ramp);
      p.building.setMotion({
        torsionDeg: (p.torsionDeg ?? 0) * a, nodes: p.nodes ?? 1, freq: p.freq ?? 0.2,
        vertical: (p.vertical ?? 0) * a, vNodes: p.vNodes ?? 3, vFreq: p.vFreq ?? 0.6,
        t: p.cycles ? (p.cycles * ctx.u + 0.25) / (p.vertical && !p.torsionDeg ? (p.vFreq ?? 0.6) : (p.freq ?? 0.2)) : ctx.t, collapse: p.collapse ? k(ctx.u, p.collapse) : 0,
      });
    },
  };
}
