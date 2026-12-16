// Çalıştır: node tests/pnomatik.test.mjs
// Ürün Kataloğu — Pnömatik silindirler (katalog/pnomatik.js): ISO 15552 ve ISO 6432 bağlantı ölçüleri (iki kaynakla
// karşılaştırılan değerler), tablo tutarlılığı, tarif geometrisi (eksen, gömme payları, strok), kesin hacim ve arama.
import assert from 'node:assert/strict';
import * as N from '../katalog/pnomatik.js';
import * as T from '../katalog/tum.js';
import { ara } from '../katalog/ara.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const disCap = (m) => parseFloat(m.replace(/^M/, '').split('×')[0].replace(',', '.'));

t('Doğrulanmış ölçüler: ISO 15552 ve ISO 6432 örnek satırları', () => {
  assert.deepEqual(N.ISO15552[32], [12, 'M10×1,25', 22, 30, 26, 94, 32.5, 50, 'G1/8', 'M6', 10]);
  assert.deepEqual(N.ISO15552[63], [20, 'M16×1,5', 32, 45, 37, 121, 56.5, 85, 'G3/8', 'M8', 17]);
  assert.deepEqual(N.ISO15552[125], [32, 'M27×2', 54, 60, 65, 160, 110, 157, 'G1/2', 'M12', 27]);
  assert.deepEqual(N.ISO6432[8], [4, 'M4×0,7', 12, 'M5', 'M12×1,25', 16, 64, 4, 8, 7]);
  assert.deepEqual(N.ISO6432[25], [10, 'M10×1,25', 22, 'G1/8', 'M22×1,5', 28, 104, 8, 16, 11]);
  // L8 + WH = toplam boy (strok 0): ikinci kaynaktaki 120 / 135 / 143 / 158 / 174 / 189 / 225 mm
  const top = { 32: 120, 40: 135, 50: 143, 63: 158, 80: 174, 100: 189, 125: 225 };
  for (const [D, v] of Object.entries(N.ISO15552)) assert.equal(v[5] + v[4], top[D], 'Ø' + D + ' L8 + WH');
});

t('Tablo tutarlılığı: çap büyüdükçe ölçüler azalmaz; rot dişi rottan ince; TG kapak içinde; bilinen eşler', () => {
  for (const [id, tab] of [['iso15552', N.ISO15552], ['iso6432', N.ISO6432]]) {
    const ol = N.olculer(id);
    assert.deepEqual(ol, id === 'iso15552' ? ['32', '40', '50', '63', '80', '100', '125'] : ['8', '10', '12', '16', '20', '25']);
    for (let i = 1; i < ol.length; i++) {
      const a = tab[ol[i - 1]], b = tab[ol[i]];
      for (const k of id === 'iso15552' ? [0, 2, 3, 4, 5, 6, 7, 10] : [0, 2, 5, 6, 7, 8, 9]) assert.ok(b[k] >= a[k], id + ' ' + ol[i] + ' sütun ' + k);
    }
    for (const [D, v] of Object.entries(tab)) {
      assert.ok(disCap(v[1]) <= v[0], id + ' Ø' + D + ' KK ≤ rot');
      assert.ok(v[0] < +D, id + ' Ø' + D + ' rot pistondan ince');
    }
  }
  for (const [D, v] of Object.entries(N.ISO15552)) { assert.ok(v[6] < v[7] && v[3] < v[7], 'Ø' + D + ' TG ve B kapak içinde'); assert.ok(disCap(v[1]) < v[0], 'Ø' + D + ' diş rottan ince'); }
  // standartta eş satırlar: 50 / 63 aynı rot, 80 / 100 aynı rot; mini 8 / 10 ve 12 / 16 aynı rot ve burun
  assert.equal(N.ISO15552[50][1], N.ISO15552[63][1]); assert.equal(N.ISO15552[80][0], N.ISO15552[100][0]);
  assert.deepEqual(N.ISO6432[8].slice(0, 7), N.ISO6432[10].slice(0, 7)); assert.equal(N.ISO6432[12][4], N.ISO6432[16][4]);
});

t('Normal: varsayılan ölçü ve strok; bilinmeyen çap ve sınır dışı strok varsayılana döner', () => {
  assert.deepEqual(T.normal({ aile: 'iso15552' }), { aile: 'iso15552', olcu: '50', boy: 100 });
  assert.deepEqual(T.normal({ aile: 'iso6432' }), { aile: 'iso6432', olcu: '16', boy: 50 });
  assert.deepEqual(T.normal({ aile: 'iso15552', olcu: '45', boy: 5000 }), { aile: 'iso15552', olcu: '50', boy: 100 });
  assert.deepEqual(T.normal({ aile: 'iso6432', olcu: '20', boy: 37.4 }), { aile: 'iso6432', olcu: '20', boy: 37 });
  assert.equal(T.ad({ aile: 'iso15552', olcu: '63', boy: 200 }), 'Silindir ISO 15552 Ø63 × 200');
});

t('Tarif ISO 15552: kare gövde L8 + strok, burun B, rot WH kadar dışarıda, diş A boyunda; gömme payları', () => {
  for (const D of N.olculer('iso15552')) for (const s of [1, 25, 320]) {
    const [MM, KK, A, B, WH, L8, , E] = N.ISO15552[D], L = L8 + s;
    const tr = T.tarif({ aile: 'iso15552', olcu: D, boy: s });
    const [g, burun, rot, dis] = tr.parcalar;
    assert.equal(tr.parcalar.length, 4);
    assert.ok(g.tip === 'sketch' && g.mode === 'extrude' && !g.yardimci && g.h === L && g.taban === 0, 'gövde ' + D);
    const xs = g.pts.map((p) => p[0]); assert.equal(Math.max(...xs) - Math.min(...xs), E);
    for (const p of [burun, rot, dis]) { assert.equal(p.tip, 'cylinder'); assert.ok(p.yardimci && p.op === 'add' && p.di === 0 && p.h > 0); }
    assert.equal(burun.d, B); assert.equal(rot.d, MM); assert.equal(dis.d, disCap(KK));
    const ust = (p) => Math.round((p.taban + p.h) * 1000) / 1000;
    assert.ok(Math.abs(burun.taban - (L - N.GOMME)) < 1e-9 && Math.abs(rot.taban - (ust(burun) - N.GOMME)) < 1e-9 && Math.abs(dis.taban - (ust(rot) - N.GOMME)) < 1e-9, 'gömme ' + D);
    assert.ok(Math.abs(ust(rot) - (L + WH)) < 1e-9, 'rot omzu L8 + WH + strok');
    assert.ok(Math.abs(ust(dis) - (L + WH + A)) < 1e-9, 'diş ucu');
    assert.deepEqual(tr.std, { tur: 'katalog', aile: 'iso15552', olcu: D, boy: s, standart: 'ISO 15552' });
    assert.deepEqual(tr.disler, []);
  }
});

t('Tarif ISO 6432: göz pimi y = 0, rot omzu XC + strok, burun yüzü omuzdan WF geride; Ø8–16 rotta diş ayrı çizilmez', () => {
  for (const D of N.olculer('iso6432')) for (const s of [1, 50, 500]) {
    const [MM, KK, AM, , BE, WF, XC, CD, EW] = N.ISO6432[D];
    const tr = T.tarif({ aile: 'iso6432', olcu: D, boy: s }), P = tr.parcalar;
    const ust = (p) => Math.round((p.taban + p.h) * 1000) / 1000;
    const [g, goz, burun, rot, dis] = P;
    assert.ok(g.tip === 'cylinder' && !g.yardimci && g.d === +D + 2, 'gövde ' + D);
    assert.ok(goz.tip === 'sketch' && goz.taban === -CD && P.slice(1).every((p) => p.yardimci));
    const xs = goz.pts.map((p) => p[0]), zs = goz.pts.map((p) => p[1]);
    assert.equal(Math.max(...xs) - Math.min(...xs), 2 * CD); assert.equal(Math.max(...zs) - Math.min(...zs), EW);
    assert.equal(burun.d, disCap(BE)); assert.equal(rot.d, MM);
    assert.ok(Math.abs(ust(burun) - (XC + s - WF)) < 1e-9, 'burun yüzü');
    assert.ok(g.taban === CD && Math.abs(ust(g) - (burun.taban + N.GOMME)) < 1e-9 && Math.abs(ust(goz) - (CD + N.GOMME)) < 1e-9, 'gövde gözle burun arasında');
    assert.ok(Math.abs(rot.taban - (ust(burun) - N.GOMME)) < 1e-9);
    if (disCap(KK) < MM) { assert.equal(P.length, 5); assert.equal(dis.d, disCap(KK)); assert.ok(Math.abs(ust(rot) - (XC + s)) < 1e-9 && Math.abs(ust(dis) - (XC + s + AM)) < 1e-9); }
    else { assert.equal(P.length, 4, 'Ø' + D + ': rot ve dişi tek parça'); assert.ok(Math.abs(ust(rot) - (XC + s + AM)) < 1e-9); }
    assert.ok(g.h > 0 && burun.h > 0, 'Ø' + D + ' strok ' + s + ' pozitif boylar');
  }
});

t('Kesin hacim: parçaların hacim toplamı − gömme örtüşmeleri; strokla doğrusal büyür', () => {
  const sil = (p) => (Math.PI / 4) * p.d * p.d * p.h;
  for (const a of N.AILELER) for (const D of N.olculer(a.id)) {
    const o = { aile: a.id, olcu: D, boy: 100 }, P = T.tarif(o).parcalar, V = T.hacim(o);
    const kaba = P.reduce((s, p) => s + (p.tip === 'cylinder' ? sil(p) : (() => { const xs = p.pts.map((q) => q[0]), zs = p.pts.map((q) => q[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) * p.h; })()), 0);
    assert.ok(V < kaba && kaba - V < 0.002 * kaba && kaba - V > 0, a.id + D + ': örtüşme küçük ve pozitif ' + (kaba - V));
    // strok +100 → yalnız gövde uzar
    const V2 = T.hacim({ ...o, boy: 200 }), g = P[0];
    const kesit = a.id === 'iso15552' ? N.ISO15552[D][7] ** 2 : (Math.PI / 4) * g.d * g.d;
    assert.ok(Math.abs(V2 - V - kesit * 100) < 1e-6 * V2, a.id + D + ' strok');
  }
  // dikdörtgen ∩ daire: tamamen içerde → dikdörtgen alanı; büyük dikdörtgen → daire alanı
  assert.ok(Math.abs(N.dikdortgenDaire(1, 1, 5) - 4) < 1e-9);
  assert.ok(Math.abs(N.dikdortgenDaire(5, 5, 5) - Math.PI * 25) < 1e-9);
});

t('Bilgi: kaynak iki kaynak, kuvvet hesap etiketli (Ø25 6 bar: 295 / 247 N), fiyat ve uydurma değer yok', () => {
  const b = T.bilgi({ aile: 'iso6432', olcu: '25', boy: 50 });
  assert.ok(b.satirlar.some(([k, v]) => /itme/.test(k) && /hesap/.test(k) && v === '295 N'));
  assert.ok(b.satirlar.some(([k, v]) => /çekme/.test(k) && v === '247 N'));
  const c = T.bilgi({ aile: 'iso15552', olcu: '32', boy: 100 });
  assert.ok(c.satirlar.some(([k, v]) => /Toplam boy/.test(k) && v === '220 mm'));
  assert.ok(c.satirlar.some(([k, v]) => /^Rot çapı/.test(k) && v === '12 mm'));
  for (const a of N.AILELER) { assert.ok(a.kaynak.length > 100 && /karşılaştırıldı/.test(a.kaynak), a.id); assert.ok(/görsel/.test(a.not) && /teorik/.test(a.not)); }
  assert.ok(!JSON.stringify([b, c]).match(/₺|TL|\$|€|fiyat/i));
});

t('Katalogda bölüm ve arama: "silindir 50x100", "mini silindir 16x50", "iso 15552 32x100"; vida aramaları bozulmaz', () => {
  assert.ok(T.BOLUMLER.some(([k]) => k === 'pnomatik') && T.AILE.iso15552 && T.AILE.iso6432);
  let r = ara('silindir 50x100'); assert.equal(r.sonuc[0].aile, 'iso15552'); assert.equal(r.olcu, '50'); assert.equal(r.boy, 100);
  r = ara('mini silindir 16x50'); assert.equal(r.sonuc[0].aile, 'iso6432'); assert.equal(r.olcu, '16'); assert.equal(r.boy, 50);
  r = ara('iso 15552 32x100'); assert.equal(r.sonuc[0].aile, 'iso15552'); assert.equal(r.olcu, '32');
  r = ara('pnömatik silindir 63 200'); assert.equal(r.sonuc[0].aile, 'iso15552'); assert.equal(r.boy, 200);
  r = ara('silindir başlı m8x30'); assert.equal(r.sonuc[0].aile, 'iso4762'); assert.equal(r.olcu, 'M8');
  r = ara('silindir başlı civata'); assert.equal(r.sonuc[0].aile, 'iso4762');
  assert.equal(ara('pompa motoru 5 kw').sonuc.length, 0);
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + '\n     ' + e.message); } }
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
