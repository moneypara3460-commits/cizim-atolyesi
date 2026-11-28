// Çalıştır: node tests/meka-aktarim.test.mjs — hesaplar arası aktarım (kasnak / dişli → mil → rulman, kama)
import assert from 'node:assert/strict';
import { kasnaktanMile, dislidenMile, midenRulmana, midenKamaya, uygula } from '../meka/aktarim.js';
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

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
