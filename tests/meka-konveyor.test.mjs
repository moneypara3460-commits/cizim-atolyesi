// Çalıştır: node tests/meka-konveyor.test.mjs — bant konveyör
import assert from 'node:assert/strict';
import { konvHesap, konvSanitize, KONV_ORNEK, konvRapor } from '../meka/konveyor.js';
import { konveyordenMile } from '../meka/aktarim.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const G = 9.81, PI = Math.PI;

t('Kuvvetler: sürtünme, dönüş, yükseltme, birikim, kalkış — elle hesapla aynı', () => {
  const r = konvHesap(KONV_ORNEK());
  near(r.F1, 0.35 * G * 3 * 11.5, 1e-9); near(r.F2, 0.03 * G * 3 * 1.5, 1e-9); near(r.F3, 0, 1e-12); near(r.F4, 0.35 * G * 1 * 10, 1e-9);
  near(r.F5, (3 * 13 + 4) * 0.3 / 0.5, 1e-9); near(r.Te, r.F1 + r.F2 + r.F3 + r.F4, 1e-9);
  const y = konvHesap({ ...KONV_ORNEK(), H: 0.5 }); near(y.F3, G * 0.5 * 10, 1e-9);
});
t('Tambur: Euler sınırında T₁/T₂ = e^(μφ); tork, devir, oran, güç; 180° sarımda mil yükü T₁ + T₂', () => {
  const r = konvHesap(KONV_ORNEK());
  near(r.T1 / r.T2, Math.exp(0.3 * PI), 1e-9); near(r.T1 - r.T2, r.Tk, 1e-9);
  near(r.M, r.Te * 0.04, 1e-12); near(r.n, 60 * 0.3 / (PI * 0.08), 1e-9); near(r.i, 1400 / r.n, 1e-9);
  near(r.P, r.Te * 0.3 / 0.85, 1e-9); near(r.Pmot, r.P * 1.2, 1e-9); near(r.Fw, r.T1 + r.T2, 1e-6); near(r.kBant, r.T1 / 400, 1e-12);
});
t('Kontroller: bant dayanımı, dik eğim, aşırı birikim; mile aktarım; sanitize; rapor', () => {
  assert.ok(konvHesap(KONV_ORNEK()).uygun);
  const z = konvHesap({ ...KONV_ORNEK(), kN: 0.5 }); assert.ok(!z.uygun && /kopar/.test(z.kontroller[0].metin));
  assert.ok(konvHesap({ ...KONV_ORNEK(), H: 1.2 }).kontroller.some((k) => !k.ok && /ürün kayabilir/.test(k.metin)));
  assert.ok(konvHesap({ ...KONV_ORNEK(), mut: 0.04, Lb: 3, muu: 0.6 }).kontroller.some((k) => !k.ok && /çok frenliyor/.test(k.metin)));
  const r = konvHesap(KONV_ORNEK()), y = konveyordenMile(r); near(y.mil.F, r.Fw, 0.05); near(y.mil.T, r.Mk, 0.005); near(y.rulman.n, r.n, 0.5);
  assert.ok(/boyunu aşamaz/.test(konvHesap({ ...KONV_ORNEK(), Lb: 5 }).hata)); assert.equal(konvSanitize({ L: 'x' }).L, 3);
  assert.ok(/BANT KONVEYÖR/.test(konvRapor(r, 'D').join('\n')));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
