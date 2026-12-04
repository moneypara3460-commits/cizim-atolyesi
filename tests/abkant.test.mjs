// Çalıştır: node tests/abkant.test.mjs — abkant V kalıp, iç yarıçap, en kısa flanş, büküm kuvveti
import assert from 'node:assert/strict';
import { sheetCalc } from '../logic.js';
import { vSec, icYaricap, enKisaFlans, kuvvet, abkantPlani, sacBukumleri } from '../abkant.js';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

t('V ≈ 8T (ince), 10T (≥ 12,7 mm), standart ağza yuvarlanır', () => {
  assert.equal(vSec(1), 8); assert.equal(vSec(2), 16); assert.equal(vSec(3), 25); assert.equal(vSec(6), 50); assert.equal(vSec(15), 160);
});
t('Amada tablosuyla: V8 → ir ~1,25, b ~5,6; V50 → ir ~7,8, b 35', () => {
  yakin(icYaricap(8), 1.25, 1e-9); yakin(enKisaFlans(8), 5.6, 1e-9); yakin(icYaricap(50), 7.8125, 1e-9); yakin(enKisaFlans(50), 35, 1e-9);
});
t('kuvvet: MachineMFG örneği (S 6, l 4 m, V 50, σb 450) ≈ 1840 kN', () => {
  const F = kuvvet(450, 6, 4000, 50); yakin(F.kN, 1.42 * 450 * 36 * 4 / 50, 1e-6); yakin(F.ton, F.kN / 9.807, 1e-9);
});
t('U kanal (T 2, R 2, en 120, çelik): V16, kuvvet üst Rm ile, uyarı yok (kanatlar yeterli, R ≈ ri)', () => {
  const c = sheetCalc({ st: 2, sr: 2, sw: 120, sk: 0.44, sa0: -90, seg: [{ L: 30 }, { a: 90, L: 80 }, { a: 90, L: 30 }] });
  const B = sacBukumleri(c);
  assert.equal(B.length, 2); yakin(B[0].flanslar[0], 30, 1e-9); yakin(B[0].flanslar[1], 80, 1e-9); yakin(B[0].L, 120, 1e-9);
  const P = abkantPlani(B, { T: 2, R: 2, mat: 'celik' });
  assert.equal(P.V, 16); assert.equal(P.rm, 510); yakin(P.satir[0].kN, 1.42 * 510 * 4 * 120 / (1000 * 16), 1e-9);
  assert.equal(P.uyarilar.length, 0, JSON.stringify(P.uyarilar));
});
t('kısa kanat ve yarıçap uyumsuzluğu uyarılır; Rm bilinmeyen malzemede kuvvet yok', () => {
  const c = sheetCalc({ st: 2, sr: 6, sw: 100, sk: 0.44, sa0: 0, seg: [{ L: 10 }, { a: 90, L: 40 }] });
  const P = abkantPlani(sacBukumleri(c), { T: 2, R: 6, mat: 'ahsap' });
  assert.ok(P.uyarilar.some((u) => /kısa kanat 10 mm, V16 kalıpta en az ~11,2 mm/.test(u.metin)), JSON.stringify(P.uyarilar));
  assert.ok(P.uyarilar.some((u) => /R 6 mm; V16 havada bükümde ~2,5 mm/.test(u.metin) && /V40/.test(u.metin)));
  assert.equal(P.satir[0].kN, null); assert.ok(P.uyarilar.some((u) => /Rm/.test(u.metin)));
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n', e); } }
process.exit(fail ? 1 : 0);
