// Çalıştır: node tests/sapma-occt.test.mjs   (gerçek OCCT WASM çekirdeği yüklenir)
// Sapma haritası uçtan uca: OCCT'de bilinen katı (80×40×60 kutu, Ø20 boydan delik) → OCCT ağı → sapma motoru.
// Beklenen değerler analitik: malzeme = kutu ∖ silindir, işaretli uzaklık = max(d_kutu, −d_silindir) (yüzeye 0,5 mm'den
// yakın ve kenarlardan 1 mm'den uzak noktalarda kesin). Ağ katmanı hatası ≤ ağ toleransı, OCCT katmanı hatası < 1e-6 mm.
import assert from 'node:assert/strict';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { referansHazirla, sapmaHesapla, sapmaRaporu, raporJSON } from '../scan/sapma.js';
import { kesinUzakliklar } from '../scan/sapma-occt.js';
import { sapmaRaporuDogrula, yuzeyKarari } from '../scan/olcum-sozlesmesi.js';

const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });
let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } };

const shape = K.model([
  { type: 'box', w: 80, h: 40, l: 60, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, op: 'add' },
  { type: 'cylinder', d: 20, h: 42, x: 0, y: -1, z: 0, rx: 0, ry: 0, rz: 0, op: 'sub' },
]).shape;
const TOL = 0.05;
const m = K.mesh(shape, TOL, 0.3);
const R = referansHazirla({ positions: m.positions, index: m.index, groups: m.groups, meshToleranceMm: TOL });

const dKutu = (x, y, z) => { const q = [Math.abs(x) - 40, Math.abs(y - 20) - 20, Math.abs(z) - 30]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0); };
const kesin = (x, y, z) => Math.max(dKutu(x, y, z), 10 - Math.hypot(x, z));   // −d_silindir = 10 − r

// belirlenimci örnek noktalar: her yüzeyin üstünde, ±0,4 mm normal yönünde kaydırılmış
let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const P = [], beklenen = [];
const ekle = (x, y, z) => { P.push(x, y, z); beklenen.push(kesin(x, y, z)); };
for (let i = 0; i < 1500; i++) {
  const off = (rnd() - 0.5) * 0.8, k = Math.floor(rnd() * 5);
  if (k === 0) { const y = 1 + rnd() * 38, z = -29 + rnd() * 58; ekle(40 + off, y, z); }                       // +X yüzü
  else if (k === 1) { const x = -39 + rnd() * 78, z = -29 + rnd() * 58; if (Math.hypot(x, z) > 11.5) ekle(x, 40 + off, z); }   // üst yüz
  else if (k === 2) { const x = -39 + rnd() * 78, y = 1 + rnd() * 38; ekle(x, y, -30 - off); }                  // −Z yüzü
  else { const a = rnd() * 2 * Math.PI, y = 1.5 + rnd() * 37, r = 10 - off; ekle(r * Math.cos(a), y, r * Math.sin(a)); }   // delik duvarı
}
const N = beklenen.length;

t(`OCCT ağı kapalı ve yönlü (${R.nT} üçgen, ${m.groups.length} B-Rep yüzü)`, () => { assert.equal(R.quality.closed, true, JSON.stringify(R.quality)); assert.equal(m.groups.length, 7); });

const ag = sapmaHesapla(R, P);
t(`ağ katmanı: ${N} noktada hata ≤ ağ toleransı (${TOL} mm), işaret doğru`, () => {
  let maxE = 0, yanlis = 0;
  for (let i = 0; i < N; i++) {
    maxE = Math.max(maxE, Math.abs(ag.d[i] - beklenen[i]));
    if (Math.abs(beklenen[i]) > TOL && Math.sign(ag.d[i]) !== Math.sign(beklenen[i])) yanlis++;
  }
  console.log(`      (ağ katmanı en büyük hata: ${maxE.toExponential(2)} mm)`);
  assert.ok(maxE <= TOL, `en büyük hata ${maxE}`); assert.equal(yanlis, 0);
});
t('ağ katmanı: düzlem yüzlerde hata ~0 (ağ = kesin yüzey)', () => {
  let maxE = 0;
  for (let i = 0; i < N; i++) { const r = Math.hypot(P[i * 3], P[i * 3 + 2]); if (r > 11.5) maxE = Math.max(maxE, Math.abs(ag.d[i] - beklenen[i])); }
  assert.ok(maxE < 1e-4, `düzlem yüz hatası ${maxE}`);
});

const ex = kesinUzakliklar(K, shape, P, { meshToleranceMm: TOL, signed: ag.d });
t(`OCCT kesin katman: hata < 1e-6 mm (${ex.done} nokta, ${(ex.ms / Math.max(1, ex.done)).toFixed(3)} ms/nokta)`, () => {
  assert.equal(ex.done, N); assert.equal(ex.failed, 0);
  let maxE = 0;
  for (let i = 0; i < N; i++) maxE = Math.max(maxE, Math.abs(ex.abs[i] - Math.abs(beklenen[i])));
  console.log(`      (OCCT kesin katman en büyük hata: ${maxE.toExponential(2)} mm)`);
  assert.ok(maxE < 1e-6, `en büyük hata ${maxE}`);
});
t('işareti belirsiz noktalar yalnız ağ toleransı içindekiler', () => {
  for (let i = 0; i < N; i++) if (ex.ambiguous[i]) assert.ok(ex.abs[i] <= TOL + 1e-9, `nokta ${i}: ${ex.abs[i]}`);
  const say = ex.ambiguous.reduce((a, b) => a + b, 0), bek = beklenen.filter((d) => Math.abs(d) <= TOL).length;
  assert.equal(say, bek);
});
t('kesin rapor: işaret ağdan, büyüklük OCCT\'den; işaret belirsiz olmayanların tümü doğru', () => {
  const r = sapmaRaporu(R, P, { exact: ex, coverageRadiusMm: 2 });
  assert.equal(r.method, 'mesh+occt-exact');
  for (let i = 0; i < N; i++) if (!ex.ambiguous[i]) assert.ok(Math.abs(r.perPoint.d[i] - beklenen[i]) < 1e-6, `nokta ${i}`);
  assert.deepEqual(sapmaRaporuDogrula(raporJSON(r)).errors, []);
  assert.equal(r.uncertaintyContributions.length, 0);
});
t('süre bütçesi aşılırsa kalan noktalar NaN ve sayılı (sessiz kesme yok)', () => {
  const r = kesinUzakliklar(K, shape, P, { budgetMs: 0 });
  assert.equal(r.done + r.failed + r.skipped, N); assert.ok(r.skipped > 0);
  assert.ok(Number.isNaN(r.abs[N - 1]));
});

// Bilinen hata enjeksiyonu: +X yüzü 0,1 mm dışarıda taranmış (model 0,1 mm kısa); diğer yüzeyler σ = 0,01 gürültülü
t('enjekte edilen 0,1 mm yüz kayması yüz bazında bulunur, diğer yüzler etkilenmez', () => {
  let g = 21; const rn = () => ((g = (g * 16807) % 2147483647) / 2147483647);
  const gs = () => Math.sqrt(-2 * Math.log(rn() + 1e-12)) * Math.cos(2 * Math.PI * rn());
  const Q = [];
  for (let i = 0; i < 4000; i++) {
    const k = Math.floor(rn() * 3), e = gs() * 0.01;
    if (k === 0) Q.push(40 + 0.1 + e, 1 + rn() * 38, -29 + rn() * 58);
    else if (k === 1) Q.push(-40 - e, 1 + rn() * 38, -29 + rn() * 58);
    else Q.push(-39 + rn() * 78, 1 + rn() * 38, 30 + e);
  }
  const r = raporJSON(sapmaRaporu(R, Q, { coverageRadiusMm: 2 }));
  const fx = (pt) => sapmaHesapla(R, pt).face[0];
  const yuz = (f) => r.perFace.find((x) => x.face === f);
  const px = yuz(fx([41, 20, 0])), mx = yuz(fx([-41, 20, 0])), pz = yuz(fx([0, 20, 31]));
  assert.ok(Math.abs(px.signed.mean - 0.1) < 0.002, `+X ortalama ${px.signed.mean}`);
  assert.ok(Math.abs(mx.signed.mean) < 0.002 && Math.abs(pz.signed.mean) < 0.002, `${mx.signed.mean} ${pz.signed.mean}`);
  assert.ok(Math.abs(mx.signed.std - 0.01) < 0.002, `−X std ${mx.signed.std}`);
  assert.ok(r.coverage.ratio > 0.3 && r.coverage.ratio < 0.5, `kapsama ${r.coverage.ratio}`);   // 3 yüz / 7: alanca ≈ %40
});

// Başarısız noktaların güvenli yönetimi (ChatGPT denetimi ek isteği)
t('geçersiz nokta (NaN) → status 1, sayılır; diğerleri hesaplanır', () => {
  const r = kesinUzakliklar(K, shape, [45, 20, 0, NaN, 1, 1, 30, 20, 0]);
  assert.deepEqual(Array.from(r.status), [0, 1, 0]); assert.equal(r.failed, 1); assert.ok(Number.isNaN(r.abs[1]));
  assert.ok(Math.abs(r.abs[0] - 5) < 1e-9 && Math.abs(r.abs[2] - 10) < 1e-9);
});
t('geçersiz şekil → bütün noktalar başarısız, istisna yok', () => {
  for (const sh of [null, undefined, {}, new K.oc.TopoDS_Shape()]) {
    const r = kesinUzakliklar(K, sh, [45, 20, 0, 1, 1, 1]);
    assert.equal(r.failed, 2); assert.deepEqual(Array.from(r.status), [1, 1]);
  }
});
t('başarısız / atlanan noktalar raporda ayrı sayılır, istatistiğe girmez, kabul engellenir', () => {
  const pts = [45, 20, 0, NaN, 1, 1, 30, 20, 0, 40.01, 10, 10];
  const ex2 = kesinUzakliklar(K, shape, pts, { meshToleranceMm: TOL });
  ex2.status[3] = 2; ex2.abs[3] = NaN;   // son nokta bütçe nedeniyle atlanmış gibi
  const r = raporJSON(sapmaRaporu(R, pts, { exact: ex2, coverageRadiusMm: 2 }));
  assert.deepEqual([r.points, r.n, r.unmatched, r.exactFailed, r.exactSkipped], [4, 2, 1, 0, 1]);
  assert.deepEqual(sapmaRaporuDogrula(r).errors, []);
  const k = yuzeyKarari({ report: r, tolerance: { lowerMm: -20, upperMm: 20 }, scanUncertainty: { expandedMm: 0.004, k: 2, components: [{ name: 'tarayıcı', uMm: 0.002, type: 'B', basis: 'calibration' }] } });
  assert.equal(k.decision, 'indeterminate'); assert.ok(k.reasons.some((x) => x.code === 'POINTS_NOT_EVALUATED'));
});

K.free();
if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nsapma-occt: hepsi geçti');
