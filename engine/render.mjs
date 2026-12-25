// Headless capture: serves the repo, opens engine/page.html in Chromium (SwiftShader, CPU) and screenshots frames.
// Still:  node engine/render.mjs --ep XTN01 --shot s03 --at 0.5 --out renders/XTN01_s03.png
// Frames: node engine/render.mjs --ep XTN01 --shot s03 --frames 90 --outdir renders/XTN01/s03 [--range 30:60]
// Frame i of N is drawn at u = i/N, so shots placed back to back never repeat a moment.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) =>
  (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]]] : a), []));
const W = +(args.w || 1920), H = +(args.h || 1080);
if (!(args.shot || args.stills || args.info || args.check || args.audit || args.stand || args.sheet) || !(args.ep || args.json)) {
  console.error('Cách dùng: node engine/render.mjs --ep XTN01 --shot <id> [--at 0.5 --out file.png | --frames N --outdir dir]  |  --ep XTN01 --info');
  process.exit(2);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
}).listen(0);
const port = server.address().port;

// Bộ vẽ WebGL trên CPU. Đo trên máy GitHub, 4 luồng: SwiftShader đi kèm Chromium 804 ms/khung, lavapipe của Mesa 273 ms/khung, hình như nhau.
// .github/actions/setup cài lavapipe và đặt XTN_LAVAPIPE; máy không có thì dùng SwiftShader.
// Bỏ --disable-dev-shm-usage của Playwright để bộ nhớ ảnh nằm trong RAM thay vì trên ổ đĩa.
const lvp = process.env.XTN_LAVAPIPE;
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(lvp ? ['--use-gl=angle', '--use-angle=vulkan'] : [])],
  ignoreDefaultArgs: ['--disable-dev-shm-usage'],
  env: { ...process.env, ...(lvp ? { VK_DRIVER_FILES: lvp, VK_ICD_FILENAMES: lvp, LP_NUM_THREADS: '0', GALLIVM_PERF: 'no_aos_sampling', LP_PERF: 'no_rast_linear' } : {}) },
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', m => m.type() === 'error' && console.error('PAGE', m.text()));
let failed = null;
page.on('pageerror', e => { console.error('PAGE ERROR', e.message); failed = e; });
const qs = new URLSearchParams({ w: W, h: H, ...(args.ep ? { ep: args.ep } : {}), ...(args.json ? { json: args.json } : {}) });
await page.goto(`http://localhost:${port}/engine/page.html?${qs}`);
await Promise.race([
  page.waitForFunction('window.ready === true', null, { timeout: 300000 }).catch(e => { failed ||= e; }),
  new Promise(r => page.once('pageerror', r)),
]);
if (failed) { console.error('[render] Trang không dựng được cảnh, dừng.'); process.exit(1); }

const shot = async (id, u, file) => {
  await page.evaluate(([i, x]) => window.renderAt(i, x), [id, u]);
  await page.screenshot({ path: file, type: file.endsWith('.jpg') ? 'jpeg' : 'png', quality: file.endsWith('.jpg') ? 92 : undefined, timeout: 300000 });
};

const t0 = Date.now();
if (args.check) {  // dựng mọi cảnh ở u = 0, 0.5, 1 (không chụp): bắt lỗi trước khi render hàng giờ
  const errs = await page.evaluate(() => {
    const out = [];
    for (const s of window.shotList) for (const u of [0, 0.5, 1]) {
      try { window.renderAt(s.id, u); } catch (e) { out.push(`${s.id}@${u}: ${e.message}`); break; }
    }
    return out;
  });
  console.log(JSON.stringify({ shots: (await page.evaluate(() => window.shotList.length)), errors: errs }));
} else if (args.audit) {  // số đo từng cảnh cho tools/shot_audit.py
  console.log(JSON.stringify(await page.evaluate(() => window.shotList.map(s => ({ id: s.id, dur: s.dur, at: [0.1, 0.5, 0.9].map(u => window.auditAt(s.id, u)) })))));
} else if (args.stand) {  // chỗ đứng của thợ và máy quay dưới đất, tools/stand_check.py
  console.log(JSON.stringify(await page.evaluate(() => window.shotList.map(s => ({ id: s.id, at: [0.05, 0.5, 0.95].map(u => window.standAt(s.id, u)) })))));
} else if (args.sheet) {  // bảng ảnh: mỗi cảnh một ô ở giữa cảnh, 5 cột
  const ids = await page.evaluate(() => window.shotList.map(s => s.id)), cells = [];
  for (const id of ids) {
    await page.evaluate(i => window.renderAt(i, 0.5), id);
    cells.push({ id, src: 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 80, timeout: 300000 })).toString('base64') });
  }
  const p2 = await browser.newPage({ viewport: { width: 1900, height: 100 } });
  await p2.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,380px);font:700 15px sans-serif">${cells.map(c =>
    `<div style="position:relative;height:214px"><img src="${c.src}" width="380"><b style="position:absolute;left:4px;top:2px;color:#fff;background:#c00;padding:0 4px">${c.id}</b></div>`).join('')}`);
  await p2.screenshot({ path: args.sheet, type: 'jpeg', quality: 82, fullPage: true });
} else if (args.stills) {  // nhiều khung một lần mở trang: --stills s1@0.2,s1@0.8 --outdir dir
  fs.mkdirSync(args.outdir, { recursive: true });
  for (const x of args.stills.split(',')) { const [id, u] = x.split('@'); await shot(id, +u, path.join(args.outdir, `${id}_${u}.jpg`)); }
} else if (args.info) {  // what the shot planner may use: named stages, camera views, props
  console.log(JSON.stringify(await page.evaluate(() => ({ stages: window.stageList, views: window.viewList, props: window.propList, specs: window.viewSpecs }))));
} else if (args.frames) {
  const n = +args.frames, dir = args.outdir;
  const [a, b] = args.range ? args.range.split(':').map(Number) : [0, n];
  fs.mkdirSync(dir, { recursive: true });
  for (let i = a; i < b; i++) {
    const f = path.join(dir, `f_${String(i + 1).padStart(5, '0')}.jpg`);
    if (!fs.existsSync(f)) await shot(args.shot, i / n, f); // khung đã có (lần chạy trước bị ngắt) thì giữ
  }
  console.log(`[render] ${args.shot} frames ${a}-${b - 1} of ${n} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
} else {
  const out = args.out || `renders/${args.ep || 'still'}_${args.shot}.png`;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await shot(args.shot, +(args.at ?? 0.5), out);
  console.log(`[render] ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await browser.close();
server.close();
