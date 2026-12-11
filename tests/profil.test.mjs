// Çalıştır: node tests/profil.test.mjs
// Ürün Kataloğu — Demir profiller (katalog/profil.js): EN 10365 IPE / HEA ölçüleri (iki kaynakla karşılaştırılan
// değerler), hesaplanan kesit alanının yayımlanan alanla uyumu, kesit geometrisi, boy ve aramada profil adı.
import assert from 'node:assert/strict';
import * as P from '../katalog/profil.js';
import * as T from '../katalog/tum.js';
import { ara, cozumle } from '../katalog/ara.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);

// Çokgen alanı (shoelace)
const cokgenAlan = (pts) => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0)) / 2;

t('Doğrulanmış ölçüler (EN 10365): örnek satırlar', () => {
  assert.deepEqual(P.IPE[80], [80, 46, 3.8, 5.2, 5]); assert.deepEqual(P.IPE[200], [200, 100, 5.6, 8.5, 12]); assert.deepEqual(P.IPE[300], [300, 150, 7.1, 10.7, 15]);
  assert.deepEqual(P.HEA[100], [96, 100, 5, 8, 12]); assert.deepEqual(P.HEA[200], [190, 200, 6.5, 10, 18]); assert.deepEqual(P.HEA[300], [290, 300, 8.5, 14, 27]);
});

t('Hesaplanan kesit alanı yayımlanan alanla tutarlı (± %1,5)', () => {
  // yayımlanan alanlar (cm²): IPE 200 28,5; IPE 240 39,1; HEA 200 53,8; HEA 240 76,8
  for (const [aile, olcu, A] of [['ipe', '200', 28.5], ['ipe', '240', 39.1], ['hea', '200', 53.8], ['hea', '240', 76.8]]) {
    const a = P.alan({ aile, olcu }) / 100;
    assert.ok(Math.abs(a - A) / A < 0.015, aile + olcu + ': ' + a + ' ≈ ' + A);
  }
});

t('Tutarlılık: ölçüler büyüdükçe h, b, tw, tf büyür; HEA genişliği = anma ölçüsü', () => {
  for (const a of P.AILELER.filter((x) => !x.sekil)) {
    const ol = P.olculer(a.id);
    assert.ok(ol.length >= 10);
    for (let i = 1; i < ol.length; i++) for (const k of [0, 1, 2, 3]) assert.ok(a.tablo[ol[i]][k] >= a.tablo[ol[i - 1]][k], a.id + ol[i]);
    for (const m of ol) { const [h, b, tw, tf, r] = a.tablo[m]; assert.ok(tw < tf && h > 2 * tf + 2 * r && b > tw + 2 * r, a.id + m + ' kesit'); }
    if (a.id === 'hea') for (const m of ol) assert.equal(P.HEA[m][1], +m);
    if (a.id === 'ipe') for (const m of ol) assert.equal(P.IPE[m][0], +m);
    assert.ok(a.kaynak.length > 60, a.id + ' kaynak');
  }
});

t('Kesit çokgeni: kapalı, dış ölçü h × b, alanı formülle aynı (yaylar dahil, ± %0,5)', () => {
  for (const [aile, olcu] of [['ipe', '80'], ['ipe', '300'], ['hea', '100'], ['hea', '300']]) {
    const [h, b, tw, tf, r] = P.AILE[aile].tablo[olcu], pts = P.kesit(h, b, tw, tf, r);
    const us = pts.map((p) => p[0]), vs = pts.map((p) => p[1]);
    assert.equal(Math.max(...us) - Math.min(...us), b); assert.equal(Math.max(...vs) - Math.min(...vs), h);
    const A = cokgenAlan(pts), F = P.alan({ aile, olcu });
    assert.ok(Math.abs(A - F) / F < 0.005, aile + olcu + ': ' + A + ' ≈ ' + F);
    assert.equal(new Set(pts.map((p) => p.join())).size, pts.length, 'tekrar eden köşe yok');
  }
});

t('Tarif, boy ve bilgi: tek çekme, boy serbest (10–12000), ağırlık hesabı', () => {
  const tr = T.tarif({ aile: 'ipe', olcu: '200', boy: 2500 });
  assert.equal(tr.parcalar.length, 1);
  const [p] = tr.parcalar;
  assert.ok(p.tip === 'sketch' && p.mode === 'extrude' && p.plane === 'top' && p.h === 2500 && p.op === 'add');
  assert.deepEqual(tr.std, { tur: 'katalog', aile: 'ipe', olcu: '200', boy: 2500, standart: 'EN 10365' });
  assert.equal(tr.yazi, 'IPE 200 L=2500');
  assert.equal(T.normal({ aile: 'hea', olcu: '999', boy: 50000 }).boy, 1000);
  assert.equal(T.normal({ aile: 'hea', olcu: '999' }).olcu, '200');
  const b = T.bilgi({ aile: 'ipe', olcu: '200', boy: 1000 });
  const kg = b.satirlar.find(([k]) => k.startsWith('Ağırlık'))[1];
  assert.ok(/^22,\d kg\/m$/.test(kg), 'IPE 200 ≈ 22,4 kg/m: ' + kg);
  assert.ok(Math.abs(T.hacim({ aile: 'ipe', olcu: '200', boy: 1000 }) - P.alan({ aile: 'ipe', olcu: '200' }) * 1000) < 1e-6);
});

t('Arama: "ipe 200 6000", "IPE200", "hea 160", "he 160 a", "putrel"', () => {
  const ilk = (q) => ara(q).sonuc[0]?.aile;
  assert.equal(ilk('ipe 200 6000'), 'ipe'); assert.deepEqual([ara('ipe 200 6000').olcu, ara('ipe 200 6000').boy], ['200', 6000]);
  assert.equal(ara('ipe 200 12000').boy, 12000); assert.equal(ara('hea 200 x 3000').boy, 3000);
  assert.equal(ilk('IPE200'), 'ipe'); assert.equal(ara('IPE200').olcu, '200');
  assert.equal(ilk('hea 160'), 'hea'); assert.equal(ara('hea 160').olcu, '160');
  assert.equal(ilk('he 160 a'), 'hea');
  assert.equal(ilk('putrel'), 'ipe');
  assert.equal(ilk('h profil'), 'hea');
  assert.deepEqual(cozumle('ipe 270').profil, { aile: 'ipe', olcu: '270' });
  assert.equal(ilk('m8 alyan 30'), 'iso4762'); assert.equal(ilk('6204'), 'r62');
  assert.equal(ilk('EN 10365'), 'ipe');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
