// Çalıştır: node tests/meka-yorulma.test.mjs — dönen mil yorulması (Shigley)
import assert from 'node:assert/strict';
import { shaft, yorulmaSe, yorulmaN, SHAFT_DEFAULTS, CENTIK, reportLines } from '../meka/calc.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Marin katsayıları: Se\' = 0,5·Rm (1400 üstü 700), ka işlenmiş 4,51·Rm^−0,265, kb 1,24·d^−0,107, ke %90 = 0,897', () => {
  const s = yorulmaSe(510, 25, 'islenmis', '90');
  near(s.Se0, 255, 1e-12); near(s.ka, 4.51 * 510 ** -0.265, 1e-12); near(s.kb, 1.24 * 25 ** -0.107, 1e-12); near(s.ke, 0.897, 1e-12);
  near(s.Se, s.ka * s.kb * s.ke * 255, 1e-12);
  near(yorulmaSe(1600, 25, 'islenmis', '50').Se0, 700, 1e-12);
  near(yorulmaSe(600, 80, 'taslanmis', '50').kb, 1.51 * 80 ** -0.157, 1e-12);
  assert.ok(yorulmaSe(600, 25, 'taslanmis', '90').Se > yorulmaSe(600, 25, 'dovme', '90').Se, 'taşlanmış yüzey daha dayanıklı');
});
t('Goodman: Shigley örnek 7-1 mertebesi; elle hesapla aynı; tork yoksa yalnız eğilme', () => {
  // d = 25, M = 50 N·m, T = 20 N·m, Rm 510, Se 170, Kf 2,14, Kfs 3 → 1/n = 16/(π·25³)·(2·2,14·50000/170 + √3·3·20000/510)
  near(yorulmaN(25, 50000, 20, 510, 170, 2.14, 3), Math.PI * 15625 / (16 * (2 * 2.14 * 50000 / 170 + Math.sqrt(3) * 3 * 20000 / 510)), 1e-9);
  near(yorulmaN(25, 50000, 0, 510, 170, 1, 1), 170 * Math.PI * 15625 / (32 * 50000), 1e-9, 'n = Se / σa');
  assert.equal(yorulmaN(25, 0, 0, 510, 170, 1, 1), Infinity);
});
t('Mil hesabında: örnek uygun; çentik kötüleşince güvenlik düşer; gereken çapta tam sınırda; dönmeyen milde kontrol yok', () => {
  const r = shaft({ ...SHAFT_DEFAULTS, d: 25 }); assert.ok(r.uygun && r.sonuc.yor.n > 1.5);
  const seg = shaft({ ...SHAFT_DEFAULTS, d: 25, centik: 'segman' }); assert.ok(seg.sonuc.yor.n < r.sonuc.yor.n);
  const zayif = shaft({ ...SHAFT_DEFAULTS, d: 18, tIzin: 0 }); assert.ok(!zayif.uygun && zayif.kontroller.some((k) => !k.ok && /çatlayıp kırılır: çapı en az \d+ mm/.test(k.metin)));
  const tam = shaft({ ...SHAFT_DEFAULTS, d: zayif.sonuc.yor.dGer, tIzin: 0 }); near(tam.sonuc.yor.n, 1.5, 1e-6, 'gereken çapta n = istenen');
  const sabit = shaft({ ...SHAFT_DEFAULTS, d: 18, tIzin: 0, donen: 'hayir' }); assert.equal(sabit.sonuc.yor, null); assert.ok(sabit.kontroller.some((k) => /yorulma kontrolü yapılmadı/.test(k.metin)));
  assert.deepEqual(Object.keys(CENTIK), ['yok', 'kama', 'kademe', 'kademeR', 'segman']);
  const L = reportLines(r, 'D').join('\n'); assert.ok(/Yorulma güvenliği/.test(L) && /Marin/.test(L));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
