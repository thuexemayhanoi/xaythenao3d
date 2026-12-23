// Bản đồ độ cao quanh một nhóm: chụp cảnh từ trên thẳng xuống bằng camera song song, đọc độ sâu thành cao độ.
// const at = footing(group, R, from): at(x, z) = cao độ mặt đứng so với nhóm (null: ngoài mép, mặt nước/kính).
import * as THREE from 'three';

const N = 256, FAR = 40;
export function makeFooting({ renderer, scene, skip = [] }) {
  const target = new THREE.WebGLRenderTarget(N, N), px = new Uint8Array(N * N * 4);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, FAR);
  const color = new THREE.Color(), o0 = new THREE.Vector3(), v = new THREE.Vector3();
  return (group, R, from = 3) => {
    const hidden = [];
    (function walk(o) {
      if (!o.visible) return;
      const m = [].concat(o.material || [])[0];
      if (o === group || skip.includes(o) || o.userData.worker || (m && (m.transparent || m.side === THREE.BackSide || m.isShaderMaterial))) { o.visible = false; hidden.push(o); return; }
      o.children.forEach(walk);
    })(scene);
    group.updateWorldMatrix(true, false); group.getWorldPosition(o0);
    cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.updateProjectionMatrix();
    cam.position.set(o0.x, o0.y + from, o0.z); cam.up.set(0, 0, -1); cam.lookAt(o0.x, o0.y + from - 1, o0.z); cam.updateMatrixWorld();
    const keep = { bg: scene.background, over: scene.overrideMaterial, rt: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, a: renderer.getClearAlpha() };
    renderer.getClearColor(color);
    scene.background = null; scene.overrideMaterial = depth; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
    renderer.setRenderTarget(keep.rt); renderer.setClearColor(color, keep.a); renderer.shadowMap.autoUpdate = keep.auto;
    scene.background = keep.bg; scene.overrideMaterial = keep.over; hidden.forEach(o => { o.visible = true; });
    const map = px.slice(), y0 = o0.y, cx = o0.x, cz = o0.z, M = group.matrixWorld.clone();
    return (x, z) => {
      v.set(x, 0, z).applyMatrix4(M);
      const i = Math.floor(((v.x - cx) / R + 1) / 2 * N), j = Math.floor((1 - (v.z - cz) / R) / 2 * N);
      if (i < 0 || j < 0 || i >= N || j >= N) return null;
      const k = (j * N + i) * 4, d = UNPACK(map[k], map[k + 1], map[k + 2], map[k + 3]);
      return d > 0.999 ? null : from - d * FAR;
    };
  };
}
// Ngược với packDepthToRGBA của three.js.
const UNPACK = (r, g, b, a) => (r + g / 256 + b / 65536 + a / 16777216) / 256;
