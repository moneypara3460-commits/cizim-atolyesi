// Çalıştır: node tests/motion-link-baglanti.test.mjs
// MOTION LINK CORE entegrasyonu (simülasyon taşımasıyla, gerçek Bluetooth YOK): kullanıcı izni, uyumluluk, sıralı ve
// korumalı yazma, gelen verinin çözülmesi, batarya, kopunca yeniden bağlanma (geri çekilmeli), elle kesince durma.
// Ayrıca uçtan uca: mühendislik olayı → haptik motor → bağlantı → saate giden BAYTLAR.
import assert from 'node:assert/strict';
import { SaatBaglantisi, GERI_CEKILME, ENCOK_DENEME, AYAR_ANAHTARI, taniMetni } from '../motion-link/baglanti.js';
import { SimTasima } from '../motion-link/tasima-sim.js';
import { HaptikMotor, KURALLAR, ARALIK, ENCOK_DAKIKA } from '../motion-link/haptik.js';
import { mfgOlaylari, mekanizmaCarpismaOlayi } from '../motion-link/kurallar.js';
import { NUS, CELLY_TBEAT } from '../motion-link/suruculer.js';
import { hexe, hexten, coz } from '../motion-link/protokol.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
// sahte saat: zamanlayıcılar elle ilerletilir; her adımda bekleyen söz zincirleri (gerçek setImmediate ile) tamamlanır
const bosalt = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };
function sahteZaman() {
  let simdi = 1_000_000, id = 0; const isler = new Map();
  return {
    simdi: () => simdi,
    zaman: { setTimeout: (f, ms) => { isler.set(++id, { f, at: simdi + ms }); return id; }, clearTimeout: (h) => isler.delete(h) },
    async ilerle(ms) {
      await bosalt();
      const hedef = simdi + ms;
      for (;;) {
        let en = null; for (const [k, v] of isler) if (v.at <= hedef && (!en || v.at < en[1].at)) en = [k, v];
        if (!en) break;
        isler.delete(en[0]); simdi = en[1].at; en[1].f();
        await bosalt();
      }
      simdi = hedef; await bosalt();
    },
    bekleyen: () => isler.size,
  };
}
const depo = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), m }; };
const CIHAZ = { kimlik: 'SIM:00:00:00:00:01', ad: 'T-BEAT (SİMÜLASYON)' };
const kur = (o = {}) => { const Z = sahteZaman(); const S = new SimTasima({ batarya: 87, ...o }); const B = new SaatBaglantisi({ tasima: S, depo: depo(), zaman: Z.zaman, simdi: Z.simdi }); return { Z, S, B }; };

t('Kullanıcı izni olmadan bağlanılmaz; izinle bağlanır, uyumluluk ve MTU kaydedilir', async () => {
  const { S, B } = kur();
  await assert.rejects(B.baglan(CIHAZ), /izni olmadan/);
  assert.equal(S.bagli, false);
  assert.equal(await B.baglan(CIHAZ, { kullanici: true }), true);
  assert.equal(B.durum, 'bagli'); assert.equal(B.mtu, 23); assert.equal(B.uyum.uyumlu, true); assert.equal(B.uyum.batarya, true);
  assert.equal(B.batarya, 87);
  assert.equal(B.mesajKapasitesi, 100, 'FitPro: parçalı yazma, en çok 100 karakter');
});
t('Uyumsuz cihaz (veri servisi yok): bağlantı kapatılır, yazılamaz', async () => {
  const { S, B } = kur();
  S.baglan = async () => { S.bagli = true; return { mtu: 23, ozellikler: { '180f': ['2a19'] } }; };
  assert.equal(await B.baglan(CIHAZ, { kullanici: true }), false);
  assert.equal(B.durum, 'hata'); assert.match(B.hata, /uyumlu değil/); assert.equal(S.bagli, false);
  await assert.rejects(B.titret(), /bağlı değil/);
});
t('Titreşim ve mesaj saate doğrulanmış baytlarla gider (20 baytlık parçalar); saati bul 2,5 sn sonra durdurulur; günlükte görünür', async () => {
  const { Z, S, B } = kur();
  await B.baglan(CIHAZ, { kullanici: true });
  await B.titret(); await B.mesaj('Merhaba');
  assert.deepEqual(S.yazilanlar.map((p) => hexe(p)), ['CD000612010B000101', 'CD000F120112000A0800004D455248414241']);
  assert.ok(S.parcalar.every((p) => p.length <= 20));
  await Z.ilerle(2500);
  assert.equal(hexe(S.yazilanlar[2]), 'CD000612010B000100', 'saati bul ekranı kapatıldı');
  assert.deepEqual(S.etkiler.map((e) => e.tur), ['titresim', 'mesaj', 'bulDurdur']);
  assert.ok(B.gunluk.some((k) => k.yon === 'giden' && k.hex === 'CD 00 06 12 01 0B 00 01 01'));
});
t('Uzun mesaj 20 baytlık parçalara bölünür, saat tarafında birleşir; 100 karakter sınırı', async () => {
  const { S, B } = kur();
  await B.baglan(CIHAZ, { kullanici: true });
  const r = await B.mesaj('Bugün hava nasıl güzel mi canım benim');
  assert.equal(r.metin, 'BUGUN HAVA NASIL GUZEL MI CANIM BENIM'); assert.equal(r.kesildi, false);
  assert.equal(S.yazilanlar.length, 1); assert.equal(S.yazilanlar[0].length, 11 + 37);
  assert.deepEqual(S.parcalar.map((p) => p.length), [20, 20, 8]);
  assert.equal(S.etkiler[0].metin, 'BUGUN HAVA NASIL GUZEL MI CANIM BENIM');
  const r2 = await B.mesaj('x'.repeat(150));
  assert.equal(r2.metin.length, 100); assert.equal(r2.kesildi, true);
});
t('Yazmalar sıralıdır: aynı anda istenen üç gönderim sırayla yazılır', async () => {
  const { S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const sira = []; const yaz = S.yaz.bind(S);
  S.yaz = async (s, o, p) => { sira.push('bas' + hexe(p).slice(10, 12)); await new Promise((r) => setTimeout(r, 5)); await yaz(s, o, p); sira.push('son' + hexe(p).slice(10, 12)); };
  await Promise.all([B.titret(), B.mesaj('A'), B.titret()]);
  assert.deepEqual(sira, ['bas0B', 'son0B', 'bas12', 'son12', 'bas0B', 'son0B']);
});
t('Gelen bildirimler birleştirilip çözülür; çerçeve olayı yayılır', async () => {
  const { S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const gelen = []; B.on('cerceve', (c) => gelen.push(c));
  const p = hexten('CD0006120107000101');
  S.veriGonder(p.slice(0, 4)); S.veriGonder([...p.slice(4), 0xcd, 0x00]);
  assert.equal(gelen.length, 1); assert.equal(gelen[0].cozum.komut, 0x07);
  S.veriGonder([0x06, 0x12, 0x01, 0x0b, 0x00, 0x01, 0x01]);
  assert.equal(gelen.length, 2); assert.equal(gelen[1].cozum.komut, 0x0b);
  assert.ok(B.gunluk.filter((k) => k.yon === 'gelen').length >= 2);
});
t('Kopunca: kopma olayı, geri çekilmeli yeniden bağlanma (1, 2, 4 sn…), bağlanınca deneme sıfırlanır', async () => {
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const kopmalar = []; B.on('kopma', (k) => kopmalar.push(k));
  S.baglanmaHatasi = new Error('menzil dışı');
  S.kopar();
  assert.equal(kopmalar.length, 1); assert.equal(kopmalar[0].elle, false);
  assert.equal(B.durum, 'yeniden');
  await Z.ilerle(GERI_CEKILME[0] - 1); assert.equal(S.bagli, false);
  await Z.ilerle(1); assert.equal(B.durum, 'yeniden', '1. deneme başarısız → yeniden planlandı'); assert.equal(B._deneme, 2);
  await Z.ilerle(GERI_CEKILME[1]);
  assert.equal(B.durum, 'bagli'); assert.equal(S.bagli, true); assert.equal(B._deneme, 0);
});
t('En çok deneme sonrası vazgeçer; elle kesince yeniden bağlanmaz', async () => {
  let { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  S.baglan = async () => { throw new Error('yok'); };
  S.kopar();
  for (let i = 0; i < ENCOK_DENEME + 2; i++) await Z.ilerle(60000);
  assert.equal(B.durum, 'hata'); assert.match(B.hata, /yeniden bağlanılamadı/i);
  ({ Z, S, B } = kur()); await B.baglan(CIHAZ, { kullanici: true });
  await B.kes(); assert.equal(B.durum, 'kapali'); assert.equal(S.bagli, false);
  await Z.ilerle(120000); assert.equal(S.bagli, false);
});
t('Yeniden bağlanma ayarı kapalıysa kopunca kapalı kalır', async () => {
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  B.ayarla({ yenidenBaglan: false });
  S.kopar(); assert.equal(B.durum, 'kapali'); await Z.ilerle(60000); assert.equal(S.bagli, false);
});
t('Açılışta bağlanma yalnız kullanıcı açtıysa ve daha önce onaylanan cihaza; web\'de hiç', async () => {
  const Z = sahteZaman(), D = depo();
  let S = new SimTasima(), B = new SaatBaglantisi({ tasima: S, depo: D, zaman: Z.zaman, simdi: Z.simdi });
  await B.baglan(CIHAZ, { kullanici: true }); await B.kes();
  S = new SimTasima(); B = new SaatBaglantisi({ tasima: S, depo: D, zaman: Z.zaman, simdi: Z.simdi });
  assert.equal(await B.acilistaBaglan(), false, 'ayar kapalı (varsayılan)');
  B.ayarla({ acilistaBaglan: true });
  S = new SimTasima(); B = new SaatBaglantisi({ tasima: S, depo: D, zaman: Z.zaman, simdi: Z.simdi });
  assert.equal(await B.acilistaBaglan(), true); assert.equal(S.bagli, true);
  await assert.rejects(B.baglan({ kimlik: 'BASKA' }), /izni olmadan/);
  const W = new SimTasima(); W.tur = 'web';
  const B2 = new SaatBaglantisi({ tasima: W, depo: D, zaman: Z.zaman, simdi: Z.simdi });
  assert.equal(await B2.acilistaBaglan(), false); assert.equal(W.bagli, false);
  assert.ok(JSON.parse(D.get(AYAR_ANAHTARI)).cihaz.kimlik === CIHAZ.kimlik);
});
t('Uçtan uca: çarpışma olayı → saati bul, ekran kapanınca "CARPISMA MIL - GOVDE" yazısı; tekrar eden aynı bulgu gönderilmez', async () => {
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  const o = mekanizmaCarpismaOlayi({ hits: [{ a: 'Mil', b: 'Gövde', depth: 1.2, n: 4 }], frames: 36 });
  assert.equal(H.olay(o), 'kuyruk');
  await Z.ilerle(10);
  assert.deepEqual(S.yazilanlar.map((p) => hexe(p)), ['CD000612010B000101']);
  await Z.ilerle(3000);
  assert.deepEqual(S.yazilanlar.map((p) => hexe(p)), ['CD000612010B000101', 'CD000612010B000100', hexe(CELLY_TBEAT.komutlar.mesaj('CARPISMA MIL - GOVDE').paket)]);
  assert.equal(coz(S.yazilanlar[2]).veri.length, 3 + 20);
  assert.equal(H.olay(o), 'tekrar');
  await Z.ilerle(5000); assert.equal(S.yazilanlar.length, 3);
  await Z.ilerle(KURALLAR.carpisma.bekleme);
  assert.equal(H.olay(o), 'kuyruk', 'bekleme bitince aynı bulgu yeniden bildirilir');
});
t('Haptik: bağlı değilken gönderilmez ve sonradan da gönderilmez; kapalı türler gönderilmez', async () => {
  const { Z, S, B } = kur();
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  assert.equal(H.olay({ tur: 'carpisma', veri: { anahtar: 1 } }), 'bagli-degil');
  await B.baglan(CIHAZ, { kullanici: true }); await Z.ilerle(10000);
  assert.equal(S.yazilanlar.length, 0);
  H.ayar.tur.olcu_ihlali.acik = false;
  assert.equal(H.olay({ tur: 'olcu_ihlali', veri: { anahtar: 1 } }), 'kapali');
  H.ayar.acik = false; assert.equal(H.olay({ tur: 'carpisma', veri: { anahtar: 2 } }), 'kapali');
  assert.equal(H.olay({ tur: 'uydurma' }), 'bilinmiyor');
});
t('Haptik: bilgi olayları titretmez (yalnız mesaj); öncelik kritik > uyarı > bilgi; aralık ve dakika sınırı', async () => {
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  H.calisiyor = true;   // ilk gönderimi beklet: kuyruk sırası görülsün
  H.olay({ tur: 'proje_kaydedildi', veri: { anahtar: 'a' } });
  H.olay({ tur: 'tolerans_ihlali', veri: { anahtar: 'b' } });
  H.olay({ tur: 'montaj_hatasi', veri: { anahtar: 'c' } });
  assert.deepEqual(H.kuyruk.map((x) => x.tur), ['montaj_hatasi', 'tolerans_ihlali', 'proje_kaydedildi']);
  H.calisiyor = false; H._isle();
  for (let i = 0; i < 8; i++) await Z.ilerle(ARALIK);
  const metinler = S.yazilanlar.map((p) => coz(p)).map((c) => c.komut === 0x0b ? (c.veri[0] ? 'BUL' : 'DUR') : String.fromCharCode(...c.veri.slice(3)));
  assert.deepEqual(metinler, ['BUL', 'DUR', 'MONTAJ HATASI', 'BUL', 'DUR', 'TOLERANS ZINCIRI TASIYOR', 'KAYDEDILDI']);
  // dakika sınırı
  const { Z: Z2, S: S2, B: B2 } = kur(); await B2.baglan(CIHAZ, { kullanici: true });
  const H2 = new HaptikMotor({ cikis: B2, simdi: Z2.simdi, zaman: Z2.zaman });
  const turler = Object.keys(KURALLAR);
  for (let i = 0; i < 10; i++) { H2.olay({ tur: turler[i % turler.length], veri: { anahtar: i } }); await Z2.ilerle(ARALIK + 1); }
  const say = H2.gecmis.filter((g) => g.sonuc === 'gonderildi').length;
  assert.ok(say <= ENCOK_DAKIKA, 'bir dakikada en çok ' + ENCOK_DAKIKA + ' (gönderilen ' + say + ')');
});
t('Haptik: aynı türün farklı bulguları kısa sürede birleşir; kuyruk taşınca önemsiz olan düşer', async () => {
  const { Z, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  H.calisiyor = true;
  assert.equal(H.olay({ tur: 'carpisma', veri: { anahtar: 1 } }), 'kuyruk');
  assert.equal(H.olay({ tur: 'carpisma', veri: { anahtar: 2 } }), 'birlesti');
  for (const k of ['cam_sim_bitti', 'ai_yanit', 'proje_kaydedildi', 'montaj_hatasi']) H.olay({ tur: k, veri: { anahtar: k } });
  assert.equal(H.kuyruk.length, 4);
  assert.ok(!H.kuyruk.some((x) => x.tur === 'cam_sim_bitti'), 'en eski bilgi olayı düştü');
  assert.equal(H.kuyruk[0].tur, 'carpisma');
});
t('Üretilebilirlik sonucundan olaylar (yalnız kritik) haptik motoru üzerinden saate', async () => {
  const sonuc = { issues: [{ sev: 'crit', cat: 'Çakışma', title: 'Parçalar iç içe', parts: [1, 2] }, { sev: 'warn', cat: 'Çakışma', title: 'x' }, { sev: 'crit', cat: 'Montaj', title: 'Montaj ilişkileri çelişiyor' }] };
  const O = mfgOlaylari(sonuc);
  assert.deepEqual(O.map((o) => o.tur), ['carpisma', 'montaj_hatasi']);
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  O.forEach((o) => H.olay(o)); for (let i = 0; i < 6; i++) await Z.ilerle(ARALIK);
  assert.equal(S.yazilanlar.length, 6, 'iki olay × (bul + durdur + yazı)');
});
t('Kopunca bekleyen uyarılar boşaltılır (yanlış anda gelmesin)', async () => {
  const { Z, S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const H = new HaptikMotor({ cikis: B, simdi: Z.simdi, zaman: Z.zaman });
  B.on('kopma', () => H.bosalt());
  H.calisiyor = true; H.olay({ tur: 'carpisma', veri: { anahtar: 1 } }); H.olay({ tur: 'olcu_ihlali', veri: { anahtar: 1 } });
  B.ayarla({ yenidenBaglan: false }); S.kopar();
  assert.equal(H.kuyruk.length, 0);
});
t('Yazma hedefi her zaman NUS yazma özelliği (firmware servisine istek gitmez)', async () => {
  const { S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const hedefler = []; const yaz = S.yaz.bind(S); S.yaz = async (s, o, p) => { hedefler.push(s + '/' + o); return yaz(s, o, p); };
  await B.titret({ durdurMs: 0 }); await B.mesaj('X'); await B.bildirimAyariGonder();
  assert.ok(hedefler.every((h) => h === NUS.servis + '/' + NUS.yaz));
  assert.equal(hexe(S.yazilanlar[2]), 'CD0011120107000C010101010101010101010101');
});

t('Tanı: özellik bitleri ve abonelik sonucu okunur; yanıtsız yazma ayarı taşımaya iletilir', async () => {
  assert.equal(taniMetni({ rxOzellik: 12, txOzellik: 16, abonelik: 0 }), 'yazma özelliği: yazma+yanıtsız yazma · dinleme özelliği: bildirim · dinleme aboneliği: başarılı');
  assert.match(taniMetni({ rxOzellik: 8, txOzellik: 32, abonelik: 3 }), /gösterge .*HATA 3/);
  assert.match(taniMetni({}), /bilinmiyor.*yanıt gelmedi/);
  const { S, B } = kur(); await B.baglan(CIHAZ, { kullanici: true });
  const sec = []; const yaz = S.yaz.bind(S); S.yaz = async (s, o, p, x) => { sec.push(x && x.yanitsiz); return yaz(s, o, p); };
  await B.titret(); B.ayarla({ yanitsizYaz: true }); await B.titret();
  assert.deepEqual(sec, [false, true]);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
