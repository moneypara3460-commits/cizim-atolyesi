// Çalıştır: node tests/olcum-sozlesmesi.test.mjs
// Ortak ölçüm sözleşmesi (olcum/1): karar kuralı, belirsizlik birleştirme, ölçülen / tahmin ayrımı, doğrulayıcılar.
import assert from 'node:assert/strict';
import * as S from '../scan/olcum-sozlesmesi.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } };
const tol = (a, b) => ({ lowerMm: a, upperMm: b });
const karar = (e, U, T) => S.toleransKarari({ errorMm: e, expandedMm: U, tolerance: T }).decision;
const iz = { instrument: 'dijital mikrometre 0–25 mm', certificate: 'KAL-0001' };
// bütçeli belirsizlik: tek bileşen, U = k·u (olcum/1: bütçesiz belirsizlik ölçüm kanıtı sayılmaz)
const B = (uMm, basis = 'certificate', k = 2) => ({ expandedMm: k * uMm, k, components: [{ name: 'alet', uMm, type: 'B', basis }] });
const kontrol = (o = {}) => ({ id: 'c1', quantity: 'diameter', measuredMm: 10, modelMm: 10.01, unit: 'mm', tolerance: tol(-0.05, 0.05), uncertainty: B(0.002), independent: true, source: 'reference', traceability: iz, ...o });

// ---- karar kuralı ----
t('tam sınır: 0,03 + U 0,02 = 0,05 → kabul (kayan nokta hatası yok)', () => {
  for (const [e, U] of [[0.03, 0.02], [0.04, 0.01], [0.02, 0.03], [0.035, 0.015], [0.045, 0.005]]) assert.equal(karar(e, U, tol(-0.05, 0.05)), 'accept', `${e}+${U}`);
});
t('tam sınır eksi yönde: −0,03 − U 0,02 = −0,05 → kabul', () => assert.equal(karar(-0.03, 0.02, tol(-0.05, 0.05)), 'accept'));
t('1 nm aşım → kabul değil', () => assert.equal(karar(0.030001, 0.02, tol(-0.05, 0.05)), 'indeterminate'));
t('belirsizlik dahil kesin dışarıda → red', () => { assert.equal(karar(0.08, 0.02, tol(-0.05, 0.05)), 'reject'); assert.equal(karar(-0.08, 0.02, tol(-0.05, 0.05)), 'reject'); });
t('tolerans içinde ama koruma bandına takılıyor → belirsiz', () => assert.equal(karar(0.04, 0.02, tol(-0.05, 0.05)), 'indeterminate'));
t('sınırın dışında ama belirsizlik sınıra değiyor → belirsiz (red değil)', () => assert.equal(karar(0.06, 0.02, tol(-0.05, 0.05)), 'indeterminate'));
t('model küçükse (eksi hata) doğru yönde değerlendirilir', () => { assert.equal(karar(-0.06, 0.005, tol(-0.05, 0.05)), 'reject'); assert.equal(karar(-0.06, 0.005, tol(-0.1, 0)), 'accept'); });
t('tek yönlü tolerans +0,1 / 0: eksi hata red', () => { assert.equal(karar(-0.02, 0.005, tol(0, 0.1)), 'reject'); assert.equal(karar(0.05, 0.005, tol(0, 0.1)), 'accept'); });
t('2U ≥ tolerans genişliği → ölçüm yetersiz', () => { assert.equal(karar(0, 0.05, tol(-0.05, 0.05)), 'insufficient'); assert.equal(karar(0, 0.06, tol(-0.05, 0.05)), 'insufficient'); });
t('koruma sınırları raporlanır', () => { const r = S.toleransKarari({ errorMm: 0, expandedMm: 0.01, tolerance: tol(-0.05, 0.05) }); assert.equal(r.lowerGuardMm, -0.04); assert.equal(r.upperGuardMm, 0.04); });
t('geçersiz girdi çökmez, invalid döner', () => {
  for (const g of [undefined, null, {}, { errorMm: NaN, expandedMm: 0.01, tolerance: tol(-1, 1) }, { errorMm: 0, expandedMm: 0.01, tolerance: tol(1, -1) }, { errorMm: 0, expandedMm: -1, tolerance: tol(-1, 1) }, { errorMm: '0', expandedMm: 0.01, tolerance: tol(-1, 1) }])
    assert.equal(S.toleransKarari(g ?? undefined).decision, 'invalid');
});
t('nm dönüşümü: güvenli tamsayı dışı → null', () => { assert.equal(S.nm(0.1 + 0.2), 300000); assert.equal(S.nm(1e12), null); assert.equal(S.nm(Infinity), null); });

// ---- belirsizlik ----
t('bileşenler kareler toplamının kökü, U = k·u', () => {
  const r = S.belirsizlikBirlestir([{ name: 'alet', uMm: 0.003, type: 'B', basis: 'certificate' }, { name: 'tekrar', uMm: 0.004, type: 'A', basis: 'repeatability' }], 2);
  assert.ok(r.ok); assert.ok(Math.abs(r.standardMm - 0.005) < 1e-15); assert.ok(Math.abs(r.expandedMm - 0.01) < 1e-15); assert.equal(r.assumption, 'uncorrelated');
});
t('dikdörtgen a/√3, çözünürlük r/√12, tekrar s/√n', () => {
  assert.ok(Math.abs(S.dikdortgenU(0.01) - 0.01 / Math.sqrt(3)) < 1e-18);
  assert.ok(Math.abs(S.cozunurlukU(0.001) - 0.001 / Math.sqrt(12)) < 1e-18);
  const u = S.tekrarU([10.00, 10.02, 10.01, 9.99, 10.03]);   // s = 0,015811…, n = 5
  assert.ok(Math.abs(u - 0.015811388300841896 / Math.sqrt(5)) < 1e-12);
  assert.equal(S.tekrarU([10]), null); assert.equal(S.tekrarU([1, NaN]), null);
});
t('hatalı bileşen listesi reddedilir', () => {
  assert.equal(S.belirsizlikBirlestir([]).ok, false);
  assert.equal(S.belirsizlikBirlestir([{ name: 'a', uMm: -1, type: 'B', basis: 'certificate' }]).ok, false);
  assert.equal(S.belirsizlikBirlestir([{ name: 'a', uMm: 0.1, type: 'C', basis: 'certificate' }]).ok, false);
  assert.equal(S.belirsizlikBirlestir([{ name: 'a', uMm: 0.1, type: 'A', basis: 'repeatability' }], 0).ok, false);
  assert.equal(S.belirsizlikBirlestir([{ name: 'a', uMm: 0.1, type: 'A' }]).ok, false);   // dayanak yok
  assert.equal(S.belirsizlikBirlestir(null).ok, false);
});

// geçerli, elle kurulmuş örnek sapma raporu (2 nokta: +0,05 ve −0,03)
const ist = (a) => { const v = a.slice(), b = v.map(Math.abs).sort((p, q) => p - q), g = v.slice().sort((p, q) => p - q);
  return { n: v.length, signed: { min: g[0], max: g[g.length - 1], mean: v.reduce((x, y) => x + y, 0) / v.length, std: 0, p1: g[0], p99: g[g.length - 1] }, abs: { mean: b.reduce((x, y) => x + y, 0) / b.length, rms: Math.sqrt(b.reduce((x, y) => x + y * y, 0) / b.length), p50: b[0], p95: b[b.length - 1], p99: b[b.length - 1], max: b[b.length - 1] } }; };
const RAPOR = (d = [0.05, -0.03], o = {}) => ({ contract: 'olcum/1', unit: 'mm', method: 'mesh', points: d.length, n: d.length, unmatched: 0, exactFailed: 0, exactSkipped: 0, ambiguousSign: 0, ambiguousAbsMaxMm: 0,
  reference: { kind: 'brep-tessellation', meshToleranceMm: 0, quality: { signReliable: true } }, stats: ist(d), perFace: [{ face: 0, ...ist(d) }], coverage: { ratio: 0.9 },
  uncertaintyContributions: [{ name: 'referans ağ kiriş sapması', uMm: 0, type: 'B', basis: 'mesh' }], ...o });

// ---- ölçülen / tahmin ----
t('referans ölçü: izlenebilirlik + belirsizlik varsa ölçülen, yoksa tahmini', () => {
  const u = B(0.002);
  assert.equal(S.degerDurumu({ source: 'reference', uncertainty: u, traceability: iz }), 'measured');
  assert.equal(S.degerDurumu({ source: 'reference', uncertainty: u }), 'estimated');
  assert.equal(S.degerDurumu({ source: 'reference', traceability: iz }), 'estimated');
  assert.equal(S.degerDurumu({ source: 'reference', uncertainty: u, traceability: { instrument: 'kumpas', certificate: '  ' } }), 'estimated');
});
t('verilen status alanı yok sayılır (beyanla ölçülen olunmaz)', () => assert.equal(S.degerDurumu({ source: 'estimate', status: 'measured' }), 'estimated'));
t('yapay zekâ / beyan / bilinmeyen kaynak → tahmini, tasarım → nominal', () => {
  assert.equal(S.degerDurumu({ source: 'estimate', uncertainty: B(0.05) }), 'estimated');
  assert.equal(S.degerDurumu({ source: 'declared' }), 'estimated');
  assert.equal(S.degerDurumu({ source: 'magic' }), 'estimated');
  assert.equal(S.degerDurumu(null), 'estimated');
  assert.equal(S.degerDurumu({ source: 'design' }), 'nominal');
});
t('türetilmiş değer en zayıf girdisi kadar güçlü', () => {
  assert.equal(S.enZayifDurum(['measured', 'measured']), 'measured');
  assert.equal(S.enZayifDurum(['measured', 'derived']), 'derived');
  assert.equal(S.enZayifDurum(['measured', 'estimated', 'derived']), 'estimated');
  assert.equal(S.enZayifDurum(['measured', 'nominal']), 'measured');
  assert.equal(S.enZayifDurum(['nominal']), 'nominal');
  assert.equal(S.enZayifDurum([]), 'estimated');
  assert.equal(S.enZayifDurum(['measured', 'bogus']), 'estimated');
});
const tarama = { id: 'scan-1', source: 'scan', uncertainty: B(0.01, 'calibration') };
t('uydurma parametresi tarama kaynağı belirtilmezse tahmini', () => {
  const u = B(0.01, 'algorithm');
  assert.equal(S.ogeDurumu({ id: 'f', type: 'cylinder', params: { d: { value: 10, unit: 'mm', source: 'fit', uncertainty: u } } }).status, 'estimated');
  assert.equal(S.ogeDurumu({ id: 'f', type: 'cylinder', derivedFrom: ['scan-1'], params: { d: { value: 10, unit: 'mm', source: 'fit', uncertainty: u } } }, { sources: [tarama] }).status, 'derived');
});
t('öğe durumu parametrelerin en zayıfı; ayır() alan alan listeler', () => {
  const u = B(0.01, 'algorithm');
  const f = [
    { id: 'delik1', type: 'cylinder', derivedFrom: ['scan-1'], params: { d: { value: 10, source: 'fit', uncertainty: u }, derinlik: { value: 20, source: 'estimate' } } },
    { id: 'blok', type: 'box', params: { w: { value: 80, source: 'reference', uncertainty: u, traceability: iz }, h: { value: 40, source: 'design' } } },
  ];
  assert.equal(S.ogeDurumu(f[0], { sources: [tarama] }).status, 'estimated');
  assert.equal(S.ogeDurumu(f[1]).status, 'measured');
  assert.deepEqual(S.ayir(f, { sources: [tarama] }), { measured: ['blok.w'], derived: ['delik1.d'], estimated: ['delik1.derinlik'], nominal: ['blok.h'] });
  assert.deepEqual(S.ayir(null), { measured: [], derived: [], estimated: [], nominal: [] });
});

// ---- doğrulayıcılar ----
t('geçerli kontrol kabul edilir', () => assert.deepEqual(S.kontrolDogrula(kontrol()).errors, []));
t("birim 'inch' reddedilir", () => assert.ok(S.kontrolDogrula(kontrol({ unit: 'inch' })).errors.some((e) => e.code === 'BAD_UNIT')));
t('birim yazılmamışsa reddedilir', () => assert.ok(S.kontrolDogrula(kontrol({ unit: undefined })).errors.some((e) => e.code === 'BAD_UNIT')));
t('konum ölçüsü eksi olabilir, çap olamaz', () => {
  assert.equal(S.kontrolDogrula(kontrol({ quantity: 'position', measuredMm: -5, modelMm: -5.01 })).valid, true);
  assert.ok(S.kontrolDogrula(kontrol({ measuredMm: -5 })).errors.some((e) => e.code === 'NEGATIVE'));
  assert.ok(S.kontrolDogrula(kontrol({ modelMm: -5 })).errors.some((e) => e.path === 'check.modelMm' && e.code === 'NEGATIVE'));
});
t('bağımsız değil / referans değil / izlenebilirlik yok → her biri ayrı kodla', () => {
  const k = (o) => S.kontrolDogrula(kontrol(o)).errors.map((e) => e.code);
  assert.ok(k({ independent: undefined }).includes('NOT_INDEPENDENT'));
  assert.ok(k({ independent: 'true' }).includes('NOT_INDEPENDENT'));
  assert.ok(k({ source: 'scan' }).includes('NOT_REFERENCE'));
  assert.ok(k({ traceability: undefined }).includes('NO_TRACEABILITY'));
});
t('boş / metin olmayan kimlik reddedilir', () => { for (const id of ['', '  ', 7, undefined]) assert.ok(S.kontrolDogrula(kontrol({ id })).errors.some((e) => e.path === 'check.id')); });
t('sıfır belirsizlik ve ters tolerans reddedilir', () => {
  assert.ok(S.kontrolDogrula(kontrol({ uncertainty: { ...B(0.002), expandedMm: 0 } })).errors.some((e) => e.code === 'NOT_POSITIVE'));
  assert.ok(S.kontrolDogrula(kontrol({ tolerance: tol(0.05, -0.05) })).errors.some((e) => e.code === 'TOLERANCE_ORDER'));
  assert.ok(S.kontrolDogrula(kontrol({ tolerance: tol(0.05, 0.05) })).errors.some((e) => e.code === 'TOLERANCE_ORDER'));
});
t('null, dizi, sayı girdileri çökmez', () => { for (const g of [null, undefined, [], 3, 'x']) { assert.equal(S.kontrolDogrula(g).valid, false); assert.equal(S.kapiGirdisiDogrula(g).valid, false); assert.equal(S.sapmaRaporuDogrula(g).valid, false); } });
t('hata yolu hangi kontrolün bozuk olduğunu gösterir', () => {
  const g = { contract: 'olcum/1', unit: 'mm', checks: [kontrol(), kontrol({ id: 'c2', independent: false })], deviation: null, scale: { verified: true, source: 'charuco' }, topology: { valid: true, source: 'occt-check' } };
  const r = S.kapiGirdisiDogrula(g);
  assert.equal(r.valid, false); assert.deepEqual(r.errors.map((e) => e.path), ['checks[1].independent']);
});
t('tekrar eden kontrol kimliği reddedilir', () => {
  const g = { contract: 'olcum/1', unit: 'mm', checks: [kontrol(), kontrol()], scale: { source: 'x' }, topology: { source: 'y' } };
  assert.ok(S.kapiGirdisiDogrula(g).errors.some((e) => e.code === 'DUPLICATE_ID'));
});
t('sapma raporu: sürüm, birim, yöntem, kapsama aralığı denetlenir', () => {
  const r = RAPOR();
  assert.deepEqual(S.sapmaRaporuDogrula(r).errors, []);
  const kod = (o) => S.sapmaRaporuDogrula({ ...r, ...o }).errors.map((e) => e.code);
  assert.ok(kod({ contract: 'olcum/0' }).includes('BAD_CONTRACT'));
  assert.ok(kod({ unit: 'cm' }).includes('BAD_UNIT'));
  assert.ok(kod({ method: 'ai' }).includes('BAD_ENUM'));
  assert.ok(kod({ coverage: { ratio: 1.2 } }).includes('NOT_FINITE'));
  assert.ok(kod({ stats: { ...RAPOR().stats, abs: { ...RAPOR().stats.abs, max: NaN } } }).includes('NOT_FINITE'));
});
t('sözleşme sürümü yanlışsa reddedilir', () => assert.ok(S.kapiGirdisiDogrula({ contract: 'olcum/0', unit: 'mm', checks: [], scale: { source: 'x' }, topology: { source: 'y' } }).errors.some((e) => e.code === 'BAD_CONTRACT')));

// ---- V0 geçiş dönüştürücüsü ----
const v1 = (checks, features = []) => ({ contract: 'olcum/1', unit: 'mm', checks, deviation: null, coverage: { ratio: 0.97, minRequired: 0.95 }, scale: { verified: true, source: 'charuco' }, topology: { valid: true, source: 'occt-check' }, features });
t('V0 dönüştürücü: simetrik tek tolerans aktarılır', () => {
  const r = S.v0Girdisi(v1([kontrol(), kontrol({ id: 'c2' }), kontrol({ id: 'c3' })]));
  assert.ok(r.input); assert.equal(r.input.toleranceMm, 0.05); assert.equal(r.input.coverageComplete, true); assert.equal(r.input.inferredCriticalGeometry, false);
  assert.equal(r.input.checks[0].expandedUncertaintyMm, 0.004);
  assert.equal(r.input.toleranceMm, 0.05);
});
t('V0 dönüştürücü: asimetrik ya da farklı tolerans aktarılmaz (null + neden)', () => {
  assert.equal(S.v0Girdisi(v1([kontrol({ tolerance: tol(0, 0.1) })])).input, null);
  assert.equal(S.v0Girdisi(v1([kontrol(), kontrol({ id: 'c2', tolerance: tol(-0.1, 0.1) })])).input, null);
});
t('V0 dönüştürücü: tahmini öğe varsa inferredCriticalGeometry true', () => {
  const r = S.v0Girdisi(v1([kontrol()], [{ id: 'd', type: 'cylinder', params: { d: { value: 8, source: 'estimate' } } }]));
  assert.equal(r.input.inferredCriticalGeometry, true);
});

if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nolcum-sozlesmesi: hepsi geçti');
