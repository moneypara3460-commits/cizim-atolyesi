// Çalıştır: node tests/katalog.test.mjs
// Ürün Kataloğu (katalog/): standart ölçü tablolarının doğrulanmış değerleri, tutarlılık (ölçü büyüdükçe büyür, baş
// gövdeden büyük…), tarif geometrisi (baş, lokma, havşa açısı, yarıklı pul), diş bilgisi ve atölye dilindeki arama.
import assert from 'node:assert/strict';
import * as H from '../katalog/hirdavat.js';
import { ara, cozumle } from '../katalog/ara.js';
import { KABA } from '../delik.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const d = (m) => parseFloat(m.slice(1));

t('Doğrulanmış ölçüler (iki kaynakla karşılaştırılan satırlardan örnekler)', () => {
  assert.deepEqual(H.ISO4017.M10, [16, 6.4]); assert.deepEqual(H.ISO4017.M12, [18, 7.5]); assert.deepEqual(H.ISO4017.M24, [36, 15]);
  assert.deepEqual(H.ISO10642.M8, [17.92, 4.96, 5, 2.9]); assert.deepEqual(H.ISO10642.M20, [40.32, 10.16, 12, 5.6]);
  assert.deepEqual(H.ISO7380.M6, [10.5, 3.3, 4, 2.08]); assert.deepEqual(H.ISO7380.M3, [5.7, 1.65, 2, 1.04]);
  assert.deepEqual(H.ISO4026.M8, [5.5, 4, 3]); assert.deepEqual(H.ISO4035.M16, [24, 8]);
  assert.deepEqual(H.ISO7040.M10, [16, 11.9]); assert.deepEqual(H.ISO7093.M8, [8.4, 24, 2]); assert.deepEqual(H.ISO7093.M6, [6.4, 18, 1.6]);
  assert.deepEqual(H.DIN127B.M10, [10.2, 18.1, 2.2]); assert.deepEqual(H.DIN127B.M24, [24.5, 40, 5]);
  assert.ok(!H.ISO7093.M20 && !H.ISO7380.M16, 'tek kaynaktan doğrulanabilen ölçüler tabloya konmadı');
});

t('Tutarlılık: her ailede ölçüler sıralı, değerler büyüyor; baş / anahtar ağzı gövdeden büyük; diş adımı biliniyor', () => {
  for (const a of H.AILELER) {
    const ol = H.olculer(a.id);
    assert.ok(ol.length >= 6, a.id + ' en az 6 ölçü');
    assert.deepEqual(ol, ol.slice().sort((x, y) => d(x) - d(y)), a.id + ' sıralı');
    for (const m of ol) assert.ok(KABA[m] > 0, a.id + ' ' + m + ' diş adımı');
    const sut = (i) => ol.map((m) => a.tablo[m][i]);
    const artan = (v) => v.every((x, i) => i === 0 || x >= v[i - 1]);
    if (['iso4017', 'iso4035', 'iso7040'].includes(a.id)) { assert.ok(artan(sut(0)) && artan(sut(1)), a.id); for (const m of ol) assert.ok(a.tablo[m][0] > d(m) * 1.4, a.id + ' s > d ' + m); }
    if (['iso10642', 'iso7380'].includes(a.id)) for (const m of ol) assert.ok(a.tablo[m][0] > d(m) * 1.6 && a.tablo[m][2] < d(m) && a.tablo[m][3] < a.tablo[m][1] * 1.1 + 2, a.id + ' baş ' + m);
    if (['iso7093', 'din127'].includes(a.id)) for (const m of ol) { const [i, o] = a.tablo[m]; assert.ok(i > d(m) && o > i * 1.5, a.id + ' halka ' + m); }
    assert.ok(a.kaynak && a.kaynak.length > 30 && a.std, a.id + ' kaynak ve standart yazılı');
  }
});

t('ISO 10642 havşa başı 90°: baş yüksekliği k = (dk − d) / 2 (tablo bununla tutarlı)', () => {
  for (const m of H.olculer('iso10642')) { const [dk, k] = H.ISO10642[m]; assert.ok(Math.abs((dk - d(m)) / 2 - k) < 0.02, m + ': ' + (dk - d(m)) / 2 + ' ≈ ' + k); }
  const tr = H.tarif({ aile: 'iso10642', olcu: 'M8', boy: 25 });
  const pts = tr.parcalar[0].pts;
  const [, , , [r0, y0], [r1, y1]] = pts;   // uç pahından sonra: gövde üstü → baş kenarı
  assert.ok(Math.abs(Math.atan2(r1 - r0, y1 - y0) * 180 / Math.PI - 45) < 0.5, 'yarım açı 45°');
  assert.equal(tr.parcalar[0].taban, -25, 'başın üstü yüzeyde (y = 0)');
  assert.equal(tr.parcalar[1].op, 'sub', 'lokma oyuk');
});

t('Tarif: baş, lokma, somun deliği, yarıklı pul ve diş bilgisi; standart yazısı parça listesine gider', () => {
  const c = H.tarif({ aile: 'iso4017', olcu: 'M12', boy: 40 });
  assert.equal(c.parcalar.length, 3); assert.equal(c.parcalar[1].h, 7.5); assert.equal(c.parcalar[1].pts.length, 6);
  assert.ok(c.parcalar[2].op === 'sub' && c.parcalar[2].yardimci && /pah/.test(c.parcalar[2].ad), 'baş üstü köşe pahı');
  const R = Math.hypot(...c.parcalar[1].pts[0]); assert.ok(Math.abs(R * Math.sqrt(3) - 18) < 0.01, 'anahtar ağzı 18');
  assert.deepEqual(c.disler.map((x) => [x.yan, x.olcu, x.boy, x.P]), [['dis', 'M12', 40, 1.75]], 'tam dişli');
  assert.equal(c.yazi, 'M12×40'); assert.equal(c.std.aile, 'iso4017'); assert.equal(c.std.standart, 'ISO 4017');
  const n = H.tarif({ aile: 'iso7040', olcu: 'M10' });
  assert.equal(n.parcalar[0].h, 11.9); assert.equal(n.parcalar[0].more.length, 1); assert.equal(n.disler[0].yan, 'ic');
  const g = H.tarif({ aile: 'din127', olcu: 'M10' });
  assert.equal(g.parcalar[0].h, 2.2); assert.equal(g.parcalar[0].pts.length, 82);
  const rr = g.parcalar[0].pts.map(([x, y]) => Math.hypot(x, y));
  assert.ok(Math.abs(Math.max(...rr) - 9.05) < 0.01 && Math.abs(Math.min(...rr) - 5.1) < 0.01, 'iç / dış yarıçap');
  const v = H.tarif({ aile: 'iso4762', olcu: 'M8', boy: 30 });
  assert.equal(v.std.aile, 'iso4762'); assert.equal(v.ad, 'ISO 4762 M8×30');
  const b = H.tarif({ aile: 'iso7380', olcu: 'M6', boy: 16 });
  const top = b.parcalar[0].pts[b.parcalar[0].pts.length - 1];
  assert.ok(Math.abs(top[1] - (16 + 3.3)) < 1e-9, 'bombe tepesi l + k');
  const ys = b.parcalar[0].pts.slice(5, -1).map((q) => q[1]);
  assert.ok(ys.every((y, i) => i === 0 || y >= ys[i - 1]), 'bombe kenardan tepeye yükselir');
});

t('Seçim doğrulama: olmayan ölçü / boy düzelir; vida boyu çapın 1,5 katından kısa olmaz; dişli çubuk serbest boy sınırlı', () => {
  assert.deepEqual(H.normal({ aile: 'iso4017', olcu: 'M7', boy: 33 }), { aile: 'iso4017', olcu: 'M8', boy: 25 });
  assert.equal(H.normal({ aile: 'iso4762', olcu: 'M20', boy: 10 }).boy, 30);
  assert.ok(H.boylar('iso4762', 'M20').every((x) => x >= 30));
  assert.equal(H.normal({ aile: 'din975', olcu: 'M10', boy: 1234 }).boy, 1234);
  assert.equal(H.normal({ aile: 'din975', olcu: 'M10', boy: 99999 }).boy, 500);
  assert.equal(H.normal({ aile: 'iso4035', olcu: 'M8', boy: 40 }).boy, null, 'somunda boy yok');
  assert.equal(H.normal({ aile: 'yok' }).aile, 'iso4762');
});

t('Arama: atölye dili, standart numarası, ölçü × boy; yanlış ailede olmayan ölçü elenir', () => {
  const ilk = (q) => ara(q).sonuc[0]?.aile;
  assert.equal(ilk('m8 alyan 30'), 'iso4762'); assert.deepEqual([ara('m8 alyan 30').olcu, ara('m8 alyan 30').boy], ['M8', 30]);
  assert.equal(ilk('8x30 alyan'), 'iso4762'); assert.equal(ara('8x30 alyan').boy, 30);
  assert.equal(ilk('havşa m6x20'), 'iso10642');
  assert.equal(ilk('DIN 933 M12'), 'iso4017'); assert.equal(ilk('iso 7380-1 m5'), 'iso7380'); assert.equal(ilk('DIN 125 M10'), 'iso7089');
  assert.equal(ilk('fiberli somun 10'), 'iso7040'); assert.equal(ilk('kontra somun m16'), 'iso4035');
  assert.equal(ilk('geniş pul m12'), 'iso7093'); assert.equal(ilk('grover m10'), 'din127');
  assert.equal(ilk('dişli çubuk m12 1000'), 'din975'); assert.equal(ara('dişli çubuk m12 1000').boy, 1000);
  assert.equal(ilk('setskur m5 10'), 'iso4026');
  assert.ok(!ara('geniş pul m20').sonuc.some((x) => x.aile === 'iso7093' && x.puan > 0), 'M20 geniş pul tabloda yok');
  assert.deepEqual(ara('pompa motoru 5 kw').sonuc, []);
  assert.deepEqual(cozumle('DIN 933 M12x40'), { sozler: [], olcu: 'M12', boy: 40, stdNo: '933', rulman: null, mil: null, profil: null, ham: ['40'] });
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
