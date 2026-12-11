// Ürün Kataloğu — 3. bölüm: Demir profiller. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı arayüz
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// Ölçüler EN 10365 sıcak haddelenmiş paralel başlıklı I ve H profilleridir: h yükseklik, b başlık genişliği,
// tw gövde kalınlığı, tf başlık kalınlığı, r gövde-başlık köşe yarıçapı. Her satır en az iki ayrı kaynakla
// karşılaştırılmıştır (kaynak alanında). Marka / logo yoktur.
// Model: kesit (köşe yarıçaplarıyla) boy kadar çekilir; profil dik durur (y ekseni boyunca), kesit merkezi eksende.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf_ = (v) => String(r3(v)).replace('.', ',');
const YOGUNLUK = 7.85e-6;   // çelik, kg/mm³ (7850 kg/m³)

// EN 10365: [h, b, tw, tf, r]
export const IPE = { 80: [80, 46, 3.8, 5.2, 5], 100: [100, 55, 4.1, 5.7, 7], 120: [120, 64, 4.4, 6.3, 7], 140: [140, 73, 4.7, 6.9, 7], 160: [160, 82, 5, 7.4, 9], 180: [180, 91, 5.3, 8, 9], 200: [200, 100, 5.6, 8.5, 12], 220: [220, 110, 5.9, 9.2, 12], 240: [240, 120, 6.2, 9.8, 15], 270: [270, 135, 6.6, 10.2, 15], 300: [300, 150, 7.1, 10.7, 15] };
export const HEA = { 100: [96, 100, 5, 8, 12], 120: [114, 120, 5, 8, 12], 140: [133, 140, 5.5, 8.5, 12], 160: [152, 160, 6, 9, 15], 180: [171, 180, 6, 9.5, 15], 200: [190, 200, 6.5, 10, 18], 220: [210, 220, 7, 11, 18], 240: [230, 240, 7.5, 12, 21], 260: [250, 260, 7.5, 12.5, 24], 280: [270, 280, 8, 13, 24], 300: [290, 300, 8.5, 14, 27] };

export const GRUPLAR = [['profil', 'Demir profil (I / H)']];
const BOY = [500, 1000, 2000, 3000, 6000];
const NOT = 'Boy isteğe göre (piyasada çoğunlukla 6 m / 12 m çubuk). Ağırlık kesitten hesaplanır (çelik 7850 kg/m³); haddeleme toleransı yüzünden tartı biraz farklı çıkabilir.';
export const AILELER = [
  { id: 'ipe', grup: 'profil', ad: 'IPE profil (I kiriş)', std: 'EN 10365', es: 'DIN 1025-5', ara: 'ipe profil i profil kiriş putrel demir profil lama', tablo: IPE, on: 'IPE', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10365 ölçüleri; ArcelorMittal Avrupa I profilleri çizelgesi, BOLTS IPE tablosu ve wermac.org IPE tablosu ile karşılaştırıldı.', not: NOT },
  { id: 'hea', grup: 'profil', ad: 'HEA profil (geniş başlıklı H)', std: 'EN 10365', es: 'DIN 1025-3', ara: 'hea he a h profil geniş başlıklı kolon putrel demir profil', tablo: HEA, on: 'HEA', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10365 ölçüleri; ArcelorMittal Avrupa geniş başlıklı profiller çizelgesi, BOLTS HEA tablosu ve wermac.org / projectmaterials HEA tabloları ile karşılaştırıldı.', not: NOT },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => Object.keys((AILE[id] || {}).tablo || {}).sort((x, y) => x - y);

export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : (ol.includes('200') ? '200' : ol[0]);
  const b = +o.boy;
  const boy = Number.isFinite(b) && b >= a.serbestBoy[0] && b <= a.serbestBoy[1] ? Math.round(b) : 1000;
  return { aile: a.id, olcu, boy };
}
export const boylar = (id) => (AILE[id] ? AILE[id].boy : []);
export const ad = (o) => { const n = normal(o); return AILE[n.aile].on + ' ' + n.olcu + ' × ' + n.boy; };

// Kesit alanı (mm²): iki başlık + gövde + dört köşe dolgusu (4 − π) r²
export function alan(o) {
  const n = normal(o), [h, b, tw, tf, r] = AILE[n.aile].tablo[n.olcu];
  return 2 * b * tf + (h - 2 * tf) * tw + (4 - Math.PI) * r * r;
}

// Kesit çevresi: saat yönünün tersine, köşe yarıçapları 8 parçalı yay. u = başlık yönü, v = gövde yönü.
export function kesit(h, b, tw, tf, r, n = 8) {
  const B = b / 2, W = tw / 2, H = h / 2, pts = [];
  const yay = (cu, cv, a0, a1) => { for (let i = 1; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([r3(cu + r * Math.cos(a)), r3(cv + r * Math.sin(a))]); } };
  const P = (u, v) => pts.push([r3(u), r3(v)]);
  const D = Math.PI / 180;
  P(-B, -H); P(B, -H); P(B, -H + tf);
  P(W + r, -H + tf); yay(W + r, -H + tf + r, -90 * D, -180 * D); P(W, -H + tf + r);
  P(W, H - tf - r); yay(W + r, H - tf - r, 180 * D, 90 * D); P(W + r, H - tf);
  P(B, H - tf); P(B, H); P(-B, H); P(-B, H - tf);
  P(-W - r, H - tf); yay(-W - r, H - tf - r, 90 * D, 0); P(-W, H - tf - r);
  P(-W, -H + tf + r); yay(-W - r, -H + tf + r, 0, -90 * D); P(-W - r, -H + tf);
  P(-B, -H + tf);
  return pts;
}

export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], [h, b, tw, tf, r] = a.tablo[n.olcu], A = alan(n);
  return {
    ad: ad(n),
    satirlar: [['Standart', a.std + ' (eşdeğer ' + a.es + ')'], ['Yükseklik h', tf_(h)], ['Başlık genişliği b', tf_(b)], ['Gövde kalınlığı tw', tf_(tw)], ['Başlık kalınlığı tf', tf_(tf)], ['Köşe yarıçapı r', tf_(r)],
      ['Kesit alanı (hesap)', tf_(Math.round(A / 10) / 10) + ' cm²'], ['Ağırlık (hesap)', tf_(Math.round(A * YOGUNLUK * 1000 * 10) / 10) + ' kg/m'], ['Bu boyda (hesap)', tf_(Math.round(A * YOGUNLUK * n.boy * 100) / 100) + ' kg']],
    kaynak: a.kaynak, not: a.not,
  };
}

export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], [h, b, tw, tf, r] = a.tablo[n.olcu], isim = ad(n);
  return {
    parcalar: [{ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: kesit(h, b, tw, tf, r), h: n.boy, taban: 0, ad: isim }],
    ad: isim, yazi: a.on + ' ' + n.olcu + ' L=' + n.boy, disler: [],
    std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: n.boy, standart: a.std },
  };
}

export const hacim = (o) => alan(o) * normal(o).boy;
