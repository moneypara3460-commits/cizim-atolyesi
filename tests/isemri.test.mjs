// Çalıştır: node tests/isemri.test.mjs
// İş emri (isemri.js): parça türünden işlem rotası, istasyon sırası, adet çarpımı, profil kesim listesi, hazır parçaların
// satın alma listesi, oyukların delik işlemi olması, gizli / yardımcı parçaların dışarıda kalması, fiyat / süre yazılmaması.
import assert from 'node:assert/strict';
import { islemler, isEmriVerisi } from '../isemri.js';
import { frameCalc } from '../logic.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);

const kutu = { id: 1, type: 'box', name: 'Taban plakası', w: 200, l: 100, h: 10, c: 1, op: 'add' };
const mil = { id: 2, type: 'cylinder', name: 'Mil', d: 20, h: 150, op: 'add', thread: 'M20' };
const delik = { id: 3, type: 'cylinder', name: 'Delik', d: 9, h: 14, op: 'sub' };
const sac = { id: 4, type: 'sheet', name: 'Kapak', st: 2, sr: 2, sw: 50, sk: 0.44, seg: [{ L: 40 }, { a: 90, L: 40 }], op: 'add' };
const sase = { id: 5, type: 'frame', name: 'Şase', fr: 'table', pf: 'k40', fw: 800, fd: 500, fh: 700, fs: 150, op: 'add' };
const civata = { id: 6, type: 'cylinder', name: 'Cıvata', d: 8, h: 30, op: 'add', std: { aile: 'iso4762', yazi: 'M8×30' } };
const bas = { id: 7, type: 'cylinder', d: 13, h: 8, op: 'add', aux: true, parent: 6 };
const gizli = { id: 8, type: 'box', w: 10, l: 10, h: 10, op: 'add', hidden: true };

t('Parça türünden işlem rotası: kutu freze, mil torna (diş), sac lazer + abkant, şase kesim + kaynak, hazır parça satın alma', () => {
  assert.deepEqual(islemler(kutu).map((x) => x[0]), ['Testere', 'Freze']);
  assert.match(islemler(kutu)[1][1], /200 × 100 × 10.*1 pah/);
  assert.deepEqual(islemler(mil).map((x) => x[0]), ['Testere', 'Torna']); assert.match(islemler(mil)[1][1], /dış diş M20/);
  assert.deepEqual(islemler(sac).map((x) => x[0]), ['Lazer / plazma', 'Abkant']); assert.match(islemler(sac)[1][1], /1 büküm/);
  assert.deepEqual(islemler(sase).map((x) => x[0]), ['Testere', 'Kaynak', 'Taşlama / boya']);
  assert.deepEqual(islemler(civata), [['Satın alma', 'Standart / hazır parça: M8×30']]);
  assert.deepEqual(islemler({ type: 'sketch', h: 5 }).map((x) => x[0]), ['Lazer / su jeti']);
  assert.deepEqual(islemler({ type: 'sketch', h: 40 }).map((x) => x[0]), ['Testere', 'Freze']);
});

t('İş emri: adet çarpılır, oyuk ana parçaya delik işlemi olur, gizli / yardımcı parça yok, istasyonlar atölye sırasında', () => {
  const V = isEmriVerisi({ proje: 'Deneme', adet: 3, parcalar: [kutu, mil, delik, sac, sase, civata, bas, gizli], malzeme: () => 'S235 çelik', kaynakDikis: 4, no: 'İE-1' });
  assert.equal(V.adet, 3);
  assert.deepEqual(V.parcalar.map((p) => p.ad), ['Taban plakası', 'Mil', 'Kapak', 'Şase', 'Cıvata']);
  assert.ok(V.parcalar.every((p) => p.adet === 3));
  assert.equal(V.parcalar[4].malzeme, '', 'hazır parçaya malzeme yazılmaz');
  assert.ok(V.parcalar[0].islemler.some(([i, is]) => i === 'Delik' && /Ø9/.test(is)), 'oyuk taban plakasına delik');
  const sira = V.operasyonlar.map((o) => o.istasyon);
  assert.deepEqual(sira, ['Satın alma', 'Testere', 'Lazer / plazma', 'Abkant', 'Torna', 'Freze', 'Delik', 'Kaynak', 'Taşlama / boya']);
  assert.deepEqual(V.operasyonlar.map((o) => o.sira), [10, 20, 30, 40, 50, 60, 70, 80, 90]);
  assert.ok(V.operasyonlar.find((o) => o.istasyon === 'Kaynak').isler.some((x) => /4 kaynak dikişi/.test(x.is)), 'montaj kaynağı');
  assert.deepEqual(V.satinAlma, [{ ad: 'Standart / hazır parça: M8×30', adet: 3 }]);
  assert.ok(V.kontrol.some((k) => /Kaynak dikişleri/.test(k)) && V.kontrol.some((k) => /Büküm açıları/.test(k)) && V.kontrol.some((k) => /Hazır parçalar/.test(k)));
});

t('Profil kesim listesi şasenin kendi kesim gruplarından gelir, adetle çarpılır; toplam parça sayısı tutar', () => {
  const c = frameCalc(sase);
  const V = isEmriVerisi({ adet: 2, parcalar: [sase] });
  const top = V.kesim.reduce((s, k) => s + k.adet, 0);
  assert.equal(top, c.members.length * 2);
  for (const k of V.kesim) assert.ok(k.boy > 0 && /°/.test(k.kesim) && k.profil);
});

t('Fiyat ve süre yazılmaz; işlem sırası öneri olarak işaretli; geçersiz adet 1 olur', () => {
  const V = isEmriVerisi({ adet: 'abc', parcalar: [kutu] });
  assert.equal(V.adet, 1);
  const metin = JSON.stringify(V);
  assert.ok(!/₺|TL|\$|dakika|saat/.test(metin.replace(/Maliyet sekmesine/, '')), 'fiyat / süre yok');
  assert.match(V.not, /öneridir/);
  assert.equal(V.montaj, null);
  assert.deepEqual(isEmriVerisi({ parcalar: [kutu], montaj: ['Taban yerleştirilir'] }).montaj, ['Taban yerleştirilir']);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
