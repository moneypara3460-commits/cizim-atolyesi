// MOTION LINK — yazma koruması (saf JS). Saate giden her bayt buradan geçer.
// Kurallar (bu aşama):
//  1. Yalnız sürücünün veri servisi + yazma özelliğine yazılır. Firmware güncelleme servisine (5833ff01-…) ve başka
//     hiçbir servise / özelliğe yazılmaz. (Aynı kural Android eklentisinde ayrıca vardır; Web Bluetooth'ta firmware
//     servisi tarayıcıya hiç açılmaz.)
//  2. Yalnız gerçek cihazda doğrulanmış paket biçimleri gönderilir: titreşim (birebir), bildirim ayarı (birebir) ve
//     WhatsApp türlü ASCII mesaj. Bilinmeyen komut, başka titreşim değeri, başka uygulama türü reddedilir.
//  3. Çerçeve, sürücünün parça boyuyla (FitPro: 20 bayt) bölünerek yazılır; her parça bağlantının yazma sınırına
//     (MTU − 3) sığmalıdır. Mesaj metni sürücünün en çok karakter sınırını aşamaz.
//  4. Motion Link hiçbir CNC tezgâhına, seri porta ya da ağa komut göndermez; tek çıkışı bu saattir.
import { coz, hexe, GRUP, KOMUT, UYGULAMA, MESAJ_ON_EK, yazmaSiniri } from './protokol.js?v=20261219a';
import { uuid, FIRMWARE_SERVISI } from './suruculer.js?v=20261219a';

export class GuvenlikHatasi extends Error {
  constructor(m, kod) { super(m); this.name = 'GuvenlikHatasi'; this.kod = kod; }
}

export function hedefKontrol(surucu, servis, ozellik) {
  const s = uuid(servis), o = uuid(ozellik);
  if (s === uuid(FIRMWARE_SERVISI) || (surucu.yasakServisler || []).some((f) => uuid(f) === s))
    throw new GuvenlikHatasi('Firmware servisine yazma yasak', 'FIRMWARE');
  if (s !== uuid(surucu.servis) || o !== uuid(surucu.yaz))
    throw new GuvenlikHatasi('Bu servis / özelliğe yazma izni yok: ' + s + ' / ' + o, 'HEDEF');
  return true;
}

export function paketKontrol(surucu, paket, { mtu = null } = {}) {
  const p = paket instanceof Uint8Array ? paket : Uint8Array.from(paket);
  const c = coz(p);
  if (!c.tamam) throw new GuvenlikHatasi('Bozuk paket: ' + c.hata, 'BOZUK');
  const hex = hexe(p), D = surucu.dogrulanmisPaketler || {};
  let tur = null;
  if (c.grup !== GRUP) throw new GuvenlikHatasi('Doğrulanmamış komut grubu 0x' + c.grup.toString(16), 'DOGRULANMAMIS');
  if (c.komut === KOMUT.TITRESIM) { if (hex === D.titresim) tur = 'titresim'; else if (D.bulDurdur && hex === D.bulDurdur) tur = 'bulDurdur'; else throw new GuvenlikHatasi('Yalnız doğrulanmış titreşim paketi gönderilebilir', 'DOGRULANMAMIS'); }
  else if (c.komut === KOMUT.BILDIRIM_AYARI) { if (hex !== D.bildirimAyari) throw new GuvenlikHatasi('Yalnız doğrulanmış bildirim ayarı paketi gönderilebilir', 'DOGRULANMAMIS'); tur = 'bildirimAyari'; }
  else if (c.komut === KOMUT.MESAJ) {
    const v = c.veri;
    if (v.length < MESAJ_ON_EK + 1) throw new GuvenlikHatasi('Boş mesaj', 'BOS');
    if (v[0] !== UYGULAMA.WHATSAPP || v[1] !== 0 || v[2] !== 0) throw new GuvenlikHatasi('Doğrulanmamış mesaj türü', 'DOGRULANMAMIS');
    if (surucu.encokMesaj && v.length - MESAJ_ON_EK > surucu.encokMesaj) throw new GuvenlikHatasi(`Mesaj en çok ${surucu.encokMesaj} karakter`, 'UZUN');
    for (let i = MESAJ_ON_EK; i < v.length; i++) if (v[i] < 0x20 || v[i] > 0x7e) throw new GuvenlikHatasi('Mesajda doğrulanmamış karakter', 'KARAKTER');
    tur = 'mesaj';
  } else throw new GuvenlikHatasi('Doğrulanmamış komut 0x' + c.komut.toString(16), 'DOGRULANMAMIS');
  const parca = surucu.parcaBoyu || p.length;
  if (Math.min(parca, p.length) > yazmaSiniri(mtu)) throw new GuvenlikHatasi(`Parça ${Math.min(parca, p.length)} bayt, bağlantı tek yazmada en çok ${yazmaSiniri(mtu)} bayt taşır`, 'MTU');
  return tur;
}
