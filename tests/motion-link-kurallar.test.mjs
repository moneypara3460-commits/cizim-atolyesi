// Çalıştır: node tests/motion-link-kurallar.test.mjs
// MOTION LINK — mühendislik sonuçlarından olay üretimi ve dişli eşleşme uyumu (gerçek hesap motorlarıyla).
import assert from 'node:assert/strict';
import { disliUyumu, mfgOlaylari, mekanizmaCarpismaOlayi, cam5Olaylari, toleransOlayi, mekaOlayi, camSimBittiOlayi } from '../motion-link/kurallar.js';
import { tolHesap } from '../meka/tolerans.js';
import { KURALLAR } from '../motion-link/haptik.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const D = (o) => ({ gear: true, gt: 'duz', gm: 2, gz: 20, ...o });
const hatalar = (K) => K.filter((k) => k.duzey === 'hata').map((k) => k.metin).join(' | ');

t('Dişli: aynı modüllü düz dişliler uyumlu, farklı modül hata', () => {
  assert.deepEqual(disliUyumu(D(), D({ gz: 40 }), { t: 'gear', z1: 20, z2: 40 }), []);
  assert.match(hatalar(disliUyumu(D({ gm: 2 }), D({ gm: 2.5 }), { t: 'gear' })), /Modüller farklı \(m 2 \/ m 2,5\)/);
});
t('Dişli: tür uyumsuzluğu (düz–helis, düz–konik, vida–vida, kremayer–kremayer, zincir–düz)', () => {
  assert.match(hatalar(disliUyumu(D(), D({ gt: 'helis', gbeta: 15 }))), /kavramaz/);
  assert.match(hatalar(disliUyumu(D(), D({ gt: 'konik', gz2: 20 }))), /kavramaz/);
  assert.match(hatalar(disliUyumu(D({ gt: 'vida' }), D({ gt: 'vida' }))), /kavramaz/);
  assert.match(hatalar(disliUyumu(D({ gt: 'kremayer' }), D({ gt: 'kremayer' }))), /kavramaz/);
  assert.match(hatalar(disliUyumu(D({ gt: 'zincir' }), D())), /Zincir dişlisi/);
  assert.deepEqual(disliUyumu(D({ gt: 'vida' }), D({ gz: 30 })), [], 'sonsuz vida + karşılık dişli (aynı modül)');
  assert.deepEqual(disliUyumu(D({ gt: 'kremayer' }), D()), [], 'kremayer + pinyon');
});
t('Dişli: helis açısı ve yönü (dış çift zıt, iç çift aynı yön)', () => {
  assert.deepEqual(disliUyumu(D({ gt: 'helis', gbeta: 15 }), D({ gt: 'helis', gbeta: -15 }), { t: 'gear' }), []);
  assert.match(hatalar(disliUyumu(D({ gt: 'helis', gbeta: 15 }), D({ gt: 'helis', gbeta: 15 }), { t: 'gear' })), /zıt/);
  assert.match(hatalar(disliUyumu(D({ gt: 'helis', gbeta: 15 }), D({ gt: 'helis', gbeta: -20 }))), /Helis açıları farklı/);
  assert.deepEqual(disliUyumu(D({ gt: 'helis', gbeta: 15 }), D({ gt: 'helis', gbeta: 15 }), { t: 'igear' }), []);
  assert.match(hatalar(disliUyumu(D({ gt: 'helis', gbeta: 15 }), D({ gt: 'helis', gbeta: -15 }), { t: 'igear' })), /aynı olmalı/);
});
t('Dişli: konik eşler birbirine göre çizilmeli; zincir numarası aynı olmalı', () => {
  assert.deepEqual(disliUyumu(D({ gt: 'konik', gz: 20, gz2: 40 }), D({ gt: 'konik', gz: 40, gz2: 20 })), []);
  assert.match(hatalar(disliUyumu(D({ gt: 'konik', gz: 20, gz2: 30 }), D({ gt: 'konik', gz: 40, gz2: 20 }))), /Koni açıları/);
  assert.deepEqual(disliUyumu(D({ gt: 'zincir', zn: '08B' }), D({ gt: 'zincir', zn: '08B' })), []);
  assert.match(hatalar(disliUyumu(D({ gt: 'zincir', zn: '08B' }), D({ gt: 'zincir', zn: '10B' }))), /Zincir numaraları farklı/);
});
t('Dişli: bağıntıdaki diş sayıları / modül çizimle uyuşmazsa uyarı; dişli olmayan parçada sessiz', () => {
  const K = disliUyumu(D({ gz: 20 }), D({ gz: 40 }), { t: 'gear', z1: 18, z2: 40 });
  assert.equal(K.length, 1); assert.equal(K[0].duzey, 'uyari'); assert.match(K[0].metin, /sürücü 18 diş/);
  assert.equal(disliUyumu(D({ gt: 'kremayer', gm: 2 }), D({ gm: 2 }), { t: 'rack', m: 3 })[0].duzey, 'uyari');
  assert.deepEqual(disliUyumu({ type: 'box' }, D()), []);
});
t('Üretilebilirlik bulguları: yalnız kritik Çakışma / Montaj / Ölçü olay olur', () => {
  assert.deepEqual(mfgOlaylari(null), []);
  assert.deepEqual(mfgOlaylari({ issues: [{ sev: 'warn', cat: 'Çakışma', title: 'a' }, { sev: 'crit', cat: 'Kaynak', title: 'b' }] }), []);
  const O = mfgOlaylari({ issues: [{ sev: 'crit', cat: 'Ölçü', title: 'Eksik ölçü', parts: [3] }, { sev: 'crit', cat: 'Çakışma', title: 'İç içe', parts: [1, 2] }] });
  assert.deepEqual(O.map((o) => o.tur), ['carpisma', 'olcu_ihlali']);
  assert.equal(O[0].veri.adet, 1);
  const O2 = mfgOlaylari({ issues: [{ sev: 'crit', cat: 'Çakışma', title: 'İç içe', parts: [1, 2] }] });
  assert.equal(O2[0].veri.anahtar, O[0].veri.anahtar, 'aynı bulgu aynı anahtar (tekrar bildirilmez)');
});
t('Hareketli mekanizma çarpışması, CAM sonuçları', () => {
  assert.equal(mekanizmaCarpismaOlayi({ hits: [], frames: 36 }), null);
  const o = mekanizmaCarpismaOlayi({ hits: [{ a: 'Kol', b: 'Gövde', depth: 0.8, n: 3 }], frames: 36 });
  assert.equal(o.tur, 'carpisma'); assert.equal(o.veri.a, 'Kol');
  assert.deepEqual(cam5Olaylari({ coll: { safe: true }, sim: { gougeVol: 0 } }).map((x) => x.tur), ['cam_hesap_bitti']);
  assert.deepEqual(cam5Olaylari({ coll: { safe: false, n: 3, groups: { tutucu: 3 } }, sim: { gougeVol: 0 } }).map((x) => x.tur), ['cam_carpisma', 'cam_hesap_bitti']);
  assert.equal(camSimBittiOlayi('flanş').tur, 'cam_sim_bitti');
});
t('Tolerans zinciri: gerçek tolHesap sonucu taşıyorsa olay, uygunsa yok', () => {
  const zincir = (ust) => ({ halkalar: [{ ad: 'Gövde', N: 50, sinif: 'elle', u: 0.1, l: -0.1, s: 1 }, { ad: 'Mil', N: 49, sinif: 'elle', u: 0.1, l: -0.1, s: -1 }], alt: 0.5, ust });
  const g1 = zincir(1.5), r1 = tolHesap(g1);
  assert.equal(r1.hata, undefined, String(r1.hata)); assert.equal(r1.uygun, true);
  assert.equal(toleransOlayi(r1, r1.g), null);
  const g2 = zincir(1.1), r2 = tolHesap(g2);   // en kötü durum 0,8–1,2 mm, istenen 0,5–1,1 mm: taşar (istatistikte %1,7)
  assert.ok(Math.abs(r2.wcMax - 1.2) < 1e-9);
  const o = toleransOlayi(r2, r2.g); assert.equal(o.tur, 'tolerans_ihlali'); assert.equal(o.veri.kesin, !r2.uygun);
  const r3 = tolHesap(zincir(1.0));   // istenen 0,5–1,0: montajların yarısı dışarıda → hesap "düzeltilmeli"
  assert.equal(r3.uygun, false); assert.equal(toleransOlayi(r3, r3.g).veri.kesin, true);
  assert.equal(toleransOlayi(tolHesap({ ...g2, alt: 0, ust: 0 }), { alt: 0, ust: 0 }), null, 'istenen aralık yoksa olay yok');
});
t('Mekatronik kart: hata düzeyli başarısız kontrol olay olur; dişli kartları dişli uyarısı', () => {
  assert.equal(mekaOlayi('vida', { kontroller: [{ ok: true, duzey: 'tamam' }, { ok: false, duzey: 'uyari', metin: 'x' }] }), null);
  assert.equal(mekaOlayi('vida', { hata: 'Eksik giriş' }), null);
  const a = mekaOlayi('vida', { kontroller: [{ ok: false, duzey: 'hata', metin: 'Kritik devir aşıldı' }] });
  assert.equal(a.tur, 'meka_hesap_hata'); assert.equal(a.veri.ilk, 'Kritik devir aşıldı');
  assert.equal(mekaOlayi('reduktor', { kontroller: [{ ok: false, duzey: 'hata', metin: 'Tork kapasitesi yetersiz' }] }).tur, 'disli_uyumsuz');
});
t('Her olay türünün saat kuralı var; kısa metinler anlaşmasız MTU\'ya (9 karakter) sığar', () => {
  for (const tur of ['carpisma', 'cam_carpisma', 'montaj_hatasi', 'olcu_ihlali', 'tolerans_ihlali', 'disli_uyumsuz', 'meka_hesap_hata', 'cam_sim_bitti', 'cam_hesap_bitti', 'proje_kaydedildi', 'ai_yanit', 'ai_oneri']) {
    assert.ok(KURALLAR[tur], tur); assert.ok(KURALLAR[tur].kisa.length <= 9, tur + ' kısa metni 9 karakteri aşıyor');
    assert.match(KURALLAR[tur].kisa, /^[ -~]+$/, 'yalnız ASCII');
  }
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
