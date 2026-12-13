// Çalıştır: node tests/rulman.test.mjs
// Ürün Kataloğu — Rulmanlar (katalog/rulman.js, katalog/tum.js): ISO 15 / DIN 625-1 ölçüleri (iki kaynakla
// karşılaştırılan değerler), seri tutarlılığı, tarif geometrisi ve aramada rulman numarası / mil çapı.
import assert from 'node:assert/strict';
import * as R from '../katalog/rulman.js';
import * as T from '../katalog/tum.js';
import * as H from '../katalog/hirdavat.js';
import { ara, cozumle } from '../katalog/ara.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);

t('Doğrulanmış ölçüler (ISO 15): her seriden örnekler', () => {
  assert.deepEqual(R.SERI60[6000], [10, 26, 8]); assert.deepEqual(R.SERI60[6005], [25, 47, 12]); assert.deepEqual(R.SERI60[6012], [60, 95, 18]);
  assert.deepEqual(R.SERI62[6200], [10, 30, 9]); assert.deepEqual(R.SERI62[6204], [20, 47, 14]); assert.deepEqual(R.SERI62[6207], [35, 72, 17]); assert.deepEqual(R.SERI62[6212], [60, 110, 22]);
  assert.deepEqual(R.SERI63[6300], [10, 35, 11]); assert.deepEqual(R.SERI63[6308], [40, 90, 23]); assert.deepEqual(R.SERI63[6312], [60, 130, 31]);
});

t('Seri tutarlılığı: aynı numara sonu = aynı mil çapı; 60 < 62 < 63 (dış çap ve genişlik); her şey büyüyerek sıralı', () => {
  const dD = { 0: 10, 1: 12, 2: 15, 3: 17 };
  for (let i = 0; i <= 12; i++) {
    const s = String(i).padStart(2, '0'), a = R.SERI60['60' + s], b = R.SERI62['62' + s], c = R.SERI63['63' + s];
    const d = i < 4 ? dD[i] : i * 5;   // 04 ve üstü: numara sonu × 5
    assert.ok(a[0] === d && b[0] === d && c[0] === d, s + ' mil çapı ' + d);
    assert.ok(a[1] < b[1] && b[1] < c[1] && a[2] <= b[2] && b[2] < c[2], s + ' seri sırası');
  }
  for (const a of R.AILELER) {
    const ol = R.olculer(a.id);
    assert.equal(ol.length, 13);
    for (let i = 1; i < ol.length; i++) for (const k of [0, 1, 2]) assert.ok(a.tablo[ol[i]][k] >= a.tablo[ol[i - 1]][k], a.id + ' ' + ol[i]);
    assert.ok(a.kaynak.length > 60 && a.std === 'ISO 15', a.id + ' kaynak');
  }
});

t('Tarif: dış bilezik ana parça; iç bilezik ve kapaklar yardımcı; ölçüler tam d / D / B', () => {
  for (const no of ['6000', '6204', '6312']) {
    const a = R.numaradanAile(no).aile, [d, D, B] = R.AILE[a].tablo[no];
    const tr = T.tarif({ aile: a, olcu: no });
    const [dis, ic, k1, k2] = tr.parcalar;
    assert.equal(tr.parcalar.length, 4);
    assert.ok(!dis.yardimci && ic.yardimci && k1.yardimci && k2.yardimci);
    assert.equal(dis.d, D); assert.equal(ic.di, d); assert.equal(dis.h, B); assert.equal(ic.h, B);
    assert.ok(ic.d < dis.di, 'bilezikler arasında boşluk');
    // kapak bileziklere 0,05 mm gömülür (eş silindir yüzü CSG'de çatlak bırakmasın)
    assert.ok(Math.abs(k1.di - (ic.d - 0.1)) < 1e-9 && Math.abs(k1.d - (dis.di + 0.1)) < 1e-9, 'kapak bileziklere gömülü: ' + [k1.di, ic.d, k1.d, dis.di]);
    assert.ok(k1.taban > 0 && k2.taban + k2.h < B && k2.taban > k1.taban + k1.h, 'kapaklar içeride');
    for (const p of tr.parcalar) { assert.equal(p.tip, 'tube'); assert.equal(p.op, 'add'); assert.ok(p.d > p.di && p.h > 0); }
    assert.deepEqual(tr.std, { tur: 'katalog', aile: a, olcu: no, boy: null, standart: 'ISO 15' });
    assert.deepEqual(tr.disler, []);
    assert.ok(R.hacim({ aile: a, olcu: no }) > 0 && R.hacim({ aile: a, olcu: no }) < Math.PI / 4 * (D * D - d * d) * B);
  }
});

t('Bilgi ve normal: varsayılan 20 mm mil; bilinmeyen ölçü varsayılana döner; yük değeri yazılmaz', () => {
  assert.deepEqual(T.normal({ aile: 'r62' }), { aile: 'r62', olcu: '6204', boy: null });
  assert.deepEqual(T.normal({ aile: 'r60', olcu: 'M8' }), { aile: 'r60', olcu: '6004', boy: null });
  const b = T.bilgi({ aile: 'r63', olcu: '6305' });
  assert.equal(b.ad, '6305 rulman');
  assert.ok(b.satirlar.some(([k, v]) => k.startsWith('Dış çap') && v === '62'));
  assert.ok(!JSON.stringify(b).match(/kN|devir|rpm|yük değeri:/i) || b.not.includes('üreticiye göre'));
  assert.deepEqual(T.boylar('r60', '6004'), []);
});

t('Toplu katalog (tum.js): hırdavat değişmeden çalışır, rulman eklenir', () => {
  assert.deepEqual(T.BOLUMLER.map((b) => b[0]).slice(0, 2), ['hirdavat', 'rulman']);
  assert.equal(T.AILELER.filter((a) => a.grup === 'rulman').length, 3);
  assert.deepEqual(T.tarif({ aile: 'iso4762', olcu: 'M8', boy: 30 }), H.tarif({ aile: 'iso4762', olcu: 'M8', boy: 30 }));
  assert.equal(new Set(T.AILELER.map((a) => a.id)).size, T.AILELER.length, 'aile kimlikleri tekil');
});

t('Arama: rulman numarası, kapaklı yazımı ve mil çapı', () => {
  const ilk = (q) => ara(q).sonuc[0]?.aile;
  assert.equal(ilk('6204'), 'r62'); assert.equal(ara('6204').olcu, '6204');
  assert.equal(ilk('6204 2rs'), 'r62'); assert.equal(ilk('6305zz'), 'r63'); assert.equal(ara('6305zz').olcu, '6305');
  assert.equal(ilk('rulman 6008'), 'r60');
  assert.equal(cozumle('6204-2RS').rulman, '6204');
  const r = ara('rulman 25');
  assert.ok(r.sonuc.length >= 3 && r.sonuc.every((x) => x.aile.startsWith('r6')), 'mil çapıyla bütün seriler');
  assert.equal(r.olcu, '6005');
  assert.equal(ilk('rulman'), 'r60');
  assert.equal(ara('rulman 23').sonuc.length, 0, 'tabloda olmayan mil çapı');
  assert.equal(ilk('m8 alyan 30'), 'iso4762', 'hırdavat araması bozulmadı');
  assert.equal(ilk('6999'), undefined);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
