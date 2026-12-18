// MOTION CONTROL — bilek hareketi işleme motoru (saf JS; tests/motion-link-hareket.test.mjs).
// Girdi: { t (ms), gx, gy, gz (jiroskop °/s), ax, ay, az (ivme, g) , kaynak: 'sim' | 'cihaz' }.
// Çıktı komutları: { tur: 'dondur' | 'tasi', dx, dy } (ekran pikseli), { tur: 'yakinlastir', yon: ±1 }, { tur: 'sec' }.
//
// DURUM: CELLY T-BEAT saatinin ham sensör verisini Bluetooth ile verdiği DOĞRULANMADI. Bu yüzden motor varsayılan olarak
// yalnız 'sim' kaynağını kabul eder; 'cihaz' kaynağı sürücüde hareketSensoru DOGRULANDI olmadan reddedilir.
// Zincir: kalibrasyon (sıfır sapması) → ölü bölge → One Euro süzgeci (titreşim azaltma) → hız sınırı → hassasiyet.
import { Yayici } from './yayici.js?v=20261219a';

export const VARSAYILAN = Object.freeze({
  mod: 'dondur',          // 'dondur' | 'tasi'
  hassasiyet: 1.0,        // derece başına piksel
  oluBolge: 4,            // °/s altındaki dönüş yok sayılır (el titremesi, saat oynaması)
  encokHiz: 360,          // °/s üstü kırpılır (ani savrulma)
  minKesim: 1.0,          // One Euro: durağanken kesim frekansı (Hz) — küçük: daha az titreme
  beta: 0.02,             // One Euro: hızlanınca gecikmeyi azaltma
  tersX: false, tersY: false,
  zoomEsik: 120,          // bilek çevirme (gz) bu °/s'yi aşınca bir yakınlaştırma adımı
  secEsik: 1.6,           // ivme büyüklüğü 1 g'den bu kadar g sapınca "seç" (hafif tıklatma / silkme)
  zamanAsimi: 500,        // ms: bu kadar örnek gelmezse hareket durdurulur
});
const ZOOM_ARA = 350, SEC_ARA = 900;

export class OneEuro {
  constructor(minKesim = 1, beta = 0, dKesim = 1) { this.minKesim = minKesim; this.beta = beta; this.dKesim = dKesim; this.x = null; this.dx = 0; this.t = null; }
  static a(kesim, dt) { const r = 2 * Math.PI * kesim * dt; return r / (r + 1); }
  sifirla() { this.x = null; this.dx = 0; this.t = null; }
  suz(x, t) {
    if (this.x === null || this.t === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-4, (t - this.t) / 1000); this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.a(this.dKesim, dt) * (dx - this.dx);
    const kesim = this.minKesim + this.beta * Math.abs(this.dx);
    this.x += OneEuro.a(kesim, dt) * (x - this.x);
    return this.x;
  }
}

// Hareketsiz tutulan bilekten sıfır sapması. ornekler: en az 20 örnek (~0,5 sn)
export function kalibrasyon(ornekler) {
  if (!Array.isArray(ornekler) || ornekler.length < 20) return { tamam: false, neden: 'Kalibrasyon için en az 20 örnek gerekir (bileği yarım saniye hareketsiz tut).' };
  const ort = (k) => ornekler.reduce((s, o) => s + (Number(o[k]) || 0), 0) / ornekler.length;
  const ss = (k, m) => Math.sqrt(ornekler.reduce((s, o) => s + ((Number(o[k]) || 0) - m) ** 2, 0) / ornekler.length);
  const b = { gx: ort('gx'), gy: ort('gy'), gz: ort('gz') };
  const sap = Math.max(ss('gx', b.gx), ss('gy', b.gy), ss('gz', b.gz));
  if (sap > 3) return { tamam: false, neden: `Kalibrasyon sırasında bilek hareket etti (sapma ${sap.toFixed(1)} °/s). Bileği sabit tutup tekrar dene.` };
  const ivmeVar = ornekler.some((o) => Number.isFinite(o.ax));
  if (ivmeVar) {
    const g = Math.hypot(ort('ax'), ort('ay'), ort('az'));
    if (g < 0.8 || g > 1.2) return { tamam: false, neden: `İvme ölçer yer çekimini ${g.toFixed(2)} g gösteriyor (1 g olmalı): birim ya da eksen yanlış.` };
  }
  return { tamam: true, sapma: b, gurultu: sap };
}

export class HareketMotoru extends Yayici {
  constructor(ayar = {}, { izinliKaynaklar = ['sim'] } = {}) {
    super();
    this.ayar = { ...VARSAYILAN, ...ayar };
    this.izinli = new Set(izinliKaynaklar);
    this.sapma = { gx: 0, gy: 0, gz: 0 }; this.kalibre = false;
    this.fx = new OneEuro(this.ayar.minKesim, this.ayar.beta); this.fy = new OneEuro(this.ayar.minKesim, this.ayar.beta);
    this.sonT = null; this.sonZoom = -Infinity; this.sonSec = -Infinity; this.calisiyor = false; this.reddedilen = 0;
  }
  ayarla(d) { Object.assign(this.ayar, d); this.fx = new OneEuro(this.ayar.minKesim, this.ayar.beta); this.fy = new OneEuro(this.ayar.minKesim, this.ayar.beta); }
  kalibreEt(ornekler) { const k = kalibrasyon(ornekler); if (k.tamam) { this.sapma = k.sapma; this.kalibre = true; } return k; }
  baslat() { this.calisiyor = true; this.sonT = null; this.fx.sifirla(); this.fy.sifirla(); this.emit('durum', { calisiyor: true }); }
  durdur(neden = '') { const c = this.calisiyor; this.calisiyor = false; this.sonT = null; this.fx.sifirla(); this.fy.sifirla(); if (c) { this.emit('dur', { neden }); this.emit('durum', { calisiyor: false, neden }); } }
  // Zaman aşımı denetimi: dışarıdan düzenli çağrılır (ör. her 100 ms)
  nabiz(t) { if (this.calisiyor && this.sonT !== null && t - this.sonT > this.ayar.zamanAsimi) this.durdur('Sensör verisi kesildi'); }

  besle(o) {
    if (!this.calisiyor || !o) return null;
    if (!this.izinli.has(o.kaynak)) { this.reddedilen++; return null; }
    const t = Number(o.t);
    if (!Number.isFinite(t)) return null;
    const A = this.ayar;
    const dt = this.sonT === null ? 0 : Math.min(0.1, Math.max(0, (t - this.sonT) / 1000));
    this.sonT = t;
    const ham = (k) => { let v = (Number(o[k]) || 0) - this.sapma[k]; if (Math.abs(v) < A.oluBolge) v = 0; return Math.max(-A.encokHiz, Math.min(A.encokHiz, v)); };
    const gx = ham('gx'), gy = ham('gy'), gz = ham('gz');
    // seç: ivme büyüklüğünde ani tepe
    if (Number.isFinite(o.ax) && Number.isFinite(o.ay) && Number.isFinite(o.az)) {
      const g = Math.hypot(o.ax, o.ay, o.az);
      if (Math.abs(g - 1) > A.secEsik && t - this.sonSec > SEC_ARA) { this.sonSec = t; this.fx.sifirla(); this.fy.sifirla(); const k = { tur: 'sec' }; this.emit('komut', k); return k; }
    }
    // yakınlaştır: bilek çevirme
    if (Math.abs(gz) > A.zoomEsik && t - this.sonZoom > ZOOM_ARA) { this.sonZoom = t; const k = { tur: 'yakinlastir', yon: gz > 0 ? 1 : -1 }; this.emit('komut', k); return k; }
    if (!dt) return null;
    const vx = this.fx.suz(gy, t), vy = this.fy.suz(gx, t);   // bilek sağa-sola (gy) → yatay, yukarı-aşağı (gx) → düşey
    const dx = (A.tersX ? -1 : 1) * vx * dt * A.hassasiyet, dy = (A.tersY ? -1 : 1) * vy * dt * A.hassasiyet;
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return null;
    const k = { tur: A.mod === 'tasi' ? 'tasi' : 'dondur', dx, dy };
    this.emit('komut', k);
    return k;
  }
}
