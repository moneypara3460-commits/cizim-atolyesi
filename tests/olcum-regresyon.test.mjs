// Çalıştır: node tests/olcum-regresyon.test.mjs
// ChatGPT bağımsız denetimi (17 Aralık 2026) bulgularının regresyon testleri. Her test, bulguyu birebir yeniden üretir.
// OLCUM_SCAN_DIR ortam değişkeni başka bir scan/ klasörünü gösterirse (ör. düzeltme öncesi sürüm) testler ona karşı koşar:
//   OLCUM_SCAN_DIR=/tmp/eski/scan node tests/olcum-regresyon.test.mjs   → eski kodda bu testlerin kırılması beklenir.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const DIR = process.env.OLCUM_SCAN_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scan');
const S = await import(pathToFileURL(path.join(DIR, 'olcum-sozlesmesi.js')).href);
const D = await import(pathToFileURL(path.join(DIR, 'sapma.js')).href);

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } };
const T = { lowerMm: -0.05, upperMm: 0.05 };
const karar = (a) => { try { return S.toleransKarari(a).decision; } catch (e) { return 'THROW:' + e.constructor.name; } };
const B = (uMm, basis = 'certificate', k = 2) => ({ expandedMm: k * uMm, k, components: [{ name: 'alet', uMm, type: 'B', basis }] });

// ---------- #1 yuvarlama yanlış kabul üretmemeli ----------
t('#1 errorMm 0,0300004 + U 0,0200004 = 0,0500008 > 0,05 → kabul DEĞİL', () => assert.notEqual(karar({ errorMm: 0.0300004, expandedMm: 0.0200004, tolerance: T }), 'accept'));
t('#1 tam sınır (0,03 + 0,02 = 0,05) hâlâ kabul', () => assert.equal(karar({ errorMm: 0.03, expandedMm: 0.02, tolerance: T }), 'accept'));
t('#1 özellik testi: 3000 rastgele ondalık, kesin BigInt referansıyla birebir aynı karar', () => {
  // değerler 1e-9 mm adımlı tamsayılardan üretilir; referans karar tamsayılarla (yuvarlamasız) verilir
  let s = 99; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ri = (lo, hi) => BigInt(Math.floor(lo + rnd() * (hi - lo + 1)));
  const sayi = (b) => Number(`${b}e-9`);
  for (let i = 0; i < 3000; i++) {
    const lo = -ri(1, 100000000), hi = ri(1, 100000000), U = ri(1, 60000000);
    // sınırın çevresine yoğunlaş: e = hi − U ± küçük
    const e = rnd() < 0.5 ? hi - U + ri(-3, 3) : lo + U + ri(-3, 3);
    const ref = 2n * U >= hi - lo ? 'insufficient' : e - U >= lo && e + U <= hi ? 'accept' : e + U < lo || e - U > hi ? 'reject' : 'indeterminate';
    const got = karar({ errorMm: sayi(e), expandedMm: sayi(U), tolerance: { lowerMm: sayi(lo), upperMm: sayi(hi) } });
    assert.equal(got, ref, `e=${e} U=${U} lo=${lo} hi=${hi} (1e-9 mm)`);
  }
});

// ---------- #2 / #3 belirsizlik ham değeri yuvarlamadan önce doğrulanmalı, 0 reddedilmeli ----------
t('#2 expandedMm −0,0000001 → geçersiz', () => assert.equal(karar({ errorMm: 0, expandedMm: -0.0000001, tolerance: T }), 'invalid'));
t('#2 expandedMm −1e-12 → geçersiz', () => assert.equal(karar({ errorMm: 0, expandedMm: -1e-12, tolerance: T }), 'invalid'));
t('#3 expandedMm 0 → geçersiz', () => assert.equal(karar({ errorMm: 0, expandedMm: 0, tolerance: T }), 'invalid'));
t('#3 expandedMm 1e-12 (nanometrenin altında ama > 0) → geçerli karar', () => assert.equal(karar({ errorMm: 0, expandedMm: 1e-12, tolerance: T }), 'accept'));

// ---------- #4 null girdi çökmemeli ----------
t('#4 toleransKarari(null / undefined / dizi / sayı / metin) → invalid, istisna yok', () => { for (const g of [null, undefined, [], 3, 'x', true]) assert.equal(karar(g), 'invalid', String(g)); });
t('#4 yuzeyKarari(null) da istisnasız invalid', () => { assert.equal(typeof S.yuzeyKarari, 'function'); assert.equal(S.yuzeyKarari(null).decision, 'invalid'); });

// ---------- #5 derivedFrom gerçek ve güçlü kaynaklara bağlanmalı ----------
const fit = (derivedFrom) => ({ id: 'f', type: 'cylinder', derivedFrom, params: { d: { value: 10, unit: 'mm', source: 'fit', uncertainty: B(0.01, 'algorithm') } } });
const scanOk = { id: 's1', source: 'scan', uncertainty: B(0.01, 'calibration') };
t("#5 derivedFrom:['nonexistent'] → estimated + UNKNOWN_SOURCE", () => {
  const r = S.ogeDurumu(fit(['nonexistent']), { sources: [scanOk] });
  assert.equal(r.status, 'estimated'); assert.ok(r.problems.some((p) => p.code === 'UNKNOWN_SOURCE' && p.id === 'nonexistent'));
});
t('#5 kaynak kaydı verilmezse derived olamaz', () => assert.equal(S.ogeDurumu(fit(['s1'])).status, 'estimated'));
t('#5 var olan ölçülmüş taramaya bağlı → derived', () => assert.equal(S.ogeDurumu(fit(['s1']), { sources: [scanOk] }).status, 'derived'));
t('#5 kaynaklardan biri eksik → estimated', () => assert.equal(S.ogeDurumu(fit(['s1', 'yok']), { sources: [scanOk] }).status, 'estimated'));
t("#5 tahmini taramaya bağlı → WEAK_SOURCE (bütçesi 'estimate' dayanaklı)", () => {
  const zayif = { id: 's2', source: 'scan', uncertainty: B(0.01, 'estimate') };
  const r = S.ogeDurumu(fit(['s2']), { sources: [zayif] });
  assert.equal(r.status, 'estimated'); assert.ok(r.problems.some((p) => p.code === 'WEAK_SOURCE'));
});
t('#5 nominal (tasarım) kaynağa bağlı uydurma derived olamaz', () => {
  const tas = { id: 'cad', type: 'box', params: { w: { value: 80, source: 'design' } } };
  assert.equal(S.ogeDurumu(fit(['cad']), { features: [tas] }).status, 'estimated');
});
t('#5 zincir: öğe → öğe → ölçülmüş tarama = derived; döngü = CYCLE', () => {
  const a = { id: 'a', type: 'plane', derivedFrom: ['s1'], params: { n: { value: 1, source: 'fit', uncertainty: B(0.01, 'algorithm') } } };
  const b = { id: 'b', type: 'cylinder', derivedFrom: ['a'], params: { d: { value: 5, source: 'fit', uncertainty: B(0.01, 'algorithm') } } };
  assert.equal(S.ogeDurumu(b, { sources: [scanOk], features: [a, b] }).status, 'derived');
  const c = { id: 'c', type: 'plane', derivedFrom: ['d'], params: { n: { value: 1, source: 'fit', uncertainty: B(0.01, 'algorithm') } } };
  const d = { id: 'd', type: 'plane', derivedFrom: ['c'], params: { n: { value: 1, source: 'fit', uncertainty: B(0.01, 'algorithm') } } };
  const r = S.ogeDurumu(c, { features: [c, d] });
  assert.equal(r.status, 'estimated'); assert.ok(JSON.stringify(r).includes('CYCLE') || r.problems.some((p) => p.code === 'WEAK_SOURCE'));
});
t('#5 kapı girdisinde kaynak / öğe kimliği tekrarı reddedilir', () => {
  const g = { contract: 'olcum/1', unit: 'mm', checks: [], scale: { source: 'x' }, topology: { source: 'y' }, sources: [scanOk], features: [{ ...fit(['s1']), id: 's1' }] };
  assert.ok(S.kapiGirdisiDogrula(g).errors.some((e) => e.code === 'DUPLICATE_ID'));
});

// ---------- #6 rapor istatistikleri denetlenmeli ----------
const ist = (a) => { const b = a.map(Math.abs).sort((p, q) => p - q), g = a.slice().sort((p, q) => p - q);
  return { n: a.length, signed: { min: g[0], max: g[g.length - 1], mean: a.reduce((x, y) => x + y, 0) / a.length, std: 0, p1: g[0], p99: g[g.length - 1] }, abs: { mean: b.reduce((x, y) => x + y, 0) / b.length, rms: Math.sqrt(b.reduce((x, y) => x + y * y, 0) / b.length), p50: b[0], p95: b[b.length - 1], p99: b[b.length - 1], max: b[b.length - 1] } }; };
const RAPOR = (d = [0.05, -0.03], o = {}) => ({ contract: 'olcum/1', unit: 'mm', method: 'mesh', points: d.length, n: d.length, unmatched: 0, exactFailed: 0, exactSkipped: 0, ambiguousSign: 0, ambiguousAbsMaxMm: 0,
  reference: { kind: 'brep-tessellation', meshToleranceMm: 0, quality: { signReliable: true } }, stats: ist(d), perFace: [{ face: 0, ...ist(d) }], coverage: { ratio: 0.9 },
  uncertaintyContributions: [{ name: 'ağ', uMm: 0, type: 'B', basis: 'mesh' }], ...o });
const kodlar = (r) => S.sapmaRaporuDogrula(r).errors.map((e) => e.code);
t('#6 geçerli rapor kabul', () => assert.deepEqual(S.sapmaRaporuDogrula(RAPOR()).errors, []));
t('#6 negatif max / p95 / p99 / rms reddedilir', () => {
  for (const k of ['max', 'p95', 'p99', 'rms', 'mean']) { const r = RAPOR(); r.stats.abs[k] = -1; assert.ok(kodlar(r).includes('NEGATIVE'), k); }
});
t('#6 dağılım sırası bozuksa reddedilir (p95 > p99, rms > max, mean > rms)', () => {
  let r = RAPOR(); r.stats.abs.p95 = r.stats.abs.p99 + 0.01; assert.ok(kodlar(r).includes('STAT_ORDER'));
  r = RAPOR(); r.stats.abs.rms = r.stats.abs.max + 0.01; assert.ok(kodlar(r).includes('STAT_ORDER'));
  r = RAPOR(); r.stats.abs.mean = r.stats.abs.rms + 0.001; assert.ok(kodlar(r).includes('STAT_ORDER'));
  r = RAPOR(); r.stats.signed.max = 0.5; assert.ok(kodlar(r).includes('STAT_ORDER'));
});
t('#6 nokta sayısı tutarsızlığı reddedilir', () => {
  assert.ok(kodlar(RAPOR(undefined, { n: 3 })).includes('COUNT_MISMATCH'));
  assert.ok(kodlar(RAPOR(undefined, { points: 5 })).includes('COUNT_MISMATCH'));
  const r = RAPOR(); r.perFace = [{ face: 0, ...ist([0.05]) }]; assert.ok(kodlar(r).includes('COUNT_MISMATCH'));
});

// ---------- #7 kesin hesapta başarısız / atlanan / eşleşmeyen ayrı ----------
const ucgen = D.referansHazirla({ positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]), index: new Uint32Array([0, 1, 2]) });
t('#7 exact.abs=[0.1, NaN] → n = stats.n = 1, exactFailed = 1, points = 2', () => {
  const r = D.sapmaRaporu(ucgen, [1, 1, 0.1, 2, 2, 0.2], { exact: { abs: new Float64Array([0.1, NaN]), ambiguous: new Uint8Array(2) }, coverageRadiusMm: 1 });
  assert.equal(r.points, 2); assert.equal(r.n, 1); assert.equal(r.stats.n, 1); assert.equal(r.exactFailed, 1); assert.equal(r.exactSkipped, 0); assert.equal(r.unmatched, 0);
});
t('#7 status: atlanan ve başarısız ayrı sayılır; eşleşmeyen ayrı', () => {
  const r = D.sapmaRaporu(ucgen, [1, 1, 0.1, 2, 2, 0.2, 3, 3, 0.3, 1, 1, 50], { maxDistanceMm: 5, exact: { abs: new Float64Array([0.1, NaN, NaN, NaN]), ambiguous: new Uint8Array(4), status: new Uint8Array([0, 1, 2, 0]) }, coverageRadiusMm: 1 });
  assert.deepEqual([r.points, r.n, r.exactFailed, r.exactSkipped, r.unmatched], [4, 1, 1, 1, 1]);
});
t('#7 kesin sonuç dizisi kısaysa eksikler başarısız sayılır', () => {
  const r = D.sapmaRaporu(ucgen, [1, 1, 0.1, 2, 2, 0.2], { exact: { abs: [0.1] }, coverageRadiusMm: 1 });
  assert.deepEqual([r.n, r.exactFailed], [1, 1]);
});
t('#7 eşleşmeyen / başarısız nokta varken yüzey kararı kabul olamaz', () => {
  const r = RAPOR([0.01, -0.01], { points: 3, exactFailed: 1, method: 'mesh+occt-exact', uncertaintyContributions: [] });
  const k = S.yuzeyKarari({ report: r, tolerance: { lowerMm: -0.1, upperMm: 0.1 }, scanUncertainty: B(0.005, 'calibration') });
  assert.equal(k.decision, 'indeterminate'); assert.ok(k.reasons.some((x) => x.code === 'POINTS_NOT_EVALUATED'));
});

// ---------- #8 kapsama maxSamples'ı aşmamalı ----------
t('#8 tek üçgen, maxSamples = 1 → 1 örnek', () => assert.equal(D.kapsamaHesapla(ucgen, [1, 1, 0], { radiusMm: 1, maxSamples: 1 }).samples, 1));
t('#8 maxSamples hiçbir koşulda aşılmaz (çok üçgen, küçük sınır)', () => {
  const pos = [], idx = [];
  for (let i = 0; i < 500; i++) { pos.push(i, 0, 0, i + 1, 0, 0, i, 1, 0); idx.push(i * 3, i * 3 + 1, i * 3 + 2); }
  const R = D.referansHazirla({ positions: new Float32Array(pos), index: new Uint32Array(idx) });
  for (const m of [1, 7, 100, 499, 501, 5000]) assert.ok(D.kapsamaHesapla(R, [0.3, 0.3, 0], { radiusMm: 0.1, maxSamples: m }).samples <= m, `maxSamples ${m}`);
});

// ================= Ek inceleme istekleri =================
function kutu(x0, x1, y0, y1, z0, z1, { ters = false, bozukYuz = -1 } = {}) {
  const pos = [], idx = [], groups = [];
  const yuz = (o, u, v) => {
    const st = idx.length, b0 = pos.length / 3, f = groups.length;
    pos.push(...o, o[0] + u[0], o[1] + u[1], o[2] + u[2], o[0] + u[0] + v[0], o[1] + u[1] + v[1], o[2] + u[2] + v[2], o[0] + v[0], o[1] + v[1], o[2] + v[2]);
    const tr = [[b0, b0 + 1, b0 + 2], [b0, b0 + 2, b0 + 3]];
    for (const q of tr) idx.push(...((ters || f === bozukYuz) ? [q[0], q[2], q[1]] : q));
    groups.push({ start: st, count: 6, face: f });
  };
  const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
  yuz([x1, y0, z0], [0, Y, 0], [0, 0, Z]); yuz([x0, y0, z0], [0, 0, Z], [0, Y, 0]);
  yuz([x0, y1, z0], [0, 0, Z], [X, 0, 0]); yuz([x0, y0, z0], [X, 0, 0], [0, 0, Z]);
  yuz([x0, y0, z1], [X, 0, 0], [0, Y, 0]); yuz([x0, y0, z0], [0, Y, 0], [X, 0, 0]);
  return { positions: new Float32Array(pos), index: new Uint32Array(idx), groups };
}
const dKutu = (x, y, z, b) => { const c = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2], h = [(b[1] - b[0]) / 2, (b[3] - b[2]) / 2, (b[5] - b[4]) / 2];
  const q = [Math.abs(x - c[0]) - h[0], Math.abs(y - c[1]) - h[1], Math.abs(z - c[2]) - h[2]];
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0); };

t('E1 kapalı ama içe dönük ağ: yön algılanır, işaret düzeltilir', () => {
  const R = D.referansHazirla(kutu(-40, 40, 0, 40, -30, 30, { ters: true }));
  assert.equal(R.quality.orientation, 'inward'); assert.equal(R.quality.signReliable, true); assert.equal(R.quality.corrected, true);
  const d = D.sapmaHesapla(R, [45, 20, 0, 30, 20, 0]).d; assert.ok(Math.abs(d[0] - 5) < 1e-9 && Math.abs(d[1] + 10) < 1e-9, `${d[0]} ${d[1]}`);
});
t('E1 tek yüzü ters çevrilmiş (tutarsız) ağ: işaret güvenilmez işaretlenir', () => {
  const R = D.referansHazirla(kutu(-40, 40, 0, 40, -30, 30, { bozukYuz: 2 }));
  assert.equal(R.quality.orientation, 'inconsistent'); assert.equal(R.quality.signReliable, false); assert.ok(R.quality.inconsistentEdges > 0);
});
t('E1 işaret güvenilmezse asimetrik yüzey toleransı karara bağlanmaz; simetrikte mutlak uçlar kullanılır', () => {
  const R = D.referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30, { bozukYuz: 2 }), meshToleranceMm: 0 });
  const rap = D.raporJSON(D.sapmaRaporu(R, [40.01, 20, 0, 40.02, 10, 5], { coverageRadiusMm: 1 }));
  assert.equal(S.sapmaRaporuDogrula(rap).valid, true, JSON.stringify(S.sapmaRaporuDogrula(rap).errors));
  const su = B(0.002, 'calibration');
  const a = S.yuzeyKarari({ report: rap, tolerance: { lowerMm: 0, upperMm: 0.1 }, scanUncertainty: su });
  assert.equal(a.decision, 'indeterminate'); assert.ok(a.reasons.some((r) => r.code === 'SIGN_UNRELIABLE'));
  const b = S.yuzeyKarari({ report: rap, tolerance: { lowerMm: -0.1, upperMm: 0.1 }, scanUncertainty: su });
  assert.equal(b.decision, 'accept');
});
t('E1 açık ağ (yüzü eksik): orientation open, signReliable false', () => {
  const k = kutu(-40, 40, 0, 40, -30, 30);
  const R = D.referansHazirla({ positions: k.positions, index: k.index.slice(0, 30) });
  assert.equal(R.quality.orientation, 'open'); assert.equal(R.quality.signReliable, false);
});

// E2 — köşe sözde normali, bağımsız test: L bloğu (iç bükey kenar + eyer köşeler). Beklenen değer kaba kuvvetle:
// birleşim kutularının içinde mi (işaret) ve yüzey üçgenlerine en kısa uzaklık (büyüklük); motorun ağacı ve
// sözde normalleri kullanılmaz. Noktalar yalnız köşelerin 2 mm çevresinden seçilir.
function lBlok() {
  // L kesiti xz düzleminde: (0,0)-(60,0)-(60,20)-(20,20)-(20,50)-(0,50); y: 0..30 ekstrüzyon
  const K = [[0, 0], [60, 0], [60, 20], [20, 20], [20, 50], [0, 50]];
  const pos = [], idx = [];
  const ucg = (a, b, c) => { const i = pos.length / 3; pos.push(...a, ...b, ...c); idx.push(i, i + 1, i + 2); };
  const P = (k, y) => [K[k][0], y, K[k][1]];
  // yan duvarlar (dışa dönük): kesit xz'de saat yönünün tersine → dış normal (dz, 0, −dx)
  for (let k = 0; k < 6; k++) { const k2 = (k + 1) % 6; ucg(P(k, 0), P(k2, 30), P(k2, 0)); ucg(P(k, 0), P(k, 30), P(k2, 30)); }
  // alt (y=0, normal −y) ve üst (y=30, normal +y): kesit iki dikdörtgene bölünür
  const kapak = (y, ust) => { for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 3, 4, 5]]) { const q = [P(a, y), P(b, y), P(c, y), P(d, y)]; if (ust) { ucg(q[0], q[2], q[1]); ucg(q[0], q[3], q[2]); } else { ucg(q[0], q[1], q[2]); ucg(q[0], q[2], q[3]); } } };
  kapak(0, false); kapak(30, true);
  return { positions: new Float32Array(pos), index: new Uint32Array(idx) };
}
t('E2 L bloğu ağı kapalı ve dışa dönük (test geometrisinin kendisi), hacim 54 000 mm³', () => {
  const R = D.referansHazirla(lBlok());
  assert.equal(R.quality.orientation, 'outward', JSON.stringify(R.quality));
  assert.ok(Math.abs(R.quality.signedVolumeMm3 - (60 * 20 + 20 * 30) * 30) < 1e-6);
});
t('E2 köşe sözde normali: L bloğunun 12 köşesi çevresinde 2400 nokta, işaret ve uzaklık kaba kuvvetle aynı', () => {
  const L = lBlok(), R = D.referansHazirla(L);
  const icinde = (x, y, z) => y > 0 && y < 30 && ((x > 0 && x < 60 && z > 0 && z < 20) || (x > 0 && x < 20 && z > 0 && z < 50));
  // kaba kuvvet: her üçgene en kısa uzaklık (Ericson yerine yoğun örnekleme değil: tam izdüşüm, bağımsız uygulama)
  const tris = []; for (let i = 0; i < L.index.length; i += 3) tris.push([0, 1, 2].map((k) => Array.from(L.positions.slice(L.index[i + k] * 3, L.index[i + k] * 3 + 3))));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const segD = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
  const triD = (p, [a, b, c]) => {
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const nl = Math.hypot(...n), nn = n.map((v) => v / nl), h = dot(sub(p, a), nn), q = [p[0] - nn[0] * h, p[1] - nn[1] * h, p[2] - nn[2] * h];
    const ic = [[a, b], [b, c], [c, a]].every(([u, v]) => { const e = sub(v, u), w = sub(q, u); const cr = [e[1] * w[2] - e[2] * w[1], e[2] * w[0] - e[0] * w[2], e[0] * w[1] - e[1] * w[0]]; return dot(cr, nn) >= -1e-12; });
    return ic ? Math.abs(h) : Math.min(segD(p, a, b), segD(p, b, c), segD(p, c, a));
  };
  const koseler = []; for (const [x, z] of [[0, 0], [60, 0], [60, 20], [20, 20], [20, 50], [0, 50]]) for (const y of [0, 30]) koseler.push([x, y, z]);
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (const c of koseler) for (let i = 0; i < 200; i++) pts.push(c[0] + (rnd() - 0.5) * 4, c[1] + (rnd() - 0.5) * 4, c[2] + (rnd() - 0.5) * 4);
  const d = D.sapmaHesapla(R, pts).d;
  let isaret = 0, buyukluk = 0;
  for (let i = 0; i < d.length; i++) {
    const p = [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]];
    const ref = Math.min(...tris.map((tr) => triD(p, tr)));
    if (ref < 1e-6) continue;   // yüzey üstü: işaret tanımsız
    if (Math.sign(d[i]) !== (icinde(...p) ? -1 : 1)) isaret++;
    if (Math.abs(Math.abs(d[i]) - ref) > 1e-6) buyukluk++;
  }
  assert.equal(isaret, 0, `${isaret} işaret hatası`); assert.equal(buyukluk, 0, `${buyukluk} uzaklık hatası`);
});

t('E3 ince duvar (0,5 mm plaka): yalnız üst yüz taranınca alt yüz kapsanmış sayılmaz', () => {
  const R = D.referansHazirla(kutu(-20, 20, 0, 0.5, -20, 20));
  const p = []; for (let i = -20; i <= 20; i += 0.5) for (let j = -20; j <= 20; j += 0.5) p.push(i, 0.5, j);
  const c = D.kapsamaHesapla(R, p, { radiusMm: 1 });
  const ust = c.perFace.find((f) => f.face === 2), alt = c.perFace.find((f) => f.face === 3);
  assert.ok(ust.ratio > 0.99, `üst ${ust.ratio}`); assert.equal(alt.ratio, 0, `alt ${alt.ratio}`);
});
t('E3 dik komşu yüz, kenardaki noktalarla kapsanmış sayılmaz', () => {
  const R = D.referansHazirla(kutu(-40, 40, 0, 40, -30, 30));
  // noktalar kenardan 0,5 mm içeride: tam kenar üstündeki nokta iki yüze eşit uzaklıktadır (hangi yüze ait olduğu tanımsız)
  const p = []; for (let y = 0.5; y <= 39.5; y += 1) for (let z = -29.5; z <= 29.5; z += 1) p.push(40, y, z);
  const c = D.kapsamaHesapla(R, p, { radiusMm: 1.5 });
  assert.ok(c.perFace.filter((f) => f.face !== 0).every((f) => f.ratio === 0));
});

t('E4 asimetrik yüzey toleransı işaretli uçlarla: mutlak değer kabul ederdi, işaretli red verir', () => {
  // sapmalar −0,08 … −0,05 (model büyük / malzeme eksik); tolerans −0,02 … +0,1. |sapma| ≤ 0,08 < 0,1 ama alt sınır aşılmış
  const d = [-0.08, -0.06, -0.05];
  const k = S.yuzeyKarari({ report: RAPOR(d), tolerance: { lowerMm: -0.02, upperMm: 0.1 }, scanUncertainty: B(0.002, 'calibration') });
  assert.equal(k.decision, 'reject'); assert.equal(k.lowMm, -0.08);
  const k2 = S.yuzeyKarari({ report: RAPOR([0.03, 0.05, 0.06]), tolerance: { lowerMm: 0, upperMm: 0.1 }, scanUncertainty: B(0.002, 'calibration') });
  assert.equal(k2.decision, 'accept');
});
t('E4 işareti belirsiz noktalar iki yönde de sayılır', () => {
  const r = RAPOR([0.03, 0.05], { method: 'mesh+occt-exact', uncertaintyContributions: [], ambiguousSign: 1, ambiguousAbsMaxMm: 0.03 });
  const k = S.yuzeyKarari({ report: r, tolerance: { lowerMm: 0, upperMm: 0.1 }, scanUncertainty: B(0.002, 'calibration') });
  assert.equal(k.lowMm, -0.03); assert.notEqual(k.decision, 'accept');
});
t('E4 ağ katkısı bilinmiyorsa (uMm null) yüzey kararı verilmez', () => {
  const r = RAPOR(undefined, { uncertaintyContributions: [{ name: 'ağ', uMm: null, type: 'B', basis: 'mesh' }] });
  assert.equal(S.yuzeyKarari({ report: r, tolerance: { lowerMm: -0.1, upperMm: 0.1 }, scanUncertainty: B(0.002, 'calibration') }).decision, 'invalid');
});
t('E4 tarama belirsizliği bütçesiz ya da sıfırsa yüzey kararı verilmez', () => {
  assert.equal(S.yuzeyKarari({ report: RAPOR(), tolerance: { lowerMm: -0.1, upperMm: 0.1 }, scanUncertainty: { expandedMm: 0.004, k: 2 } }).decision, 'invalid');
  assert.equal(S.yuzeyKarari({ report: RAPOR(), tolerance: { lowerMm: -0.1, upperMm: 0.1 } }).decision, 'invalid');
});

t('E5 korelasyon: r = 1 → u = u1 + u2, r = −1 → |u1 − u2|, r = 0 → kareler toplamı', () => {
  const c = [{ name: 'a', uMm: 0.003, type: 'B', basis: 'certificate' }, { name: 'b', uMm: 0.004, type: 'B', basis: 'calibration' }];
  const u = (r) => S.belirsizlikBirlestir(c, 2, r === null ? [] : [{ a: 'a', b: 'b', r }]).standardMm;
  assert.ok(Math.abs(u(1) - 0.007) < 1e-15); assert.ok(Math.abs(u(-1) - 0.001) < 1e-15); assert.ok(Math.abs(u(null) - 0.005) < 1e-15);
  assert.equal(S.belirsizlikBirlestir(c, 2, [{ a: 'a', b: 'b', r: 0.5 }]).assumption, 'correlated-as-given');
});
t('E5 hatalı korelasyon reddedilir (|r|>1, bilinmeyen ad, aynı bileşen, tekrar eden çift)', () => {
  const c = [{ name: 'a', uMm: 0.003, type: 'B', basis: 'certificate' }, { name: 'b', uMm: 0.004, type: 'B', basis: 'calibration' }];
  for (const cor of [[{ a: 'a', b: 'b', r: 1.5 }], [{ a: 'a', b: 'x', r: 0.1 }], [{ a: 'a', b: 'a', r: 0.1 }], [{ a: 'a', b: 'b', r: 0.1 }, { a: 'b', b: 'a', r: 0.2 }], 'x'])
    assert.equal(S.belirsizlikBirlestir(c, 2, cor).ok, false, JSON.stringify(cor));
});
t('E5 kaynak doğrulaması: bütçe dayanağı yoksa reddedilir; estimate dayanaklı bütçe ölçüm kanıtı sayılmaz', () => {
  assert.equal(S.degerDurumu({ source: 'scan', uncertainty: { expandedMm: 0.02, k: 2 } }), 'estimated');   // bütçesiz
  assert.equal(S.degerDurumu({ source: 'scan', uncertainty: B(0.01, 'estimate') }), 'estimated');
  assert.equal(S.degerDurumu({ source: 'scan', uncertainty: B(0.01, 'calibration') }), 'measured');
});
t('E5 genişletilmiş değer bütçeyle tutarsızsa reddedilir', () => {
  const u = { ...B(0.002), expandedMm: 0.005 };
  assert.ok(S.belirsizlikDogrula(u, 'u', { budget: true }).errors.some((e) => e.code === 'BUDGET_MISMATCH'));
  assert.equal(S.degerDurumu({ source: 'scan', uncertainty: u }), 'estimated');
});
t("E5 kontrol ölçüsünde 'estimate' dayanaklı bileşen reddedilir", () => {
  const c = { id: 'c', quantity: 'length', measuredMm: 10, modelMm: 10, unit: 'mm', tolerance: T, uncertainty: B(0.002, 'estimate'), independent: true, source: 'reference', traceability: { instrument: 'mikrometre', certificate: 'K1' } };
  assert.ok(S.kontrolDogrula(c).errors.some((e) => e.code === 'ESTIMATED_BUDGET'));
});

// ---- mutasyon testinde bulunan boşluklar için ----
t('M1 yüzey aralığının tek ucu belirsizlik dahil dışarıdaysa red (diğer ucu içeride olsa da)', () => {
  const k = S.yuzeyKarari({ report: RAPOR([-0.08, 0.05]), tolerance: { lowerMm: -0.02, upperMm: 0.1 }, scanUncertainty: B(0.002, 'calibration') });
  assert.equal(k.decision, 'reject');
});
t('M2 stats.n tek başına tutarsızsa reddedilir', () => { const r = RAPOR(); r.stats.n = 1; assert.ok(kodlar(r).includes('COUNT_MISMATCH')); });
t('M3 sivri köşe (iğne ucu): 3000 nokta, işaret kaba kuvvet iç/dış testiyle aynı (köşe sözde normali)', () => {
  // dört yüzlü: taban küçük, uç 20 mm yukarıda → uçta çok dar köşe; yüz normalleri birbirine >90°
  const V = [[-1, -1, 0], [1, -1, 0], [0, 1, 0], [0, 0, 20]];
  const F = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]];
  const pos = [], idx = []; F.forEach((f, i) => { f.forEach((v) => pos.push(...V[v])); idx.push(i * 3, i * 3 + 1, i * 3 + 2); });
  const R = D.referansHazirla({ positions: new Float32Array(pos), index: new Uint32Array(idx) });
  assert.equal(R.quality.orientation, 'outward', JSON.stringify(R.quality));
  const nrm = F.map(([a, b, c]) => { const u = V[b].map((x, k) => x - V[a][k]), v = V[c].map((x, k) => x - V[a][k]); return { n: [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o: V[a] }; });
  const icinde = (p) => nrm.every(({ n, o }) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1] + (p[2] - o[2]) * n[2] < 0);
  let s2 = 13; const rnd = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
  const pts = []; for (let i = 0; i < 3000; i++) pts.push((rnd() - 0.5) * 3, (rnd() - 0.5) * 3, 20 + (rnd() - 0.6) * 3);
  const d = D.sapmaHesapla(R, pts).d;
  let hata = 0; for (let i = 0; i < d.length; i++) { const p = [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]]; if (Math.abs(d[i]) > 1e-9 && Math.sign(d[i]) !== (icinde(p) ? -1 : 1)) hata++; }
  assert.equal(hata, 0, `${hata} işaret hatası`);
});
t('M4 kapsama yarıçapı: tek nokta yalnız π·r² kadar alanı kapsar', () => {
  const R = D.referansHazirla(kutu(-40, 40, 0, 40, -30, 30));
  const c = D.kapsamaHesapla(R, [40, 20, 0], { radiusMm: 2, spacingMm: 0.25 });
  const f = c.perFace.find((x) => x.face === 0);
  const bek = (Math.PI * 4) / 2400;
  assert.ok(Math.abs(f.ratio - bek) < 0.15 * bek, `oran ${f.ratio}, beklenen ${bek}`);
});
t('M5 kesin katmandaki işareti belirsiz noktalar raporda sayılır ve en büyüğü yazılır', () => {
  const r = D.sapmaRaporu(ucgen, [1, 1, 0.01, 2, 2, 0.03, 3, 3, 0.5], { exact: { abs: new Float64Array([0.01, 0.03, 0.5]), ambiguous: new Uint8Array([1, 1, 0]), status: new Uint8Array(3) }, coverageRadiusMm: 1 });
  assert.equal(r.ambiguousSign, 2); assert.ok(Math.abs(r.ambiguousAbsMaxMm - 0.03) < 1e-15); assert.deepEqual(Array.from(r.perPoint.ambiguous), [1, 1, 0]);
});
t('M6 işaretli P1 / P99 en yakın sıra yöntemiyle (−50..49)', () => {
  const a = Array.from({ length: 100 }, (_, i) => i - 50);
  const st = D.istatistik(a);
  assert.equal(st.signed.p1, -50); assert.equal(st.signed.p99, 48); assert.equal(st.signed.min, -50); assert.equal(st.signed.max, 49);
});

if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nolcum-regresyon: hepsi geçti');
