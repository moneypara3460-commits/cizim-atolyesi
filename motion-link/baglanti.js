// MOTION LINK CORE — bağlantı yöneticisi (taşımadan bağımsız; Android, Web Bluetooth ve simülasyonla aynı çalışır).
// Görevler: tarama, kullanıcı onaylı bağlanma, uyumluluk kontrolü, sıralı ve korumalı yazma, gelen veriyi toplama ve
// çözme, batarya, bağlantı kopunca hareket komutlarını durdurma ve (kullanıcı izin verdiyse) yeniden bağlanma.
//
// Olaylar: 'durum' {durum, cihaz, mtu, uyum, batarya, hata, deneme}, 'gunluk' kayıt, 'cerceve' {bytes, cozum, zaman},
//          'batarya' yüzde, 'kopma' {neden}, 'bagli', 'cihaz' (tarama sonucu)
import { Yayici } from './yayici.js?v=20261219a';
import { Birlestirici, coz, hexe, aciklama, mesajKapasitesi, parcala, tusOlayi, onayGerekir, VARSAYILAN_MTU } from './protokol.js?v=20261219b';
import { CELLY_TBEAT, uyumKontrol, surucuBul } from './suruculer.js?v=20261219b';
import { hedefKontrol, paketKontrol, GuvenlikHatasi } from './guvenlik.js?v=20261219b';

export const AYAR_ANAHTARI = 'cizim:motionlink';
export const GERI_CEKILME = [1000, 2000, 4000, 8000, 15000, 30000];
export const ENCOK_DENEME = 8;
const GUNLUK_SINIRI = 300;
const BATARYA_ARALIGI = 10 * 60 * 1000;

const bellekDepo = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v) }; };
export const tarayiciDepo = () => ({
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
});

// Android eklentisinin tanı bilgisi: özellik yetenekleri (BLE özellik bitleri) ve bildirim aboneliği sonucu (0 = başarılı)
export function taniMetni(t) {
  const ozl = (p) => (Number.isFinite(p) ? [[8, 'yazma'], [4, 'yanıtsız yazma'], [16, 'bildirim'], [32, 'gösterge'], [2, 'okuma']].filter(([b]) => p & b).map(([, a]) => a).join('+') || 'yok' : 'bilinmiyor');
  const ab = t.abonelik === undefined ? 'yanıt gelmedi' : t.abonelik === 0 ? 'başarılı' : 'HATA ' + t.abonelik;
  return `yazma özelliği: ${ozl(t.rxOzellik)} · dinleme özelliği: ${ozl(t.txOzellik)} · dinleme aboneliği: ${ab}`;
}

export class SaatBaglantisi extends Yayici {
  constructor({ tasima, surucu = CELLY_TBEAT, depo = bellekDepo(), zaman = { setTimeout: (f, t) => setTimeout(f, t), clearTimeout: (h) => clearTimeout(h) }, simdi = () => Date.now() } = {}) {
    super();
    this.tasima = tasima; this.surucu = surucu; this.depo = depo; this.zaman = zaman; this.simdi = simdi;
    this.durum = 'kapali'; this.cihaz = null; this.mtu = null; this.uyum = null; this.batarya = null; this.hata = '';
    this.gunluk = []; this.birlestirici = new Birlestirici();
    this.izinliKimlik = null; this._elleKesildi = false; this._deneme = 0; this._yenidenT = null; this._batT = null;
    this._kuyruk = Promise.resolve(); this._nesil = 0;
    this.ayar = { yenidenBaglan: true, acilistaBaglan: false, buyukHarf: true, yanitsizYaz: false, tusKontrol: true, baslatma: true, ...this._oku().ayar };
    this.kayitliCihaz = this._oku().cihaz || null;
    tasima.bildirimAc((b) => this._gelen(b));
    tasima.onKopma((d) => this._koptu(d && d.neden));
    if (tasima.bataryaDinle) tasima.bataryaDinle((y) => this._bataryaGeldi(y));
  }

  /* ---------- kalıcı ayar ---------- */
  _oku() { try { return JSON.parse(this.depo.get(AYAR_ANAHTARI) || '{}') || {}; } catch (e) { return {}; } }
  _yaz() { this.depo.set(AYAR_ANAHTARI, JSON.stringify({ ayar: this.ayar, cihaz: this.kayitliCihaz })); }
  ayarla(d) { Object.assign(this.ayar, d); this._yaz(); this._bildir(); }
  unut() { this.kayitliCihaz = null; this.ayar.acilistaBaglan = false; this._yaz(); this._bildir(); }

  get bagli() { return this.durum === 'bagli'; }
  get gercek() { return !!this.tasima.gercek; }
  // Bağlantının taşıyabildiği (MTU) ile saatin gerçekten gösterdiği (sürücüdeki encokPaket) en küçüğü
  // Parçalı yazan sürücüde (FitPro) MTU'dan bağımsız: sürücünün karakter sınırı. Parçalamayan sürücüde tek yazma kapasitesi.
  get mesajKapasitesi() { return this.surucu.parcaBoyu ? (this.surucu.encokMesaj || 100) : mesajKapasitesi(this.mtu || VARSAYILAN_MTU); }

  _bildir() { this.emit('durum', { durum: this.durum, cihaz: this.cihaz, mtu: this.mtu, uyum: this.uyum, batarya: this.batarya, hata: this.hata, deneme: this._deneme, gercek: this.gercek }); }
  _durum(d, hata = '') { this.durum = d; this.hata = hata; this._bildir(); }
  _kaydet(yon, metin, bytes = null) {
    const k = { zaman: this.simdi(), yon, metin, hex: bytes ? hexe(bytes, ' ') : '' };
    this.gunluk.push(k); if (this.gunluk.length > GUNLUK_SINIRI) this.gunluk.splice(0, this.gunluk.length - GUNLUK_SINIRI);
    this.emit('gunluk', k);
  }

  /* ---------- tarama ---------- */
  tara(onCihaz, secenek = {}) {
    if (!this.tasima.tara) throw new Error('Bu bağlantı türünde tarama yok');
    this._durum('taraniyor');
    const dur = this.tasima.tara((c) => { const s = surucuBul(c); const k = { ...c, uygun: !!s, surucu: s && s.surucu.kimlik }; this.emit('cihaz', k); if (onCihaz) onCihaz(k); },
      { ...secenek, bitti: (d) => { if (this.durum === 'taraniyor') this._durum('kapali', d && d.hata ? d.hata : ''); if (secenek.bitti) secenek.bitti(d); } });
    return () => { if (dur) dur(); if (this.durum === 'taraniyor') this._durum('kapali'); };
  }

  /* ---------- bağlanma ---------- */
  // kullanici: true → kullanıcı bu cihaza bağlanmayı şimdi istedi (izin). Yeniden bağlanma yalnız izinli cihaza olur.
  async baglan(cihaz, { kullanici = false } = {}) {
    if (!cihaz || !cihaz.kimlik) throw new Error('Cihaz seçilmedi');
    const acilisIzni = this.ayar.acilistaBaglan && this.kayitliCihaz && this.kayitliCihaz.kimlik === cihaz.kimlik;
    if (!kullanici && this.izinliKimlik !== cihaz.kimlik && !acilisIzni) throw new GuvenlikHatasi('Kullanıcı izni olmadan bağlanılmaz', 'IZIN');
    this.izinliKimlik = cihaz.kimlik; this._elleKesildi = false;
    this._yenidenIptal();
    const nesil = ++this._nesil;
    this.cihaz = { kimlik: cihaz.kimlik, ad: cihaz.ad || '' };
    this._durum(this._deneme ? 'yeniden' : 'baglaniyor');
    let r;
    try { r = await this.tasima.baglan(cihaz.kimlik, { mtu: this.surucu.mtuIste || 247 }); }
    catch (e) {
      if (nesil !== this._nesil) return false;
      this._kaydet('hata', 'Bağlanılamadı: ' + (e.message || e));
      if (this._deneme) { this._yenidenPlanla(); return false; }   // yeniden bağlanma döngüsü kendi durumunu yönetir
      this._durum('hata', 'Bağlanılamadı: ' + (e.message || e));
      return false;
    }
    if (nesil !== this._nesil || this._elleKesildi) { try { await this.tasima.kes(); } catch (e) { /* */ } return false; }
    this.mtu = r.mtu || null;
    this.uyum = uyumKontrol(this.surucu, r.ozellikler);
    this.birlestirici.temizle();
    if (!this.uyum.uyumlu) {
      this._kaydet('hata', 'Uyumsuz cihaz: ' + this.uyum.eksik.join(', '));
      this._elleKesildi = true; try { await this.tasima.kes(); } catch (e) { /* */ }
      this._durum('hata', 'Bu cihaz ' + this.surucu.ad + ' ile uyumlu değil (' + this.uyum.eksik.join(', ') + ')');
      return false;
    }
    this._deneme = 0;
    this.kayitliCihaz = { kimlik: cihaz.kimlik, ad: cihaz.ad || '', surucu: this.surucu.kimlik };
    this._yaz();
    this._kaydet('bilgi', `Bağlandı: ${cihaz.ad || cihaz.kimlik} · MTU ${this.mtu ?? 'bilinmiyor (23 varsayıldı)'} · batarya servisi ${this.uyum.batarya ? 'var' : 'yok'}${this.uyum.firmwareServisi ? ' · firmware servisi görüldü (yazılmaz)' : ''}`);
    if (r.tani) this._kaydet('bilgi', 'Tanı: ' + taniMetni(r.tani));
    this._durum('bagli');
    this.emit('bagli', this.cihaz);
    this._bataryaBaslat();
    this.baslat();
    return true;
  }

  async acilistaBaglan() {
    if (!this.ayar.acilistaBaglan || !this.kayitliCihaz || this.durum !== 'kapali') return false;
    if (this.tasima.tur === 'web') return false;   // web'de tarayıcı kullanıcı dokunuşu ister
    return this.baglan(this.kayitliCihaz);
  }

  async kes() {
    this._elleKesildi = true; this._nesil++;
    this._yenidenIptal(); this._bataryaDurdur();
    try { await this.tasima.kes(); } catch (e) { /* */ }
    this._deneme = 0;
    this._kaydet('bilgi', 'Bağlantı kullanıcı tarafından kesildi');
    this._durum('kapali');
    this.emit('kopma', { neden: 'Kullanıcı kesti', elle: true });
  }

  _koptu(neden) {
    if (this._elleKesildi) return;
    this._bataryaDurdur();
    const onceki = this.durum;
    this._kaydet('hata', 'Bağlantı koptu' + (neden ? ': ' + neden : ''));
    this.emit('kopma', { neden: neden || 'Bağlantı koptu', elle: false });
    if (onceki === 'bagli' || onceki === 'yeniden') {
      if (this.ayar.yenidenBaglan && this.izinliKimlik && this._yenidenPlanla()) return;
    }
    this._durum('kapali', neden || 'Bağlantı koptu');
  }
  _yenidenPlanla() {
    if (this._deneme >= ENCOK_DENEME) { this._deneme = 0; this._durum('hata', 'Saate yeniden bağlanılamadı. Saat yakında ve açık mı?'); return false; }
    const bek = GERI_CEKILME[Math.min(this._deneme, GERI_CEKILME.length - 1)];
    this._deneme++;
    this._durum('yeniden');
    const c = this.kayitliCihaz && this.kayitliCihaz.kimlik === this.izinliKimlik ? this.kayitliCihaz : { kimlik: this.izinliKimlik, ad: this.cihaz && this.cihaz.ad };
    this._yenidenT = this.zaman.setTimeout(() => { this._yenidenT = null; if (!this._elleKesildi) this.baglan(c); }, bek);
    return true;
  }
  _yenidenIptal() { if (this._yenidenT) { this.zaman.clearTimeout(this._yenidenT); this._yenidenT = null; } }

  /* ---------- batarya ---------- */
  _bataryaGeldi(y) { if (Number.isFinite(y) && y >= 0 && y <= 100) { this.batarya = y; this.emit('batarya', y); this._bildir(); } }
  async bataryaOku() {
    if (!this.bagli || !this.uyum || !this.uyum.batarya) return null;
    try { const y = await this.tasima.bataryaOku(); this._bataryaGeldi(y); return y; } catch (e) { return null; }
  }
  _bataryaBaslat() {
    this._bataryaDurdur();
    if (!this.uyum || !this.uyum.batarya) { this.batarya = null; return; }
    this.bataryaOku();
    const dong = () => { this._batT = this.zaman.setTimeout(() => { this.bataryaOku(); dong(); }, BATARYA_ARALIGI); };
    dong();
  }
  _bataryaDurdur() { if (this._batT) { this.zaman.clearTimeout(this._batT); this._batT = null; } }

  /* ---------- gelen veri ---------- */
  _gelen(b) {
    const zaman = this.simdi();
    const { cerceveler, cop } = this.birlestirici.ekle(b);
    if (cop.length) this._kaydet('gelen', 'Çerçeve dışı veri (' + cop.length + ' bayt)', cop);
    for (const c of cerceveler) {
      const cozum = coz(c);
      this._kaydet('gelen', aciklama(c), c);
      this.emit('cerceve', { bytes: c, cozum, zaman });
      const tus = tusOlayi(cozum);
      if (tus) this.emit('tus', { ...tus, zaman });
      // Saatin gönderdiği veri çerçevesi onaylanır; onaylanmazsa saat aynı çerçeveyi tekrar tekrar gönderir
      if (onayGerekir(cozum) && this.surucu.komutlar.onay && this.bagli) this._gonder(this.surucu.komutlar.onay(c)).catch(() => {});
    }
  }

  /* ---------- FitPro başlatma ---------- */
  // Gadgetbridge'in yaptığı gibi bağlanınca saat ayarı ve veri istekleri gönderilir (aralarında 200 ms). Yalnız gerçek
  // cihazda ve ayar açıksa. Sıra tek kuyruk işi olarak gider: kullanıcının komutları araya girmez, ardından gider.
  baslat() {
    const P = this.surucu.komutlar.baslatma;
    if (!P || !this.gercek || this.ayar.baslatma === false) return Promise.resolve(false);
    const paketler = P(new Date(this.simdi()));
    const bekle = (ms) => new Promise((r) => this.zaman.setTimeout(r, ms));
    const ara = this.surucu.baslatmaAraligi || 200;
    const is = this._kuyruk.then(async () => {
      for (const p of paketler) {
        if (!this.bagli) throw new Error('Saat bağlı değil');
        await this._yazHam(p);
        await bekle(ara);
      }
      this._kaydet('bilgi', `Başlatma sırası gönderildi (${paketler.length} paket, saat ayarı dahil)`);
      return true;
    });
    this._kuyruk = is.catch(() => {});
    return is.catch((e) => { this._kaydet('hata', 'Başlatma tamamlanamadı: ' + (e.message || e)); return false; });
  }
  async _yazHam(paket) {
    hedefKontrol(this.surucu, this.surucu.servis, this.surucu.yaz);
    const tur = paketKontrol(this.surucu, paket, { mtu: this.mtu });
    const parcalar = this.surucu.parcaBoyu ? parcala(paket, this.surucu.parcaBoyu) : [paket];
    for (const p of parcalar) await this.tasima.yaz(this.surucu.servis, this.surucu.yaz, p, { yanitsiz: !!this.ayar.yanitsizYaz });
    this._kaydet('giden', aciklama(paket), paket);
    return tur;
  }

  /* ---------- gönderme (sıralı + korumalı) ---------- */
  _gonder(paket) {
    const is = this._kuyruk.then(async () => {
      if (!this.bagli) throw new Error('Saat bağlı değil');
      // FitPro: çerçeve 20 baytlık parçalarla, sırayla yazılır (saat uzunluk alanına göre birleştirir)
      return this._yazHam(paket);
    });
    this._kuyruk = is.catch(() => {});
    return is.catch((e) => { this._kaydet('hata', 'Gönderilemedi: ' + (e.message || e), paket); throw e; });
  }
  // "Saati bul": saat 3 kez titrer ve arama ekranını açar. durdurMs sonra (bulDurdur varsa) ekran kapatılır.
  titret({ durdurMs = 2500 } = {}) {
    const is = this._gonder(this.surucu.komutlar.titresim());
    if (durdurMs > 0 && this.surucu.komutlar.bulDurdur) {
      is.then(() => { this.zaman.setTimeout(() => { if (this.bagli) this._gonder(this.surucu.komutlar.bulDurdur()).catch(() => {}); }, durdurMs); }, () => {});
    }
    return is;
  }
  mesaj(metin) {
    const r = this.surucu.komutlar.mesaj(metin, { mtu: this.mtu, buyukHarf: this.ayar.buyukHarf });
    if (!r.metin) return Promise.reject(new Error('Gönderilecek metin boş'));
    return this._gonder(r.paket).then(() => r);
  }
  // Etkisi doğrulanmamış komut: yalnız kullanıcı açıkça isterse (arayüz onay sorar)
  bildirimAyariGonder() { return this._gonder(this.surucu.komutlar.bildirimAyari()); }
}
