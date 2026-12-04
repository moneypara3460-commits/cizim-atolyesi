// Çalıştır: node tests/sac-delik.test.mjs — sac açınımına delik / kesik aktarma ve büküm-kenar yakınlığı
import assert from 'node:assert/strict';
import { sheetCalc, dxfFromLayers } from '../logic.js';
import { sacDelikleri, delikCizgileri } from '../sac-delik.js';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

// L köşebent: 40 + 40 dış ölçü, T 2, R 2, K 0,44, en 50. İlk kanat +X yönünde (yüz normali +Y), büküm +90°
const L = sheetCalc({ st: 2, sr: 2, sw: 50, sk: 0.44, sa0: 0, seg: [{ L: 40 }, { a: 90, L: 40 }] });
const BA = Math.PI / 2 * (2 + 0.44 * 2), duz = 40 - 4;   // düz kısım = dış ölçü − (R + T)
const S1 = L.segs[1];

t('segs: düz kısımların açınım başlangıcı ve boyu', () => {
  assert.equal(L.segs.length, 2); yakin(L.segs[0].s0, 0, 1e-9); yakin(L.segs[0].L, duz, 1e-9);
  yakin(S1.s0, duz + BA, 1e-9); yakin(S1.h, Math.PI / 2, 1e-9); yakin(L.flatL, 2 * duz + BA, 1e-9);
});
t('yüze dik delik açınımda doğru yerde (iki kanatta da)', () => {
  const r = sacDelikleri(L, [
    { ad: 'D1', tur: 'daire', c: [15, -10, 25], n: [0, 1, 0], r: 3 },                          // ilk kanat: eksen üstünde herhangi bir nokta
    { ad: 'D2', tur: 'daire', c: [S1.x - 5, S1.y + 20, 30], n: [-1, 0, 0], r: 2.5 },            // ikinci kanat, ters yönlü eksen
  ]);
  assert.equal(r.ok.length, 2); assert.equal(r.disarida.length, 0);
  yakin(r.ok[0].s, 15, 1e-9); yakin(r.ok[0].z, 25, 1e-9); yakin(r.ok[0].r, 3, 1e-9);
  yakin(r.ok[1].s, duz + BA + 20, 1e-9); yakin(r.ok[1].z, 30, 1e-9);
  assert.equal(r.uyarilar.length, 0, JSON.stringify(r.uyarilar));
});
t('büküme yakın delik uyarı (2,5T), büküm bölgesine taşan delik aktarılmaz', () => {
  const r = sacDelikleri(L, [
    { ad: 'Yakın', tur: 'daire', c: [duz - 5, 0, 25], n: [0, 1, 0], r: 3 },    // kenarı büküme 2 mm (< 5)
    { ad: 'Taşan', tur: 'daire', c: [duz - 1, 0, 25], n: [0, 1, 0], r: 3 },
  ]);
  assert.equal(r.ok.length, 1); assert.equal(r.ok[0].ad, 'Yakın');
  assert.ok(/büküme çok yakın: kenarı büküm başlangıcına 2 mm \(en az 5 mm = 2.5 × 2; iç yüzden 7 = 2.5T \+ R\)/.test(r.uyarilar[0].metin), r.uyarilar[0].metin);
  assert.equal(r.disarida[0].ad, 'Taşan'); assert.ok(/büküm bölgesine taşıyor/.test(r.disarida[0].neden));
});
t('eğik delik ve kenardan taşan çentik aktarılmaz; kenara yakın uyarı', () => {
  const e = Math.SQRT1_2;
  const r = sacDelikleri(L, [
    { ad: 'Eğik', tur: 'daire', c: [15, 0, 25], n: [e, e, 0], r: 3 },
    { ad: 'Çentik', tur: 'daire', c: [15, 0, 1], n: [0, 1, 0], r: 3 },
    { ad: 'Kenarda', tur: 'daire', c: [15, 0, 4.5], n: [0, 1, 0], r: 3 },    // kenara 1,5 mm (< T = 2)
    { ad: 'Öneri', tur: 'daire', c: [15, 0, 6.5], n: [0, 1, 0], r: 3 },      // 3,5 mm (T ≤ … < 2T)
  ]);
  assert.deepEqual(r.disarida.map((x) => x.ad), ['Eğik', 'Çentik']);
  assert.ok(/eğik/.test(r.disarida[0].neden) && /çentik/.test(r.disarida[1].neden));
  const u = Object.fromEntries(r.uyarilar.map((x) => [x.ad, x]));
  assert.equal(u.Kenarda.sev, 'warn'); assert.equal(u['Öneri'].sev, 'info');
});
t('dikdörtgen kesik: köşeler açınımda, uzun kanal 4T kuralı', () => {
  const r = sacDelikleri(L, [{ ad: 'Kanal', tur: 'dikdortgen', c: [12, 0, 25], n: [0, 1, 0], e1: [0, 0, 1], a1: 15, e2: [1, 0, 0], a2: 3 }]);
  assert.equal(r.ok.length, 1);
  const xs = r.ok[0].koseler.map((q) => q[0]), zs = r.ok[0].koseler.map((q) => q[1]);
  yakin(Math.min(...xs), 9, 1e-9); yakin(Math.max(...xs), 15, 1e-9); yakin(Math.min(...zs), 10, 1e-9); yakin(Math.max(...zs), 40, 1e-9);
  // büküme 36 − 15 = 21 mm ≥ 4T = 8: uyarı yok
  assert.equal(r.uyarilar.filter((x) => /büküm/.test(x.metin)).length, 0);
  const r2 = sacDelikleri(L, [{ ad: 'Kanal', tur: 'dikdortgen', c: [duz - 9, 0, 25], n: [0, 1, 0], e1: [0, 0, 1], a1: 15, e2: [1, 0, 0], a2: 3 }]);
  assert.ok(/en az 8 mm = 4 × 2/.test(r2.uyarilar[0].metin), r2.uyarilar[0] && r2.uyarilar[0].metin);
});
t('kutu: yüze dik ekseni bulunur (döndürülmüş kutu ikinci kanatta)', () => {
  const r = sacDelikleri(L, [{ ad: 'K', tur: 'kutu', c: [S1.x, S1.y + 20, 25], eksenler: [[[0, 1, 0], 5], [[1, 0, 0], 4], [[0, 0, 1], 8]] }]);
  assert.equal(r.ok.length, 1, JSON.stringify(r));
  const xs = r.ok[0].koseler.map((q) => q[0]), zs = r.ok[0].koseler.map((q) => q[1]);
  yakin(Math.min(...xs), duz + BA + 15, 1e-9); yakin(Math.max(...xs), duz + BA + 25, 1e-9); yakin(Math.min(...zs), 17, 1e-9);
});
t('DXF: daireler CIRCLE olarak yazılır', () => {
  const r = sacDelikleri(L, [{ ad: 'D1', tur: 'daire', c: [15, 0, 25], n: [0, 1, 0], r: 3 }]);
  const { daireler } = delikCizgileri(r);
  const dxf = dxfFromLayers([{ name: 'DELIK', color: 3, lines: [], circles: daireler }]);
  assert.ok(/\r\nCIRCLE\r\n8\r\nDELIK\r\n10\r\n15\r\n20\r\n25\r\n30\r\n0\r\n40\r\n3\r\n/.test(dxf));
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n', e); } }
process.exit(fail ? 1 : 0);
