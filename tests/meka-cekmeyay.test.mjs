// Çalıştır: node tests/meka-cekmeyay.test.mjs — çekme yayı (Shigley bölüm 10)
import assert from 'node:assert/strict';
import { cyayHesap, cyaySanitize, CYAY_ORNEK, cyayRapor, onGerilmeAraligi } from '../meka/cekmeyay.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const PI = Math.PI;

t('Yay sabiti, serbest boy, ön gerilme ve kuvvetler elle hesapla aynı', () => {
  const r = cyayHesap(CYAY_ORNEK());   // d 1,5 · D 12 · Nb 20 · DH tel
  const C = 8, Na = 20 + 81500 / 206000;
  near(r.C, C, 1e-12); near(r.Na, Na, 1e-12);
  near(r.R, 81500 * 1.5 ** 4 / (8 * 12 ** 3 * Na), 1e-9);
  near(r.L0, (2 * C - 1 + 20) * 1.5, 1e-9);   // 52,5 mm
  const ti = 231 / Math.exp(0.105 * C); near(r.Fi, ti * PI * 1.5 ** 3 / (8 * 12), 1e-9); assert.ok(r.otoFi);
  near(r.F1, r.Fi + r.R * (60 - 52.5), 1e-9); near(r.F2, r.Fi + r.R * (75 - 52.5), 1e-9);
  near(r.R, 1.4634, 1e-3); near(r.F2, 43.94, 0.01);
});
t('Gerilmeler: gövde K_B, kanca A (eğilme), kanca B (burulma) ve izin değerleri', () => {
  const r = cyayHesap(CYAY_ORNEK()), C = 8, k8 = 8 * 12 / (PI * 1.5 ** 3);
  near(r.KB, (4 * C + 2) / (4 * C - 3), 1e-12); near(r.tau2, r.KB * k8 * r.F2, 1e-9);
  const KA = (4 * C * C - C - 1) / (4 * C * (C - 1)); near(r.sA2, r.F2 * (KA * 16 * 12 / (PI * 1.5 ** 3) + 4 / (PI * 1.5 ** 2)), 1e-9);
  near(r.KBh, (4 * 4 - 1) / (4 * 4 - 4), 1e-12);   // r2 = 2d → C2 = 4
  near(r.tB2, r.KBh * k8 * r.F2, 1e-9);
  near(r.izG, 0.45 * r.Rm, 1e-9); near(r.izA, 0.75 * r.Rm, 1e-9); near(r.izB, 0.40 * r.Rm, 1e-9);
  assert.ok(r.uygun); assert.ok(r.nf > 1.2 && r.nfB > 1.2);
  // paslanmaz telde sınırlar düşer
  const n = cyayHesap({ ...CYAY_ORNEK(), mat: 'ns' }); near(n.izG, 0.35 * n.Rm, 1e-9);
});
t('Kontroller: aşırı uzama hata, kısa montaj boyu reddedilir, ön gerilme aralık dışı uyarı', () => {
  const r = cyayHesap({ ...CYAY_ORNEK(), L2: 200 }); assert.equal(r.uygun, false); assert.ok(r.kontroller.some((c) => !c.ok && /Gövde gerilmesi/.test(c.metin)));
  assert.ok(cyayHesap({ ...CYAY_ORNEK(), L1: 40 }).hata);
  const ar = onGerilmeAraligi(1.5, 12), y = cyayHesap({ ...CYAY_ORNEK(), Fi: ar.Fmax * 1.5 });
  assert.ok(y.kontroller.some((c) => !c.ok && c.duzey === 'uyari' && /Ön gerilme/.test(c.metin)));
  assert.equal(cyaySanitize({ mat: 'x', d: 'a', dinamik: 3 }).mat, 'dh');
  assert.ok(cyayRapor(cyayHesap(CYAY_ORNEK()), 'P').some((l) => /Yay sabiti R = 1\.463/.test(l)));
});

if (fail) { console.log(fail + " test başarısız"); process.exit(1); }
console.log("Tüm testler geçti");
