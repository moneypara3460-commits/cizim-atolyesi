// Çalıştır: node tests/katalog-ek.test.mjs
// Ürün Kataloğu ekleri: UPN (EN 10279), kutu (EN 10219), köşebent (EN 10056-1) ve pim / segman / kama / O-ring
// (ISO 2338, DIN 471 / 472, DIN 6885-1, ISO 3601-1). İki kaynakla karşılaştırılmış örnek satırlar, çizilen kesitin
// standart alanla uyumu, kütle = alan × 7,85, tablo tutarlılığı, tarifler ve atölye diliyle arama.
import assert from 'node:assert/strict';
import * as P from '../katalog/profil.js';
import * as E from '../katalog/eleman.js';
import * as T from '../katalog/tum.js';
import { ara } from '../katalog/ara.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const cokgenAlan = (pts) => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0)) / 2;

t('Doğrulanmış örnek satırlar', () => {
  assert.deepEqual(P.UPN[100], [100, 50, 6, 8.5, 8.5, 10.6, 13.5]);
  assert.deepEqual(P.UPN[200], [200, 75, 8.5, 11.5, 11.5, 25.3, 32.2]);
  assert.deepEqual(P.KUTU['40×40×3'], [40, 40, 3, 4.21, 3.30]);
  assert.deepEqual(P.KUTU['100×50×4'], [100, 50, 4, 10.95, 8.59]);
  assert.deepEqual(P.L_ESIT['50×50×5'], [50, 50, 5, 7, 3.5, 3.77, 4.80]);
  assert.deepEqual(P.L_ESITSIZ['100×65×7'], [100, 65, 7, 10, 5, 8.77, 11.2]);
  assert.deepEqual(E.PIM[6], [6, 1.2]);
  assert.deepEqual(E.DIN471[20], [20, 1.2, 19, 1.3]);
  assert.deepEqual(E.DIN472[20], [20, 1, 21, 1.1]);
  assert.deepEqual(E.DIN6885['8×7'], [22, 30, 8, 7, 4, 3.3]);
  assert.deepEqual(E.ORING[112], [12.37, 2.62]);
  // tek kaynakta bulunan satırlar alınmadı
  assert.equal(P.L_ESITSIZ['120×80×10'], undefined);
  assert.equal(P.L_ESITSIZ['150×100×10'], undefined);
});

t('Çizilen kesit standart alanla tutarlı: kutu ve köşebent ± %1, UPN ± %3 (başlık eğimi çizilmez)', () => {
  for (const id of ['upn', 'kutu', 'kosebent', 'kosebent-esitsiz']) {
    for (const o of P.olculer(id)) {
      const k = P.kesitCiz({ aile: id, olcu: o });
      const g = cokgenAlan(k.pts) - (k.more || []).reduce((s, l) => s + cokgenAlan(l), 0), A = P.alan({ aile: id, olcu: o });
      assert.ok(Math.abs(g - A) / A < (id === 'upn' ? 0.03 : 0.01), id + ' ' + o + ': çizim ' + g + ' / tablo ' + A);
      const xs = k.pts.map((p) => p[0]), ys = k.pts.map((p) => p[1]);
      const v = P.AILE[id].tablo[o], gen = id === 'upn' ? v[1] : id === 'kutu' ? v[0] : v[1], yuk = id === 'upn' ? v[0] : id === 'kutu' ? v[1] : v[0];
      assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - gen) < 0.01 && Math.abs(Math.max(...ys) - Math.min(...ys) - yuk) < 0.01, id + o + ' dış ölçü');
    }
  }
});

t('Kütle = alan × 7,85 g/cm³ (± %1,5) — tablo satırları kendi içinde tutarlı', () => {
  const kontrol = (ad, A, kg) => assert.ok(Math.abs(A * 0.785 - kg) / kg < 0.015, ad + ': ' + A + ' cm² → ' + kg + ' kg/m');
  for (const [k, v] of Object.entries(P.UPN)) kontrol('UPN ' + k, v[6], v[5]);
  for (const [k, v] of Object.entries(P.KUTU)) kontrol('Kutu ' + k, v[3], v[4]);
  for (const [k, v] of Object.entries({ ...P.L_ESIT, ...P.L_ESITSIZ })) kontrol('L ' + k, v[6], v[5]);
});

t('Makine elemanı tabloları tutarlı', () => {
  for (const v of Object.values(E.DIN471)) { assert.ok(v[2] < v[0] && v[3] > v[1], 'DIN 471 ' + v[0]); }
  for (const v of Object.values(E.DIN472)) { assert.ok(v[2] > v[0] && v[3] > v[1], 'DIN 472 ' + v[0]); }
  const k = E.olculer('kama');
  for (let i = 0; i < k.length; i++) {
    const v = E.DIN6885[k[i]];
    assert.equal(k[i], v[2] + '×' + v[3]);
    assert.ok(v[4] + v[5] > v[3] && v[4] < v[3], 'kama ' + k[i] + ' kanal derinlikleri');
    if (i) assert.equal(E.DIN6885[k[i - 1]][1], v[0], 'mil çapı aralıkları kesintisiz');
  }
  const seri = {};
  for (const [kod, [, d2]] of Object.entries(E.ORING)) { const s = kod[0]; seri[s] = seri[s] || d2; assert.equal(seri[s], d2, 'O-ring ' + kod + ' kesit serisi'); }
  for (const [d, [dd, c]] of Object.entries(E.PIM)) assert.ok(c < dd / 2, 'pim ' + d);
});

t('Tarifler: her aile ve ölçü için parça üretir, hacim pozitif', () => {
  for (const M of [P, E]) for (const a of M.AILELER) for (const o of M.olculer(a.id)) {
    const r = M.tarif({ aile: a.id, olcu: o });
    assert.ok(r.parcalar.length >= 1 && r.std.aile === a.id && r.std.olcu === o, a.id + o);
    assert.ok(M.hacim({ aile: a.id, olcu: o }) > 0, a.id + o + ' hacim');
    assert.ok(M.bilgi({ aile: a.id, olcu: o }).kaynak.length > 60, a.id + ' kaynak');
  }
  const k = P.tarif({ aile: 'kutu', olcu: '60×40×3', boy: 1000 });
  assert.equal(k.parcalar[0].more.length, 1, 'kutu içi boş');
  assert.equal(k.parcalar[0].h, 1000);
  assert.equal(E.normal({ aile: 'kama', olcu: '8×7', boy: 40 }).boy, 40);
  assert.equal(E.normal({ aile: 'kama', olcu: '8×7', boy: 3 }).boy, 25, 'kama boyu genişlikten kısa olamaz');
  assert.equal(E.normal({ aile: 'pim', olcu: '6', boy: 30 }).boy, 30);
  assert.equal(E.ad({ aile: 'oring', olcu: '112' }), 'O-ring 112 (12,37 × 2,62)');
});

t('Toplu katalog: yeni bölüm ve aileler, kimlikler tekil', () => {
  assert.ok(T.BOLUMLER.some((b) => b[0] === 'eleman'));
  for (const id of ['upn', 'kutu', 'kosebent', 'kosebent-esitsiz', 'pim', 'segman-mil', 'segman-delik', 'kama', 'oring']) assert.ok(T.AILE[id], id);
  assert.equal(new Set(T.AILELER.map((a) => a.id)).size, T.AILELER.length);
});

t('Arama: atölye diliyle yeni aileler', () => {
  const s = (q) => { const r = ara(q); return [r.sonuc[0] && r.sonuc[0].aile, r.olcu, r.boy]; };
  assert.deepEqual(s('upn 100'), ['upn', '100', null]);
  assert.deepEqual(s('kutu profil 60x40x3'), ['kutu', '60×40×3', null]);
  assert.deepEqual(s('40x40x3'), ['kutu', '40×40×3', null]);
  assert.deepEqual(s('köşebent 50x50x5'), ['kosebent', '50×50×5', null]);
  assert.deepEqual(s('köşebent 100x65x7'), ['kosebent-esitsiz', '100×65×7', null]);
  assert.deepEqual(s('pim 6x30'), ['pim', '6', 30]);
  assert.deepEqual(s('mil segmanı 20'), ['segman-mil', '20', null]);
  assert.deepEqual(s('delik segmanı 20'), ['segman-delik', '20', null]);
  assert.deepEqual(s('kama 8x7 40'), ['kama', '8×7', 40]);
  assert.deepEqual(s('kama mil 25'), ['kama', '8×7', null]);
  assert.deepEqual(s('oring 112'), ['oring', '112', null]);
  // eski aramalar bozulmaz
  assert.equal(ara('ipe 200').sonuc[0].aile, 'ipe');
  assert.equal(ara('m8 alyan 30').sonuc[0].aile, 'iso4762');
});

let fail = 0;
for (const [n, f] of tests) { try { f(); console.log('ok  ', n); } catch (e) { fail++; console.log('FAIL', n, '\n    ', e.message); } }
console.log(`${tests.length - fail}/${tests.length} geçti`);
if (fail) process.exit(1);
