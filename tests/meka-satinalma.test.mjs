// Çalıştır: node tests/meka-satinalma.test.mjs — satın alma listesi (hammadde + hazır parçalar)
import assert from 'node:assert/strict';
import { satinAlma, satinCSV, satinRapor, satinSanitize, stdCap } from '../meka/satinalma.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const ST = 7.85;   // g/cm³
const parcalar = [
  { ad: 'Yan sac sol', malzeme: 'S235', rho: ST, kg: 4.71, stock: { kind: 'sheet', flatL: 500, W: 400, T: 3 } },
  { ad: 'Yan sac sağ', malzeme: 'S235', rho: ST, kg: 4.71, stock: { kind: 'sheet', flatL: 500, W: 400, T: 3 } },
  { ad: 'Kapak', malzeme: 'S235', rho: ST, kg: 1, stock: { kind: 'sheet', flatL: 300, W: 300, T: 1.5 } },
  { ad: 'Mil', malzeme: 'C45', rho: ST, kg: 0.5, stock: { kind: 'bar', D: 19, H: 200 } },
  { ad: 'Burç', malzeme: 'C45', rho: ST, kg: 0.2, stock: { kind: 'bar', D: 20, H: 50 } },
  { ad: 'Blok', malzeme: 'Al 6061', rho: 2.7, kg: 0.5, stock: { kind: 'block', dims: [40, 100, 50] } },
  { ad: 'Montaj yardımcı', malzeme: 'S235', rho: ST, kg: 0, stock: null },
];
const profiller = [{ ad: '40×40×2 kutu · S235', boy: 3, stok: 6000, kg: 42 }];
const kalemler = [{ kind: 'rulman', ad: '6204', kod: '6204-2RS', uretici: 'X', adet: 2, fiyat: 100 }, { kind: 'rulman', ad: '6204', kod: '6204-2RS', uretici: 'X', adet: 2, fiyat: 100 }, { kind: 'motor', ad: 'Servo 400 W', kod: '', uretici: 'Y', adet: 1, fiyat: null }];

t('Sac kalınlığa göre toplanır, fire eklenir, plaka sayısı alandan', () => {
  const S = satinAlma({ parcalar, profiller, kalemler }, { adet: 2, pay: 3, sacFire: 15, plaka: '1000x2000' });
  const s3 = S.ham.find((g) => g.grup === 'Sac' && g.T === 3);
  near(s3.miktar, 2 * 2 * 0.5 * 0.4 * 1.15, 1e-9); assert.equal(s3.adetParca, 4); assert.equal(s3.plaka, 1);
  assert.deepEqual(s3.parcalar, ['Yan sac sol', 'Yan sac sağ']);
  assert.ok(S.ham.some((g) => g.grup === 'Sac' && g.T === 1.5));
});
t('Çubuk: işleme payıyla bir üst standart çap, boy + testere payı, kg/m yoğunluktan', () => {
  assert.equal(stdCap(25), 25); assert.equal(stdCap(25.1), 28); assert.equal(stdCap(26), 28);
  const S = satinAlma({ parcalar }, { adet: 1, pay: 3, testere: 3 });
  const c = S.ham.find((g) => g.grup === 'Çubuk (dolu)' && g.D === 25), c28 = S.ham.find((g) => g.D === 28);
  near(c.miktar, (200 + 6 + 3) / 1000, 1e-12); near(c.kg, Math.PI * 25 * 25 / 4 / 1000 * ST * 0.209, 1e-9);
  near(c28.miktar, (50 + 6 + 3) / 1000, 1e-12);   // Ø20 + 6 = 26 → Ø28
  assert.ok(/3000 mm boy/.test(c.not));
});
t('Blok ölçüsü paylı, profil boyları, hazır parçalar koda göre toplanır, hacimsiz parça atlanır', () => {
  const S = satinAlma({ parcalar, profiller, kalemler }, { adet: 3, pay: 3 });
  const b = S.ham.find((g) => g.grup === 'Blok / plaka parçası'); assert.equal(b.olcu, '106 × 56 × 46 mm'); assert.equal(b.miktar, 3); near(b.kg, 3 * 2.7 * 106 * 56 * 46 / 1e6, 1e-9);
  const p = S.ham.find((g) => g.grup === 'Profil'); assert.equal(p.miktar, 3);
  const r = S.hazir.find((g) => g.kod === '6204-2RS'); assert.equal(r.adet, 12); assert.equal(r.tutar, 1200);
  assert.equal(S.fiyatsiz, 1); assert.equal(S.hazirTutar, 1200); assert.deepEqual(S.atlanan, ['Montaj yardımcı: hacmi yok']);
  assert.equal(S.ham[0].grup, 'Sac');
});
t('CSV, PDF satırları ve ayar temizleme', () => {
  const S = satinAlma({ parcalar, profiller, kalemler }, { adet: 1 });
  const csv = satinCSV(S); assert.ok(csv.startsWith('﻿')); assert.ok(/HAZIR PARÇALAR/.test(csv)); assert.ok(/6204-2RS;X;4;100;400/.test(csv));
  assert.ok(satinRapor(S, 'Makine').some((l) => /SATIN ALMA LİSTESİ/.test(l)));
  assert.deepEqual(satinSanitize({ adet: -3, plaka: 'x', testere: 50, stokBoy: 10 }), { adet: 1, plaka: '1000x2000', testere: 3, stokBoy: 3000 });
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
