// MOTION LINK — SİMÜLASYON taşıması. Gerçek Bluetooth kullanmaz; arayüzde her zaman "SİMÜLASYON" olarak gösterilir.
// Saatin cevap biçimi bilinmediği için simülasyon CEVAP UYDURMAZ: yalnız gelen paketleri doğrular, kaydeder ve
// doğrulanmış paketlerin gerçek cihazdaki gözlenen etkisini ("3 kez titrer", "ekranda yazı") olay olarak bildirir.
import { coz, KOMUT, MESAJ_ON_EK, yazmaSiniri, Birlestirici } from './protokol.js?v=20261219b';
import { NUS, BATARYA } from './suruculer.js?v=20261219b';

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export class SimTasima {
  constructor({ mtu = 23, batarya = null, gecikme = 0 } = {}) {
    this.tur = 'sim'; this.gercek = false; this.ad = 'Simülasyon';
    this.mtuIstek = mtu; this.bataryaDegeri = batarya; this.gecikme = gecikme;
    this.bagli = false; this.yazilanlar = []; this.parcalar = []; this.etkiler = []; this._b = new Birlestirici(); this._kopma = null; this._veri = null; this._bat = null;
    this.baglanmaHatasi = null;   // testler: bir sonraki bağlanma denemesi bu hatayla düşer
  }
  async destek() { return { var: true, neden: '' }; }
  async izinIste() { return true; }
  tara(onCihaz) {
    const t = setTimeout(() => onCihaz({ kimlik: 'SIM:00:00:00:00:01', ad: 'T-BEAT (SİMÜLASYON)', rssi: -50, servisler: [NUS.servis] }), 5);
    return () => clearTimeout(t);
  }
  async baglan(kimlik) {
    if (this.gecikme) await bekle(this.gecikme);
    if (this.baglanmaHatasi) { const e = this.baglanmaHatasi; this.baglanmaHatasi = null; throw e; }
    this.bagli = true; this.kimlik = kimlik;
    const oz = { [NUS.servis]: [NUS.yaz, NUS.dinle] };
    if (this.bataryaDegeri != null) oz[BATARYA.servis] = [BATARYA.ozellik];
    return { mtu: this.mtuIstek, ozellikler: oz };
  }
  bildirimAc(fn) { this._veri = fn; }
  onKopma(fn) { this._kopma = fn; }
  bataryaDinle(fn) { this._bat = fn; }
  async bataryaOku() { if (!this.bagli) throw new Error('Bağlı değil'); return this.bataryaDegeri; }
  async yaz(servis, ozellik, paket) {
    if (!this.bagli) throw new Error('Bağlı değil');
    if (servis !== NUS.servis || ozellik !== NUS.yaz) throw new Error('Simülasyon: beklenmeyen hedef');
    if (paket.length > yazmaSiniri(this.mtuIstek)) throw new Error('Simülasyon: MTU aşıldı');
    if (this.gecikme) await bekle(this.gecikme);
    this.parcalar.push(Uint8Array.from(paket));
    // saat gibi: parçaları uzunluk alanına göre birleştirir
    for (const cer of this._b.ekle(paket).cerceveler) {
      this.yazilanlar.push(cer);
      const c = coz(cer);
      if (c.tamam && c.komut === KOMUT.TITRESIM) this.etkiler.push(c.veri[0] ? { tur: 'titresim', adet: 3 } : { tur: 'bulDurdur' });
      else if (c.tamam && c.komut === KOMUT.MESAJ) this.etkiler.push({ tur: 'mesaj', metin: String.fromCharCode(...c.veri.slice(MESAJ_ON_EK)) });
      else if (c.tamam) this.etkiler.push({ tur: 'diger', komut: c.komut });
    }
  }
  async kes() { this.bagli = false; }
  /* --- testler / arayüz için --- */
  kopar(neden = 'Simülasyon: bağlantı koptu') { if (!this.bagli) return; this.bagli = false; if (this._kopma) this._kopma({ neden }); }
  veriGonder(b) { if (this._veri) this._veri(Uint8Array.from(b)); }
  // saatteki tuşa basılmış gibi (FitPro 1C grubu): 0x0a geri, 0x0b oynat, 0x0c ileri, 0x02 kamera, 0x01 telefonu bul
  tusBas(kod) { this.veriGonder([0xcd, 0x00, 0x06, 0x1c, 0x01, kod, 0x00, 0x01, 0x01]); }
}
