// Küçük olay yayıcı (tarayıcı ve Node'da aynı çalışır; EventTarget'e bağlı değil).
export class Yayici {
  constructor() { this._d = new Map(); }
  on(tur, fn) { if (!this._d.has(tur)) this._d.set(tur, new Set()); this._d.get(tur).add(fn); return () => this.off(tur, fn); }
  off(tur, fn) { const s = this._d.get(tur); if (s) s.delete(fn); }
  emit(tur, veri) {
    const s = this._d.get(tur); if (!s) return;
    for (const fn of [...s]) { try { fn(veri); } catch (e) { if (typeof console !== 'undefined') console.error('[motion-link]', tur, e); } }
  }
}
