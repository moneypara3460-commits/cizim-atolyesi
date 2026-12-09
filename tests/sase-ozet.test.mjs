// Çalıştır: node tests/sase-ozet.test.mjs — AI Mühendis 3B şase özeti ve sayfalama
import assert from 'node:assert/strict';
import { saseAIozeti } from '../muhendis/sase-ozet.js';

const member = (a, b, role, pr = {}) => ({ a, b, role, L: Math.hypot(...b.map((v, i) => v - a[i])), Lc: Math.hypot(...b.map((v, i) => v - a[i])), pr: { name: 'Kutu 40×40×2', kind: 'rect', w: 40, h: 40, t: 2, ...pr } });
const calc = {
  W: 1000, D: 600, H: 800, uyarilar: [],
  members: [
    member([-500, 150, 300], [500, 150, 300], 'Yatay'),
    member([500, 350, -300], [500, 350, 300], 'Yatay'),
  ],
};

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
t('3B koordinatlar, yön, profil ve insanın anlayacağı adlar korunur', () => {
  const r = saseAIozeti(calc, {}, { dg: [[-500, 150], [500, 150]], ck: [[0, 1]], fd: 600 });
  assert.equal(r.uyeler[0].ad, 'ön alt kuşak');
  assert.equal(r.uyeler[1].ad, 'sağ orta kuşak (derinlik yönü)', '350 mm, 800 mm yüksekliğin orta üçte biri');
  assert.deepEqual(r.uyeler[0].baslangic, { x: -500, y: 150, z: 300 });
  assert.deepEqual(r.uyeler[0].bitis, { x: 500, y: 150, z: 300 });
  assert.equal(r.uyeler[0].profil, 'Kutu 40×40×2');
  assert.equal(r.uyeler[1].yon, 'yatay-derinlik');
});
t('3B üyeler ve kaynak çizim düğüm/çubukları 80 öğe ile ayrı ayrı sayfalanır', () => {
  const many = { ...calc, members: Array.from({ length: 85 }, (_, i) => member([0, i, 0], [100, i, 0], 'Yatay')) };
  const source = { dg: Array.from({ length: 85 }, (_, i) => [i, i * 2]), ck: Array.from({ length: 85 }, (_, i) => [i, (i + 1) % 85]), fd: 400 };
  const first = saseAIozeti(many, {}, source);
  assert.equal(first.gosterilen_uye_sayisi, 80);
  assert.equal(first.kalan_uye_sayisi, 5);
  assert.equal(first.gosterilen_kaynak_dugum_sayisi, 80);
  assert.equal(first.kalan_kaynak_dugum_sayisi, 5);
  assert.equal(first.gosterilen_kaynak_cubuk_sayisi, 80);
  assert.equal(first.kalan_kaynak_cubuk_sayisi, 5);
  const next = saseAIozeti(many, { baslangic: 80, kaynak_dugum_baslangic: 80, kaynak_cubuk_baslangic: 80 }, source);
  assert.equal(next.uyeler[0].id, 81);
  assert.equal(next.kaynak_dugumler[0].dugum_index, 80);
  assert.equal(next.kaynak_cubuklar[0].cubuk_index, 80);
  assert.equal(next.kalan_uye_sayisi, 0);
  assert.equal(next.kalan_kaynak_cubuk_sayisi, 0);
});
t('sayfa parametreleri sınırlandırılır; eksik geometri hata döndürür', () => {
  const r = saseAIozeti({ ...calc, members: Array.from({ length: 90 }, (_, i) => member([0, i, 0], [10, i, 0], 'Yatay')) }, { baslangic: -5, adet: 500 });
  assert.equal(r.baslangic, 0);
  assert.equal(r.gosterilen_uye_sayisi, 80);
  assert.equal(r.kalan_uye_sayisi, 10);
  assert.ok(saseAIozeti(null).hata);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\\n', e); }
}
console.log(`${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
