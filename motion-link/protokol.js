// MOTION LINK — saat paket protokolü (saf JS; DOM ve Bluetooth gerektirmez: tests/motion-link-protokol.test.mjs).
//
// Gerçek CELLY TRAINERBEAT (T-BEAT, PHY6222, firmware V20236) üzerinde doğrulanan üç paketten çıkarılan çerçeve:
//
//   CD | UZ_H UZ_L | 12 | 01 | KOMUT | VU_H VU_L | VERİ …
//   CD          : başlık (sabit)
//   UZ          : bu alandan sonraki bayt sayısı = 5 + VU (büyük uçlu, 2 bayt)
//   12 01       : üç doğrulanmış paketin hepsinde aynı olan grup / alt alan (anlamı bilinmiyor, olduğu gibi korunur)
//   KOMUT       : 0x0B titreşim, 0x07 bildirim ayarı, 0x12 mesaj (bildirim)
//   VU          : veri uzunluğu (büyük uçlu, 2 bayt)
//
// Doğrulanmış paketler (birebir üretildiği testle kanıtlanır):
//   titreşim      CD000612010B000101                       → saat 3 kez titredi
//   bildirim ayarı CD0011120107000C010101010101010101010101 → cevap geldi, ETKİSİ DOĞRULANMADI
//   mesaj         CD000F120112000A0800004D455248414241     → ekranda WhatsApp bildirimi olarak "MERHABA"
// Mesaj verisi: 08 (WhatsApp türü) 00 00 + ASCII metin. 00 00'ın anlamı bilinmiyor, olduğu gibi korunur.
//
// Bu çerçeve, ucuz saatlerde yaygın "FitPro" protokolüdür (açık kaynak Gadgetbridge projesi aynı biçimi kullanır;
// saatin menüsünde "LP715(D)" yazıyor). O projede: paketler 20 baytlık parçalar hâlinde yazılır (MTU büyütülmez),
// 12 0B 01 / 12 0B 00 "saati bul" başlat / durdur, saatteki tuşlar 1C grubuyla telefona gelir (01 telefonu bul,
// 02–04 kamera, 0A geri, 0B oynat/duraklat, 0C ileri).

export const BASLIK = 0xcd;
export const GRUP = 0x12;
export const ALT = 0x01;
export const KOMUT = Object.freeze({ TITRESIM: 0x0b, BILDIRIM_AYARI: 0x07, MESAJ: 0x12 });
export const KOMUT_ADI = Object.freeze({ 0x0b: 'Titreşim', 0x07: 'Bildirim ayarı', 0x12: 'Mesaj' });
export const UYGULAMA = Object.freeze({ WHATSAPP: 0x08 });   // doğrulanan tek uygulama türü
export const BAS_UZUNLUK = 8;          // CD + UZ(2) + 12 + 01 + KOMUT + VU(2)
export const MESAJ_ON_EK = 3;          // 08 00 00
export const ATT_EK = 3;               // BLE ATT yazma başlığı: bir yazmada en çok MTU − 3 bayt
export const VARSAYILAN_MTU = 23;      // BLE 4.x anlaşmasız MTU
export const ENCOK_VERI = 0xffff - 5;
export const PARCA = 20;               // FitPro saatleri bir yazmada 20 bayt alır; uzun çerçeve 20'şer bayta bölünür
export const TUS_GRUBU = 0x1c;
export const TUS = Object.freeze({ 0x01: 'telefonuBul', 0x02: 'kamera', 0x03: 'kamera', 0x04: 'kamera', 0x0a: 'geri', 0x0b: 'oynat', 0x0c: 'ileri' });
// FitPro (Gadgetbridge): saatin kendiliğinden gönderdiği veri çerçeveleri (15 spor/adım, 1A istenen veri, 20 bant bilgisi)
// telefon tarafından DC başlıklı kısa bir onayla karşılanır. Onay gelmezse saat aynı çerçeveyi tekrar tekrar gönderir.
// Tuş olayları (1C) onaylanmaz.
export const ONAY_BASLIK = 0xdc;
export const ONAYLI_GRUPLAR = Object.freeze([0x15, 0x1a, 0x20]);
export const GRUP_ADI = Object.freeze({ 0x15: 'Spor / adım verisi', 0x1a: 'İstenen veri', 0x20: 'Bant bilgisi' });

/* ---------------- onaltılık ---------------- */
export function hexten(s) {
  const t = String(s).replace(/0x/gi, '').replace(/[\s:,-]/g, '');
  if (!/^[0-9a-f]*$/i.test(t)) throw new Error('Geçersiz onaltılık karakter');
  if (t.length % 2) throw new Error('Onaltılık metnin uzunluğu çift olmalı');
  const b = new Uint8Array(t.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(t.substr(i * 2, 2), 16);
  return b;
}
export function hexe(b, ara = '') {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0').toUpperCase()).join(ara);
}

/* ---------------- base64 (Android köprüsü için; Buffer / btoa gerektirmez) ---------------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64e(b) {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=');
  }
  return s;
}
export function base64ten(s) {
  const t = String(s).replace(/[^A-Za-z0-9+/]/g, '');
  const out = [];
  for (let i = 0; i < t.length; i += 4) {
    const c = [0, 1, 2, 3].map((k) => (i + k < t.length ? B64.indexOf(t[i + k]) : -1));
    const n = (c[0] << 18) | (c[1] << 12) | ((c[2] < 0 ? 0 : c[2]) << 6) | (c[3] < 0 ? 0 : c[3]);
    out.push((n >> 16) & 255);
    if (c[2] >= 0) out.push((n >> 8) & 255);
    if (c[3] >= 0) out.push(n & 255);
  }
  return Uint8Array.from(out);
}

/* ---------------- çerçeve ---------------- */
export function paketle(komut, veri = []) { return paketleGrup(GRUP, komut, veri); }
// Grubu verilen çerçeve (FitPro başlatma sırasındaki 1A / 20 istekleri için). Hangi paketin gönderilebileceğine
// guvenlik.js karar verir.
export function paketleGrup(grup, komut, veri = []) {
  if (!Number.isInteger(grup) || grup < 0 || grup > 255) throw new Error('Grup 0–255 arası olmalı');
  if (!Number.isInteger(komut) || komut < 0 || komut > 255) throw new Error('Komut 0–255 arası olmalı');
  const d = Array.from(veri);
  if (d.length > ENCOK_VERI) throw new Error('Veri çok uzun');
  for (const x of d) if (!Number.isInteger(x) || x < 0 || x > 255) throw new Error('Veri baytı 0–255 arası olmalı');
  const v = Uint8Array.from(d);
  const uz = 5 + v.length;
  const p = new Uint8Array(3 + uz);
  p.set([BASLIK, uz >> 8, uz & 255, grup, ALT, komut, v.length >> 8, v.length & 255]);
  p.set(v, BAS_UZUNLUK);
  return p;
}

// Tam bir çerçeveyi çözer. Hata varsa { tamam: false, hata } döner (atmaz: cihazdan gelen veri güvenilmez).
export function coz(b) {
  const p = b instanceof Uint8Array ? b : Uint8Array.from(b);
  if (p.length < BAS_UZUNLUK) return { tamam: false, hata: 'Çerçeve çok kısa (' + p.length + ' bayt)' };
  if (p[0] !== BASLIK) return { tamam: false, hata: 'Başlık CD değil' };
  const uz = (p[1] << 8) | p[2];
  if (p.length !== 3 + uz) return { tamam: false, hata: `Uzunluk alanı ${uz}, gelen ${p.length - 3}` };
  const vu = (p[6] << 8) | p[7];
  if (uz !== 5 + vu) return { tamam: false, hata: `Veri uzunluğu ${vu} çerçeveyle uyuşmuyor (${uz - 5})`, grup: p[3], alt: p[4], komut: p[5] };
  return { tamam: true, grup: p[3], alt: p[4], komut: p[5], veri: p.slice(BAS_UZUNLUK), uzunluk: p.length };
}

// Bildirim (NOTIFY) akışından çerçeve toplar: bir çerçeve birkaç bildirime bölünmüş ya da iki çerçeve tek bildirimde
// gelmiş olabilir. CD'de olmayan baştaki baytlar atlanır (eşleme kaybında kendini toparlar). Tampon sınırlıdır.
export class Birlestirici {
  constructor(sinir = 4096) { this.t = []; this.sinir = sinir; this.atilan = 0; }
  ekle(b) {
    for (const x of b) this.t.push(x);
    const cerceveler = [], cop = [];
    for (;;) {
      const i = this.t.indexOf(BASLIK);
      if (i < 0) { if (this.t.length) { cop.push(...this.t); this.atilan += this.t.length; } this.t = []; break; }
      if (i > 0) { cop.push(...this.t.slice(0, i)); this.atilan += i; this.t = this.t.slice(i); }
      if (this.t.length < 3) break;
      const uz = (this.t[1] << 8) | this.t[2];
      if (uz < 5) { cop.push(this.t.shift()); this.atilan++; continue; }   // CD rastlantısal veri baytıymış
      if (this.t.length < 3 + uz) {
        if (this.t.length > this.sinir) { cop.push(...this.t); this.atilan += this.t.length; this.t = []; }
        break;
      }
      const c = Uint8Array.from(this.t.slice(0, 3 + uz));
      this.t = this.t.slice(3 + uz);
      cerceveler.push(c);
    }
    return { cerceveler, cop: Uint8Array.from(cop) };
  }
  temizle() { this.t = []; }
}

/* ---------------- metin ---------------- */
const TR = { 'ç': 'c', 'Ç': 'C', 'ğ': 'g', 'Ğ': 'G', 'ı': 'i', 'İ': 'I', 'ö': 'o', 'Ö': 'O', 'ş': 's', 'Ş': 'S', 'ü': 'u', 'Ü': 'U', 'â': 'a', 'Â': 'A', 'î': 'i', 'Î': 'I', 'û': 'u', 'Û': 'U', '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '×': 'x', 'Ø': 'O', '°': 'o', '±': '+-', '↔': '-' };
// Saate gidecek metin. Doğrulanan tek kodlama: büyük harfli ASCII (MERHABA). Türkçe harfler ve küçük harf saatte
// DOĞRULANMADI: varsayılan olarak Türkçe harfler ASCII karşılığına çevrilir ve metin büyük harfe çevrilir.
export function metinKodla(metin, { buyukHarf = true, sinir = Infinity } = {}) {
  let s = String(metin ?? '').replace(/[\r\n\t]+/g, ' ');
  let degisti = false;
  s = Array.from(s, (c) => { if (TR[c] !== undefined) { degisti = true; return TR[c]; } return c; }).join('');
  if (buyukHarf) s = s.toUpperCase();   // ASCII'ye çevrildikten sonra: "i" → "I" (Türkçe İ sorunu yok)
  let bilinmeyen = 0;
  s = Array.from(s, (c) => { const k = c.charCodeAt(0); if (k >= 0x20 && k <= 0x7e && c.length === 1) return c; bilinmeyen++; return '?'; }).join('');
  s = s.replace(/ {2,}/g, ' ').trim();
  let kesildi = false;
  if (s.length > sinir) { s = s.slice(0, Math.max(0, sinir)).trimEnd(); kesildi = true; }
  const bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
  return { metin: s, bytes, ceviri: degisti, bilinmeyen, kesildi };
}

export function mesajVerisi(metinBaytlari, uygulama = UYGULAMA.WHATSAPP) {
  return Uint8Array.from([uygulama, 0x00, 0x00, ...metinBaytlari]);
}

/* ---------------- parçalama ---------------- */
export function parcala(paket, boy = PARCA) {
  const p = paket instanceof Uint8Array ? paket : Uint8Array.from(paket);
  if (!(boy > 0)) throw new Error('Parça boyu geçersiz');
  const out = [];
  for (let i = 0; i < p.length; i += boy) out.push(p.slice(i, i + boy));
  return out;
}
// Saatten gelen tuş olayı (1C grubu): { tus: 'ileri' | 'geri' | 'oynat' | 'kamera' | 'telefonuBul', kod } ya da null
export function tusOlayi(c) {
  if (!c || !c.tamam || c.grup !== TUS_GRUBU) return null;
  const kod = c.komut;
  return TUS[kod] ? { tus: TUS[kod], kod } : { tus: 'bilinmeyen', kod };
}

// Saatten gelen çerçeve onay istiyor mu (Gadgetbridge'in onayladığı gruplar)
export const onayGerekir = (c) => !!(c && c.tamam && ONAYLI_GRUPLAR.includes(c.grup));
// Onay: DC 00 05 GRUP 01 TOPLAM_H TOPLAM_L 01  (TOPLAM = gelen çerçevenin toplam bayt sayısı)
export function onayPaketi(cerceve) {
  const p = cerceve instanceof Uint8Array ? cerceve : Uint8Array.from(cerceve);
  const c = coz(p);
  if (!onayGerekir(c)) throw new Error('Bu çerçeve onaylanmaz');
  const t = p.length;
  return Uint8Array.from([ONAY_BASLIK, 0x00, 0x05, c.grup, ALT, t >> 8, t & 255, 0x01]);
}
// Saat ayarı verisi (Gadgetbridge setTime): sn | dk<<6 | sa<<12 | gün<<17 | ay<<22 | (yıl−2000)<<26, büyük uçlu 4 bayt
export function saatVerisi(d) {
  const v = (d.getSeconds() | (d.getMinutes() << 6) | (d.getHours() << 12) | (d.getDate() << 17) | ((d.getMonth() + 1) << 22) | ((d.getFullYear() - 2000) << 26)) >>> 0;
  return Uint8Array.from([v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
}
export function saatCoz(b) {
  const v = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
  return { yil: 2000 + (v >>> 26), ay: (v >>> 22) & 15, gun: (v >>> 17) & 31, saat: (v >>> 12) & 31, dakika: (v >>> 6) & 63, saniye: v & 63 };
}

/* ---------------- MTU / kapasite ---------------- */
export const yazmaSiniri = (mtu) => Math.max(0, (Number(mtu) || VARSAYILAN_MTU) - ATT_EK);
// Tek yazmaya sığan en uzun mesaj metni (karakter). MTU bilinmiyorsa anlaşmasız MTU (23) varsayılır: 20 − 8 − 3 = 9.
// Bir çerçevenin birden fazla yazmaya bölünmesi saatte DOĞRULANMADI; bu yüzden mesajlar tek yazmaya sığdırılır.
export const mesajKapasitesi = (mtu) => Math.max(0, yazmaSiniri(mtu) - BAS_UZUNLUK - MESAJ_ON_EK);
export const tekYazmayaSigar = (paket, mtu) => paket.length <= yazmaSiniri(mtu);

/* ---------------- gelen çerçeveyi insan diliyle anlat ---------------- */
export function aciklama(b) {
  const p = b instanceof Uint8Array ? b : Uint8Array.from(b);
  if (p.length === 8 && p[0] === ONAY_BASLIK) return `Onay (DC) · grup ${hexe([p[3]])} · ${(p[5] << 8) | p[6]} baytlık çerçeve için`;
  const c = coz(b);
  if (!c.tamam) return 'Çözülemedi: ' + c.hata;
  if (c.grup === TUS_GRUBU) return 'Saat tuşu: ' + ({ telefonuBul: 'telefonu bul', kamera: 'kamera', geri: 'geri', oynat: 'oynat / duraklat', ileri: 'ileri' }[TUS[c.komut]] || 'bilinmeyen 0x' + c.komut.toString(16).toUpperCase()) + ' · ' + hexe(c.veri, ' ');
  const ad = c.grup === GRUP && KOMUT_ADI[c.komut] ? KOMUT_ADI[c.komut]
    : c.grup === 0x15 && c.komut === 0x0c ? 'Günlük adım özeti'
    : c.grup === GRUP && c.komut === 0x01 ? 'Saat ayarı'
    : GRUP_ADI[c.grup] ? GRUP_ADI[c.grup] + ' 0x' + c.komut.toString(16).padStart(2, '0').toUpperCase()
    : 'Bilinmeyen komut ' + hexe([c.grup]) + ' 0x' + c.komut.toString(16).padStart(2, '0').toUpperCase();
  let s = `${ad} · grup ${hexe([c.grup])} ${hexe([c.alt])} · ${c.veri.length} bayt veri`;
  if (c.komut === KOMUT.MESAJ && c.veri.length >= MESAJ_ON_EK) {
    const yazi = Array.from(c.veri.slice(MESAJ_ON_EK), (x) => (x >= 0x20 && x <= 0x7e ? String.fromCharCode(x) : '·')).join('');
    s += ` · tür ${hexe([c.veri[0]])} · "${yazi}"`;
  } else if (c.veri.length) s += ' · ' + hexe(c.veri, ' ');
  return s;
}
