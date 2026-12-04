// Çalıştır: node tests/kesit.test.mjs — açık profiller (L, U, I, lama): kontur, üçgenleme, kapalı katı, ağırlık
import assert from 'node:assert/strict';
import { kesitKontur, kulakKes, acikCubukTris, konturAlani, ACIK } from '../kesit.js';
import { PROFILES, profileArea, frameCalc, signedVolume, sectionProps, eulerBuckling } from '../logic.js';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

t('kontur alanları (kök yarıçapsız) ve üçgenleme alanı aynı', () => {
  const pr = PROFILES;
  yakin(konturAlani(kesitKontur(pr.l40)), 40 * 4 + 36 * 4, 1e-9);
  yakin(konturAlani(kesitKontur(pr.upn100)), 2 * 50 * 8.5 + (100 - 17) * 6, 1e-9);
  yakin(konturAlani(kesitKontur(pr.ipe100)), 2 * 55 * 5.7 + (100 - 11.4) * 4.1, 1e-9);
  for (const k of ['l40', 'upn100', 'ipe100', 'lama40']) {
    const P = kesitKontur(pr[k]), T = kulakKes(P);
    assert.equal(T.length, P.length - 2, k);
    const A = T.reduce((s, [i, j, l]) => s + ((P[j][0] - P[i][0]) * (P[l][1] - P[i][1]) - (P[j][1] - P[i][1]) * (P[l][0] - P[i][0])) / 2, 0);
    yakin(A, konturAlani(P), 1e-6, k + ' üçgen alanı');
  }
});
t('çubuk kapalı katı: hacim = alan × boy, her kenar iki üçgende', () => {
  const pr = PROFILES.ipe100, L = 1000;
  const arr = acikCubukTris(pr, (q) => [q[0], q[1], 0], (q) => [q[0], q[1], L]);
  yakin(Math.abs(signedVolume(new Float32Array(arr))), konturAlani(kesitKontur(pr)) * L, 1);
  const m = new Map(), k = (i) => arr.slice(i, i + 3).map((v) => Math.round(v * 1e4)).join(',');
  for (let i = 0; i < arr.length; i += 9) for (let e = 0; e < 3; e++) { const a = k(i + 3 * e), b = k(i + 3 * ((e + 1) % 3)), key = a < b ? a + '|' + b : b + '|' + a; m.set(key, (m.get(key) || 0) + 1); }
  assert.ok([...m.values()].every((c) => c === 2), 'açık kenar yok');
});
t('ağırlık standart tablodan: IPE 100 8,1 kg/m, L40×4 2,42, UPN 100 10,6; lama w × t', () => {
  yakin(profileArea(PROFILES.ipe100) * 1000 * 7.85e-6, 8.1, 1e-9);
  yakin(profileArea(PROFILES.l40) * 1000 * 7.85e-6, 2.42, 1e-9);
  yakin(profileArea(PROFILES.upn100) * 1000 * 7.85e-6, 10.6, 1e-9);
  yakin(profileArea(PROFILES.lama40), 200, 1e-9);
  assert.ok(ACIK.has('I') && !ACIK.has('rect'));
});
t('çizerek kurulan şase IPE ile: model katı ve kesim listesi profil adıyla, ağırlık tablodan', () => {
  const c = frameCalc({ type: 'frame', fr: 'serbest', pf: 'ipe100', fj: 'butt' });
  assert.ok(c.members.length > 0 && c.pos.length > 0);
  assert.ok(signedVolume(c.pos) > 0);
  assert.ok(c.cut.every((g) => g.pr.name === 'IPE 100'));
  const toplamEksen = c.members.reduce((s, m) => s + (m.Lc != null ? m.Lc : Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1], m.b[2] - m.a[2])), 0);
  yakin(c.kg, toplamEksen / 1000 * 8.1, 1e-6);
});

t('kesit özellikleri: IPE 100 güçlü eksen ~171 cm⁴ (köşesiz konturda biraz az), zayıf eksen ~15,9 cm⁴; lama w t³/12', () => {
  const P = kesitKontur(PROFILES.ipe100);
  const guclu = sectionProps({ kind: 'poly', P, g: [0, 1] }), zayif = sectionProps({ kind: 'poly', P, g: [1, 0] });
  assert.ok(guclu.I > 1.60e6 && guclu.I < 1.71e6, 'Iy ' + guclu.I); yakin(guclu.c, 50, 1e-9);
  assert.ok(zayif.I > 1.5e5 && zayif.I < 1.6e5, 'Iz ' + zayif.I); yakin(guclu.Imin, zayif.I, 1e-6);
  const l = sectionProps({ kind: 'poly', P: kesitKontur(PROFILES.lama40), g: [0, 1] }); yakin(l.I, 40 * 125 / 12, 1e-6);
  // burkulma zayıf eksenle
  const mat = { E: 210 }; yakin(eulerBuckling(1000, { kind: 'poly', P, g: [0, 1] }, mat), Math.PI ** 2 * 210000 * zayif.I / 1e6, 1e-6);
});
let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n', e); } }
process.exit(fail ? 1 : 0);
