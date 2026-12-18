// MOTION CONTROL — bilek komutlarını 3B sahneye verir. Parmakla kontroldeki yapay işaretçiyi (hand/pointer.js) kullanır:
// sahnenin kendi fare işleyicileri (döndür = sol sürükle, taşı = sağ sürükle, tekerlek = yakınlaştır, tık = seç) olduğu gibi
// çalışır; app.js'ye dokunulmaz. Yalnız görünüm işlemleri yapılır; proje / model değiştiren hiçbir komut üretilmez.
import { SyntheticPointer } from '../hand/pointer.js?v=20261120e';

const BIRAK_MS = 300;

export class GorunumSurucusu {
  constructor(doc = document) {
    this.doc = doc; this.p = new SyntheticPointer(doc); this.s = null; this.t = null;
    this.p.ignore = (el) => !!(el.closest && el.closest('#ml-root'));
  }
  alan() {
    const v = this.doc.getElementById('view');
    if (!v) return null;
    const r = v.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
  }
  uygula(k) {
    const a = this.alan(); if (!a || !k) return false;
    if (k.tur === 'yakinlastir') { this.birak(); this.p.scroll(a.x, a.y, k.yon > 0 ? -1 : 1); return true; }
    if (k.tur === 'sec') { this.birak(); this.p.install(); try { this.p.press(a.x, a.y); this.p.release(a.x, a.y); } finally { this.p.uninstall(); } return true; }
    if (k.tur !== 'dondur' && k.tur !== 'tasi') return false;
    const btn = k.tur === 'tasi' ? 2 : 0, maske = btn === 2 ? 2 : 1;
    if (!this.s || this.s.btn !== btn) {
      this.birak();
      this.p.install();
      const hedef = this.p.hit(a.x, a.y);
      this.p.down = true; this.p.downTarget = hedef; this.p.captured = null; this.p.x = a.x; this.p.y = a.y;
      this.p.fire('pointerdown', hedef, a.x, a.y, { button: btn, buttons: maske });
      this.s = { btn, maske, x: a.x, y: a.y };
    }
    const r = a.r;
    this.s.x = Math.max(r.left + 2, Math.min(r.right - 2, this.s.x + k.dx));
    this.s.y = Math.max(r.top + 2, Math.min(r.bottom - 2, this.s.y + k.dy));
    this.p.x = this.s.x; this.p.y = this.s.y;
    this.p.fire('pointermove', this.p.captured || this.p.hit(this.s.x, this.s.y), this.s.x, this.s.y, { buttons: this.s.maske });
    clearTimeout(this.t); this.t = setTimeout(() => this.birak(), BIRAK_MS);
    return true;
  }
  // Sürüklemeyi bırakır (tık üretmez). Bağlantı kopunca, hakem izin vermeyince, motor durunca çağrılır.
  birak() {
    clearTimeout(this.t); this.t = null;
    if (!this.s) return;
    const s = this.s; this.s = null;
    const hedef = this.p.captured || this.p.hit(s.x, s.y);
    this.p.down = false;
    this.p.fire('pointerup', hedef, s.x, s.y, { button: s.btn, buttons: 0 });
    this.p.captured = null; this.p.downTarget = null; this.p.downAt = null;
    this.p.uninstall();
  }
}
