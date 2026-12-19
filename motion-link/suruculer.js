// MOTION LINK — giyilebilir cihaz sürücüleri ve uyumluluk kontrolü (saf JS).
// Her sürücü: hangi servis / özelliklerle konuşulacağını, hangi paketlerin GERÇEK CİHAZDA doğrulandığını ve hangi
// yeteneklerin henüz doğrulanmadığını kendisi bildirir. Arayüz ve olay motoru yalnız "DOGRULANDI" olan yetenekleri
// gerçek cihazda kullanır. Yeni saat / bileklik eklemek için bu listeye yeni bir sürücü eklenir.
import { KOMUT, UYGULAMA, ATT_EK, paketle, mesajVerisi, metinKodla, mesajKapasitesi, hexe } from './protokol.js?v=20261219a';
const CELLY_ENCOK_PAKET = 31;

// 16 bitlik kısa UUID'yi (ör. 180f) Bluetooth taban UUID'sine genişletir; hepsi küçük harf
export function uuid(u) {
  const s = String(u || '').trim().toLowerCase();
  if (/^[0-9a-f]{4}$/.test(s)) return '0000' + s + '-0000-1000-8000-00805f9b34fb';
  if (/^[0-9a-f]{8}$/.test(s)) return s + '-0000-1000-8000-00805f9b34fb';
  return s;
}
export const ayniUuid = (a, b) => uuid(a) === uuid(b);

export const DURUM = Object.freeze({
  DOGRULANDI: 'DOGRULANDI',                     // gerçek cihazda denendi, sonucu gözle görüldü
  ETKI_BELIRSIZ: 'ETKI_BELIRSIZ',               // gönderildi, cihaz cevap verdi, ne değiştirdiği kesin değil
  SERVISE_BAGLI: 'SERVISE_BAGLI',               // cihazda standart servis varsa çalışır (bağlanınca anlaşılır)
  DOGRULANMADI: 'DOGRULANMADI',                 // denenmedi / erişim yolu bilinmiyor: çalışıyor gibi gösterilmez
});
export const DURUM_ADI = { DOGRULANDI: 'Gerçek cihazda doğrulandı', ETKI_BELIRSIZ: 'Gönderildi, etkisi doğrulanmadı', SERVISE_BAGLI: 'Cihazda servis varsa', DOGRULANMADI: 'Doğrulanmadı' };

export const NUS = Object.freeze({
  servis: '6e400001-b5a3-f393-e0a9-e50e24dcca9d',
  yaz: '6e400002-b5a3-f393-e0a9-e50e24dcca9d',
  dinle: '6e400003-b5a3-f393-e0a9-e50e24dcca9d',
});
export const BATARYA = Object.freeze({ servis: uuid('180f'), ozellik: uuid('2a19') });
// Firmware güncelleme servisi: bu servise hiçbir koşulda veri yazılmaz (guvenlik.js, Android eklentisi, Web Bluetooth).
export const FIRMWARE_SERVISI = '5833ff01-9b8b-5191-6142-22a4536ef123';

const DOGRULANMIS = Object.freeze({
  titresim: 'CD000612010B000101',
  bildirimAyari: 'CD0011120107000C010101010101010101010101',
  merhaba: 'CD000F120112000A0800004D455248414241',
});

export const CELLY_TBEAT = Object.freeze({
  kimlik: 'celly-tbeat',
  ad: 'CELLY TRAINERBEAT (T-BEAT)',
  uretici: 'CELLY',
  bilgi: 'İşlemci PHY6222 (PHYPLUS) · Firmware V20236 · Donanım 01 · Yazılım 001000010000011',
  isimDesenleri: [/t-?beat/i, /trainer\s*beat/i],
  isimOnekleri: ['T-BEAT', 'TBEAT', 'TRAINERBEAT', 'TrainerBeat'],
  bilinenAdresler: ['AC:82:51:00:04:43'],
  // Saatte ekranda görüldüğü doğrulanan en uzun tek paket (bayt). Gerçek cihaz (19.12.2026, MTU 247): 18 baytlık MERHABA
  // ve 31 baytlık "SENI SEVIYORUM DENIZ" (20 karakter) göründü. Daha uzunu denenince bu sınır büyütülür: mesaj en çok 20 karakter.
  // Not: aynı denemede bir mesaj (SELAMIN ALEYKUM, 26 bayt) ilk gönderimde görünmedi, tekrar deneyince göründü.
  encokPaket: CELLY_ENCOK_PAKET,      // geliştirme saatinin adresi (yalnız eşleştirme ipucu; zorunlu değil)
  servis: NUS.servis, yaz: NUS.yaz, dinle: NUS.dinle,
  yasakServisler: [FIRMWARE_SERVISI],
  batarya: BATARYA,
  yetenekler: Object.freeze({
    titresim: { durum: DURUM.DOGRULANDI, not: 'CD000612010B000101 saati 3 kez titretti. Titreşim sayısı / gücü değiştirilemiyor (başka değer denenmedi).' },
    mesaj: { durum: DURUM.DOGRULANDI, not: 'Büyük harfli ASCII metin, WhatsApp bildirimi olarak görünür (MERHABA ile doğrulandı).' },
    bildirimAyari: { durum: DURUM.ETKI_BELIRSIZ, not: 'Gönderildi ve cevap geldi; hangi ayarı değiştirdiği kesin değil. Otomatik gönderilmez.' },
    batarya: { durum: DURUM.SERVISE_BAGLI, not: 'Standart Bluetooth batarya servisi (180F) varsa okunur; yoksa gösterilmez.' },
    turkceHarf: { durum: DURUM.DOGRULANMADI, not: 'Türkçe harfler ASCII karşılığına çevrilerek gönderilir.' },
    kucukHarf: { durum: DURUM.DOGRULANMADI, not: 'Metin büyük harfe çevrilerek gönderilir (yalnız büyük harf doğrulandı).' },
    uzunMesaj: { durum: DURUM.DOGRULANMADI, not: '20 karaktere kadar saatte doğrulandı (SENI SEVIYORUM DENIZ). Daha uzunu denenmedi: mesaj en çok 20 karakter gönderilir. Bazen ilk gönderim görünmeyebiliyor, tekrar gönder.' },
    hareketSensoru: { durum: DURUM.DOGRULANMADI, not: 'Saatin ivme / jiroskop verisini Bluetooth ile verdiği gösterilmedi. Bilek kontrolü yalnız simülasyonda ve araştırma kaydında.' },
  }),
  dogrulanmisPaketler: DOGRULANMIS,
  // Doğrulanmış komutların paket üreticileri. Başka değer üretmezler.
  komutlar: Object.freeze({
    titresim: () => paketle(KOMUT.TITRESIM, [0x01]),
    bildirimAyari: () => paketle(KOMUT.BILDIRIM_AYARI, new Array(12).fill(0x01)),
    mesaj: (metin, { mtu = null, buyukHarf = true } = {}) => {
      const k = metinKodla(metin, { buyukHarf, sinir: Math.min(mesajKapasitesi(mtu), mesajKapasitesi(CELLY_ENCOK_PAKET + ATT_EK)) });
      return { paket: paketle(KOMUT.MESAJ, mesajVerisi(k.bytes, UYGULAMA.WHATSAPP)), ...k };
    },
  }),
});

export const SURUCULER = [CELLY_TBEAT];

// Tarama sırasında (yalnız ad ve ilan edilen servisler bilinirken) olası sürücü
export function surucuBul(cihaz, liste = SURUCULER) {
  const ad = String(cihaz?.ad || ''), adres = String(cihaz?.kimlik || '').toUpperCase();
  const servisler = (cihaz?.servisler || []).map(uuid);
  for (const s of liste) {
    const adUyar = s.isimDesenleri.some((r) => r.test(ad));
    const adresUyar = s.bilinenAdresler.includes(adres);
    const servisVar = servisler.includes(uuid(s.servis));
    if (adUyar || adresUyar || servisVar) return { surucu: s, neden: adUyar ? 'ad' : adresUyar ? 'adres' : 'servis' };
  }
  return null;
}

// Bağlandıktan sonra gerçek servis listesiyle uyumluluk: gerekli servis + iki özellik olmalı.
// ozellikler: { [servisUuid]: [özellikUuid, …] }
export function uyumKontrol(surucu, ozellikler) {
  const S = {}; for (const [k, v] of Object.entries(ozellikler || {})) S[uuid(k)] = (v || []).map(uuid);
  const eksik = [];
  const nus = S[uuid(surucu.servis)];
  if (!nus) eksik.push('Veri servisi ' + surucu.servis);
  else {
    if (!nus.includes(uuid(surucu.yaz))) eksik.push('Yazma özelliği ' + surucu.yaz);
    if (!nus.includes(uuid(surucu.dinle))) eksik.push('Bildirim özelliği ' + surucu.dinle);
  }
  const batarya = !!(S[uuid(surucu.batarya.servis)] || []).includes(uuid(surucu.batarya.ozellik));
  const firmwareServisi = surucu.yasakServisler.some((f) => S[uuid(f)]);
  return { uyumlu: eksik.length === 0, eksik, batarya, firmwareServisi };
}

export const dogrulanmisMi = (surucu, yetenek) => surucu?.yetenekler?.[yetenek]?.durum === DURUM.DOGRULANDI;
export const paketHex = (p) => hexe(p);
