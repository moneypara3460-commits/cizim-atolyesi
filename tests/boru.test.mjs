// Çalıştır: node tests/boru.test.mjs — bükme tablosu (LRA) ve standart borular
import assert from 'node:assert/strict';
import { BORULAR, bukmeTablosu, bukmeCsv } from '../boru.js';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

t('tek 90° büküm: L = kol − R, açınım = iki düz + πR/2', () => {
  const R = 50, b = bukmeTablosu([[0, 0, 0], [200, 0, 0], [200, 150, 0]], R);
  assert.equal(b.satir.length, 1); yakin(b.satir[0].aci, 90, 1e-9); yakin(b.satir[0].L, 150, 1e-9); yakin(b.son, 100, 1e-9);
  yakin(b.toplam, 150 + 100 + Math.PI * R / 2, 1e-9); assert.equal(b.hata, null);
});
t('iki büküm aynı düzlemde: dönüş 0 ya da ±180; dik düzlemde ±90', () => {
  const z = bukmeTablosu([[0, 0, 0], [100, 0, 0], [100, 100, 0], [200, 100, 0]], 20);
  yakin(Math.abs(z.satir[1].rot), 180, 1e-9, 'Z biçimi (S): ters yönde');
  const u = bukmeTablosu([[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0]], 20);
  yakin(u.satir[1].rot, 0, 1e-9, 'U biçimi aynı yön');
  const d = bukmeTablosu([[0, 0, 0], [100, 0, 0], [100, 100, 0], [100, 100, 100]], 20);
  yakin(Math.abs(d.satir[1].rot), 90, 1e-9, '3B'); yakin(d.satir[1].L, 100 - 40, 1e-9);
});
t('yarıçap büyükse hata; 45° büküm teğet boyu R·tan(22,5°)', () => {
  assert.ok(bukmeTablosu([[0, 0, 0], [30, 0, 0], [30, 30, 0]], 50).hata);
  const b = bukmeTablosu([[0, 0, 0], [100, 0, 0], [200, 100, 0]], 40);
  yakin(b.satir[0].aci, 45, 1e-9); yakin(b.satir[0].L, 100 - 40 * Math.tan(Math.PI / 8), 1e-9);
});
t('düz hat: bükümsüz, açınım = boy; CSV', () => {
  const b = bukmeTablosu([[0, 0, 0], [100, 0, 0], [250, 0, 0]], 30);
  yakin(b.satir[0].aci, 0, 1e-9); yakin(b.toplam, 250, 1e-9);
  const c = bukmeCsv(bukmeTablosu([[0, 0, 0], [200, 0, 0], [200, 150, 0]], 50), 50);
  assert.ok(/1;150,0;0,0;90,0;78,5/.test(c) && /Son;100,0/.test(c) && /;328,5$/.test(c), c);
});
t('EN 10255 orta seri: DN25 33,7 × 3,2; DN50 60,3 × 3,6; DN100 114,3 × 4,5', () => {
  const m = Object.fromEntries(BORULAR['EN 10255 M (su / gaz borusu)'].map(([a, d, s]) => [a.split(' ')[0], [d, s]]));
  assert.deepEqual(m.DN25, [33.7, 3.2]); assert.deepEqual(m.DN50, [60.3, 3.6]); assert.deepEqual(m.DN100, [114.3, 4.5]); assert.deepEqual(m.DN15, [21.3, 2.6]);
});
let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n', e); } }
process.exit(fail ? 1 : 0);
