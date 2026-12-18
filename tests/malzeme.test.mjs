// Çalıştır: node tests/malzeme.test.mjs — malzeme tahmini (yoğunluk + mıknatıs testi)
import assert from 'node:assert/strict';
import { malzemeTahmin, miknatisKarari, yogunluk } from '../scan/malzeme.js';

let fail = 0;
const t = (ad, fn) => { try { fn(); console.log('ok   ', ad); } catch (e) { fail++; console.log('FAIL ', ad, '\n     ', e.message); } };
const ilk = (o) => malzemeTahmin(o)[0].ad;

t('alüminyum: 27 g / 10 cm³, mıknatıs yok', () => assert.equal(ilk({ yogunluk: yogunluk(27, 10), miknatis: miknatisKarari(48, 48.4) }), 'Alüminyum alaşımı'));
t('çelik: 7,85 g/cm³ + mıknatıs var', () => assert.equal(ilk({ yogunluk: 7.85, miknatis: miknatisKarari(45, 120) }), 'Çelik (karbon / alaşımlı)'));
t('östenitik paslanmaz: 7,95 + mıknatıs yok → çelik değil, 304/316', () => assert.match(ilk({ yogunluk: 7.95, miknatis: miknatisKarari(45, 45.5) }), /östenitik/));
t('pirinç: 8,5, mıknatıs yok', () => assert.equal(ilk({ yogunluk: 8.5, miknatis: miknatisKarari(45, 45) }), 'Pirinç'));
t('ahşap: 0,6', () => assert.match(ilk({ yogunluk: 0.6 }), /Ahşap/));
t('yalnız mıknatıs (yoğunluk yok): demir grubu öne çıkar', () => assert.match(ilk({ miknatis: miknatisKarari(45, 200) }), /demir|Çelik|ferritik/));
t('olasılıklar toplamı 1', () => assert.ok(Math.abs(malzemeTahmin({ yogunluk: 2.7 }).reduce((a, b) => a + b.olasilik, 0) - 1) < 1e-9));
t('mıknatıs kararı eşikleri', () => {
  assert.equal(miknatisKarari(45, 46).karar, 'hayir');
  assert.equal(miknatisKarari(45, 50).karar, 'zayif');
  assert.equal(miknatisKarari(45, 70).karar, 'evet');
  assert.equal(miknatisKarari(45, 47, 3).karar, 'hayir', 'gürültülü sensörde 2 µT fark yok sayılır');
});
t('geçersiz yoğunluk girdisi', () => { assert.equal(yogunluk(0, 10), null); assert.equal(yogunluk(10, 0), null); });
console.log(fail ? fail + ' başarısız' : 'tümü geçti');
process.exit(fail ? 1 : 0);
