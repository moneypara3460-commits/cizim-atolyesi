// Çalıştır: node tests/sase-esitle.test.mjs — kullanıcının gerçek şikâyeti: "çizdiğim şasenin alt profili diğer alt
// profile eşit değil". Ön alt kuşak 350 mm'de, sağ yandaki derinlik bağlantısı 150 mm'de, sol yanda o seviyede bağlantı
// yok (kuşak sol dikmenin ortasına değiyor ama ona bağlı değil). AI'nın gördüğü veri bu farkı ölçüyle göstermeli; önerilen
// düzenleme uygulanınca bütün alt kuşaklar aynı yükseklikte olmalı.
import assert from 'node:assert/strict';
import { frameCalc } from '../logic.js';
import { saseAIozeti } from '../muhendis/sase-ozet.js';
import { duzenUygula } from '../scan/ai-duzenle.js';

const kopya = (o) => JSON.parse(JSON.stringify(o));
const SASE = {
  id: 1, type: 'frame', op: 'add', name: 'Şase', fr: 'serbest', pf: 'k40', fd: 600, fb: 'kose', fj: 'butt',
  // 0 sol alt, 1 sol üst, 2 sağ üst, 3 sağ ayakta 150, 4 sağ alt, 5 sol ayakta 350, 6 sağ ayakta 350
  dg: [[-350, 50], [-350, 1050], [400, 1050], [400, 150], [400, 50], [-350, 350], [400, 350]],
  ck: [[0, 1], [1, 2], [2, 6], [6, 3], [3, 4], [5, 6]],
};
const alt = (r) => r.seviyeler.filter((s) => s.y_mm < 600);

const tests = [];
const t = (name, fn) => tests.push([name, fn]);

t('fark ölçüyle görünür: ön alt kuşak 350, sağ derinlik bağlantısı 150 ve 350, solda alt bağlantı yok', () => {
  const r = saseAIozeti(frameCalc(SASE), {}, SASE);
  const s = alt(r);
  assert.deepEqual(s.map((x) => x.y_mm), [150, 350]);
  assert.deepEqual(s[0].on_yataylar, []);
  assert.deepEqual(s[0].derinlik_baglantilari.map((d) => d.taraf), ['sağ']);
  assert.deepEqual(s[1].on_yataylar.map((c) => c.cubuk_index), [5]);
  assert.deepEqual(s[1].derinlik_baglantilari.map((d) => d.taraf), ['sağ']);
  const d5 = r.kaynak_dugumler.find((d) => d.dugum_index === 5);
  assert.equal(d5.derinlik_baglantisi, false);
  assert.equal(d5.ortasina_degdigi_cubuk, 0, 'sol uçtaki düğüm sol dikmenin ortasına değiyor ama bağlı değil');
});

t('3B adları gerçek yükseklikten: 300 mm\'deki kuşak "alt", 1000 mm\'deki "üst" (H frameCalc.h\'den)', () => {
  const r = saseAIozeti(frameCalc(SASE), {}, SASE);
  const ad = (y, rol) => r.uyeler.filter((u) => u.rol === rol && u.baslangic.y === y).map((u) => u.ad);
  assert.deepEqual(ad(300, 'Yatay').sort(), ['arka alt kuşak', 'ön alt kuşak']);
  assert.deepEqual(ad(1000, 'Yatay').sort(), ['arka üst kuşak', 'ön üst kuşak']);
  assert.deepEqual(ad(100, 'Derinlik bağlantısı'), ['sağ alt kuşak (derinlik bağlantısı)']);
});

t('eşitleme önerisi uygulanınca bütün alt kuşaklar 350 mm\'de, iki yanda da derinlik bağlantısı var; düğümler birleşir', () => {
  const once = kopya(SASE);
  const r = duzenUygula([once], { ops: [
    { action: 'frame_move_node', id: 1, node_id: 3, x: 400, y: 350 },   // 150'deki düğüm 350'dekinin üstüne → birleşir
    { action: 'frame_delete_member', id: 1, member_index: 0 },           // sol dikmeyi böl: 0→5→1
    { action: 'frame_add_member', id: 1, start_node: 0, end_node: 5 },
    { action: 'frame_add_member', id: 1, start_node: 5, end_node: 1 },
  ] }, () => 99);
  assert.deepEqual(once, SASE, 'özgün parça değişmez');
  assert.equal(r.degisen, 4); assert.equal(r.atlanan, 0);
  const q = r.parts[0];
  assert.equal(q.dg.length, 6, 'üst üste gelen iki düğüm tek düğüm oldu');
  for (const c of q.ck) assert.ok(c[0] !== c[1] && c[0] < q.dg.length && c[1] < q.dg.length, 'geçerli çubuk ' + JSON.stringify(c));
  const s = alt(saseAIozeti(frameCalc(q), {}, q));
  assert.deepEqual(s.map((x) => x.y_mm), [350], 'tek alt seviye');
  assert.deepEqual(s[0].derinlik_baglantilari.map((d) => d.taraf).sort(), ['sağ', 'sol']);
  assert.equal(s[0].on_yataylar.length, 1);
  const uye = frameCalc(q).members.filter((m) => m.role !== 'Dikme' && Math.max(m.a[1], m.b[1]) < 600);
  assert.equal(uye.length, 4, 'ön, arka, sol ve sağ alt kuşak');
  assert.ok(uye.every((m) => Math.abs(m.a[1] - uye[0].a[1]) < 1e-6 && Math.abs(m.b[1] - uye[0].a[1]) < 1e-6), 'hepsi aynı yükseklikte');
});

t('silme indeksleri özgün çizime göredir (önceki silme sonrakini kaydırmaz); geçersiz işlem atlanır', () => {
  const r = duzenUygula([kopya(SASE)], { ops: [
    { action: 'frame_delete_member', id: 1, member_index: 4 },
    { action: 'frame_delete_member', id: 1, member_index: 5 },
    { action: 'frame_delete_member', id: 1, member_index: 5 },     // aynı çubuk ikinci kez
    { action: 'frame_delete_member', id: 1, member_index: 6 },     // yok
    { action: 'frame_move_node', id: 1, node_id: 7, x: 0, y: 0 },  // yok
    { action: 'frame_add_member', id: 1, start_node: 1, end_node: 2 }, // zaten var
  ] }, () => 99);
  assert.equal(r.degisen, 2); assert.equal(r.atlanan, 4);
  assert.deepEqual(r.parts[0].ck, [[0, 1], [1, 2], [2, 6], [6, 3]]);
});

t('profil anahtarı korunur; kutu / silindir parçalarına şase işlemi uygulanmaz', () => {
  const p = { ...kopya(SASE), ck: [[0, 1, 'k60'], [1, 2], [2, 6], [6, 3], [3, 4], [5, 6]] };
  const r = duzenUygula([p, { id: 2, type: 'box', w: 10, h: 10, l: 10 }], { ops: [
    { action: 'frame_move_node', id: 1, node_id: 3, x: 400, y: 350 },
    { action: 'frame_move_node', id: 2, node_id: 0, x: 1, y: 1 },
  ] }, () => 99);
  assert.deepEqual(r.parts[0].ck[0], [0, 1, 'k60']);
  assert.equal(r.atlanan, 1);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); }
}
console.log(`${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
