// Çalıştır: node tests/meka-aktarim.test.mjs — hesaplar arası aktarım (kasnak / dişli → mil → rulman, kama)
import assert from 'node:assert/strict';
import { kasnaktanMile, dislidenMile, midenRulmana, midenKamaya, uygula, motordanYuk, valflerdenYukler, yukAktar } from '../meka/aktarim.js';
import { elekSanitize, yukEkle, elekSystem } from '../meka/elec.js';
import { pnoHesap, PNO_ORNEK } from '../meka/pnodevre.js';
import { kasnakHesap, KASNAK_ORNEK } from '../meka/kasnak.js';
import { disliHesap, DISLI_ORNEK } from '../meka/disli.js';
import { shaft, bearingLife, SHAFT_DEFAULTS, BEARING_DEFAULTS, reportLines } from '../meka/calc.js';
import { kamaHesap, KAMA_DEFAULTS } from '../meka/kama.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Kasnaktan mile: mile gelen yük, çıkış torku ve devri', () => {
  const r = kasnakHesap(KASNAK_ORNEK()), y = kasnaktanMile(r);
  near(y.mil.F, r.Fw, 0.05); near(y.mil.T, r.T2, 0.005); near(y.rulman.n, r.n2, 0.5);
  assert.equal(kasnaktanMile({ hata: 'x' }), null);
});
t('Dişliden mile: normal diş kuvveti F_t / cos 20°, çıkış torku ve devri', () => {
  const r = disliHesap(DISLI_ORNEK()), y = dislidenMile(r);
  near(y.mil.F, r.Ft / Math.cos(20 * Math.PI / 180), 0.05); near(y.mil.T, r.T2, 0.005); near(y.rulman.n, r.n2, 0.5);
});
t('Zincir: kasnak → mil → rulman ve kama; değerler hesaplara doğru girer, rapor aktarımı yazar', () => {
  const mil = { ...SHAFT_DEFAULTS, L: 200, a: 50, d: 25 }, rul = { ...BEARING_DEFAULTS }, kama = { ...KAMA_DEFAULTS };
  const y = kasnaktanMile(kasnakHesap(KASNAK_ORNEK()));
  assert.deepEqual(uygula(mil, y.mil).sort(), ['F', 'T']); uygula(rul, y.rulman);
  mil._kaynak = 'Kayış–kasnaktan aktarıldı';
  const rm = shaft(mil); near(rm.sonuc.R1, y.mil.F * 150 / 200, 1e-9);
  const yr = midenRulmana(rm); uygula(rul, yr.rulman); near(rul.Fr, Math.round(y.mil.F * 0.75 * 10) / 10, 1e-9); near(rul.n, 700, 1e-9);
  assert.ok(bearingLife(rul).sonuc.L10h > 0);
  uygula(kama, midenKamaya(mil).kama); assert.equal(kama.d, 25); near(kama.T, y.mil.T, 1e-12);
  assert.ok(!kamaHesap(kama).hata);
  { const L = reportLines(rm).join('\n'); assert.ok(/Aktarım: Kayış–kasnaktan/.test(L) && !/_kaynak/.test(L)); }
  assert.deepEqual(uygula(mil, { F: NaN, T: mil.T }), [], 'geçersiz ya da aynı değer yazılmaz');
});

t('Elektriğe: motor anma tork × devirden güç, 1,5 kW altı 1 faz; valf bobinleri 24 V DC, gücü boş; aynı ad güncellenir, kullanıcı değeri korunur', () => {
  const y = motordanYuk('Vidalı eksen', { Tn: 1.27, nmax: 3000 }); assert.equal(y.P, Math.round(1.27 * 2 * Math.PI * 3000 / 60)); assert.equal(y.tur, 'ac1'); assert.equal(y.ad, 'Servo: Vidalı eksen');
  assert.equal(motordanYuk('X', { Tn: 10, nmax: 3000 }).tur, 'ac3'); assert.equal(motordanYuk('X', { Tn: 0, nmax: 3000 }), null);
  const E = elekSanitize(null), v = valflerdenYukler(pnoHesap(PNO_ORNEK()));
  assert.equal(v.length, 4); assert.ok(v.every((q) => q.tur === 'dc' && Number.isNaN(q.P)));
  assert.deepEqual(yukAktar(E, [y, ...v], yukEkle), { eklenen: 5, guncellenen: 0 });
  E.yukler.find((q) => q.ad === 'Valf bobini: Bıçak').P = 2.5;
  assert.deepEqual(yukAktar(E, [{ ...y, P: 500 }, ...v], yukEkle), { eklenen: 0, guncellenen: 5 });
  assert.equal(E.yukler.length, 5); assert.equal(E.yukler.find((q) => q.ad === 'Valf bobini: Bıçak').P, 2.5, 'katalog değeri silinmez'); assert.equal(E.yukler[0].P, 500);
  assert.ok(elekSanitize(JSON.parse(JSON.stringify(E))).yukler.length === 5, 'kaydedilip yüklenebilir');
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
