// Çalıştır: node tests/meka-hareket.test.mjs
// "Hareketi anlat": atölye dilindeki hareket cümlesinin çözümlenmesi, zaman planı, aday mekanizmaların uygulamanın
// kendi hesap motorlarıyla boyutlandırılması, kurallı puan ve 3B taslak tarifi.
import assert from 'node:assert/strict';
import { cozumle, plan, oner, taslak, hareketRapor } from '../meka/hareket.js';
import { hareketSanitize } from '../meka/hareket-ui.js';
import { kamHesap } from '../meka/kam.js';
import { krankHesap } from '../meka/krank.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

t('Çözümleme: strok, hız, bekleme, kuvvet, kütle, düşey, ayarlanabilir', () => {
  let s = cozumle('40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet');
  assert.deepEqual([s.tip, s.H, s.n, s.tUst, s.tAlt, s.beklemeVar], ['dogrusal', 40, 60, 0.5, null, true]);
  s = cozumle('5 kg kutuyu 30 cm kaldır, saatte 600 kez');
  assert.deepEqual([s.H, s.m, s.n, s.dikey], [300, 5, 10, true]);
  s = cozumle('120 mm it, 0,8 kN ile bas, 1 sn tut, 20 çevrim/dk, strok ayarlanabilir olsun');
  assert.deepEqual([s.H, s.F, s.tUst, s.n, s.esnek], [120, 800, 1, 20, true]);
  s = cozumle('50 mm ilerle, geri gel, 300 ms bekle, her 2 saniyede bir');
  assert.deepEqual([s.H, s.tUst, s.tAlt, s.n], [50, null, 0.3, 30]);
  s = cozumle('80 mm it 2 sn bekle geri dön 1 sn bekle dakikada 12');
  assert.deepEqual([s.tUst, s.tAlt, s.n], [2, 1, 12]);
  s = cozumle('Tablayı 90 derece döndür, her durakta 2 sn bekle, dakikada 15 adet, tabla çapı 400 mm');
  assert.deepEqual([s.tip, s.aci, s.tUst, s.n, s.Dt, s.H], ['doner', 90, 2, 15, 400, null]);
  s = cozumle('20 kg yükü 2 sn çevrim süresi 1,5 m taşı');
  assert.deepEqual([s.m, s.H, s.n], [20, 1500, 30]);
  assert.deepEqual(cozumle('bir şey yap').eksik, ['strok (ör. 40 mm)', 'hız (ör. dakikada 60 adet)']);
});

t('Zaman planı: süreler çevrime eşit; sığmayan bekleme açık hatayla reddedilir', () => {
  const p = plan(cozumle('40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet'));
  assert.ok(yakin(p.T, 1) && yakin(p.tUst + p.tAlt + p.tIt + p.tGeri, 1) && yakin(p.tAlt, 0.15) && yakin(p.tIt, p.tGeri));
  assert.match(plan(cozumle('40 mm it, 2 sn bekle, dakikada 60 adet')).hata, /sığmıyor/);
  assert.match(plan({ tip: 'dogrusal', H: 0, n: 10, F: 0, m: 0 }).hata, /Strok/);
  const d = plan(cozumle('90 derece döndür, 3 sn bekle, dakikada 10'));
  assert.ok(yakin(d.T, 6) && yakin(d.tUst, 3) && yakin(d.tHar, 3));
});

t('Eksantrik: zaman planı açılara doğru çevrilir; disk uygulamanın kam hesabından geçer', () => {
  const o = oner(cozumle('40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet'));
  const k = o.adaylar.find((a) => a.id === 'kam');
  assert.ok(k.uygun);
  assert.deepEqual(k.aktar.deger.plan, [[0, 0], [54, 0], [117, 40], [297, 40], [360, 0]]);
  const r = kamHesap(k.aktar.deger);
  assert.ok(!r.hata && r.uygun && yakin(r.smax, 40));
  assert.ok(o.en.id === 'kam', 'bekleme + yüksek hız + ayar yok → eksantrik önerilir');
});

t('Krank: strok tam tutar; bekleme istenirse puanı düşer ve gerekçesi yazar', () => {
  const o = oner(cozumle('80 mm it, dakikada 90, 4 kg'));
  const k = o.adaylar.find((a) => a.id === 'krank');
  const r = krankHesap(k.aktar.deger);
  assert.ok(yakin(r.H, 80, 1e-6), 'strok ' + r.H);
  assert.ok(o.en.id === 'krank' || o.en.id === 'kam');
  const o2 = oner(cozumle('80 mm it, 1 sn bekle, dakikada 20, 4 kg'));
  const k2 = o2.adaylar.find((a) => a.id === 'krank');
  assert.ok(k2.beklemeYok && k2.neden.some((x) => /gerçek bekleme yok/.test(x)) && k2.puan < o2.adaylar[0].puan);
});

t('Pnömatik: en küçük uygun standart silindir; aşırı hız / sıklık ve karşılanamayan kuvvet', () => {
  let a = oner(cozumle('120 mm it, 800 N ile bas, 1 sn tut, dakikada 20')).adaylar.find((x) => x.id === 'pno');
  assert.ok(a.uygun && a.hesap.D === 50, 'Ø' + a.hesap.D);
  a = oner(cozumle('40 mm it, dakikada 200')).adaylar.find((x) => x.id === 'pno');
  assert.ok(!a.uygun && /çok sık/.test(a.hata));
  a = oner(cozumle('100 mm it, 20 kN ile bas, dakikada 5')).adaylar.find((x) => x.id === 'pno');
  assert.ok(!a.uygun && /karşılanamıyor/.test(a.hata));
});

t('Ayarlanabilir strok istenince servo + vida önerilir; vida devri kritik sınırın altında', () => {
  const o = oner(cozumle('120 mm it, 800 N ile bas, 1 sn tut, dakikada 20 çevrim, strok ayarlanabilir olsun'));
  assert.equal(o.en.id, 'servo');
  assert.ok(o.en.hesap.Trms > 0 && o.en.hesap.Tpk >= o.en.hesap.Trms);
});

t('Döner: 90° Malta haçı (4 yuva); 75° Malta olmaz, servo tabla kalır; bekleme Malta oranını aşarsa elenir', () => {
  let o = oner(cozumle('90 derece döndür, 2 sn bekle, dakikada 15'));
  const m = o.adaylar.find((a) => a.id === 'malta');
  assert.ok(m.uygun && m.hesap.z === 4 && o.en.id === 'malta');
  o = oner(cozumle('75 derece döndür, dakikada 10'));
  assert.ok(!o.adaylar.find((a) => a.id === 'malta').uygun && o.en.id === 'tabla');
  o = oner(cozumle('90 derece döndür, 3,5 sn bekle, dakikada 15'));
  assert.match(o.adaylar.find((a) => a.id === 'malta').hata, /Malta haçının verdiği/);
});

t('3B taslak: her uygun aday için tarif; ana parça standart parça sayılmaz; kanal oyuk olarak açılır', () => {
  for (const q of ['40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet', '120 mm it, 800 N ile bas, 1 sn tut, dakikada 20', '90 derece döndür, 2 sn bekle, dakikada 15']) {
    const o = oner(cozumle(q));
    for (const a of o.adaylar.filter((x) => x.uygun)) {
      const tr = taslak(a, o.s);
      assert.ok(tr && tr.parcalar.length >= 3, a.id);
      assert.equal(tr.std, null);
      assert.ok(!tr.parcalar[0].yardimci && tr.parcalar.slice(1).every((p) => p.yardimci));
      for (const p of tr.parcalar) assert.ok(p.pts.length >= 3 && p.h > 0 && p.pts.every((v) => Number.isFinite(v[0]) && Number.isFinite(v[1])), a.id + ' ' + p.ad);
    }
  }
  const k = oner(cozumle('40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet')).adaylar.find((a) => a.id === 'kam');
  const kanal = taslak(k, cozumle('40 mm')).parcalar.find((p) => /kanal$/.test(p.ad));
  assert.ok(kanal.op === 'sub' && kanal.more.length === 1);
});

t('Kayıt temizliği ve rapor', () => {
  assert.deepEqual(hareketSanitize(null), { metin: '', s: null });
  const z = hareketSanitize({ metin: 'x'.repeat(900), s: { tip: 'kötü', H: '40', n: 'abc', F: null, dikey: 1 } });
  assert.equal(z.metin.length, 500); assert.equal(z.s.tip, 'dogrusal'); assert.equal(z.s.H, 40); assert.equal(z.s.n, null); assert.equal(z.s.F, 0); assert.equal(z.s.dikey, true);
  const L = hareketRapor(oner(cozumle('40 mm it, dakikada 30')), '40 mm it');
  assert.ok(L[0].startsWith('HAREKETİ ANLAT') && L.some((x) => /Puanlar genel mühendislik/.test(x)));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
