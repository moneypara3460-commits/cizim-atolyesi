// MOTION LINK — Android yerel BLE taşıması (Capacitor eklentisi mobil/yerel/SaatBaglanti.java).
// Eklenti yalnız Çizim Atölyesi Android uygulamasında vardır. Yazma hedefi eklentinin içinde sabittir (NUS yazma
// özelliği); firmware servisine yazma yolu Java tarafında da yoktur.
import { base64e, base64ten } from './protokol.js?v=20261219a';
import { NUS } from './suruculer.js?v=20261219a';

export function androidEklentisi(w = (typeof window !== 'undefined' ? window : null)) {
  const C = w && w.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || (C.getPlatform && C.getPlatform() !== 'android')) return null;
  return (C.Plugins && C.Plugins.SaatBaglanti) || null;
}

export class AndroidTasima {
  constructor(eklenti) {
    this.tur = 'android'; this.gercek = true; this.ad = 'Android Bluetooth (yerel)';
    this.E = eklenti; this._kopma = null; this._veri = null; this._bat = null; this._dinleyiciler = []; this._kuruldu = false;
  }
  async _kur() {
    if (this._kuruldu) return; this._kuruldu = true;
    const ekle = async (ad, fn) => { const h = await this.E.addListener(ad, fn); this._dinleyiciler.push(h); };
    await ekle('veri', (d) => { if (this._veri && d && d.veri) this._veri(base64ten(d.veri)); });
    await ekle('baglanti', (d) => { if (d && d.durum === 'koptu' && this._kopma) this._kopma({ neden: d.neden || 'Saatle bağlantı koptu', kod: d.kod }); });
    await ekle('batarya', (d) => { if (this._bat && d && Number.isFinite(d.yuzde)) this._bat(d.yuzde); });
  }
  async destek() {
    try {
      const d = await this.E.durum();
      if (!d.ble) return { var: false, neden: 'Bu telefonda Bluetooth Low Energy yok.' };
      if (!d.acik) return { var: true, kapali: true, neden: 'Telefonun Bluetooth\'u kapalı. Ayarlardan aç.' };
      return { var: true, neden: '' };
    } catch (e) { return { var: false, neden: 'Bluetooth eklentisi yanıt vermedi: ' + (e.message || e) }; }
  }
  async izinIste() { const r = await this.E.izinIste(); return !!(r && r.verildi); }
  async izinVar() { try { const d = await this.E.durum(); return !!(d && d.izin && d.acik); } catch (e) { return false; } }
  tara(onCihaz, { sure = 10000, bitti } = {}) {
    let h1 = null, h2 = null, kapandi = false;
    const kapat = () => { if (kapandi) return; kapandi = true; try { h1 && h1.remove(); h2 && h2.remove(); } catch (e) { /* */ } };
    (async () => {
      h1 = await this.E.addListener('cihaz', (d) => onCihaz({ kimlik: d.adres, ad: d.ad || '', rssi: d.rssi, servisler: d.servisler || [] }));
      h2 = await this.E.addListener('taramaBitti', (d) => { kapat(); if (bitti) bitti(d); });
      if (kapandi) { kapat(); return; }
      try { await this.E.taraBaslat({ sure }); } catch (e) { kapat(); if (bitti) bitti({ hata: e.message || String(e) }); }
    })();
    return () => { this.E.taraDurdur().catch(() => {}); kapat(); };
  }
  async baglan(kimlik, { mtu = 247 } = {}) {
    await this._kur();
    const r = await this.E.baglan({ adres: kimlik, mtu });
    return { mtu: r.mtu || null, ozellikler: r.ozellikler || {}, tani: r.tani || null };
  }
  bildirimAc(fn) { this._veri = fn; }
  onKopma(fn) { this._kopma = fn; }
  bataryaDinle(fn) { this._bat = fn; }
  async bataryaOku() { const r = await this.E.bataryaOku(); return r && Number.isFinite(r.yuzde) ? r.yuzde : null; }
  async yaz(servis, ozellik, paket, { yanitsiz = false } = {}) {
    if (servis !== NUS.servis || ozellik !== NUS.yaz) throw new Error('Yazma hedefi izinli değil');
    await this.E.yaz({ veri: base64e(paket), yanitsiz: !!yanitsiz });
  }
  async kes() { await this.E.kes(); }
}
