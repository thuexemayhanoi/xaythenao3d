// Mặt đất, mặt biển kéo tới chân trời: nửa dưới vòm trời vẽ tiếp mặt phẳng y = level ra vô tận bằng đúng màu ở mép
// mô hình (chụp thẳng từ trên xuống, dò từ tâm ra 256 hướng), nên không tập nào lộ mép thế giới. Dưới đất thì vẽ màu đất.
import * as THREE from 'three';

const N = 256;
export function makeFarGround({ scene, sky, renderer, level = 0 }) {
  const dome = sky.userData.dome.material, cache = {}, S = 720;
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), g2 = cv.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.DataTexture(new Uint8Array(N * 4), N, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter;
  Object.assign(dome.uniforms, { rim: { value: tex }, hasRim: { value: 0 }, level: { value: level }, fwd: { value: new THREE.Vector3() },
    fogRange: { value: new THREE.Vector2() }, fogDisp: { value: new THREE.Vector3() } });
  dome.fragmentShader = dome.fragmentShader
    .replace('varying vec3 vDir;', 'varying vec3 vDir; uniform sampler2D rim; uniform float hasRim, level; uniform vec3 fwd, fogDisp; uniform vec2 fogRange;')
    .replace('gl_FragColor = vec4(c, 1.0);', `vec3 dir = normalize(vDir); float up = cameraPosition.y - level;
          if (hasRim > 0.5 && dir.y < 0.0) {
            vec3 gc = vec3(0.36, 0.28, 0.21);
            if (up > 0.0) {
              float d = up / max(-dir.y, 1e-5); vec2 hit = cameraPosition.xz + dir.xz * d;
              gc = texture2D(rim, vec2(atan(hit.y, hit.x) / 6.2831853, 0.5)).rgb;
              gc = mix(gc, fogDisp, smoothstep(fogRange.x, fogRange.y, d * dot(dir, fwd)));
            }
            c = mix(gc, c, smoothstep(-0.012, 0.0, dir.y));
          }
          gl_FragColor = vec4(c, 1.0);`);
  dome.needsUpdate = true;

  // Ảnh chụp từ trên xuống, phủ ±R mét quanh gốc toạ độ; chỗ trống có màu hồng cánh sen.
  const shoot = R => {
    const { width: w, height: h } = renderer.domElement, m = Math.min(w, h), cam = new THREE.OrthographicCamera(-R * w / m, R * w / m, R * h / m, -R * h / m, 1, 60000);
    cam.position.set(0, 30000, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    renderer.render(scene, cam);
    g2.drawImage(renderer.domElement, (w - m) / 2, (h - m) / 2, m, m, 0, 0, S, S);
    return g2.getImageData(0, 0, S, S).data;
  };
  // Mép liền mạch tính từ tâm theo hướng góc a: bán kính (điểm ảnh) và màu ngay trong mép.
  const edge = (px, a) => {
    const at = r => ((Math.round(S / 2 + Math.sin(a) * r) * S) + Math.round(S / 2 + Math.cos(a) * r)) * 4;
    let last = 0;
    for (let r = 2; r < S / 2 - 2; r++) { const i = at(r); if (Math.min(px[i], px[i + 2]) - px[i + 1] < 150) last = r; else if (r - last > 3) break; }
    const c = [0, 0, 0]; let n = 0;
    for (let r = Math.max(1, last - 9); r <= last - 2; r++, n++) for (let k = 0; k < 3; k++) c[k] += px[at(r) + k];
    return { r: last, c: c.map(v => v / Math.max(1, n)) };
  };
  return {
    // Gọi khi trời đổi (đèn đổi màu đất); cảnh phải ở trạng thái cố định để mọi máy render ra cùng một màu.
    measure(key) {
      if (!cache[key]) {
        const bg = scene.background, fog = scene.fog, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
        scene.background = null; scene.fog = null; sky.visible = false; renderer.setClearColor(0xff00ff, 1);
        const ang = i => (i + 0.5) / N * Math.PI * 2;
        let R = 24000, px = shoot(R);
        for (let pass = 0; pass < 2; pass++) {
          const far = Math.max(...Array.from({ length: N }, (_, i) => edge(px, ang(i)).r));
          if (far < 2 || far > S * 0.4) break;
          R *= far / (S / 2) * 1.15; px = shoot(R);
        }
        const out = new Uint8Array(N * 4), es = Array.from({ length: N }, (_, i) => edge(px, ang(i)));
        // trung vị 9 hướng kề nhau: bỏ vệt bóng nhà, giữ mảng lớn (biển, sông, đất); mô hình hẹp thì lấy màu trung bình
        const ok = es.filter(e => e.r > 8), mean = [0, 1, 2].map(k => ok.reduce((a, e) => a + e.c[k], 0) / Math.max(1, ok.length)), narrow = ok.length < N * 0.9;
        for (let i = 0; i < N; i++) out.set([...[0, 1, 2].map(k => narrow ? mean[k] : Array.from({ length: 9 }, (_, j) => es[(i + j - 4 + N) % N].c[k]).sort((a, b) => a - b)[4]), 255], i * 4);
        cache[key] = { out, ok: ok.length > 0 };
        scene.background = bg; scene.fog = fog; sky.visible = true; renderer.setClearColor(clear, alpha);
      }
      tex.image.data.set(cache[key].out); tex.needsUpdate = true;
      dome.uniforms.hasRim.value = cache[key].ok ? 1 : 0;
    },
    aim(cam) {
      const u = dome.uniforms, hz = u.horizon.value;
      scene.fog.color.setRGB(hz.r, hz.g, hz.b, THREE.SRGBColorSpace); // sương tan đúng vào màu chân trời của vòm trời
      cam.getWorldDirection(u.fwd.value); u.fogRange.value.set(scene.fog.near, scene.fog.far); u.fogDisp.value.set(hz.r, hz.g, hz.b);
    },
  };
}
