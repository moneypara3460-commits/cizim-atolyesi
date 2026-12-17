// Çalıştır: node tests/olcum-kontrol.test.mjs
// Tarama ölçüm kontrolü zinciri (scan/olcum-kontrol.js) GERÇEK OCCT ile: taramadan CAD'e çevir (fit.js) → yüzeyden
// örnekleme → OCCT sapma işi (occt-ops 'deviation') → olcum/1 kayıtları → Precision Gate V1. Ayrıca kamera profili
// (scan/kamera-profil.js) lens düzeltmesi GERÇEK OpenCV WASM'in projectPoints'ine karşı.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { runOp } from '../occt-ops.js';
import { prepare } from '../scan/mesh-tools.js';
import { alignToAxes, fitCAD, describe } from '../scan/fit.js';
import { measure } from '../scan/mesh-tools.js';
import * as OK from '../scan/olcum-kontrol.js';
import * as KP from '../scan/kamera-profil.js';

let fail = 0;
const t = async (name, fn) => {
  try { await fn(); console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n').slice(0, 4).join(' / ')); }
};
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b} (±${tol})`);

function tubeTris(d, di, h, n) {
  const R = d / 2, r = di / 2, o = [], p = (rr, a, y) => [rr * Math.cos(a), y, rr * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
    o.push(...p(R, a, 0), ...p(R, a, h), ...p(R, b, h), ...p(R, a, 0), ...p(R, b, h), ...p(R, b, 0));
    o.push(...p(r, a, 0), ...p(r, b, h), ...p(r, a, h), ...p(r, a, 0), ...p(r, b, 0), ...p(r, b, h));
    o.push(...p(r, a, h), ...p(R, b, h), ...p(R, a, h), ...p(r, a, h), ...p(r, b, h), ...p(R, b, h));
    o.push(...p(r, a, 0), ...p(R, a, 0), ...p(R, b, 0), ...p(r, a, 0), ...p(R, b, 0), ...p(r, b, 0));
  }
  return Float32Array.from(o);
}
// uygulamanın occtDesc'i (app.js) temel katılar için aynı alanları üretir
const descs = (parts) => parts.map((p, i) => ({ name: 'Tarama ' + (i + 1), op: i > 0 && p.op === 'sub' ? 'sub' : 'add', type: p.type, d: p.d, di: p.di, h: p.h, w: p.w, l: p.l, r: p.r || 0, c: p.c || 0, x: p.x || 0, y: p.y || 0, z: p.z || 0, rx: p.rx || 0, ry: p.ry || 0, rz: p.rz || 0 }));

const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });
const sapma = async (parts, mesh, hedef = 6000) => {
  const s = OK.taramaNoktalari(mesh, hedef);
  try { return { s, ...(await runOp(K, 'deviation', { descs: descs(parts), points: s.points, exact: 'auto', coverageRadiusMm: Math.max(1, 1.5 * s.spacingMm) })) }; } finally { K.free(); }
};
const mesh = alignToAxes(prepare(tubeTris(50, 40, 100, 256), {}).mesh).mesh;
const fit = fitCAD(mesh, { snap: 0.1 });
const kalU = OK.taramaBelirsizligi({ dogrulukMm: 0.01, dayanak: 'calibration', belge: 'TR-3D-0042' });
const kumpas = (p, olc, tol = 0.05) => OK.kontrol({ id: 'k-' + p.id, param: p, olculenMm: olc, tolAltMm: -tol, tolUstMm: tol, alet: 'kumpas', belge: 'KAL-1', aletUMm: 0.02, bagimsiz: true });

await t('yüzeyden örnekleme: alan orantılı, belirlenimci, hedef sayıda; nokta aralığı alanla tutarlı', () => {
  const a = OK.taramaNoktalari(mesh, 5000), b = OK.taramaNoktalari(mesh, 5000);
  const n = a.points.length / 3;
  assert.ok(Math.abs(n - 5000) <= 2, 'nokta sayısı ' + n);
  assert.deepEqual(Array.from(a.points.slice(0, 30)), Array.from(b.points.slice(0, 30)));
  near(a.spacingMm, Math.sqrt(measure(mesh).area / n), 1e-9);
  // her nokta borunun yüzeyinde (dış Ø50, iç Ø40, alın y=0/100)
  for (let i = 0; i < n; i += 37) {
    const x = a.points[i * 3], y = a.points[i * 3 + 1], z = a.points[i * 3 + 2], r = Math.hypot(x, z);
    assert.ok(Math.abs(y) < 1e-6 || Math.abs(y - 100) < 1e-6 || Math.abs(r - 25) < 0.01 || Math.abs(r - 20) < 0.01, `yüzey dışı nokta ${x},${y},${z}`);
  }
  assert.equal(OK.taramaNoktalari({ V: [], F: [] }).points.length, 0);
});

await t('parametre listesi: boru → dış çap, iç çap, boy; delik adları', () => {
  assert.equal(describe(fit), 'Boru Ø50 / Ø40 × 100 mm');
  const p = OK.parametreler(fit.parts);
  assert.deepEqual(p.map((x) => [x.id, x.label, x.quantity, x.value]), [['p0.d', 'Gövde · dış çap', 'diameter', 50], ['p0.di', 'Gövde · iç çap', 'diameter', 40], ['p0.h', 'Gövde · boy', 'length', 100]]);
  const q = OK.parametreler([{ type: 'box', op: 'add', w: 80, h: 20, l: 60 }, { type: 'cylinder', op: 'sub', d: 8, h: 20 }, { type: 'cylinder', op: 'sub', d: 6, h: 20 }]);
  assert.deepEqual(q.map((x) => x.label), ['Gövde · genişlik (X)', 'Gövde · yükseklik (Y)', 'Gövde · derinlik (Z)', 'Delik 1 · çap', 'Delik 1 · boy', 'Delik 2 · çap', 'Delik 2 · boy']);
});

let R0 = null;
await t('GERÇEK OCCT sapma işi: uydurulan boru taramaya ≤ 0,005 mm, kesin hesap, kapsama ≥ %95, değerlendirilmeyen nokta yok', async () => {
  const r = await sapma(fit.parts, mesh);
  R0 = r.report;
  assert.equal(R0.method, 'mesh+occt-exact');
  assert.ok(R0.stats.abs.max < 0.005, 'en çok ' + R0.stats.abs.max);
  assert.ok(R0.coverage.ratio > 0.95, 'kapsama ' + R0.coverage.ratio);
  assert.equal(R0.unmatched + R0.exactFailed + R0.exactSkipped, 0);
});

await t('yanlış model taramaya uymaz: Ø52 dış çaplı model → ~1 mm eksi sapma (tarama modelin içinde)', async () => {
  const yanlis = [{ ...fit.parts[0], d: 52 }];
  const r = (await sapma(yanlis, mesh)).report;
  assert.ok(r.stats.signed.min < -0.95 && r.stats.signed.min > -1.05, 'en küçük işaretli ' + r.stats.signed.min);
});

await t('ölçülen / tahmini ayrımı: belgesiz tarayıcı → tahmini; kalibrasyon belgeli + sapma RMS → türetilmiş', () => {
  const a = OK.ayrim(fit.parts, { taramaU: OK.taramaBelirsizligi({ dogrulukMm: 0.05, dayanak: 'estimate' }), sapmaRmsMm: R0.stats.abs.rms });
  assert.deepEqual(a.estimated, ['Gövde · dış çap', 'Gövde · iç çap', 'Gövde · boy']); assert.equal(a.derived.length, 0);
  // belge numarası boşsa "kalibrasyon" seçilse de kanıt sayılmaz
  assert.equal(OK.taramaBelirsizligi({ dogrulukMm: 0.05, dayanak: 'calibration', belge: '  ' }).components[0].basis, 'estimate');
  const b = OK.ayrim(fit.parts, { taramaU: kalU, sapmaRmsMm: R0.stats.abs.rms });
  assert.deepEqual(b.derived, ['Gövde · dış çap', 'Gövde · iç çap', 'Gövde · boy']); assert.equal(b.estimated.length, 0);
  // sapma haritası yoksa uydurma belirsizliği yok → tahmini
  assert.equal(OK.ayrim(fit.parts, { taramaU: kalU }).estimated.length, 3);
});

const gate = (checks, { taramaU = kalU, yuzeyTol = { lowerMm: -0.1, upperMm: 0.1 }, olcek = null } = {}) => OK.kapiDegerlendir(OK.kapiGirdisi({
  parts: fit.parts, rapor: R0, checks, taramaU, yuzeyTol, kapsamaAlt: 0.9,
  olcek: olcek || OK.olcekKaniti(checks, { kaynak: 'kumpas', sinirPpm: 1000 }), topo: OK.topoloji(measure(mesh)),
}));
const [pd, pdi, ph] = OK.parametreler(fit.parts);

await t('Precision Gate V1: belgeli tarayıcı + 3 bağımsız kabul ölçüsü + yüzey toleransı → EVIDENCE_PASS, üretim izni yok', () => {
  const r = gate([kumpas(pd, 50.01), kumpas(pdi, 39.99), kumpas(ph, 100.0)]);
  assert.equal(r.status, 'EVIDENCE_PASS', JSON.stringify(r.reasons));
  assert.equal(r.productionAuthorized, false);
  assert.equal(r.baslik, 'Kanıt yeterli');
  assert.equal(r.surface.decision, 'accept');
  assert.deepEqual(r.results.map((x) => x.decision), ['accept', 'accept', 'accept']);
});

await t('Precision Gate V1: belgesiz tarayıcı → NOT_MEASURED (tahmini geometri + yüzey kanıtı yok), Türkçe nedenler', () => {
  const r = gate([kumpas(pd, 50.01), kumpas(pdi, 39.99), kumpas(ph, 100.0)], { taramaU: OK.taramaBelirsizligi({ dogrulukMm: 0.05 }) });
  assert.equal(r.status, 'NOT_MEASURED');
  const kod = r.nedenler.map((x) => x.code);
  assert.ok(kod.includes('UNVERIFIED_GEOMETRY') && kod.includes('SURFACE_EVIDENCE_REQUIRED'), kod.join(','));
  assert.ok(r.nedenler.every((x) => typeof x.metin === 'string' && x.metin.length > 5));
});

await t('Precision Gate V1: tolerans dışı ölçü → REJECTED; sınırda → INDETERMINATE; 2 ölçü → çeşitlilik eksik', () => {
  assert.equal(gate([kumpas(pd, 50.3), kumpas(pdi, 39.99), kumpas(ph, 100.0)]).status, 'REJECTED');
  const b = gate([kumpas(pd, 50.04), kumpas(pdi, 39.99), kumpas(ph, 100.0)]);   // hata −0,04, U 0,02 → sınır aşılabilir
  assert.equal(b.status, 'INDETERMINATE', JSON.stringify(b.reasons));
  const c = gate([kumpas(pd, 50.01), kumpas(ph, 100.0)]);
  assert.equal(c.status, 'NOT_MEASURED'); assert.ok(c.nedenler.some((x) => x.code === 'INSUFFICIENT_DIVERSITY'));
});

await t('Precision Gate V1: bağımsızlık onayı / belge numarası eksik kontrol reddedilir (sessizce kabul edilmez)', () => {
  const k1 = OK.kontrol({ id: 'a', param: pd, olculenMm: 50.01, tolAltMm: -0.05, tolUstMm: 0.05, alet: 'kumpas', belge: '', aletUMm: 0.02, bagimsiz: true });
  const k2 = OK.kontrol({ id: 'b', param: pdi, olculenMm: 39.99, tolAltMm: -0.05, tolUstMm: 0.05, alet: 'kumpas', belge: 'K', aletUMm: 0.02, bagimsiz: false });
  const r = gate([k1, k2, kumpas(ph, 100)]);
  assert.equal(r.status, 'REJECTED');
  const m = r.nedenler.map((x) => x.metin).join(' | ');
  assert.match(m, /kalibrasyon belgesi numarası/); assert.match(m, /ölçeklemede kullanılmadı/);
});

await t('ölçek kanıtı: en uzun bağımsız uzunluk / çap ölçüsünden ppm; ölçü yoksa doğrulanmamış', () => {
  const o = OK.olcekKaniti([kumpas(pd, 50.01), kumpas(ph, 100.05)], { sinirPpm: 1000 });
  assert.equal(o.verified, true); assert.equal(o.basedOn, 'k-p0.h'); near(o.errorPpm, (100 - 100.05) / 100.05 * 1e6, 1e-6);
  assert.equal(OK.olcekKaniti([]).verified, false);
  assert.equal(gate([kumpas(pd, 50.01), kumpas(pdi, 39.99), kumpas(ph, 100.0)], { olcek: OK.olcekKaniti([kumpas(ph, 100.0)], { sinirPpm: 1 }) }).status, 'EVIDENCE_PASS');
  const as = OK.olcekKaniti([kumpas(ph, 100.5)], { sinirPpm: 1000 });   // 0,5 mm / 100 mm = %0,5 = 4975 ppm
  assert.ok(Math.abs(as.errorPpm) > 4900);
});

await t('topoloji: kapalı ağ geçerli, açık ağ değil; sapma rengi: 0 yeşil, + kırmızı, − mavi, NaN gri', () => {
  assert.equal(OK.topoloji(measure(mesh)).valid, true);
  assert.equal(OK.topoloji({ closed: false, openEdges: 12 }).valid, false);
  assert.deepEqual(OK.sapmaRengi(0, 1), [34, 197, 94]); assert.deepEqual(OK.sapmaRengi(5, 1), [239, 68, 68]); assert.deepEqual(OK.sapmaRengi(-5, 1), [59, 130, 246]); assert.deepEqual(OK.sapmaRengi(NaN, 1), [148, 163, 184]);
});

await t('özet: projeye yazılan kısa kayıt (durum, sapma, kapsama, üretim izni yok)', () => {
  const k = gate([kumpas(pd, 50.01), kumpas(pdi, 39.99), kumpas(ph, 100.0)]);
  const o = OK.ozet({ rapor: R0, karar: k, checks: [1, 2, 3], tarih: 'x' });
  assert.deepEqual({ ...o, sapma: { ...o.sapma, rmsMm: 0, maxMm: 0, p99Mm: 0 } }, { contract: 'olcum/1', tarih: 'x', durum: 'EVIDENCE_PASS', uretimIzni: false, sapma: { rmsMm: 0, maxMm: 0, p99Mm: 0, nokta: R0.n, yontem: 'mesh+occt-exact' }, kapsama: R0.coverage.ratio, kontrol: 3 });
});

// ---- kamera profili: lens düzeltmesi OpenCV'nin bozulma modeline karşı ----
const require = createRequire(import.meta.url);
let cv = require('../vendor/opencv/opencv.js'); if (cv && typeof cv.then === 'function') cv = await cv;
const PROFIL = { schema: 'camera-calibration/0', imageSize: [4000, 3000], cameraMatrix: [[3100, 0, 2010], [0, 3095, 1490], [0, 0, 1]], distortion: [0.12, -0.31, 0.0008, -0.0006, 0.22], screeningPassed: true, rmsPx: 0.3 };

await t('lens düzeltmesi: OpenCV projectPoints ile bozulan noktalar noktaDuzelt ile ≤ 0,001 px geri gelir; noktaBoz = OpenCV', () => {
  const pts = [], ideal = [];
  for (const [x, y] of [[0.4, 0.3], [-0.6, 0.45], [0.05, -0.02], [-0.3, -0.45], [0.62, -0.47]]) { pts.push(x, y, 1); ideal.push([3100 * x + 2010, 3095 * y + 1490]); }
  const om = cv.matFromArray(5, 1, cv.CV_64FC3, pts), rv = cv.matFromArray(3, 1, cv.CV_64F, [0, 0, 0]), tv = cv.matFromArray(3, 1, cv.CV_64F, [0, 0, 0]);
  const Km = cv.matFromArray(3, 3, cv.CV_64F, PROFIL.cameraMatrix.flat()), Dm = cv.matFromArray(1, 5, cv.CV_64F, PROFIL.distortion), out = new cv.Mat();
  cv.projectPoints(om, rv, tv, Km, Dm, out);
  const q = out.data64F;
  for (let i = 0; i < 5; i++) {
    const bozuk = [q[i * 2], q[i * 2 + 1]];
    const b2 = KP.noktaBoz(PROFIL, ideal[i]);
    near(b2[0], bozuk[0], 1e-6, 'noktaBoz x'); near(b2[1], bozuk[1], 1e-6, 'noktaBoz y');
    const d = KP.noktaDuzelt(PROFIL, bozuk);
    assert.ok(Math.hypot(d[0] - ideal[i][0], d[1] - ideal[i][1]) < 1e-3, `nokta ${i}: ${d} ≉ ${ideal[i]}`);
  }
  for (const m of [om, rv, tv, Km, Dm, out]) m.delete();
});

await t('profil saklama: yalnız elemeden geçen ve fotoğraf boyutu birebir uyan profil kullanılır; geçersiz profil kaydedilmez', () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  assert.equal(KP.eslesenProfil(4000, 3000), null);
  const id = KP.profilKaydet('Poco ana kamera', PROFIL);
  KP.profilKaydet('elenmiş', { ...PROFIL, imageSize: [3000, 4000], screeningPassed: false });
  assert.equal(KP.profiller().length, 2);
  assert.equal(KP.eslesenProfil(4000, 3000).id, id);
  assert.equal(KP.eslesenProfil(3000, 4000), null, 'elemeden geçmeyen ya da döndürülmüş boyut kullanılmaz');
  assert.throws(() => KP.profilKaydet('x', { ...PROFIL, cameraMatrix: [[NaN, 0, 0], [0, 1, 0], [0, 0, 1]] }), /Geçersiz/);
  KP.profilSil(id); assert.equal(KP.eslesenProfil(4000, 3000), null);
  mem.set(KP.KAYIT, 'bozuk json'); assert.deepEqual(KP.profiller(), []);
  delete globalThis.localStorage;
});

console.log(fail ? `\n${fail} başarısız` : '\ntümü geçti');
process.exit(fail ? 1 : 0);
