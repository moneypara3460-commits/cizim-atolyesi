// Çalıştır: node tests/dwg.test.mjs — kendi DWG okuyucumuz (AutoCAD 2000 / R14 / R13)
import assert from 'node:assert/strict';
import { dwgOku, dwgCizim2B, dwgSurumu, DwgHatasi } from '../dwg.js';
import { ornekDwg } from './dwg-yaz.mjs';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol = 1e-9, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

const dosya = ornekDwg();
t('sürüm, katman, varlıklar (çizgi, daire, yay, yaylı kapalı çoklu çizgi, yazı)', () => {
  assert.equal(dwgSurumu(dosya), 'AC1015');
  const r = dwgOku(dosya);
  assert.deepEqual(r.hatalar, []);
  assert.deepEqual(r.katmanlar, ['Kesim']);
  assert.deepEqual(r.katmanBilgi, [{ ad: 'Kesim', renk: 1, kapali: false }]);
  const v = Object.fromEntries(r.varliklar.map((x) => [x.tur, x]));
  assert.deepEqual(v.cizgi.a, [0, 0, 0]); assert.deepEqual(v.cizgi.b, [100, 50, 0]);
  assert.deepEqual(v.daire.c, [50, 25, 0]); yakin(v.daire.r, 10);
  yakin(v.yay.r, 20); yakin(v.yay.a0, 0); yakin(v.yay.a1, Math.PI / 2);
  assert.equal(v.coklu.pts.length, 4); assert.ok(v.coklu.kapali); assert.deepEqual(v.coklu.bulge, [1, 0, 0, 0]); assert.deepEqual(v.coklu.pts[2], [260, 40, 0]);
  assert.equal(v.yazi.metin, 'CIZIM 42'); yakin(v.yazi.yuk, 5); assert.deepEqual(v.yazi.p, [300, 10, 0]);
});
t('2B editör biçimi: yaylı kenar yay olur, katman rengi gelir', () => {
  const r = dwgCizim2B(dosya);
  const say = {}; for (const e of r.ents) say[e.t] = (say[e.t] || 0) + 1;
  assert.deepEqual(say, { line: 4, circle: 1, arc: 2, text: 1 });   // 1 çizgi + 3 düz kenar; 1 yay + 1 bulge yayı
  const yb = r.ents.filter((e) => e.t === 'arc').find((e) => Math.abs(e.r - 30) < 1e-9);
  assert.ok(yb, 'bulge 1 → yarıçap 30 yarım daire'); assert.deepEqual(yb.c.map((x) => Math.round(x * 1e9) / 1e9), [230, 0]);
  assert.deepEqual(r.layers, [{ name: 'Kesim', aci: 1, hidden: false, lt: 'CONTINUOUS' }]);
  assert.ok(r.ents.every((e) => e.layer === 'Kesim'));
});
t('yeni sürümler açık hata mesajı verir (tahmin yok)', () => {
  const u = dosya.slice(); u.set([...'AC1032'].map((c) => c.charCodeAt(0)), 0);
  assert.throws(() => dwgOku(u), (e) => e instanceof DwgHatasi && /AutoCAD 2018 biçiminde/.test(e.message) && /AutoCAD 2000 DWG/.test(e.message));
  assert.throws(() => dwgOku(new TextEncoder().encode('0\nSECTION\n')), (e) => e instanceof DwgHatasi && /tanınmadı/.test(e.message));
});
t('bozuk nesne tüm dosyayı düşürmez', () => {
  const u = dosya.slice();
  // CIRCLE nesnesinin verisini boz (yarıçap alanının içi)
  const r0 = dwgOku(u); assert.equal(r0.varliklar.length, 5);
  for (let i = 0x19 + 27 + 18 + 60; i < 0x19 + 27 + 18 + 70; i++) u[i] = 0xff;
  const r = dwgOku(u);
  assert.ok(r.varliklar.length >= 3, 'diğerleri okunur: ' + r.varliklar.length);
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n', e); } }
process.exit(fail ? 1 : 0);
