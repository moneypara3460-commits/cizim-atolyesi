// Çalıştır: node tests/ustagozu.test.mjs — Usta gözü (talaşlı imalat çizim hataları)
import assert from 'node:assert/strict';
import { ustaGozu } from '../ustagozu.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const kutu = (x0, y0, z0, x1, y1, z1) => ({ min: [x0, y0, z0], max: [x1, y1, z1] });
const BLOK = { id: 1, ad: 'Blok', tip: 'box', aabb: kutu(0, 0, 0, 100, 30, 80), malzeme: 'metal', dik: true };
const cep = (o) => ({ id: 2, ad: 'Cep', tip: 'box', dik: true, r: 0, rv: 0, d: 0, yEksen: 1, fit: '', klavuz: false, ...o });
const kural = (R, k) => R.issues.filter((x) => x.kural === k);

t('Üstten açık kapalı cep: 4 keskin iç köşe, R = derinlik/3, tek tuşla düzeltme önerisi', () => {
  const R = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 18, 20, 60, 31, 50) })] });   // 12 mm derin, 30 mm dar
  const k = kural(R, 'kose'); assert.equal(k.length, 1); assert.equal(k[0].sev, 'crit'); assert.match(k[0].title, /4 köşe/);
  assert.deepEqual(k[0].duzelt, { tur: 'rv', id: 2, deger: 4, metin: 'Köşeleri R4 yap' });   // 12/3 = 4
  assert.match(k[0].etki, /erozyon/);
  // köşe yarıçapı verilince uyarı kalkar; tüm kenar yuvarlaması da sayılır
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 18, 20, 60, 31, 50), rv: 4 })] }), 'kose').length, 0);
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 18, 20, 60, 31, 50), r: 2 })] }), 'kose').length, 0);
  // sığ cepte en az 1 mm
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 28, 20, 60, 31, 50) })] }), 'kose')[0].duzelt.deger, 1);
});
t('Kenara açık yuva: duvarı olmayan tarafta köşe yok; boydan boya pencerede köşe sayısı', () => {
  const R = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(-1, 20, 30, 40, 31, 50) })] });   // X−'ya açık
  assert.match(kural(R, 'kose')[0].title, /2 köşe/);
  const P = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(-1, 20, -1, 40, 31, 81) })] });   // X− ve Z iki yana açık basamak
  assert.equal(kural(P, 'kose').length, 0);
});
t('Dar ve derin cep: oran > 4 uyarı, > 6 kritik; 1 mm altı yuva kritik', () => {
  const B = { ...BLOK, aabb: kutu(0, 0, 0, 100, 60, 80) };
  const w = kural(ustaGozu({ govdeler: [B], kesiciler: [cep({ aabb: kutu(20, 35, 20, 25, 61, 60), rv: 2 })] }), 'derin-cep');   // 5 geniş, 25 derin → 5
  assert.equal(w.length, 1); assert.equal(w[0].sev, 'warn'); assert.match(w[0].fix, /en çok 20 mm/);
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [cep({ aabb: kutu(20, 20, 20, 25, 61, 60), rv: 2 })] }), 'derin-cep')[0].sev, 'crit');   // 40/5 = 8
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [cep({ aabb: kutu(20, 55, 20, 20.8, 61, 60), rv: 0.3 })] }), 'dar')[0].sev, 'crit');
  // köşe yarıçapı dar cepte genişliğe göre sınırlanır
  const k = kural(ustaGozu({ govdeler: [B], kesiciler: [cep({ aabb: kutu(20, 20, 20, 26, 61, 60) })] }), 'kose')[0];
  assert.equal(k.duzelt.deger, 2.5);
});
t('Delik: derinlik / çap > 10 uyarı, > 5 öneri, Ø1 altı uyarı, kılavuz boyu', () => {
  const B = { ...BLOK, aabb: kutu(0, 0, 0, 100, 60, 80) };
  const del = (o) => ({ id: 3, ad: 'Delik', tip: 'cylinder', dik: true, r: 0, rv: 0, yEksen: 1, fit: '', klavuz: false, ...o });
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [del({ d: 4, aabb: kutu(48, 10, 38, 52, 61, 42) })] }), 'derin-delik')[0].sev, 'warn');   // 50/4
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [del({ d: 4, aabb: kutu(48, 35, 38, 52, 61, 42) })] }), 'derin-delik')[0].sev, 'tip');    // 25/4
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [del({ d: 8, aabb: kutu(46, 40, 36, 54, 61, 44) })] }), 'derin-delik').length, 0);
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [del({ d: 0.8, aabb: kutu(49.6, 58, 39.6, 50.4, 61, 40.4) })] }), 'mikro-delik').length, 1);
  assert.equal(kural(ustaGozu({ govdeler: [B], kesiciler: [del({ d: 6, klavuz: true, aabb: kutu(47, 30, 37, 53, 61, 43) })] }), 'dis-boyu').length, 1);
});
t('İnce duvar ve taban, iki oyuk arası duvar, kapalı iç boşluk, döndürülmüş oyuk kapsamda', () => {
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(0.3, 20, 20, 30, 31, 50), rv: 4 })] }), 'ince-duvar')[0].sev, 'crit');
  const tb = kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 0.6, 20, 60, 31, 50), rv: 4 })] }), 'ince-duvar')[0];
  assert.match(tb.title, /taban/); assert.equal(tb.sev, 'warn');
  assert.equal(kural(ustaGozu({ govdeler: [{ ...BLOK, malzeme: 'plastic' }], kesiciler: [cep({ aabb: kutu(1.2, 20, 20, 30, 31, 50), rv: 4 })] }), 'ince-duvar').length, 1);
  const iki = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(10, 20, 20, 40, 31, 50), rv: 4 }), cep({ id: 4, ad: 'Cep 2', aabb: kutu(40.5, 20, 20, 70, 31, 50), rv: 4 })] });
  assert.equal(kural(iki, 'ara-duvar').length, 1);
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 10, 20, 60, 20, 50) })] }), 'kapali')[0].sev, 'crit');
  const d = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ dik: false, aabb: kutu(20, 18, 20, 60, 31, 50) })] });
  assert.equal(d.issues.length, 0); assert.equal(d.coverage[0].status, 'partial');
});
t('Tolerans: ISO 2768-f uyarı, H6 uyarı, geçen mili olmayan H7 öneri', () => {
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [], tol: 'f' }), 'tol-f').length, 1);
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [], tol: 'm' }), 'tol-f').length, 0);
  const del = (o) => ({ id: 5, ad: 'Yatak', tip: 'cylinder', dik: true, r: 0, rv: 0, yEksen: 1, klavuz: false, d: 10, aabb: kutu(45, -1, 35, 55, 31, 45), ...o });
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [del({ fit: 'H6' })] }), 'tol-h6').length, 1);
  assert.equal(kural(ustaGozu({ govdeler: [BLOK], kesiciler: [del({ fit: 'H7' })] }), 'tol-gereksiz').length, 1);
  const pim = { id: 6, ad: 'Pim', tip: 'cylinder', aabb: kutu(45, 10, 35, 55, 40, 45), malzeme: 'metal', dik: true };
  assert.equal(kural(ustaGozu({ govdeler: [BLOK, pim], kesiciler: [del({ fit: 'H7' })] }), 'tol-gereksiz').length, 0);
  const R = ustaGozu({ govdeler: [BLOK], kesiciler: [cep({ aabb: kutu(20, 18, 20, 60, 31, 50) })], tol: 'f' });
  assert.deepEqual(R.say, { crit: 1, warn: 1, tip: 0 });
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
