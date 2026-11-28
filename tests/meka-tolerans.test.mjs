// Çalıştır: node tests/meka-tolerans.test.mjs — tolerans zinciri
import assert from 'node:assert/strict';
import { tolHesap, tolSanitize, halkaSapma, halkaYeni, Phi, TOL_ORNEK, tolRapor } from '../meka/tolerans.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Normal dağılım Φ: bilinen değerler', () => {
  near(Phi(0), 0.5, 1e-7); near(Phi(1), 0.841345, 1e-6); near(Phi(-3), 0.0013499, 1e-6); near(Phi(3) - Phi(-3), 0.9973, 1e-4);
});
t('Sınıftan sapma: ISO 2768 m (24 mm → ±0,2), IT7 (24 mm → ±0,0105), tablo dışı → null', () => {
  assert.deepEqual(halkaSapma(halkaYeni({ N: 24, sinif: 'm' })), { u: 0.2, l: -0.2 });
  const it = halkaSapma(halkaYeni({ N: 24, sinif: 'IT7' })); near(it.u, 0.0105, 1e-12); near(it.l, -0.0105, 1e-12);
  assert.equal(halkaSapma(halkaYeni({ N: 0.3, sinif: 'm' })), null);
  assert.ok(/tablo değeri yok/.test(tolHesap({ halkalar: [halkaYeni({ N: 900, sinif: 'IT7', s: 1 })] }).hata));
});
t('En kötü durum ve RSS: elle hesapla aynı; simetrik zincirde ortalama = nominal', () => {
  const r = tolHesap(TOL_ORNEK());
  near(r.nom, 62 - 15 - 20 - 24 - 1.5, 1e-9);
  near(r.wcMax, 62.1 - 14.88 - 19.95 - 23.8 - 1.44, 1e-9); near(r.wcMin, 62 - 15 - 20.05 - 24.2 - 1.5, 1e-9);
  near(r.mu, 62.05 - 14.94 - 20 - 24 - 1.47, 1e-9);
  near(r.sigma, Math.sqrt((0.05 ** 2 + 0.06 ** 2 + 0.05 ** 2 + 0.2 ** 2 + 0.03 ** 2) / 9), 1e-12);
  near(r.H.reduce((a, h) => a + h.pay, 0), 1, 1e-12);
  const s = tolHesap({ halkalar: [halkaYeni({ N: 50, u: 0.1, l: -0.1, s: 1 }), halkaYeni({ N: 49, u: 0.1, l: -0.1, s: -1 })] });
  near(s.mu, s.nom, 1e-12); near(s.wcMax - s.wcMin, 0.4, 1e-12); near(s.rssMax - s.rssMin, 6 * Math.sqrt(2) * 0.1 / 3, 1e-12);
});
t('Ret olasılığı ve kontroller: tam ortada ±3σ aralıkta ~%0,27; dar aralıkta hata; kayma ve daraltma önerisi', () => {
  const H = [halkaYeni({ N: 10, u: 0.3, l: -0.3, s: 1 })];
  near(tolHesap({ halkalar: H, alt: 9.7, ust: 10.3 }).red, 0.0027, 1e-4);
  const dar = tolHesap({ halkalar: H, alt: 9.9, ust: 10.1 }); assert.ok(!dar.uygun && dar.red > 0.3);
  assert.ok(dar.kontroller.some((k) => /katına inmeli/.test(k.metin)));
  const kay = tolHesap(TOL_ORNEK()); assert.ok(kay.uygun && kay.kontroller.some((k) => /ortadan kaymış.*0,540 mm küçültecek/.test(k.metin)));
  assert.ok(/Dişli göbeği/.test(kay.kontroller.at(-1).metin));
  assert.ok(/üst sapma alt sapmadan küçük/.test(tolHesap({ halkalar: [halkaYeni({ u: -0.2, l: 0.1 })] }).hata));
  assert.ok(/en az bir halka/.test(tolHesap({ halkalar: [] }).hata));
  assert.equal(tolSanitize({ halkalar: [{ s: 5, sinif: 'zz' }] }).halkalar[0].sinif, 'elle');
  assert.ok(/TOLERANS ZİNCİRİ/.test(tolRapor(kay, 'D').join('\n')));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
