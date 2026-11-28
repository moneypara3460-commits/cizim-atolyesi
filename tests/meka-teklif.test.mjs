// Çalıştır: node tests/meka-teklif.test.mjs — makine teklifi
import assert from 'node:assert/strict';
import { teklifHesap, teklifSanitize, agactanEkle, kalemYeni, TEKLIF_ORNEK, teklifRapor, fiyatlariAl, fiyatiYaz } from '../meka/teklif.js';
import { sanitize, addItem, libAdd, libSanitize, bomRows, bomCSV } from '../meka/tree.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

const ornek = () => ({ kalemler: [kalemYeni({ ad: 'Motor', adet: 2, birim: 5000 }), kalemYeni({ ad: 'Boya', adet: 1, birim: 1500, tur: 'hizmet' })], imalat: 20000, montajSaat: 10, devreyeSaat: 5, saatUcret: 400, ekGider: 1000, genel: 10, kar: 20, kdv: 20, makine: 2 });

t('Toplamlar: doğrudan → genel gider → kâr → makine adedi → KDV', () => {
  const r = teklifHesap(ornek());
  assert.deepEqual(r.T, { satin: 10000, hizmet: 1500, imalat: 20000, iscilik: 6000, ek: 1000 });
  near(r.dogrudan, 38500, 1e-9); near(r.genel, 3850, 1e-9); near(r.maliyet, 42350, 1e-9); near(r.kar, 8470, 1e-9); near(r.satis, 50820, 1e-9);
  near(r.toplam, 101640, 1e-9); near(r.kdv, 20328, 1e-9); near(r.genelToplam, 121968, 1e-9);
  near(Object.values(r.pay).reduce((a, b) => a + b, 0), 1, 1e-12); assert.ok(r.tamam);
});
t('Eksik fiyat: fiyatsız kalem, saat ücreti, model maliyeti yok / eksik — uydurulmaz, açıkça listelenir', () => {
  const r = teklifHesap(TEKLIF_ORNEK()); assert.ok(!r.tamam && r.eksik.some((e) => /Servo motor.*birim fiyat/.test(e)) && r.eksik.includes('İşçilik saat ücreti'));
  const m = teklifHesap({ ...ornek(), imalatKaynak: 'model' }); assert.ok(!m.tamam && m.T.imalat === 0 && m.eksik.includes('İmalat maliyeti'));
  const m2 = teklifHesap({ ...ornek(), imalatKaynak: 'model' }, { unit: 12345, adet: 10, complete: false }); assert.equal(m2.T.imalat, 12345); assert.ok(/EKSİK/.test(m2.imalatNot) && !m2.tamam);
  const m3 = teklifHesap({ ...ornek(), imalatKaynak: 'model' }, { unit: 12345, adet: 10, complete: true }); assert.ok(m3.tamam);
  const s = teklifHesap({ ...ornek(), kalemler: [kalemYeni({ adet: 0, birim: 0 })] }); assert.ok(!s.eksik.some((e) => /birim fiyat/.test(e)), '0 adetlik kalem eksik sayılmaz');
});
t('Ürün ağacından ekleme: üretici + kod, adet; aynı bileşen ikinci kez eklenmez; sanitize; rapor', () => {
  const g = teklifSanitize({}); const items = [{ id: 3, ad: 'Servo', kod: 'X-100', uretici: 'Firma', adet: 2 }, { id: 4, ad: 'Sensör' }];
  assert.equal(agactanEkle(g, items), 2); assert.equal(agactanEkle(g, items), 0);
  assert.deepEqual([g.kalemler[0].kod, g.kalemler[0].adet, g.kalemler[1].adet], ['Firma X-100', 2, 1]);
  const z = teklifSanitize({ makine: 0, kalemler: [{ birim: -5, tur: 'x', itemId: 'a' }] }); assert.deepEqual([z.makine, z.kalemler[0].birim, z.kalemler[0].tur, z.kalemler[0].itemId], [1, 0, 'satin', null]);
  const L = teklifRapor(teklifHesap(TEKLIF_ORNEK()), 'Deneme', new Date(2026, 10, 28)).join('\n');
  assert.ok(/TEKLİF/.test(L) && /EKSİK/.test(L) && /28\.11\.2026/.test(L) && /piyasa fiyatı kullanmaz/.test(L));
});

t('Fiyat: bileşende saklanır, kütüphaneye gider ve geri gelir, parça listesi CSV\'de tutar; teklif ile iki yönlü', () => {
  const P = sanitize(null), it = addItem(P, 'motor', { ad: 'Servo', fiyat: 12500 }); it.adet = 2;
  assert.equal(it.fiyat, 12500);
  const lib = libSanitize(libAdd([], it)); assert.equal(lib[0].fiyat, 12500);
  const it2 = addItem(P, 'motor', lib[0]); assert.equal(it2.fiyat, 12500);
  const P2 = sanitize(JSON.parse(JSON.stringify(P))); assert.equal(P2.items[0].fiyat, 12500); assert.equal(sanitize({ items: [{ id: 1, kind: 'motor', fiyat: -5 }] }).items[0].fiyat, null);
  const csv = bomCSV(bomRows(P)); assert.ok(/Birim fiyat \(TL\);Tutar \(TL\)/.test(csv) && /;12500;25000;/.test(csv));
  const T = teklifSanitize({}); agactanEkle(T, P.items); assert.equal(T.kalemler[0].birim, 12500); assert.equal(T.kalemler[0].adet, 2);
  T.kalemler[0].birim = 13000; assert.ok(fiyatiYaz(T.kalemler[0], P.items)); assert.equal(P.items[0].fiyat, 13000);
  P.items[1].fiyat = 9000; T.kalemler[1].birim = 0; assert.equal(fiyatlariAl(T, P.items), 1); assert.equal(T.kalemler[1].birim, 9000);
  assert.ok(!fiyatiYaz(kalemYeni({ birim: 5 }), P.items), 'bileşene bağlı değilse yazılmaz');
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
