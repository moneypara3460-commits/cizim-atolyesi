// MOTION LINK — Web Bluetooth taşıması: bilgisayarda Chrome / Edge (Windows 10+, macOS, Linux, ChromeOS) ve Android'de
// Chrome tarayıcısı. Android uygulamasının içindeki WebView Web Bluetooth desteklemez: orada tasima-android.js kullanılır.
// Firefox ve Safari (iPhone dahil) Web Bluetooth desteklemez.
// Güvenlik: tarayıcı yalnız optionalServices listesindeki servisleri açar. Firmware servisi listede YOKTUR: sayfa o
// servise hiçbir şekilde erişemez. Cihaz seçimi tarayıcının kendi penceresiyle ve yalnız kullanıcı dokununca olur.
// MTU tarayıcı tarafından anlaşılır ve sayfaya bildirilmez: güvenli tarafta kalmak için 23 varsayılır.
import { NUS, BATARYA } from './suruculer.js?v=20261219b';

export class WebTasima {
  constructor(surucu, nav = (typeof navigator !== 'undefined' ? navigator : null)) {
    this.tur = 'web'; this.gercek = true; this.ad = 'Web Bluetooth';
    this.surucu = surucu; this.nav = nav; this.cihaz = null; this.gatt = null; this.rx = null; this.tx = null; this.bat = null;
    this._kopma = null; this._veri = null; this._batFn = null; this._bilerek = false;
    this._txDinle = (e) => { const v = e.target.value; if (this._veri) this._veri(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength))); };
    this._batDinle = (e) => { if (this._batFn) this._batFn(e.target.value.getUint8(0)); };
    this._kopmaDinle = () => { const b = this._bilerek; this._bilerek = false; this.rx = this.tx = this.bat = null; if (!b && this._kopma) this._kopma({ neden: 'Saatle bağlantı koptu' }); };
  }
  async destek() {
    if (!this.nav || !this.nav.bluetooth) return { var: false, neden: 'Bu tarayıcıda Web Bluetooth yok. Bilgisayarda Chrome ya da Edge, Android\'de Çizim Atölyesi uygulamasını kullan.' };
    if (typeof window !== 'undefined' && window.isSecureContext === false) return { var: false, neden: 'Bluetooth yalnız güvenli (https) sayfada çalışır.' };
    try { if (this.nav.bluetooth.getAvailability && !(await this.nav.bluetooth.getAvailability())) return { var: false, neden: 'Bu bilgisayarda Bluetooth kapalı ya da yok.' }; } catch (e) { /* bilinmiyor: denemeye izin ver */ }
    return { var: true, neden: '' };
  }
  async izinIste() { return true; }   // izin, cihaz seçme penceresinin kendisidir
  // Web'de "tarama" tarayıcının cihaz seçme penceresidir (kullanıcı dokunuşuyla çağrılmalı). tumu: ada göre süzme
  async sec({ tumu = false } = {}) {
    const optionalServices = [NUS.servis, BATARYA.servis];   // FIRMWARE SERVİSİ BİLEREK YOK
    const opt = tumu ? { acceptAllDevices: true, optionalServices }
      : { filters: [...this.surucu.isimOnekleri.map((namePrefix) => ({ namePrefix })), { services: [NUS.servis] }], optionalServices };
    const d = await this.nav.bluetooth.requestDevice(opt);
    if (this.cihaz && this.cihaz !== d) this.cihaz.removeEventListener('gattserverdisconnected', this._kopmaDinle);
    this.cihaz = d;
    d.addEventListener('gattserverdisconnected', this._kopmaDinle);
    return { kimlik: d.id, ad: d.name || '(adsız)', rssi: null, servisler: [] };
  }
  async baglan() {
    if (!this.cihaz) throw new Error('Önce saati seç');
    this.gatt = await this.cihaz.gatt.connect();
    const ozellikler = {};
    const nus = await this.gatt.getPrimaryService(NUS.servis);
    this.rx = await nus.getCharacteristic(NUS.yaz);
    this.tx = await nus.getCharacteristic(NUS.dinle);
    ozellikler[NUS.servis] = [NUS.yaz, NUS.dinle];
    try {
      const bs = await this.gatt.getPrimaryService(BATARYA.servis);
      this.bat = await bs.getCharacteristic(BATARYA.ozellik);
      ozellikler[BATARYA.servis] = [BATARYA.ozellik];
    } catch (e) { this.bat = null; }
    // yeniden bağlanınca aynı özellik nesnesi dönebilir: dinleyici iki kez eklenmesin
    this.tx.removeEventListener('characteristicvaluechanged', this._txDinle);
    this.tx.addEventListener('characteristicvaluechanged', this._txDinle);
    await this.tx.startNotifications();
    if (this.bat) {
      try {
        this.bat.removeEventListener('characteristicvaluechanged', this._batDinle);
        this.bat.addEventListener('characteristicvaluechanged', this._batDinle);
        await this.bat.startNotifications();
      } catch (e) { /* batarya bildirimi yoksa okuma ile */ }
    }
    return { mtu: null, ozellikler };
  }
  bildirimAc(fn) { this._veri = fn; }
  onKopma(fn) { this._kopma = fn; }
  bataryaDinle(fn) { this._batFn = fn; }
  async bataryaOku() { if (!this.bat) return null; const v = await this.bat.readValue(); return v.getUint8(0); }
  async yaz(servis, ozellik, paket, { yanitsiz = false } = {}) {
    if (servis !== NUS.servis || ozellik !== NUS.yaz || !this.rx) throw new Error('Yazma hedefi hazır değil');
    const p = Uint8Array.from(paket);
    const pr = this.rx.properties || {};
    if (yanitsiz && pr.writeWithoutResponse && this.rx.writeValueWithoutResponse) await this.rx.writeValueWithoutResponse(p);
    else if (pr.write && this.rx.writeValueWithResponse) await this.rx.writeValueWithResponse(p);
    else if (this.rx.writeValueWithoutResponse) await this.rx.writeValueWithoutResponse(p);
    else await this.rx.writeValue(p);
  }
  async kes() { this._bilerek = true; try { if (this.cihaz && this.cihaz.gatt.connected) this.cihaz.gatt.disconnect(); else this._bilerek = false; } catch (e) { this._bilerek = false; } }
}
