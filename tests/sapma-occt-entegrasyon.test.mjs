// Çalıştır: node tests/sapma-occt-entegrasyon.test.mjs   (gerçek OCCT WASM çekirdeği)
// Bütünleşik test: tarayıcı işçisinin kullandığı occt-ops.js 'deviation' işlemi aynen çağrılır (runOp).
// Karmaşık parçalar: radyuslu delikli blok, pahlı flanş, dönel mil (koni + küre), 100 delikli plaka.
// Doğruluk ölçütü (gerçek mühendislik hatalarına odaklı):
//   1) 'auto' kipi, her noktayı bütün katıya OCCT ile soran 'all' kipiyle aynı sonucu verir (|fark| ≤ 1e-6 mm, işaret aynı).
//   2) 'none' (yalnız ağ) hatası, işin ÖLÇTÜĞÜ ağ hatası sınırını (boundMm) aşmaz; kesin hesapta sınır aşımı yok.
//   3) İşaret: üretim yönüyle uyuşmayan her nokta, motordan bağımsız ışın sayma (ince ağ, tek yönlü ışın, kesişme
//      paritesi) ile denetlenir; gerçek işaret hatası = motorun işareti paritenin söylediği iç/dışa uymuyor.
//      (Teğet kama bölgelerinde benzetimin "dışarı" kaydırdığı nokta komşu malzemeye girebilir: bu benzetim hatasıdır.)
//   4) Rapor sözleşmeye uygun; BREP girdisi parça tanımıyla aynı sonucu verir; bütçe aşımı kabulü engeller.
import assert from 'node:assert/strict';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { runOp } from '../occt-ops.js';
import { sapmaRaporuDogrula, yuzeyKarari } from '../scan/olcum-sozlesmesi.js';

const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });
let fail = 0;
const t = async (name, fn) => { try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } finally { K.free(); } };
const P0 = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
const p = (o) => ({ ...P0, op: 'add', ...o });

export const PARCALAR = {
  'Radyuslu blok + Ø20 delik + 2 cep': [
    p({ type: 'box', w: 60, h: 40, l: 50, r: 4 }),
    p({ type: 'cylinder', d: 20, h: 44, y: -2, op: 'sub' }),
    p({ type: 'box', w: 12, h: 10, l: 30, x: 22, y: 32, op: 'sub', rv: 3 }),
    p({ type: 'box', w: 12, h: 10, l: 30, x: -22, y: 32, op: 'sub', rv: 3 }),
  ],
  'Pahlı flanş + 6 delik + göbek': [
    p({ type: 'cylinder', d: 120, h: 14, c: 2 }),
    p({ type: 'cylinder', d: 50, h: 40, y: 14, r: 3 }),
    ...Array.from({ length: 6 }, (_, i) => p({ type: 'cylinder', d: 11, h: 18, x: 45 * Math.cos(i * Math.PI / 3), z: 45 * Math.sin(i * Math.PI / 3), y: -2, op: 'sub' })),
    p({ type: 'cylinder', d: 25, h: 60, y: -2, op: 'sub' }),
  ],
  'Dönel mil: silindir + koni + küre': [
    p({ type: 'cylinder', d: 40, h: 30 }),
    p({ type: 'cone', d: 40, d2: 20, h: 25, y: 30 }),
    p({ type: 'sphere', d: 26, y: 48 }),
  ],
  '100 delikli plaka 200×200': [
    p({ type: 'box', w: 200, h: 8, l: 200, rv: 6 }),
    ...Array.from({ length: 100 }, (_, i) => p({ type: 'cylinder', d: 8, h: 12, x: -90 + 20 * (i % 10), z: -90 + 20 * Math.floor(i / 10), y: -2, op: 'sub' })),
  ],
};

// Tarama benzetimi: ince OCCT ağının (0,002 mm) üçgenlerinde alan orantılı yüzey noktaları, üçgen normali yönünde
// δ ∈ [−0,3; +0,3] mm kaydırılır. Belirlenimci.
export function taramaUret(descs, n, seed = 7) {
  const shape = K.model(descs).shape;
  const m = K.mesh(shape, 0.002, 0.1);
  const { positions: P, index: I } = m;
  const nT = I.length / 3, cum = new Float64Array(nT + 1), N = new Float64Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x);
    cum[t + 1] = cum[t] + l / 2; if (l > 0) { N[t * 3] = x[0] / l; N[t * 3 + 1] = x[1] / l; N[t * 3 + 2] = x[2] / l; }
  }
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = new Float64Array(n * 3), delta = new Float64Array(n);
  let t = 0;
  const order = Array.from({ length: n }, (_, i) => (i + rnd()) / n * cum[nT]).sort((a, b) => a - b);
  for (let i = 0; i < n; i++) {
    while (t < nT - 1 && cum[t + 1] < order[i]) t++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, w = 1 - u - v;
    const dl = (rnd() - 0.5) * 0.6; delta[i] = dl;
    for (let k = 0; k < 3; k++) pts[i * 3 + k] = w * P[a + k] + u * P[b + k] + v * P[c + k] + N[t * 3 + k] * dl;
  }
  return { pts, delta, shape, ince: { P, I } };
}

// Bağımsız iç/dış testi: noktadan eğik sabit yönde ışın, ince ağ üçgenleriyle kesişme sayısı (Möller–Trumbore).
// Tek sayı → içeride. Motorun ağacını ve sözde normallerini kullanmaz.
function isinParitesi(P, I, ox, oy, oz) {
  const dx = 0.8137, dy = 0.4219, dz = 0.3998;   // eksenlere ve yüzlere hizalı olmayan yön
  let say = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-14) continue;
    const inv = 1 / det, tx = ox - P[a], ty = oy - P[a + 1], tz = oz - P[a + 2], u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) * inv > 1e-12) say++;
  }
  return say % 2 === 1;
}

const TOL = 0.01;
const sonuc = {};
for (const [ad, descs] of Object.entries(PARCALAR)) {
  const nP = ad.startsWith('100') ? 20000 : 6000;
  const { pts, delta, ince } = taramaUret(descs, nP);
  K.free();
  let all, auto, none;
  await t(`${ad}: 'all' / 'auto' / 'none' çalışır, rapor sözleşmeye uygun`, async () => {
    all = await runOp(K, 'deviation', { descs, points: pts, meshToleranceMm: TOL, exact: 'all', budgetMs: 600000, coverageRadiusMm: 1.5 });
    K.free();
    auto = await runOp(K, 'deviation', { descs, points: pts, meshToleranceMm: TOL, exact: 'auto', budgetMs: 600000, coverageRadiusMm: 1.5 });
    K.free();
    none = await runOp(K, 'deviation', { descs, points: pts, meshToleranceMm: TOL, exact: 'none', coverageRadiusMm: 1.5 });
    for (const r of [all, auto, none]) assert.deepEqual(sapmaRaporuDogrula(r.report).errors, []);
    assert.equal(all.report.exactFailed + all.report.exactSkipped, 0);
    assert.equal(auto.report.exactFailed + auto.report.exactSkipped, 0);
    assert.equal(all.report.reference.quality.signReliable, true, JSON.stringify(all.report.reference.quality));
    sonuc[ad] = {
      noktalar: nP, ucgen: all.mesh.triangles, yuz: all.faces.total, duzlemYuz: all.faces.planar,
      autoOcctNokta: auto.exactSelection.occtPoints, autoOcctSorgu: auto.exactSelection.occtQueries, autoDuzlem: auto.exactSelection.planarOnly, autoButunKati: auto.exactSelection.wholeShape,
      sure_ms: { all: Math.round(all.timing.exactMs), auto: Math.round(auto.timing.exactMs || 0), agKatmani: Math.round(none.timing.meshLayerMs), ag: Math.round(none.timing.meshMs + none.timing.prepareMs), agHatasiOlcumu: Math.round(none.timing.meshDeviationMs) },
    };
  });
  await t(`${ad}: 'auto' = 'all' (|fark| ≤ 1e-6 mm, işaret aynı)`, async () => {
    let maxF = 0, isaret = 0;
    for (let i = 0; i < pts.length / 3; i++) {
      const a = all.perPoint.d[i], b = auto.perPoint.d[i];
      maxF = Math.max(maxF, Math.abs(a - b));
      if (Math.abs(a) > 1e-6 && Math.sign(a) !== Math.sign(b)) isaret++;
    }
    sonuc[ad].autoAllFark = maxF;
    assert.ok(maxF <= 1e-6, `en büyük fark ${maxF}`); assert.equal(isaret, 0);
  });
  await t(`${ad}: yalnız ağ katmanı hatası ≤ ölçülen ağ sınırı; kesin hesapta sınır aşımı yok`, async () => {
    let maxF = 0;
    for (let i = 0; i < pts.length / 3; i++) maxF = Math.max(maxF, Math.abs(Math.abs(none.perPoint.d[i]) - Math.abs(all.perPoint.d[i])));
    const md = all.report.reference.meshDeviation;
    Object.assign(sonuc[ad], { agHatasi: maxF, agSiniri: md.boundMm, olculenAgHatasi: md.observedMaxMm, kesinSirasindaGorulen: md.observedDuringExactMm });
    assert.ok(maxF <= none.mesh.boundMm, `ağ hatası ${maxF} > sınır ${none.mesh.boundMm}`);
    assert.equal(all.report.reference.meshDeviation.boundExceeded, 0); assert.equal(auto.report.reference.meshDeviation.boundExceeded, 0);
  });
  await t(`${ad}: işaret doğru (uyuşmayanlar ve 200 rastgele nokta bağımsız ışın paritesiyle; belirsiz işaretliler hariç)`, async () => {
    // 'ambiguous' noktalar (kesin uzaklık ≤ ağ sınırı) işaretin bilinmediği beyan edilen noktalardır: sözleşmenin yüzey
    // kararı onları iki yöne de sayar. Bu yüzden hata sayılmaz, ayrıca raporlanır.
    const supheli = [];
    let belirsiz = 0;
    for (let i = 0; i < delta.length; i++) {
      if (all.perPoint.ambiguous[i]) { belirsiz++; continue; }
      if (Math.sign(all.perPoint.d[i]) !== Math.sign(delta[i])) supheli.push(i);
    }
    sonuc[ad].belirsizIsaret = belirsiz;
    let s = 17; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const ornek = []; while (ornek.length < 200) { const i = Math.floor(rnd() * delta.length); if (!all.perPoint.ambiguous[i]) ornek.push(i); }
    let hata = 0;
    for (const i of [...supheli, ...ornek]) {
      const icerde = isinParitesi(ince.P, ince.I, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
      if (Math.sign(all.perPoint.d[i]) !== (icerde ? -1 : 1)) hata++;
    }
    Object.assign(sonuc[ad], { uretimleUyusmayan: supheli.length, pariteyleDenetlenen: supheli.length + ornek.length });
    assert.equal(hata, 0, `${hata} gerçek işaret hatası`);
  });
}

await t("'auto' sonucu ağ inceliğinden bağımsız (0,01 / 0,05 / 0,2 mm ağ: |fark| ≤ 1e-6 mm)", async () => {
  // ağ yalnız hızı belirler; doğruluk ağ hatası ölçümü + aday yüz kesin hesabıyla sağlanır
  const descs = PARCALAR['Dönel mil: silindir + koni + küre'];
  const { pts } = taramaUret(descs, 3000, 9); K.free();
  const r = [];
  for (const tol of [0.01, 0.05, 0.2]) { r.push(await runOp(K, 'deviation', { descs, points: pts, meshToleranceMm: tol, exact: 'auto', budgetMs: 600000 })); K.free(); }
  let maxF = 0;
  for (let i = 0; i < pts.length / 3; i++) for (const x of r.slice(1)) if (!r[0].perPoint.ambiguous[i] && !x.perPoint.ambiguous[i]) maxF = Math.max(maxF, Math.abs(r[0].perPoint.d[i] - x.perPoint.d[i])); else maxF = Math.max(maxF, Math.abs(Math.abs(r[0].perPoint.d[i]) - Math.abs(x.perPoint.d[i])));
  assert.ok(maxF <= 1e-6, `fark ${maxF}`);
  assert.ok(r[2].mesh.triangles < r[0].mesh.triangles, 'kaba ağ daha az üçgen olmalı');
});
await t('BREP metni girdisi parça tanımıyla aynı sonucu verir', async () => {
  const descs = PARCALAR['Radyuslu blok + Ø20 delik + 2 cep'];
  const brep = K.toBREP(K.model(descs).shape);
  const { pts } = taramaUret(descs, 2000, 3);
  const a = await runOp(K, 'deviation', { descs, points: pts, exact: 'auto' }); K.free();
  const b = await runOp(K, 'deviation', { brep, points: pts, exact: 'auto' });
  let maxF = 0; for (let i = 0; i < a.perPoint.d.length; i++) maxF = Math.max(maxF, Math.abs(a.perPoint.d[i] - b.perPoint.d[i]));
  assert.ok(maxF <= 1e-6, `fark ${maxF}`);
});
await t('süre bütçesi aşılırsa atlanan noktalar sayılır, yüzey kabulü verilmez', async () => {
  const descs = PARCALAR['Dönel mil: silindir + koni + küre'];
  const { pts } = taramaUret(descs, 3000, 5);
  const r = await runOp(K, 'deviation', { descs, points: pts, exact: 'all', budgetMs: 0 });
  assert.ok(r.report.exactSkipped > 0); assert.deepEqual(sapmaRaporuDogrula(r.report).errors, []);
  const k = yuzeyKarari({ report: r.report, tolerance: { lowerMm: -5, upperMm: 5 }, scanUncertainty: { expandedMm: 0.004, k: 2, components: [{ name: 'tarayıcı', uMm: 0.002, type: 'B', basis: 'calibration' }] } });
  assert.notEqual(k.decision, 'accept');
});
await t('hatalı girdiler anlaşılır hata verir (işçi bunu mesaja çevirir)', async () => {
  await assert.rejects(() => runOp(K, 'deviation', { points: [1, 2, 3] }), /descs ya da brep/);
  await assert.rejects(() => runOp(K, 'deviation', { descs: PARCALAR['Dönel mil: silindir + koni + küre'] }), /points/);
  await assert.rejects(() => runOp(K, 'deviation', { descs: PARCALAR['Dönel mil: silindir + koni + küre'], points: [1, 2] }), /points/);
  await assert.rejects(() => runOp(K, 'deviation', { descs: PARCALAR['Dönel mil: silindir + koni + küre'], points: [1, 2, 3], exact: 'bazen' }), /exact/);
  await assert.rejects(() => runOp(K, 'deviation', { descs: PARCALAR['Dönel mil: silindir + koni + küre'], points: [1, 2, 3], meshToleranceMm: 0 }), /meshToleranceMm/);
});
await t('işçi aktarımı: perPoint dizileri ayrı ArrayBuffer (aktarılabilir)', async () => {
  const descs = PARCALAR['Dönel mil: silindir + koni + küre'];
  const r = await runOp(K, 'deviation', { descs, points: new Float32Array([0, 100, 0, 25, 10, 0]), exact: 'auto' });
  const b = ['d', 'face', 'ambiguous'].map((k) => r.perPoint[k].buffer);
  assert.equal(new Set(b).size, 3); structuredClone(r, { transfer: b });
});

console.log('\nÖzet:', JSON.stringify(sonuc, null, 1));
if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nsapma-occt-entegrasyon: hepsi geçti');
