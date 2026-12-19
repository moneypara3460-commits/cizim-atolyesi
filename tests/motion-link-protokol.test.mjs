// Çalıştır: node tests/motion-link-protokol.test.mjs
// MOTION LINK paket protokolü ve yazma koruması. Gerçek CELLY T-BEAT saatinde doğrulanan üç paket BAYTI BAYTINA
// yeniden üretilmeli; doğrulanmamış hiçbir paket (başka komut, başka değer, firmware servisi) gönderilememeli.
import assert from 'node:assert/strict';
import * as P from '../motion-link/protokol.js';
import { CELLY_TBEAT, NUS, FIRMWARE_SERVISI, BATARYA, uuid, surucuBul, uyumKontrol, DURUM, dogrulanmisMi } from '../motion-link/suruculer.js';
import { hedefKontrol, paketKontrol, GuvenlikHatasi } from '../motion-link/guvenlik.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const hata = (f, kod) => assert.throws(f, (e) => e instanceof GuvenlikHatasi && (!kod || e.kod === kod), 'beklenen güvenlik hatası: ' + kod);

t('Doğrulanmış titreşim paketi birebir: CD000612010B000101', () => {
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.titresim()), 'CD000612010B000101');
  assert.equal(P.hexe(P.paketle(P.KOMUT.TITRESIM, [1])), 'CD000612010B000101');
});
t('Doğrulanmış bildirim ayarı paketi birebir', () => {
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.bildirimAyari()), 'CD0011120107000C010101010101010101010101');
});
t('MERHABA mesajı birebir: CD000F120112000A0800004D455248414241', () => {
  const r = CELLY_TBEAT.komutlar.mesaj('MERHABA');
  assert.equal(P.hexe(r.paket), 'CD000F120112000A0800004D455248414241');
  assert.equal(r.metin, 'MERHABA');
  // küçük harf ve Türkçe yazılsa da doğrulanmış biçime (büyük harf ASCII) çevrilir
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.mesaj('merhaba').paket), 'CD000F120112000A0800004D455248414241');
});
t('Sürücüdeki doğrulanmış paket listesi üreticilerle aynı', () => {
  const D = CELLY_TBEAT.dogrulanmisPaketler;
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.titresim()), D.titresim);
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.bildirimAyari()), D.bildirimAyari);
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.mesaj('MERHABA').paket), D.merhaba);
});
t('Çerçeve alanları: uzunluk = 5 + veri, veri uzunluğu iki bayt büyük uçlu', () => {
  const p = P.paketle(0x12, new Array(300).fill(0x41));
  assert.equal(p.length, 3 + 5 + 300); assert.equal((p[1] << 8) | p[2], 305); assert.equal((p[6] << 8) | p[7], 300);
  assert.equal(p[3], 0x12); assert.equal(p[4], 0x01);
  assert.throws(() => P.paketle(256, [])); assert.throws(() => P.paketle(1, [256])); assert.throws(() => P.paketle(1, [1.5]));
});
t('Çözücü: doğrulanmış paketleri çözer, bozukları hata ile döndürür (atmaz)', () => {
  const c = P.coz(P.hexten('CD000F120112000A0800004D455248414241'));
  assert.ok(c.tamam); assert.equal(c.komut, 0x12); assert.equal(c.veri.length, 10);
  assert.equal(P.coz(P.hexten('CD0006')).tamam, false);
  assert.equal(P.coz(P.hexten('AB000612010B000101')).tamam, false);
  assert.equal(P.coz(P.hexten('CD000712010B000101')).tamam, false, 'uzunluk alanı tutmuyor');
  assert.equal(P.coz(P.hexten('CD000612010B000201')).tamam, false, 'veri uzunluğu tutmuyor');
  assert.match(P.aciklama(P.hexten('CD000F120112000A0800004D455248414241')), /Mesaj .*"MERHABA"/);
  assert.match(P.aciklama(P.hexten('CD000612019900010A')), /Bilinmeyen komut 12 0x99/);
  assert.match(P.aciklama(P.hexten('CD00061C010C000101')), /Saat tuşu: ileri/);
});
t('Birleştirici: bölünmüş, yapışık ve çöplü bildirim akışından çerçeve toplar', () => {
  const B = new P.Birlestirici();
  const a = P.hexten('CD000F120112000A0800004D455248414241'), b = P.hexten('CD000612010B000101');
  let r = B.ekle(a.slice(0, 7)); assert.equal(r.cerceveler.length, 0);
  r = B.ekle([...a.slice(7), ...b, 0x00]); assert.equal(r.cerceveler.length, 2); assert.equal(r.cop.length, 1, 'sondaki 00 atıldı');
  assert.equal(P.hexe(r.cerceveler[0]), P.hexe(a)); assert.equal(P.hexe(r.cerceveler[1]), P.hexe(b));
  r = B.ekle([0x11, 0x22, ...b]); assert.equal(r.cerceveler.length, 1); assert.equal(r.cop.length, 2, '11 22 atıldı');
  r = B.ekle([0xcd, 0x00, 0x01, 0xcd, 0x00, 0x06, 0x12, 0x01, 0x0b, 0x00, 0x01, 0x01]); assert.equal(r.cerceveler.length, 1, 'uzunluğu 5ten küçük sahte başlık atlanır');
});
t('Onaltılık ve base64 gidiş-dönüş', () => {
  assert.equal(P.hexe(P.hexten('cd 00:06-12')), 'CD000612');
  assert.throws(() => P.hexten('CD0')); assert.throws(() => P.hexten('ZZ'));
  for (let n = 0; n < 40; n++) { const b = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) & 255); assert.deepEqual(P.base64ten(P.base64e(b)), b); }
  assert.equal(P.base64e(P.hexten('CD000612010B000101')), Buffer.from('CD000612010B000101', 'hex').toString('base64'));
});
t('Metin: Türkçe harf ASCII karşılığına, büyük harfe; bilinmeyen karakter ?', () => {
  const r = P.metinKodla('Çarpışma: mil–gövde ığüşöç');
  assert.equal(r.metin, 'CARPISMA: MIL-GOVDE IGUSOC'); assert.equal(r.ceviri, true);
  assert.equal(P.metinKodla('a☃b').metin, 'A?B'); assert.equal(P.metinKodla('a☃b').bilinmeyen, 1);
  assert.equal(P.metinKodla('istanbul', { buyukHarf: true }).metin, 'ISTANBUL', 'i → I (İ değil)');
  assert.equal(P.metinKodla('Abc', { buyukHarf: false }).metin, 'Abc');
  const k = P.metinKodla('UZUN BIR METIN', { sinir: 9 }); assert.equal(k.metin, 'UZUN BIR'); assert.equal(k.kesildi, true);
});
t('MTU: anlaşmasız MTU 23 → 20 bayt yazma, 9 karakter mesaj; 247 → 233 karakter', () => {
  assert.equal(P.yazmaSiniri(23), 20); assert.equal(P.mesajKapasitesi(23), 9); assert.equal(P.mesajKapasitesi(null), 9);
  assert.equal(P.mesajKapasitesi(247), 247 - 3 - 8 - 3);
  const r = CELLY_TBEAT.komutlar.mesaj('ABCDEFGHIJKLMNOP');
  assert.equal(r.paket.length, 27); assert.equal(r.kesildi, false); assert.ok(!P.tekYazmayaSigar(r.paket, 23), 'parçalı yazılır');
  assert.ok(P.tekYazmayaSigar(CELLY_TBEAT.komutlar.mesaj('MERHABA').paket, 23), 'doğrulanmış MERHABA 18 bayt, 20 sınırına sığar');
});
t('Sürücü: UUID\'ler, yetenek durumları (doğrulanmamış olan çalışıyor gösterilmez)', () => {
  assert.equal(CELLY_TBEAT.servis, '6e400001-b5a3-f393-e0a9-e50e24dcca9d');
  assert.equal(CELLY_TBEAT.yaz, '6e400002-b5a3-f393-e0a9-e50e24dcca9d');
  assert.equal(CELLY_TBEAT.dinle, '6e400003-b5a3-f393-e0a9-e50e24dcca9d');
  assert.equal(uuid('180F'), '0000180f-0000-1000-8000-00805f9b34fb'); assert.equal(BATARYA.ozellik, '00002a19-0000-1000-8000-00805f9b34fb');
  assert.ok(dogrulanmisMi(CELLY_TBEAT, 'titresim')); assert.ok(dogrulanmisMi(CELLY_TBEAT, 'mesaj'));
  assert.equal(CELLY_TBEAT.yetenekler.bildirimAyari.durum, DURUM.ETKI_BELIRSIZ);
  assert.equal(CELLY_TBEAT.yetenekler.hareketSensoru.durum, DURUM.DOGRULANMADI);
  assert.ok(!dogrulanmisMi(CELLY_TBEAT, 'hareketSensoru'));
});
t('Tarama eşleştirme ve bağlantı sonrası uyumluluk kontrolü', () => {
  assert.equal(surucuBul({ ad: 'T-BEAT' }).surucu, CELLY_TBEAT); assert.equal(surucuBul({ ad: 'TrainerBeat 2' }).neden, 'ad');
  assert.equal(surucuBul({ ad: '', kimlik: 'ac:82:51:00:04:43' }).neden, 'adres');
  assert.equal(surucuBul({ ad: 'X', servisler: [NUS.servis.toUpperCase()] }).neden, 'servis');
  assert.equal(surucuBul({ ad: 'Mi Band' }), null);
  let u = uyumKontrol(CELLY_TBEAT, { [NUS.servis]: [NUS.yaz, NUS.dinle], '180f': ['2a19'], [FIRMWARE_SERVISI]: ['5833ff02-9b8b-5191-6142-22a4536ef123'] });
  assert.equal(u.uyumlu, true); assert.equal(u.batarya, true); assert.equal(u.firmwareServisi, true);
  u = uyumKontrol(CELLY_TBEAT, { [NUS.servis]: [NUS.yaz] }); assert.equal(u.uyumlu, false); assert.match(u.eksik.join(), /Bildirim/); assert.equal(u.batarya, false);
  assert.equal(uyumKontrol(CELLY_TBEAT, {}).uyumlu, false);
});
t('Yazma koruması: firmware servisine ve başka özelliklere yazılamaz', () => {
  assert.equal(hedefKontrol(CELLY_TBEAT, NUS.servis, NUS.yaz), true);
  assert.equal(hedefKontrol(CELLY_TBEAT, NUS.servis.toUpperCase(), NUS.yaz.toUpperCase()), true);
  hata(() => hedefKontrol(CELLY_TBEAT, FIRMWARE_SERVISI, '5833ff02-9b8b-5191-6142-22a4536ef123'), 'FIRMWARE');
  hata(() => hedefKontrol(CELLY_TBEAT, FIRMWARE_SERVISI.toUpperCase(), NUS.yaz), 'FIRMWARE');
  hata(() => hedefKontrol(CELLY_TBEAT, NUS.servis, NUS.dinle), 'HEDEF');
  hata(() => hedefKontrol(CELLY_TBEAT, '180f', '2a19'), 'HEDEF');
});
t('Paket koruması: yalnız doğrulanmış biçimler; MTU aşımı reddedilir', () => {
  assert.equal(paketKontrol(CELLY_TBEAT, P.hexten('CD000612010B000101')), 'titresim');
  assert.equal(paketKontrol(CELLY_TBEAT, P.hexten('CD0011120107000C010101010101010101010101')), 'bildirimAyari');
  assert.equal(paketKontrol(CELLY_TBEAT, P.hexten('CD000F120112000A0800004D455248414241')), 'mesaj');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x0b, [0x05])), 'DOGRULANMAMIS');          // başka titreşim değeri
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x07, new Array(12).fill(0))), 'DOGRULANMAMIS');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x30, [1])), 'DOGRULANMAMIS');              // bilinmeyen komut
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x12, [0x01, 0, 0, 0x41])), 'DOGRULANMAMIS'); // başka uygulama türü
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x12, [0x08, 0, 0, 0xc3, 0x87])), 'KARAKTER');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x12, [0x08, 0, 0])), 'BOS');
  hata(() => paketKontrol(CELLY_TBEAT, P.hexten('CD000712010B000101')), 'BOZUK');
  // FitPro: çerçeve 20 baytlık parçalarla yazılır → uzun mesaj MTU 23'te de geçer; 100 karakter sınırı
  const uzun = CELLY_TBEAT.komutlar.mesaj('Bugün hava nasıl güzel mi canım benim');
  assert.equal(paketKontrol(CELLY_TBEAT, uzun.paket, { mtu: 23 }), 'mesaj');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x12, [0x08, 0, 0, ...new Array(101).fill(0x41)])), 'UZUN');
  hata(() => paketKontrol({ ...CELLY_TBEAT, parcaBoyu: 0 }, uzun.paket, { mtu: 23 }), 'MTU');
  assert.equal(paketKontrol(CELLY_TBEAT, P.hexten('CD000612010B000100')), 'bulDurdur');
  hata(() => paketKontrol(CELLY_TBEAT, P.hexten('CD00061C010C000101')), 'DOGRULANMAMIS');   // tuş grubu telefona gelir, saate yazılmaz
  assert.deepEqual(P.parcala(P.hexten('00'.repeat(45))).map((x) => x.length), [20, 20, 5]);
  assert.deepEqual(P.tusOlayi(P.coz(P.hexten('CD00061C010B000101'))), { tus: 'oynat', kod: 0x0b });
  assert.equal(P.tusOlayi(P.coz(P.hexten('CD000612010B000101'))), null);
});

t('FitPro onayı (Gadgetbridge sendAck): DC 00 05 GRUP 01 TOPLAM 01; yalnız 15 / 1A / 20 grupları', () => {
  const gunluk = P.hexten('CD001115010C000C000000000E3100000D60003B');   // gerçek saatin gönderdiği günlük adım özeti
  assert.equal(P.hexe(P.onayPaketi(gunluk)), 'DC00051501001401');
  assert.equal(paketKontrol(CELLY_TBEAT, P.onayPaketi(gunluk)), 'onay');
  assert.equal(P.onayGerekir(P.coz(P.hexten('CD00061C010C000101'))), false, 'tuş olayı onaylanmaz');
  assert.throws(() => P.onayPaketi(P.hexten('CD00061C010C000101')));
  hata(() => paketKontrol(CELLY_TBEAT, P.hexten('DC00051C01000901')), 'DOGRULANMAMIS');
  hata(() => paketKontrol(CELLY_TBEAT, P.hexten('DC0005150100140200')), 'DOGRULANMAMIS');
  assert.match(P.aciklama(gunluk), /Günlük adım özeti/);
});
t('Başlatma sırası: birebir liste + geçerli saat ayarı; listede olmayan 1A / 20 isteği reddedilir', () => {
  const d = new Date(2026, 11, 19, 20, 5, 7);
  const b = CELLY_TBEAT.komutlar.baslatma(d);
  assert.equal(b.length, 9);
  for (const p of b) assert.ok(['baslatma', 'saatAyari'].includes(paketKontrol(CELLY_TBEAT, p)));
  assert.deepEqual(P.saatCoz(P.saatVerisi(d)), { yil: 2026, ay: 12, gun: 19, saat: 20, dakika: 5, saniye: 7 });
  assert.equal(P.hexe(CELLY_TBEAT.komutlar.saatAyari(d)), 'CD000912010100046B274147');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketleGrup(0x1a, 0x05)), 'DOGRULANMAMIS');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketleGrup(0x1d, 0x01)), 'DOGRULANMAMIS');   // sıfırlama grubu asla
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x01, [0xff, 0xff, 0xff, 0xff])), 'DOGRULANMAMIS');
  hata(() => paketKontrol(CELLY_TBEAT, P.paketle(0x15, [0x01])), 'DOGRULANMAMIS');   // dil değiştirilmez
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
