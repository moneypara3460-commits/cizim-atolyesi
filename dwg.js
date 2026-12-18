// DWG okuyucu (kendi yazımımız; GPL kod kullanılmadı). İlk sürüm: AutoCAD 2000 / 2000i / 2002 (AC1015) ve R13 / R14
// (AC1012, AC1014) dosyaları — sıkıştırmasız biçim. Düzen: Open Design Alliance, "Open Design Specification for .dwg files"
// (açık belge): bit kodları (BS, BL, BD, DD, MC, MS, H, T), R13–R15 dosya düzeni (bölüm konumlayıcıları, nesne haritası),
// ortak varlık verisi ve varlık biçimleri.
// Çıktı: 2B çizim için { katmanlar, varliklar: [{ tur, katman, ... }], bloklar, uyarilar }; birimler dosyadaki gibi.
// Desteklenen varlıklar: LINE, CIRCLE, ARC, LWPOLYLINE, POLYLINE (2B) + VERTEX, POINT, ELLIPSE, TEXT, MTEXT (yalnız metin),
// INSERT (blok açılır, iç içe en çok 8 kat). Diğerleri sayılır ve "desteklenmeyen" diye bildirilir; tahmin yok.

export class DwgHatasi extends Error {}

// ---------- bit okuyucu ----------
class Bitler {
  constructor(u8, bayt = 0, bit = 0) { this.R15 = true; this.u = u8; this.p = bayt * 8 + bit; this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); }
  get bayt() { return this.p >> 3; }
  B() { const b = this.u[this.p >> 3]; if (b === undefined) throw new DwgHatasi('dosya beklenmedik yerde bitti'); const v = (b >> (7 - (this.p & 7))) & 1; this.p++; return v; }
  BB() { return (this.B() << 1) | this.B(); }
  RC() {
    const o = this.p >> 3, s = this.p & 7;
    if (o >= this.u.length) throw new DwgHatasi('dosya beklenmedik yerde bitti');
    let v = s ? ((this.u[o] << s) | ((this.u[o + 1] ?? 0) >> (8 - s))) & 0xff : this.u[o];
    this.p += 8; return v;
  }
  bytes(n) { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = this.RC(); return a; }
  RS() { const a = this.RC(), b = this.RC(); return (b << 8) | a; }
  RSs() { const v = this.RS(); return v & 0x8000 ? v - 0x10000 : v; }
  RL() { const a = this.RS(), b = this.RS(); return ((b << 16) | a) >>> 0; }
  RLs() { return this.RL() | 0; }
  RD() { const b = this.bytes(8); return new DataView(b.buffer).getFloat64(0, true); }
  BS() { const k = this.BB(); return k === 0 ? this.RSs() : k === 1 ? this.RC() : k === 2 ? 0 : 256; }
  BL() { const k = this.BB(); return k === 0 ? this.RLs() : k === 1 ? this.RC() : k === 2 ? 0 : (() => { throw new DwgHatasi('geçersiz BL'); })(); }
  BD() { const k = this.BB(); return k === 0 ? this.RD() : k === 1 ? 1 : k === 2 ? 0 : (() => { throw new DwgHatasi('geçersiz BD'); })(); }
  DD(def) {
    const k = this.BB();
    if (k === 0) return def;
    if (k === 3) return this.RD();
    const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, def, true);
    if (k === 1) { const n = this.bytes(4); b.set(n, 0); }
    else { const n = this.bytes(6); b[4] = n[0]; b[5] = n[1]; b.set(n.subarray(2), 0); }
    return new DataView(b.buffer).getFloat64(0, true);
  }
  BD3() { return [this.BD(), this.BD(), this.BD()]; }
  RD2() { return [this.RD(), this.RD()]; }
  BT() { if (!this.R15) return this.BD(); return this.B() ? 0 : this.BD(); }            // R2000+: kalınlık (1 → 0); R13–R14 BD
  BE() { if (!this.R15) return this.BD3(); return this.B() ? [0, 0, 1] : this.BD3(); }   // R2000+: ekstrüzyon (1 → 0,0,1); R13–R14 3BD
  MS() { let v = 0, s = 0; for (let i = 0; i < 4; i++) { const w = this.RS(); v += (w & 0x7fff) * 2 ** s; s += 15; if (!(w & 0x8000)) break; } return v; }
  H() { const b = this.RC(), kod = b >> 4, n = b & 15; let v = 0; for (let i = 0; i < n; i++) v = v * 256 + this.RC(); return { kod, v }; }
  T(cozucu) {
    if (this.yazi) return this.yazi.TU();   // 2007+: metinler ayrı "dizgi akışında" (UTF-16)
    if (this.utf16) return this.TU();   // 2007+ akışsız
    const n = this.BS(); if (n <= 0) return ''; const b = this.bytes(n); let e = b.length; while (e > 0 && b[e - 1] === 0) e--; return cozucu(b.subarray(0, e));
  }
  TU() { const n = this.BS(); let s = ''; for (let i = 0; i < n; i++) { const c = this.RS(); if (c) s += String.fromCharCode(c); } return s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); }   // BS boy + UTF-16
}
// modüler karakter (bayt hizalı, nesne haritasında)
// isaretli: son baytın 0x40 biti eksi işareti (konum farkı); işaretsiz (tutamak farkı) 7 bitin hepsi değer
function MC(u, o, isaretli = true) {
  let v = 0, s = 0, i = o, b;
  for (;;) {
    b = u[i++];
    if (b === undefined) throw new DwgHatasi('nesne haritası bozuk');
    if (b & 0x80) { v += (b & 0x7f) * 2 ** s; s += 7; continue; }
    if (!isaretli) return { v: v + (b & 0x7f) * 2 ** s, n: i - o };
    const neg = b & 0x40; v += (b & 0x3f) * 2 ** s;
    return { v: neg ? -v : v, n: i - o };
  }
}
function MSb(u, o) {   // bayt hizalı modüler short (nesne boyu)
  let v = 0, s = 0, i = o;
  for (;;) { const w = u[i] | (u[i + 1] << 8); i += 2; v += (w & 0x7fff) * 2 ** s; s += 15; if (!(w & 0x8000)) return { v, n: i - o }; }
}

// kod sayfası (header RS): 30 = ANSI_1252, 29 = ANSI_1251 … Türkçe 1254 = ANSI_1254 (kod 36?). Bilinmeyende latin1.
const KOD_SAYFASI = { 30: 'windows-1252', 29: 'windows-1251', 31: 'windows-1253', 32: 'windows-1254', 33: 'windows-1255', 34: 'windows-1256', 35: 'windows-1257', 36: 'windows-874', 37: 'shift_jis', 38: 'gbk', 39: 'euc-kr', 40: 'big5', 41: 'utf-16le' };
function cozucuYap(kodSayfasi) {
  let td = null;
  try { td = new TextDecoder(KOD_SAYFASI[kodSayfasi] || 'windows-1252'); } catch (e) { td = new TextDecoder('latin1'); }
  return (b) => {
    // \U+XXXX dizileri
    return td.decode(b).replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  };
}

// sabit nesne türleri (R13–R2000)
const TUR = { 1: 'TEXT', 2: 'ATTRIB', 3: 'ATTDEF', 4: 'BLOCK', 5: 'ENDBLK', 6: 'SEQEND', 7: 'INSERT', 8: 'MINSERT', 10: 'VERTEX_2D', 11: 'VERTEX_3D', 15: 'POLYLINE_2D', 16: 'POLYLINE_3D', 17: 'ARC', 18: 'CIRCLE', 19: 'LINE', 20: 'DIMENSION_ORDINATE', 21: 'DIMENSION_LINEAR', 22: 'DIMENSION_ALIGNED', 23: 'DIMENSION_ANG3PT', 24: 'DIMENSION_ANG2LN', 25: 'DIMENSION_RADIUS', 26: 'DIMENSION_DIAMETER', 27: 'POINT', 28: '3DFACE', 29: 'POLYLINE_PFACE', 30: 'POLYLINE_MESH', 31: 'SOLID', 32: 'TRACE', 33: 'SHAPE', 34: 'VIEWPORT', 35: 'ELLIPSE', 36: 'SPLINE', 37: 'REGION', 38: '3DSOLID', 39: 'BODY', 40: 'RAY', 41: 'XLINE', 42: 'DICTIONARY', 44: 'MTEXT', 45: 'LEADER', 46: 'TOLERANCE', 47: 'MLINE', 48: 'BLOCK_CONTROL', 49: 'BLOCK_HEADER', 50: 'LAYER_CONTROL', 51: 'LAYER', 77: 'LWPOLYLINE', 78: 'HATCH' };
const VARLIK = new Set([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 44, 45, 46, 47, 77, 78]);

// ---------- R2004+ kap: şifreli başlık, sayfalar, LZ77 türevi sıkıştırma ----------
// ODA belgesi bölüm 4: 0x80'deki 0x6C bayt LCG anahtar akışıyla (tohum 1, × 0x343FD + 0x269EC3, >> 16) XOR'lanır;
// sistem sayfaları (sayfa haritası 0x41630E3B, bölüm haritası 0x4163003B) ve veri sayfaları (başlığı 0x4164536B ^ adres ile
// maskeli, 0x4163043B) sıkıştırılmıştır (tür 2).
export function lz77Ac(src, o, n, boy) {
  const out = new Uint8Array(boy);
  let i = o, w = 0;
  const son = o + n;
  const oku = () => { if (i >= son) throw new DwgHatasi('sıkıştırılmış veri bitti'); return src[i++]; };
  const harf = (k) => { if (w + k > boy || i + k > son) throw new DwgHatasi('sıkıştırma: taşma'); out.set(src.subarray(i, i + k), w); i += k; w += k; };
  const uzun = (taban) => { let t = taban; for (;;) { const b = oku(); if (b) return t + b; t += 0xff; } };
  const uzunOfs = () => { const b = oku(); return b ? b : uzun(0xff); };
  // ilk bayt / maçtan sonra okunan bayt: 0x01–0x0F → +3 harf; 0x00 → uzun (0x0F + …) + 3; üst dört bit doluysa harf yok, bayt sonraki işlem kodu
  let geri = -1;
  const harfBoyu = (b) => { if (b >= 1 && b <= 0x0f) return b + 3; if (b === 0) return uzun(0x0f) + 3; geri = b; return 0; };
  harf(harfBoyu(oku()));
  for (;;) {
    const op = geri >= 0 ? geri : oku(); geri = -1;
    if (op === 0x11) break;
    let len, uz, lit;
    const ikiBayt = () => { const a = oku(), b = oku(); return [(a >> 2) | (b << 6), a & 3]; };
    if (op < 0x10) throw new DwgHatasi('sıkıştırma: geçersiz kod ' + op);
    if (op === 0x10) { len = uzunOfs() + 9; const t = ikiBayt(); uz = t[0] + 0x3fff; lit = t[1]; }
    else if (op <= 0x1f) { len = (op & 0x0f) + 2; const t = ikiBayt(); uz = t[0] + 0x3fff; lit = t[1]; }
    else if (op === 0x20) { len = uzunOfs() + 0x21; const t = ikiBayt(); uz = t[0]; lit = t[1]; }
    else if (op <= 0x3f) { len = op - 0x1e; const t = ikiBayt(); uz = t[0]; lit = t[1]; }
    else { len = ((op & 0xf0) >> 4) - 1; const b2 = oku(); uz = (b2 << 2) | ((op & 0x0c) >> 2); lit = op & 3; }
    // geri kopya: uz + 1 bayt geriden (bindirmeli olabilir)
    let k = w - uz - 1;
    if (k < 0 || w + len > boy) throw new DwgHatasi('sıkıştırma: geri başvuru dışarıda');
    for (let j = 0; j < len; j++) out[w++] = out[k++];
    if (lit === 0) lit = harfBoyu(oku());
    harf(lit);
  }
  return w === boy ? out : out.subarray(0, w);
}
function lcg(n) { const a = new Uint8Array(n); let s = 1; for (let i = 0; i < n; i++) { s = (Math.imul(s, 0x343fd) + 0x269ec3) >>> 0; a[i] = (s >>> 16) & 0xff; } return a; }
function r2004Bolumler(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const k = lcg(0x6c), h = new Uint8Array(0x6c);
  for (let i = 0; i < 0x6c; i++) h[i] = u[0x80 + i] ^ k[i];
  const hv = new DataView(h.buffer);
  if (String.fromCharCode(...h.subarray(0, 11)) !== 'AcFssFcAJMB') throw new DwgHatasi('DWG 2004+ başlığı çözülemedi (dosya bozuk ya da şifreli)');
  const sayfaHaritaAdr = Number(hv.getBigUint64(0x54, true)) + 0x100, bolumHaritaId = hv.getUint32(0x5c, true);
  const sistem = (adr, tip) => {
    if (dv.getUint32(adr, true) !== tip) throw new DwgHatasi('DWG sistem sayfası bozuk');
    const acik = dv.getUint32(adr + 4, true), sikisik = dv.getUint32(adr + 8, true), tur = dv.getUint32(adr + 12, true);
    return tur === 2 ? lz77Ac(u, adr + 20, sikisik, acik) : u.slice(adr + 20, adr + 20 + acik);
  };
  // sayfa haritası: (sayfa no, boy); adresler 0x100'den art arda
  const sh = sistem(sayfaHaritaAdr, 0x41630e3b), sv = new DataView(sh.buffer, sh.byteOffset, sh.byteLength);
  const sayfa = new Map(); let adr = 0x100;
  for (let o = 0; o + 8 <= sh.length;) {
    const no = sv.getInt32(o, true), boy = sv.getUint32(o + 4, true); o += 8;
    if (no < 0) o += 16; else sayfa.set(no, adr);
    adr += boy;
  }
  if (!sayfa.has(bolumHaritaId)) throw new DwgHatasi('DWG bölüm haritası bulunamadı');
  const bm = sistem(sayfa.get(bolumHaritaId), 0x4163003b), bv = new DataView(bm.buffer, bm.byteOffset, bm.byteLength);
  const nd = bv.getUint32(0, true), bolumler = {};
  let o = 20;
  for (let d = 0; d < nd; d++) {
    const boy = Number(bv.getBigUint64(o, true)), sayi = bv.getUint32(o + 8, true), enBuyuk = bv.getUint32(o + 12, true), sik = bv.getUint32(o + 20, true), sifreli = bv.getUint32(o + 28, true);
    const ad = String.fromCharCode(...bm.subarray(o + 32, o + 96)).replace(/\0.*$/s, '');
    o += 96;
    const sayfalar = [];
    for (let j = 0; j < sayi; j++) { sayfalar.push({ no: bv.getUint32(o, true), veri: bv.getUint32(o + 4, true), bas: Number(bv.getBigUint64(o + 8, true)) }); o += 16; }
    if (!ad || !boy) continue;
    if (sifreli === 1) { bolumler[ad] = null; continue; }
    const out = new Uint8Array(boy);
    for (const P of sayfalar) {
      const a = sayfa.get(P.no); if (a == null) continue;
      // 32 baytlık sayfa başlığı: her 4 bayt 0x4164536B ^ adres ile XOR
      const m = (0x4164536b ^ a) >>> 0, sv2 = new DataView(u.buffer, u.byteOffset + a, 32), hd = [];
      for (let w = 0; w < 8; w++) hd.push((sv2.getUint32(w * 4, true) ^ m) >>> 0);
      const veriBoy = hd[2], bas = hd[4] + hd[5] * 2 ** 32;
      const kac = Math.min(enBuyuk, boy - bas);
      if (kac <= 0) continue;
      const parca = sik === 2 ? lz77Ac(u, a + 32, veriBoy, enBuyuk) : u.subarray(a + 32, a + 32 + kac);
      out.set(parca.subarray(0, Math.min(kac, parca.length)), bas);
    }
    bolumler[ad] = out;
  }
  return bolumler;
}

// ---------- dosya düzeni ----------
export function dwgSurumu(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return String.fromCharCode(...u.subarray(0, 6));
}

function haritaOku(u, o, son) {   // nesne haritası: bölüm bölüm (RS büyük sonlu boy, MC tutamak farkı, MC konum farkı, CRC)
  const harita = new Map();
  while (o < son) {
    const boy = (u[o] << 8) | u[o + 1];
    if (boy <= 2) break;
    let i = o + 2, h = 0, yer = 0;
    const bitis = o + boy;
    while (i < bitis) {
      const a = MC(u, i, false); i += a.n; const b = MC(u, i); i += b.n;
      h += a.v; yer += b.v; harita.set(h, yer);
    }
    o = bitis + 2;   // CRC
  }
  return harita;
}
function sinifOku(u, b0, coz, R18) {   // b0: sınıf bölümü (16 bayt sentinelden sonra RL boy)
  const siniflar = new Map();
  try {
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), boy = dv.getUint32(b0, true), r = new Bitler(u, b0 + 4), bit = (b0 + 4 + boy) * 8;
    if (R18) { r.BS(); r.RC(); r.RC(); r.B(); }   // 2004+: en büyük sınıf no, 0, 0, doğru
    while (r.p < bit - 8) {
      const no = r.BS(); r.BS(); r.T(coz); r.T(coz); const dxf = r.T(coz); r.B(); const id = r.BS();
      if (R18) { r.BL(); r.BL(); r.BL(); r.BL(); r.BL(); }   // örnek sayısı, sürüm, bakım sürümü, bilinmeyen × 2
      siniflar.set(no, { ad: dxf, varlik: id === 0x1f2 });
    }
  } catch (e) { /* sınıf bölümü okunamadı: sınıf varlıkları adsız kalır */ }
  return siniflar;
}
export function dwgOku(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const ver = dwgSurumu(u);
  const ADLAR = { AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' };
  if (!['AC1012', 'AC1014', 'AC1015', 'AC1018', 'AC1024', 'AC1027', 'AC1032'].includes(ver)) {
    if (ADLAR[ver]) throw new DwgHatasi('Bu DWG AutoCAD ' + ADLAR[ver] + ' biçiminde. Bu biçim henüz okunmuyor (okunanlar: AutoCAD 2018, 2013, 2010, 2004, 2000, R14, R13). Dosyayı AutoCAD / ücretsiz DWG dönüştürücüyle "AutoCAD 2018 DWG" ya da DXF olarak kaydet.');
    throw new DwgHatasi('DWG dosyası tanınmadı (' + ver.replace(/[^\x20-\x7e]/g, '?') + ').');
  }
  const R24 = ['AC1024', 'AC1027', 'AC1032'].includes(ver), R27 = ver === 'AC1027' || ver === 'AC1032';
  const R18 = ver === 'AC1018' || R24, R15 = ver === 'AC1015' || R18;
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const kodSayfasi = dv.getUint16(0x13, true), coz = cozucuYap(kodSayfasi);
  let nesneU, harita, siniflar;
  if (R18) {
    const B = r2004Bolumler(u);
    if (!B['AcDb:Handles'] || !B['AcDb:AcDbObjects']) throw new DwgHatasi(B['AcDb:AcDbObjects'] === null ? 'DWG parolayla şifrelenmiş: açılamaz.' : 'DWG 2004: nesne bölümleri bulunamadı');
    harita = haritaOku(B['AcDb:Handles'], 0, B['AcDb:Handles'].length);
    siniflar = !R24 && B['AcDb:Classes'] && B['AcDb:Classes'].length > 20 ? sinifOku(B['AcDb:Classes'], 16, coz, true) : new Map();   // 2010+ sınıf adları dizgi akışında: yalnız numara
    nesneU = B['AcDb:AcDbObjects'];
  } else {
    const n = dv.getUint32(0x15, true);
    const bolum = {};
    for (let i = 0; i < n; i++) { const o = 0x19 + i * 9; bolum[u[o]] = { yer: dv.getUint32(o + 1, true), boy: dv.getUint32(o + 5, true) }; }
    if (!bolum[2]) throw new DwgHatasi('nesne haritası bulunamadı');
    harita = haritaOku(u, bolum[2].yer, bolum[2].yer + bolum[2].boy);
    siniflar = bolum[1] && bolum[1].boy > 34 ? sinifOku(u, bolum[1].yer + 16, coz, false) : new Map();
    nesneU = u;
  }
  const opts = { R15, R18, R24, R27, coz, siniflar };
  const nesneler = new Map();
  const hatalar = [];
  for (const [h, yer] of harita) {
    try { const ob = nesneOku(nesneU, yer, h, opts); if (ob) nesneler.set(h, ob); }
    catch (e) { hatalar.push({ h, mesaj: String(e.message || e), tur: e.tur }); }
  }
  return cizimeCevir(nesneler, hatalar, ver);
}

// ---------- nesneler ----------
function tutamak(ref, sahip) {   // göreli tutamak çözümü
  switch (ref.kod) {
    case 6: return sahip + 1;
    case 8: return sahip - 1;
    case 0xa: return sahip + ref.v;
    case 0xc: return sahip - ref.v;
    default: return ref.v;
  }
}

function nesneOku(u, yer, h, { R15, R18, R24, R27, coz, siniflar }) {
  const m = MSb(u, yer);
  let bas = yer + m.n;
  const boy = m.v;
  let tur, bitBoyu = 0;
  let r;
  if (R24) {
    // 2010+: MC tutamak akışı boyu (bit), nesne türü BOT; tutamaklar = boy × 8 − tutamak akışı
    const hs = MC(u, bas, false); bas += hs.n;
    r = new Bitler(u, bas); r.utf16 = true;
    const k = r.BB(); tur = k === 0 ? r.RC() : k === 1 ? r.RC() + 0x1f0 : r.RS();
    bitBoyu = boy * 8 - hs.v;   // MS boyu MC'den sonraki baytlar
    // dizgi akışı: tutamaklardan önceki son bit "var" bayrağı; boyu ondan 16 bit önce (0x8000 → 16 bit daha)
    let son = bitBoyu - 1;
    const sb = new Bitler(u, bas); sb.p = bas * 8 + son;
    if (sb.B()) {
      sb.p = bas * 8 + son - 16; son -= 16;
      let n = sb.RS();
      if (n & 0x8000) { son -= 16; sb.p = bas * 8 + son; const hi = sb.RS(); n = (n & 0x7fff) | (hi << 15); }
      const ys = new Bitler(u, bas); ys.p = bas * 8 + son - n;
      r.yazi = ys;
    }
  } else {
    r = new Bitler(u, bas);
    tur = r.BS();
    if (R15) bitBoyu = r.RL();   // tutamaklardan önceki veri (bit), nesne başından
  }
  const kendi = r.H().v;
  // genişletilmiş varlık verisi (EED): atla
  for (let g = 0; g < 4096; g++) { const n = r.BS(); if (!n) break; r.H(); r.p += n * 8; }
  const sinif = tur >= 500 ? siniflar.get(tur) : null;
  try { return nesneGovde(u, bas, r, tur, bitBoyu, kendi || h, R15, R18, coz, sinif, R24, R27); } catch (e) { e.tur = TUR[tur] || (sinif && sinif.ad) || tur; throw e; }
}
function nesneGovde(u, bas, r, tur, bitBoyu, h, R15, R18, coz, sinif, R24, R27) {
  const varlikMi = VARLIK.has(tur) || !!(sinif && sinif.varlik);
  if (!R15 && !varlikMi) bitBoyu = r.RL();   // R13–R14 nesne: boy (bit) EED'den sonra
  const SINIF_KOD = { LWPLINE: 77, LWPOLYLINE: 77, HATCH: 78 };   // R14'te sınıf olarak kayıtlı bilinen varlıklar
  const ob = { h, tur: sinif && SINIF_KOD[sinif.ad] ? SINIF_KOD[sinif.ad] : tur, ad: TUR[tur] || (sinif ? sinif.ad : tur >= 500 ? 'SINIF_' + tur : 'TUR_' + tur) };
  if (sinif && SINIF_KOD[sinif.ad]) ob.ad = TUR[SINIF_KOD[sinif.ad]];
  if (varlikMi) {
    if (r.B()) { const n = r.RL(); r.p += n * 8; }   // önizleme resmi
    if (!R15) bitBoyu = r.RL();   // R13–R14 varlık: boy (bit) resimden sonra
    const entmode = r.BB();
    const nReakt = r.BL();
    const xdicYok = R18 ? r.B() : 0;   // 2004+: genişletilmiş sözlük yok
    if (R27) r.B();   // 2013+: ikili veri (DS) var mı
    const ltKatmandan = R15 ? 1 : r.B();   // R13–R14: çizgi tipi katmandan mı
    const baglantisiz = R18 ? 1 : r.B();   // R13–R2000: nolinks (2004+ önceki / sonraki bağlantısı yok)
    let renk = r.BS(), renkKitabi = false;
    if (R18) {   // ENC: üst bitler bayrak — 0x8000 RGB (BL) + ad bayt; 0x4000 renk kitabı tutamağı; 0x2000 saydamlık (BL)
      const f = renk & 0xe000; renk &= 0x1ff;
      if (f & 0x8000) { r.BL(); r.RC(); }
      if (f & 0x4000) renkKitabi = true;
      if (f & 0x2000) r.BL();
    }
    r.BD();   // çizgi tipi ölçeği
    let ltFlag = 0, psFlag = 0, matFlag = 0, gs = [0, 0, 0];
    if (R15) { ltFlag = r.BB(); psFlag = r.BB(); }
    if (R24) { matFlag = r.BB(); r.RC(); gs = [r.B(), r.B(), r.B()]; }   // 2007+: malzeme bayrağı, gölge; 2010+: görsel stiller
    r.BS();   // görünmezlik
    if (R15) r.RC();   // çizgi kalınlığı
    Object.assign(ob, { varlik: true, entmode, renk: renk < 0 ? -renk : renk, kapali: renk < 0 });
    r.R15 = R15; r.R27 = R27;
    varlikVerisi(r, ob, coz);
    // tutamaklar
    const t = new Bitler(u, bas); t.p = bas * 8 + bitBoyu;
    try {
      if (entmode === 0) ob.sahip = tutamak(t.H(), ob.h);
      for (let i = 0; i < nReakt; i++) t.H();
      if (!xdicYok) t.H();   // xdic
      if (renkKitabi) t.H();
      if (!R15) { ob.katmanH = tutamak(t.H(), ob.h); if (!ltKatmandan) t.H(); if (!baglantisiz) { t.H(); t.H(); } }
      else { ob.katmanH = tutamak(t.H(), ob.h); if (ltFlag === 3) t.H(); if (!baglantisiz) { t.H(); t.H(); } if (matFlag === 3) t.H(); if (psFlag === 3) t.H(); for (const g of gs) if (g) t.H(); }
      tutamakVerisi(t, ob);
    } catch (e) { /* tutamak bölümü okunamadı: katman 0 sayılır */ }
    return ob;
  }
  // tablo nesneleri: yalnız gerekenler
  if (tur === 49 || tur === 51) {
    r.BL();   // reaktör sayısı
    if (R18) r.B();   // 2004+: xdic yok bayrağı
    if (R27) r.B();   // 2013+: ikili veri var mı
    if (tur === 51) {
      ob.ad2 = r.T(coz); r.B(); if (!R24) r.BS(); r.B();   // 64-bit, xref indeksi (2007+ yok), xdep
      const f = r.BS(); ob.donuk = !!(f & 1); ob.kapali = false;
      ob.renk = r.BS();
      if (ob.renk < 0) { ob.kapali = true; ob.renk = -ob.renk; }
      if (R18) {   // CMC (2004+): RGB alanının üst baytı 0xC3 → ACI rengi alt baytta; 0xC2 → gerçek renk (ACI yok, 7 sayılır)
        const rgb = r.BL() >>> 0, bt = r.RC(); if (bt & 1) r.T(coz); if (bt & 2) r.T(coz);
        if (rgb >>> 24 === 0xc3) ob.renk = rgb & 0xff; else if (rgb >>> 24 === 0xc2) ob.renk = 7;
      }
    } else {
      ob.ad2 = r.T(coz); r.B(); if (!R24) r.BS(); r.B();   // ad, 64-bit, xref indeksi (2007+ yok), xdep
      r.B(); r.B(); r.B(); r.B();   // anonim, özellikli, xref, üstüne bindirilmiş
      if (R15) r.B();   // yüklü
      if (R18) r.BL();   // 2004+: sahip olunan nesne sayısı
      ob.taban = r.BD3();
    }
    return ob;
  }
  return ob;
}

// varlık verisi (R2000 düzeni; R13–R14 farkları: LINE yine aynı, kalınlık / ekstrüzyon BD / 3BD)
function varlikVerisi(r, ob, coz) {
  switch (ob.tur) {
    case 19: {   // LINE
      if (!r.R15) { ob.a = r.BD3(); ob.b = r.BD3(); r.BD(); ob.ext = r.BD3(); return; }
      const z = r.B(), x1 = r.RD(), x2 = r.DD(x1), y1 = r.RD(), y2 = r.DD(y1);
      let z1 = 0, z2 = 0; if (!z) { z1 = r.RD(); z2 = r.DD(z1); }
      ob.a = [x1, y1, z1]; ob.b = [x2, y2, z2]; r.BT(); ob.ext = r.BE(); return;
    }
    case 18: ob.c = r.BD3(); ob.r = r.BD(); r.BT(); ob.ext = r.BE(); return;   // CIRCLE
    case 17: ob.c = r.BD3(); ob.r = r.BD(); r.BT(); ob.ext = r.BE(); ob.a0 = r.BD(); ob.a1 = r.BD(); return;   // ARC
    case 27: ob.p = r.BD3(); r.BT(); ob.ext = r.BE(); r.BD(); return;   // POINT
    case 31: case 32: { r.BT(); const z = r.BD(); ob.kose = [r.RD2(), r.RD2(), r.RD2(), r.RD2()].map((q) => [q[0], q[1], z]); ob.ext = r.BE(); return; }   // SOLID / TRACE
    case 35: ob.c = r.BD3(); ob.ax = r.BD3(); ob.ext = r.BD3(); ob.oran = r.BD(); ob.a0 = r.BD(); ob.a1 = r.BD(); return;   // ELLIPSE
    case 11: ob.bayrak = r.RC(); ob.p = r.BD3(); return;   // VERTEX_3D
    case 16: r.RC(); ob.bayrak = r.RC(); return;   // POLYLINE_3D: eğri bayrakları, kapalı bayrağı (1)
    case 28: {   // 3DFACE (R2000): bayraksız mı, z sıfır mı, köşeler (sonrakiler öncekine göre DD)
      if (!r.R15) { ob.kose = [r.BD3(), r.BD3(), r.BD3(), r.BD3()]; r.BS(); return; }
      const bayraksiz = r.B(), zs = r.B();
      const k1 = [r.RD(), r.RD(), zs ? 0 : r.RD()];
      const k = [k1]; for (let i = 0; i < 3; i++) { const q = k[k.length - 1]; k.push([r.DD(q[0]), r.DD(q[1]), r.DD(q[2])]); }
      if (!bayraksiz) r.BS();
      ob.kose = k; return;
    }
    case 36: {   // SPLINE
      const sen = r.BL();
      let sf = 0;
      if (r.R27) { sf = r.BL(); r.BL(); }   // 2013+: spline bayrakları, düğüm parametresi
      ob.derece = r.BL();
      if (sen === 2 || (r.R27 && (sf & 1))) {   // uydurma noktalı (2013+: yöntem bayrakta)
        r.BD(); r.BD3(); r.BD3(); const n = r.BL(); if (n > 1e5) throw new DwgHatasi('SPLINE bozuk');
        ob.uydur = []; for (let i = 0; i < n; i++) ob.uydur.push(r.BD3());
      } else {
        if (r.R27) ob.kapaliS = !!(sf & 4); else { r.B(); ob.kapaliS = r.B(); r.B(); }   // 2013+: rasyonel / kapalı / periyodik bayraklarda
        r.BD(); r.BD();
        const nk = r.BL(), nc = r.BL(), w = r.B();
        if (nk > 1e5 || nc > 1e5) throw new DwgHatasi('SPLINE bozuk');
        ob.dugum = []; for (let i = 0; i < nk; i++) ob.dugum.push(r.BD());
        ob.kontrol = []; ob.agirlik = [];
        for (let i = 0; i < nc; i++) { ob.kontrol.push(r.BD3()); ob.agirlik.push(w ? r.BD() : 1); }
        const nf = r.BL(); if (nf > 1e5) throw new DwgHatasi('SPLINE bozuk');
        for (let i = 0; i < nf; i++) r.BD3();
      }
      return;
    }
    case 45: {   // LEADER: noktalar
      r.B(); r.BS(); r.BS(); const n = r.BL(); if (n > 1e5) throw new DwgHatasi('LEADER bozuk');
      ob.pts = []; for (let i = 0; i < n; i++) ob.pts.push(r.BD3());
      return;
    }
    case 77: {   // LWPOLYLINE
      const f = r.BS();
      if (f & 4) r.BD();
      ob.elev = f & 8 ? r.BD() : 0;
      if (f & 2) r.BD();
      ob.ext = f & 1 ? r.BD3() : [0, 0, 1];
      const np = r.BL(), nb = f & 16 ? r.BL() : 0, nw = f & 32 ? r.BL() : 0;
      if (np > 1e6 || nb > 1e6 || nw > 1e6) throw new DwgHatasi('LWPOLYLINE bozuk');
      const pts = [];
      if (np) { let p = r.RD2(); pts.push(p); for (let i = 1; i < np; i++) { p = r.R15 ? [r.DD(p[0]), r.DD(p[1])] : r.RD2(); pts.push(p); } }
      const bulge = []; for (let i = 0; i < nb; i++) bulge.push(r.BD());
      for (let i = 0; i < nw; i++) { r.BD(); r.BD(); }
      ob.pts = pts; ob.bulge = bulge; ob.kapaliPl = !!(f & 512); return;
    }
    case 15: {   // POLYLINE_2D
      ob.bayrak = r.BS(); r.BS(); r.BD(); r.BD(); r.BT(); ob.elev = r.BD(); ob.ext = r.BE(); return;
    }
    case 10: {   // VERTEX_2D
      ob.bayrak = r.RC(); ob.p = r.BD3();
      const sw = r.BD(); if (sw >= 0) r.BD();
      ob.bulge = r.BD(); return;
    }
    case 1: case 2: case 3: {   // TEXT / ATTRIB / ATTDEF
      if (!r.R15) {
        const elev = r.BD(), ins = r.RD2(), al = r.RD2(); ob.ext = r.BD3(); r.BD(); r.BD(); ob.aci = r.BD(); ob.yuk = r.BD(); ob.genis = r.BD();
        ob.metin = r.T(coz); r.BS(); ob.yatay = r.BS(); ob.dikey = r.BS(); ob.p = [ins[0], ins[1], elev]; ob.hiza = al; return;
      }
      const df = r.RC();
      const elev = df & 1 ? 0 : r.RD();
      const ins = r.RD2();
      const al = df & 2 ? ins : [r.DD(ins[0]), r.DD(ins[1])];
      ob.ext = r.BE(); r.BT();
      if (!(df & 4)) r.RD();
      ob.aci = df & 8 ? 0 : r.RD();
      ob.yuk = r.RD();
      ob.genis = df & 16 ? 1 : r.RD();
      ob.metin = r.T(coz);
      if (!(df & 32)) r.BS();
      ob.yatay = df & 64 ? 0 : r.BS();
      ob.dikey = df & 128 ? 0 : r.BS();
      ob.p = [ins[0], ins[1], elev]; ob.hiza = al;
      return;
    }
    case 44: {   // MTEXT
      ob.p = r.BD3(); ob.ext = r.BD3(); ob.xdir = r.BD3(); r.BD();   // genişlik
      ob.yuk = r.BD(); ob.baglanti = r.BS(); r.BS(); r.BD(); r.BD();
      ob.metin = r.T(coz); return;
    }
    case 7: {   // INSERT
      ob.p = r.BD3();
      if (!r.R15) { ob.olcek = r.BD3(); ob.aci = r.BD(); ob.ext = r.BD3(); ob.ozellik = r.B(); return; }
      const sf = r.BB();
      let sx = 1, sy = 1, sz = 1;
      if (sf === 0) { sx = r.RD(); sy = r.DD(sx); sz = r.DD(sx); } else if (sf === 1) { sy = r.DD(1); sz = r.DD(1); } else if (sf === 2) { sx = r.RD(); sy = sz = sx; }
      ob.olcek = [sx, sy, sz]; ob.aci = r.BD(); ob.ext = r.BD3(); ob.ozellik = r.B(); return;
    }
    default: return;
  }
}
// varlık türüne özgü tutamaklar (ortak tutamaklardan sonra)
function tutamakVerisi(t, ob) {
  if (ob.tur === 7) ob.blokH = tutamak(t.H(), ob.h);
  else if (ob.tur >= 20 && ob.tur <= 26) { t.H(); ob.blokH = tutamak(t.H(), ob.h); }   // ölçü: ölçü stili, çizimi tutan anonim blok
}

// ---------- 2B çizime çevir ----------
function cizimeCevir(nes, hatalar, ver) {
  const katmanAd = (h) => { const o = nes.get(h); return o && o.ad2 != null ? o.ad2 : '0'; };
  const blokAd = (h) => { const o = nes.get(h); return o && o.ad2 != null ? o.ad2 : '?'; };
  // blok içerikleri: sahibi blok başlığı olan varlıklar (entmode 0); model uzayı entmode 2
  const blokIci = new Map(), model = [], kagit = [];
  if (globalThis.__dbg) for (const o of nes.values()) if (o.varlik || o.tur > 47) globalThis.__dbg.push([o.h.toString(16), o.ad, o.entmode, o.sahip && o.sahip.toString(16)]);
  const desteksiz = new Map();
  for (const o of nes.values()) {
    if (!o.varlik) continue;
    if (o.tur === 4 || o.tur === 5 || o.tur === 6) continue;
    if (o.entmode === 2) model.push(o);
    else if (o.entmode === 1) kagit.push(o);
    else if (o.sahip != null) { if (!blokIci.has(o.sahip)) blokIci.set(o.sahip, []); blokIci.get(o.sahip).push(o); }
  }
  // POLYLINE_2D köşeleri: VERTEX'ler sahibi polyline olan varlıklar (entmode 0, sahip = polyline)
  const kat = (o) => katmanAd(o.katmanH);
  const varliklar = [];
  // Güvenlik: iç içe bloklar (8 kat) paylaşılınca varlık sayısı üstel büyüyebilir (1000 ekleme × 1000 × …): toplam iş sınırlı
  let adim = 0;
  const ekle = (o, M, katman, derin) => {
    if (++adim > 2_000_000) throw new Error('Çizim çok büyük ya da bloklar aşırı iç içe (en çok 2 milyon varlık açılır).');
    const K = (p) => carp(M, p);
    switch (o.tur) {
      case 19: varliklar.push({ tur: 'cizgi', katman, a: K(o.a), b: K(o.b) }); break;
      case 18: varliklar.push({ tur: 'daire', katman, ...yay(M, o.c, o.r, 0, Math.PI * 2, o.ext) }); break;
      case 17: varliklar.push({ tur: 'yay', katman, ...yay(M, o.c, o.r, o.a0, o.a1, o.ext) }); break;
      case 27: varliklar.push({ tur: 'nokta', katman, p: K(o.p) }); break;
      case 16: {
        const vs = (blokIci.get(o.h) || []).filter((v) => v.tur === 11).sort((x, y) => x.h - y.h);
        varliklar.push({ tur: 'coklu', katman, pts: vs.map((v) => K(v.p)), bulge: vs.map(() => 0), kapali: !!(o.bayrak & 1) });
        break;
      }
      case 28: { const k = o.kose.filter((q, i) => i < 3 || q.some((x, j) => Math.abs(x - o.kose[2][j]) > 1e-12)); varliklar.push({ tur: 'coklu', katman, pts: k.map(K), bulge: k.map(() => 0), kapali: true }); break; }
      case 36: { const pts = splineNoktalari(o); if (pts.length > 1) varliklar.push({ tur: 'coklu', katman, pts: pts.map(K), bulge: pts.map(() => 0), kapali: false, yaklasik: true }); break; }
      case 45: if (o.pts.length > 1) varliklar.push({ tur: 'coklu', katman, pts: o.pts.map(K), bulge: o.pts.map(() => 0), kapali: false, ok: true }); break;
      case 31: case 32: { const z = ocs(o.ext), k = o.kose; varliklar.push({ tur: 'coklu', katman, pts: [k[0], k[1], k[3], k[2]].map((q) => K(z(q))), bulge: [0, 0, 0, 0], kapali: true }); break; }
      case 35: varliklar.push({ tur: 'elips', katman, c: K(o.c), ax: vek(M, o.ax), oran: o.oran, a0: o.a0, a1: o.a1 }); break;
      case 77: {
        const z = ocs(o.ext);
        const pts = o.pts.map((p) => K(z([p[0], p[1], o.elev])));
        varliklar.push({ tur: 'coklu', katman, pts, bulge: o.pts.map((_, i) => o.bulge[i] || 0), kapali: o.kapaliPl });
        break;
      }
      case 15: {
        const vs = (blokIci.get(o.h) || []).filter((v) => v.tur === 10 && !(v.bayrak & 16)).sort((x, y) => x.h - y.h);
        const z = ocs(o.ext);
        varliklar.push({ tur: 'coklu', katman, pts: vs.map((v) => K(z([v.p[0], v.p[1], o.elev]))), bulge: vs.map((v) => v.bulge || 0), kapali: !!(o.bayrak & 1) });
        break;
      }
      case 1: case 2: if (o.metin) varliklar.push({ tur: 'yazi', katman, p: K(ocs(o.ext)(o.p)), yuk: o.yuk * olcekOf(M), aci: o.aci + aciOf(M), metin: o.metin }); break;
      case 44: varliklar.push({ tur: 'yazi', katman, p: K(o.p), yuk: o.yuk * olcekOf(M), aci: Math.atan2(o.xdir[1], o.xdir[0]) + aciOf(M), metin: mtextDuz(o.metin) }); break;
      case 7: {
        if (derin >= 8) break;
        const ic = blokIci.get(o.blokH) || [];
        const z = ocs(o.ext), P = z(o.p);
        const c = Math.cos(o.aci), s = Math.sin(o.aci);
        // ekleme: önce blok taban noktası çıkarılır, sonra ölçek, dönme, yerleştirme
        const bh = nes.get(o.blokH), B0 = (bh && bh.taban) || [0, 0, 0];
        const L = [o.olcek[0] * c, -o.olcek[1] * s, 0, P[0], o.olcek[0] * s, o.olcek[1] * c, 0, P[1], 0, 0, o.olcek[2], P[2]];
        const M2 = birlestir(birlestir(M, L), [1, 0, 0, -B0[0], 0, 1, 0, -B0[1], 0, 0, 1, -B0[2]]);
        for (const q of ic) { if (q.tur === 10 || q.tur === 11 || q.tur === 3) continue; ekle(q, M2, q.katmanH && katmanAd(q.katmanH) !== '0' ? kat(q) : katman, derin + 1); }
        // özellik değerleri (ATTRIB): eklemeye ait, dünya koordinatında
        if (o.ozellik) for (const q of blokIci.get(o.h) || []) if (q.tur === 2) ekle(q, M, q.katmanH ? kat(q) : katman, derin + 1);
        break;
      }
      case 20: case 21: case 22: case 23: case 24: case 25: case 26: {
        // ölçü: AutoCAD'in kaydettiği anonim bloktaki çizgi, ok ve yazı (dünya koordinatında) olduğu gibi
        if (derin >= 8) break;
        const ic = blokIci.get(o.blokH);
        if (!ic) { desteksiz.set('DIMENSION (bloksuz)', (desteksiz.get('DIMENSION (bloksuz)') || 0) + 1); break; }
        for (const q of ic) if (q.tur !== 10 && q.tur !== 3) ekle(q, M, katman, derin + 1);
        break;
      }
      case 10: case 11: case 3: break;
      default: desteksiz.set(o.ad, (desteksiz.get(o.ad) || 0) + 1);
    }
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  for (const o of model) ekle(o, I, kat(o), 0);
  const katmanlar = [...new Set(varliklar.map((v) => v.katman))];
  const katmanBilgi = [];
  for (const o of nes.values()) if (o.tur === 51 && o.ad2 != null) katmanBilgi.push({ ad: o.ad2, renk: o.renk || 7, kapali: !!o.kapali });
  const uyarilar = [];
  if (desteksiz.size) uyarilar.push('Okunmayan varlıklar: ' + [...desteksiz].map(([k, n]) => k + ' × ' + n).join(', '));
  if (hatalar.length) uyarilar.push(hatalar.length + ' nesne okunamadı (atlandı).');
  return { surum: ver, katmanlar, katmanBilgi, varliklar, uyarilar, hatalar, nesneSayisi: nes.size, kagitSayisi: kagit.length, bloklar: [...blokIci.keys()].map(blokAd) };
}

// ---------- geometri yardımcıları ----------
function carp(M, p) { return [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]]; }
function vek(M, p) { return [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[4] * p[0] + M[5] * p[1] + M[6] * p[2], M[8] * p[0] + M[9] * p[1] + M[10] * p[2]]; }
function birlestir(A, B) {
  const r = new Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) r[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j];
    r[i * 4 + 3] = A[i * 4] * B[3] + A[i * 4 + 1] * B[7] + A[i * 4 + 2] * B[11] + A[i * 4 + 3];
  }
  return r;
}
const olcekOf = (M) => Math.hypot(M[0], M[4]);
const aciOf = (M) => Math.atan2(M[4], M[0]);
// AutoCAD keyfi eksen algoritması: OCS → WCS
function ocs(n) {
  if (!n || (Math.abs(n[0]) < 1e-12 && Math.abs(n[1]) < 1e-12 && n[2] > 0)) return (p) => p;
  const l = Math.hypot(...n), N = n.map((x) => x / l);
  const Ax = Math.abs(N[0]) < 1 / 64 && Math.abs(N[1]) < 1 / 64 ? cr([0, 1, 0], N) : cr([0, 0, 1], N);
  const al = Math.hypot(...Ax), X = Ax.map((x) => x / al), Y = cr(N, X);
  return (p) => [X[0] * p[0] + Y[0] * p[1] + N[0] * p[2], X[1] * p[0] + Y[1] * p[1] + N[1] * p[2], X[2] * p[0] + Y[2] * p[1] + N[2] * p[2]];
}
function cr(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function yay(M, c, r, a0, a1, ext) {
  const z = ocs(ext), C = carp(M, z(c)), s = olcekOf(M), d = aciOf(M);
  const ters = ext && ext[2] < 0;   // ters ekstrüzyonda yay yönü aynalanır
  return { c: C, r: r * s, a0: (ters ? Math.PI - a1 : a0) + d, a1: (ters ? Math.PI - a0 : a1) + d };
}
// B-spline (rasyonel) → kırık çizgi: de Boor, düğüm aralığı başına 16 nokta; uydurma noktalı splinede noktalar sırayla
function splineNoktalari(o) {
  if (o.uydur) return o.uydur;
  const p = o.derece, U = o.dugum, P = o.kontrol, W = o.agirlik;
  if (!P || P.length < 2 || U.length !== P.length + p + 1) return P || [];
  const out = [];
  const nokta = (t) => {
    let k = p; while (k < P.length - 1 && !(t < U[k + 1])) k++;
    const d = []; for (let j = 0; j <= p; j++) { const i = k - p + j, w = W[i]; d.push([P[i][0] * w, P[i][1] * w, P[i][2] * w, w]); }
    for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
      const i = k - p + j, a = (t - U[i]) / ((U[i + p - r + 1] - U[i]) || 1);
      for (let c = 0; c < 4; c++) d[j][c] = (1 - a) * d[j - 1][c] + a * d[j][c];
    }
    const q = d[p]; return [q[0] / q[3], q[1] / q[3], q[2] / q[3]];
  };
  for (let k = p; k < P.length; k++) {
    if (U[k + 1] <= U[k]) continue;
    for (let s = 0; s < 16; s++) out.push(nokta(U[k] + (U[k + 1] - U[k]) * s / 16));
  }
  out.push(nokta(U[P.length] - 1e-12 * Math.abs(U[P.length] || 1)));
  return out;
}
function mtextDuz(t) {
  return t.replace(/\\P/g, '\n').replace(/\\[A-Za-z][^;\\{}]*;/g, '').replace(/\\[\\{}]/g, (m) => m[1]).replace(/[{}]/g, '');
}

// ---------- 2B çizim editörünün biçimine (cad2d: parseDXF ile aynı) ----------
const normA = (a) => { const t = Math.PI * 2; return ((a % t) + t) % t; };
function bulgeYay(p, q, b, ly) {   // bulge = tan(açı / 4), p'den q'ya
  const ch = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (Math.abs(b) < 1e-9 || ch < 1e-12) return { t: 'line', a: p, b: q, layer: ly };
  const th = 4 * Math.atan(b), r = ch / (2 * Math.sin(Math.abs(th) / 2));
  const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], u = [(q[0] - p[0]) / ch, (q[1] - p[1]) / ch], n = [-u[1], u[0]];
  const h = r * Math.cos(Math.abs(th) / 2) * Math.sign(b), c = [m[0] + n[0] * h, m[1] + n[1] * h];
  let a0 = normA(Math.atan2(p[1] - c[1], p[0] - c[0])), a1 = normA(Math.atan2(q[1] - c[1], q[0] - c[0]));
  if (b < 0) [a0, a1] = [a1, a0];
  return { t: 'arc', c, r, a0, a1, layer: ly };
}
export const DWG_ACI_BYLAYER = 256;
export function dwgCizim2B(buf) {
  const r = dwgOku(buf);
  const ents = [], skipped = {}, donusen = {};
  const d2 = (p) => [p[0], p[1]];
  const say = (k) => { skipped[k] = (skipped[k] || 0) + 1; };
  for (const v of r.varliklar) {
    const ly = v.katman || '0';
    if (v.tur === 'cizgi') { if (Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) > 1e-12) ents.push({ t: 'line', a: d2(v.a), b: d2(v.b), layer: ly }); }
    else if (v.tur === 'daire') ents.push({ t: 'circle', c: d2(v.c), r: v.r, layer: ly });
    else if (v.tur === 'yay') ents.push({ t: 'arc', c: d2(v.c), r: v.r, a0: normA(v.a0), a1: normA(v.a1), layer: ly });
    else if (v.tur === 'coklu') {
      const n = v.pts.length, kap = v.kapali && n > 2;
      for (let k = 0; k < (kap ? n : n - 1); k++) { const e = bulgeYay(d2(v.pts[k]), d2(v.pts[(k + 1) % n]), v.bulge[k] || 0, ly); if (e.t !== 'line' || Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) > 1e-12) ents.push(e); }
    } else if (v.tur === 'elips') {
      // elips → 72 parçalı kırık çizgi (2B editörde elips yok; yaklaşık, sapma büyük eksenin ~%0,1'i)
      const L = Math.hypot(v.ax[0], v.ax[1]), A = Math.atan2(v.ax[1], v.ax[0]), B = L * v.oran;
      let a1 = v.a1; while (a1 <= v.a0) a1 += Math.PI * 2;
      const N = Math.max(8, Math.ceil(72 * (a1 - v.a0) / (Math.PI * 2)));
      const P = (t) => [v.c[0] + L * Math.cos(t) * Math.cos(A) - B * Math.sin(t) * Math.sin(A), v.c[1] + L * Math.cos(t) * Math.sin(A) + B * Math.sin(t) * Math.cos(A)];
      for (let i = 0; i < N; i++) ents.push({ t: 'line', a: P(v.a0 + (a1 - v.a0) * i / N), b: P(v.a0 + (a1 - v.a0) * (i + 1) / N), layer: ly });
      donusen.ELLIPSE = (donusen.ELLIPSE || 0) + 1;
    } else if (v.tur === 'yazi') ents.push({ t: 'text', p: d2(v.p), h: v.yuk > 0 ? v.yuk : 3.5, s: String(v.metin).replace(/\n/g, ' '), layer: ly });
    else if (v.tur === 'nokta') say('POINT');
  }
  for (const u of r.uyarilar) if (/^Okunmayan varlıklar: /.test(u)) for (const x of u.slice(21).split(', ')) { const m = x.match(/^(.*) × (\d+)$/); if (m) skipped[m[1]] = (skipped[m[1]] || 0) + +m[2]; }
  if (r.hatalar.length) skipped['okunamayan nesne'] = r.hatalar.length;
  const layers = (r.katmanBilgi.length ? r.katmanBilgi : r.katmanlar.map((ad) => ({ ad, renk: 7, kapali: false }))).map((k) => ({ name: k.ad, aci: k.renk > 0 && k.renk < 256 ? k.renk : 7, hidden: k.kapali, lt: 'CONTINUOUS' }));
  return { ents, layers, skipped, donusen, surum: r.surum };
}
