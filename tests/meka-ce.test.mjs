// Çalıştır: node tests/meka-ce.test.mjs — CE teknik dosyası taslağı
import assert from 'node:assert/strict';
import { ceSanitize, duzenleme, ceKontrol, standartlar, beyanTaslak, ceGiris, CE_ALAN } from '../meka/ce.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const bos = { guvTehlike: 0, guvFonk: 0, elekYuk: 0, hesapSayi: 0, bakim: false, resim: false, plc: false, standartlar: [] };

t('Düzenleme geçişi: 19 Ocak 2027 dahil 2006/42/AT Ek VII A; 20 Ocak 2027\'den itibaren 2023/1230 Ek IV', () => {
  assert.ok(/2006\/42\/AT/.test(duzenleme(new Date(2026, 10, 28)).ad) && duzenleme(new Date(2026, 10, 28)).ek === 'Ek VII A');
  assert.ok(/2006\/42/.test(duzenleme(new Date(2027, 0, 19, 23)).ad));
  assert.ok(/2023\/1230/.test(duzenleme(new Date(2027, 0, 20)).ad) && duzenleme(new Date(2027, 0, 20)).ek === 'Ek IV');
});
t('Kontrol listesi: boş projede hepsi eksik; dolu projede var / kısmen / taslak; deney raporu ve seri üretim her zaman kullanıcıdan', () => {
  const b = ceKontrol({}, bos); assert.equal(b.eksik, b.L.length); assert.ok(!b.tam);
  const k = { guvTehlike: 5, guvFonk: 2, elekYuk: 3, hesapSayi: 7, bakim: true, resim: true, plc: true, standartlar: [{ no: 'x' }] };
  const d = ceKontrol({ ad: 'Poşet makinesi', islev: 'Poşetleme', imalatci: 'Firma' }, k), D = Object.fromEntries(d.L.map((x) => [x.ad, x.durum]));
  assert.equal(D['Risk değerlendirmesi (tehlikeler, önlemler, kalan riskler)'], 'var'); assert.equal(D['Kumanda devresi şemaları ve açıklaması'], 'kismen');
  assert.equal(D['Kullanım kılavuzu'], 'kismen'); assert.equal(D['Uygunluk beyanı'], 'taslak'); assert.equal(D['Deney / muayene raporları'], 'eksik'); assert.equal(d.eksik, 2);
});
t('Standartlar yalnız kullanılan bölümlerden; beyan taslağında boşluklar ve standartlar; giriş sayfası; sanitize', () => {
  assert.deepEqual(standartlar({}).map((s) => s.no), []);
  assert.deepEqual(standartlar({ guvTehlike: 1, guvFonk: 1, rulman: true }).map((s) => s.no), ['ISO 12100:2010', 'EN ISO 13849-1:2023', 'IEC 60204-1', 'ISO 281:2007']);
  const B = beyanTaslak({ ad: 'Poşet makinesi' }, standartlar({ guvTehlike: 1 }), new Date(2026, 10, 28)).join('\n');
  assert.ok(/AT UYGUNLUK BEYANI/.test(B) && /Poşet makinesi/.test(B) && /İmalatçı: _____/.test(B) && /ISO 12100/.test(B) && /2023\/1230/.test(B));
  assert.ok(/AB UYGUNLUK BEYANI/.test(beyanTaslak({}, [], new Date(2027, 1, 1)).join('\n')));
  const G = ceGiris({ ad: 'M' }, ceKontrol({}, bos), [], new Date(2026, 10, 28)).join('\n'); assert.ok(/İÇERİK KONTROL LİSTESİ/.test(G) && /\[EKSİK\]/.test(G) && /sorumluluğu imalatçıdadır/.test(G));
  assert.equal(Object.keys(ceSanitize({ ad: 5, x: 'y' })).length, CE_ALAN.length); assert.equal(ceSanitize({ ad: 5 }).ad, '');
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
