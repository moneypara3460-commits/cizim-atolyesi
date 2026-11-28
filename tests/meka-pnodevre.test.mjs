// Çalıştır: node tests/meka-pnodevre.test.mjs — pnömatik devre
import assert from 'node:assert/strict';
import { pnoHesap, pnoSanitize, silYeni, anmaDebi, hortumOner, HORTUM_IC, ROD, PNO_ORNEK, pnoRapor } from '../meka/pnodevre.js';
import { CYL_ROD, pneumatic } from '../meka/calc.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const PI = Math.PI;

t('Mil çapları Hesaplar sekmesindekiyle aynı; hortumsuz tüketim mevcut pnömatik hesapla aynı', () => {
  assert.deepEqual(ROD, CYL_ROD);
  const r = pnoHesap({ p: 6, silindirler: [silYeni({ D: 50, strok: 100, cevrim: 20, adet: 1, t: 1, hL: 0 })] });
  const c = pneumatic({ D: 50, d: null, strok: 100, p: 6, yuk: 100, yon: 'itme', dinamik: true, cevrim: 20, eta: 1 });
  near(r.S[0].Vc, c.sonuc.Vcyc, 1e-9); near(r.Q, c.sonuc.Q, 1e-9);
});
t('Hortum hacmi, adet ve kompresör: elle hesapla aynı', () => {
  const c = silYeni({ D: 32, strok: 100, cevrim: 30, adet: 2, t: 0.5, hD: 6, hL: 2 }), r = pnoHesap({ p: 6, kacak: 10, yedek: 30, ozgul: 7, silindirler: [c] });
  const Vh = 2 * PI / 4 * 16 * 2000 * 6 / 1.013 / 1e6; near(r.S[0].Vh, Vh, 1e-12);
  near(r.Q, r.S[0].Vc * 60, 1e-9); near(r.Qk, r.Q * 1.1 * 1.3, 1e-9); near(r.P, r.Qk / 1000 * 7, 1e-12);
});
t('Valf anma debisi: 6 bar, 1 bar düşümde tepe debiye eşit; düşüm küçülünce büyür; hortum önerisi hız ≤ 20 m/s', () => {
  near(anmaDebi(100, 6, 1), 100, 1e-12); assert.ok(anmaDebi(100, 6, 0.5) > 100 && anmaDebi(100, 4, 1) > 100);
  const h = hortumOner(60), A = PI * HORTUM_IC[h] ** 2 / 4 * 1e-6; assert.ok(60 / 60000 / A <= 20); assert.equal(hortumOner(1000), null);
  const onceki = [4, 6, 8, 10, 12, 16][[4, 6, 8, 10, 12, 16].indexOf(h) - 1]; assert.ok(60 / 60000 / (PI * HORTUM_IC[onceki] ** 2 / 4 * 1e-6) > 20);
  const r = pnoHesap({ p: 6, silindirler: [silYeni({ D: 50, strok: 100, t: 0.5 })] });
  near(r.S[0].Qtepe, PI * 625 * 100 * (7.013 / 1.013) / 1e6 / 0.5 * 60, 1e-9);
});
t('Kontroller: dar hortum, hızlı piston, çevrime yetişmeme; şablon; sanitize; rapor', () => {
  const r = pnoHesap(PNO_ORNEK()); assert.ok(r.uygun && r.kontroller.some((k) => /Ürün itici.*hortum dar/.test(k.metin)));
  assert.ok(pnoHesap({ silindirler: [silYeni({ strok: 300, t: 0.2 })] }).kontroller.some((k) => /yastıklama/.test(k.metin)));
  const y = pnoHesap({ silindirler: [silYeni({ cevrim: 60, t: 0.8 })] }); assert.ok(!y.uygun && /yetişmez/.test(y.kontroller[0].metin));
  assert.ok(/En az bir silindir/.test(pnoHesap({ silindirler: [] }).hata));
  const s = pnoSanitize({ silindirler: [{ D: 33, hD: 7, adet: 2.6 }] }).silindirler[0]; assert.deepEqual([s.D, s.hD, s.adet], [32, 6, 3]);
  assert.ok(/PNÖMATİK DEVRE/.test(pnoRapor(r, 'D').join('\n')));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
