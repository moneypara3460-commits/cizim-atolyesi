// Test için küçük bir AutoCAD 2000 (AC1015) DWG üretir: bir katman ("Kesim", renk 1), model uzayında LINE, CIRCLE, ARC,
// kapalı ve yaylı LWPOLYLINE, TEXT. Bit kodları Open Design Alliance DWG belgesindeki gibi (BS, BL, BD, DD, MS, MC, H, T).
// Okuyucunun bağımsız doğrulaması LibreDWG'nin örnek dosyalarıyla yerelde yapıldı (DXF eşleriyle karşılaştırma); bu üretici
// dosya biçimini ve bit kodlarını sabitler (CRC alanları sıfır; okuyucu CRC denetlemez).

class Yazar {
  constructor() { this.b = []; this.n = 0; }
  B(v) { const i = this.n >> 3; if (this.b.length <= i) this.b.push(0); if (v) this.b[i] |= 0x80 >> (this.n & 7); this.n++; }
  bits(v, k) { for (let i = k - 1; i >= 0; i--) this.B((v >> i) & 1); }
  BB(v) { this.bits(v, 2); }
  RC(v) { this.bits(v & 0xff, 8); }
  RS(v) { this.RC(v & 0xff); this.RC((v >> 8) & 0xff); }
  RL(v) { this.RS(v & 0xffff); this.RS((v >>> 16) & 0xffff); }
  RD(v) { const a = new Uint8Array(8); new DataView(a.buffer).setFloat64(0, v, true); for (const x of a) this.RC(x); }
  BS(v) { if (v === 0) this.BB(2); else if (v === 256) this.BB(3); else if (v > 0 && v < 256) { this.BB(1); this.RC(v); } else { this.BB(0); this.RS(v & 0xffff); } }
  BL(v) { if (v === 0) this.BB(2); else if (v > 0 && v < 256) { this.BB(1); this.RC(v); } else { this.BB(0); this.RL(v >>> 0); } }
  BD(v) { if (v === 1) this.BB(1); else if (v === 0) this.BB(2); else { this.BB(0); this.RD(v); } }
  DD(v, def) { if (v === def) this.BB(0); else { this.BB(3); this.RD(v); } }
  H(kod, v) { const by = []; while (v > 0) { by.unshift(v & 0xff); v = Math.floor(v / 256); } this.RC((kod << 4) | by.length); for (const x of by) this.RC(x); }
  T(s) { const by = [...new TextEncoder().encode(s)]; this.BS(by.length); for (const x of by) this.RC(x); }
  bytes() { return Uint8Array.from(this.b); }
}
const MS = (n) => { const o = []; do { let w = n & 0x7fff; n = Math.floor(n / 0x8000); if (n) w |= 0x8000; o.push(w & 0xff, w >> 8); } while (n); return o; };
const MC = (v, isaretli) => {
  const o = [], neg = v < 0; let a = Math.abs(v);
  for (;;) {
    if (isaretli ? a < 0x40 : a < 0x80) { o.push(a | (neg ? 0x40 : 0)); return o; }
    o.push((a & 0x7f) | 0x80); a = Math.floor(a / 128);
  }
};

// nesne: veri bitleri + tutamak akışı → [MS boy, baytlar, CRC]
function nesne(tur, h, veri, tutamaklar, varlik) {
  const w = new Yazar();
  w.BS(tur);
  const rlYer = w.n; w.RL(0);   // nesne boyu (bit) sonra yazılır
  w.H(0, h);
  w.BS(0);   // EED yok
  if (varlik) {
    w.B(0);    // önizleme yok
    w.BB(2);   // model uzayı
    w.BL(0);   // reaktör yok
    w.B(1);    // önceki / sonraki bağlantı yok
    w.BS(256); // renk: katmandan
    w.BD(1);   // çizgi tipi ölçeği
    w.BB(0); w.BB(0);   // çizgi tipi / çizim stili katmandan
    w.BS(0);   // görünür
    w.RC(0x1d); // çizgi kalınlığı: katmandan
  } else w.BL(0);
  veri(w);
  const bitBoyu = w.n;
  // RL'yi geri yaz
  const t = new Yazar(); t.RL(bitBoyu); const rl = t.bytes();
  for (let i = 0; i < 32; i++) { const bit = (rl[i >> 3] >> (7 - (i & 7))) & 1, k = rlYer + i, j = k >> 3, m = 0x80 >> (k & 7); if (bit) w.b[j] |= m; else w.b[j] &= ~m; }
  tutamaklar(w);
  const by = w.bytes();
  return Uint8Array.from([...MS(by.length), ...by, 0, 0]);
}

export function ornekDwg() {
  const K = 0x10;   // katman tutamağı
  const nes = [];
  nes.push([K, nesne(51, K, (w) => { w.T('Kesim'); w.B(0); w.BS(0); w.B(0); w.BS(0); w.BS(1); }, () => {}, false)]);
  const varlik = (tur, h, veri) => nes.push([h, nesne(tur, h, veri, (w) => { w.H(3, 0); w.H(5, K); }, true)]);
  // LINE (0,0) → (100,50)
  varlik(19, 0x20, (w) => { w.B(1); w.RD(0); w.DD(100, 0); w.RD(0); w.DD(50, 0); w.B(1); w.B(1); });
  // CIRCLE merkez (50,25) r 10
  varlik(18, 0x21, (w) => { w.BD(50); w.BD(25); w.BD(0); w.BD(10); w.B(1); w.B(1); });
  // ARC merkez (0,0) r 20, 0 → 90°
  varlik(17, 0x22, (w) => { w.BD(0); w.BD(0); w.BD(0); w.BD(20); w.B(1); w.B(1); w.BD(0); w.BD(Math.PI / 2); });
  // LWPOLYLINE kapalı: (200,0) (260,0) (260,40) (200,40); ilk kenar yarım daire (bulge 1)
  varlik(77, 0x23, (w) => { w.BS(16 | 512); w.BL(4); w.BL(4); w.RD(200); w.RD(0); for (const [x, y, px, py] of [[260, 0, 200, 0], [260, 40, 260, 0], [200, 40, 260, 40]]) { w.DD(x, px); w.DD(y, py); } for (const b of [1, 0, 0, 0]) w.BD(b); });
  // TEXT "ÇİZİM 42" (300,10) yükseklik 5
  varlik(1, 0x24, (w) => { w.RC(1 | 2 | 4 | 8 | 16 | 32 | 64 | 128); w.RD(300); w.RD(10); w.B(1); w.B(1); w.RD(5); w.T('CIZIM 42'); });
  // dosya: başlık (0x19 + 3 × 9 + CRC + sentinel), nesneler, nesne haritası
  const bas = 0x19 + 3 * 9 + 2 + 16;
  const govde = []; const yer = new Map();
  for (const [h, b] of nes) { yer.set(h, bas + govde.length); govde.push(...b); }
  const harita = []; let ph = 0, py = 0;
  for (const [h] of nes) { harita.push(...MC(h - ph, false), ...MC(yer.get(h) - py, true)); ph = h; py = yer.get(h); }
  const bol = [((harita.length + 2) >> 8) & 0xff, (harita.length + 2) & 0xff, ...harita, 0, 0, 0, 2, 0, 0];
  const mapYer = bas + govde.length;
  const u = new Uint8Array(mapYer + bol.length);
  u.set([...'AC1015'].map((c) => c.charCodeAt(0)), 0);
  u[0x0b] = 0x0f; u[0x0c] = 1;
  const dv = new DataView(u.buffer);
  dv.setUint16(0x13, 30, true); dv.setUint32(0x15, 3, true);
  const kay = [[0, 0, 0], [1, 0, 0], [2, mapYer, bol.length]];
  kay.forEach(([n, s, z], i) => { u[0x19 + i * 9] = n; dv.setUint32(0x19 + i * 9 + 1, s, true); dv.setUint32(0x19 + i * 9 + 5, z, true); });
  u.set(govde, bas); u.set(bol, mapYer);
  return u;
}
