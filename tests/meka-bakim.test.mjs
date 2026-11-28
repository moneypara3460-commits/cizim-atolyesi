// Çalıştır: node tests/meka-bakim.test.mjs — bakım planı
import assert from 'node:assert/strict';
import { otoKalemler, bakimPlan, bakimSanitize, takvimGun, periyotAd, aralikYazi, bakimRapor } from '../meka/bakim.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const tam = { rulmanSaat: 20000, kinds: new Set(['vida', 'reduktor', 'motor', 'valf']), kasnak: true, pno: 4, konv: true, guvFonk: ['Acil stop', 'Kapak kilidi'], elek: true };

t('Kalemler projeden: boş projede yalnız genel kontrol; dolu projede hesap / tipik / kılavuz kalemleri; aralık uydurulmaz', () => {
  assert.deepEqual(otoKalemler({ kinds: new Set() }).map((k) => k.id), ['genel']);
  const L = otoKalemler(tam), id = (x) => L.find((k) => k.id === x);
  assert.equal(id('rulman').aralik, 20000); assert.equal(id('rulman').kaynak, 'hesap');
  for (const x of ['rulman-yag', 'vida-yag', 'reduktor-yag', 'pno-filtre']) { assert.equal(id(x).aralik, null); assert.equal(id(x).kaynak, 'kilavuz'); }
  assert.ok(id('kayis') && id('pno-su') && id('konv-bant') && id('elek-olcum') && id('guv-0').ad.endsWith('Acil stop') && id('guv-1'));
});
t('Takvim: 16 saat × 5 gün → 20 000 saat ≈ 1750 takvim günü; birimler; periyot adları', () => {
  near(takvimGun(20000, 'saat', 16, 5), 20000 / 16 * 7 / 5, 1e-9); near(takvimGun(1, 'gun', 16, 5), 1.4, 1e-12); near(takvimGun(1, 'hafta', 16, 5), 7, 1e-12);
  assert.equal(takvimGun(null, 'ay', 16, 5), null);
  assert.deepEqual([1, 7, 30, 180, 365, 2000, null].map(periyotAd), ['Günlük', 'Haftalık', 'Aylık', '3–6 aylık', 'Yıllık', 'Uzun aralıklı (ömür)', 'Kılavuza göre']);
});
t('Plan: periyoda göre sıralı gruplar; kullanıcı aralığı ve kapatma; ek kalem; kılavuz eksik sayısı; rapor', () => {
  const p = bakimPlan({}, tam);
  assert.deepEqual(p.gruplar.map((g) => g.periyot), ['Günlük', 'Haftalık', 'Aylık', '3–6 aylık', 'Yıllık', 'Uzun aralıklı (ömür)', 'Kılavuza göre']);
  assert.equal(p.eksik, 4);
  const q = bakimPlan({ duzelt: { 'vida-yag': { aralik: 500, birim: 'saat' }, 'konv-bant': { kapali: true } }, ekler: [{ ad: 'Bıçak bileme', aralik: 2, birim: 'hafta' }] }, tam);
  const v = q.R.find((r) => r.id === 'vida-yag'); assert.deepEqual([v.aralik, v.birim, v.kaynak, v.periyot], [500, 'saat', 'kullanici', 'Aylık']);
  assert.ok(!q.R.some((r) => r.id === 'konv-bant') && q.kapali.includes('konv-bant') && q.R.some((r) => r.ad === 'Bıçak bileme' && r.periyot === 'Aylık'));
  assert.equal(q.eksik, 3); assert.equal(aralikYazi(v), '500 çalışma saati');
  const s = bakimSanitize({ saatGun: 40, gunHafta: 0, duzelt: { x: { aralik: -1, birim: 'zz', kapali: 'evet' } } });
  assert.deepEqual([s.saatGun, s.gunHafta, s.duzelt.x.aralik, s.duzelt.x.birim, s.duzelt.x.kapali], [24, 1, null, null, false]);
  const L = bakimRapor(p, 'D').join('\n'); assert.ok(/BAKIM PLANI/.test(L) && /\[hesap\]/.test(L) && /BAKIM KAYIT FORMU/.test(L) && /kılavuzu her zaman önceliklidir/.test(L));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
