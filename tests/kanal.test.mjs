// Çalıştır: node tests/kanal.test.mjs — kanal / slot açma (uzun delik, kör kanal, kama kanalları)
import assert from 'node:assert/strict';
import { kanalOlcu, milKama, gobekKama, silindirIzdusum, FREZELER } from '../kanal.js';
import { ustaGozu } from '../ustagozu.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Uzun delik: genişlik ISO 273 geçiş deliği, boy = ayar + genişlik, uçlar tam yuvarlak, boydan boya', () => {
  const k = kanalOlcu({ tur: 'uzun', vida: 'M8', seri: 'orta', ayar: 20 });
  assert.equal(k.B, 9); assert.equal(k.L, 29); assert.equal(k.rv, 4.5); assert.equal(k.boydan, true);
  assert.equal(kanalOlcu({ tur: 'uzun', vida: 'M6', seri: 'ince', ayar: 10 }).B, 6.4);
  assert.ok(kanalOlcu({ tur: 'uzun', vida: 'M8', ayar: 0 }).hata);
});
t('Kör kanal: yuvarlak / köşeli uç, standart dışı genişlik ve derinlik uyarısı', () => {
  const y = kanalOlcu({ tur: 'kanal', gen: 10, boy: 40, der: 5 });
  assert.equal(y.rv, 5); assert.equal(y.warn.length, 0); assert.equal(y.boydan, false);
  assert.match(kanalOlcu({ tur: 'kanal', gen: 11, boy: 40, der: 5 }).warn[0], /12 mm yap|10 mm yap/);
  const k = kanalOlcu({ tur: 'kanal', gen: 20, boy: 60, der: 8, uc: 'koseli', freze: 8 });
  assert.equal(k.rv, 4); assert.equal(k.warn.length, 0);
  assert.ok(kanalOlcu({ tur: 'kanal', gen: 6, boy: 40, der: 30 }).warn.some((w) => /uzun boyunlu/.test(w)));
  assert.ok(kanalOlcu({ tur: 'kanal', gen: 10, boy: 5, der: 3 }).hata);
  assert.ok(FREZELER.includes(10));
});
t('Kama kanalları DIN 6885-1: mil (b, t1) ve göbek (b, t2)', () => {
  assert.deepEqual(milKama(25), { b: 8, h: 7, t1: 4 }); assert.deepEqual(milKama(40), { b: 12, h: 8, t1: 5 });
  assert.deepEqual(gobekKama(25), { b: 8, t2: 3.3 }); assert.deepEqual(gobekKama(40), { b: 12, t2: 3.3 });
  const m = kanalOlcu({ tur: 'kama-mil', d: 30, boy: 0 });
  assert.equal(m.B, 8); assert.equal(m.H, 4); assert.equal(m.L, 46); assert.equal(m.rv, 4);   // boy 1,5 × 30 → 45 → 46 (çift)
  const g = kanalOlcu({ tur: 'kama-gobek', d: 30 });
  assert.equal(g.B, 8); near(g.H, 15 + 3.3, 1e-9); assert.equal(g.rv, 0); assert.equal(g.boydan, true);
  assert.ok(kanalOlcu({ tur: 'kama-mil', d: 200 }).hata);
});
t('Silindir izdüşümü: yüzeydeki nokta, eksen boyunca konum ve dışa yön', () => {
  const c = { o: [0, 0, 0], a: [0, 1, 0], d: 30, h: 100 };
  const iz = silindirIzdusum(c, [15, 40, 0]); assert.equal(iz.yuzeyde, true); near(iz.t, 40, 1e-12); assert.deepEqual(iz.yon, [1, 0, 0]);
  assert.equal(silindirIzdusum(c, [10, 40, 0]).yuzeyde, false); assert.equal(silindirIzdusum(c, [15, 120, 0]).yuzeyde, false);
});
t('Usta gözü: göbek kama kanalının köşeleri uyarı vermez, kör kanalın yuvarlak ucu da', () => {
  const kutu = (a, b, c, d, e, f) => ({ min: [a, b, c], max: [d, e, f] });
  const G = [{ id: 1, ad: 'Göbek', tip: 'box', aabb: kutu(0, 0, 0, 80, 40, 80), malzeme: 'metal', dik: true }];
  const kes = (o) => ({ id: 2, ad: 'Kanal', tip: 'box', dik: true, r: 0, rv: 0, d: 0, yEksen: 1, fit: '', klavuz: false, kanal: '', ...o });
  assert.equal(ustaGozu({ govdeler: G, kesiciler: [kes({ aabb: kutu(30, -1, 36, 58, 41, 44), kanal: 'kama-gobek' })] }).issues.length, 0);
  assert.equal(ustaGozu({ govdeler: G, kesiciler: [kes({ aabb: kutu(20, 35, 35, 60, 41, 45), rv: 5 })] }).issues.filter((x) => x.kural === 'kose').length, 0);
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
