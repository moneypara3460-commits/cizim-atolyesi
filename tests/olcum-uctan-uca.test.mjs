// Çalıştır: node tests/olcum-uctan-uca.test.mjs   (gerçek OCCT WASM)
// Uçtan uca: OCCT parçası → tarama benzetimi → işçinin 'deviation' işlemi (scan/sapma-is.js, Claude) →
// Precision Gate V1 (scan/precision-gate.js, ChatGPT). Kapıya sapma raporu ELLE YAZILMAZ; OCCT işinin gerçek çıktısı verilir.
import assert from 'node:assert/strict';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { runOp } from '../occt-ops.js';
import { evaluatePrecisionV1 } from '../scan/precision-gate.js';

const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });
let fail = 0;
const t = async (name, fn) => { try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } finally { K.free(); } };

const p = (o) => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, op: 'add', ...o });
// Radyuslu blok 60×40×50 + Ø20 boydan delik
const DESCS = [p({ type: 'box', w: 60, h: 40, l: 50, r: 4 }), p({ type: 'cylinder', d: 20, h: 44, y: -2, op: 'sub' })];
const B = (uMm, basis) => ({ expandedMm: 2 * uMm, k: 2, components: [{ name: 'alet', uMm, type: 'B', basis }] });

// Tarama benzetimi: ince ağda alan orantılı yüzey noktaları + normal yönünde gürültü (σ) + isteğe bağlı bir yüze kayma
function tarama({ n = 20000, sigma = 0.004, kayma = 0, kaymaYuzu = null, seed = 5 } = {}) {
  const m = K.mesh(K.model(DESCS).shape, 0.002, 0.1), P = m.positions, I = m.index, nT = I.length / 3;
  const yuzu = new Int32Array(nT); for (const g of m.groups) for (let i = g.start / 3; i < (g.start + g.count) / 3; i++) yuzu[i] = g.face;
  const cum = new Float64Array(nT + 1), N = new Float64Array(nT * 3);
  for (let t2 = 0; t2 < nT; t2++) {
    const a = I[t2 * 3] * 3, b = I[t2 * 3 + 1] * 3, c = I[t2 * 3 + 2] * 3;
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x) || 1;
    cum[t2 + 1] = cum[t2] + l / 2; N.set([x[0] / l, x[1] / l, x[2] / l], t2 * 3);
  }
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const pts = new Float64Array(n * 3); let tt = 0;
  for (let i = 0; i < n; i++) {
    const h = ((i + rnd()) / n) * cum[nT]; while (tt < nT - 1 && cum[tt + 1] < h) tt++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = I[tt * 3] * 3, b = I[tt * 3 + 1] * 3, c = I[tt * 3 + 2] * 3, w = 1 - u - v;
    const dl = Math.max(-3 * sigma, Math.min(3 * sigma, gs() * sigma)) + (kaymaYuzu !== null && yuzu[tt] === kaymaYuzu ? kayma : 0);
    for (let k = 0; k < 3; k++) pts[i * 3 + k] = w * P[a + k] + u * P[b + k] + v * P[c + k] + N[tt * 3 + k] * dl;
  }
  return pts;
}

// Kapı girdisi: gerçek sapma raporu + bağımsız referans kontrol ölçüleri (kumpas / mikrometre — benzetim)
function kapiGirdisi(rap, { coverageMin = 0.95 } = {}) {
  const u = B(0.002, 'certificate');
  const tarama = { id: 'tarama-1', source: 'scan', uncertainty: B(0.003, 'calibration') };
  const fit = (value) => ({ value, unit: 'mm', source: 'fit', uncertainty: B(0.004, 'algorithm') });
  return {
    contract: 'olcum/1', unit: 'mm',
    checks: [
      { id: 'k1', feature: 'blok', quantity: 'length', measuredMm: 60.002, modelMm: 60, unit: 'mm', tolerance: { lowerMm: -0.05, upperMm: 0.05 }, uncertainty: u, independent: true, source: 'reference', traceability: { instrument: 'dijital kumpas', certificate: 'TEST-ONLY' } },
      { id: 'k2', feature: 'blok', quantity: 'distance', measuredMm: 40.001, modelMm: 40, unit: 'mm', tolerance: { lowerMm: -0.05, upperMm: 0.05 }, uncertainty: u, independent: true, source: 'reference', traceability: { instrument: 'dijital kumpas', certificate: 'TEST-ONLY' } },
      { id: 'k3', feature: 'delik', quantity: 'diameter', measuredMm: 20.003, modelMm: 20, unit: 'mm', tolerance: { lowerMm: -0.02, upperMm: 0.02 }, uncertainty: u, independent: true, source: 'reference', traceability: { instrument: 'iç mikrometre', certificate: 'TEST-ONLY' } },
    ],
    sources: [tarama],
    features: [
      { id: 'blok', type: 'box', derivedFrom: ['tarama-1'], params: { w: fit(60), h: fit(40), l: fit(50) } },
      { id: 'delik', type: 'cylinder', derivedFrom: ['tarama-1'], params: { d: fit(20) } },
    ],
    scale: { verified: true, source: 'charuco', errorPpm: 20, maxErrorPpm: 100 },
    topology: { valid: true, source: 'occt-check' },
    coverage: { ratio: rap.coverage.ratio, minRequired: coverageMin },
    surfaceTolerance: { lowerMm: -0.05, upperMm: 0.05 },
    scanUncertainty: B(0.003, 'calibration'),
    deviation: rap,
  };
}

const iyi = tarama();
let rapIyi;
await t("doğru taranmış parça: gerçek OCCT raporu (auto) → EVIDENCE_PASS", async () => {
  const r = await runOp(K, 'deviation', { descs: DESCS, points: iyi, exact: 'auto', coverageRadiusMm: 1.5 });
  rapIyi = r.report;
  const g = evaluatePrecisionV1(kapiGirdisi(rapIyi, { coverageMin: Math.min(0.95, rapIyi.coverage.ratio) }));
  assert.equal(g.status, 'EVIDENCE_PASS', JSON.stringify(g.reasons));
  assert.equal(g.productionAuthorized, false);
  assert.equal(g.surface.decision, 'accept');
});
await t('ağ hatası kanıtı (meshDeviation) gerçek raporda kapının beklediği biçimde', async () => {
  const md = rapIyi.reference.meshDeviation;
  assert.ok(Number.isSafeInteger(md.boundExceeded) && md.boundExceeded === 0, JSON.stringify(md));
  assert.ok(md.samples > 0 && md.failedSamples === 0 && md.boundMm > 0);
});
await t('bir yüzü 0,1 mm kaymış tarama → REJECTED (yüzey kararı reject)', async () => {
  const r = await runOp(K, 'deviation', { descs: DESCS, points: tarama({ kayma: 0.1, kaymaYuzu: 0 }), exact: 'auto', coverageRadiusMm: 1.5 });
  const g = evaluatePrecisionV1(kapiGirdisi(r.report, { coverageMin: Math.min(0.95, r.report.coverage.ratio) }));
  assert.equal(g.status, 'REJECTED', JSON.stringify(g.reasons)); assert.equal(g.surface.decision, 'reject');
});
await t("yalnız ağ ('none') raporu → NOT_MEASURED (kesin CAD uzaklığı gerekli)", async () => {
  const r = await runOp(K, 'deviation', { descs: DESCS, points: iyi, exact: 'none', coverageRadiusMm: 1.5 });
  const g = evaluatePrecisionV1(kapiGirdisi(r.report, { coverageMin: Math.min(0.95, r.report.coverage.ratio) }));
  assert.equal(g.status, 'NOT_MEASURED'); assert.ok(g.reasons.some((x) => x.code === 'EXACT_SURFACE_REQUIRED'));
});
await t('süre bütçesi aşılan kesin hesap → NOT_MEASURED (değerlendirilmeyen nokta)', async () => {
  const r = await runOp(K, 'deviation', { descs: DESCS, points: iyi, exact: 'all', budgetMs: 0, coverageRadiusMm: 1.5 });
  const g = evaluatePrecisionV1(kapiGirdisi(r.report, { coverageMin: Math.min(0.95, r.report.coverage.ratio) }));
  assert.notEqual(g.status, 'EVIDENCE_PASS'); assert.ok(g.reasons.some((x) => x.code === 'POINTS_NOT_EVALUATED'));
});
await t('yarım taranmış parça → kapsama yetersiz, EVIDENCE_PASS yok', async () => {
  const yarim = iyi.filter((_, i) => iyi[Math.floor(i / 3) * 3] > 0);   // yalnız x > 0 yarısı
  const r = await runOp(K, 'deviation', { descs: DESCS, points: yarim, exact: 'auto', coverageRadiusMm: 1.5 });
  const g = evaluatePrecisionV1(kapiGirdisi(r.report, { coverageMin: 0.95 }));
  assert.notEqual(g.status, 'EVIDENCE_PASS'); assert.ok(g.reasons.some((x) => x.code === 'COVERAGE_LOW'), JSON.stringify(g.reasons));
});
await t('JSON gidiş-dönüşü (işçi → ana iş parçacığı → kapı) sonucu değiştirmez', async () => {
  const a = evaluatePrecisionV1(kapiGirdisi(rapIyi, { coverageMin: Math.min(0.95, rapIyi.coverage.ratio) }));
  const b = evaluatePrecisionV1(JSON.parse(JSON.stringify(kapiGirdisi(rapIyi, { coverageMin: Math.min(0.95, rapIyi.coverage.ratio) }))));
  assert.deepEqual(a, b);
});

if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nolcum-uctan-uca: hepsi geçti');
