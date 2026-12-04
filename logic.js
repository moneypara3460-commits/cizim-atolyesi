// Saf mantık: 3D kütüphanesi gerektirmez, Node'da test edilebilir.
// - parça varsayılanları, geri al / yinele geçmişi
// - binary STL yazıcı
// - Türkçe sesli komut çözücü (kural tabanlı, yapay zekâ kullanmaz)

import { tavaCalc, TAVA_VARSAYILAN } from './sac.js?v=20261120c';
import { saseUyeler, saseUyeTris, SASE_HAZIR } from './sase.js?v=20261204a';
import * as KS from './kesit.js?v=20261204a';

export const TYPE_LABEL = {
  box: 'Kutu',
  cylinder: 'Silindir',
  sphere: 'Küre',
  cone: 'Koni',
  tube: 'Boru',
  sketch: 'Kroki',
  mesh: 'Tek parça',
  sweep: 'Süpürme',
  loft: 'Loft',
  sheet: 'Sac',
  frame: 'Konstrüksiyon',
};

export const DEFAULTS = {
  w: 30, l: 30, h: 20, d: 30, d2: 0, di: 20, r: 0,
  x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, c: 0,
};

const fin = (v, fallback) => (typeof v === 'number' && isFinite(v) ? v : fallback);

// Parçanın yüksekliği (küre için çap)
export function heightOf(p) {
  if (p.type === 'sketch') return sketchHeight(p);
  if (p.type === 'sweep') return sweepTris(p).h;
  if (p.type === 'sheet') return sheetCalc(p).h;
  if (p.type === 'frame') return frameCalc(p).h;
  return p.type === 'sphere' ? fin(p.d, 0) : fin(p.h, 0);
}

// Yeni parça. base = ilk (taban) parça; varsayılan konumu ona göre ayarlanır.
export function newPart(id, type, op, base) {
  const p = { id, type, op, ...DEFAULTS };
  if (type === 'cone') p.h = 30;
  if (type === 'tube') { p.d = 30; p.di = 20; p.h = 20; }
  if (type === 'sweep') Object.assign(p, JSON.parse(JSON.stringify(SWEEP_DEFAULTS)));
  if (type === 'loft') Object.assign(p, LOFT_DEFAULTS);
  if (type === 'frame') Object.assign(p, FRAME_DEFAULTS);
  if (type === 'sheet') Object.assign(p, JSON.parse(JSON.stringify(SHEET_PRESETS.L)), SHEET_DEFAULTS);
  if (!base) return p;

  const bh = heightOf(base) || 40;
  const bx = fin(base.x, 0), by = fin(base.y, 0), bz = fin(base.z, 0);
  p.x = bx;
  p.z = bz;
  if (op === 'sub') {
    // delik: tabanı iki uçtan 1 mm aşsın (yüzey çakışması olmasın)
    p.d = 20; p.w = 20; p.l = 20;
    p.h = bh + 2;
    p.y = by - 1;
    if (type === 'sphere') p.y = by + bh / 2 - p.d / 2;
  } else {
    // ekleme: tabanın üstüne otursun
    p.y = by + bh;
  }
  return p;
}

// Geri al / yinele geçmişi (anlık görüntü = JSON metni)
export class History {
  constructor(limit = 100) {
    this.undoStack = [];
    this.redoStack = [];
    this.limit = limit;
  }
  push(snap) {
    if (this.undoStack.length && this.undoStack[this.undoStack.length - 1] === snap) return;
    this.undoStack.push(snap);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }
  undo(current) {
    if (!this.undoStack.length) return null;
    this.redoStack.push(current);
    return this.undoStack.pop();
  }
  redo(current) {
    if (!this.redoStack.length) return null;
    this.undoStack.push(current);
    return this.redoStack.pop();
  }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
}

// Binary STL. pos: her 9 sayı bir üçgen (x,y,z × 3). zUp: Y-yukarı -> Z-yukarı (yazıcı dilimleyicileri için)
export function toSTLBinary(pos, zUp = true) {
  const tri = Math.floor(pos.length / 9);
  const buf = new ArrayBuffer(84 + tri * 50);
  const dv = new DataView(buf);
  const header = 'Cizim Atolyesi STL (mm)';
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i));
  dv.setUint32(80, tri, true);
  const vert = (i) => (zUp ? [pos[i], -pos[i + 2], pos[i + 1]] : [pos[i], pos[i + 1], pos[i + 2]]);
  let o = 84;
  for (let t = 0; t < tri; t++) {
    const a = vert(t * 9), b = vert(t * 9 + 3), c = vert(t * 9 + 6);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const n of [nx, ny, nz]) { dv.setFloat32(o, n, true); o += 4; }
    for (const p of [a, b, c]) for (const n of p) { dv.setFloat32(o, n, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Uint8Array(buf);
}

/* ---------------- Türkçe sesli komut ---------------- */

const ONES = new Map([['sıfır', 0], ['bir', 1], ['iki', 2], ['üç', 3], ['dört', 4], ['beş', 5], ['altı', 6], ['yedi', 7], ['sekiz', 8], ['dokuz', 9]]);
const TENS = new Map([['on', 10], ['yirmi', 20], ['otuz', 30], ['kırk', 40], ['elli', 50], ['altmış', 60], ['yetmiş', 70], ['seksen', 80], ['doksan', 90]]);

// "yirmi beş" -> "25" (tek başına "bir" sayı sayılmaz: "bir silindir")
function wordsToNumbers(t) {
  const tokens = t.split(' ');
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const w = tokens[i];
    const starter = TENS.has(w) || (ONES.has(w) && w !== 'bir') || w === 'yüz';
    if (!starter) { out.push(w); i++; continue; }
    let cur = 0, started = false;
    while (i < tokens.length) {
      const k = tokens[i];
      if (k === 'yüz') cur = (cur || 1) * 100;
      else if (TENS.has(k)) cur += TENS.get(k);
      else if (ONES.has(k) && (k !== 'bir' || started)) cur += ONES.get(k);
      else break;
      started = true;
      i++;
    }
    out.push(String(cur));
  }
  return out.join(' ');
}

export function normalize(text) {
  let t = String(text).toLocaleLowerCase('tr').replace(/[!?;:]+/g, ' ');
  t = t.replace(/(\d)\s*,\s*(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim();
  t = wordsToNumbers(t);
  // birimler: her şey mm'ye çevrilir
  t = t.replace(/(\d+(?:\.\d+)?)\s*(?:santimetre|santim|cm)(?![a-zçğıöşü])/g, (_, n) => String(parseFloat(n) * 10));
  t = t.replace(/(\d+(?:\.\d+)?)\s*(?:milimetre|milim|mm)(?![a-zçğıöşü])/g, '$1');
  return t;
}

const L = 'a-zçğıöşü';
const NUM = '(\\d+(?:\\.\\d+)?)';

// "50 çapında" (sayı önde) ya da "çap 50" / "çapı 50 olan" (sayı arkada)
function grab(t, stem) {
  let m = t.match(new RegExp(`${NUM}\\s*(${stem}[${L}]*?(?:nda|nde))(?![${L}])`));
  if (m) return { v: parseFloat(m[1]), text: m[0] };
  m = t.match(new RegExp(`(${stem}[${L}]*\\s*(?:olarak\\s*|olan\\s*)?${NUM})`));
  if (m) return { v: parseFloat(m[2]), text: m[1] };
  return null;
}

const POSITIONAL = {
  box: ['w', 'l', 'h'],
  cylinder: ['d', 'h'],
  sphere: ['d'],
  tube: ['d', 'di', 'h'],
};

function parseDims(t0, type, sub) {
  let t = t0;
  const dims = {};
  const take = (stem, key) => {
    const g = grab(t, stem);
    if (!g) return;
    if (dims[key] === undefined) dims[key] = g.v;
    t = t.replace(g.text, ' ');
  };
  take('dış\\s*çap', 'd');
  take('iç\\s*çap', 'di');
  take('alt\\s*çap', 'd');
  take('üst\\s*çap', 'd2');
  take('çap', 'd');
  take('yüksek', 'h');
  take('geniş', 'w');
  take('derin', 'l');
  take('kenar', 'w');

  if (!Object.keys(dims).length) {
    const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => parseFloat(m[0]));
    const order = type === 'cone' ? (nums.length >= 3 ? ['d', 'd2', 'h'] : ['d', 'h']) : POSITIONAL[type];
    nums.slice(0, order.length).forEach((n, i) => { dims[order[i]] = n; });
  }
  if (type === 'box' && dims.w !== undefined && dims.l === undefined && sub) dims.l = dims.w;
  return dims;
}

const SET_STEMS = [
  ['dış\\s*çap', 'd'], ['iç\\s*çap', 'di'], ['üst\\s*çap', 'd2'], ['alt\\s*çap', 'd'],
  ['çap', 'd'], ['yüksek', 'h'], ['geniş', 'w'], ['derin', 'l'],
];
const SET_VERB = '(?:yap|olsun|ayarla|değiştir)';
const SHAPES = [
  ['box', /kutu|küp|dikdörtgen/],
  ['cylinder', /silindir/],
  ['sphere', /küre/],
  ['cone', /koni/],
  ['tube', /boru/],
];

// Metni komut listesine çevirir. Tanımazsa [{cmd:'unknown'}].
export function parseVoice(text) {
  const t = normalize(text);
  const tok = t.split(' ');
  const has = (w) => tok.includes(w);
  const firstNum = (t.match(/\d+(?:\.\d+)?/) || [null])[0];
  const n = firstNum === null ? null : parseFloat(firstNum);

  if (t.includes('geri al') || has('geri')) return [{ cmd: 'undo' }];
  if (t.includes('ileri al') || has('yinele') || has('tekrarla')) return [{ cmd: 'redo' }];
  if (/sığdır|ortala/.test(t)) return [{ cmd: 'fit' }];
  if (has('stl') || has('indir') || t.includes('dışa aktar')) return [{ cmd: 'export' }];
  if (has('kaydet')) return [{ cmd: 'save' }];
  if (has('sil') || has('kaldır')) return [{ cmd: 'delete' }];

  if (has('üstten')) return [{ cmd: 'view', view: 'top' }];
  if (has('önden')) return [{ cmd: 'view', view: 'front' }];
  if (has('yandan')) return [{ cmd: 'view', view: 'side' }];
  if (has('izometrik') || has('iso')) return [{ cmd: 'view', view: 'iso' }];
  if (has('aynala') || has('ayna') || has('simetri')) {
    const am = t.match(/(?:^|\s)([xz])(?:'[a-zçğıöşü]*)?(?=\s|$)/);
    return [{ cmd: 'mirror', axis: am ? am[1] : 'x' }];
  }
  if (has('kopyala') || has('çoğalt') || has('kopya')) {
    const cm = t.match(/(\d+)\s*(?:tane|adet|kez|kere)/);
    return [{ cmd: 'copy', count: cm ? parseInt(cm[1], 10) : 1 }];
  }

  if (/döndür|çevir/.test(t) && n !== null) {
    const ax = t.match(/(?:^|\s)([xyz])(?:'[a-zçğıöşü]*)?(?=\s|$)/);
    return [{ cmd: 'rotate', axis: ax ? ax[1] : 'y', deg: n }];
  }
  if (/yuvarla/.test(t) && n !== null && !/delik/.test(t)) {
    return [{ cmd: 'set', key: 'r', value: n }];
  }
  if (/(?:^|\s)pah/.test(t) && n !== null) {
    return [{ cmd: 'set', key: 'c', value: n }];
  }
  for (const [stem, key] of SET_STEMS) {
    const m = t.match(new RegExp(`${stem}[${L}]*\\s*${NUM}\\s*${SET_VERB}`));
    if (m) return [{ cmd: 'set', key, value: parseFloat(m[1]) }];
  }
  const mp = t.match(new RegExp(`(?:^|\\s)([xyz])(?:'[${L}]*)?\\s*${NUM}\\s*${SET_VERB}`));
  if (mp) return [{ cmd: 'set', key: mp[1], value: parseFloat(mp[2]) }];

  const sub = /delik|oyuk|çukur|çıkar/.test(t);
  let type = null;
  for (const [ty, re] of SHAPES) if (re.test(t)) { type = ty; break; }
  if (!type && sub) type = /kare/.test(t) ? 'box' : 'cylinder';
  if (type) {
    return [{ cmd: 'add', type, op: sub ? 'sub' : 'add', dims: parseDims(t, type, sub) }];
  }
  return [{ cmd: 'unknown' }];
}

/* ---------------- Birimler, yapışma ---------------- */

export const UNITS = { mm: 1, cm: 10, in: 25.4 };
export const toUnit = (mm, u) => mm / (UNITS[u] || 1);
export const fromUnit = (v, u) => v * (UNITS[u] || 1);
// Ekranda okunan sayı. Hesap bozulup sayı çıkmazsa (NaN, sonsuz, tanımsız) "0" değil "—" yazar: kullanıcı yanlış
// bir sıfıra güvenmesin. Sayı giriş kutusunun değeri için fmtIn kullan (orada boş kalır).
export function fmtNum(v, dec = 2) {
  if (v == null || v === '' || !isFinite(v)) return '—';
  const f = 10 ** dec;
  return String(Math.round(v * f) / f + 0);
}
// Sayı giriş kutusunun (input type=number) değeri: sayı değilse boş
export const fmtIn = (v, dec = 2) => (v == null || v === '' || !isFinite(v) ? '' : fmtNum(v, dec));
// v değerini step ızgarasına yapıştırır (step<=0 ise dokunmaz)
export function snap(v, step) {
  if (!(step > 0)) return v;
  return Math.round(Math.round(v / step) * step * 1e6) / 1e6 + 0;
}
export const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* ---------------- Kroki ---------------- */
// Kroki parçası: { type:'sketch', mode:'extrude'|'revolve', plane:'top'|'front', pts:[[u,v],...], h }
// Saklanan noktalar parça merkezine göredir:
//   üstten ekstrüzyon : u,v = (x,z) merkezden;  parça x,z = kroki sınır kutusu merkezi, y = 0
//   önden ekstrüzyon  : u merkezden, v tabandan; kalınlık h (z'de ortalanır); x = merkez, y = taban
//   döndürme          : u = eksene uzaklık, v tabandan; x = z = 0, y = taban

export function circlePts(cx, cy, r, n = 48) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}
export function rectPts(x1, y1, x2, y2) {
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
}
export function bboxPts(pts) {
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (const [u, v] of pts) {
    if (u < a) a = u; if (u > b) b = u;
    if (v < c) c = v; if (v > d) d = v;
  }
  return { minU: a, maxU: b, minV: c, maxV: d };
}
export function polyArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

// Çizimden (mutlak dünya koordinatları) parça alanları üretir. d.more = ek döngüler (delikler / ek şekiller)
export function sketchFromDraw(d) {
  const more = d.mode === 'revolve' ? [] : (d.more || []);
  const bb = bboxPts([...d.pts, ...more.flat()]);
  const cu = (bb.minU + bb.maxU) / 2, cv = (bb.minV + bb.maxV) / 2;
  const base = { type: 'sketch', mode: d.mode, plane: d.plane, h: d.mode === 'revolve' ? 0 : d.h };
  if (Array.isArray(d.cons) && d.cons.some((c) => c && c.length)) base.cons = JSON.parse(JSON.stringify(d.cons));
  const r4 = (n) => Math.round(n * 1e4) / 1e4 + 0;
  // eğrili döngülerin kontrol noktaları da aynı kaydırmayla saklanır (kroki yeniden açılınca eğri düzenlenir)
  const eg = (o, f) => {
    if (Array.isArray(d.egri) && d.egri.some(Boolean)) o.egri = d.egri.map((e) => (e ? { cp: e.cp.map(f), sm: e.sm.slice(), cons: JSON.parse(JSON.stringify(e.cons || [])) } : null));
    return o;
  };
  const withMore = (o, f) => { if (more.length) o.more = more.map((l) => l.map(f)); return eg(o, f); };
  if (d.mode === 'revolve') {
    const f = ([u, v]) => [r4(u), r4(v - bb.minV)];
    return eg({ ...base, plane: 'front', x: 0, y: r4(bb.minV), z: 0, pts: d.pts.map(f) }, f);
  }
  if (d.plane === 'top') {
    const f = ([u, v]) => [r4(u - cu), r4(v - cv)];
    return withMore({ ...base, x: r4(cu), y: 0, z: r4(cv), pts: d.pts.map(f) }, f);
  }
  const f = ([u, v]) => [r4(u - cu), r4(v - bb.minV)];
  // yan düzlem (Z-Y): u → Z, v → Y, kalınlık X boyunca (ortalı)
  if (d.plane === 'right') return withMore({ ...base, x: 0, y: r4(bb.minV), z: r4(cu), pts: d.pts.map(f) }, f);
  return withMore({ ...base, x: r4(cu), y: r4(bb.minV), z: 0, pts: d.pts.map(f) }, f);
}
// Parçadan çizime (düzenlemek için mutlak koordinatlar)
export function sketchToDraw(p) {
  const x = fin(p.x, 0), y = fin(p.y, 0), z = fin(p.z, 0);
  let f;
  if (p.mode === 'revolve') f = ([u, v]) => [u, v + y];
  else if (p.plane === 'top') f = ([u, v]) => [u + x, v + z];
  else if (p.plane === 'right') f = ([u, v]) => [u + z, v + y];
  else f = ([u, v]) => [u + x, v + y];
  const d = { mode: p.mode, plane: p.mode === 'revolve' ? 'front' : p.plane, pts: p.pts.map(f), h: fin(p.h, 20) };
  if (p.mode !== 'revolve' && p.more && p.more.length) d.more = p.more.map((l) => l.map(f));
  if (Array.isArray(p.cons)) d.cons = JSON.parse(JSON.stringify(p.cons));
  if (Array.isArray(p.egri) && p.egri.some(Boolean)) d.egri = p.egri.map((e) => (e && Array.isArray(e.cp) ? { cp: e.cp.map(f), sm: (e.sm || []).slice(), cons: JSON.parse(JSON.stringify(e.cons || [])) } : null));
  return d;
}
export function sketchHeight(p) {
  if (!p.pts || !p.pts.length) return 0;
  if (p.mode !== 'revolve' && p.plane === 'top') return fin(p.h, 0);
  const all = p.mode !== 'revolve' && p.more ? [...p.pts, ...p.more.flat()] : p.pts;
  return bboxPts(all).maxV;
}
// Nokta çokgenin içinde mi (çift-tek kuralı)
export function pointInPoly(pt, poly) {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// Döngüleri dış şekil / delik olarak ayır: iç içe derinliği çift olan dış, tek olan en yakın kapsayanın deliği
export function classifyLoops(loops) {
  const n = loops.length;
  const area = loops.map((l) => Math.abs(polyArea(l)));
  const depth = new Array(n).fill(0), parent = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    let best = -1;
    for (let j = 0; j < n; j++) {
      if (j === i || !(area[j] > area[i]) || !pointInPoly(loops[i][0], loops[j])) continue;
      depth[i]++;
      if (best < 0 || area[j] < area[best]) best = j;
    }
    parent[i] = best;
  }
  const outers = [];
  for (let i = 0; i < n; i++) if (depth[i] % 2 === 0) outers.push({ outer: loops[i], holes: [], i });
  for (let i = 0; i < n; i++) {
    if (depth[i] % 2 === 0) continue;
    const o = outers.find((q) => q.i === parent[i]);
    if (o) o.holes.push(loops[i]);
  }
  return outers.map(({ outer, holes }) => ({ outer, holes }));
}
// Döndürme profili: (yarıçap, y) noktaları, saat yönünün tersi, kapalı
export function revolveProfile(pts) {
  let prof = pts.map(([u, v]) => [Math.max(Math.abs(u), 0.05), v]);
  if (polyArea(prof) < 0) prof = prof.reverse();
  prof.push(prof[0].slice());
  return prof;
}

/* ---------------- Pah / yuvarlama ---------------- */

// Kutunun 12 kenarına pah: 6 yüzün küçülmüş köşeleri (24 nokta). x,z ortada, y 0..h
export function chamferBoxPoints(w, l, h, c) {
  const m = Math.max(0, Math.min(c, Math.min(w, l, h) / 2 - 0.01));
  const hw = w / 2, hl = l / 2;
  const P = [];
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.push([s * hw, h / 2 + a * (h / 2 - m), b * (hl - m)]);   // ±X yüzleri
      P.push([a * (hw - m), h / 2 + s * (h / 2), b * (hl - m)]); // ±Y yüzleri
      P.push([a * (hw - m), h / 2 + b * (h / 2 - m), s * hl]);   // ±Z yüzleri
    }
  }
  return P;
}
// Silindir kesiti (yarıçap, y): dönel; yuvarlama r varsa yay, yoksa c ile pah. CCW.
export function cylinderProfile(radius, h, c = 0, rr = 0, seg = 8) {
  const R = radius, H = h;
  const e = Math.max(0, Math.min(rr > 0 ? rr : c, R - 0.01, H / 2 - 0.01));
  const pts = [[0, 0]];
  if (e <= 0) {
    pts.push([R, 0], [R, H]);
  } else if (rr > 0) {
    for (let i = 0; i <= seg; i++) { // alt kenar: merkez (R-e, e), açı -90 -> 0
      const a = -Math.PI / 2 + (i / seg) * (Math.PI / 2);
      pts.push([R - e + e * Math.cos(a), e + e * Math.sin(a)]);
    }
    for (let i = 0; i <= seg; i++) { // üst kenar: merkez (R-e, H-e), açı 0 -> 90
      const a = (i / seg) * (Math.PI / 2);
      pts.push([R - e + e * Math.cos(a), H - e + e * Math.sin(a)]);
    }
  } else {
    pts.push([R - e, 0], [R, e], [R, H - e], [R - e, H]);
  }
  pts.push([0, H]);
  return pts;
}

/* ---------------- Dönme (Euler XYZ <-> kuaterniyon) ---------------- */

const D2R = Math.PI / 180;
const r4 = (n) => Math.round(n * 1e4) / 1e4 + 0;
export function eulerToQuat(rx, ry, rz) {
  const c1 = Math.cos(rx * D2R / 2), c2 = Math.cos(ry * D2R / 2), c3 = Math.cos(rz * D2R / 2);
  const s1 = Math.sin(rx * D2R / 2), s2 = Math.sin(ry * D2R / 2), s3 = Math.sin(rz * D2R / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}
export function quatMul(a, b) { // a * b ; [x,y,z,w]
  return [
    a[0] * b[3] + a[3] * b[0] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
export function quatToEulerXYZ(q) { // derece
  const [x, y, z, w] = q;
  const m11 = 1 - 2 * (y * y + z * z), m12 = 2 * (x * y - z * w), m13 = 2 * (x * z + y * w);
  const m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - x * w);
  const m32 = 2 * (y * z + x * w), m33 = 1 - 2 * (x * x + y * y);
  const ey = Math.asin(Math.max(-1, Math.min(1, m13)));
  let ex, ez;
  if (Math.abs(m13) < 0.9999999) { ex = Math.atan2(-m23, m33); ez = Math.atan2(-m12, m11); }
  else { ex = Math.atan2(m32, m22); ez = 0; }
  let e = [ex / D2R, ey / D2R, ez / D2R];
  // aynı dönmenin eşdeğer yazımı (x+180, 180-y, z+180) daha sade ise onu seç
  const wrap = (a) => { while (a > 180 + 1e-9) a -= 360; while (a < -180 - 1e-9) a += 360; return a; };
  const alt = [wrap(e[0] + 180), wrap((e[1] >= 0 ? 180 : -180) - e[1]), wrap(e[2] + 180)];
  if (Math.abs(alt[0]) + Math.abs(alt[2]) + 1e-6 < Math.abs(e[0]) + Math.abs(e[2])) e = alt;
  return e.map(r4);
}

/* ---------------- Çoğaltma: kopya, ayna, dizi ---------------- */

const clone = (p) => { const c = JSON.parse(JSON.stringify(p)); delete c.parent; delete c.joint; delete c.mates; return c; };

// ---- bağlantılar (üst / alt parça): parça.parent = üst parçanın id'si ----
// id'nin bütün alt (torun dahil) parçaları
export function descendantsOf(parts, id) {
  const out = [];
  const walk = (i) => { for (const q of parts) if (q.parent === i && !out.includes(q)) { out.push(q); walk(q.id); } };
  walk(id);
  return out;
}
// child'ı parent'a bağlamak döngü yapar mı (kendisine ya da kendi altına bağlanamaz)
export function wouldCycle(parts, childId, parentId) {
  if (childId === parentId) return true;
  return descendantsOf(parts, childId).some((q) => q.id === parentId);
}
// var olmayan üst parçaya işaret eden bağları temizle
export function cleanLinks(parts) {
  const ids = new Set(parts.map((q) => q.id));
  for (const q of parts) if (q.parent != null && (!ids.has(q.parent) || q.parent === q.id)) { delete q.parent; delete q.joint; }
}

export function duplicatePart(p, id, dx = 10, dz = 10) {
  const c = clone(p);
  c.id = id;
  c.x = fin(p.x, 0) + dx;
  c.z = fin(p.z, 0) + dz;
  if (c.name) c.name = c.name + ' kopya';
  return c;
}

// Aynalama: axis 'x' -> x = bx düzlemine göre, 'z' -> z = bz düzlemine göre
export function mirrorPart(p, id, axis, bx = 0, bz = 0) {
  const c = clone(p);
  c.id = id;
  if (axis === 'z') {
    c.z = 2 * bz - fin(p.z, 0);
    c.rx = r4(-fin(p.rx, 0)); c.ry = r4(-fin(p.ry, 0));
  } else {
    c.x = 2 * bx - fin(p.x, 0);
    c.ry = r4(-fin(p.ry, 0)); c.rz = r4(-fin(p.rz, 0));
  }
  if (p.type === 'sketch' && p.mode !== 'revolve') {
    const fx = ([u, v]) => [-u, v], fz = ([u, v]) => [u, -v];
    if (p.plane === 'right') { if (axis === 'z') { c.pts = p.pts.map(fx); if (p.more) c.more = p.more.map((l) => l.map(fx)); } }   // yan kroki: u = Z, kalınlık X
    else if (axis === 'x') { c.pts = p.pts.map(fx); if (p.more) c.more = p.more.map((l) => l.map(fx)); }
    else if (p.plane === 'top') { c.pts = p.pts.map(fz); if (p.more) c.more = p.more.map((l) => l.map(fz)); }
  }
  if (c.name) c.name = c.name + ' ayna';
  return c;
}

// Doğrusal dizi: n kopya (orijinal hariç), k. kopya k*(dx,dy,dz) kadar ötede
export function linearArray(p, startId, n, dx, dy, dz) {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const c = clone(p);
    c.id = startId + k - 1;
    c.x = r4(fin(p.x, 0) + k * dx);
    c.y = r4(fin(p.y, 0) + k * dy);
    c.z = r4(fin(p.z, 0) + k * dz);
    if (c.name) c.name = c.name + ' ' + (k + 1);
    out.push(c);
  }
  return out;
}

// Dairesel dizi: Y ekseni etrafında (cx,cz) merkezli; count = orijinal dahil toplam adet
export function circularArray(p, startId, count, cx, cz, totalDeg = 360) {
  const out = [];
  if (count < 2) return out;
  const step = totalDeg >= 360 ? totalDeg / count : totalDeg / (count - 1);
  const q0 = eulerToQuat(fin(p.rx, 0), fin(p.ry, 0), fin(p.rz, 0));
  for (let k = 1; k < count; k++) {
    const th = k * step * D2R;
    const dx = fin(p.x, 0) - cx, dz = fin(p.z, 0) - cz;
    const c = clone(p);
    c.id = startId + k - 1;
    c.x = r4(cx + dx * Math.cos(th) + dz * Math.sin(th));
    c.z = r4(cz - dx * Math.sin(th) + dz * Math.cos(th));
    const qy = eulerToQuat(0, k * step, 0);
    const [rx, ry, rz] = quatToEulerXYZ(quatMul(qy, q0));
    c.rx = rx; c.ry = ry; c.rz = rz;
    if (c.name) c.name = c.name + ' ' + (k + 1);
    out.push(c);
  }
  return out;
}

/* ---------------- Görünüm ---------------- */

export const VIEW_DIRS = {
  top: [0, 1, 0.0001], front: [0, 0, 1], side: [1, 0, 0], iso: [1, 0.8, 1],
};
// Kesit düzlemi (THREE.Plane: normal·p + constant >= 0 olan taraf kalır)
export function sectionPlane(axis, pos, flip = false) {
  const e = axis === 'x' ? [1, 0, 0] : axis === 'z' ? [0, 0, 1] : [0, 1, 0];
  return flip
    ? { normal: e, constant: -pos }
    : { normal: e.map((v) => (v === 0 ? 0 : -v)), constant: pos };
}
// Ortografik taklidi: fov değişince aynı görüntü boyutu için mesafe çarpanı
export function fovDistance(dist, fromDeg, toDeg) {
  return dist * Math.tan(fromDeg * D2R / 2) / Math.tan(toDeg * D2R / 2);
}

/* ---------------- Yay, yuvarlak köşeli dikdörtgen ---------------- */

// A'dan M üzerinden B'ye giden 3 noktalı yay; A hariç, B dahil noktalar döner
export function arcPoints(a, m, b, segDeg = 6) {
  const [ax, ay] = a, [bx, by] = m, [cx, cy] = b;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) return [b.slice()];
  const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const a0 = Math.atan2(ay - uy, ax - ux), am = Math.atan2(by - uy, bx - ux), a1 = Math.atan2(cy - uy, cx - ux);
  const TAU = Math.PI * 2;
  const norm = (t) => { while (t < 0) t += TAU; while (t >= TAU) t -= TAU; return t; };
  const ccw = norm(a1 - a0), mid = norm(am - a0);
  const sweep = mid <= ccw ? ccw : ccw - TAU;
  const r = Math.hypot(ax - ux, ay - uy);
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / (segDeg * Math.PI / 180)));
  const out = [];
  for (let i = 1; i < n; i++) {
    const t = a0 + (sweep * i) / n;
    out.push([ux + r * Math.cos(t), uy + r * Math.sin(t)]);
  }
  out.push(b.slice());
  return out;
}

// Köşeleri yarıçap r ile yuvarlatılmış dikdörtgen (r = kısa kenarın yarısı ise hap/oval)
export function roundedRectPts(x1, y1, x2, y2, r, seg = 8) {
  const minx = Math.min(x1, x2), maxx = Math.max(x1, x2), miny = Math.min(y1, y2), maxy = Math.max(y1, y2);
  const rr = Math.min(Math.max(r, 0), (maxx - minx) / 2, (maxy - miny) / 2);
  if (rr < 1e-6) return rectPts(minx, miny, maxx, maxy);
  const out = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= seg; i++) {
      const t = a0 + (i / seg) * (Math.PI / 2);
      out.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
    }
  };
  corner(minx + rr, miny + rr, Math.PI);
  corner(maxx - rr, miny + rr, Math.PI * 1.5);
  corner(maxx - rr, maxy - rr, 0);
  corner(minx + rr, maxy - rr, Math.PI / 2);
  return out;
}

/* ---------------- Teknik resim: ölçek, yerleşim, PDF ---------------- */

// standart ölçekler (kağıt / gerçek): 10:1 ... 1:1000
export const NICE_SCALES = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
export function pickScale(raw) {
  for (const s of NICE_SCALES) if (s <= raw) return s;
  return NICE_SCALES[NICE_SCALES.length - 1];
}
export function scaleLabel(s) {
  return s >= 1 ? Math.round(s) + ':1' : '1:' + Math.round(1 / s);
}

// A4 yatay (297 x 210 mm). W = X boyu, H = Y (yükseklik), D = Z boyu (mm, gerçek ölçü).
// Üçüncü açı: ön görünüş sol üstte, sağdakini sağ yan, altta üst görünüş, sağ altta izometrik.
export function sheetLayout(W, H, D) {
  const SW = 297, SH = 210, M = 10, TB = 22, DM = 14, GAP = 26;
  const area = { x: M, y: M + 7, w: SW - 2 * M, h: SH - 2 * M - TB - 7 }; // üstte görünüş adları için 7 mm
  W = Math.max(W, 0.001); H = Math.max(H, 0.001); D = Math.max(D, 0.001);
  const raw = Math.min((area.w - DM - GAP) / (W + D), (area.h - GAP) / (H + D));
  const scale = pickScale(raw);
  const x1 = area.x + DM, y1 = area.y;
  const front = { x: x1, y: y1, w: W * scale, h: H * scale };
  const side = { x: x1 + front.w + GAP, y: y1, w: D * scale, h: H * scale };
  const top = { x: x1, y: y1 + front.h + GAP, w: W * scale, h: D * scale };
  const ix = side.x, iy = top.y;
  const iso = { x: ix, y: iy, w: Math.max(area.x + area.w - ix, 10), h: Math.max(area.y + area.h - iy, 10) };
  return { sheet: { w: SW, h: SH }, area, scale, front, side, top, iso, titleBlock: { x: M, y: SH - M - TB, w: SW - 2 * M, h: TB } };
}

// Tek bir JPEG'i A4 yatay (842 x 595 pt) sayfaya yerleştiren en küçük PDF.
export function jpegToPdf(jpeg, wPx, hPx) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let len = 0;
  const push = (b) => { const u = typeof b === 'string' ? enc.encode(b) : b; chunks.push(u); len += u.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); push(body); push('\nendobj\n'); };
  const PW = 842, PH = 595;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push('\nendstream\nendobj\n');
  const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  let x = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/* ---------------- Parametrik kroki: kısıtlar ve çözücü ---------------- */
// Kısıt biçimleri ve çözücü kisit.js içinde (en küçük hareketli sönümlü Gauss-Newton).
export { CONS_EQ, CONS_LABEL, consError, consResid, consValid, consVerts, solveCons, freedom, fixConsAfterRemove } from './kisit.js?v=20261120d';

/* ---------------- Süpürme (sweep) ve Loft ---------------- */

export const SWEEP_DEFAULTS = {
  prof: 'circle', path: 'arc', d: 10, di: 6, w: 10, l: 6,
  br: 40, ang: 90, s0: 20, s1: 20,                 // dirsek: eğri yarıçapı, açı, başlangıç / bitiş düz boyu
  hr: 20, pitch: 15, turns: 4,                     // helis (yay / vida): sarım yarıçapı, adım, sarım sayısı
  pts: [[0, 0, 0], [0, 60, 0], [60, 60, 0], [60, 60, 40]], // çok noktalı yol (köşeler br ile yuvarlanır)
};
export const LOFT_DEFAULTS = { ls0: 'rect', ls1: 'circle', w: 40, l: 40, d: 40, w2: 20, l2: 20, d2: 20, h: 40, ox: 0, oz: 0, tw: 0 };

const v3sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const v3mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const v3dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const v3cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const v3len = (a) => Math.hypot(a[0], a[1], a[2]);
const v3norm = (a) => { const l = v3len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Üç boyutlu çokgen yolun köşelerini yarıçap R ile yuvarlar (köşe başına düzlemsel yay)
export function filletPath(pts, R, segDeg = 8) {
  const out = [pts[0].slice()];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], p = pts[i], b = pts[i + 1];
    const la = v3len(v3sub(a, p)), lb = v3len(v3sub(b, p));
    if (la < 1e-9 || lb < 1e-9 || !(R > 0)) { out.push(p.slice()); continue; }
    const u = v3norm(v3sub(a, p)), v = v3norm(v3sub(b, p));
    const th = Math.acos(Math.max(-1, Math.min(1, v3dot(u, v))));
    if (th > Math.PI - 0.01 || th < 0.01) { out.push(p.slice()); continue; }
    const half = Math.tan(th / 2);
    const t = Math.min(R / half, 0.45 * Math.min(la, lb));
    const rad = t * half;
    const A = v3add(p, v3mul(u, t));
    const C = v3add(p, v3mul(v3norm(v3add(u, v)), rad / Math.sin(th / 2)));
    const dA = v3mul(v3sub(A, C), 1 / rad);
    const B = v3add(p, v3mul(v, t));
    const dB = v3mul(v3sub(B, C), 1 / rad);
    const sw = Math.acos(Math.max(-1, Math.min(1, v3dot(dA, dB))));
    const w = v3norm(v3sub(dB, v3mul(dA, v3dot(dA, dB))));
    const k = Math.max(2, Math.ceil(sw / (segDeg * D2R)));
    for (let j = 0; j <= k; j++) {
      const ang = sw * j / k;
      out.push(v3add(C, v3mul(v3add(v3mul(dA, Math.cos(ang)), v3mul(w, Math.sin(ang))), rad)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

// Dirsek: +Y yönünde başlar, +X tarafına açı kadar kıvrılır; başta s0, sonda s1 düz boy
export function arcPath(br, angDeg, s0 = 0, s1 = 0, segDeg = 5) {
  const out = [[0, 0, 0]];
  const a = Math.max(angDeg, 0.1) * D2R, k = Math.max(2, Math.ceil(Math.max(angDeg, 0.1) / segDeg));
  if (s0 > 1e-9) out.push([0, s0, 0]);
  for (let j = 0; j <= k; j++) {
    const t = a * j / k;
    const q = [br - br * Math.cos(t), s0 + br * Math.sin(t), 0];
    if (j === 0 && s0 > 1e-9) continue;
    out.push(q);
  }
  if (s1 > 1e-9) { const e = out[out.length - 1]; out.push([e[0] + Math.sin(a) * s1, e[1] + Math.cos(a) * s1, 0]); }
  return out;
}
// Helis: Y ekseni etrafında, adım = bir turda yükselme
export function helixPath(hr, pitch, turns, segDeg = 10) {
  const k = Math.max(4, Math.ceil(turns * 360 / segDeg)), out = [];
  for (let j = 0; j <= k; j++) {
    const t = turns * Math.PI * 2 * j / k;
    out.push([hr * Math.cos(t), pitch * t / (Math.PI * 2), hr * Math.sin(t)]);
  }
  return out;
}

function profileOf(p) {
  const pos = (v, d) => (isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  const circle = (r, n = 32) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]);
  if (p.prof === 'rect') { const hw = pos(p.w, 10) / 2, hl = pos(p.l, 6) / 2; return { outer: [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]], inner: null, rad: Math.hypot(hw, hl) }; }
  if (p.prof === 'tube') {
    const d = pos(p.d, 10), di = Math.min(pos(p.di, 6), d * 0.95);
    return { outer: circle(d / 2), inner: circle(di / 2), rad: d / 2 };
  }
  return { outer: circle(pos(p.d, 10) / 2), inner: null, rad: pos(p.d, 10) / 2 };
}
export function sweepPath(p) {
  const prof = profileOf(p), num = (v, d) => (isFinite(Number(v)) ? Number(v) : d);
  if (p.path === 'helix') return helixPath(Math.max(num(p.hr, 20), prof.rad * 1.01), num(p.pitch, 15), Math.max(num(p.turns, 4), 0.05));
  if (p.path === 'poly' && Array.isArray(p.pts) && p.pts.length >= 2) return filletPath(p.pts.map((q) => [num(q[0], 0), num(q[1], 0), num(q[2], 0)]), Math.max(num(p.br, 0), 0));
  return arcPath(Math.max(num(p.br, 40), prof.rad * 1.05), num(p.ang, 90), Math.max(num(p.s0, 0), 0), Math.max(num(p.s1, 0), 0));
}

// İşaretli hacim (içe dönük ağda negatif)
export function signedVolume(pos) {
  let vol = 0;
  for (let o = 0; o + 8 < pos.length; o += 9) {
    vol += (pos[o] * (pos[o + 4] * pos[o + 8] - pos[o + 5] * pos[o + 7]) - pos[o + 1] * (pos[o + 3] * pos[o + 8] - pos[o + 5] * pos[o + 6]) + pos[o + 2] * (pos[o + 3] * pos[o + 7] - pos[o + 4] * pos[o + 6])) / 6;
  }
  return vol;
}
// Yerel çerçevede (alt orta nokta yerine kutunun tam ortası) ortala; { pos, h, size }
function centerTris(P) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const pos = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { pos[i] = P[i] - c[0]; pos[i + 1] = P[i + 1] - c[1]; pos[i + 2] = P[i + 2] - c[2]; }
  return { pos, h: Math.max(mx[1] - mn[1], 0.001), size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], min: mn, max: mx };   // min/max: ortalamadan önceki kutu
}

const tmemo = new Map();
function memo(key, fn) {
  if (tmemo.has(key)) return tmemo.get(key);
  const r = fn();
  if (tmemo.size > 24) tmemo.delete(tmemo.keys().next().value);
  tmemo.set(key, r);
  return r;
}

// Süpürme: profili yol boyunca (dönmeyen çerçeveyle) sürer. Dönüş: { pos (üçgenler, dışa dönük), h, size }
export function sweepTris(p) {
  const key = JSON.stringify(['sw', p.prof, p.path, p.d, p.di, p.w, p.l, p.br, p.ang, p.s0, p.s1, p.hr, p.pitch, p.turns, p.pts]);
  return memo(key, () => {
    const path = sweepPath(p), prof = profileOf(p), n = path.length;
    const T = path.map((q, i) => v3norm(v3sub(path[Math.min(i + 1, n - 1)], path[Math.max(i - 1, 0)])));
    const ref = Math.abs(T[0][1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
    let N = v3norm(v3sub(ref, v3mul(T[0], v3dot(ref, T[0]))));
    const frames = [];
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const ax = v3cross(T[i - 1], T[i]), s = v3len(ax);
        if (s > 1e-9) {
          const k = v3norm(ax), c = v3dot(T[i - 1], T[i]);
          N = v3add(v3add(v3mul(N, c), v3mul(v3cross(k, N), s)), v3mul(k, v3dot(k, N) * (1 - c)));
        }
        N = v3norm(v3sub(N, v3mul(T[i], v3dot(N, T[i]))));
      }
      frames.push({ N: N.slice(), B: v3cross(T[i], N) });
    }
    const ring = (loop, i) => loop.map(([u, v]) => v3add(path[i], v3add(v3mul(frames[i].N, u), v3mul(frames[i].B, v))));
    const P = [];
    const tri = (a, b, c) => P.push(...a, ...b, ...c);
    const band = (loop, flip) => {
      let r0 = ring(loop, 0);
      for (let i = 1; i < n; i++) {
        const r1 = ring(loop, i), m = loop.length;
        for (let j = 0; j < m; j++) {
          const j2 = (j + 1) % m, a = r0[j], b = r0[j2], c = r1[j2], d = r1[j];
          if (flip) { tri(a, c, b); tri(a, d, c); } else { tri(a, b, c); tri(a, c, d); }
        }
        r0 = r1;
      }
    };
    band(prof.outer, false);
    if (prof.inner) band(prof.inner, true);
    for (const end of [0, 1]) {
      const i = end ? n - 1 : 0, ro = ring(prof.outer, i), m = ro.length;
      if (prof.inner) {
        const ri = ring(prof.inner, i);
        for (let j = 0; j < m; j++) {
          const j2 = (j + 1) % m;
          if (end) { tri(ro[j], ro[j2], ri[j2]); tri(ro[j], ri[j2], ri[j]); } else { tri(ro[j], ri[j2], ro[j2]); tri(ro[j], ri[j], ri[j2]); }
        }
      } else {
        const c = path[i];
        for (let j = 0; j < m; j++) { const j2 = (j + 1) % m; if (end) tri(c, ro[j], ro[j2]); else tri(c, ro[j2], ro[j]); }
      }
    }
    const arr = new Float32Array(P);
    return centerTris(arr);
  });
}

// Loft: alt şekilden üst şekle (daire / dikdörtgen), merkez kaydırma ve burulma
export function loftTris(p) {
  const key = JSON.stringify(['lf', p.ls0, p.ls1, p.w, p.l, p.d, p.w2, p.l2, p.d2, p.h, p.ox, p.oz, p.tw]);
  return memo(key, () => {
    const num = (v, d) => (isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
    const sh = (kind, a, b, c) => (kind === 'circle' ? { kind, r: num(c, 20) / 2 } : { kind: 'rect', hx: num(a, 20) / 2, hz: num(b, 20) / 2 });
    const s0 = sh(p.ls0, p.w, p.l, p.d), s1 = sh(p.ls1, p.w2, p.l2, p.d2);
    const h = num(p.h, 20), ox = Number(p.ox) || 0, oz = Number(p.oz) || 0, tw = (Number(p.tw) || 0) * D2R;
    const angs = [];
    const N0 = 48;
    for (let i = 0; i < N0; i++) angs.push(i / N0 * Math.PI * 2);
    for (const s of [s0, s1]) if (s.kind === 'rect') { const c = Math.atan2(s.hz, s.hx); angs.push(c, Math.PI - c, Math.PI + c, Math.PI * 2 - c); }
    angs.sort((a, b) => a - b);
    const A = angs.filter((a, i) => i === 0 || a - angs[i - 1] > 1e-6);
    const at = (s, a) => {
      if (s.kind === 'circle') return [s.r * Math.cos(a), s.r * Math.sin(a)];
      const t = Math.min(s.hx / Math.max(Math.abs(Math.cos(a)), 1e-12), s.hz / Math.max(Math.abs(Math.sin(a)), 1e-12));
      return [t * Math.cos(a), t * Math.sin(a)];
    };
    const r0 = A.map((a) => { const q = at(s0, a); return [q[0], 0, q[1]]; });
    const r1 = A.map((a) => {
      const q = at(s1, a), c = Math.cos(tw), s = Math.sin(tw);
      return [q[0] * c - q[1] * s + ox, h, q[0] * s + q[1] * c + oz];
    });
    const P = [], m = A.length;
    const tri = (a, b, c) => P.push(...a, ...b, ...c);
    const c0 = [0, 0, 0], c1 = [ox, h, oz];
    for (let j = 0; j < m; j++) {
      const j2 = (j + 1) % m;
      tri(r0[j], r0[j2], r1[j2]); tri(r0[j], r1[j2], r1[j]);
      tri(c0, r0[j2], r0[j]);
      tri(c1, r1[j], r1[j2]);
    }
    let arr = new Float32Array(P);
    if (signedVolume(arr) < 0) { // dışa dönük olsun
      for (let o = 0; o < arr.length; o += 9) for (let k = 0; k < 3; k++) { const t = arr[o + 3 + k]; arr[o + 3 + k] = arr[o + 6 + k]; arr[o + 6 + k] = t; }
    }
    return centerTris(arr);
  });
}

/* ---------------- Kaynak konstrüksiyon (profil iskelet) ---------------- */
// Standart profiller (mm): kind 'rect' = kutu profil (w × h × t), 'round' = boru (dış çap w, et kalınlığı t)
export const PROFILES = {
  k20: { name: 'Kutu 20×20×1,5', kind: 'rect', w: 20, h: 20, t: 1.5 },
  k30: { name: 'Kutu 30×30×2', kind: 'rect', w: 30, h: 30, t: 2 },
  k40: { name: 'Kutu 40×40×2', kind: 'rect', w: 40, h: 40, t: 2 },
  k50: { name: 'Kutu 50×50×3', kind: 'rect', w: 50, h: 50, t: 3 },
  k80: { name: 'Kutu 80×80×3', kind: 'rect', w: 80, h: 80, t: 3 },
  d4020: { name: 'Dikdörtgen 40×20×2', kind: 'rect', w: 40, h: 20, t: 2 },
  d6040: { name: 'Dikdörtgen 60×40×3', kind: 'rect', w: 60, h: 40, t: 3 },
  b21: { name: 'Boru Ø21,3×2', kind: 'round', w: 21.3, h: 21.3, t: 2 },
  b27: { name: 'Boru Ø26,9×2', kind: 'round', w: 26.9, h: 26.9, t: 2 },
  b34: { name: 'Boru Ø33,7×2,6', kind: 'round', w: 33.7, h: 33.7, t: 2.6 },
  b42: { name: 'Boru Ø42,4×2,6', kind: 'round', w: 42.4, h: 42.4, t: 2.6 },
  b48: { name: 'Boru Ø48,3×3', kind: 'round', w: 48.3, h: 48.3, t: 3 },
  // açık profiller (yalnız çizerek kurulan şasede). A: standart tablodaki kesit alanı (kök yarıçapları dahil), mm² = kg/m ÷ 0,00785.
  // Köşebent EN 10056-1 (kg/m: 30×3 1,36; 40×4 2,42; 50×5 3,77; 60×6 5,42; 80×8 9,66 — europanels, Voss, Macsteel tabloları);
  // UPN DIN 1026-1 / EN 10279 (projectmaterials, ArcelorMittal); IPE EN 10365 (projectmaterials, British Steel, wermac).
  l30: { name: 'Köşebent L30×30×3', kind: 'L', w: 30, h: 30, t: 3, A: 1.36 / 0.00785 },
  l40: { name: 'Köşebent L40×40×4', kind: 'L', w: 40, h: 40, t: 4, A: 2.42 / 0.00785 },
  l50: { name: 'Köşebent L50×50×5', kind: 'L', w: 50, h: 50, t: 5, A: 3.77 / 0.00785 },
  l60: { name: 'Köşebent L60×60×6', kind: 'L', w: 60, h: 60, t: 6, A: 5.42 / 0.00785 },
  l80: { name: 'Köşebent L80×80×8', kind: 'L', w: 80, h: 80, t: 8, A: 9.66 / 0.00785 },
  upn80: { name: 'UPN 80', kind: 'U', w: 45, h: 80, tw: 6, tf: 8, t: 6, A: 8.64 / 0.00785 },
  upn100: { name: 'UPN 100', kind: 'U', w: 50, h: 100, tw: 6, tf: 8.5, t: 6, A: 10.6 / 0.00785 },
  upn120: { name: 'UPN 120', kind: 'U', w: 55, h: 120, tw: 7, tf: 9, t: 7, A: 13.4 / 0.00785 },
  upn140: { name: 'UPN 140', kind: 'U', w: 60, h: 140, tw: 7, tf: 10, t: 7, A: 16.0 / 0.00785 },
  upn160: { name: 'UPN 160', kind: 'U', w: 65, h: 160, tw: 7.5, tf: 10.5, t: 7.5, A: 18.8 / 0.00785 },
  ipe80: { name: 'IPE 80', kind: 'I', w: 46, h: 80, tw: 3.8, tf: 5.2, t: 3.8, A: 6.0 / 0.00785 },
  ipe100: { name: 'IPE 100', kind: 'I', w: 55, h: 100, tw: 4.1, tf: 5.7, t: 4.1, A: 8.1 / 0.00785 },
  ipe120: { name: 'IPE 120', kind: 'I', w: 64, h: 120, tw: 4.4, tf: 6.3, t: 4.4, A: 10.4 / 0.00785 },
  ipe140: { name: 'IPE 140', kind: 'I', w: 73, h: 140, tw: 4.7, tf: 6.9, t: 4.7, A: 12.9 / 0.00785 },
  ipe160: { name: 'IPE 160', kind: 'I', w: 82, h: 160, tw: 5, tf: 7.4, t: 5, A: 15.8 / 0.00785 },
  lama30: { name: 'Lama 30×5', kind: 'flat', w: 30, h: 5, t: 5 },
  lama40: { name: 'Lama 40×5', kind: 'flat', w: 40, h: 5, t: 5 },
  lama50: { name: 'Lama 50×6', kind: 'flat', w: 50, h: 6, t: 6 },
  lama60: { name: 'Lama 60×8', kind: 'flat', w: 60, h: 8, t: 8 },
};
export const acikProfil = (pr) => KS.ACIK.has(pr && pr.kind);
export const FRAME_DEFAULTS = { fr: 'table', pf: 'k40', fw: 1200, fd: 700, fh: 750, fs: 150, fn: 3, fj: 'butt' };
// gönye yapılabilir mi: kare / yuvarlak profil ve pano ya da kutu çerçeve
export const miterOK = (p) => { const pr = PROFILES[p.pf] || PROFILES.k40; return (p.fr === 'rect' || p.fr === 'box' || p.fr === 'serbest') && !KS.ACIK.has(pr.kind) && (pr.kind === 'round' || pr.w === pr.h); };
// profil kesit alanı (mm²)
export function profileArea(pr) {
  if (pr.A > 0) return pr.A;
  if (pr.kind === 'flat') return pr.w * pr.h;
  if (KS.ACIK.has(pr.kind)) return KS.konturAlani(KS.kesitKontur(pr));
  if (pr.kind === 'round') { const r = pr.w / 2, ri = Math.max(r - pr.t, 0); return Math.PI * (r * r - ri * ri); }
  return pr.w * pr.h - Math.max(pr.w - 2 * pr.t, 0) * Math.max(pr.h - 2 * pr.t, 0);
}
// iskelet elemanları: { a, b (yerel, y yukarı, taban ortası orijin), u (kesitin w yönü), w, h, role }
export function frameMembers(p) {
  const pr = PROFILES[p.pf] || PROFILES.k40;
  if (p.fr === 'serbest') {   // serbest çizim (sase.js): çizgiler profile döner, köşeler kendiliğinden kesilir
    const S = saseUyeler(p.dg && p.dg.length ? p : { ...SASE_HAZIR.masa, fj: p.fj, fb: p.fb }, pr, PROFILES);
    return { members: S.members, W: S.W, D: S.D, H: S.H, pr, uyarilar: S.uyarilar };
  }
  const num = (v, d) => (isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  const lx = pr.w, lz = pr.h;                                 // ayağın X ve Z yönündeki kesiti
  const W = Math.max(num(p.fw, 1000), 2 * lx + 1), D = Math.max(num(p.fd, 600), 2 * lz + 1), H = Math.max(num(p.fh, 700), 2 * pr.w + 1);
  const out = [];
  const leg = (x, z) => out.push({ a: [x, 0, z], b: [x, H, z], u: [1, 0, 0], w: lx, h: lz, role: 'Dikme' });
  const ring = (y, role) => {                                // ayaklar arasında dört kuşak, merkez yüksekliği y
    for (const s of [-1, 1]) out.push({ a: [-(W / 2 - lx), y, s * (D / 2 - lz / 2)], b: [W / 2 - lx, y, s * (D / 2 - lz / 2)], u: [0, 0, 1], w: lz, h: pr.w, role: 'Kuşak (en)' });
    for (const s of [-1, 1]) out.push({ a: [s * (W / 2 - lx / 2), y, -(D / 2 - lz)], b: [s * (W / 2 - lx / 2), y, D / 2 - lz], u: [1, 0, 0], w: lx, h: pr.w, role: 'Kuşak (derinlik)' });
  };
  const rh = pr.w;
  if (p.fj === 'miter' && miterOK(p)) {
    // gönye: köşelerde 45° kesim. miter = { ax: kesitte gönye ekseni (0 = u, 1 = v), sign: dışa bakan yön }
    const s = pr.w, M = (o) => out.push(o);
    if (p.fr === 'rect') {
      for (const sg of [-1, 1]) M({ a: [sg * (W / 2 - s / 2), s / 2, 0], b: [sg * (W / 2 - s / 2), H - s / 2, 0], u: [1, 0, 0], w: s, h: s, role: 'Dikme', miter: { ax: 0, sign: sg } });
      // yatay: u = +Z, v = d × u = −Y → yukarısı v'nin eksisi
      M({ a: [-(W / 2 - s / 2), s / 2, 0], b: [W / 2 - s / 2, s / 2, 0], u: [0, 0, 1], w: s, h: s, role: 'Yatay', miter: { ax: 1, sign: 1 } });
      M({ a: [-(W / 2 - s / 2), H - s / 2, 0], b: [W / 2 - s / 2, H - s / 2, 0], u: [0, 0, 1], w: s, h: s, role: 'Yatay', miter: { ax: 1, sign: -1 } });
      return { members: out, W, D: s, H, pr };
    }
    for (const y of [s / 2, H - s / 2]) {
      const role = y < H / 2 ? 'Alt kuşak' : 'Üst kuşak';
      for (const sz of [-1, 1]) M({ a: [-(W / 2 - s / 2), y, sz * (D / 2 - s / 2)], b: [W / 2 - s / 2, y, sz * (D / 2 - s / 2)], u: [0, 0, 1], w: s, h: s, role: role + ' (en)', miter: { ax: 0, sign: sz } });
      for (const sx of [-1, 1]) M({ a: [sx * (W / 2 - s / 2), y, -(D / 2 - s / 2)], b: [sx * (W / 2 - s / 2), y, D / 2 - s / 2], u: [1, 0, 0], w: s, h: s, role: role + ' (derinlik)', miter: { ax: 0, sign: sx } });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M({ a: [sx * (W / 2 - s / 2), s, sz * (D / 2 - s / 2)], b: [sx * (W / 2 - s / 2), H - s, sz * (D / 2 - s / 2)], u: [1, 0, 0], w: s, h: s, role: 'Dikme' });
    return { members: out, W, D, H, pr };
  }
  if (p.fr === 'rect') {
    for (const s of [-1, 1]) out.push({ a: [s * (W / 2 - lx / 2), 0, 0], b: [s * (W / 2 - lx / 2), H, 0], u: [1, 0, 0], w: lx, h: lz, role: 'Dikme' });
    for (const y of [rh / 2, H - rh / 2]) out.push({ a: [-(W / 2 - lx), y, 0], b: [W / 2 - lx, y, 0], u: [0, 0, 1], w: lz, h: pr.w, role: 'Yatay' });
    return { members: out, W, D: lz, H, pr };
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(sx * (W / 2 - lx / 2), sz * (D / 2 - lz / 2));
  if (p.fr === 'box') { ring(rh / 2, 'Alt kuşak'); ring(H - rh / 2, 'Üst kuşak'); }
  else if (p.fr === 'shelf') {
    const n = Math.max(2, Math.min(12, Math.round(num(p.fn, 3))));
    for (let k = 0; k < n; k++) ring(rh / 2 + (H - rh) * k / (n - 1), 'Raf');
  } else {
    ring(H - rh / 2, 'Üst kuşak');
    const fs = Number(p.fs) || 0;
    if (fs > rh / 2 && fs < H - 1.5 * rh) ring(fs, 'Alt kuşak');
  }
  return { members: out, W, D, H, pr };
}
function memberTris(m, pr) {
  if (m.capA !== undefined || m.capB !== undefined) {   // serbest şase: düzlemle kesilmiş uçlar
    const arr = new Float32Array(saseUyeTris(m, pr));
    if (signedVolume(arr) < 0) for (let o = 0; o < arr.length; o += 9) for (let k = 0; k < 3; k++) { const t = arr[o + 3 + k]; arr[o + 3 + k] = arr[o + 6 + k]; arr[o + 6 + k] = t; }
    return arr;
  }
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const d = v3norm(sub3(m.b, m.a));
  const u = v3norm(v3sub(m.u, v3mul(d, v3dot(m.u, d)))), v = v3cross(d, u);
  let outer, inner;
  if (pr.kind === 'round') {
    const n = 28, r = pr.w / 2, ri = Math.max(r - pr.t, 0.01);
    outer = Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]);
    inner = outer.map(([x, y]) => [x * ri / r, y * ri / r]);
  } else {
    const a = m.w / 2, b = m.h / 2, ai = Math.max(a - pr.t, 0.01), bi = Math.max(b - pr.t, 0.01);
    outer = [[-a, -b], [a, -b], [a, b], [-a, b]];
    inner = [[-ai, -bi], [ai, -bi], [ai, bi], [-ai, bi]];
  }
  // gönyede uç, kesitteki konuma göre ileri / geri kayar (45°: kayma = dışa doğru uzaklık)
  const sh = (q) => (m.miter ? m.miter.sign * q[m.miter.ax] : 0);
  const atA = (q) => v3add(m.a, v3add(v3mul(d, -sh(q)), v3add(v3mul(u, q[0]), v3mul(v, q[1]))));
  const atB = (q) => v3add(m.b, v3add(v3mul(d, sh(q)), v3add(v3mul(u, q[0]), v3mul(v, q[1]))));
  if (KS.ACIK.has(pr.kind)) {   // açık kesit (L, U, I, lama): dolu kontur
    let arr = new Float32Array(KS.acikCubukTris(pr, atA, atB));
    if (signedVolume(arr) < 0) for (let o = 0; o < arr.length; o += 9) for (let k = 0; k < 3; k++) { const t = arr[o + 3 + k]; arr[o + 3 + k] = arr[o + 6 + k]; arr[o + 6 + k] = t; }
    return arr;
  }
  const P = [];
  const tri = (a, b, c) => P.push(...a, ...b, ...c);
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const o0 = atA(outer[i]), o1 = atA(outer[j]), O0 = atB(outer[i]), O1 = atB(outer[j]);
    const i0 = atA(inner[i]), i1 = atA(inner[j]), I0 = atB(inner[i]), I1 = atB(inner[j]);
    tri(o0, o1, O1); tri(o0, O1, O0);          // dış yüz
    tri(i0, I1, i1); tri(i0, I0, I1);          // iç yüz (ters)
    tri(o0, i1, o1); tri(o0, i0, i1);          // alt halka
    tri(O0, O1, I1); tri(O0, I1, I0);          // üst halka
  }
  let arr = new Float32Array(P);
  if (signedVolume(arr) < 0) for (let o = 0; o < arr.length; o += 9) for (let k = 0; k < 3; k++) { const t = arr[o + 3 + k]; arr[o + 3 + k] = arr[o + 6 + k]; arr[o + 6 + k] = t; }
  return arr;
}
// { pos (ortalanmış üçgenler), h, members, cut:[{ role, len, qty }], totalLen (mm), kg (çelik) }
export function frameCalc(p) {
  const key = JSON.stringify(['fr', p.fr, p.pf, p.fw, p.fd, p.fh, p.fs, p.fn, p.fj, p.fr === 'serbest' ? [p.dg, p.ck, p.fb] : 0]);
  return memo(key, () => {
    const F = frameMembers(p);
    const parts = F.members.map((m) => memberTris(m, m.pr || F.pr));
    const len = parts.reduce((s, a) => s + a.length, 0);
    const all = new Float32Array(len);
    let o = 0;
    for (const a of parts) { all.set(a, o); o += a.length; }
    for (let i = 1; i < all.length; i += 3) all[i] -= F.H / 2;           // y: 0..H -> -H/2..H/2 (x, z zaten ortada)
    const groups = new Map();
    let totalLen = 0, axisLen = 0, kgSum = 0;
    for (const m of F.members) {
      const Lc = m.Lc != null ? m.Lc : Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1], m.b[2] - m.a[2]);
      const L = m.L != null ? m.L : m.miter ? Lc + (m.miter.ax === 0 ? m.w : m.h) : Lc;     // gönyede uzun kenar boyu
      totalLen += L; axisLen += Lc;
      const cut = m.kesim ? m.kesim : m.miter ? '45°/45°' : '90°', mpr = m.pr || F.pr;
      const k = mpr.name + '|' + m.role.replace(/ \(.*\)$/, '') + '|' + Math.round(L * 10) / 10 + '|' + cut;
      const g = groups.get(k) || { role: m.role.replace(/ \(.*\)$/, ''), len: Math.round(L * 10) / 10, qty: 0, cut, pr: mpr };
      g.qty++; groups.set(k, g);
      kgSum += profileArea(mpr) * Lc * 7.85e-6;
    }
    const kg = kgSum;
    return { pos: all, h: F.H, members: F.members, cut: [...groups.values()].sort((a, b) => b.len - a.len), totalLen, kg, pr: F.pr, W: F.W, D: F.D, uyarilar: F.uyarilar || [] };
  });
}

/* ---------------- Sac metal ---------------- */
// Parça: { type:'sheet', st (kalınlık), sr (iç büküm yarıçapı), sw (derinlik / genişlik), sk (K faktörü), sa0 (başlangıç yönü °),
//          seg: [{ L }, { a, L }, ...] }  L = kenarın DIŞ ölçüsü (sanal keskin köşeye kadar), a = büküm açısı ° (+ sola / yukarı, − sağa)
export const SHEET_DEFAULTS = { st: 2, sr: 2, sw: 50, sk: 0.44, flat: false };
export const SHEET_PRESETS = {
  L: { sh: 'L', sa0: 0, seg: [{ L: 40 }, { a: 90, L: 40 }] },
  U: { sh: 'U', sa0: -90, seg: [{ L: 30 }, { a: 90, L: 60 }, { a: 90, L: 30 }] },
  Z: { sh: 'Z', sa0: 0, seg: [{ L: 25 }, { a: 90, L: 50 }, { a: -90, L: 25 }] },
  hat: { sh: 'hat', sa0: 0, seg: [{ L: 20 }, { a: 90, L: 30 }, { a: -90, L: 40 }, { a: -90, L: 30 }, { a: 90, L: 20 }] },
  C: { sh: 'C', sa0: 0, seg: [{ L: 12 }, { a: -90, L: 30 }, { a: -90, L: 60 }, { a: -90, L: 30 }, { a: -90, L: 12 }] },
  tava: TAVA_VARSAYILAN, // flanşlı tava / kutu (sac.js)
};
// Hesap: { ok, err, flatL, W, T, bends:[{ pos (açınımda büküm ortası), a, ba }], straights, poly (kesit), h, size }
export function sheetCalc(p) {
  if (p.sm === 'tava') return memo(JSON.stringify(['tava', p.st, p.sr, p.sk, p.ta, p.tb, p.tq, p.fl, p.kk, p.kg, p.ko]), () => tavaCalc(p));
  const key = JSON.stringify(['sh', p.st, p.sr, p.sw, p.sk, p.sa0, p.seg]);
  return memo(key, () => {
    const num = (v, d) => (isFinite(Number(v)) ? Number(v) : d);
    const T = Math.max(num(p.st, 2), 0.05), R = Math.max(num(p.sr, 0), 0), W = Math.max(num(p.sw, 50), 0.1);
    const K = Math.min(Math.max(num(p.sk, 0.44), 0), 1);
    const seg = Array.isArray(p.seg) && p.seg.length ? p.seg : [{ L: 40 }];
    let err = '';
    const ang = seg.map((s, i) => (i === 0 ? 0 : Math.max(-179, Math.min(179, num(s.a, 90)))));
    const sb = ang.map((a) => (R + T) * Math.tan(Math.abs(a) * D2R / 2)); // dış geri çekilme (outside setback)
    const straights = seg.map((s, i) => {
      const L = Math.max(num(s.L, 10), 0.01);
      const f = L - (i > 0 ? sb[i] : 0) - (i + 1 < seg.length ? sb[i + 1] : 0);
      if (f < -1e-9 && !err) err = (i + 1) + '. kenar, büküm payından kısa (en az ' + fmtNum((i > 0 ? sb[i] : 0) + (i + 1 < seg.length ? sb[i + 1] : 0), 2) + ' mm olmalı)';
      return Math.max(f, 0);
    });
    const bends = [];
    let pos = 0;
    for (let i = 0; i < seg.length; i++) {
      pos += straights[i];
      if (i + 1 < seg.length) {
        const a = ang[i + 1], ba = Math.abs(a) * D2R * (R + K * T);
        bends.push({ pos: pos + ba / 2, a, ba });
        pos += ba;
      }
    }
    // orta hat: düzler + yaylar (yarıçap R + T/2), sonra ±T/2 kaydırılmış iki yüz
    const rm = R + T / 2;
    let h = num(p.sa0, 0) * D2R, x = 0, y = 0;
    const mid = [[x, y, h]];
    // segs: düz kısımların orta hat başlangıcı / yönü / boyu ve açınımdaki başlangıcı (delikleri açınıma aktarmak için)
    const segs = [];
    let s0 = 0;
    for (let i = 0; i < seg.length; i++) {
      segs.push({ tur: 'duz', x, y, h, L: straights[i], s0 });
      s0 += straights[i] + (i + 1 < seg.length ? Math.abs(ang[i + 1]) * D2R * (R + K * T) : 0);
      x += Math.cos(h) * straights[i]; y += Math.sin(h) * straights[i]; mid.push([x, y, h]);
      if (i + 1 < seg.length) {
        const a = ang[i + 1] * D2R, sgn = a >= 0 ? 1 : -1;
        const cx = x - Math.sin(h) * rm * sgn, cy = y + Math.cos(h) * rm * sgn; // yay merkezi (dönüş yönündeki tarafta)
        const n = Math.max(2, Math.ceil(Math.abs(a) / (8 * D2R)));
        for (let k = 1; k <= n; k++) {
          const hh = h + a * k / n;
          mid.push([cx + Math.sin(hh) * rm * sgn, cy - Math.cos(hh) * rm * sgn, hh]);
        }
        h += a; x = mid[mid.length - 1][0]; y = mid[mid.length - 1][1];
      }
    }
    const left = mid.map(([px, py, hh]) => [px - Math.sin(hh) * T / 2, py + Math.cos(hh) * T / 2]);
    const right = mid.map(([px, py, hh]) => [px + Math.sin(hh) * T / 2, py - Math.cos(hh) * T / 2]);
    const clean = (arr) => arr.filter((q, i) => i === 0 || Math.hypot(q[0] - arr[i - 1][0], q[1] - arr[i - 1][1]) > 1e-9);
    const poly = [...clean(left), ...clean(right).reverse()];
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
    const size = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), W];
    return { ok: !err, err, flatL: pos, W, T, R, K, bends, straights, segs, poly, h: Math.max(size[1], 0.001), size };
  });
}
// Açınım DXF çizgileri (mm): dış kontur + büküm çizgileri
export function sheetFlatLines(c) {
  if (c.tava) return { outline: c.flat.outline, bendLines: c.flat.bendLines };
  const L = c.flatL, W = c.W;
  return {
    outline: [[0, 0, L, 0], [L, 0, L, W], [L, W, 0, W], [0, W, 0, 0]],
    bendLines: c.bends.map((b) => [b.pos, 0, b.pos, W]),
  };
}

/* ---------------- Hesap: hacim, ağırlık, parça listesi, DXF ---------------- */

// Yoğunluklar g/cm³ (yaklaşık, tipik değerler)
// Yaklaşık, tipik değerler. rho g/cm³, E GPa, sy = akma (metal / plastik) ya da eğilmede kırılma (ahşap, MOR) MPa, A = kopma uzaması %
export const MATERIALS = [
  { id: 'celik', name: 'Çelik (S235)', rho: 7.85, E: 210, sy: 235, A: 26, kind: 'metal', rb: 1 },
  { id: 'paslanmaz', name: 'Paslanmaz (304)', rho: 8.0, E: 193, sy: 215, A: 40, kind: 'metal', rb: 1 },
  { id: 'aluminyum', name: 'Alüminyum (5052)', rho: 2.68, E: 70, sy: 193, A: 12, kind: 'metal', rb: 1.5 },
  { id: 'al6061', name: 'Alüminyum (6061-T6)', rho: 2.70, E: 69, sy: 276, A: 8, kind: 'metal', rb: 3 },
  { id: 'pirinc', name: 'Pirinç', rho: 8.5, E: 100, sy: 250, A: 20, kind: 'metal', rb: 1 },
  { id: 'bakir', name: 'Bakır', rho: 8.96, E: 117, sy: 70, A: 35, kind: 'metal', rb: 0.5 },
  { id: 'titanyum', name: 'Titanyum (Gr2)', rho: 4.51, E: 105, sy: 275, A: 20, kind: 'metal', rb: 2.5 },
  { id: 'pla', name: 'PLA', rho: 1.24, E: 3.5, sy: 50, A: 6, kind: 'plastic' },
  { id: 'abs', name: 'ABS', rho: 1.04, E: 2.2, sy: 40, A: 25, kind: 'plastic' },
  { id: 'petg', name: 'PETG', rho: 1.27, E: 2.1, sy: 50, A: 30, kind: 'plastic' },
  { id: 'naylon', name: 'Naylon', rho: 1.14, E: 2.7, sy: 70, A: 50, kind: 'plastic' },
  { id: 'cam', name: 'Ahşap (çam)', rho: 0.50, E: 10, sy: 75, kind: 'wood' },
  { id: 'ahsap', name: 'Ahşap (meşe)', rho: 0.75, E: 12, sy: 95, kind: 'wood' },
  { id: 'kayin', name: 'Ahşap (kayın)', rho: 0.72, E: 14, sy: 110, kind: 'wood' },
  { id: 'kontrplak', name: 'Kontrplak', rho: 0.60, E: 8, sy: 45, kind: 'wood' },
  { id: 'mdf', name: 'MDF', rho: 0.75, E: 3.5, sy: 30, kind: 'wood' },
];
export const matById = (id) => MATERIALS.find((m) => m.id === id) || MATERIALS[0];

/* ---------------- Dayanım: büküm sınırı, kiriş hesabı ---------------- */
// En küçük güvenli iç büküm yarıçapı (mm), T = kalınlık ya da çubuk / boru çapı.
// Metal / plastik: R = T·(50/A − 1) (sac bükmede yaygın kural, A = kopma uzaması %).
// Ahşap: dış lifteki uzama kırılma uzamasını (MOR / E) geçmemeli: R = T·(1/(2ε) − 1/2). Buharla ve çelik bantla bükmede ~10 kat daha dar olabilir.
export function minBendRadius(mat, T) {
  if (!(T > 0)) return { R: 0, ratio: 0 };
  if (mat.kind === 'wood') {
    const eps = mat.sy / (mat.E * 1000);
    const ratio = 1 / (2 * eps) - 0.5;
    return { R: T * ratio, ratio, steam: T * Math.max(ratio / 12, 2.5), eps };
  }
  const ratio = mat.rb !== undefined ? mat.rb : Math.max(50 / Math.max(mat.A || 1, 1) - 1, 0);
  return { R: T * ratio, ratio };
}
// Boru / çubuk bükme: merkez hattı yarıçapı (CLR) en az; D = dış çap (dikdörtgende büküm düzlemindeki boyut)
export function minTubeCLR(mat, D) {
  if (mat.kind === 'wood') { const r = minBendRadius(mat, D); return { R: r.R + D / 2, steam: r.steam + D / 2 }; }
  const k = Math.max(1.5, mat.rb !== undefined ? mat.rb + 1 : 50 / Math.max(mat.A || 1, 1));
  return { R: k * D, mandrel: 1.5 * D };
}
// Kesit özellikleri: I (mm⁴) eğilme ekseni yatay, c = tarafsız eksenden en uzak lif (mm), A (mm²)
export function sectionProps(sec) {
  if (sec.kind === 'poly') {   // açık profil konturu: P (kesit düzleminde), g = yükün kesitteki yönü (birim, eğilme bu yönde)
    const P = sec.P; let A = 0, Sx = 0, Sy = 0, Ixx = 0, Iyy = 0, Ixy = 0;
    for (let i = 0; i < P.length; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length], k = x0 * y1 - x1 * y0;
      A += k / 2; Sx += (x0 + x1) * k / 6; Sy += (y0 + y1) * k / 6;
      Iyy += (x0 * x0 + x0 * x1 + x1 * x1) * k / 12; Ixx += (y0 * y0 + y0 * y1 + y1 * y1) * k / 12; Ixy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * k / 24;
    }
    const s = A < 0 ? -1 : 1; A *= s; Sx *= s; Sy *= s; Ixx *= s; Iyy *= s; Ixy *= s;
    const cx = Sx / A, cy = Sy / A, a = Iyy - A * cx * cx, b = Ixx - A * cy * cy, c = Ixy - A * cx * cy;   // ∫x², ∫y², ∫xy (ağırlık merkezinde)
    const g = sec.g || [0, 1], gl = Math.hypot(g[0], g[1]) || 1, gx = g[0] / gl, gy = g[1] / gl;
    const I = gx * gx * a + 2 * gx * gy * c + gy * gy * b;
    const cmax = Math.max(...P.map(([x, y]) => Math.abs(gx * (x - cx) + gy * (y - cy))));
    const Imin = (a + b) / 2 - Math.sqrt(((a - b) / 2) ** 2 + c * c);
    return { I, c: cmax, A, Imin };
  }
  if (sec.kind === 'round') {
    const D = sec.d, d = sec.t ? Math.max(D - 2 * sec.t, 0) : 0;
    return { I: Math.PI * (D ** 4 - d ** 4) / 64, c: D / 2, A: Math.PI * (D * D - d * d) / 4 };
  }
  const b = sec.b, h = sec.h, t = sec.t || 0;
  const bi = t ? Math.max(b - 2 * t, 0) : 0, hi = t ? Math.max(h - 2 * t, 0) : 0;
  return { I: (b * h ** 3 - bi * hi ** 3) / 12, c: h / 2, A: b * h - bi * hi };
}
// Kiriş: L (mm), kesit, malzeme, F = toplam yük (N). support: 'simple' (iki uçtan) | 'cant' (tek uçtan ankastre)
// load: 'point' (ortada / uçta tekil) | 'udl' (yayılı). Dönüş: σ (MPa), δ (mm), sf, Fmax (güvenlik katsayısı 2 ile N)
export function beamCheck(L, sec, mat, F, support = 'simple', load = 'point') {
  const { I, c } = sectionProps(sec);
  const E = mat.E * 1000;                      // MPa = N/mm²
  let M, delta;
  if (support === 'cant') {
    if (load === 'udl') { M = F * L / 2; delta = F * L ** 3 / (8 * E * I); }
    else { M = F * L; delta = F * L ** 3 / (3 * E * I); }
  } else if (load === 'udl') { M = F * L / 8; delta = 5 * F * L ** 3 / (384 * E * I); }
  else { M = F * L / 4; delta = F * L ** 3 / (48 * E * I); }
  const sigma = M * c / I;
  const sf = sigma > 0 ? mat.sy / sigma : Infinity;
  const Fmax = F > 0 ? F * sf / 2 : 0;
  return { sigma, delta, sf, Fmax, I, c, ratio: L > 0 ? delta / L : 0 };
}
// Euler burkulması (eksenel basınç altındaki dikme), K = 1 (iki ucu mafsallı) — Pcr N
export function eulerBuckling(L, sec, mat, K = 1) {
  const sp = sectionProps(sec), I = sp.Imin != null ? sp.Imin : sp.I;   // açık profilde zayıf eksen
  return Math.PI ** 2 * mat.E * 1000 * I / ((K * L) ** 2);
}
// Değerlendirme: { level: 'ok' | 'warn' | 'bad', text }
export function judge(sf, deflRatio) {
  if (!(sf >= 1)) return { level: 'bad', text: 'Dayanmaz: kalıcı eğilir / kırılır' };
  if (sf < 2 || deflRatio > 1 / 100) return { level: 'warn', text: sf < 2 ? 'Sınırda: güvenlik payı az' : 'Dayanır ama çok esner' };
  if (deflRatio > 1 / 250) return { level: 'warn', text: 'Dayanır, gözle görülür esner' };
  return { level: 'ok', text: 'Güvenli' };
}

// Kapalı üçgen ağından hacim (mm³), yüzey alanı (mm²) ve ağırlık merkezi. pos: 9 sayı = 1 üçgen.
// Dönüş: { volume, area, centroid:[x,y,z] | null }
export function meshProps(pos) {
  const nTri = Math.floor(pos.length / 9);
  let vol = 0, area = 0, cx = 0, cy = 0, cz = 0;
  for (let t = 0; t < nTri; t++) {
    const o = t * 9;
    const ax = pos[o], ay = pos[o + 1], az = pos[o + 2];
    const bx = pos[o + 3], by = pos[o + 4], bz = pos[o + 5];
    const qx = pos[o + 6], qy = pos[o + 7], qz = pos[o + 8];
    const v = (ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx)) / 6;
    vol += v;
    cx += v * (ax + bx + qx) / 4; cy += v * (ay + by + qy) / 4; cz += v * (az + bz + qz) / 4;
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = qx - ax, wy = qy - ay, wz = qz - az;
    area += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
  }
  const sg = vol < 0 ? -1 : 1; // ters dönük ağ da doğru hacim versin
  const V = vol * sg;
  return { volume: V, area, centroid: V > 1e-9 ? [cx * sg / V, cy * sg / V, cz * sg / V] : null };
}
// hacim mm³, yoğunluk g/cm³ -> gram
export const massGrams = (volumeMm3, rho) => volumeMm3 / 1000 * rho;

// Parça listesi (BOM). Dönüş: satırlar (ilk satır başlık). fmt(mm) = uzunluk metni (sayı, birim yok)
export function bomRows(parts, fmt = (v) => String(Math.round(v * 100) / 100)) {
  const f = (v) => fmt(Number(v) || 0);
  const dims = (p) => partDims(p, fmt);
  const rows = [['No', 'Ad', 'Tür', 'İşlem', 'Ölçü', 'X', 'Y (alt)', 'Z', 'Gizli']];
  parts.forEach((p, i) => {
    rows.push([i + 1, p.name || '', TYPE_LABEL[p.type] || p.type, i > 0 && p.op === 'sub' ? 'Oyuk' : 'Birleştir', dims(p), f(p.x), f(p.y), f(p.z), p.hidden ? 'evet' : '']);
  });
  return rows;
}
// parçanın ölçü yazısı (parça listesi, teknik resim)
export function partDims(p, fmt = (v) => String(Math.round(v * 100) / 100)) {
  const f = (v) => fmt(Number(v) || 0);
  switch (p.type) {
    case 'box': return f(p.w) + ' × ' + f(p.l) + ' × ' + f(p.h);
    case 'cylinder': return 'Ø' + f(p.d) + ' × ' + f(p.h);
    case 'sphere': return 'Ø' + f(p.d);
    case 'cone': return 'Ø' + f(p.d) + ' / Ø' + f(p.d2) + ' × ' + f(p.h);
    case 'tube': return 'Ø' + f(p.d) + ' / iç Ø' + f(p.di) + ' × ' + f(p.h);
    case 'sketch': return 'kalınlık ' + f(p.h);
    case 'frame': { const c = frameCalc(p); return (PROFILES[p.pf] || {}).name + ' · ' + c.members.length + ' parça · toplam ' + f(c.totalLen) + ' · ' + (Math.round(c.kg * 100) / 100) + ' kg'; }
    case 'sheet': { const c = sheetCalc(p); return 'sac ' + f(c.T) + ' · açınım ' + f(c.flatL) + ' × ' + f(c.W) + ' · ' + c.bends.length + ' büküm'; }
    default: return p.type === 'mesh' ? 'tek parça (h ' + f(p.h) + ')' : '';
  }
}
// Excel (Türkçe) için: ; ayracı, tırnaklama, UTF-8 BOM
export function csvFromRows(rows) {
  const q = (v) => {
    const t = String(v);
    return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n') + '\r\n';
}

// Basit DXF (R12, ASCII). layers: [{ name, color, linetype:'CONTINUOUS'|'HIDDEN'|'CENTER', lines:[[x1,y1,x2,y2],...] }]
export function dxfFromLayers(layers) {
  const n = (v) => (Math.round(v * 10000) / 10000).toString();
  const o = [];
  const g = (code, val) => { o.push(String(code), String(val)); };
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 3);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0);
  g(0, 'LTYPE'); g(2, 'HIDDEN'); g(70, 0); g(3, 'Hidden'); g(72, 65); g(73, 2); g(40, 6); g(49, 4); g(49, -2);
  g(0, 'LTYPE'); g(2, 'CENTER'); g(70, 0); g(3, 'Center'); g(72, 65); g(73, 4); g(40, 14); g(49, 8); g(49, -2); g(49, 1); g(49, -2);
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, layers.length);
  for (const L of layers) { g(0, 'LAYER'); g(2, L.name); g(70, 0); g(62, L.color || 7); g(6, L.linetype || 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const L of layers) {
    for (const l of L.lines) {
      g(0, 'LINE'); g(8, L.name);
      g(10, n(l[0])); g(20, n(l[1])); g(30, 0); g(11, n(l[2])); g(21, n(l[3])); g(31, 0);
    }
    for (const c of L.circles || []) { g(0, 'CIRCLE'); g(8, L.name); g(10, n(c[0])); g(20, n(c[1])); g(30, 0); g(40, n(c[2])); }
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return o.join('\r\n') + '\r\n';
}

/* ---------------- Tek parça (pişirilmiş ağ) ---------------- */

// Üçgen listesini (konum: Float32 x3, normal: Float32 x3 ya da null) tek metne paketler: "n|base64".
// Konum 4 bayt, normal 1 bayt (−127..127) tutulur.
export function packMesh(pos, nor) {
  const n = Math.floor(pos.length / 3);
  const bytes = new Uint8Array(n * 12 + n * 3);
  bytes.set(new Uint8Array(pos.buffer, pos.byteOffset, n * 12), 0);
  const nb = new Int8Array(bytes.buffer, n * 12, n * 3);
  if (nor) for (let i = 0; i < n * 3; i++) nb[i] = Math.max(-127, Math.min(127, Math.round(nor[i] * 127)));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return n + '|' + btoa(bin) + (nor ? '' : '|0');
}
// packMesh'in tersi: { pos: Float32Array, nor: Float32Array | null }; bozuk metinde null
export function unpackMesh(str) {
  try {
    const [ns, b64, flag] = String(str).split('|');
    const n = parseInt(ns, 10);
    if (!(n > 0) || n % 3 !== 0) return null;
    const bin = atob(b64);
    if (bin.length !== n * 15) return null;
    const buf = new ArrayBuffer(bin.length);
    const u = new Uint8Array(buf);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const pos = new Float32Array(buf, 0, n * 3);
    let nor = null;
    if (flag !== '0') {
      const nb = new Int8Array(buf, n * 12, n * 3);
      nor = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) nor[i] = nb[i] / 127;
    }
    return { pos, nor };
  } catch (e) { return null; }
}

/* ---------------- Teknik resim: gizli çizgi, delik ölçüsü, kesit yerleşimi ---------------- */

// Bakan gözün yönü (modelden göze doğru) — ön / yan / üst görünüş
export const VIEW_TO_VIEWER = { front: [0, 0, 1], side: [1, 0, 0], top: [0, 1, 0] };

// Model (dünya) noktasını kağıt mm'sine çevirir. bb = { min:[x,y,z], max:[x,y,z] }, box = görünüşün kağıttaki kutusu
export function sheetProject(view, p, bb, box, s) {
  if (view === 'front') return [box.x + (p[0] - bb.min[0]) * s, box.y + (bb.max[1] - p[1]) * s];
  if (view === 'side') return [box.x + (bb.max[2] - p[2]) * s, box.y + (bb.max[1] - p[1]) * s];
  return [box.x + (p[0] - bb.min[0]) * s, box.y + (p[2] - bb.min[2]) * s]; // üst: ekranın üstü = -Z
}

// THREE'nin 'XYZ' Euler sırasıyla (R = Rx·Ry·Rz) derece cinsinden döndürme
export function rotXYZ(v, rx = 0, ry = 0, rz = 0) {
  let [x, y, z] = v;
  const c = (d) => Math.cos(d * D2R), n = (d) => Math.sin(d * D2R);
  if (rz) { const a = x * c(rz) - y * n(rz), b = x * n(rz) + y * c(rz); x = a; y = b; }
  if (ry) { const a = x * c(ry) + z * n(ry), b = -x * n(ry) + z * c(ry); x = a; z = b; }
  if (rx) { const a = y * c(rx) - z * n(rx), b = y * n(rx) + z * c(rx); y = a; z = b; }
  return [x, y, z];
}
// vektör bir dünya eksenine paralelse 'x' | 'y' | 'z', değilse null
export function axisKey(v, tol = 1e-3) {
  const l = Math.hypot(v[0], v[1], v[2]);
  if (!(l > 1e-9)) return null;
  const a = v.map((q) => Math.abs(q) / l);
  if (a[0] > 1 - tol) return 'x';
  if (a[1] > 1 - tol) return 'y';
  if (a[2] > 1 - tol) return 'z';
  return null;
}

// Eksene paralel yuvarlak / kare delikler (oyuk olan silindir ve kutular).
// Dönüş: { id, kind:'round'|'rect', axis, c:[x,y,z] (orta nokta), d (yuvarlak), ext:[ex,ey,ez] (kare), len }
export function holeList(parts) {
  const out = [];
  const num = (v, d = 0) => (isFinite(Number(v)) ? Number(v) : d);
  parts.forEach((p, i) => {
    if (i === 0 || p.hidden || p.op !== 'sub') return;
    if (p.type !== 'cylinder' && p.type !== 'box') return;
    const rx = num(p.rx), ry = num(p.ry), rz = num(p.rz);
    const ax = rotXYZ([0, 1, 0], rx, ry, rz);
    const key = axisKey(ax);
    if (!key) return;
    const h = Math.max(num(p.h, 1), 0.01);
    const c = [num(p.x) + ax[0] * h / 2, num(p.y) + ax[1] * h / 2, num(p.z) + ax[2] * h / 2];
    if (p.type === 'cylinder') {
      out.push({ id: p.id, kind: 'round', axis: key, c, d: Math.max(num(p.d, 1), 0.01), len: h });
      return;
    }
    const u = rotXYZ([Math.max(num(p.w, 1), 0.01), 0, 0], rx, ry, rz), v = rotXYZ([0, 0, Math.max(num(p.l, 1), 0.01)], rx, ry, rz);
    if (!axisKey(u) || !axisKey(v)) return; // kendi ekseni etrafında eğik kare delik: etiketleme yok
    out.push({ id: p.id, kind: 'rect', axis: key, c, ext: [0, 1, 2].map((k) => Math.abs(u[k]) + Math.abs(v[k])), len: h });
  });
  return out;
}

// Üçgen listesinden (düz Float32Array, 9 sayı = 1 üçgen) belirli bir bakış yönü için çizgi adayları:
// keskin kenarlar (yüzler arası açı > creaseDeg) + siluet kenarları (biri göze bakan, diğeri bakmayan yüz).
// dir: modelden göze doğru birim vektör. Dönüş: [[x1,y1,z1,x2,y2,z2], ...]
export function viewEdges(pos, dir, creaseDeg = 35) {
  const nTri = Math.floor(pos.length / 9);
  const q = 1000;
  const ids = new Map(), V = [];
  const vid = (x, y, z) => {
    const k = Math.round(x * q) + ',' + Math.round(y * q) + ',' + Math.round(z * q);
    let id = ids.get(k);
    if (id === undefined) { id = V.length; ids.set(k, id); V.push([x, y, z]); }
    return id;
  };
  const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
  const cosC = Math.cos(creaseDeg * D2R);
  const edges = new Map();
  const N = [];
  for (let t = 0; t < nTri; t++) {
    const o = t * 9;
    const a = vid(pos[o], pos[o + 1], pos[o + 2]), b = vid(pos[o + 3], pos[o + 4], pos[o + 5]), c = vid(pos[o + 6], pos[o + 7], pos[o + 8]);
    if (a === b || b === c || a === c) continue;
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (!(nl > 1e-12)) continue;
    const fi = N.length;
    N.push([nx / nl, ny / nl, nz / nl]);
    for (const [e0, e1] of [[a, b], [b, c], [c, a]]) {
      const k = e0 < e1 ? e0 + '_' + e1 : e1 + '_' + e0;
      let e = edges.get(k);
      if (!e) { e = { a: Math.min(e0, e1), b: Math.max(e0, e1), f: [] }; edges.set(k, e); }
      e.f.push(fi);
    }
  }
  const out = [];
  const eps = 1e-6;
  const keep = (n1, n2) => {
    if (n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2] < cosC) return true;
    const s1 = n1[0] * d[0] + n1[1] * d[1] + n1[2] * d[2], s2 = n2[0] * d[0] + n2[1] * d[1] + n2[2] * d[2];
    // siluet: biri öne, öbürü arkaya bakar; ya da biri bakışa tam paralel (yuvarlatılmış köşenin düz duvara
    // birleştiği yer gibi) ve öbürü öne bakar — yoksa bu kenar hiç çizilmez
    const z1 = Math.abs(s1) <= 1e-4, z2 = Math.abs(s2) <= 1e-4;
    return (s1 > eps && s2 < -eps) || (s1 < -eps && s2 > eps) || (z1 && s2 > 1e-4) || (z2 && s1 > 1e-4);
  };
  const single = [];
  for (const e of edges.values()) {
    if (e.f.length < 2) { single.push(e); continue; }
    const draw = e.f.length > 2 || keep(N[e.f[0]], N[e.f[1]]);
    if (draw) out.push([...V[e.a], ...V[e.b]]);
  }
  // T-birleşimi: boolean sonucu bir yüzün kenarı komşu yüzde birkaç parçaya bölünmüş olabilir (ortak köşe yok).
  // Tek yüzlü kenarlar aynı doğru üzerinde üst üste binen tek yüzlü kenarlarla eşlenir; örtüşen kısım aynı kuralla çizilir.
  if (single.length > 1 && single.length <= 6000) {
    const tol = 2 / q;
    const L = single.map((e) => {
      const A = V[e.a], B = V[e.b], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(u[0], u[1], u[2]);
      return { A, l, u: [u[0] / l, u[1] / l, u[2] / l], n: N[e.f[0]] };
    });
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        const dot = a.u[0] * b.u[0] + a.u[1] * b.u[1] + a.u[2] * b.u[2];
        if (Math.abs(dot) < 1 - 1e-6) continue;
        const w = [b.A[0] - a.A[0], b.A[1] - a.A[1], b.A[2] - a.A[2]];
        const t0 = w[0] * a.u[0] + w[1] * a.u[1] + w[2] * a.u[2];
        const px = w[0] - t0 * a.u[0], py = w[1] - t0 * a.u[1], pz = w[2] - t0 * a.u[2];
        if (px * px + py * py + pz * pz > tol * tol) continue;
        const t1 = t0 + dot * b.l;
        const lo = Math.max(0, Math.min(t0, t1)), hi = Math.min(a.l, Math.max(t0, t1));
        if (hi - lo <= tol || !keep(a.n, b.n)) continue;
        out.push([a.A[0] + a.u[0] * lo, a.A[1] + a.u[1] * lo, a.A[2] + a.u[2] * lo, a.A[0] + a.u[0] * hi, a.A[1] + a.u[1] * hi, a.A[2] + a.u[2] * hi]);
      }
    }
  }
  return out;
}

// Teknik resim çizgilerini temizler (kağıt koordinatı, [x1,y1,x2,y2]):
// - aynı doğru üzerinde üst üste binen parçalar birleşir (ön ve arka kenar aynı yere düşünce kesik çizgiler
//   farklı fazda üst üste çizilip düz çizgi gibi görünmesin);
// - görünen çizginin üstüne düşen gizli çizgi parçası atılır (görünen çizgi öncelikli).
// Dönüş: { vis, hid } birleştirilmiş parçalar.
export function cleanViewLines(vis, hid, tol = 0.1) {
  const AT = 0.004;   // yön toleransı (rad)
  const groups = [], buckets = new Map();
  const bk = (a, c) => a + '|' + c;
  const add = (s, kind) => {
    const dx = s[2] - s[0], dy = s[3] - s[1], len = Math.hypot(dx, dy);
    if (!(len > 1e-6)) return;
    let th = Math.atan2(dy, dx);
    if (th < 0) th += Math.PI;
    if (th >= Math.PI - 1e-12) th -= Math.PI;
    const ux = Math.cos(th), uy = Math.sin(th);
    const c = -uy * s[0] + ux * s[1];
    const ia = Math.round(th / AT), ic = Math.round(c / tol);
    let g = null;
    for (let da = -1; da <= 1 && !g; da++) {
      for (let dc = -1; dc <= 1 && !g; dc++) {
        let a = ia + da, cc = ic + dc;
        const na = Math.round(Math.PI / AT);
        if (a < 0) { a += na; cc = -ic - dc; } else if (a >= na) { a -= na; cc = -ic - dc; }
        for (const q of buckets.get(bk(a, cc)) || []) {
          let dth = Math.abs(q.th - th); dth = Math.min(dth, Math.PI - dth);
          const qc = -q.uy * s[0] + q.ux * s[1], qc2 = -q.uy * s[2] + q.ux * s[3];
          if (dth <= AT * 1.5 && Math.abs(qc - q.c) <= tol && Math.abs(qc2 - q.c) <= tol) { g = q; break; }
        }
      }
    }
    if (!g) {
      g = { th, ux, uy, c, vis: [], hid: [] };
      groups.push(g);
      const k = bk(ia, ic);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(g);
    }
    const t0 = g.ux * s[0] + g.uy * s[1], t1 = g.ux * s[2] + g.uy * s[3];
    g[kind].push(t0 < t1 ? [t0, t1] : [t1, t0]);
  };
  for (const s of vis) add(s, 'vis');
  for (const s of hid) add(s, 'hid');
  const union = (iv) => {
    iv.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const x of iv) { const l = out[out.length - 1]; if (l && x[0] <= l[1] + tol * 0.5) l[1] = Math.max(l[1], x[1]); else out.push(x.slice()); }
    return out;
  };
  const minus = (a, b) => {   // a - b (ikisi de birleşik, sıralı)
    const out = [];
    for (const [s0, s1] of a) {
      let cur = s0;
      for (const [b0, b1] of b) {
        if (b1 <= cur || b0 >= s1) continue;
        if (b0 > cur) out.push([cur, b0]);
        cur = Math.max(cur, b1);
        if (cur >= s1) break;
      }
      if (cur < s1) out.push([cur, s1]);
    }
    return out.filter((x) => x[1] - x[0] > tol);
  };
  const res = { vis: [], hid: [] };
  for (const g of groups) {
    const v = union(g.vis), h = minus(union(g.hid), v);
    const pt = (t) => [g.ux * t - g.uy * g.c, g.uy * t + g.ux * g.c];
    for (const [a, b] of v) { const A = pt(a), B = pt(b); res.vis.push([A[0], A[1], B[0], B[1]]); }
    for (const [a, b] of h) { const A = pt(a), B = pt(b); res.hid.push([A[0], A[1], B[0], B[1]]); }
  }
  return res;
}

// 2B kısa parçaları uç uca bağlayıp çok noktalı çizgilere çevirir (kesik çizgi deseni kesintisiz aksın diye).
// segs: [[x1,y1,x2,y2], ...]  Dönüş: [[ [x,y], [x,y], ... ], ...]
export function chainPolylines(segs, tol = 1e-3) {
  const key = (x, y) => Math.round(x / tol) + ',' + Math.round(y / tol);
  const list = segs.filter((s) => Math.hypot(s[2] - s[0], s[3] - s[1]) > tol);
  const at = new Map();
  list.forEach((s, i) => {
    for (const k of [key(s[0], s[1]), key(s[2], s[3])]) {
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(i);
    }
  });
  const used = new Array(list.length).fill(false);
  const extend = (line, front) => {
    for (;;) {
      const tip = front ? line[0] : line[line.length - 1];
      const cand = (at.get(key(tip[0], tip[1])) || []).find((i) => !used[i]);
      if (cand === undefined) return;
      used[cand] = true;
      const s = list[cand];
      const sameStart = key(s[0], s[1]) === key(tip[0], tip[1]);
      const next = sameStart ? [s[2], s[3]] : [s[0], s[1]];
      if (front) line.unshift(next); else line.push(next);
    }
  };
  const lines = [];
  list.forEach((s, i) => {
    if (used[i]) return;
    used[i] = true;
    const line = [[s[0], s[1]], [s[2], s[3]]];
    extend(line, false);
    extend(line, true);
    lines.push(line);
  });
  return lines;
}

// Kesit görünüşü: verilen boşluğa (kağıt mm) sığan standart ölçek ve kutu. D = yatay boyut, H = dikey boyut.
export function sectionFit(slot, D, H) {
  const raw = Math.min((slot.w - 14) / Math.max(D, 0.001), (slot.h - 14) / Math.max(H, 0.001));
  const scale = pickScale(raw);
  return { scale, box: { x: slot.x + 10, y: slot.y + 3, w: D * scale, h: H * scale } };
}

/* ---------------- Genel köşe pahı / yuvarlaması (2B çokgen) ---------------- */

// pts: [[x,y],...]; corners: pahlanacak/yuvarlanacak köşe indeksleri; rr > 0 ise yuvarlama (yarıçap), yoksa c kadar pah.
// closed=false ise uçlar (0 ve son) değişmez. Dönüş: yeni nokta listesi (sıra korunur).
export function cornerCut(pts, corners, c, rr, seg = 8, closed = true) {
  const n = pts.length;
  const set = new Set(corners);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const edgeEnd = !closed && (i === 0 || i === n - 1);
    if (!set.has(i) || edgeEnd || (!(rr > 0) && !(c > 0))) { out.push(p.slice()); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (la < 1e-9 || lb < 1e-9) { out.push(p.slice()); continue; }
    const u = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], v = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const cs = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]));
    const th = Math.acos(cs);                      // iki kenar arasındaki açı (π = düz)
    if (th > Math.PI - 0.01 || th < 0.01) { out.push(p.slice()); continue; }
    const half = Math.tan(th / 2);
    const maxT = 0.45 * Math.min(la, lb);
    let t = rr > 0 ? rr / half : c;
    t = Math.min(t, maxT);
    const A = [p[0] + u[0] * t, p[1] + u[1] * t], B = [p[0] + v[0] * t, p[1] + v[1] * t];
    if (!(rr > 0)) { out.push(A, B); continue; }
    const rad = t * half;                          // sıkıştırılmış tangent uzunluğuna göre yarıçap
    const bx = u[0] + v[0], by = u[1] + v[1], bl = Math.hypot(bx, by);
    const dc = rad / Math.sin(th / 2);
    const C = [p[0] + (bx / bl) * dc, p[1] + (by / bl) * dc];
    const a0 = Math.atan2(A[1] - C[1], A[0] - C[0]);
    let sw = Math.atan2(B[1] - C[1], B[0] - C[0]) - a0;
    while (sw > Math.PI) sw -= Math.PI * 2;
    while (sw < -Math.PI) sw += Math.PI * 2;
    const k = Math.max(2, Math.ceil(seg * Math.abs(sw) / (Math.PI / 2)));
    for (let j = 0; j <= k; j++) {
      const ang = a0 + sw * (j / k);
      out.push([C[0] + rad * Math.cos(ang), C[1] + rad * Math.sin(ang)]);
    }
  }
  return out;
}

// Koni / kesik koni profili (yarıçap, y): kapalı, saat yönünün tersi. Alt ve üst dış kenar pahlanır / yuvarlanır.
export function coneProfile(r1, r2, h, c = 0, rr = 0) {
  const base = [[0, 0], [r1, 0], [Math.max(r2, 0.001), h], [0, h]];
  return cornerCut(base, rr > 0 || c > 0 ? [1, 2] : [], c, rr);
}
// Boru kesiti (halka): dış r_o, iç r_i; dört köşe de işlenir
export function ringProfile(ro, ri, h, c = 0, rr = 0) {
  const base = [[ri, 0], [ro, 0], [ro, h], [ri, h]];
  const e = Math.min((ro - ri) / 2, h / 2) - 0.01;
  return cornerCut(base, [0, 1, 2, 3], Math.min(c, Math.max(e, 0)), Math.min(rr, Math.max(e, 0)));
}

// Dönüş açısı (derece) en az `deg` olan köşelerin indeksleri (kapalı çokgen); dairesel çokgenlerin küçük kırıklarını eler
export function cornersAbove(pts, deg = 15) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], p = pts[i], b = pts[(i + 1) % n];
    const t1 = Math.atan2(p[1] - a[1], p[0] - a[0]), t2 = Math.atan2(b[1] - p[1], b[0] - p[0]);
    let d = Math.abs(t2 - t1);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d * 180 / Math.PI >= deg) out.push(i);
  }
  return out;
}
