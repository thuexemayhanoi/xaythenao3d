// DOM overlays over the 3D canvas. Every overlay is a pure function of time, so frames are repeatable.
// Spec fields: type, from, to (seconds within the shot), plus type-specific fields.
import { feature } from '../node_modules/topojson-client/src/index.js';
import { VN_ISLANDS, countryIds } from './countries.js';

const root = () => document.getElementById('ov');
let world = null;
export async function loadMapData() {
  world = await (await fetch('/node_modules/world-atlas/countries-50m.json')).json();
}

const el = (cls, html) => { const d = document.createElement('div'); d.className = `ov ${cls}`; d.innerHTML = html; return d; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function countryMap({ country, marker, caption, sub }) {
  const ids = countryIds(country);
  if (!ids) throw new Error(`No map id for country "${country}" (add it to overlays/countries.js)`);
  const all = feature(world, world.objects.countries).features;
  const targets = all.filter(f => ids.includes(String(f.id)));
  let [x0, y0, x1, y1] = [180, 90, -180, -90];
  const pts = [];
  const walk = c => (typeof c[0] === 'number' ? pts.push(c) : c.forEach(walk));
  targets.forEach(f => walk(f.geometry.coordinates));
  if (country === 'Việt Nam') VN_ISLANDS.forEach(i => pts.push([i.lon, i.lat]));
  // Ignore far-flung territories (e.g. overseas islands): keep the main 95% box.
  const xs = pts.map(p => p[0]).sort((a, b) => a - b), ys = pts.map(p => p[1]).sort((a, b) => a - b);
  const q = (a, f) => a[Math.floor(f * (a.length - 1))];
  [x0, x1, y0, y1] = [q(xs, .02), q(xs, .98), q(ys, .02), q(ys, .98)];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.35;
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  if (country === 'Việt Nam') [x0, x1, y0, y1] = [101, 118.5, 6.5, 24.5]; // đủ chỗ cho Hoàng Sa, Trường Sa kèm tên
  const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
  const W = 330, H = Math.round(W * (y1 - y0) / ((x1 - x0) * k));
  const P = ([lon, lat]) => [((lon - x0) / (x1 - x0)) * W, ((y1 - lat) / (y1 - y0)) * H];
  const path = geom => {
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    return polys.map(poly => poly.map(ring => 'M' + ring.map(c => P(c).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join('')).join('');
  };
  const near = all.filter(f => !ids.includes(String(f.id)));
  let svg = `<svg viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#bfe0f5" rx="10"/>`;
  svg += near.map(f => `<path d="${path(f.geometry)}" fill="#e9e4d8" stroke="#fff" stroke-width="1"/>`).join('');
  svg += targets.map(f => `<path d="${path(f.geometry)}" fill="#ffb43a" stroke="#c46f00" stroke-width="1.5"/>`).join('');
  if (country === 'Việt Nam') {
    svg += VN_ISLANDS.map(i => { const [x, y] = P([i.lon, i.lat]);
      return [[0, 0], [7, 4], [-6, 6], [3, -6]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="2.4" fill="#ffb43a" stroke="#c46f00"/>`).join('')
        + i.name.split(' (').map((t, j) => `<text x="${x}" y="${y + 24 + j * 14}" font-size="13" font-weight="700" text-anchor="middle" fill="#1d2733">${esc(j ? '(' + t : t)}</text>`).join(''); }).join('');
  }
  if (marker) {
    const [x, y] = P([marker.lon, marker.lat]);
    svg += `<circle cx="${x}" cy="${y}" r="9" fill="#e2332b" stroke="#fff" stroke-width="3"/>`;
    // tên nằm bên phải; hết chỗ thì sang trái; vẫn không vừa thì xuống dưới, dồn vào trong khung
    const w = String(marker.name ?? '').length * 10.5, right = x + 13 + w <= W, left = !right && x - 13 - w >= 0;
    const [tx, ty, anchor] = right ? [x + 13, y + 6, 'start'] : left ? [x - 13, y + 6, 'end'] : [Math.min(Math.max(x, w / 2 + 4), W - w / 2 - 4), y + 30, 'middle'];
    if (marker.name) svg += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="18" font-weight="800" fill="#1d2733">${esc(marker.name)}</text>`;
  }
  svg += '</svg>';
  return el('map shadow', `${svg}<div class="cap">${esc(caption ?? country)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`);
}

const BUILD = {
  title: s => el('title', `${s.kicker ? `<span class="kicker">${esc(s.kicker)}</span>` : ''}<h1>${esc(s.text)}</h1>`),
  money: s => el('money shadow', `<div class="label">${esc(s.label)}</div><div class="value">${esc(s.value)}</div>` +
    `${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}${s.source ? `<div class="src">Nguồn: ${esc(s.source)}</div>` : ''}`),
  map: countryMap,
  timeline: s => {
    const span = s.end - s.start;
    const marks = (s.marks || []).map(m => { const x = ((m.at - s.start) / span) * 100;
      return `<div class="mark" style="left:${x}%"></div><div class="mlabel" style="left:${x}%">${esc(m.label)}</div>`; }).join('');
    return el('timeline', `<div class="bar"><div class="fill"></div>${marks}<div class="now"></div></div>`);
  },
  label: s => el('label3d', `${esc(s.text)}${s.sub ? `<small>${esc(s.sub)}</small>` : ''}`),
  bignum: s => el('bignum', `<div class="n">${esc(s.value)}</div><div class="t">${esc(s.text)}</div>`),
  // note: ý chính của cảnh, con số tô vàng. tag: tên bước thi công đang thấy trên hình.
  note: s => el('note', esc(s.text).replace(/(\d[\d.,:/–-]*\d|\d)/g, '<em>$1</em>')),
  tag: s => el('tag', esc(s.text)),
  disclaimer: s => el('disclaimer', esc(s.text || 'Mô phỏng minh họa')),
  // Shorts dọc: *chữ* tô vàng, con số trong lời tô vàng.
  shortHead: s => el('short-head', `<span class="k">XÂY THẾ NÀO 3D</span><h1>${esc(s.text).replace(/(\d) (?=\S)/g, '$1\u00a0').replace(/\*(.+?)\*/g, '<em>$1</em>')}</h1>`),
  shortCap: s => el('short-cap', esc(s.text).replace(/(\d[\d.,–]*\d|\d)/g, '<em>$1</em>')),
  shortCover: s => el('short-cover', `<span class="k">XÂY THẾ NÀO 3D</span><b class="${s.big.length > 9 ? 'long' : ''}">${esc(s.big)}</b><i>${esc(s.small)}</i>`),
  shortEnd: s => el('short-end', `<b>ĐĂNG KÝ</b><span>${esc(s.text)}</span>`),
  caption: s => el('caption', esc(s.text)),  // lời dẫn: phim không có giọng đọc máy
};

// Build DOM for a shot's overlays; returns an updater(tSec, ctx) to call each frame.
export function mountOverlays(specs) {
  const r = root();
  r.innerHTML = '';
  r.classList.toggle('with-caption', specs.some(s => s.type === 'caption'));
  const items = specs.map(s => { const node = BUILD[s.type](s); r.appendChild(node); return { s, node }; });
  return (t, ctx) => {
    for (const { s, node } of items) {
      const from = s.from ?? 0, to = s.to ?? Infinity, fade = s.fade ?? 0.4;
      const a = Math.min(1, Math.max(0, (t - from) / fade), Math.max(0, (to - t) / fade));
      node.style.opacity = a;
      const slide = (1 - a) * 30;
      if (s.type === 'label') {
        const p = ctx.project(s.at, s.offset); // screen px of a 3D point
        node.style.left = `${p.x}px`; node.style.top = `${p.y - 10 - slide}px`;
        node.style.display = p.visible ? '' : 'none';
      } else {
        node.style.transform = `translateY(${slide}px)`;
      }
      if (s.type === 'timeline') {
        const v = typeof s.value === 'function' ? s.value(ctx) : (s.valueFrom ?? s.start) + ((s.valueTo ?? s.end) - (s.valueFrom ?? s.start)) * ctx.u;
        const f = ((v - s.start) / (s.end - s.start)) * 100;
        node.querySelector('.fill').style.width = `${f}%`;
        const now = node.querySelector('.now');
        now.style.left = `${f}%`;
        now.textContent = (s.nowFormat || 'Năm {v}').replace('{v}', Math.round(v));
      }
    }
  };
}
