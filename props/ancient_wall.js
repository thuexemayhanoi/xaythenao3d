// A second stretch of wall as a prop, built with builders/layered.js (shape 'wall'), so an episode can leave a gap
// for a gate (the building is one polyline only). Same params as the layered wall; progress follows the episode.
// params: { path, height, thickBottom, thickTop, courses, blockLen, color, build: [from, to] (optional remap) }
import { buildLayered } from '../builders/layered.js';

export default function ancientWall(p) {
  const { building, props, scene, ...params } = p;
  void building; void props; void scene;
  const w = buildLayered({ ...params, shape: 'wall' });
  const [a, b] = p.build ?? [0, 1];
  return {
    group: w.group,
    anchor: () => w.frontier(1),
    update({ progress }) { w.setProgress(Math.min(1, Math.max(0, (progress - a) / (b - a)))); },
  };
}
