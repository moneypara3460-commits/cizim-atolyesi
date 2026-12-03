// Çalıştır: node tests/olcu-oturt.test.mjs
// Kırık parça tamamlama ve kumpas ölçüsüne oturtma: sunucu temizleyicisi, ölçek / birebir ölçü / standart dişli, kart.
import assert from 'node:assert/strict';
import { olcuyeOturt, olcuDenetle, kesinlikOzeti } from '../scan/olcu-oturt.js';
import { onarimKarti, oturtmaHtml } from '../scan/onarim-kart.js';
import { photoToParts } from '../scan/photo-parts.js';
import { onarimTemizle, indeksHaritasi, TAMAMLA_ISTEGI } from '../supabase/functions/_shared/tamamla.ts';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const yakin = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' beklenen ' + b + ', bulunan ' + a);

// Kırık dişli: yapay zekâ m≈2 tahmin etti ama ölçeği %8 büyük kurdu (dış çap 69 yerine gerçek 64), göbek deliği ve kalınlık
const kirikDisli = () => ({
  kind: 'torna', confidence: 'medium', notes: '',
  parts: [
    { type: 'gear', op: 'add', axis: 'y', teeth: 30, d: 69.1, h: 21.6, x: 0, y: 0, z: 0 },
    { type: 'cylinder', op: 'sub', axis: 'y', d: 21.6, h: 25.9, x: 0, y: -2.16, z: 0 },
  ],
  repair: { damaged: true, damage: '3 diş kırık', completed: '30 dişin tamamı çizildi', symmetry: 'gear', count: 30, measure: [
    { part: 0, field: 'd', label: 'Dış çap: sağlam iki dişin tepesinden', est: 69.1 },
    { part: 1, field: 'd', label: 'Göbek deliği çapı', est: 21.6 },
    { part: 0, field: 'h', label: 'Diş genişliği', est: 21.6 },
    { part: 0, field: 'teeth', label: 'Diş sayısı', est: 30 },
  ] },
});

t('sunucu: ölçü listesi temizlenir — parça indeksi atılan parçalardan sonra kayar, alan parçada olmalı, tekrar yok, en çok 6', () => {
  const ham = [{ type: 'gear', teeth: 30, d: 64, h: 20 }, null, { type: 'cylinder', d: 20, h: 24 }];
  const harita = indeksHaritasi(ham);
  assert.deepEqual(harita, [0, -1, 1]);
  const parts = ham.filter(Boolean);
  const r = onarimTemizle({ damaged: true, damage: '<b>kırık</b>', symmetry: 'x', count: 30.4, measure: [
    { part: 2, field: 'd', label: 'Delik', est: 999 },
    { part: 1, field: 'd', label: 'atılan parça' },
    { part: 0, field: 'teeth', label: 'Diş' },
    { part: 2, field: 'teeth', label: 'silindirde diş yok' },
    { part: 2, field: 'w', label: 'silindirde w yok' },
    { part: 2, field: 'd', label: 'tekrar' },
    { part: 0, field: 'evil', label: 'x' },
  ] }, harita, parts);
  assert.deepEqual(r.measure.map((m) => [m.part, m.field, m.est]), [[1, 'd', 20], [0, 'teeth', 30]], 'tahmin modeldeki değerden alınır');
  assert.equal(r.damage, 'bkırık/b'); assert.equal(r.symmetry, 'none'); assert.equal(r.count, 30);
  assert.equal(onarimTemizle(null, [], []), null);
  assert.ok(TAMAMLA_ISTEGI(true).startsWith('THE USER SAYS THIS PART IS BROKEN'));
  assert.ok(!TAMAMLA_ISTEGI(false).includes('THE USER SAYS'));
});

t('girdi denetimi: boş = ölçülmedi, virgül ondalık, diş sayısı tam sayı', () => {
  assert.deepEqual(olcuDenetle('d', ''), { ok: true, deger: null });
  assert.deepEqual(olcuDenetle('d', '64,05'), { ok: true, deger: 64.05 });
  assert.equal(olcuDenetle('d', '-3').ok, false);
  assert.equal(olcuDenetle('teeth', '30.5').ok, false);
  assert.deepEqual(olcuDenetle('teeth', '30'), { ok: true, deger: 30 });
});

t('kırık dişli: ölçülen dış çap → ortak ölçek, delik ve kalınlık birebir, dişli m2 standarda oturur (hata %2 altında)', () => {
  // gerçek parça: m2 z30 → da 64; delik Ø20 H7; genişlik 20; dişler aşınmış, dış çap 63,7 ölçüldü
  const o = olcuyeOturt(kirikDisli(), [63.7, 20, 20, null]);
  yakin(o.olcek, 0.9259, 0.0002, 'ölçek = ortanca(63,7/69,1 = 0,922; 20/21,6 = 0,926; 0,926)');
  const [g, delik] = o.result.parts;
  assert.equal(g.d, 64, 'aşınmış dış çap değil standart m·(z+2)');
  assert.equal(g.h, 20); assert.equal(delik.d, 20);
  yakin(delik.h, 25.9 * 20 / 21.6, 1e-6, 'ölçülmeyen ölçü ortak ölçekle');
  assert.deepEqual(o.disliler.map((x) => [x.z, x.m, x.da, x.olculenDa]), [[30, 2, 64, 63.7]]);
  assert.deepEqual(o.durum.map((d) => d.kaynak), ['standart', 'olculdu', 'olculdu', 'tahmin']);
  assert.equal(o.durum[0].olculen, 63.7);
  assert.deepEqual(kesinlikOzeti(o.durum), { kesin: 3, tahmin: 1, tam: false });
  // uygulamadaki dişli: modül birebir 2
  const m = photoToParts(o.result, null);
  const gp = m.parts.find((p) => p.gear);
  assert.equal(gp.gm, 2); assert.equal(gp.gz, 30);
  // gerçek ölçülere göre hata
  for (const [bulunan, gercek] of [[g.d, 64], [g.h, 20], [delik.d, 20]]) assert.ok(Math.abs(bulunan - gercek) / gercek <= 0.02);
});

t('diş sayısı düzeltilir, ölçü girilmezse ölçek 1; dişli yine de en yakın standarda ama "tahmin" olarak', () => {
  const o = olcuyeOturt(kirikDisli(), [null, null, null, 31]);
  assert.equal(o.olcek, 1);
  assert.equal(o.result.parts[0].teeth, 31);
  // 69,1 / 33 = 2,094: metrik m 2'ye %4,7, inç DP 12'ye (m 2,1167) %1,1 → inç önerilir
  assert.deepEqual([o.disliler[0].tur, o.disliler[0].dp, o.disliler[0].m], ['inç', 12, 2.1167]);
  assert.equal(o.durum[0].kaynak, 'tahmin', 'dış çap ölçülmeden standart kesin sayılmaz');
  assert.equal(o.durum[3].kaynak, 'olculdu');
});

t('en yakın standart modül (m 2,25); çok farklı birim ölçek uygulanmaz; oranlar tutarsızsa uyarı', () => {
  const v = kirikDisli(); v.parts[0].d = 70.5; v.repair.measure[0].est = 70.5; // 70,5/32 = 2,203 → m 2,25 %2,1 → oturur
  assert.equal(olcuyeOturt(v, [null, null, null, null]).disliler[0].m, 2.25);
  const cok = olcuyeOturt(kirikDisli(), [6370, null, null, null]);
  assert.equal(cok.olcek, 1); assert.ok(cok.notlar[0].includes('birimleri'));
  const tutarsiz = olcuyeOturt(kirikDisli(), [63.7, 30, 20, null]);
  assert.ok(tutarsiz.notlar.some((n) => n.includes('farklı oranda')));
});

t('kart: kırık bilgisi, ölçü satırları, HTML kaçışı; sonuç tablosu', () => {
  const h = onarimKarti({ damaged: true, damage: 'diş <kırık>', completed: 'tamam', symmetry: 'gear', count: 30, measure: [{ part: 0, field: 'd', label: 'Dış "çap"', est: 64.5 }, { part: 0, field: 'teeth', label: 'Diş', est: 30 }] });
  assert.ok(h.includes('🔧 Kırık') && h.includes('diş &lt;kırık&gt;') && h.includes('Dış &quot;çap&quot;') && h.includes('≈ 64,5') && h.includes('data-olc="1"') && h.includes('data-a="oturt"'));
  assert.equal(onarimKarti({ damaged: false, measure: [] }), '');
  assert.equal(onarimKarti(null), '');
  const o = olcuyeOturt(kirikDisli(), [63.7, 20, 20, 30]);
  const s = oturtmaHtml(o, kesinlikOzeti(o.durum));
  assert.ok(s.includes('✓ Bütün kritik ölçüler kesin') && s.includes('📐 Dişli: z 30, modül 2, dış çap 64 mm') && s.includes('(ölçülen 63,7)'));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); }
}
process.exit(fail ? 1 : 0);
