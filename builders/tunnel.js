// Builder đường hầm trong mặt cắt lòng đất (builder "tunnel").
// Một khối đất nhiều lớp (props/ground_section.js) dài L theo trục x (trục hầm), sâu D theo z.
// Mặt cắt dọc mặc định nằm tại z = trục hầm chính: thấy lòng hầm, lớp đất, tiến độ đào.
// setCut({axis:'z'}) = cắt dọc trượt dần; setCut({axis:'x'}) = mặt cắt ngang (thấy vòng hầm tròn).
//
// Thành phần (đều tham số hoá trong episode.json → "building"):
//   surface, layers, water            địa hình mặt trên (số | [[x,y]...]), các lớp đất đá từ trên xuống, mặt nước
//   bores[]                            ống hầm: shape circle|horseshoe|box, method:
//       tbm       khiên đào: drives [{from,to,start,end}] mũi đào tiến dần; vòng vỏ (segments) lắp sau đuôi khiên
//       natm      khoan nổ: tiến theo từng chu kỳ (round m): khoan → nổ → xúc → phun bê tông + neo;
//                 gương trên (heading) đi trước, bậc dưới (bench) theo sau; vỏ bê tông cuối đổ sau
//       immersed  hầm dìm: elements đúc trong ụ khô → ngập ụ → kéo nổi → dìm xuống rãnh → lấp phủ
//       cutcover  đào hở: đoạn hộp bê tông đổ dần trong hố đào, sau đó lấp lại
//   pits[]                             hố đào/rãnh/ụ khô/giếng: rect|circle, dig (một hay nhiều nấc), slope (mái dốc),
//                                      sweep (đào lấn dần theo x), fill (lấp lại), dry (đê quai, không có nước), flood
//   structures[]                       kết cấu: box (ga ngầm, bể G-Cans: đáy, tường, sàn, cột, mái) | ring (giếng đứng, đảo)
// Tất cả các mốc [from,to] là tiến độ chung 0→1; setProgress(p) thuần.
// Tham số đợt 2:
//   ridge: 480, ridgeBase?   núi có bề rộng thật: mặt đất hạ dần về ridgeBase khi |z| tăng (mặt cắt z = 0 giữ dáng núi); nên tăng D (~2*ridge)
//   world: { plain: màu, hills: 16, sea: [{x0,x1,z0,z1,y?}] } | false
//                            nền đồng bằng ở cao độ "bottom" kéo ra xa (khối cắt đứng trên nền, không lộ trời dưới), đồi xa, biển
//   insideLight: 1.3         độ sáng khi máy quay ở TRONG hầm (builder tự bỏ mặt cắt để hầm kín tròn)
//   bores[].ductOff          tiến độ bỏ ống gió thi công (mặc định = hết đổ vỏ cuối)
// Mọi đoạn đã đào (tbm/natm) có ống vách đá + mặt gương đá bịt đầu; đèn trần mỗi 4 vòng; ván khuôn di động khi có lining.final.
// Góc máy chung (api.views): hero wide aerial side flank front low top cut cross crossWide mid frontier face faceHigh inside behind
//   tunnel portalA portalB structure structureIn. Cảnh trong hầm: zoomDetail target "<natm|tbm id>:0", dir dọc trục, máy quay trong lòng ống.
// 1 đơn vị = 1 m. Hầm dài hàng chục km: dựng một đoạn điển hình (ghi ở building.note).
import * as THREE from 'three';
import { makeGroundSection, profile, samples, SOIL, soilGrain } from '../props/ground_section.js';

const clamp01 = v => Math.min(1, Math.max(0, v));
const win = (p, w) => (w ? clamp01((p - w[0]) / ((w[1] - w[0]) || 1e-6)) : 1);
const lerp = THREE.MathUtils.lerp;

export const TUNNEL_COLORS = {
  segA: 0xdcd8cf, segB: 0xbfbab0, shotcrete: 0xbfc2b6, final: 0xd6d2c6, box: 0xd6d3ca, deck: 0x5c6168,
  wall: 0x9aa3ad, slab: 0xcfccc4, pillar: 0xe4e0d6, ring: 0xc8c4ba, portal: 0xd9d5cc, bulkhead: 0xe2552b,
  pontoon: 0xffc21a, bolt: 0xff7a1a, cable: 0x30343a, marking: 0xfff3c4, rail: 0x7d8792,
};

// ---------- hình học mặt cắt ống hầm (Shape trong mặt phẳng (ngang, đứng)) ----------
function circleShape(R, t) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.absarc(0, 0, R - t, 0, Math.PI * 2, true); s.holes.push(h); return s;
}
function archShape(R, t) {
  const s = new THREE.Shape(); s.moveTo(R, 0); s.absarc(0, 0, R, 0, Math.PI, false);
  s.lineTo(-(R - t), 0); s.absarc(0, 0, R - t, Math.PI, 0, true); s.lineTo(R, 0); return s;
}
function uShape(R, hInv, t) {
  const s = new THREE.Shape(); s.moveTo(-R, 0); s.lineTo(-R, -hInv); s.lineTo(R, -hInv); s.lineTo(R, 0);
  s.lineTo(R - t, 0); s.lineTo(R - t, -hInv + t); s.lineTo(-(R - t), -hInv + t); s.lineTo(-(R - t), 0); s.lineTo(-R, 0); return s;
}
function horseshoeShape(R, hInv, t) {
  const s = new THREE.Shape(); s.moveTo(R, 0); s.absarc(0, 0, R, 0, Math.PI, false); s.lineTo(-R, -hInv); s.lineTo(R, -hInv); s.lineTo(R, 0);
  const r = R - t, hi = hInv - t;
  const h = new THREE.Path(); h.moveTo(r, 0); h.lineTo(r, -hi); h.lineTo(-r, -hi); h.lineTo(-r, 0); h.absarc(0, 0, r, Math.PI, 0, true);
  s.holes.push(h); return s;
}
function boxShape(w, h, t, cells = 2) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2);
  const inner = w - 2 * t, cw = (inner - (cells - 1) * t * 0.6) / cells;
  for (let i = 0; i < cells; i++) {
    const a = -inner / 2 + i * (cw + t * 0.6), hh = new THREE.Path();
    hh.moveTo(a, -h / 2 + t); hh.lineTo(a, h / 2 - t); hh.lineTo(a + cw, h / 2 - t); hh.lineTo(a + cw, -h / 2 + t); hh.lineTo(a, -h / 2 + t);
    s.holes.push(hh);
  }
  return s;
}
// Đùn shape theo trục x, dài len, tâm ở gốc.
function alongX(shape, len, curve = 24) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: curve });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

export default function buildTunnel(P = {}) {
  const L = P.L ?? 800, D = P.D ?? 200, bottom = P.bottom ?? -150;
  const X0 = -L / 2, X1 = L / 2, Z0 = -D / 2, Z1 = D / 2;
  const surf = profile(P.surface ?? 0);
  const layers = P.layers || [{ color: SOIL.grass, bottom: { below: 2 } }, { color: SOIL.sand, bottom: -20 }, { color: SOIL.clay, bottom: -50 }, { color: SOIL.rock }];
  // ridge: núi có bề rộng thật: mặt đất hạ dần về ridgeBase khi |z| tăng (mặt cắt z = 0 giữ nguyên dáng núi)
  const ridgeW = P.ridge ?? 0;
  let ridgeBase = P.ridgeBase;
  if (ridgeW && ridgeBase == null) { ridgeBase = Infinity; for (let i = 0; i <= 200; i++) ridgeBase = Math.min(ridgeBase, surf(X0 + L * i / 200)); }
  const surfZ = !ridgeW ? (x => surf(x)) : ((x, z) => {
    const a = Math.abs(z), f = 1 - THREE.MathUtils.smoothstep(a, ridgeW * 0.12, ridgeW);
    const n = 1 + 0.06 * Math.sin(x * 0.011 + z * 0.017) + 0.05 * Math.sin(x * 0.023 - z * 0.009);
    return ridgeBase + (surf(x) - ridgeBase) * f * (a > ridgeW * 0.12 ? n : 1);
  });
  const layerBot = layers.map((l, i) => (i === layers.length - 1 ? () => bottom
    : (l.bottom && typeof l.bottom === 'object' && !Array.isArray(l.bottom) ? ((x, s0) => (s0 ?? surf(x)) - l.bottom.below) : profile(l.bottom, bottom))));
  const waterLevel = P.water ? (P.water.level ?? 0) : null;
  const NL = layers.length, KF = NL, KW = NL + 1;
  const group = new THREE.Group();
  group.name = 'tunnel';

  // mặt phẳng cắt dùng chung cho mọi vật liệu (kể cả đạo cụ): luôn 1 mặt phẳng để không phải biên dịch lại shader
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e5);
  const clipPlanes = [clipPlane];
  const matCache = new Map();
  const M = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, side: THREE.DoubleSide, clippingPlanes: clipPlanes, clipShadows: true, ...o }));
    return matCache.get(k);
  };
  const mesh = (geo, m) => { const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; return me; };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  // ---------- hố đào ----------
  const pits = (P.pits || []).map(pt => {
    const shape = pt.shape || (pt.r != null ? 'circle' : 'rect');
    const bot = profile(pt.bottom ?? -10);
    const stages = Array.isArray(pt.dig?.[0]) ? pt.dig.map(s => ({ a: s[0], b: s[1], level: s[2] != null ? profile(s[2]) : bot }))
      : [{ a: pt.dig?.[0] ?? 0, b: pt.dig?.[1] ?? 0, level: bot }];
    return { ...pt, shape, bot, stages, slope: pt.slope ?? 0,
      fillBot: pt.fillBottom != null ? profile(pt.fillBottom) : null, fillTop: pt.fillTop != null ? profile(pt.fillTop) : surf };
  });
  const pitDist = (pt, x, z) => (pt.shape === 'circle' ? Math.max(0, Math.hypot(x - pt.cx, z - pt.cz) - pt.r)
    : Math.max(pt.x0 - x, 0, x - pt.x1, pt.z0 - z, z - pt.z1));
  function pitLevel(pt, x, z, p) {
    if (p <= pt.stages[0].a) return Infinity;
    const d = pitDist(pt, x, z);
    if (d > 0 && !(pt.slope > 0)) return Infinity;
    const s0 = surf(x);
    let level = s0, prev = s0;
    for (const st of pt.stages) {
      if (p <= st.a) break;
      const f = win(p, [st.a, st.b]), target = st.level(x);
      if (pt.sweep) {
        const xs = pt.sweep === 'x-' ? pt.x1 - (pt.x1 - pt.x0) * f : pt.x0 + (pt.x1 - pt.x0) * f;
        const inside = pt.sweep === 'x-' ? x >= xs : x <= xs;
        level = inside ? target : prev;
        if (pt.slope > 0 && !inside) { const dd = pt.sweep === 'x-' ? xs - x : x - xs; level = Math.min(prev, target + dd * pt.slope); }
      } else level = lerp(prev, target, f);
      prev = target;
    }
    if (d > 0) level += d * pt.slope;
    return level < s0 - 1e-3 ? level : Infinity;
  }

  // ---------- ống hầm ----------
  const bores = (P.bores || []).map((b, bi) => {
    const shape = b.shape || 'circle', R = b.R ?? 4, w = b.w ?? 2 * R, h = b.h ?? 2 * R, hInv = b.hInv ?? R * 0.45;
    const axisY = b.axis ? profile(b.axis) : () => (b.y ?? -30);
    const xs = b.axis ? b.axis.map(q => q[0]) : [];
    const bx0 = b.x0 ?? (b.drives?.length ? Math.min(...b.drives.flatMap(d => [d.from, d.to])) : (xs.length ? Math.min(...xs) : X0));
    const bx1 = b.x1 ?? (b.drives?.length ? Math.max(...b.drives.flatMap(d => [d.from, d.to])) : (xs.length ? Math.max(...xs) : X1));
    const method = b.method || 'tbm';
    const lining = { type: method === 'natm' ? 'shotcrete' : method === 'tbm' ? 'segments' : 'box', lag: 2 * R + 2, t: Math.max(0.3, R * 0.07), ...(b.lining || {}) };
    return { ...b, idx: bi, shape, R, w, h, hInv, axisY, x0: bx0, x1: bx1, method, lining, z: b.z ?? 0,
      ringW: b.ringWidth ?? (method === 'natm' ? (b.natm?.round ?? 4) : method === 'cutcover' ? 10 : 1.6), drives: b.drives || [] };
  });
  const slopeAt = (b, x) => Math.atan2(b.axisY(x + 1) - b.axisY(x - 1), 2);

  function driveState(b, i, p) {
    const d = b.drives[i];
    if (!d) return null;
    const f = win(p, [d.start, d.end]), dir = Math.sign(d.to - d.from) || 1, len = Math.abs(d.to - d.from);
    let x = d.from + (d.to - d.from) * f;
    const out = { f, dir, from: d.from, to: d.to, started: p > d.start, done: p >= d.end, active: p > d.start && p < d.end, len };
    if (b.method === 'natm') {
      const r = b.natm?.round ?? 4, dist = f * len, n = Math.floor(dist / r + 1e-9), phi = f >= 1 ? 1 : dist / r - n;
      const blast = b.natm?.blastAt ?? 0.35, mucked = b.natm?.muckEnd ?? 0.7, shot = b.natm?.shotAt ?? 0.85;
      const head = Math.min(len, n * r + (phi >= blast ? r : 0));
      const k = (b.natm?.bench ?? 30) / len, bench = len * clamp01(f * (1 + k) - k);
      const sc = Math.min(len, n * r + (phi >= shot ? r : 0));
      x = d.from + dir * head;
      Object.assign(out, { heading: x, bench: d.from + dir * bench, shotcrete: d.from + dir * sc, phi, n, round: r,
        muck: phi >= blast && phi < mucked && f < 1, blastFlash: phi >= blast && phi < blast + 0.04, cont: d.from + dir * dist });
    }
    out.x = x;
    out.y = b.axisY(x); out.z = b.z; out.slope = slopeAt(b, x);
    return out;
  }
  const ext = (a, b2) => [Math.min(a, b2), Math.max(a, b2)];
  const inAny = (list, x) => { for (const [a, c] of list) if (x >= a && x <= c) return true; return false; };

  // ---------- kết cấu ----------
  const structures = (P.structures || []).map(s => ({ type: s.type || 'box', t: s.t ?? 1.2, ...s }));

  // ---------- trạng thái theo tiến độ (tính một lần mỗi setProgress) ----------
  const S = { p: -1, bores: [], walls: [], rings: [], boxes: [], elements: [] };
  function computeState(p) {
    S.p = p;
    S.bores = bores.map(b => {
      const r = { head: [], bench: [], lined: [], upper: [], lower: [], final: [], built: [], drives: b.drives.map((_, i) => driveState(b, i, p)) };
      r.drives.forEach(ds => {
        if (!ds.started) return;
        if (b.method === 'natm') {
          r.head.push(ext(ds.from, ds.heading)); r.bench.push(ext(ds.from, ds.bench));
          r.upper.push(ext(ds.from, ds.shotcrete)); r.lower.push(ext(ds.from, ds.dir > 0 ? Math.min(ds.bench, ds.shotcrete) : Math.max(ds.bench, ds.shotcrete)));
        } else if (b.method === 'cutcover') {
          r.built.push(ext(ds.from, ds.x));
        } else {
          r.head.push(ext(ds.from, ds.x)); r.bench.push(ext(ds.from, ds.x));
          const lagEnd = ds.done && b.lining.closeAtEnd !== false ? ds.x : ds.x - ds.dir * b.lining.lag;
          if ((lagEnd - ds.from) * ds.dir > 0) r.lined.push(ext(ds.from, lagEnd));
        }
        if (b.method === 'tbm' && b.lining.type === 'shotcrete') r.upper = r.lined;
      });
      if (b.lining.final) {
        const g = win(p, b.lining.final);
        if (g > 0) b.drives.forEach(d => r.final.push(ext(d.from, d.from + (d.to - d.from) * g)));
      }
      return r;
    });
    S.boxes = structures.filter(s => s.type === 'box').map(s => {
      const parts = ['base', 'walls', 'roof'].map(k => s[k]).filter(Boolean);
      return { s, started: parts.some(w => p > w[0]) };
    });
    S.rings = structures.filter(s => s.type === 'ring').map(s => {
      const f = win(p, s.build), yTop = s.dir === 'down' ? s.y1 : lerp(s.y0, s.y1, f), yBot = s.dir === 'down' ? lerp(s.y1, s.y0, f) : s.y0;
      return { s, f, yTop, yBot };
    });
    S.walls = pits.filter(pt => pt.walls).map(pt => ({ pt, f: win(p, pt.walls.build) }));
    S.elements = [];
    bores.forEach(b => (b.elements || []).forEach((e, i) => S.elements.push(elementState(b, e, i, p))));
  }

  // ---------- đốt hầm dìm ----------
  function elementState(b, e, i, p) {
    const len = e.x1 - e.x0, cx = (e.x0 + e.x1) / 2, Fy = b.axisY(cx), Fz = b.z;
    const [dx, dz, dFloor] = e.dock || [cx, Fz - 200, -10];
    const freeboard = b.freeboard ?? 0.4;
    const floatY = (waterLevel ?? 0) - b.h / 2 + freeboard;
    const st = { b, e, i, len, visible: p > (e.cast?.[0] ?? 0), grow: win(p, e.cast), x: dx, y: dFloor + b.h / 2, z: dz, pontoons: false };
    const tw = e.tow ? (p - e.tow[0]) / ((e.tow[1] - e.tow[0]) || 1e-6) : -1;
    if (tw > 0) {
      const u = clamp01(tw);
      st.pontoons = true;
      if (u < 0.2) { st.y = lerp(dFloor + b.h / 2, floatY, THREE.MathUtils.smoothstep(u / 0.2, 0, 1)); }
      else if (u < 0.65) { st.y = floatY; st.x = lerp(dx, cx, THREE.MathUtils.smoothstep((u - 0.2) / 0.45, 0, 1)); st.towing = 'x'; }
      else { st.y = floatY; st.x = cx; st.z = lerp(dz, Fz, THREE.MathUtils.smoothstep((u - 0.65) / 0.35, 0, 1)); st.towing = u < 1 ? 'z' : null; }
    }
    if (e.sink && p > e.sink[0]) {
      const u = win(p, e.sink);
      st.x = cx; st.z = Fz; st.y = lerp(floatY, Fy, THREE.MathUtils.smoothstep(u, 0, 1));
      st.pontoons = u < 1 || p < (e.sink[1] + 0.02);
    }
    st.slope = e.sink && p >= e.sink[1] ? slopeAt(b, cx) : 0;
    st.bulkheads = p < (b.bulkheadsOff ?? 2);
    return st;
  }

  // ---------- cột đất tại (x,z) ----------
  const bands = Array.from({ length: NL + 2 }, () => [0, 0]);
  const colInfo = { bands, top: 0, topKey: 0, water: null };
  function stack(x, z) {
    const p = S.p, s0 = surfZ(x, z);
    let carve = Infinity, fillHi = -Infinity, fillLo = Infinity, dry = false, flood = false;
    for (const pt of pits) {
      const c = pitLevel(pt, x, z, p);
      if (c === Infinity) continue;
      if (c < carve) carve = c;
      if (pt.dry) dry = true;
      if (pt.flood != null && p >= pt.flood) flood = true;
      if (pt.fill && p > pt.fill[0]) {
        const g = win(p, pt.fill), lo = pt.fillBot ? pt.fillBot(x) : c;
        const hi = lerp(lo, Math.min(pt.fillTop(x), s0), g) + (pitDist(pt, x, z) > 0 ? 0 : 0);
        if (hi > fillHi) fillHi = Math.min(hi, s0);
        if (lo < fillLo) fillLo = lo;
      }
    }
    let hi = Math.min(s0, carve), topKey = -1;
    for (let k = 0; k < NL; k++) {
      const lo = Math.min(hi, layerBot[k](x, s0));
      bands[k][0] = lo; bands[k][1] = hi;
      if (topKey < 0 && hi - lo > 1e-3) topKey = k;
      hi = lo;
    }
    let solidTop = Math.min(s0, carve);
    if (fillHi > solidTop + 1e-3) { bands[KF][0] = Math.max(solidTop, fillLo); bands[KF][1] = fillHi; solidTop = fillHi; topKey = KF; }
    else { bands[KF][0] = bands[KF][1] = solidTop; }
    if (topKey < 0) topKey = NL - 1;
    colInfo.water = null;
    if (waterLevel != null && ((s0 < waterLevel && !dry) || flood) && solidTop < waterLevel) {
      bands[KW][0] = solidTop; bands[KW][1] = waterLevel; colInfo.water = waterLevel;
    } else bands[KW][0] = bands[KW][1] = solidTop;
    colInfo.top = solidTop; colInfo.topKey = topKey;
    return colInfo;
  }

  // ---------- lỗ khoét tại (x,z) ----------
  const holeAll = [], holeSoft = [], holeRes = { all: holeAll, soft: holeSoft };
  function holes(x, z) {
    holeAll.length = 0; holeSoft.length = 0;
    bores.forEach((b, bi) => {
      const st = S.bores[bi], dz = z - b.z;
      if (b.method === 'natm' || b.method === 'tbm') {
        if (!inAny(st.head, x)) return;
        if (Math.abs(dz) >= b.R) return;
        const c = b.axisY(x), sq = Math.sqrt(b.R * b.R - dz * dz);
        if (b.shape === 'horseshoe') holeAll.push([inAny(st.bench, x) ? c - b.hInv : c, c + sq]);
        else holeAll.push([inAny(st.bench, x) ? c - sq : c, c + sq]);
      } else if (b.method === 'cutcover') {
        if (!inAny(st.built, x) || Math.abs(dz) >= b.w / 2) return;
        const c = b.axisY(x); holeAll.push([c - b.h / 2, c + b.h / 2]);
      }
    });
    for (const el of S.elements) {
      if (!el.visible) continue;
      if (Math.abs(x - el.x) < el.len / 2 && Math.abs(z - el.z) < el.b.w / 2) {
        const hh = el.b.h / 2 * (el.grow < 1 ? el.grow : 1);
        holeAll.push(el.grow < 1 ? [el.y - el.b.h / 2, el.y - el.b.h / 2 + 2 * hh] : [el.y - hh, el.y + hh]);
      }
    }
    for (const r of S.rings) {
      if (r.f <= 0) continue;
      const d = Math.hypot(x - r.s.cx, z - r.s.cz);
      if (d >= r.s.rIn && d <= r.s.rOut) holeAll.push([r.yBot, r.yTop]);
    }
    for (const w of S.walls) {
      if (w.f <= 0) continue;
      const pt = w.pt, t = pt.walls.t ?? 1.2, yb = (pt.bot(x)) - (pt.walls.below ?? 6), yt = surf(x) + 0.3;
      if (pt.shape === 'rect') {
        const xLim = pt.x0 + (pt.x1 - pt.x0) * w.f;
        const inX = x >= pt.x0 - t && x <= pt.x1 + t, inZ = z >= pt.z0 - t && z <= pt.z1 + t;
        if (!inX || !inZ) continue;
        const side = (z < pt.z0 || z > pt.z1) && x <= xLim;
        const end = (x < pt.x0 && w.f > 0) || (x > pt.x1 && w.f >= 1);
        if (side || end) holeAll.push([yb, yt]);
      }
    }
    for (const bx of S.boxes) {
      if (!bx.started) continue;
      const s = bx.s;
      if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) holeSoft.push([s.y0, s.y1]);
    }
    return holeRes;
  }

  // ---------- khối đất ----------
  const keys = [...layers.map(l => ({ color: l.color })), { color: P.fillColor ?? SOIL.fill },
    { color: P.water?.color ?? SOIL.water, transparent: true, opacity: P.water?.opacity ?? 0.42, water: true }];
  const ground = makeGroundSection({ keys, stack, holes, softKeys: new Set([KF, KW]) });
  group.add(ground.group);

  // ---------- lưới mẫu ----------
  const baseBreaksX = [], baseBreaksZ = [];
  const addProfilePts = v => { if (Array.isArray(v)) v.forEach(q => baseBreaksX.push(q[0])); };
  addProfilePts(P.surface); layers.forEach(l => addProfilePts(l.bottom));
  bores.forEach(b => {
    if (b.axis) addProfilePts(b.axis);
    const hw = b.shape === 'box' ? b.w / 2 : b.R;
    for (let i = 0; i <= 24; i++) baseBreaksZ.push(b.z - hw + (2 * hw) * i / 24);
    baseBreaksZ.push(b.z - hw, b.z + hw);
  });
  pits.forEach(pt => {
    if (pt.shape === 'rect') { baseBreaksX.push(pt.x0, pt.x1); baseBreaksZ.push(pt.z0, pt.z1); if (pt.walls) { const t = pt.walls.t ?? 1.2; baseBreaksX.push(pt.x0 - t, pt.x1 + t); baseBreaksZ.push(pt.z0 - t, pt.z1 + t); } }
    else for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI; baseBreaksX.push(pt.cx + Math.cos(a) * pt.r); baseBreaksZ.push(pt.cz + Math.cos(a) * pt.r); }
  });
  structures.forEach(s => {
    if (s.type === 'box') { baseBreaksX.push(s.x0, s.x1); baseBreaksZ.push(s.z0, s.z1); }
    else for (const r of [s.rIn, s.rOut]) { baseBreaksX.push(s.cx - r, s.cx + r); baseBreaksZ.push(s.cz - r, s.cz + r); }
  });
  const NX = P.gridX ?? 220, NZ = P.gridZ ?? 44;

  // ---------- vỏ hầm (instanced) ----------
  const ringSets = [];
  bores.forEach(b => {
    if (b.method === 'immersed') return;
    const n = Math.max(1, Math.round((b.x1 - b.x0) / b.ringW));
    const xsR = Array.from({ length: n }, (_, k) => b.x0 + (k + 0.5) * (b.x1 - b.x0) / n), seg = (b.x1 - b.x0) / n;
    const mk = (geo, color, alt) => {
      const im = new THREE.InstancedMesh(geo, M(0xffffff, { roughness: 0.7 }), n);
      im.castShadow = im.receiveShadow = true;
      const c = new THREE.Color();
      for (let k = 0; k < n; k++) im.setColorAt(k, c.set(alt && k % 2 ? alt : color));
      group.add(im);
      return im;
    };
    const t = b.lining.t;
    const sets = {};
    if (b.method === 'tbm' && b.lining.type === 'segments') sets.lined = mk(alongX(circleShape(b.R, t), seg * 0.97), TUNNEL_COLORS.segA, TUNNEL_COLORS.segB);
    if (b.lining.type === 'shotcrete') {
      if (b.shape === 'horseshoe') {
        sets.upper = mk(alongX(archShape(b.R, t), seg * 0.995), TUNNEL_COLORS.shotcrete);
        sets.lower = mk(alongX(uShape(b.R, b.hInv, t), seg * 0.995), TUNNEL_COLORS.shotcrete);
      } else sets.lined = mk(alongX(circleShape(b.R, t), seg * 0.995), TUNNEL_COLORS.shotcrete);
    }
    if (b.lining.final) {
      const ft = b.lining.finalT ?? t * 1.4, Ri = b.R - t * 0.98;
      sets.final = mk(alongX(b.shape === 'horseshoe' ? horseshoeShape(Ri, b.hInv - t * 0.98, ft) : circleShape(Ri, ft), seg * 0.985), TUNNEL_COLORS.final, b.lining.finalAlt ?? 0xbab4a6);
    }
    if (b.method === 'cutcover') sets.built = mk(alongX(boxShape(b.w, b.h, b.lining.t ?? 1.2, b.cells ?? 2), seg * 0.995), b.color ?? TUNNEL_COLORS.box, b.colorAlt ?? 0xcac6bc);
    // ống vách đá thô sau mọi đoạn đã đào (không để lòng núi rỗng), đèn trần, ống gió thi công
    if (b.method === 'natm' || b.method === 'tbm') {
      const xm = (b.x0 + b.x1) / 2, ym = b.axisY(xm);
      let kk = NL - 1;
      for (let k = 0; k < NL; k++) if (layerBot[k](xm, surf(xm)) < ym) { kk = k; break; }
      const rc = new THREE.Color(layers[kk].color).multiplyScalar(0.92);
      const rockM = soilGrain(new THREE.MeshStandardMaterial({ color: rc, roughness: 1, side: THREE.DoubleSide, clippingPlanes: clipPlanes, clipShadows: true }));
      const mkR = geo => { const im = new THREE.InstancedMesh(geo, rockM, n); im.receiveShadow = true; group.add(im); return im; };
      if (b.shape === 'horseshoe') {
        sets.rockUp = mkR(alongX(archShape(b.R + 0.4, 0.35), seg * 1.002));
        sets.rockLo = mkR(alongX(uShape(b.R + 0.4, b.hInv + 0.4, 0.35), seg * 1.002));
        sets.rockFloor = mkR(new THREE.BoxGeometry(seg * 1.002, 0.3, 2 * b.R + 0.6));
      } else sets.rockUp = mkR(alongX(circleShape(b.R + 0.4, 0.35), seg * 1.002));
      b._rockM = rockM;
      const lampM = new THREE.MeshBasicMaterial({ color: 0xfff1c2, clippingPlanes: clipPlanes, toneMapped: false });
      sets.lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.18, 0.45), lampM, n); group.add(sets.lamp);
      const dr = Math.max(0.3, b.R * 0.055);
      sets.duct = new THREE.InstancedMesh(new THREE.CylinderGeometry(dr, dr, seg * 1.002, 14).rotateZ(Math.PI / 2), M(0xffc21a, { roughness: 0.6 }), n);
      sets.duct.castShadow = true; group.add(sets.duct);
      // mặt gương đá bịt đầu mỗi mũi đào
      b._caps = b.drives.map(() => {
        const hs = new THREE.Shape();
        if (b.shape === 'horseshoe') { hs.moveTo(b.R + 0.4, 0); hs.absarc(0, 0, b.R + 0.4, 0, Math.PI, false); hs.lineTo(b.R + 0.4, 0); }
        else hs.absarc(0, 0, b.R + 0.4, 0, Math.PI * 2, false);
        const head = new THREE.Mesh(new THREE.ShapeGeometry(hs, 24).rotateY(Math.PI / 2), rockM);
        const bench = b.shape === 'horseshoe' ? new THREE.Mesh(new THREE.PlaneGeometry(2 * b.R + 0.8, b.hInv + 0.4).rotateY(Math.PI / 2), rockM) : null;
        head.receiveShadow = true; group.add(head);
        if (bench) { bench.receiveShadow = true; group.add(bench); }
        return { head, bench };
      });
      // ván khuôn thép di động đổ vỏ bê tông cuối
      if (b.lining.final) b._forms = b.drives.map(() => {
        const fg = new THREE.Group(), Rf = b.R - b.lining.t * 2.6;
        const shell = new THREE.Mesh(alongX(b.shape === 'horseshoe' ? archShape(Rf, 0.35) : circleShape(Rf, 0.35), 12), M(0xff8a1c, { metalness: 0.2, roughness: 0.5 }));
        shell.castShadow = true; fg.add(shell);
        for (const e of [-1, 1]) for (const xx of [-5, 0, 5]) {
          const leg = new THREE.Mesh(unitBox, M(0x4b5560)); leg.scale.set(0.5, (b.shape === 'horseshoe' ? b.hInv : b.R * 0.6), 0.5);
          leg.position.set(xx, -(b.shape === 'horseshoe' ? b.hInv : b.R * 0.6) / 2, e * Rf * 0.92); fg.add(leg);
        }
        group.add(fg); return fg;
      });
    }
    // máng cáp dọc vách và ray (hầm đường sắt) cho đoạn đã xong
    if (b.method === 'natm' || b.method === 'tbm') {
      sets.tray = new THREE.InstancedMesh(new THREE.BoxGeometry(seg * 1.002, 0.35, 0.6), M(0x4b5560), n); group.add(sets.tray);
      if (b.deck && b.method === 'tbm' && b.deck.rails !== false) {
        const rg = new THREE.BoxGeometry(seg * 1.002, 0.22, 0.16), r1 = rg.clone().translate(0, 0, -0.75), r2 = rg.clone().translate(0, 0, 0.75);
        const sl = new THREE.BoxGeometry(0.3, 0.14, 2.6);
        const merged = new THREE.BufferGeometry();
        const parts = [r1, r2, ...[-0.4, -0.2, 0, 0.2, 0.4].map(f => sl.clone().translate(f * seg, -0.15, 0))];
        const pos = [], idx = []; let off = 0;
        for (const g of parts) { const gi = g.index ? g : g.toNonIndexed(); const a = gi.attributes.position.array; for (let i = 0; i < a.length; i++) pos.push(a[i]); (gi.index ? Array.from(gi.index.array) : []).forEach(v => idx.push(v + off)); off += a.length / 3; }
        merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); merged.setIndex(idx); merged.computeVertexNormals();
        sets.rail = new THREE.InstancedMesh(merged, M(0x8a96a3, { metalness: 0.4, roughness: 0.4 }), n); group.add(sets.rail);
      }
    }
    if (b.deck) {
      const dw = b.deck.w ?? (b.shape === 'box' ? b.w - 3 : b.R * 1.5);
      const dg = new THREE.BoxGeometry(seg * 1.0, b.deck.t ?? 0.4, dw);
      sets.deck = mk(dg, b.deck.color ?? TUNNEL_COLORS.deck);
    }
    ringSets.push({ b, n, xsR, seg, sets });
  });
  // neo đá (vẽ ngay trên mặt cắt, kiểu sơ đồ)
  const natmBores = bores.filter(b => b.method === 'natm' || b.lining.bolts);
  const boltIM = natmBores.length ? new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(TUNNEL_COLORS.bolt, { roughness: 0.5 }), 4000) : null;
  if (boltIM) { boltIM.count = 0; group.add(boltIM); }
  // cổng hầm
  bores.forEach(b => (b.portals || []).forEach(pt => {
    const len = pt.len ?? 12, dir = pt.dir ?? -1;
    const geo = b.shape === 'box' ? alongX(boxShape(b.w + 2, b.h + 2, 1.2, b.cells ?? 2), len)
      : b.shape === 'horseshoe' ? alongX(horseshoeShape(b.R + 1.2, b.hInv + 0.6, 1.4), len) : alongX(circleShape(b.R + 1, 1.4), len);
    const me = mesh(geo, M(pt.color ?? TUNNEL_COLORS.portal));
    const x = pt.x + dir * len / 2;
    me.position.set(x, b.axisY(pt.x), b.z);
    const wall = mesh(unitBox, M(pt.color ?? TUNNEL_COLORS.portal));
    const hw = (b.shape === 'box' ? b.w / 2 : b.R) + 5, hh = (b.shape === 'box' ? b.h : b.R * 2) + 3;
    wall.scale.set(1.5, hh * 0.55, hw * 2);
    wall.position.set(pt.x + dir * len, b.axisY(pt.x) + (b.shape === 'box' ? b.h / 2 : b.R) + hh * 0.2, b.z);
    const g = new THREE.Group(); g.add(me, wall);
    g.userData = { at: pt.at ?? 0 };
    group.add(g);
    (b._portals ||= []).push(g);
  }));

  // ---------- đốt hầm dìm ----------
  const elMeshes = [];
  bores.filter(b => b.method === 'immersed').forEach(b => (b.elements || []).forEach((e, i) => {
    const len = e.x1 - e.x0, g = new THREE.Group();
    const body = mesh(alongX(boxShape(b.w, b.h, b.lining?.t ?? 1.3, b.cells ?? 2), len * 0.996, 4), M(i % 2 ? 0xd4d0c6 : TUNNEL_COLORS.box));
    g.add(body);
    const bh = [];
    for (const sx of [-1, 1]) {
      const cap = mesh(unitBox, M(TUNNEL_COLORS.bulkhead));
      cap.scale.set(0.5, b.h * 0.92, b.w * 0.94); cap.position.x = sx * (len / 2 - 0.4);
      g.add(cap); bh.push(cap);
    }
    const pont = new THREE.Group();
    for (const sx of [-0.3, 0.3]) {
      const pn = mesh(unitBox, M(TUNNEL_COLORS.pontoon));
      pn.scale.set(8, 3, b.w * 0.8); pn.position.set(sx * len, b.h / 2 + 3.2, 0);
      const tower = mesh(unitBox, M(TUNNEL_COLORS.pontoon)); tower.scale.set(2, 5, 2); tower.position.set(sx * len, b.h / 2 + 6.5, 0);
      pont.add(pn, tower);
      for (const sz of [-1, 1]) {
        const cable = mesh(unitBox, M(TUNNEL_COLORS.cable)); cable.scale.set(0.15, 2.4, 0.15); cable.position.set(sx * len, b.h / 2 + 0.9, sz * b.w * 0.3);
        pont.add(cable);
      }
    }
    g.add(pont);
    // tàu kéo
    const tug = new THREE.Group();
    tug.add(mesh(unitBox, M(0xe2332b)).translateY(0)); tug.children[0].scale.set(16, 3, 6);
    const cab = mesh(unitBox, M(0xf3f0e6)); cab.scale.set(5, 4, 4.4); cab.position.set(2, 3.4, 0); tug.add(cab);
    const fun = mesh(unitBox, M(0x30343a)); fun.scale.set(1.6, 3, 1.6); fun.position.set(4, 6.5, 0); tug.add(fun);
    tug.position.set(-len / 2 - 24, b.h / 2 - 1.6, 0);
    const line = mesh(unitBox, M(TUNNEL_COLORS.cable)); line.scale.set(16, 0.25, 0.25); line.position.set(-len / 2 - 8, b.h / 2 + 0.2, 0);
    tug.userData.line = line;
    g.add(tug, line);
    group.add(g);
    elMeshes.push({ g, body, bh, pont, b, tug, line });
  }));

  // ---------- kết cấu dạng hộp (ga ngầm, bể) & vòng (giếng, đảo) ----------
  const boxParts = structures.filter(s => s.type === 'box').map(s => {
    const color = s.color ?? TUNNEL_COLORS.slab, t = s.t, W = s.x1 - s.x0, Dz = s.z1 - s.z0, H = s.y1 - s.y0;
    const mk = c => { const me = mesh(unitBox, M(c)); group.add(me); return me; };
    const parts = { s, base: mk(color), roof: s.open ? null : mk(color), walls: [mk(s.wallColor ?? color), mk(s.wallColor ?? color), mk(s.wallColor ?? color), mk(s.wallColor ?? color)],
      slabs: (s.slabs || []).map(() => mk(s.slabColor ?? color)) };
    if (s.pillars) {
      const pl = s.pillars, n = pl.nx * pl.nz, im = new THREE.InstancedMesh(unitBox, M(pl.color ?? TUNNEL_COLORS.pillar), n);
      im.castShadow = im.receiveShadow = true;
      parts.pillars = im; parts.pillarXY = [];
      for (let i = 0; i < pl.nx; i++) for (let j = 0; j < pl.nz; j++)
        parts.pillarXY.push([s.x0 + t + (i + 0.5) * (W - 2 * t) / pl.nx, s.z0 + t + (j + 0.5) * (Dz - 2 * t) / pl.nz]);
      group.add(im);
    }
    if (s.flood) { parts.flood = mesh(unitBox, M(P.floodColor ?? 0x2f9be0, { transparent: true, opacity: 0.5, depthWrite: false })); parts.flood.castShadow = false; group.add(parts.flood); }
    void H;
    return parts;
  });
  const ringParts = structures.filter(s => s.type === 'ring').map(s => {
    const sh = new THREE.Shape(); sh.absarc(0, 0, s.rOut, 0, Math.PI * 2, false);
    const hl = new THREE.Path(); hl.absarc(0, 0, s.rIn, 0, Math.PI * 2, true); sh.holes.push(hl);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 48 });
    geo.rotateX(-Math.PI / 2);
    const me = mesh(geo, M(s.color ?? TUNNEL_COLORS.ring));
    me.position.set(s.cx, 0, s.cz);
    group.add(me);
    let flood = null;
    if (s.flood) {
      flood = mesh(new THREE.CylinderGeometry(s.rIn * 0.995, s.rIn * 0.995, 1, 48), M(P.floodColor ?? 0x2f9be0, { transparent: true, opacity: 0.5, depthWrite: false }));
      flood.castShadow = false; flood.position.set(s.cx, 0, s.cz); group.add(flood);
    }
    return { s, me, flood };
  });
  // tường vây (diaphragm wall) quanh hố đào chữ nhật
  const wallParts = pits.filter(pt => pt.walls && pt.shape === 'rect').map(pt => {
    const t = pt.walls.t ?? 1.2, panel = pt.walls.panel ?? 6;
    const nx = Math.ceil((pt.x1 - pt.x0) / panel);
    const im = new THREE.InstancedMesh(unitBox, M(pt.walls.color ?? TUNNEL_COLORS.wall), nx * 2 + 2);
    im.castShadow = im.receiveShadow = true;
    group.add(im);
    return { pt, im, t, nx, panel };
  });

  // ---------- đặt mọi thứ theo tiến độ ----------
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), ZA = new THREE.Vector3(0, 0, 1);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let cut = null;
  const defaultCut = P.cut === null ? null : (P.cut ?? { axis: 'z', offset: bores[0]?.z ?? 0 });
  let builtKey = '';

  function placeAll() {
    const p = S.p;
    ringSets.forEach(({ b, n, xsR, sets }, si) => {
      const st = S.bores[bores.indexOf(b)];
      void si;
      for (let k = 0; k < n; k++) {
        const x = xsR[k], y = b.axisY(x), sl = slopeAt(b, x), skip = b.skip && b.skip.some(([a, c]) => x > a && x < c);
        q.setFromAxisAngle(ZA, sl);
        const put = (im, on, dy = 0) => {
          if (!im) return;
          if (!on || skip) { im.setMatrixAt(k, zero); return; }
          ps.set(x, y + dy, b.z); sc.set(1, 1, 1); m4.compose(ps, q, sc); im.setMatrixAt(k, m4);
        };
        put(sets.lined, inAny(st.lined, x) || (b.method === 'natm' && inAny(st.upper, x)));
        put(sets.upper, inAny(st.upper, x));
        put(sets.lower, inAny(st.lower, x));
        put(sets.final, inAny(st.final, x));
        put(sets.built, inAny(st.built, x));
        if (sets.rockUp) {
          const hd = inAny(st.head, x), bn = inAny(st.bench, x);
          put(sets.rockUp, hd);
          put(sets.rockLo, bn);
          put(sets.rockFloor, hd && !bn, -0.15);
          const finished = p >= (b.ductOff ?? (b.lining.final ? b.lining.final[1] : 0.9));
          put(sets.duct, hd && !finished && k % 1 === 0, b.shape === 'horseshoe' ? b.R * 0.62 : b.R * 0.6);
          if (sets.duct && hd && !finished && !skip) { ps.set(x, y + b.R * 0.72, b.z - b.R * 0.62); sc.set(1, 1, 1); m4.compose(ps, q, sc); sets.duct.setMatrixAt(k, m4); }
          const fin = inAny(st.final, x) || (b.lining.type === 'segments' && inAny(st.lined, x) && p > (b.deck ? b.deck.build[0] : 0.9));
          if (sets.tray) { if (fin && !skip) { ps.set(x, y + b.R * 0.05, b.z - b.R * 0.86); sc.set(1, 1, 1); m4.compose(ps, q, sc); sets.tray.setMatrixAt(k, m4); } else sets.tray.setMatrixAt(k, zero); }
          if (sets.rail) {
            const g = win(p, b.deck.build), xa = b.deck.from ?? b.x0, xb = b.deck.to ?? b.x1;
            const on = g > 0 && (xa < xb ? x <= xa + (xb - xa) * g : x >= xa + (xb - xa) * g) && !skip;
            if (on) { ps.set(x, y + (b.deck.dy ?? -b.R * 0.62) + 0.33, b.z); sc.set(1, 1, 1); m4.compose(ps, q, sc); sets.rail.setMatrixAt(k, m4); } else sets.rail.setMatrixAt(k, zero);
          }
          const lampOn = hd && k % 4 === 0 && !skip;
          if (lampOn) { ps.set(x, y + b.R * 0.8, b.z - b.R * 0.22); sc.set(1, 1, 1); m4.compose(ps, q, sc); sets.lamp.setMatrixAt(k, m4); }
          else sets.lamp.setMatrixAt(k, zero);
        }
        if (sets.deck) {
          const g = win(p, b.deck.build), xa = b.deck.from ?? b.x0, xb = b.deck.to ?? b.x1;
          const on = g > 0 && (xa < xb ? x <= xa + (xb - xa) * g : x >= xa + (xb - xa) * g);
          put(sets.deck, on, b.deck.dy ?? (b.shape === 'box' ? -b.h / 2 + (b.lining.t ?? 1.2) + 0.2 : -b.R * 0.62));
        }
      }
      for (const im of Object.values(sets)) im.instanceMatrix.needsUpdate = true;
    });
    // gương đá
    bores.forEach((b, bi) => (b._caps || []).forEach((cp, i) => {
      const ds = S.bores[bi].drives[i];
      const on = ds && ds.started && !(ds.done && b.drives.some((d2, j) => j !== i && Math.abs(d2.to - b.drives[i].to) < 1 && S.bores[bi].drives[j]?.done));
      cp.head.visible = !!on;
      if (cp.bench) cp.bench.visible = !!on && b.method === 'natm';
      if (!on) return;
      const hx = b.method === 'natm' ? ds.heading : ds.x;
      cp.head.position.set(hx + ds.dir * 0.05, b.axisY(hx), b.z);
      if (cp.bench) { const bx = ds.bench; cp.bench.position.set(bx + ds.dir * 0.05, b.axisY(bx) - (b.hInv + 0.4) / 2, b.z); cp.bench.visible = on && Math.abs(bx - hx) > 0.5; }
    }));
    bores.forEach(b => (b._forms || []).forEach((fg, i) => {
      const g = win(p, b.lining.final), d = b.drives[i];
      fg.visible = g > 0 && g < 1;
      if (!fg.visible) return;
      const dir = Math.sign(d.to - d.from) || 1, x = d.from + (d.to - d.from) * g + dir * 6;
      fg.position.set(x, b.axisY(x), b.z);
    }));
    // cổng hầm
    bores.forEach(b => (b._portals || []).forEach(g => { g.visible = p >= g.userData.at; }));
    // đốt hầm dìm
    S.elements.forEach((el, i) => {
      const me = elMeshes[i];
      me.g.visible = el.visible;
      if (!el.visible) return;
      me.g.position.set(el.x, el.y, el.z);
      me.g.rotation.z = el.slope;
      const gy = Math.max(0.02, el.grow);
      me.body.scale.set(1, gy, 1); me.body.position.y = -el.b.h / 2 * (1 - gy);
      me.bh.forEach(c => { c.visible = el.bulkheads && gy >= 1; });
      me.pont.visible = el.pontoons;
      const towing = el.towing;
      me.tug.visible = me.line.visible = !!towing;
      if (towing) { const side = towing === 'x' ? -1 : 0; me.tug.position.set(side ? -el.len / 2 - 24 : 0, el.b.h / 2 - 1.6, side ? 0 : -el.b.w / 2 - 22); me.tug.rotation.y = side ? 0 : Math.PI / 2;
        me.line.position.set(side ? -el.len / 2 - 8 : 0, el.b.h / 2 + 0.2, side ? 0 : -el.b.w / 2 - 6); me.line.rotation.y = side ? 0 : Math.PI / 2; }
    });
    // kết cấu hộp
    boxParts.forEach(bp => {
      const s = bp.s, t = s.t, W = s.x1 - s.x0, Dz = s.z1 - s.z0, H = s.y1 - s.y0;
      const sweepX = (me, f, y, th) => {
        me.visible = f > 0;
        if (!me.visible) return;
        me.scale.set(W * f, th, Dz); me.position.set(s.x0 + W * f / 2, y + th / 2, (s.z0 + s.z1) / 2);
      };
      sweepX(bp.base, win(p, s.base), s.y0, t);
      if (bp.roof) sweepX(bp.roof, win(p, s.roof), s.y1 - t, t);
      (s.slabs || []).forEach((sl, i) => sweepX(bp.slabs[i], win(p, sl.at), sl.y, sl.t ?? t * 0.8));
      const fw = win(p, s.walls), h = H * fw, down = s.wallsDown;
      const wy = down ? s.y1 - h / 2 : s.y0 + h / 2;
      const [w0, w1, w2, w3] = bp.walls;
      for (const w of bp.walls) w.visible = fw > 0;
      w0.scale.set(W, h, t); w0.position.set((s.x0 + s.x1) / 2, wy, s.z0 + t / 2);
      w1.scale.set(W, h, t); w1.position.set((s.x0 + s.x1) / 2, wy, s.z1 - t / 2);
      w2.scale.set(t, h, Dz); w2.position.set(s.x0 + t / 2, wy, (s.z0 + s.z1) / 2);
      w3.scale.set(t, h, Dz); w3.position.set(s.x1 - t / 2, wy, (s.z0 + s.z1) / 2);
      if (s.endWalls === false) { w2.visible = w3.visible = false; }
      if (bp.flood) {
        const ff = win(p, s.flood), top = lerp(s.y0 + t, s.floodTop ?? s.y1 - t - 0.5, ff), hh = top - (s.y0 + t);
        bp.flood.visible = ff > 0 && ff < (s.floodEnd ? 1 - win(p, s.floodEnd) + 1e-6 : 2);
        bp.flood.scale.set(W - 2 * t, Math.max(0.01, hh), Dz - 2 * t); bp.flood.position.set((s.x0 + s.x1) / 2, s.y0 + t + hh / 2, (s.z0 + s.z1) / 2);
      }
      if (bp.pillars) {
        const pl = s.pillars, fp = win(p, pl.at), ph = (s.y1 - t - (s.y0 + t)) * fp;
        bp.pillarXY.forEach(([x, z], k) => {
          if (fp <= 0) { bp.pillars.setMatrixAt(k, zero); return; }
          ps.set(x, s.y0 + t + ph / 2, z); sc.set(pl.w, ph, pl.d); q.identity(); m4.compose(ps, q, sc); bp.pillars.setMatrixAt(k, m4);
        });
        bp.pillars.instanceMatrix.needsUpdate = true;
      }
    });
    S.rings.forEach((r, i) => {
      const me = ringParts[i].me;
      me.visible = r.f > 0;
      me.position.y = r.yBot; me.scale.y = Math.max(0.01, r.yTop - r.yBot);
      const fl = ringParts[i].flood;
      if (fl) {
        const ff = win(p, r.s.flood), top = lerp(r.s.y0 + 1, r.s.floodTop ?? r.s.y1 - 2, ff);
        fl.visible = ff > 0; fl.scale.y = Math.max(0.01, top - r.s.y0 - 1); fl.position.y = r.s.y0 + 1 + fl.scale.y / 2;
      }
    });
    wallParts.forEach((wp, i) => {
      const f = S.walls[i].f, pt = wp.pt, t = wp.t, im = wp.im;
      let k = 0;
      const yb = pt.bot((pt.x0 + pt.x1) / 2) - (pt.walls.below ?? 6), yt = surf((pt.x0 + pt.x1) / 2) + 0.3, hh = yt - yb;
      const built = Math.floor(f * wp.nx + 1e-6);
      for (let j = 0; j < wp.nx; j++) for (const zz of [pt.z0 - t / 2, pt.z1 + t / 2]) {
        const x = pt.x0 + (j + 0.5) * (pt.x1 - pt.x0) / wp.nx;
        if (j < built) { ps.set(x, yb + hh / 2, zz); sc.set((pt.x1 - pt.x0) / wp.nx * 0.985, hh, t); q.identity(); m4.compose(ps, q, sc); im.setMatrixAt(k, m4); }
        else im.setMatrixAt(k, zero);
        k++;
      }
      for (const [xx, on] of [[pt.x0 - t / 2, f > 0], [pt.x1 + t / 2, f >= 1]]) {
        if (on) { ps.set(xx, yb + hh / 2, (pt.z0 + pt.z1) / 2); sc.set(t, hh, pt.z1 - pt.z0 + 2 * t); q.identity(); m4.compose(ps, q, sc); im.setMatrixAt(k, m4); }
        else im.setMatrixAt(k, zero);
        k++;
      }
      im.instanceMatrix.needsUpdate = true;
    });
    placeBolts();
  }

  function placeBolts() {
    if (!boltIM) return;
    const c = cut || defaultCut;
    let k = 0;
    const L0 = 4.5, step = 2;
    natmBores.forEach(b => {
      const st = S.bores[bores.indexOf(b)];
      if (c?.axis === 'z' && Math.abs(c.offset - b.z) < b.R * 0.5) {
        const zf = c.offset + 0.12, dz = c.offset - b.z, rr = Math.sqrt(b.R * b.R - dz * dz);
        for (const [a0, a1] of st.upper) for (let x = a0 + step / 2; x < a1 && k < 3990; x += step) {
          const y = b.axisY(x) + rr;
          for (const ang of [-0.35, 0, 0.35]) {
            ps.set(x + Math.sin(ang) * L0 / 2, y + Math.cos(ang) * L0 / 2, zf); q.setFromAxisAngle(ZA, -ang); sc.set(0.18, L0, 0.05);
            m4.compose(ps, q, sc); boltIM.setMatrixAt(k++, m4);
          }
        }
        if (b.natm?.umbrella) for (const ds of st.drives) {
          if (!ds?.started || ds.done) continue;
          // ô dù ống thép (forepoling): ống khoan chéo lên phía trước gương, che vòm trước khi đào
          const L2 = b.natm.umbrellaLen ?? 12, a = 0.14;
          for (let j = 0; j < 3 && k < 3990; j++) {
            const xs = ds.heading - ds.dir * (j * L2 * 0.6), y = b.axisY(xs) + rr;
            ps.set(xs + ds.dir * Math.cos(a) * L2 / 2, y + Math.sin(a) * L2 / 2, zf + 0.02);
            q.setFromAxisAngle(ZA, ds.dir * a); sc.set(L2, 0.22, 0.05);
            m4.compose(ps, q, sc); boltIM.setMatrixAt(k++, m4);
          }
        }
      } else if (c?.axis === 'x' && inAny(st.upper, c.offset)) {
        const xf = c.offset + 0.12, cy = b.axisY(c.offset);
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI * (0.06 + 0.88 * i / 8), r0 = b.R + L0 / 2;
          ps.set(xf, cy + Math.sin(a) * r0, b.z + Math.cos(a) * r0);
          q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(a - Math.PI / 2)); sc.set(0.05, L0, 0.18);
          m4.compose(ps, q, sc); boltIM.setMatrixAt(k++, m4);
        }
      }
    });
    boltIM.count = k;
    boltIM.instanceMatrix.needsUpdate = true;
  }

  function rebuildGround() {
    const c = cut || defaultCut;
    let x1 = X1, z1 = Z1;
    if (c?.axis === 'z') z1 = THREE.MathUtils.clamp(c.offset, Z0 + 0.5, Z1);
    if (c?.axis === 'x') x1 = THREE.MathUtils.clamp(c.offset, X0 + 0.5, X1);
    const key = `${S.p}|${x1}|${z1}`;
    if (key === builtKey) return;
    builtKey = key;
    const bx = [...baseBreaksX], bz = [...baseBreaksZ];
    S.bores.forEach(st => {
      for (const list of [st.head, st.bench, st.built]) for (const [a, b2] of list) bx.push(a, b2);
    });
    S.elements.forEach(el => { if (el.visible) { bx.push(el.x - el.len / 2, el.x + el.len / 2); bz.push(el.z - el.b.w / 2, el.z + el.b.w / 2); } });
    pits.forEach(pt => { if (pt.sweep && pt.shape === 'rect') { const f = win(S.p, [pt.stages[0].a, pt.stages[0].b]); bx.push(pt.sweep === 'x-' ? pt.x1 - (pt.x1 - pt.x0) * f : pt.x0 + (pt.x1 - pt.x0) * f); } });
    S.walls.forEach(w => { if (w.pt.shape === 'rect') bx.push(w.pt.x0 + (w.pt.x1 - w.pt.x0) * w.f); });
    ground.rebuild({ x0: X0, x1, z0: Z0, z1, bottom,
      xs: samples(X0, x1, NX, bx.filter(x => x > X0 && x < x1)), zs: samples(Z0, z1, NZ, bz.filter(z => z > Z0 && z < z1)) });
  }

  function applyClip() {
    const c = cut || defaultCut;
    if (!c) { clipPlane.normal.set(0, 0, -1); clipPlane.constant = 1e5; return; }
    clipPlane.normal.set(c.axis === 'x' ? -1 : 0, 0, c.axis === 'z' ? -1 : 0);
    clipPlane.constant = c.offset + 0.01;
  }

  // Máy quay ở TRONG lòng hầm thì bỏ mặt cắt: hầm kín tròn, không hở ra trời.
  const sentinel = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, -1e4, 0, 0.01, -1e4, 0, 0, -1e4, 0.01], 3)),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  sentinel.frustumCulled = false; sentinel.renderOrder = -1e6;
  const camInside = cpos => bores.some((b, bi) => {
    const st = S.bores[bi];
    if (!st) return false;
    const dz = cpos.z - b.z, dy = cpos.y - b.axisY(cpos.x);
    if (b.shape === 'box') return Math.abs(dz) < b.w / 2 && Math.abs(dy) < b.h / 2 && (inAny(st.built, cpos.x) || S.elements.some(e => e.b === b && Math.abs(cpos.x - e.x) < e.len / 2));
    return Math.hypot(dz, Math.max(0, -dy) * (b.shape === 'horseshoe' ? b.R / Math.max(1, b.hInv) : 1), dy > 0 ? dy : 0) < b.R * 1.02 && inAny(st.head, cpos.x);
  });
  let camRef = null;
  const insideLight = new THREE.AmbientLight(0xffffff, 0);
  group.add(insideLight);
  const insideCheck = () => {
    const inn = camRef && camInside(camRef.position);
    insideLight.intensity = inn ? (P.insideLight ?? 1.3) : 0;
    return inn;
  };
  sentinel.onBeforeRender = (r, sc2, camera) => { camRef = camera; if (camInside(camera.position)) { clipPlane.normal.set(0, 0, -1); clipPlane.constant = 1e5; } else applyClip(); };
  group.add(sentinel);

  // ---------- nền đất quanh mô hình: đồng bằng, đồi xa, biển (không để khối đất lơ lửng giữa trời) ----------
  if (P.world !== false) {
    const W = P.world || {};
    const plainM = soilGrain(new THREE.MeshStandardMaterial({ color: W.plain ?? 0x8db86c, roughness: 1 }), { kind: 'top' });
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), plainM);
    plain.position.y = bottom - 0.05; plain.receiveShadow = true;
    group.add(plain);
    const Rw = Math.max(L, D) / 2, H0 = Math.max(60, (Math.max(...[0, 0.25, 0.5, 0.75, 1].map(f => surf(X0 + L * f))) - bottom));
    const rnd = (i => () => { i = (i * 16807) % 2147483647; return i / 2147483647; })(P.seed ?? 7);
    const hillCol = [0x7fa66a, 0x6f9a63, 0x8aa9a8, 0x7d9aa8];
    for (let i = 0; i < (W.hills ?? 16); i++) {
      const a = Math.PI * (0.62 + 0.76 * rnd()) * (rnd() > 0.5 ? 1 : -1) + Math.PI / 2, dist = Rw * (2.4 + rnd() * 2.6);
      const x = Math.sin(a) * dist, z = -Math.abs(Math.cos(a) * dist) - Rw * 0.6;
      const h = H0 * (0.22 + rnd() * 0.5), r = h * (1.8 + rnd());
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), new THREE.MeshStandardMaterial({ color: hillCol[i % 4], roughness: 1, flatShading: true }));
      hill.position.set(x, bottom + h / 2 - 1, z); hill.rotation.y = rnd() * 3;
      group.add(hill);
    }
    for (const sea of W.sea ? [].concat(W.sea) : []) {
      const w = sea.x1 - sea.x0, d = sea.z1 - sea.z0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f8fd6, roughness: 0.25, metalness: 0.1 }));
      m.position.set((sea.x0 + sea.x1) / 2, bottom + (sea.y ?? 0.4), (sea.z0 + sea.z1) / 2); m.receiveShadow = true;
      group.add(m);
    }
  }

  // ---------- đặc trưng để camera / ánh sáng ----------
  let topY = -Infinity;
  for (let i = 0; i <= 100; i++) topY = Math.max(topY, surf(X0 + L * i / 100));
  if (waterLevel != null) topY = Math.max(topY, waterLevel);
  structures.forEach(s => { topY = Math.max(topY, s.y1 ?? -Infinity); });
  const main = bores[0];
  const mainY = main ? main.axisY(0) : (bottom / 2);
  const midY = (topY + Math.max(bottom, mainY - 40)) / 2;
  const radius = Math.max(L, D) / 2;

  const api = {
    group, radius, topY, clipPlanes, L, D, bottom, bores,
    surfaceAt: x => surf(x),
    topAt(x, z) { return stack(x, z).top; },
    bore: id => bores.find(b => b.id === id) || bores[id] || bores[0],
    driveState(id, i = 0, p = S.p) { const b = api.bore(id); return driveState(b, i, p); },
    elementState: (id, i, p = S.p) => { const b = api.bore(id); return elementState(b, b.elements[i], i, p); },
    get cut() { return cut || defaultCut; },
    setProgress(p) {
      computeState(p);
      placeAll();
      rebuildGround();
    },
    heightAt: () => topY,
    frontier(p) {
      if (!main) return new THREE.Vector3(0, midY, 0);
      if (main.method === 'immersed') {
        const els = (main.elements || []).map((e, i) => elementState(main, e, i, p));
        const cur = els.find(e => e.pontoons) || els.filter(e => e.visible).pop() || els[0];
        return new THREE.Vector3(cur.x, cur.y, cur.z);
      }
      const ds = driveState(main, 0, p);
      if (!ds) return new THREE.Vector3(0, mainY, main.z);
      return new THREE.Vector3(ds.x, ds.y, ds.z);
    },
    setCut(c) {
      insideCheck();
      const same = (c && cut && c.axis === cut.axis && c.offset === cut.offset) || (!c && !cut);
      if (same) return;
      cut = c;
      applyClip();
      placeBolts();
      rebuildGround();
    },
  };

  // giai đoạn mặc định (episode.json nên ghi đè cho đúng phương pháp)
  api.stages = P.stagesDefault || [
    { id: 'prep', label: 'Chuẩn bị', from: 0, to: 0.1 },
    { id: 'dig', label: 'Đào hầm', from: 0.1, to: 0.75 },
    { id: 'finish', label: 'Hoàn thiện', from: 0.75, to: 1 },
  ];
  const zc = main?.z ?? 0, cy = midY, R = radius;
  const r0 = main ? (main.shape === 'box' ? main.h / 2 : main.R) : 5;
  const d0 = main?.drives?.[0], dir0 = d0 ? (Math.sign(d0.to - d0.from) || 1) : 1;
  const bx0 = main?.x0 ?? X0 * 0.6, bx1 = main?.x1 ?? X1 * 0.6;
  const yA = main ? main.axisY(bx0) : mainY, yB = main ? main.axisY(bx1) : mainY;
  const xq = main ? bx0 + (bx1 - bx0) * 0.3 : 0;            // điểm cắt ngang mặc định: 30% chiều dài hầm
  const sgA = surf(bx0), sgB = surf(bx1);
  const tunLen = Math.abs(bx1 - bx0);
  const st0 = structures[0], pit0 = pits[0];
  const sc0 = st0 ? (st0.type === 'ring' ? [st0.cx, (st0.y0 + st0.y1) / 2, st0.cz] : [(st0.x0 + st0.x1) / 2, (st0.y0 + st0.y1) / 2, (st0.z0 + st0.z1) / 2])
    : pit0 ? (pit0.shape === 'circle' ? [pit0.cx, -10, pit0.cz] : [(pit0.x0 + pit0.x1) / 2, -10, (pit0.z0 + pit0.z1) / 2]) : null;
  const ssz = st0 ? (st0.type === 'ring' ? st0.rOut * 2 : Math.max(st0.x1 - st0.x0, st0.z1 - st0.z0)) : pit0 ? (pit0.shape === 'circle' ? pit0.r * 2 : Math.max(pit0.x1 - pit0.x0, pit0.z1 - pit0.z0)) : 60;
  const Lh = Math.max(L, 200);
  api.views = {
    // toàn cảnh
    hero: { preset: 'orbit', center: [0, cy, zc], radius: R * 1.7, height: R * 0.35, startDeg: 18, sweep: 18 },
    wide: { preset: 'orbit', center: [0, cy, zc], radius: R * 2.3, height: R * 0.8, startDeg: -25, sweep: 30 },
    aerial: { preset: 'orbit', center: [0, topY * 0.5, zc - D * 0.15], radius: R * 1.3, height: R * 1.5, startDeg: 35, sweep: 12 },
    side: { preset: 'orbit', center: [X0 * 0.35, cy, zc], radius: R * 1.25, height: R * 0.15, startDeg: -48, sweep: 12 },
    flank: { preset: 'orbit', center: [X1 * 0.35, cy, zc], radius: R * 1.25, height: R * 0.2, startDeg: 52, sweep: -12 },
    front: { preset: 'dolly', from: [-Lh * 0.18, mainY + r0 * 3, Lh * 0.55], to: [Lh * 0.18, mainY + r0 * 3, Lh * 0.55], target: [-Lh * 0.12, mainY, zc], targetEnd: [Lh * 0.12, mainY, zc], fov: 38 },
    low: { preset: 'orbit', center: [0, mainY, zc], radius: R * 0.9, height: 4, startDeg: 10, sweep: 14, lookUp: 0 },
    top: { preset: 'orbit', center: [0, topY, zc], radius: R * 0.4, height: R * 2.2, startDeg: 10, sweep: 20 },
    // mặt cắt
    cut: { preset: 'sectionCut', axis: 'z', cutFrom: Z1, cutTo: zc, center: [0, cy, zc], radius: R * 1.6, height: R * 0.3, startDeg: 24, sweep: 14 },
    cross: { preset: 'sectionCut', axis: 'x', cutFrom: xq + 30, cutTo: xq, center: [xq, mainY, zc], radius: Math.max(r0 * 9, 40), height: r0 * 1.5, startDeg: 68, sweep: 14 },
    crossWide: { preset: 'sectionCut', axis: 'x', cutFrom: xq + 60, cutTo: xq, center: [xq, (mainY + Math.max(sgA, sgB, mainY + 20)) / 2, zc], radius: Math.max(D * 0.6, 120), height: Math.max(D * 0.25, 40), startDeg: 60, sweep: -14 },
    // mũi đào
    mid: { preset: 'orbit', center: 'frontier', radius: Math.max(70, r0 * 22), height: r0 * 3, startDeg: 12, sweep: 10 },
    frontier: { preset: 'zoomDetail', target: 'frontier', dir: [0.25, 0.18, 1], fromDist: Math.max(60, r0 * 14), toDist: Math.max(18, r0 * 5) },
    face: { preset: 'zoomDetail', target: 'frontier', dir: [-dir0 * 0.55, 0.22, 1], fromDist: Math.max(30, r0 * 7), toDist: Math.max(12, r0 * 3.2), fovFrom: 42, fovTo: 36 },
    faceHigh: { preset: 'zoomDetail', target: 'frontier', dir: [dir0 * 0.35, 1.1, 0.8], fromDist: Math.max(40, r0 * 9), toDist: Math.max(20, r0 * 5) },
    inside: { preset: 'zoomDetail', target: 'frontier', targetOffset: [0, -r0 * 0.15, 0], dir: [-dir0, 0.04, 0.12], fromDist: Math.max(40, r0 * 9), toDist: Math.max(14, r0 * 3.5), fovFrom: 55, fovTo: 50, easing: 'inOut' },
    behind: { preset: 'zoomDetail', target: 'frontier', targetOffset: [-dir0 * r0 * 6, 0, 0], dir: [-dir0 * 0.3, 0.25, 1], fromDist: Math.max(28, r0 * 6), toDist: Math.max(16, r0 * 4) },
    // trong lòng hầm (đoạn đã đào): bay dọc ống hầm
    tunnel: { preset: 'dolly', from: [bx0 + dir0 * tunLen * 0.08, (main ? main.axisY(bx0 + dir0 * tunLen * 0.08) : mainY) + r0 * 0.1, zc + r0 * 0.25],
      to: [bx0 + dir0 * tunLen * 0.2, (main ? main.axisY(bx0 + dir0 * tunLen * 0.2) : mainY) + r0 * 0.1, zc + r0 * 0.25],
      target: [bx0 + dir0 * tunLen * 0.45, main ? main.axisY(bx0 + dir0 * tunLen * 0.45) : mainY, zc - r0 * 0.2], fov: 58, easing: 'linear' },
    // hai cửa hầm / hai đầu
    portalA: { preset: 'orbit', center: [bx0, Math.max(yA, Math.min(sgA, yA + 30)), zc], radius: Math.max(70, r0 * 16), height: r0 * 2.5, startDeg: -30, sweep: 16 },
    portalB: { preset: 'orbit', center: [bx1, Math.max(yB, Math.min(sgB, yB + 30)), zc], radius: Math.max(70, r0 * 16), height: r0 * 2.5, startDeg: 35, sweep: -16 },
    ...(sc0 ? {
      structure: { preset: 'orbit', center: sc0, radius: Math.max(60, ssz * 1.6), height: Math.max(20, ssz * 0.5), startDeg: 22, sweep: 14 },
      structureIn: { preset: 'zoomDetail', target: sc0, dir: [-0.6, 0.35, 1], fromDist: Math.max(40, ssz * 0.9), toDist: Math.max(20, ssz * 0.45) },
    } : {}),
    ...(P.views || {}),
  };
  // InstancedMesh: vùng bao chỉ tính một lần lúc tạo, các bản sao dời đi theo tiến độ sẽ bị cắt nhầm khỏi khung → tắt.
  group.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
  applyClip();
  api.setProgress(1);
  return api;
}
