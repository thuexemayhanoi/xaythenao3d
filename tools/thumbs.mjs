// Ảnh bìa YouTube 1280x720: khung 3D sạch của một cảnh + chữ lớn. Đọc mục "thumb" trong youtube/<Mã>/chapters.json:
//   {"big": "828 m", "small": "đứng trên nền cát?", "shot": "outro~1", "at": 0.6}
// Cách dùng: python3 tools/seo_pack.py thumbs XTN16   (dựng cảnh theo giọng rồi gọi file này)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT + path.sep) || path.basename(f).startsWith('.')) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(0, '127.0.0.1');

const CSS = `#ov{display:none!important}
body{background:#060e1c}
canvas{transform:translateY(calc(-1px * var(--up,70)))}  /* nhường nửa dưới cho chữ; dải hở ở đáy nằm dưới lớp tối */
#th{position:absolute;inset:0;font-family:'Be Vietnam Pro',sans-serif;color:#fff;background:linear-gradient(0deg,#060e1c 0%,#060e1c 10%,rgba(6,14,28,.6) 32%,rgba(6,14,28,0) 56%)}
#th .k{position:absolute;left:44px;top:36px;background:#ffcf1a;color:#1b1b1b;font-weight:800;font-size:30px;padding:7px 18px;border-radius:8px;letter-spacing:.04em}
#th .v{position:absolute;right:36px;top:36px;background:rgba(0,0,0,.65);border:2px solid #ffcf1a;color:#ffcf1a;font-weight:700;font-size:24px;padding:6px 14px;border-radius:8px}
#th .t{position:absolute;left:44px;bottom:34px;white-space:nowrap}
#th .b{font-weight:800;font-size:190px;line-height:1.08;color:#ffcf1a;-webkit-text-stroke:14px #0b1526;paint-order:stroke fill;transform-origin:left bottom;width:fit-content}
#th .s{font-weight:800;font-size:76px;line-height:1.2;-webkit-text-stroke:10px #0b1526;paint-order:stroke fill;width:fit-content}`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const ep of process.argv.slice(2)) {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'youtube', ep, 'chapters.json'), 'utf8')).thumb;
  const vn = JSON.parse(fs.readFileSync(path.join(ROOT, 'episodes', ep, 'episode.json'), 'utf8')).meta.illustrative;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/engine/page.html?w=1280&h=720&json=/build/${ep}/audit/episode.timed.json`);
  await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
  await page.evaluate(([css, t, vn]) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
    document.body.insertAdjacentHTML('beforeend', `<div id="th"><div class="k">XÂY THẾ NÀO 3D</div>${vn ? '<div class="v">Mô phỏng minh họa</div>' : ''}<div class="t"><div class="b"></div><div class="s"></div></div></div>`);
    for (const [c, x, max] of [['b', t.big, 1130], ['s', t.small, 1010]]) {  // góc phải dưới chừa chỗ nhãn thời lượng của YouTube
      const el = document.querySelector(`#th .${c}`); el.textContent = x;
      const size = parseFloat(getComputedStyle(el).fontSize); el.style.fontSize = Math.min(size, size * max / el.getBoundingClientRect().width) + 'px';
    }
    document.body.style.setProperty('--up', t.up ?? 70);  // đỉnh công trình bị cắt thì hạ số này
    window.renderAt(t.shot, t.at);
  }, [CSS, t, vn]);
  await page.evaluate('document.fonts.ready');
  await page.screenshot({ path: path.join(ROOT, 'youtube', ep, `${ep}_thumbnail.jpg`), type: 'jpeg', quality: 90 });
  await page.close();
  console.log(ep);
}
await browser.close();
server.close();
