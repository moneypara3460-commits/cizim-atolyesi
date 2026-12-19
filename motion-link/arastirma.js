// MOTION CONTROL — sensör erişimi araştırma kaydı (saf JS; yalnız DİNLER, saate hiçbir komut göndermez).
// Amaç: saatin bileği hareket ettirince Bluetooth'tan kendiliğinden veri yollayıp yollamadığını görmek.
// Kullanım: "hareketsiz" aşamasında 10 sn bilek sabit, "hareket" aşamasında 10 sn bilek döndürülür. Analiz, yalnız
// hareket aşamasında gelen ya da hareketle değişen komut türlerini "aday" olarak listeler. Aday bulunması sensör
// verisinin çözüldüğü anlamına GELMEZ; yalnız sonraki doğrulama adımı için ipucudur.
import { hexe } from './protokol.js?v=20261219b';

export class SensorArastirma {
  constructor() { this.kayit = []; this.asama = null; this.sureler = { hareketsiz: 0, hareket: 0 }; this._bas = null; }
  basla(asama, t) { this.bitir(t); this.asama = asama; this._bas = t; }
  bitir(t) { if (this.asama && this._bas != null) this.sureler[this.asama] += Math.max(0, t - this._bas); this.asama = null; this._bas = null; }
  ekle({ cozum, bytes, zaman }) {
    if (!this.asama) return;
    this.kayit.push({ asama: this.asama, zaman, tamam: !!(cozum && cozum.tamam), komut: cozum && cozum.tamam ? cozum.komut : null, veri: cozum && cozum.tamam ? Array.from(cozum.veri) : Array.from(bytes || []) });
  }
  temizle() { this.kayit = []; this.sureler = { hareketsiz: 0, hareket: 0 }; this.asama = null; this._bas = null; }
  analiz() {
    const gruplar = new Map();
    for (const k of this.kayit) {
      const a = k.komut === null ? 'cozulemeyen' : '0x' + k.komut.toString(16).padStart(2, '0').toUpperCase();
      if (!gruplar.has(a)) gruplar.set(a, { hareketsiz: [], hareket: [] });
      gruplar.get(a)[k.asama].push(k);
    }
    const sn = (ms) => Math.max(ms / 1000, 1e-9);
    const degisim = (l) => { if (l.length < 2) return 0; const n = Math.max(...l.map((x) => x.veri.length)); let s = 0; for (let i = 0; i < n; i++) { const v = l.map((x) => x.veri[i] ?? 0); const m = v.reduce((a, b) => a + b, 0) / v.length; s += v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length; } return s / n; };
    const satirlar = [];
    for (const [komut, g] of gruplar) {
      const hzD = this.sureler.hareketsiz ? g.hareketsiz.length / sn(this.sureler.hareketsiz) : 0;
      const hzH = this.sureler.hareket ? g.hareket.length / sn(this.sureler.hareket) : 0;
      const dD = degisim(g.hareketsiz), dH = degisim(g.hareket);
      const aday = (hzH >= 2 && hzH > 2 * hzD) || (g.hareket.length >= 5 && dH > 4 * Math.max(dD, 0.5));
      satirlar.push({ komut, hareketsizAdet: g.hareketsiz.length, hareketAdet: g.hareket.length, hzHareketsiz: hzD, hzHareket: hzH, degisimHareketsiz: dD, degisimHareket: dH, aday, ornek: g.hareket[0] ? hexe(g.hareket[0].veri, ' ') : g.hareketsiz[0] ? hexe(g.hareketsiz[0].veri, ' ') : '' });
    }
    const adaylar = satirlar.filter((s) => s.aday);
    const sonuc = !this.kayit.length ? 'Saat bu sürede hiç veri göndermedi. Sensör verisi kendiliğinden gelmiyor; erişim için üreticinin komutu bilinmeli (doğrulanmadı).'
      : adaylar.length ? `${adaylar.length} aday komut türü bulundu (${adaylar.map((s) => s.komut).join(', ')}). Bu yalnız ipucudur; değerlerin ivme / jiroskop olduğu ayrıca doğrulanmalı.`
        : 'Gelen veri hareketle değişmiyor: sensör akışı bulunamadı.';
    return { satirlar, adaylar, sonuc, sureler: { ...this.sureler }, toplam: this.kayit.length };
  }
}
