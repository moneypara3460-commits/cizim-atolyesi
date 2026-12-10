// Çalıştır: node tests/kitapcik.test.mjs — otomatik montaj kitapçığı verisi
import assert from 'node:assert/strict';
import { kitapcik, kitapcikMetin, sikmaTorku, anahtarAgzi } from '../kitapcik.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Sıkma torku VDI 2230 (2015) tablolarıyla aynı: 8.8, µ 0,14 (Bossard / Pfeiffer)', () => {
  // [M, MA N·m, FM kN] — Bossard F.049 ve Pfeiffer Vacuum "Connections" tablosu (µK = µG = 0,14, %90 akma)
  for (const [m, MA, FM] of [[4, 3.3, 4.3], [5, 6.5, 7.0], [6, 11.3, 9.9], [8, 27.3, 18.1], [10, 54, 28.8], [12, 93, 41.9], [16, 230, 78.8]]) {
    const r = sikmaTorku(m); near(r.MA, MA, MA * 0.01 + 0.05, 'M' + m + ' MA'); near(r.FM, FM, FM * 0.01 + 0.05, 'M' + m + ' FM');
  }
  assert.equal(sikmaTorku(3), null); assert.equal(sikmaTorku(8, 'x'), null);
  assert.ok(sikmaTorku(8, '10.9').MA > sikmaTorku(8).MA && sikmaTorku(8, '8.8', 0.1).MA < sikmaTorku(8).MA);
});
t('Anahtar ağzı ISO 4017 / 4032: M8 → 13, M10 → 16, M12 → 18; tablo dışı → null', () => {
  assert.equal(anahtarAgzi(8), 13); assert.equal(anahtarAgzi(10), 16); assert.equal(anahtarAgzi(12), 18); assert.equal(anahtarAgzi(14), null);
});

const F = (hole, m, len, o = {}) => ({ hole, holeName: hole, d: m + 1, hosts: [1, 2], hostNames: ['Alt plaka', 'Üst plaka'], grip: 20, std: { m }, present: [], status: o.status || 'EKSİK', bolt: o.kil ? { m, len, note: 'son parça dişli: somunsuz' } : { m, len }, items: o.kil ? [{ what: 'Cıvata M' + m + '×' + len, n: 1 }, { what: 'Rondela M' + m + ' (ISO 7089)', n: 1 }] : [{ what: 'Cıvata M' + m + '×' + len, n: 1 }, { what: 'Rondela M' + m + ' (ISO 7089)', n: 2 }, { what: 'Somun M' + m + ' (ISO 4032)', n: 1 }] });
const R = {
  parts: [{ id: 1, name: 'Alt plaka', kind: 'Plaka', step: 1 }, { id: 2, name: 'Üst plaka', kind: 'Plaka', step: 2 }, { id: 3, name: 'Kapak', kind: 'Plaka', step: 3 }],
  steps: [
    { n: 1, ids: [1], names: ['Alt plaka'], base: true, insert: null, onto: [], fasten: [], text: 'Taban: Alt plaka montaj tezgâhına yerleştirilir.' },
    { n: 2, ids: [2], names: ['Üst plaka'], base: false, insert: 'yukarıdan', onto: ['Alt plaka'], fasten: [F('D1', 8, 35), F('D2', 8, 35), F('D3', 8, 35), F('D4', 8, 35, { status: 'mevcut' })], text: 'Üst plaka yukarıdan takılır.' },
    { n: 3, ids: [3], names: ['Kapak'], base: false, insert: 'önden', onto: ['Üst plaka'], fasten: [F('K1', 6, 16, { kil: true })], text: 'Kapak önden takılır.' },
  ],
  problems: [{ sev: 'warn', title: 'Erişilemeyen montaj noktası', text: 'K1 kapalı', parts: [3] }],
  bom: [{ what: 'Cıvata M8×35', need: 4, present: 1 }, { what: 'Cıvata M6×16', need: 1, present: 0 }],
};
const PY = { parcalar: [{ id: 2, ad: 'Üst plaka', durum: 'risk', riskler: [{ ad: 'Y ekseninde 180°', fark: 0.3 }], oneriler: [], yer: 'sağ uçta' }, { id: 3, ad: 'Kapak', durum: 'tekyon', riskler: [], oneriler: [] }] };

t('Adımlar: aynı ölçü cıvatalar gruplanır, tork ve anahtar yazılır; kılavuzlu delik somunsuz, tek anahtar', () => {
  const K = kitapcik(R, { pokayoke: PY });
  assert.equal(K.adimlar.length, 3); assert.equal(K.adimlar[0].sik.length, 0);
  const s2 = K.adimlar[1].sik; assert.equal(s2.length, 1);
  assert.equal(s2[0].adet, 4); assert.equal(s2[0].civata, 'M8×35'); assert.equal(s2[0].anahtar, 13); near(s2[0].tork, 27.3, 0.3); assert.equal(s2[0].eksik, 3);
  assert.ok(/4 × M8×35 \+ rondela \+ somun — 27 N·m — 13 mm anahtar \(2 adet/.test(s2[0].metin), s2[0].metin);
  assert.deepEqual(s2[0].malzeme, [{ what: 'Cıvata M8×35', n: 4 }, { what: 'Rondela M8 (ISO 7089)', n: 8 }, { what: 'Somun M8 (ISO 4032)', n: 4 }]);
  const s3 = K.adimlar[2].sik[0]; assert.ok(s3.kilavuz && /somunsuz/.test(s3.metin) && !/2 adet/.test(s3.metin) && s3.anahtar === 10);
});
t('Uyarılar: çapraz sıkma (3+ cıvata), eksik cıvata, ters takılabilir parça (poka-yoke), adımdaki sorun', () => {
  const K = kitapcik(R, { pokayoke: PY });
  const u2 = K.adimlar[1].uyar.map((u) => u.tur);
  assert.ok(u2.includes('sira') && u2.includes('bilgi') && u2.includes('ters'), u2.join());
  assert.ok(/Üst plaka ters de takılabilir \(Y ekseninde 180° hâlde/.test(K.adimlar[1].uyar.find((u) => u.tur === 'ters').metin));
  assert.ok(K.adimlar[2].uyar.some((u) => u.tur === 'uyari' && /Erişilemeyen/.test(u.metin)));
  assert.ok(!K.adimlar[2].uyar.some((u) => u.tur === 'ters'), 'tek yönlü parça uyarı almaz');
  assert.equal(K.tersSay, 1);
  assert.equal(kitapcik(R).tersSay, 0); assert.equal(kitapcik(R).pokayoke, false);
});
t('Alet listesi: anahtar ağızları (somunlu → 2 adet), tork anahtarı aralığı; sınıf ve sürtünme seçilebilir', () => {
  const K = kitapcik(R);
  assert.deepEqual(K.aletler.map((a) => [a.ad, a.adet]), [['10 mm açık ağız / yıldız anahtar', 1], ['13 mm açık ağız / yıldız anahtar', 2], ['Tork anahtarı (11–28 N·m)', 1]]);
  const K2 = kitapcik(R, { sinif: '10.9', mu: 0.1 }); assert.ok(/10\.9 sınıfı, yağlı/.test(K2.aletler.at(-1).neden));
  const K3 = kitapcik({ ...R, steps: [{ ...R.steps[1], fasten: [F('X', 3, 10)] }] });
  assert.ok(K3.aletler.some((a) => /tablo dışı/.test(a.ad) && /M3/.test(a.neden)));
  assert.ok(/Önce montaj/.test(kitapcik(null).hata));
});
t('Metin çıktısı eksiksiz, undefined / NaN yok', () => {
  const L = kitapcikMetin(kitapcik(R, { pokayoke: PY }), 'Deneme');
  assert.equal(L[0], 'MONTAJ KİTAPÇIĞI — Deneme');
  const s = L.join('\n'); assert.ok(/GEREKEN ALETLER/.test(s) && /ADIMLAR/.test(s) && /VDI 2230/.test(s) && !/undefined|NaN/.test(s));
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nHepsi geçti');
process.exit(fail ? 1 : 0);
