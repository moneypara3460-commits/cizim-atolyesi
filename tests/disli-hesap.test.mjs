// Çalıştır: node tests/disli-hesap.test.mjs
import assert from 'node:assert/strict';
import { moduldenBul, aktarim, kavramaOrani, lewisY, standartModul } from '../disli-hesap.js';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const near = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, (msg || '') + ' ' + a + ' ≉ ' + b);

t('Kırık dişli: 54 diş, dış çap 168 → modül 3 (ISO 54, 1. seri), bölüm dairesi 162', () => {
  const r = moduldenBul({ z: 54, da: 168 });
  assert.ok(r.ok); near(r.mHam, 3, 1e-9); assert.equal(r.std.m, 3); assert.equal(r.std.seri, 1); assert.equal(r.oneri.tur, 'metrik');
  near(r.d, 162, 1e-9); near(r.df, 154.5, 1e-9); assert.equal(r.notlar.length, 0);
});
t('Aşınmış dişli: dış çap 1 mm küçük ölçülürse yine modül 3, aşınma / eksi kaydırma notu', () => {
  const r = moduldenBul({ z: 54, da: 166.8 });
  assert.equal(r.std.m, 3); assert.ok(r.notlar.some((n) => /aşınmış/.test(n)), r.notlar.join(' | '));
});
t('İnç dişli: 30 diş DP 10 (dış çap 3,2" = 81,28 mm) inç olarak tanınır', () => {
  const r = moduldenBul({ z: 30, da: 81.28 });
  assert.equal(r.oneri.tur, 'inç'); assert.equal(r.oneri.dp, 10); near(r.oneri.m, 2.54, 1e-9);
});
t('Diş dibi çapından ve eksen mesafesinden modül', () => {
  near(moduldenBul({ z: 40, df: 2 * 37.5 }).mHam, 2, 1e-9);
  near(moduldenBul({ z: 18, a: 108, z2: 54 }).mHam, 3, 1e-9);
});
t('Eksik / saçma girdi anlaşılır hata verir', () => {
  assert.equal(moduldenBul({ z: 54 }).ok, false);
  assert.equal(moduldenBul({ z: 3, da: 10 }).ok, false);
  assert.equal(standartModul(2.6).m, 2.5);
});
t('Videodaki örnek: m3, 18 / 54 diş, 1450 d/dk, 5,5 kW → tork 36,2 N·m, oran 3, eksen 108, çıkış 483 d/dk', () => {
  const r = aktarim({ m: 3, z1: 18, z2: 54, n1: 1450, P: 5.5, b: 30, sy: 235 });
  near(r.T1, 36.22, 0.01); near(r.i, 3, 1e-9); near(r.a, 108, 1e-9); near(r.n2, 483.3, 0.1);
  near(r.T2, 36.22 * 3 * 0.98, 0.05);
  assert.ok(r.eps > 1.5 && r.eps < 1.75, 'kavrama oranı ' + r.eps);
  assert.ok(r.sigma > 0 && r.guvenlik > 0);
});
t('Kavrama oranı: 20/20 standart dişli ≈ 1,56; Lewis Y tablo ara değer', () => {
  near(kavramaOrani(2, 20, 20), 1.56, 0.02);
  near(lewisY(20), 0.322, 1e-9); near(lewisY(23), 0.334, 1e-3); near(lewisY(1000), 0.48, 1e-9);
});
t('Zayıf dişli uyarısı: ince diş, yüksek güç → güvenlik < 1 notu', () => {
  const r = aktarim({ m: 1, z1: 18, z2: 54, n1: 1450, P: 5.5, b: 5, sy: 235 });
  assert.ok(r.guvenlik < 1 && r.notlar.some((n) => /kırılır/.test(n)));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); }
}
process.exit(fail ? 1 : 0);
