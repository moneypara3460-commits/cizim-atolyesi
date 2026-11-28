// Çalıştır: node tests/meka-kaynak.test.mjs — köşe kaynağı
import assert from 'node:assert/strict';
import { birim, fvw, kaynakHesap, kaynakSanitize, KAYNAK_ORNEK, kaynakRapor } from '../meka/kaynak.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const PI = Math.PI;

t('Dayanım: f_vw,d = f_u/(√3·β_w·γ_M2) — S235 207,8, S275 233,6, S355 261,7 MPa', () => {
  near(fvw('S235'), 360 / (Math.sqrt(3) * 0.8 * 1.25), 1e-9); near(fvw('S235'), 207.85, 0.01);
  near(fvw('S275'), 233.6, 0.1); near(fvw('S355'), 261.7, 0.1);
});
t('Birim özellikler: çizgi yöntemi tablosu', () => {
  assert.deepEqual([birim({ desen: 'tek', d: 60 }).Lw, birim({ desen: 'tek', d: 60 }).Sw], [60, 600]);
  assert.deepEqual([birim({ desen: 'iki', d: 90 }).Lw, birim({ desen: 'iki', d: 90 }).Sw], [180, 2700]);
  const r = birim({ desen: 'dikdortgen', b: 50, d: 90 }); assert.deepEqual([r.Lw, r.Sw], [280, 50 * 90 + 2700]);
  const c = birim({ desen: 'boru', D: 40 }); near(c.Lw, PI * 40, 1e-12); near(c.Sw, PI * 400, 1e-9); near(c.Jw, PI * 16000, 1e-9);
});
t('Gerilmeler: şablon elle hesapla aynı; gerilme 1/a ile değişir; gereken a ile kullanım ≤ %100', () => {
  const r = kaynakHesap(KAYNAK_ORNEK());
  near(r.tF, 7500 / 800, 1e-9); near(r.sM, 7500 * 150 / (4 * 10000 / 3), 1e-9); near(r.f, Math.hypot(r.sM, r.tF), 1e-9);
  const r2 = kaynakHesap({ ...KAYNAK_ORNEK(), a: 8 }); near(r2.f, r.f / 2, 1e-9);
  const ag = kaynakHesap({ ...KAYNAK_ORNEK(), F: 15000, a: 4, t1: 20, t2: 20 }); assert.ok(!ag.uygun && /kopar/.test(ag.kontroller[0].metin));
  const ok = kaynakHesap({ ...KAYNAK_ORNEK(), F: 15000, a: ag.aGer, t1: 20, t2: 20 }); assert.ok(ok.S >= 1 && ok.uygun, 'önerilen a yeter: ' + ag.aGer);
  assert.ok(kaynakHesap({ ...KAYNAK_ORNEK(), F: 15000, a: ag.aGer - 0.5, t1: 20, t2: 20 }).S < 1, 'yarım mm incesi yetmez');
});
t('Boru burulması τ = 2T/(aπD²); kontroller: a < 3, ince sac, kalın sac, kısa dikiş', () => {
  const b = kaynakHesap({ ...KAYNAK_ORNEK(), desen: 'boru', D: 40, F: 0, e: 0, T: 100, gF: 1, a: 4 });
  near(b.tT, 2 * 100e3 / (4 * PI * 1600), 1e-9); near(b.f, b.tT, 1e-9);
  assert.ok(!kaynakHesap({ ...KAYNAK_ORNEK(), a: 2.5 }).uygun);
  assert.ok(kaynakHesap({ ...KAYNAK_ORNEK(), a: 5, t1: 6 }).kontroller.some((k) => !k.ok && /0,7 katından/.test(k.metin)));
  assert.ok(kaynakHesap({ ...KAYNAK_ORNEK(), a: 3, t1: 30, t2: 30 }).kontroller.some((k) => !k.ok && /çatlayabilir/.test(k.metin)));
  assert.ok(kaynakHesap({ ...KAYNAK_ORNEK(), d: 25 }).kontroller.some((k) => !k.ok && /çok kısa/.test(k.metin)));
  assert.equal(kaynakSanitize({ desen: 'x', celik: 'S999' }).celik, 'S235');
  assert.ok(/KÖŞE KAYNAĞI/.test(kaynakRapor(kaynakHesap(KAYNAK_ORNEK()), 'D').join('\n')));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
