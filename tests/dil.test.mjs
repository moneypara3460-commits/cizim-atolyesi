// Çoklu dil: dil seçimi, çeviri motoru ve sözlük bütünlüğü (node tests/dil.test.mjs)
import { csvKoru } from '../dil/cikti.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { motor, dilSec, DILLER } from '../dil/motor.js';
let n = 0; const t = (ad, f) => { f(); n++; console.log('ok   ' + ad); };

t('dil seçimi: kayıtlı seçim > sistem dili > İngilizce', () => {
  assert.equal(dilSec({ secim: 'en', diller: ['tr-TR'] }), 'en');
  assert.equal(dilSec({ secim: 'tr', diller: ['en-US'] }), 'tr');
  assert.equal(dilSec({ diller: ['tr-TR', 'en-US'] }), 'tr');
  assert.equal(dilSec({ diller: ['en-GB'] }), 'en');
  assert.equal(dilSec({ diller: ['ja-JP'] }), 'en', 'desteklenmeyen dil İngilizce açılır');
  assert.equal(dilSec({ diller: ['pl-PL', 'tr-TR'] }), 'tr', 'ikinci dil destekleniyorsa o');
  assert.equal(dilSec({ diller: [] }), 'en');
  assert.equal(dilSec({ secim: 'xx', diller: ['tr'] }), 'tr', 'geçersiz kayıt yok sayılır');
  assert.equal(dilSec({ diller: ['en-US'], eskiTr: true }), 'tr', 'uygulamayı Türkçe kullanmış kişi Türkçe kalır');
});
const c = motor({ 'Kutu': 'Box', 'Silindir': 'Cylinder', 'Kaydedildi: {0}': 'Saved: {0}', '{0} parça': '{0} parts', 'Hata: {0}': 'Error: {0}', 'açık': 'on', 'Perspektif: {0}': 'Perspective: {0}', 'Genişlik': 'Width', '{0} içinde {1}': '{1} in {0}' });
t('motor: tam metin, simge, sayı, birim, değişken, birleşik parça', () => {
  assert.equal(c('Kutu'), 'Box');
  assert.equal(c('  Kutu\n'), '  Box\n', 'boşluklar korunur');
  assert.equal(c('⬛ Kutu'), '⬛ Box');
  assert.equal(c('2. Silindir'), '2. Cylinder');
  assert.equal(c('Genişlik (mm)'), 'Width (mm)');
  assert.equal(c('Perspektif: açık'), 'Perspective: on');
  assert.equal(c('3 parça · Kutu'), '3 parts · Box');
  assert.equal(c('A içinde B'), 'B in A', 'yer tutucuların sırası değişebilir');
});
t('motor: bilinmeyen metin, sayı ve kod olduğu gibi kalır', () => {
  for (const s of ['Bilinmeyen yazı', '12,5', 'G01 X10 Y20 F300', 'M8 × 1.25', '', '→', 'ISO 4762']) assert.equal(c(s), s);
  assert.equal(c('Kaydedildi: benim özel parçam'), 'Saved: benim özel parçam', 'kullanıcının adı değişmez');
});
t('motor: ondalık virgül noktaya döner, koordinat ve kod bozulmaz', () => {
  const e = motor({ 'Çap: {0}': 'Diameter: {0}', 'Nokta: X,Y (ör. @100,50)': 'Point: X,Y (e.g. @100,50)' }, { nokta: true });
  assert.equal(e('12,85 kg'), '12.85 kg');
  assert.equal(e('Çap: 12,5'), 'Diameter: 12.5');
  assert.equal(e('Nokta: X,Y (ör. @100,50)'), 'Point: X,Y (e.g. @100,50)');
  for (const s of ['@100,50', '1,2,3', '10, 20', 'X10.5']) assert.equal(e(s), s);
  assert.equal(c('12,85 kg'), '12,85 kg', 'virgüllü dillerde değişmez');
});
t('motor: kalıp sözcüğü ortasından bölmez, yarı çevrilmiş cümle üretmez', () => {
  const e = motor({ '{0} parça{1}': '{0} parts{1}' });
  assert.equal(e('3 parça'), '3 parts');
  assert.equal(e('3 parçanın malzemesi seçilmedi'), '3 parçanın malzemesi seçilmedi');
});
t('motor: birleşik metin, takım numarası, yüzde, kullanıcı adı', () => {
  const e = motor({ 'Kaynak: {0}': 'Source: {0}', 'Kaynak': 'Weld', 'Düz freze': 'Flat end mill', 'Yük yok.': 'No load.', 'Mesnet yok.': 'No support.', 'Kaydedildi: {0}': 'Saved: {0!}', 'Kapak': 'Lid', '{0} ekle': 'Add {0}', 'Takım': 'Tool' }, { nokta: true });
  assert.equal(e('Kaynak: ASM tablosu'), 'Source: ASM tablosu');
  assert.equal(e('T1 Düz freze'), 'T1 Flat end mill');
  assert.equal(e('Yük yok. Mesnet yok.'), 'No load. No support.');
  assert.equal(e('ilerleme %50'), 'ilerleme 50%');
  assert.equal(e('Kaydedildi: Kapak'), 'Saved: Kapak');
  assert.equal(e('+ Takım ekle'), '+ Add Tool');
  const t1 = motor({ '{0} parça': '{0} parts' }, { nokta: true, tekil: true });
  assert.equal(t1('1 parça'), '1 part'); assert.equal(t1('11 parça'), '11 parts'); assert.equal(t1('2 parça'), '2 parts');
});
const EK = { en: (await import('../dil/en.js')).default, ayakkabi: (await import('../dil/en-ayakkabi.js')).default, tekstil: (await import('../dil/en-tekstil.js')).default };
for (const d of Object.keys(DILLER).filter((x) => x !== 'tr')) {
  const kaynak = fs.readFileSync(new URL(`../dil/${d}.js`, import.meta.url), 'utf8');
  const S = (await import(`../dil/${d}.js`)).default;
  t(`${d} sözlüğü: yer tutucular aynı, boş çeviri ve çift anahtar yok`, () => {
    const yer = (s) => [...new Set(s.replace(/!\}/g, '}').match(/\{\d+\}/g) || [])].sort().join();
    for (const [k, v] of Object.entries(S)) { assert.ok(v.trim(), 'boş: ' + k); assert.equal(yer(v), yer(k), k); }
    const satir = (kaynak.match(/^ {2}"/gm) || []).length;   // derlenmiş (tek satırlık) kodda sayılamaz
    if (satir) assert.equal(satir, Object.keys(S).length, 'aynı anahtar iki kez yazılmış');
  });
  t(`${d} sözlüğü: çeviride Türkçe harf kalmamış`, () => {
    const izin = /"[^"]*(?:"|$)|Çizim Atölyesi|Türkiye|Yılmaz Redüktör|yedek|Würth|sığdır|Makine Emniyeti Yönetmeliği/g;
    const kalan = Object.entries(S).filter(([, v]) => /[ğışĞİŞçöüÇÖÜ]/.test(v.replace(izin, '')));
    assert.deepEqual(kalan, []);
  });
  t(`${d} sözlüğü: ölçü standartları ve kodlar korunmuş`, () => {
    for (const [k, v] of Object.entries(S)) for (const x of k.match(/\b(?:ISO|DIN|EN) \d+(?:-\d+)?/g) || []) assert.ok(v.includes(x), `${x} kayıp: ${k}`);
  });
}
for (const ek of ['tekstil', 'ayakkabi']) t(`en-${ek}: bölüm sözlüğü yer tutucuları aynı, Türkçe harf yok`, () => {
  const S = EK[ek], en = EK.en, yer = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
  for (const [k, v] of Object.entries(S)) { assert.equal(yer(v), yer(k), k); assert.ok(!/[ğışĞİŞçöüÇÖÜ]/.test(v), v); }
});
t('güvenlik: özel hazırlanmış uzun metin çeviri motorunu kilitleyemez', () => {
  const c = motor(EK.en, { nokta: true, tekil: true }), W = Object.keys(EK.en).filter((k) => k.length < 60).slice(0, 400);
  for (const s of ['a = parça '.repeat(290), W.join(' ').slice(0, 2990), W.join(' · ').slice(0, 2990), W.join(': ').slice(0, 2990), '(parça) '.repeat(370), 'a → parça — b '.repeat(210)]) { const b = performance.now(); c(s); const g = performance.now() - b; assert.ok(g < 3000, g.toFixed(0) + ' ms: ' + s.slice(0, 40)); }
});
t('güvenlik: CSV hücresi Excel formülü olarak çalışmaz, sayılar değişmez', () => {
  assert.equal(csvKoru('\uFEFFAd;Boy\r\n=HYPERLINK("x");-5,2\r\n@a;+3\r\n"=1+1;x";-\r\n-cmd|a;Parça = 3;-K1;+24 V;-X1:2'), '\uFEFFAd;Boy\r\n\'=HYPERLINK("x");-5,2\r\n\'@a;+3\r\n"\'=1+1;x";-\r\n\'-cmd|a;Parça = 3;-K1;+24 V;-X1:2');
});
console.log(`dil: ${n} test geçti`);
