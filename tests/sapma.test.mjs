// Çalıştır: node tests/sapma.test.mjs
// Sapma haritası motoru (ağ katmanı): işaretli uzaklık, köşe / kenar işareti, istatistik, yüz bazında döküm, kapsama.
// Referans olarak OCCT'nin ağ biçimini taklit eden (her yüz kendi köşeleriyle) elle kurulmuş kutu kullanılır; böylece
// her beklenen değer kalem kâğıtla hesaplanabilir.
import assert from 'node:assert/strict';
import { referansHazirla, sapmaHesapla, istatistik, yuzdelik, kapsamaHesapla, sapmaRaporu, raporJSON } from '../scan/sapma.js';
import { sapmaRaporuDogrula } from '../scan/olcum-sozlesmesi.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n')[0]); } };
const yakin = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b} (±${e})`);

// [x0,x1]×[y0,y1]×[z0,z1] kutusu; 6 yüz, her yüz 4 kendi köşesi + 2 üçgen, dışa dönük; groups OCCT biçiminde
function kutu(x0, x1, y0, y1, z0, z1, bol = 1) {
  const pos = [], idx = [], groups = [];
  const yuz = (o, u, v) => {   // o köşe, u ve v kenar vektörleri; u×v dışa bakar
    const st = idx.length, b0 = pos.length / 3;
    for (let i = 0; i <= bol; i++) for (let j = 0; j <= bol; j++) pos.push(o[0] + u[0] * i / bol + v[0] * j / bol, o[1] + u[1] * i / bol + v[1] * j / bol, o[2] + u[2] * i / bol + v[2] * j / bol);
    for (let i = 0; i < bol; i++) for (let j = 0; j < bol; j++) { const a = b0 + i * (bol + 1) + j, b = a + bol + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    groups.push({ start: st, count: idx.length - st, face: groups.length });
  };
  const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
  yuz([x1, y0, z0], [0, Y, 0], [0, 0, Z]);    // 0: +X
  yuz([x0, y0, z0], [0, 0, Z], [0, Y, 0]);    // 1: −X
  yuz([x0, y1, z0], [0, 0, Z], [X, 0, 0]);    // 2: +Y
  yuz([x0, y0, z0], [X, 0, 0], [0, 0, Z]);    // 3: −Y
  yuz([x0, y0, z1], [X, 0, 0], [0, Y, 0]);    // 4: +Z
  yuz([x0, y0, z0], [0, Y, 0], [X, 0, 0]);    // 5: −Z
  return { positions: new Float32Array(pos), index: new Uint32Array(idx), groups };
}
const R = referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30), meshToleranceMm: 0 });
const tek = (p) => sapmaHesapla(R, p).d[0];

t('kutu ağı kapalı ve yönlü (OCCT gibi ayrı köşeler kaynaştırıldı)', () => { assert.deepEqual(R.quality, { closed: true, openEdges: 0, nonManifold: 0, degenerate: 0, inconsistentEdges: 0, orientation: 'outward', signedVolumeMm3: R.quality.signedVolumeMm3, signReliable: true, corrected: false }); yakin(R.quality.signedVolumeMm3, 80 * 40 * 60, 1e-6); assert.equal(R.nV, 8); yakin(R.area, 2 * (80 * 40 + 80 * 60 + 40 * 60), 1e-6); });
t('yüz önünde dışarıda + / içeride − (bilinen değerler)', () => {
  yakin(tek([45, 20, 0]), 5); yakin(tek([30, 20, 0]), -10); yakin(tek([0, 41.5, 3]), 1.5); yakin(tek([0, 38, 3]), -2);
  yakin(tek([0, 20, -30.25]), 0.25); yakin(tek([0, 20, -29.75]), -0.25);
});
t('kenar ve köşe önünde işaret ve uzaklık doğru (sözde normal)', () => {
  yakin(tek([43, 44, 0]), 5);                                   // +X / +Y kenarı: √(3²+4²)
  yakin(tek([42, 42, 31]), Math.sqrt(4 + 4 + 1));               // köşe
  yakin(tek([39, 39, 0]), -1);                                   // kenara yakın içeride: en yakın yüz 1 mm
  yakin(tek([39.9, 39.9, 29.9]), -0.1, 1e-6);
});
t('yüzey üstündeki nokta 0', () => { yakin(tek([40, 10, 10]), 0); yakin(tek([0, 40, 0]), 0); });
t('nokta → B-Rep yüz numarası doğru', () => {
  const r = sapmaHesapla(R, [45, 20, 0, -45, 20, 0, 0, 41, 0, 0, -1, 0, 0, 20, 31, 0, 20, -31]);
  assert.deepEqual(Array.from(r.face), [0, 1, 2, 3, 4, 5]);
});
t('en yakın nokta raporlanır', () => { const r = sapmaHesapla(R, [45, 12, 7]); [40, 12, 7].forEach((v, i) => yakin(r.closest[i], v, 1e-9)); });
t('ince bölünmüş ağ aynı sonucu verir (ağaç doğru budanıyor)', () => {
  const R2 = referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30, 24), meshToleranceMm: 0 });
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const p = []; for (let i = 0; i < 3000; i++) p.push(rnd() * 100 - 50, rnd() * 60 - 10, rnd() * 80 - 40);
  const a = sapmaHesapla(R, p).d, b = sapmaHesapla(R2, p).d;
  // kesin değer: kutuya işaretli uzaklık
  for (let i = 0; i < a.length; i++) {
    const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    const q = [Math.abs(x) - 40, Math.abs(y - 20) - 20, Math.abs(z) - 30];
    const out = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)), ins = Math.min(Math.max(q[0], q[1], q[2]), 0);
    yakin(a[i], out + ins, 1e-4); yakin(b[i], out + ins, 1e-4);
  }
});
t('maxDistanceMm: uzak noktalar eşleşmedi sayılır, sessizce kaybolmaz', () => {
  const r = sapmaHesapla(R, [45, 20, 0, 60, 20, 0, NaN, 0, 0], { maxDistanceMm: 10 });
  yakin(r.d[0], 5); assert.ok(Number.isNaN(r.d[1])); assert.ok(Number.isNaN(r.d[2])); assert.equal(r.unmatched, 2);
});
t('boş nokta listesi çökmez', () => { const r = sapmaHesapla(R, new Float32Array(0)); assert.equal(r.d.length, 0); assert.equal(istatistik(r.d).n, 0); });
t('referans ağ olmadan anlamlı hata', () => { assert.throws(() => referansHazirla({}), /referans ağ/); assert.throws(() => referansHazirla({ positions: new Float32Array(9), index: new Uint32Array(4) }), /referans ağ/); });

t('yüzdelik en yakın sıra yöntemi (elle hesap)', () => {
  const a = Array.from({ length: 100 }, (_, i) => i + 1);   // 1..100
  assert.equal(yuzdelik(a, 95), 95); assert.equal(yuzdelik(a, 99), 99); assert.equal(yuzdelik(a, 50), 50); assert.equal(yuzdelik(a, 100), 100);
  assert.equal(yuzdelik([7], 99), 7);
  assert.equal(yuzdelik([1, 2, 3], 95), 3);
});
t('istatistik: işaretli ve mutlak ayrı, NaN atlanır', () => {
  const s = istatistik([0.1, -0.3, 0.2, NaN, -0.1]);
  assert.equal(s.n, 4); yakin(s.signed.min, -0.3); yakin(s.signed.max, 0.2); yakin(s.signed.mean, -0.025, 1e-15);
  yakin(s.abs.max, 0.3); yakin(s.abs.mean, 0.175, 1e-15); yakin(s.abs.rms, Math.sqrt((0.01 + 0.09 + 0.04 + 0.01) / 4), 1e-15);
});

// kapsama
const yuzNoktalari = (fn, n, a, b) => { const p = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) p.push(...fn(a[0] + (a[1] - a[0]) * i / n, b[0] + (b[1] - b[0]) * j / n)); return p; };
const plusX = yuzNoktalari((y, z) => [40, y, z], 40, [0, 40], [-30, 30]);   // +X yüzü tam kapsar (1 mm aralık)
t('tek yüz taranmışsa kapsama = o yüzün alan payı (komşu yüz şeridi sayılmaz)', () => {
  // noktalar kenardan 0,5 mm içeride (tam kenardaki nokta iki yüze eşit uzaklıktadır)
  const ic = yuzNoktalari((y, z) => [40, y, z], 39, [0.5, 39.5], [-29.5, 29.5]);
  const c = kapsamaHesapla(R, ic, { radiusMm: 1.5 });
  yakin(c.ratio, 2400 / R.area, 0.003);
  yakin(c.perFace.find((f) => f.face === 0).ratio, 1, 1e-9);
  assert.ok(c.perFace.filter((f) => f.face !== 0).every((f) => f.ratio === 0));   // normal uyumu: dik komşu yüz kapsanmaz
});
t('yarım taranmış yüz ≈ %50', () => {
  const half = yuzNoktalari((y, z) => [40, y, z], 40, [0, 40], [-30, 0]);
  const c = kapsamaHesapla(R, half, { radiusMm: 1 });
  yakin(c.perFace.find((f) => f.face === 0).ratio, 0.5, 0.04);
});
t('kapsama küçük üçgenleri fazla saymaz (alan ağırlıklı)', () => {
  const R3 = referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30, 1) });
  // aynı kutu, +X yüzü 60×60 bölünmüş: yüz başına üçgen sayısı çok farklı ama kapsama oranı aynı olmalı
  const k = kutu(-40, 40, 0, 40, -30, 30, 1), k2 = kutu(-40, 40, 0, 40, -30, 30, 60);
  const pos = [...k2.positions.slice(0, 61 * 61 * 3), ...k.positions.slice(4 * 3)], idx = [...k2.index.slice(0, 60 * 60 * 6), ...Array.from(k.index.slice(6), (v) => v - 4 + 61 * 61)];
  const R4 = referansHazirla({ positions: new Float32Array(pos), index: new Uint32Array(idx) });
  assert.equal(R4.quality.closed, false);   // T-birleşimler: kenarlar tam eşleşmez (beklenen)
  yakin(kapsamaHesapla(R4, plusX, { radiusMm: 1.5 }).ratio, kapsamaHesapla(R3, plusX, { radiusMm: 1.5 }).ratio, 0.02);
});
t('kapsama: hiç nokta yoksa 0, radius verilmezse hata', () => { assert.equal(kapsamaHesapla(R, [], { radiusMm: 1 }).ratio, 0); assert.throws(() => kapsamaHesapla(R, [], {}), /radiusMm/); });

t('rapor sözleşmeye uygun, JSON\'a dönüşür; ağ belirsizliği bileşeni yazılır', () => {
  const p = plusX.map((v, i) => (i % 3 === 0 ? v + 0.02 : v));   // +X yüzü 0,02 mm dışarıda
  const r = sapmaRaporu(R, p, { coverageRadiusMm: 1.5 });
  assert.deepEqual(sapmaRaporuDogrula(r).errors, []);
  const j = raporJSON(r);
  assert.equal(j.perPoint, undefined); assert.equal(j.method, 'mesh');
  yakin(j.perFace.find((f) => f.face === 0).signed.mean, 0.02, 1e-6);
  assert.equal(j.uncertaintyContributions[0].uMm, 0);
  const r2 = sapmaRaporu(referansHazirla(kutu(-40, 40, 0, 40, -30, 30)), p, { coverageRadiusMm: 1.5 });
  assert.equal(r2.uncertaintyContributions[0].uMm, null);   // tolerans verilmediyse "bilinmiyor"; uydurma değer yok
});
t('hız: 20 000 nokta, 11 000 üçgen < 3 sn', () => {
  const R5 = referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30, 30), meshToleranceMm: 0 });
  assert.ok(R5.nT > 10000);
  let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const p = new Float64Array(60000); for (let i = 0; i < p.length; i += 3) { p[i] = rnd() * 84 - 42; p[i + 1] = rnd() * 44 - 2; p[i + 2] = rnd() * 64 - 32; }
  const t0 = performance.now(); sapmaHesapla(R5, p); const ms = performance.now() - t0;
  console.log('      (20 000 nokta: ' + ms.toFixed(0) + ' ms)');
  assert.ok(ms < 3000, ms + ' ms');
});

// Sivri kenarlı kama (30°): en yakın nokta kenar / köşedeyken yalnız yüz normaliyle işaret yanlış çıkar; sözde normal gerekli
function kama() {
  // xz düzleminde üçgen kesit: (0,0) (100,0) (0, 100·tan30) ; y boyunca 0..50 uzatılmış; sivri kenar x=100'de
  const h = 100 * Math.tan(Math.PI / 6);
  const V = [[0, 0, 0], [100, 0, 0], [0, 0, h], [0, 50, 0], [100, 50, 0], [0, 50, h]];
  const F = [[0, 2, 1], [3, 4, 5], [0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4], [0, 3, 5], [0, 5, 2]];
  const pos = [], idx = [];
  F.forEach((f, i) => { [f[0], f[2], f[1]].forEach((v) => pos.push(...V[v])); idx.push(i * 3, i * 3 + 1, i * 3 + 2); });   // dışa dönük sıra; her üçgen kendi köşeleri
  return { positions: new Float32Array(pos), index: new Uint32Array(idx) };
}
t('sivri kenar (30°) ve köşe önünde dışarıdaki nokta + (kenar / köşe sözde normali)', () => {
  const W = referansHazirla(kama());
  assert.equal(W.quality.closed, true);
  assert.ok(sapmaHesapla(W, [30, 25, -10]).d[0] > 0 && sapmaHesapla(W, [10, 25, 5]).d[0] < 0, 'kama yüz yönleri');
  // kenarın ötesinde, kenara dik düzlemde iki yüzün açıortayı yönünde: en yakın nokta kenar (100, y, 0)
  const a = Math.PI / 12;   // açıortay 15° (kenarda iç açı 30°)
  const d = sapmaHesapla(W, [100 + 3 * Math.cos(a), 25, 3 * Math.sin(a)]).d[0];
  yakin(d, 3, 1e-6);
  // köşenin ötesi (100, 0, 0) köşesi, açıortay yönü + −y
  const d2 = sapmaHesapla(W, [100 + 2 * Math.cos(a), -1, 2 * Math.sin(a)]).d[0];
  yakin(d2, Math.hypot(2, 1), 1e-6);
  // aynı yerin içeride karşılığı (kenarın gerisinde) eksi
  assert.ok(sapmaHesapla(W, [99, 25, 0.1]).d[0] < 0);
});
t('istatistik: std örneklem std (n−1)', () => { const s = istatistik([1, 2, 3, 4]); yakin(s.signed.std, Math.sqrt(5 / 3), 1e-15); assert.equal(istatistik([5]).signed.std, 0); });
t('ağ kiriş sapması belirsizliğe dikdörtgen dağılımla (a/√3) yazılır', () => {
  const r = sapmaRaporu(referansHazirla({ ...kutu(-40, 40, 0, 40, -30, 30), meshToleranceMm: 0.05 }), [45, 20, 0], { coverageRadiusMm: 1 });
  yakin(r.uncertaintyContributions[0].uMm, 0.05 / Math.sqrt(3), 1e-15);
});
t('rapor doğrulayıcı yanlış sözleşme sürümünü ve birimi reddeder', () => {
  const r = raporJSON(sapmaRaporu(R, [45, 20, 0], { coverageRadiusMm: 1 }));
  assert.ok(sapmaRaporuDogrula({ ...r, contract: 'olcum/0' }).errors.some((e) => e.code === 'BAD_CONTRACT'));
  assert.ok(sapmaRaporuDogrula({ ...r, unit: 'inch' }).errors.some((e) => e.code === 'BAD_UNIT'));
  assert.ok(sapmaRaporuDogrula({ ...r, method: 'tahmin' }).errors.some((e) => e.code === 'BAD_ENUM'));
});

t('meshResult verilirse rapor aynı sonucu verir (ağ katmanı tekrar koşmaz)', () => {
  const p = plusX.map((v, i) => (i % 3 === 0 ? v + 0.02 : v));
  const a = raporJSON(sapmaRaporu(R, p, { coverageRadiusMm: 1.5 }));
  const pre = sapmaHesapla(R, p);
  const b = raporJSON(sapmaRaporu(R, p, { coverageRadiusMm: 1.5, meshResult: pre }));
  assert.deepEqual(a, b);
  const c = raporJSON(sapmaRaporu(R, p, { coverageRadiusMm: 1.5, meshResult: { d: new Float64Array(2) } }));   // uyumsuz → yok sayılır
  assert.deepEqual(a, c);
});

if (fail) { console.log(`\n${fail} test başarısız`); process.exit(1); }
console.log('\nsapma: hepsi geçti');
