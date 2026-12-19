// HAPTIC ENGINEERING — mühendislik olaylarını saatte titreşim + kısa mesaja çevirir.
// Gereksiz tekrarı önler: aynı bulgu (anahtar) bekleme süresi içinde tekrar gelirse gönderilmez, aynı türden olaylar
// kısa sürede birleşir, dakikada en çok ENCOK_DAKIKA olay gönderilir, kuyruk taşarsa önce önemsiz olan düşer.
// Saat bağlı değilse olay gönderilmez ve sonradan da gönderilmez (eski uyarı yanlış anda gelmesin); yalnız listede görünür.
import { Yayici } from './yayici.js?v=20261219a';

export const SEVIYE = { kritik: 0, uyari: 1, bilgi: 2 };
const kes = (s, n) => String(s ?? '').slice(0, n);
const ek = (s, n = 60) => (s ? ': ' + kes(s, n) : '');

// kisa: en çok 9 karakter (anlaşmasız MTU 23'te tek yazmaya sığan mesaj). uzun: MTU izin verirse.
export const KURALLAR = Object.freeze({
  carpisma: { ad: 'Mekanik çarpışma', seviye: 'kritik', kisa: 'CARPISMA', uzun: (v) => v.a && v.b ? `CARPISMA ${kes(v.a, 18)} - ${kes(v.b, 18)}` : `CARPISMA: ${v.adet || 1} BULGU`, bekleme: 60000 },
  cam_carpisma: { ad: 'CAM takım / tezgâh çarpışması', seviye: 'kritik', kisa: 'CAM CARP!', uzun: (v) => `CAM CARPISMA ${v.adet || ''} KAYIT, G-KODU ENGELLI`, bekleme: 60000 },
  montaj_hatasi: { ad: 'Montaj hatası', seviye: 'kritik', kisa: 'MONTAJ!', uzun: (v) => 'MONTAJ HATASI' + ek(v.ilk), bekleme: 60000 },
  olcu_ihlali: { ad: 'Ölçü hatası', seviye: 'uyari', kisa: 'OLCU!', uzun: (v) => 'OLCU HATASI' + ek(v.ilk), bekleme: 90000 },
  tolerans_ihlali: { ad: 'Tolerans ihlali', seviye: 'uyari', kisa: 'TOLERANS', uzun: () => 'TOLERANS ZINCIRI TASIYOR', bekleme: 90000 },
  disli_uyumsuz: { ad: 'Dişli / mekanik uyumsuzluk', seviye: 'uyari', kisa: 'DISLI!', uzun: (v) => 'DISLI UYUMSUZ' + ek(v.ilk), bekleme: 90000 },
  meka_hesap_hata: { ad: 'Mekatronik hesap sınırı aşıldı', seviye: 'uyari', kisa: 'HESAP!', uzun: (v) => 'HESAP SINIRI' + ek(v.ilk), bekleme: 90000 },
  cam_sim_bitti: { ad: 'CAM simülasyonu bitti', seviye: 'bilgi', kisa: 'CAM BITTI', uzun: (v) => 'CAM SIMULASYON BITTI' + ek(v.ad, 20), bekleme: 5000 },
  cam_hesap_bitti: { ad: 'CAM hesabı bitti', seviye: 'bilgi', kisa: 'CAM BITTI', uzun: (v) => v.guvenli ? 'CAM HESABI BITTI, CARPISMA YOK' : 'CAM HESABI BITTI', bekleme: 5000 },
  proje_kaydedildi: { ad: 'Proje kaydedildi', seviye: 'bilgi', kisa: 'KAYIT OK', uzun: (v) => 'KAYDEDILDI' + ek(v.ad, 24), bekleme: 10000 },
  ai_yanit: { ad: 'AI Mühendis yanıtladı', seviye: 'bilgi', kisa: 'AI HAZIR', uzun: () => 'AI MUHENDIS YANITLADI', bekleme: 10000 },
  ai_oneri: { ad: 'AI Mühendis öneri hazırladı', seviye: 'bilgi', kisa: 'AI ONERI', uzun: () => 'AI MUHENDIS ONERI HAZIRLADI', bekleme: 10000 },
});
const TUR_BEKLEME = { kritik: 5000, uyari: 15000, bilgi: 3000 };
export const ARALIK = 2500;          // iki gönderim arası en az (ms)
export const ENCOK_DAKIKA = 6;       // bir dakikada en çok olay
export const KUYRUK = 4;
export const TITRESIM_SONRA = 3000;   // ms: saati bul ekranı kapandıktan sonra yazı
const AYAR = 'cizim:motionlink:haptik';

export function varsayilanAyar() {
  const t = {};
  for (const [k, r] of Object.entries(KURALLAR)) t[k] = { acik: true, titresim: r.seviye !== 'bilgi', mesaj: true };
  return { acik: true, tur: t };
}

export class HaptikMotor extends Yayici {
  constructor({ cikis, depo = null, simdi = () => Date.now(), zaman = { setTimeout: (f, t) => setTimeout(f, t), clearTimeout: (h) => clearTimeout(h) } } = {}) {
    super();
    this.cikis = cikis; this.depo = depo; this.simdi = simdi; this.zaman = zaman;
    this.ayar = varsayilanAyar();
    try { const j = depo && JSON.parse(depo.get(AYAR) || 'null'); if (j && typeof j === 'object') { this.ayar.acik = j.acik !== false; for (const k of Object.keys(this.ayar.tur)) if (j.tur && j.tur[k]) Object.assign(this.ayar.tur[k], j.tur[k]); } } catch (e) { /* */ }
    this.anahtarZaman = new Map(); this.turZaman = new Map(); this.gonderimler = [];
    this.kuyruk = []; this.calisiyor = false; this.sonGonderim = -Infinity; this._t = null;
    this.gecmis = [];   // { zaman, tur, ad, sonuc, metin }
  }
  ayarKaydet() { if (this.depo) this.depo.set(AYAR, JSON.stringify(this.ayar)); this.emit('ayar', this.ayar); }
  _gecmis(o) { this.gecmis.unshift(o); if (this.gecmis.length > 40) this.gecmis.length = 40; this.emit('gecmis', o); }

  // Bir olayı değerlendirir. Dönüş: 'kuyruk' | 'kapali' | 'bagli-degil' | 'tekrar' | 'birlesti' | 'bilinmiyor' | 'sinir'
  olay(o) {
    const r = KURALLAR[o && o.tur];
    const ad = r ? r.ad : String(o && o.tur);
    const kayit = (sonuc, metin = '') => { this._gecmis({ zaman: this.simdi(), tur: o && o.tur, ad, sonuc, metin }); return sonuc; };
    if (!r) return kayit('bilinmiyor');
    const a = this.ayar.tur[o.tur];
    if (!this.ayar.acik || !a || !a.acik || (!a.titresim && !a.mesaj)) return kayit('kapali');
    if (!this.cikis || !this.cikis.bagli) return kayit('bagli-degil');
    const t = this.simdi(), v = o.veri || {};
    const anahtar = o.tur + '|' + (v.anahtar != null ? String(v.anahtar) : JSON.stringify(v));
    const ak = this.anahtarZaman.get(anahtar);
    if (ak != null && t - ak < r.bekleme) return kayit('tekrar');
    this.anahtarZaman.set(anahtar, t);
    if (this.anahtarZaman.size > 500) { for (const [k, z] of this.anahtarZaman) if (t - z > 600000) this.anahtarZaman.delete(k); }
    const tk = this.turZaman.get(o.tur);
    if (tk != null && t - tk < TUR_BEKLEME[r.seviye]) return kayit('birlesti');
    this.turZaman.set(o.tur, t);
    const is = { tur: o.tur, veri: v, seviye: SEVIYE[r.seviye], zaman: t };
    // aynı türden bekleyen varsa yenisiyle değiştir
    const i = this.kuyruk.findIndex((x) => x.tur === o.tur);
    if (i >= 0) this.kuyruk.splice(i, 1);
    this.kuyruk.push(is);
    this.kuyruk.sort((x, y) => x.seviye - y.seviye || x.zaman - y.zaman);
    while (this.kuyruk.length > KUYRUK) {   // en önemsiz + en eski düşer
      let j = 0; for (let k = 1; k < this.kuyruk.length; k++) { const q = this.kuyruk[k], p = this.kuyruk[j]; if (q.seviye > p.seviye || (q.seviye === p.seviye && q.zaman < p.zaman)) j = k; }
      const d = this.kuyruk.splice(j, 1)[0];
      this._gecmis({ zaman: t, tur: d.tur, ad: KURALLAR[d.tur].ad, sonuc: 'sinir' });
      if (d === is) return 'sinir';
    }
    kayit('kuyruk');
    this._isle();
    return 'kuyruk';
  }

  // Sığarsa uzun yazı; sığmazsa kapasite en az 12 ise uzun yazı kelime sınırında kısaltılır; yoksa kısa yazı (≤ 9)
  metin(tur, veri, kapasite) {
    const r = KURALLAR[tur];
    const uzun = typeof r.uzun === 'function' ? r.uzun(veri || {}) : r.kisa;
    if (uzun && uzun.length <= kapasite) return uzun;
    if (uzun && kapasite >= 12) { const k = uzun.slice(0, kapasite); const b = k.lastIndexOf(' '); return (b >= 8 ? k.slice(0, b) : k).replace(/[\s:-]+$/, ''); }
    return r.kisa;
  }

  _isle() {
    if (this.calisiyor || !this.kuyruk.length) return;
    const t = this.simdi();
    this.gonderimler = this.gonderimler.filter((z) => t - z < 60000);
    let bek = Math.max(0, this.sonGonderim + ARALIK - t);
    if (this.gonderimler.length >= ENCOK_DAKIKA) bek = Math.max(bek, this.gonderimler[0] + 60000 - t);
    if (bek > 0) { if (!this._t) this._t = this.zaman.setTimeout(() => { this._t = null; this._isle(); }, bek); return; }
    const is = this.kuyruk.shift();
    this.calisiyor = true;
    this._gonder(is).finally(() => { this.calisiyor = false; this.sonGonderim = this.simdi(); this._isle(); });
  }

  async _gonder(is) {
    const r = KURALLAR[is.tur], a = this.ayar.tur[is.tur];
    if (!this.cikis.bagli) { this._gecmis({ zaman: this.simdi(), tur: is.tur, ad: r.ad, sonuc: 'bagli-degil' }); return; }
    this.gonderimler.push(this.simdi());
    let metin = '';
    try {
      if (a.titresim) await this.cikis.titret();
      // "Saati bul" ekranı açıkken saat bildirimi göstermiyor olabilir: ekran kapanınca (≈2,5 sn) yazı gönderilir
      if (a.titresim && a.mesaj) await new Promise((r) => this.zaman.setTimeout(r, TITRESIM_SONRA));
      if (a.mesaj) { metin = this.metin(is.tur, is.veri, this.cikis.mesajKapasitesi); await this.cikis.mesaj(metin); }
      this._gecmis({ zaman: this.simdi(), tur: is.tur, ad: r.ad, sonuc: 'gonderildi', metin });
    } catch (e) {
      this._gecmis({ zaman: this.simdi(), tur: is.tur, ad: r.ad, sonuc: 'hata', metin: e.message || String(e) });
    }
  }
  // bağlantı kopunca bekleyen uyarılar atılır (sonradan yanlış anda gelmesin)
  bosalt() { this.kuyruk = []; if (this._t) { this.zaman.clearTimeout(this._t); this._t = null; } }
}
