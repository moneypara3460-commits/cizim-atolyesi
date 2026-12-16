// Makine elemanları kütüphanesi: gerçek şekilli, standart ölçülü hazır parçalar (üçgen ağı üretir, saf modül).
// Birim mm. Her eleman yerel çerçevede Y yukarı, taban y = 0 üretilir; uygulama (app.js) parçayı sınır kutusunun ortasına göre yerleştirir.
// Testler: tests/elemanlar.test.mjs (her alt parça kapalı ve dışa dönük: hacim > 0; ölçüler tablolarla).
//
// Ölçü kaynakları (her tablo en az iki kaynakla karşılaştırıldı, 3.12.2026):
// - IEC asenkron motor bağlantı ölçüleri (H, A, B, C, K, D, E, F; B5 flanş M, N, P, S, T): IEC 60072-1:2022 Tablo 1 (iTeh önizleme),
//   Kollmorgen "IEC Frame Size" (flanş ve mil), Nidec US Motors IEC World Motor veri sayfası (90S–132M A/B/C), Fenner FM3 katalogu.
// - Gövde ölçüleri AC (gövde çapı), L (toplam boy), HD (klemens kutusu üstü) üreticiye göre değişir: Fenner FM3 alüminyum (63–90)
//   ve döküm (100–132) serisi alındı — TİPİK değerdir, kesin ölçü için seçilen motorun kataloğuna bak.
// - UCP yataklı rulman (H, L, J, A, N, N1, H1, H2, B, S): HPC Europe UCP veri sayfası, FYH / XSY katalog tabloları, RS (UCP208).
// - UCF kare flanşlı yatak (L, J, A2, A1, A, N, B, S): HPC Europe UCF, USA Roller Chain, NSK UCF204D1, Schaeffler/FAG UCF208.
// - NMRV sonsuz vida redüktör: Motovario (RS ürün sayfaları: NMRV040 146 × 78 mm, NMRV-P063 224 × 112 mm, çıkış delik Ø18 / Ø25);
//   gövde ayrıntısı TEMSİLÎDİR (bağlantı ölçüsü için üretici çizimine bak).
// - Ayarlı ayak, tekerlek, sigma profil: tipik katalog ölçüleri (üreticiye göre değişir) — parça kartında belirtilir.

import { ZINCIR, zincirOlcu, zincirCevre } from './disliler.js?v=20261206c';
import { KABA as KABA_DIS } from './delik.js?v=20261120b';

const PI = Math.PI;

/* ---------------- ölçü tabloları ---------------- */
// IEC motor: [H, A, B, C, K, D, E, F (kama genişliği), GA, AC, L, HD, flanş M, N, P, S, T, LA]
export const IEC_MOTOR = {
  '63M': [63, 100, 80, 40, 7, 11, 23, 4, 12.5, 120, 220.5, 171, 115, 95, 140, 10, 3, 9],
  '71M': [71, 112, 90, 45, 7, 14, 30, 5, 16, 136, 245, 187, 130, 110, 160, 10, 3.5, 10],
  '80M': [80, 125, 100, 50, 10, 19, 40, 6, 21.5, 159, 314, 208, 165, 130, 200, 12, 3.5, 10],
  '90S': [90, 140, 100, 56, 10, 24, 50, 8, 27, 176, 343, 228, 165, 130, 200, 12, 3.5, 11],
  '90L': [90, 140, 125, 56, 10, 24, 50, 8, 27, 176, 368, 228, 165, 130, 200, 12, 3.5, 11],
  '100L': [100, 160, 140, 63, 12, 28, 60, 8, 31, 196, 392, 250, 215, 180, 250, 14.5, 4, 16],
  '112M': [112, 190, 140, 70, 12, 28, 60, 8, 31, 218, 412.5, 276, 215, 180, 250, 14.5, 4, 15],
  '132S': [132, 216, 140, 89, 12, 38, 80, 10, 41, 258, 466, 320, 265, 230, 300, 14.5, 4, 16],
  '132M': [132, 216, 178, 89, 12, 38, 80, 10, 41, 258, 504, 320, 265, 230, 300, 14.5, 4, 16],
};
// B14 (FT) küçük alın flanşı: [M (delik çemberi), N (merkezleme), P (dış çap), diş] — IEC 60072-1 FT75…FT165
export const IEC_B14 = { '63M': [75, 60, 90, 'M5'], '71M': [85, 70, 105, 'M6'], '80M': [100, 80, 120, 'M6'], '90S': [115, 95, 140, 'M8'], '90L': [115, 95, 140, 'M8'], '100L': [130, 110, 160, 'M8'], '112M': [130, 110, 160, 'M8'], '132S': [165, 130, 200, 'M10'], '132M': [165, 130, 200, 'M10'] };
// tipik güç (4 kutup, IE3) — yalnız bilgi
export const IEC_GUC = { '63M': '0,12–0,18 kW', '71M': '0,25–0,37 kW', '80M': '0,55–0,75 kW', '90S': '1,1 kW', '90L': '1,5 kW', '100L': '2,2–3 kW', '112M': '4 kW', '132S': '5,5 kW', '132M': '7,5 kW' };
// UCP: [d, H, L, J, A, N, N1, H1, H2, B, S, cıvata]
export const UCP = {
  204: [20, 33.3, 127, 95, 38, 13, 19, 14, 65, 31, 12.7, 'M10'],
  205: [25, 36.5, 140, 105, 38, 13, 19, 15, 71, 34.1, 14.3, 'M10'],
  206: [30, 42.9, 165, 121, 48, 17, 20, 17, 84, 38.1, 15.9, 'M14'],
  207: [35, 47.6, 167, 127, 48, 17, 20, 18, 93, 42.9, 17.5, 'M14'],
  208: [40, 49.2, 184, 137, 54, 17, 20, 18, 98, 49.2, 19, 'M14'],
};
// UCF: [d, L, J, A2, A1, A, N, B, S, cıvata]
export const UCF = {
  204: [20, 86, 64, 15, 12, 25.5, 12, 31, 12.7, 'M10'],
  205: [25, 95, 70, 16, 14, 27, 12, 34.1, 14.3, 'M10'],
  206: [30, 108, 83, 18, 14, 31, 12, 38.1, 15.9, 'M10'],
  207: [35, 117, 92, 19, 16, 34, 14, 42.9, 17.5, 'M12'],
  208: [40, 130, 102, 21, 16, 36, 16, 49.2, 19, 'M14'],
};
// NMRV: [eksen arası a, gövde boyu X, çıkış genişliği Z, gövde yüksekliği, çıkış delik Ø, giriş B14 flanş Ø P (63 / 71 / 80 B14: 90 / 105 / 120, IEC 60072)]
export const NMRV = {
  '040': [40, 100, 78, 121, 18, 90],
  '050': [50, 120, 92, 144, 25, 105],
  '063': [63, 144, 112, 174, 25, 120],
};
// ayarlı ayak: [diş, taban Ø, taban yük., mil boyu, somun anahtar ağzı]
export const AYAK = { M10: [10, 50, 16, 80, 17], M12: [12, 60, 18, 100, 19], M16: [16, 80, 22, 120, 24] };
// tekerlek: [teker Ø, teker eni, toplam yük., plaka X, plaka Z, delik aralığı X, Z]
export const TEKER = { 75: [75, 25, 100, 70, 60, 54, 44], 100: [100, 32, 128, 92, 72, 72, 56], 125: [125, 37, 155, 100, 80, 78, 62] };
// sigma (alüminyum makine profili, 8 seri kanal): [kenar, kanal ağzı, kanal iç genişlik, kanal derinliği, ağız kalınlığı, orta delik Ø]
export const SIGMA = { '30x30': [30, 8, 16, 9, 2.2, 6.8], '40x40': [40, 8, 18, 12, 4.3, 8.5], '45x45': [45, 10, 20, 13, 4.5, 10] };

// ISO 4762 imbus (silindirik başlı, altıgen yuvalı) cıvata: [baş Ø dk, baş yük. k, anahtar s, yuva derinliği t]
// AC servo motor, kare flanş (eksen X, flanş yüzü x = 0, mil +X): [flanş □ LC, merkezleme Ø LB, merkezleme derinliği, bağlantı çemberi
// Ø LA, delik Ø LZ, flanş kalınlığı, mil Ø S, mil boyu LR, kama b × h, örnek gövde boyu (güce göre değişir)]
// 60: Delta ECMA-C2 06 (LC 60, LB 50, LA 70, LZ 5,5, S 14) ve Moons SM060 (□60, Ø50 h7 × 3, 4 × Ø5,5 / Ø70, Ø14 h6 × 30, flanş 8)
// 80: Delta ECMA-C2 08 (LC 80, LB 70, LA 90, LZ 6,6, S 19) ve Omron R88M-K 750 W (□80, mil 19 × 35, flanş 8, merkezleme 3)
export const SERVO = { 60: [60, 50, 3, 70, 5.5, 8, 14, 30, [5, 5], 130], 80: [80, 70, 3, 90, 6.6, 8, 19, 35, [6, 6], 140] };
// planet redüktör (Neugart PLE ölçüleri, 1 kademe): [gövde Ø D6, çıkış merkezleme Ø D5, çıkış mili Ø D3, mil boyu L3, toplam boy L1, kama b × h]
export const PLANET = { 60: [60, 40, 14, 35, 106, [5, 5]], 80: [80, 60, 20, 40, 133.5, [6, 6]], 120: [115, 80, 25, 55, 176.5, [8, 7]] };
// çeneli elastik kaplin, alüminyum döküm (KTR ROTEX Al-D; Anaheim KTR-BA… aynı ölçüler): [L, l1 = l2, E, s, DH, dH, D (göbek), N, d max]
export const KAPLIN = { 19: [66, 25, 16, 2, 41, 18, 32, 20, 24], 24: [78, 30, 18, 2, 56, 27, 40, 24, 28], 28: [90, 35, 20, 2.5, 66, 30, 48, 28, 38] };
export const IMBUS = { M4: [7, 4, 3, 2], M5: [8.5, 5, 4, 2.5], M6: [10, 6, 5, 3], M8: [13, 8, 6, 4], M10: [16, 10, 8, 5], M12: [18, 12, 10, 6], M16: [24, 16, 14, 8] };
// DIN 9021 geniş pul: [iç Ø, dış Ø, kalınlık]
export const PUL_9021 = { M4: [4.3, 12, 1], M5: [5.3, 15, 1.2], M6: [6.4, 18, 1.6], M8: [8.4, 24, 2], M10: [10.5, 30, 2.5], M12: [13, 37, 3], M16: [17, 50, 3] };
export const BOY_4762 = [8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120, 140, 160, 180, 200];
// DIN 6885-1 A biçimi (uçları yuvarlak) paralel kama: b × h
export const KAMA = { '4x4': [4, 4], '5x5': [5, 5], '6x6': [6, 6], '8x7': [8, 7], '10x8': [10, 8], '12x8': [12, 8], '14x9': [14, 9], '16x10': [16, 10], '18x11': [18, 11], '20x12': [20, 12] };
export const TURLER = {
  motor: 'Elektrik motoru (IEC, asenkron)',
  ucp: 'UCP yataklı rulman (ayaklı)',
  ucf: 'UCF yataklı rulman (kare flanşlı)',
  nmrv: 'Sonsuz vidalı redüktör (NMRV)',
  ayak: 'Ayarlı makine ayağı',
  teker: 'Tekerlek (oynak / sabit)',
  sigma: 'Alüminyum sigma profil',
  imbus: 'İmbus cıvata (ISO 4762)',
  kama: 'Paralel kama (DIN 6885-1 A)',
  zincir: 'Zincir dişlisi (ISO 606 B serisi)',
  servo: 'AC servo motor (kare flanş)',
  planet: 'Planet redüktör (PLE tipi)',
  kaplin: 'Çeneli elastik kaplin (ROTEX tipi)',
};
export const OLCULER = {
  motor: Object.keys(IEC_MOTOR), ucp: Object.keys(UCP), ucf: Object.keys(UCF), nmrv: Object.keys(NMRV), zincir: Object.keys(ZINCIR),
  ayak: Object.keys(AYAK), teker: Object.keys(TEKER), sigma: Object.keys(SIGMA), imbus: Object.keys(IMBUS), kama: Object.keys(KAMA),
  servo: Object.keys(SERVO), planet: Object.keys(PLANET), kaplin: Object.keys(KAPLIN),
};
export const VARYANT = {
  motor: [['b3', 'B3 ayaklı'], ['b5', 'B5 flanşlı'], ['b14', 'B14 alın flanşlı (redüktöre)'], ['b35', 'B35 ayaklı + flanşlı']],
  teker: [['oynak', 'Oynak (döner)'], ['sabit', 'Sabit']],
  imbus: [['pul', 'DIN 9021 geniş pullu'], ['yok', 'Pulsuz']],
};
// boy (mm): tür başına varsayılan ve sınır (arayüz ve üretici aynı kuralı kullanır)
export const BOY = { sigma: [500, 10, 6000], imbus: [20, 8, 200], kama: [40, 8, 400], servo: [130, 80, 400] };
export function boyOku(tur, v) {
  const [vs, lo, hi] = BOY[tur] || [500, 10, 6000], n0 = +v;
  if (!Number.isFinite(n0) || !(n0 > 0)) return vs;
  const n = Math.max(lo, Math.min(hi, n0));                                        // sınır dışı değer sınıra çekilir
  return tur === 'imbus' ? BOY_4762.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)) : n;   // standart boy
}

/* ---------------- üçgen kurucu ---------------- */
// Konumlar düz dizi [x,y,z, x,y,z, ...]; her parça dışa dönük, kapalı. Dönüşüm: v → f(v)
export const denetim = { acik: false, kontrol: null };
class Ag {
  constructor() { this.p = []; }
  t(a, b, c) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  ekle(alt, f) { const P = alt.p; if (denetim.acik) denetim.kontrol(P); for (let i = 0; i < P.length; i += 3) { const v = f ? f([P[i], P[i + 1], P[i + 2]]) : [P[i], P[i + 1], P[i + 2]]; this.p.push(v[0], v[1], v[2]); } return this; }
}
// döndürme: profil [[r, y], ...] saat yönünün tersine (r sağa, y yukarı) kapalı çokgen; Y ekseni etrafında
function torna(prof, n = 48, a0 = 0, a1 = 2 * PI) {
  const g = new Ag(), tam = Math.abs(a1 - a0 - 2 * PI) < 1e-9, k = Math.max(3, Math.ceil(n * (a1 - a0) / (2 * PI)));
  const nok = (r, y, a) => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let s = 0; s < k; s++) {
    const A = a0 + (a1 - a0) * s / k, B = a0 + (a1 - a0) * (s + 1) / k;
    for (let j = 0; j < prof.length; j++) {
      const p0 = prof[j], p1 = prof[(j + 1) % prof.length];
      if (p0[0] === 0 && p1[0] === 0) continue;
      const a = nok(p0[0], p0[1], A), b = nok(p1[0], p1[1], A), c = nok(p1[0], p1[1], B), d = nok(p0[0], p0[1], B);
      if (p0[0] === 0) g.t(a, c, b); else if (p1[0] === 0) g.t(a, d, b); else g.q(a, d, c, b);
    }
  }
  if (!tam) {   // açık dilim: iki uç yüz (kesit)
    const tri = ucgenle(prof.map(([r, y]) => [r, y]), []);
    for (const [i, j, l] of tri) { const P = (u, a) => nok(prof[u][0], prof[u][1], a); g.t(P(i, a0), P(j, a0), P(l, a0)); g.t(P(i, a1), P(l, a1), P(j, a1)); }
  }
  return g;
}
// basit kutu (merkez, boyutlar)
function kutu(cx, cy, cz, w, h, d) {
  const g = new Ag(), x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const v = (x, y, z) => [x, y, z];
  g.q(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1));
  g.q(v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0));
  g.q(v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1));
  g.q(v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0));
  g.q(v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0));
  g.q(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1));
  return g;
}
// üçgenleme (dışarıdan verilir: tarayıcıda THREE.ShapeUtils.triangulateShape, testte aynısı) — [ [i,j,k], ... ]
let ucgenle = () => { throw new Error('elemanlar: üçgenleyici verilmedi'); };
export function ucgenleyiciVer(fn) { ucgenle = (dis, delikler) => fn(dis, delikler).map((t) => [...t]); }   // fn(dış [[x,y]], delikler [[[x,y]]]) → [[i,j,k]]
const r3 = (v) => Math.round(v * 1000) / 1000;
const alan = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// prizma: XZ düzleminde çokgen (delikli olabilir), y0 → y1 boyunca
function prizma(dis, delikler, y0, y1) {
  const g = new Ag();
  const D = alan(dis) > 0 ? dis : [...dis].reverse();                  // (x, z) düzleminde saat yönü tersine
  const H = delikler.map((h) => (alan(h) > 0 ? [...h].reverse() : h));
  const tum = [D, ...H], duz = tum.flat();
  const tri = ucgenle(D, H);
  for (const [i, j, k] of tri) {
    const a = duz[i], b = duz[j], c = duz[k];
    // üst yüz (+y): (x, z) ccw iken üstten bakınca normal +y için ters sıra
    g.t([a[0], y1, a[1]], [c[0], y1, c[1]], [b[0], y1, b[1]]);
    g.t([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]]);
  }
  for (const L of tum) for (let i = 0; i < L.length; i++) {
    const a = L[i], b = L[(i + 1) % L.length];
    g.q([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]]);
  }
  return g;
}
const daire = (cx, cz, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(-2 * PI * i / n), cz + r * Math.sin(-2 * PI * i / n)]);
// köşeleri yuvarlatılmış dikdörtgen (XZ)
function yuvDik(cx, cz, w, d, r, n = 6) {
  r = Math.min(r, w / 2 - 0.01, d / 2 - 0.01);
  const P = [];
  const k = [[cx + w / 2 - r, cz + d / 2 - r, 0], [cx - w / 2 + r, cz + d / 2 - r, PI / 2], [cx - w / 2 + r, cz - d / 2 + r, PI], [cx + w / 2 - r, cz - d / 2 + r, 1.5 * PI]];
  for (const [x, z, a0] of k) for (let i = 0; i <= n; i++) { const a = a0 + (PI / 2) * i / n; P.push([x + r * Math.cos(a), z + r * Math.sin(a)]); }
  return P;
}
// uzun delik (slot) çokgeni
function slot(cx, cz, uzun, gen, n = 10) {
  const r = gen / 2, P = [], u = Math.max(0, uzun - gen) / 2;
  for (let i = 0; i <= n; i++) { const a = -PI / 2 + PI * i / n; P.push([cx + u + r * Math.cos(a), cz + r * Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = PI / 2 + PI * i / n; P.push([cx - u + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return P.reverse();
}
// dönüşümler
const T = (dx, dy, dz) => (v) => [v[0] + dx, v[1] + dy, v[2] + dz];
const RZ = (a) => (v) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];   // +y → −x (a = 90°)
const RX = (a) => (v) => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
const RY = (a) => (v) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const ZN = (...f) => (v) => f.reduce((u, g) => g(u), v);
// X ekseni boyunca silindir / döndürme: profil [[r, x]] → (Y ekseni etrafında üretip Y'yi X'e çevir)
const xEkseni = (prof, n, x0, y0, z0) => (g) => g.ekle(torna(prof.map(([r, x]) => [r, x]), n), ZN(RZ(-PI / 2), T(x0, y0, z0)));
const zEkseni = (prof, n, x0, y0, z0) => (g) => g.ekle(torna(prof, n), ZN(RX(PI / 2), T(x0, y0, z0)));
const silX = (r, x0, x1, y, z, n = 40) => xEkseni([[0, x0], [r, x0], [r, x1], [0, x1]].map(([a, b]) => [a, b]), n, 0, y, z);
// halka profili (iç yarıçap ri, dış ro) — y0..y1
const halka = (ri, ro, y0, y1) => [[ri, y0], [ro, y0], [ro, y1], [ri, y1]];

/* ---------------- elemanlar ---------------- */
// Dönüş: { parcalar: [{ ad, rol, renk?, mat?, pos (Float32Array) }], bilgi: { ad, olcu: [[etiket, değer]], kaynak, not } }

function motor(olcu, varyant = 'b3') {
  const R = IEC_MOTOR[olcu] || IEC_MOTOR['80M'];
  let [H, A, B, C, K, D, E, F, GA, AC, L, HD, M, N, P, S, Tf, LA] = R;
  const b14 = varyant === 'b14', ayakli = varyant === 'b3' || varyant === 'b35', flansli = varyant !== 'b3';
  let disS = '';
  if (b14) { const f = IEC_B14[olcu] || IEC_B14['80M']; [M, N, P, disS] = f; S = parseFloat(disS.slice(1)) * 0.85; Tf = 3; LA = 0; }
  const LB = L - E;                         // gövde boyu (mil omzundan arka uca)
  // eksen yüksekliği: ayaklıda H; yalnız flanşlıda flanş yarıçapı (tabanda oturur)
  const yE = ayakli ? H : b14 ? Math.max(P, AC) / 2 : P / 2;
  const g = new Ag();
  const rG = AC / 2;                        // kanatların dış yarıçapı
  const rC = rG * 0.84;                     // gövde çekirdeği
  const xK0 = -LB * 0.92, xK1 = -LB * 0.12, xF = -LB * 0.13 - 2; // kanatlı bölge
  // ön kapak (D tarafı) ve arka kapak (N tarafı) — X ekseninde döndürme
  xEkseni([[0, -LB * 0.13], [rG * 0.97, -LB * 0.13], [rG * 0.97, -LB * 0.04], [rG * 0.62, -0.5], [D * 1.15, -0.5], [D * 1.15, 0], [0, 0]], 56, 0, yE, 0)(g);
  xEkseni([[0, -LB * 0.97], [rG * 0.96, -LB * 0.97], [rG * 0.96, -LB * 0.86], [0, -LB * 0.86]], 56, 0, yE, 0)(g);
  // gövde çekirdeği
  xEkseni([[0, xK0], [rC, xK0], [rC, xK1], [0, xK1]], 56, 0, yE, 0)(g);
  // soğutma kanatları (üst klemens bölgesi ve alt ayak bölgesi hariç)
  const nK = AC > 200 ? 36 : 28;
  for (let i = 0; i < nK; i++) {
    const a = (i / nK) * 2 * PI;
    const ust = Math.abs(((a + PI) % (2 * PI)) - PI) < 0.45 && false;
    if (ust) continue;
    const kan = kutu(0, (rC + rG) / 2, 0, xF - xK0 - 3, rG - rC + 1, Math.max(2.4, AC * 0.018));
    g.ekle(kan, ZN(T((xK0 + 3 + xF) / 2, 0, 0), RX(a), T(0, yE, 0)));
  }
  // fan kapağı: ince sacdan, arka uçta; ızgara halkaları
  const xF0 = -LB, xF1 = -LB * 0.8;
  xEkseni([[rG * 0.9, xF0 + 2], [rG * 1.0, xF0 + 2], [rG * 1.0, xF1], [rG * 0.9, xF1]], 56, 0, yE, 0)(g);
  for (let r = rG * 0.18; r < rG * 0.9; r += rG * 0.12) xEkseni([[r, xF0], [r + rG * 0.035, xF0], [r + rG * 0.035, xF0 + 3], [r, xF0 + 3]], 48, 0, yE, 0)(g);
  for (let i = 0; i < 6; i++) g.ekle(kutu(xF0 + 1.5, 0, 0, 3, rG * 1.8, rG * 0.05), ZN(RX(i * PI / 6), T(0, yE, 0)));
  xEkseni([[0, xF0], [rG * 0.14, xF0], [rG * 0.14, xF0 + 4], [0, xF0 + 4]], 24, 0, yE, 0)(g);
  // klemens kutusu (üstte, gövde ortasında) + kapak + kablo rakorları
  const kb = { x: -LB * 0.47, w: Math.min(LB * 0.34, AC * 0.85), d: AC * 0.62, y0: yE + rC - 4, y1: Math.max(HD - (ayakli ? 0 : H - yE), yE + rG + 18) };
  g.ekle(prizma(yuvDik(kb.x, 0, kb.w, kb.d, 6), [], kb.y0, kb.y1 - 6));
  g.ekle(prizma(yuvDik(kb.x, 0, kb.w + 4, kb.d + 4, 8), [], kb.y1 - 6, kb.y1));
  for (const s of [-1, 1]) zEkseni([[0, 0], [AC * 0.06, 0], [AC * 0.06, 10], [AC * 0.045, 10], [AC * 0.045, 18], [0, 18]].map(([r, y]) => [r, y]), 24, kb.x + s * kb.w * 0.22, (kb.y0 + kb.y1) / 2 - 4, kb.d / 2 - 2)(g);
  // kapak vidaları
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.ekle(torna(halka(0, 3.2, 0, 2), 12), T(kb.x + sx * (kb.w / 2 - 6), kb.y1, sz * (kb.d / 2 - 6)));
  // ayaklar (B3): her yanda boydan döküm ayak (B aralıklı iki K uzun delik) ve gövdeye çıkan gövde-ayak duvarı
  if (ayakli) {
    const tk = Math.max(8, H * 0.13), xa = -C, xb = -C - B, pw = Math.max(K * 2.6, 22), pz = Math.max(K * 2.8, 24);
    const x0 = xb - pw / 2, x1 = xa + pw / 2, yu = yE - rC * 0.55;
    const XYZ = (v) => [v[1], v[2], v[0]];   // prizma (x,z | y) → (z,y | x): çift permütasyon, yön korunur
    for (const s of [-1, 1]) {
      const z = s * A / 2;
      g.ekle(prizma(yuvDik((x0 + x1) / 2, z, x1 - x0, pz, 4), [slot(xa, z, K * 1.6, K), slot(xb, z, K * 1.6, K)], 0, tk));
      const kes = [[z + s * pz * 0.42, tk - 0.5], [s * rC * 0.82, yu], [s * rC * 0.3, yu + rC * 0.12], [z - s * pz * 0.42, tk - 0.5]];
      g.ekle(prizma(kes, [], x0 + pw * 0.15, x1 - pw * 0.15), XYZ);
    }
  }
  // flanş (B5): P çapında disk, M çemberinde 4 × S delik, N merkezleme bileziği
  if (flansli) {
    const fd = b14 ? 10 : Math.max(LA, 9);
    const dis = daire(0, 0, P / 2, 64), del = [0, 1, 2, 3].map((i) => daire(Math.cos(PI / 4 + i * PI / 2) * M / 2, Math.sin(PI / 4 + i * PI / 2) * M / 2, S / 2, 20));
    g.ekle(prizma(dis, del, -fd, 0), ZN(RZ(-PI / 2), T(0, yE, 0)));   // Y ekseni → X ekseni: prizma −fd..0 X boyunca
    xEkseni([[0, 0], [N / 2, 0], [N / 2, Tf], [0, Tf]], 56, 0, yE, 0)(g);
    // flanştan gövdeye konik geçiş
    if (!b14) xEkseni([[0, -LB * 0.2], [rC, -LB * 0.2], [P * 0.32, -fd], [0, -fd]], 56, 0, yE, 0)(g);
  }
  // mil (ayrı parça): Ø D, omuzdan E boyunca, pahlı uç, DIN 6885 kama
  const m = new Ag();
  const c = Math.min(1.5, D * 0.06);
  xEkseni([[0, -12], [D / 2, -12], [D / 2, E - c], [D / 2 - c, E], [0, E]], 40, 0, yE, 0)(m);
  const kamaH = Math.max(2, (GA - D) + F * 0.5);   // kanaldan dışa taşan kama yüksekliği (görsel)
  m.ekle(kutu(E / 2 + 2, D / 2 + kamaH / 2 - F * 0.45, 0, E - 8, kamaH + F * 0.5, F), T(0, yE, 0));
  const ad = 'IEC ' + olcu + ' ' + ({ b3: 'B3', b5: 'B5', b14: 'B14', b35: 'B35' }[varyant] || 'B3') + ' motor';
  return {
    parcalar: [
      { ad, rol: 'govde', renk: '#1f4e8c', pos: g.p },
      { ad: ad + ' · mil Ø' + D, rol: 'mil', mat: 'celik', pos: m.p },
    ],
    bilgi: {
      ad, olcu: [['Eksen yüksekliği H', ayakli ? H : '— (flanşlı: ' + yE + ')'], ['Ayak delikleri A × B', ayakli ? A + ' × ' + B + ' (Ø' + K + ')' : '—'], ['C (omuz → ilk delik)', ayakli ? C : '—'],
        ['Mil Ø D × E', D + ' × ' + E], ['Kama F', F + ' (DIN 6885)'], ['Flanş P / M / N', flansli ? P + ' / ' + M + ' / ' + N + (b14 ? ' (4 × ' + disS + ' diş, FT' + M + ')' : ' (4 × Ø' + S + ')') : '—'], ['Gövde Ø AC · boy L', AC + ' · ' + L + ' (tipik)'], ['Güç (4 kutup, tipik)', IEC_GUC[olcu]]],
      kaynak: 'IEC 60072-1 (bağlantı ölçüleri); gövde AC / L tipik (Fenner FM3)', not: 'Mil ekseni X yönünde, omuz x = 0. Kesin gövde boyu için seçtiğin motorun kataloğuna bak ya da üreticinin STEP dosyasını içe aktar.',
    },
  };
}

function ucp(olcu) {
  const [d, H, L, J, A, N, N1, H1, H2, B, S, civ] = UCP[olcu] || UCP[205];
  const g = new Ag();
  // taban: L × A, iki uzun delik (N × N1)
  g.ekle(prizma(yuvDik(0, 0, L, A, 4), [slot(-J / 2, 0, N1, N), slot(J / 2, 0, N1, N)], 0, H1));
  // gövde gövdesi: tabandan merkeze trapez ayak (Z kalınlığı A * 0.7)
  const Ro = H2 - H, zk = A * 0.36;
  const ayak = [[-L * 0.3, 0], [L * 0.3, 0], [Ro * 0.9, H - Ro * 0.2], [-Ro * 0.9, H - Ro * 0.2]];
  g.ekle(prizma(ayak, [], -zk, zk), ZN(RX(-PI / 2), T(0, H1 - 1, 0)));
  // yatak gövdesi: Z ekseni etrafında halka (iç: rulman dış bileziği yuvası)
  const Ri = Ro * 0.72;
  zEkseni([[Ri, -A * 0.42], [Ro, -A * 0.36], [Ro, A * 0.36], [Ri, A * 0.42]], 64, 0, H, 0)(g);
  // ayak yanlarında takviye kaburgası
  for (const s of [-1, 1]) g.ekle(prizma([[s * L * 0.3, 0], [s * L * 0.42, 0], [s * Ro * 0.55, H - Ro * 0.9]].map(([x, y]) => [x, y]), [], -zk * 0.55, zk * 0.55), ZN(RX(-PI / 2), T(0, H1 - 1, 0)));
  // gresörlük
  g.ekle(torna([[0, 0], [3.2, 0], [3.2, 7], [2.2, 9], [0, 9]], 12), T(0, H + Ro - 1, 0));
  const r = rulmanUC(d, B, S, Ri);
  return {
    parcalar: [{ ad: 'UCP' + olcu + ' gövde (P' + olcu + ')', rol: 'govde', renk: '#3b4047', pos: g.p }, { ad: 'UC' + olcu + ' rulman Ø' + d, rol: 'rulman', mat: 'celik', pos: r.p.map((v, i) => (i % 3 === 1 ? v + H : v)) }],
    bilgi: { ad: 'UCP' + olcu, olcu: [['Mil Ø d', d], ['Eksen yüksekliği H', H], ['Taban L × A', L + ' × ' + A], ['Delik aralığı J', J + ' (' + civ + ')'], ['Toplam yükseklik H2', H2], ['İç bilezik eni B', B]], kaynak: 'HPC Europe UCP, FYH / XSY katalogları, RS (UCP208)', not: 'Mil ekseni Z yönünde, tabandan H yüksekliğinde.' },
  };
}

// Bağlantı takımı: ISO 4017 altıgen başlı cıvata, ISO 7089 düz pul, ISO 4032 altıgen somun. [s, k (baş), m (somun), pul d1, d2, h]
// Kaynak: ISO 4017 / ISO 4032 / ISO 7089 çizelgeleri (stdparca.js ile aynı satırlar: M10 somun 16 / 8,4, pul 10,5 / 20 / 2).
export const BAGLANTI = { M10: [16, 6.4, 8.4, 10.5, 20, 2], M12: [18, 7.5, 10.8, 13, 24, 2.5], M14: [21, 8.8, 12.8, 15, 28, 2.5] };
export const BOY_4017 = [16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120];
const ADIM = { M10: 1.5, M12: 1.75, M14: 2 };
// Cıvata boyu: baş altı + sıkılan kalınlık + pul + somun + en az 2 diş taşma → en yakın büyük standart boy
export function civataBoyu(m, sikilan) {
  const [, , mS, , , hP] = BAGLANTI[m];
  const gerek = sikilan + hP + mS + 2 * ADIM[m];
  return BOY_4017.find((l) => l >= gerek) || BOY_4017[BOY_4017.length - 1];
}
function ucf(olcu, sac = 0) {
  const [d, L, J, A2, A1, A, N, B, S, civ] = UCF[olcu] || UCF[205];
  const g = new Ag();
  // kare flanş (köşeleri pahlı): XZ'de L × L, kalınlık A1, J karesinde 4 × N delik; flanş yüzü y = 0
  const k = L * 0.16, sq = [[-L / 2 + k, -L / 2], [L / 2 - k, -L / 2], [L / 2, -L / 2 + k], [L / 2, L / 2 - k], [L / 2 - k, L / 2], [-L / 2 + k, L / 2], [-L / 2, L / 2 - k], [-L / 2, -L / 2 + k]];
  const del = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => daire(a * J / 2, b * J / 2, N / 2, 20));
  const Ro = L * 0.36, Ri = Ro * 0.74;
  // flanşın ortası rulman yuvası kadar açık (rulman ve mil flanştan geçer)
  g.ekle(prizma(sq, [...del, daire(0, 0, Ri, 64)], 0, A1));
  // göbek: yatak yuvası (eksen Y): flanştan A yüksekliğine kubbe
  g.ekle(torna([[Ri, A1 - 1], [Ro, A1 - 1], [Ro * 0.97, A2 + 3], [Ro * 0.86, A - 1], [Ri, A]], 64));
  // delik çevresi kabartmaları
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.ekle(torna(halka(N / 2, N * 0.95, A1 - 0.5, A1 + 2.2), 20), T(a * J / 2, 0, b * J / 2));
  g.ekle(torna([[0, 0], [3.2, 0], [3.2, 7], [2.2, 9], [0, 9]], 12), ZN(RZ(-PI / 2), T(Ro - 2, A2, 0)));
  const r = rulmanUC(d, B, S, Ri);
  // rulman: Z ekseninde üretildi → Y eksenine çevir, merkez y = A2
  const rp = new Ag(); rp.p = r.p; const ry = new Ag().ekle(rp, ZN(RX(-PI / 2), T(0, A2, 0)));
  const parcalar = [{ ad: 'UCF' + olcu + ' gövde (F' + olcu + ')', rol: 'govde', renk: '#3b4047', pos: g.p }, { ad: 'UC' + olcu + ' rulman Ø' + d, rol: 'rulman', mat: 'celik', pos: ry.p }];
  const olc = [['Mil Ø d', d], ['Flanş L × L', L + ' × ' + L], ['Delik karesi J', J + ' (4 × Ø' + N + ', ' + civ + ')'], ['Flanş → rulman ortası A2', A2], ['Toplam A', A], ['İç bilezik eni B', B]];
  if (sac > 0 && BAGLANTI[civ]) {
    // 4 cıvata: baş flanştaki kabartmanın üstünde (y = A1 + 2,2), gövde flanş + sacdan geçer; sacın arkasında pul + somun
    const [sA, k, mS, d1, d2, hP] = BAGLANTI[civ], dn = parseFloat(civ.slice(1)), ust = A1 + 2.2;
    const l = civataBoyu(civ, ust + sac);
    const cv = new Ag(), sm = new Ag();
    const alti = (r) => daire(0, 0, r, 6);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const yer = T(a * J / 2, 0, b * J / 2);
      cv.ekle(prizma(alti(sA / Math.sqrt(3)), [], ust, ust + k), yer);
      cv.ekle(torna([[0, ust - l], [dn / 2, ust - l], [dn / 2, ust + 0.01], [0, ust + 0.01]], 20), yer);
      sm.ekle(torna(halka(d1 / 2, d2 / 2, -sac - hP, -sac), 24), yer);
      sm.ekle(prizma(alti(sA / Math.sqrt(3)), [daire(0, 0, dn / 2, 20)], -sac - hP - mS, -sac - hP), yer);
    }
    parcalar.push({ ad: '4 × ISO 4017 ' + civ + '×' + l + ' cıvata', rol: 'civata', mat: 'celik', renk: '#9ca3af', pos: cv.p, ayri: true },
      { ad: '4 × ISO 7089 pul + ISO 4032 ' + civ + ' somun', rol: 'somun', mat: 'celik', renk: '#9ca3af', pos: sm.p, ayri: true });
    olc.push(['Bağlantı (sac ' + sac + ' mm)', '4 × ' + civ + '×' + l + ' + pul + somun']);
  }
  return {
    parcalar,
    bilgi: { ad: 'UCF' + olcu, olcu: olc, kaynak: 'HPC Europe UCF, USA Roller Chain, NSK UCF204D1, Schaeffler UCF208', not: 'Mil ekseni Y yönünde (flanş yere yatık); saca bağlamak için Döndür X 90°.' },
  };
}
// UC iç bilezikli rulman (Z ekseni): dış bilezik küresel, iç bilezik B genişliğinde, S tarafında 2 setskur
function rulmanUC(d, B, S, Ryuva) {
  const g = new Ag();
  const Rd = Ryuva - 0.3, ri = d / 2, rb = ri + Math.max(3.5, d * 0.22);
  zEkseni([[rb + 1, -B * 0.32], [Rd, -B * 0.3], [Rd, B * 0.3], [rb + 1, B * 0.32]], 56, 0, 0, 0)(g);       // dış bilezik
  zEkseni([[ri, -S], [rb, -S], [rb, B - S], [ri, B - S]], 48, 0, 0, 0)(g);                                    // iç bilezik (geniş)
  for (const s of [-1, 1]) zEkseni([[rb, -0.2], [rb + 1.6, -0.2], [rb + 1.6, 0.2], [rb, 0.2]].map(([r, y]) => [r, y + s * B * 0.31]), 48, 0, 0, 0)(g);   // conta / sızdırmazlık halkaları
  for (const a of [0, PI * 2 / 3]) g.ekle(torna([[0, 0], [Math.max(2, d * 0.09), 0], [Math.max(2, d * 0.09), 2], [0, 2]], 12), ZN(T(0, rb - 1.2, 0), RZ(a), T(0, 0, -S + B * 0.72)));
  return g;
}

// delik + üstte (2B +z yönünde) DIN 6885-1 göbek kama kanalı: r yarıçaplı daire, b genişliğinde, eksenden `ust`e kadar
function kamaliDelik(r, b, ust, n = 40) {
  const a0 = Math.asin(Math.min(0.99, b / 2 / r)), P = [];
  for (let i = 0; i <= n; i++) { const t = PI / 2 - a0 - (2 * PI - 2 * a0) * i / n; P.push([r * Math.cos(t), r * Math.sin(t)]); }
  P.push([-b / 2, ust], [b / 2, ust]);
  return P;
}
// NMRV çıkış deliği kama kanalı (DIN 6885-1 göbek): delik Ø → [b, t2]
const NMRV_KAMA = { 18: [6, 2.8], 25: [8, 3.3] };
function nmrv(olcu) {
  const [a, X, Z, Y, dc, Fd] = NMRV[olcu] || NMRV['050'];
  const g = new Ag();
  const [kb, kt2] = NMRV_KAMA[dc];
  const kUst = dc / 2 + kt2;                                      // kanal tabanı (eksenden)
  const S = X * 0.84, k = S * 0.2, D = Z * 0.74, yc = 0;          // gövde: S × S pahlı kare, Z derinliği D; çıkış ekseni (Z) y = 0
  const kare = (s, kk) => [[-s / 2 + kk, -s / 2], [s / 2 - kk, -s / 2], [s / 2, -s / 2 + kk], [s / 2, s / 2 - kk], [s / 2 - kk, s / 2], [-s / 2 + kk, s / 2], [-s / 2, s / 2 - kk], [-s / 2, -s / 2 + kk]];
  const ZE = RX(-PI / 2);                                         // prizma (x, y | z) → çıkış ekseni Z boyunca
  // gövde ve göbek deliklerinde kama kanalı (yerel +Y yönünde): mildeki kama buraya oturur, motor mili döndürür
  g.ekle(prizma(kare(S, k), [kamaliDelik(dc * 0.62, kb, Math.max(kUst, dc * 0.62) + 0.3)], -D / 2, D / 2), ZE);
  // iki yüzde işlenmiş bağlantı alnı: 4 kılavuz delik (görünür delik) + göbek
  const dl = S * 0.36, rd = Math.max(3.4, X * 0.034);
  for (const s of [-1, 1]) {
    const del = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => daire(u * dl, v * dl, rd, 16));
    g.ekle(prizma(kare(S * 0.94, k * 0.9), [...del, kamaliDelik(dc * 0.62, kb, Math.max(kUst, dc * 0.62) + 0.3)], 0, 3), ZN(ZE, T(0, 0, s > 0 ? D / 2 : -D / 2 - 3)));
    // göbek: Ø dc delik, DIN 6885-1 kama kanalı (b × t2)
    const [z0, z1] = s > 0 ? [D / 2 + 2, Z / 2] : [-Z / 2, -D / 2 - 2];
    g.ekle(prizma(daire(0, 0, dc * 0.95, 48), [kamaliDelik(dc / 2, kb, kUst, 48)], -z1, -z0), ZN(ZE, T(0, yc, 0)));
  }
  // sonsuz vida yuvası: gövdenin altında X boyunca; +X ucunda kapak, −X ucunda motor boynu ve giriş flanşı (B14, 4 delik)
  const yv = -a, rw = Math.max(S * 0.26, a * 0.55), xL = -S / 2 - X * 0.12, xR = S / 2 + X * 0.06;
  // giriş: sonsuz vida delik mil (motor mili kamasıyla girer), girişten X·0,45 derinliğe
  const rIn = rw * 0.42, xIn = xL + X * 0.45;
  xEkseni([[rIn, xL], [rw, xL], [rw, xR], [0, xR], [0, xIn], [rIn, xIn]], 48, 0, yv, 0)(g);
  // vida yuvasını gövdeye bağlayan döküm: çıkış deliğine (Ø dc · 1,24) girmez
  const yUst = -dc * 0.62 - 1;
  g.ekle(kutu(0, (yv + yUst) / 2, 0, S * 0.9, yUst - yv, D * 0.72));
  xEkseni([[0, xR], [rw * 1.08, xR], [rw * 1.08, xR + 6], [rw * 0.6, xR + 9], [0, xR + 9]], 48, 0, yv, 0)(g);
  for (let i = 0; i < 4; i++) g.ekle(torna([[0, 0], [2.6, 0], [2.6, 2], [0, 2]], 10), ZN(RZ(-PI / 2), T(xR + 6, rw * 0.8, 0), RX(PI / 4 + i * PI / 2), T(0, yv, 0)));
  const xN = xL - 8;
  xEkseni([[rIn, xN], [rw * 0.95, xN], [rw * 1.05, xL], [rIn, xL]], 48, 0, yv, 0)(g);
  // giriş flanşı: ortası motorun B14 merkezleme bileziği (N) için açık
  const fl = [0, 1, 2, 3].map((i) => daire(Math.cos(PI / 4 + i * PI / 2) * Fd * 0.42, Math.sin(PI / 4 + i * PI / 2) * Fd * 0.42, Math.max(3.5, Fd * 0.035), 18));
  g.ekle(prizma(daire(0, 0, Fd / 2, 64), [...fl, daire(0, 0, Fd * 0.36, 48)], 0, 10), ZN(RZ(PI / 2), T(xN, yv, 0)));
  // havalandırma tapası (üst)
  g.ekle(torna([[0, 0], [6, 0], [6, 5], [4, 5], [4, 10], [0, 10]], 6), T(S * 0.18, S / 2 - 0.5, 0));
  return {
    parcalar: [{ ad: 'NMRV' + olcu + ' redüktör', rol: 'govde', renk: '#a9b4bf', pos: g.p }],
    bilgi: { ad: 'NMRV ' + olcu, olcu: [['Eksen arası', a], ['Çıkış delik Ø', dc + ' (kama kanalı DIN 6885-1, ' + kb + ' × ' + kt2 + ')'], ['Gövde boyu × çıkış eni', X + ' × ' + Z], ['Giriş flanşı Ø', Fd + ' (B14, tipik)']], kaynak: 'Motovario NMRV (RS ürün sayfaları); gövde ayrıntısı temsilî', not: 'Çıkış (delik mil) Z ekseninde, giriş (motor) −X ucunda. Bağlantı delik ölçüleri için üretici çizimine bak.' },
  };
}

function ayak(olcu) {
  const [m, Db, hb, Lm, s] = AYAK[olcu] || AYAK.M12;
  const g = new Ag(), k = new Ag();
  // kauçuk taban + çelik çanak
  k.ekle(torna([[0, 0], [Db / 2 - 1, 0], [Db / 2, 1.5], [Db / 2, hb * 0.35], [0, hb * 0.35]], 48));
  g.ekle(torna([[0, hb * 0.33], [Db / 2 - 0.5, hb * 0.33], [Db / 2 - 2, hb * 0.6], [Db * 0.28, hb], [m * 0.9, hb + 4], [0, hb + 4]], 48));
  // diş mil + mafsal topu
  g.ekle(torna([[0, hb], [m / 2, hb], [m / 2, hb + Lm], [m / 2 - 1, hb + Lm + 1], [0, hb + Lm + 1]], 24));
  // iki somun (altıgen: 6 kenarlı döndürme)
  for (const y of [hb + 8, hb + Lm * 0.55]) g.ekle(torna([[m / 2, 0], [s / Math.sqrt(3), 0], [s / Math.sqrt(3), m * 0.8], [m / 2, m * 0.8]], 6), T(0, y, 0));
  return {
    parcalar: [{ ad: 'Ayarlı ayak ' + olcu + ' · mil', rol: 'mil', mat: 'paslanmaz', pos: g.p }, { ad: 'Ayarlı ayak ' + olcu + ' · kauçuk taban', rol: 'taban', renk: '#1f2226', pos: k.p }],
    bilgi: { ad: 'Ayarlı ayak ' + olcu, olcu: [['Diş', olcu], ['Taban Ø', Db], ['Mil boyu', Lm], ['Somun anahtar ağzı', s]], kaynak: 'Tipik katalog ölçüsü (üreticiye göre değişir)', not: 'Mil ucu şaseye kaynaklı somuna ya da kör deliğe vidalanır.' },
  };
}

function teker(olcu, varyant = 'oynak') {
  const [Dt, bt, Ht, px, pz, jx, jz] = TEKER[olcu] || TEKER[100];
  const g = new Ag(), t = new Ag(), j = new Ag();
  const yE = Dt / 2;                                  // teker ekseni
  const yP = Ht - 6;                                  // plaka altı
  // üst plaka (4 delikli)
  g.ekle(prizma(yuvDik(0, 0, px, pz, 5), [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => slot(a * jx / 2, b * jz / 2, 11, 8.5, 8)), yP, Ht));
  if (varyant === 'oynak') {   // bilyalı döner tabla
    g.ekle(torna([[0, yP - 10], [px * 0.36, yP - 10], [px * 0.42, yP - 4], [px * 0.42, yP], [0, yP]], 48));
    g.ekle(torna(halka(0, 6, yP - 16, yP - 10), 16));
  }
  // çatal: iki yan sac + üst köprü
  const yk = varyant === 'oynak' ? yP - 10 : yP, cz = bt / 2 + 4, kal = 3.5, ofs = varyant === 'oynak' ? -Dt * 0.18 : 0;
  g.ekle(kutu(ofs * 0.5, yk - 2.5, 0, Dt * 0.5, 5, bt + 2 * (4 + kal)));
  for (const s of [-1, 1]) {
    const yan = [[ofs - Dt * 0.17, yE], [ofs + Dt * 0.17, yE], [Dt * 0.22, yk - 4], [-Dt * 0.22, yk - 4]];
    g.ekle(prizma(yan, [], -kal / 2, kal / 2), ZN(RX(-PI / 2), T(0, 0, s * (cz + kal / 2))));
    g.ekle(prizma(daire(ofs, 0, Dt * 0.17, 28), [], -kal / 2, kal / 2), ZN(RX(-PI / 2), T(0, yE, s * (cz + kal / 2))));
  }
  // aks + somunlar
  zEkseni([[0, -cz - 9], [4, -cz - 9], [4, cz + 9], [0, cz + 9]], 20, ofs, yE, 0)(g);
  for (const s of [-1, 1]) zEkseni([[3.5, 0], [7.5, 0], [7.5, 6], [3.5, 6]].map(([r, y]) => [r, y + (s > 0 ? cz + kal : -cz - kal - 6)]), 6, ofs, yE, 0)(g);
  // teker: kauçuk bandaj (yuvarlatılmış) + polipropilen jant
  const rr = Dt / 2, rj = Dt * 0.36;
  const band = [[rj, -bt / 2], [rr - 4, -bt / 2], [rr - 1, -bt / 2 + 2.5], [rr, -bt / 2 + 6], [rr, bt / 2 - 6], [rr - 1, bt / 2 - 2.5], [rr - 4, bt / 2], [rj, bt / 2]];
  zEkseni(band.map(([r, y]) => [r, y]), 64, ofs, yE, 0)(t);
  zEkseni([[5, -bt / 2 - 1], [rj + 0.5, -bt / 2 + 2], [rj + 0.5, bt / 2 - 2], [5, bt / 2 + 1]], 48, ofs, yE, 0)(j);
  zEkseni([[rj * 0.45, -bt / 2 - 1.5], [rj * 0.75, -bt / 2 - 1.5], [rj * 0.75, bt / 2 + 1.5], [rj * 0.45, bt / 2 + 1.5]], 40, ofs, yE, 0)(j);
  return {
    parcalar: [
      { ad: 'Tekerlek Ø' + Dt + ' ' + varyant + ' · çatal', rol: 'catal', mat: 'paslanmaz', pos: g.p },
      { ad: 'Tekerlek Ø' + Dt + ' · kauçuk bandaj', rol: 'bandaj', renk: '#2a2d31', pos: t.p },
      { ad: 'Tekerlek Ø' + Dt + ' · jant', rol: 'jant', renk: '#d9dde2', pos: j.p },
    ],
    bilgi: { ad: 'Tekerlek Ø' + Dt + ' (' + (varyant === 'oynak' ? 'oynak' : 'sabit') + ')', olcu: [['Teker Ø × en', Dt + ' × ' + bt], ['Toplam yükseklik', Ht], ['Plaka', px + ' × ' + pz], ['Delik aralığı', jx + ' × ' + jz]], kaynak: 'Tipik hafif hizmet tekerleği (EN 12532 sınıfı); plaka ölçüleri üreticiye göre değişir', not: varyant === 'oynak' ? 'Teker ekseni plaka merkezinden kaçık (dönüş için).' : '' },
  };
}

// sigma profil kesiti (XY), Z boyunca boy kadar
function sigmaKesit(olcu) {
  const [a, ag, ic, der, dud, dc] = SIGMA[olcu] || SIGMA['40x40'];
  const h = a / 2, P = [];
  // bir kenar boyunca (alt kenar: y = −h) kanalı olan dış kontur; 4 kenar için döndür
  const kenar = [[-h + 2, -h], [-ag / 2, -h], [-ag / 2, -h + dud], [-ic / 2, -h + dud + 1.5], [-ic / 2 + 2, -h + der], [ic / 2 - 2, -h + der], [ic / 2, -h + dud + 1.5], [ag / 2, -h + dud], [ag / 2, -h], [h - 2, -h]];
  for (let r = 0; r < 4; r++) { const c = Math.cos(r * PI / 2), s = Math.sin(r * PI / 2); for (const [x, y] of kenar) P.push([x * c - y * s, x * s + y * c]); }
  const kose = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => daire(u * a * 0.31, v * a * 0.31, a * 0.055, 16));
  return { dis: P, delik: daire(0, 0, dc / 2, 24), kose, a };
}
function sigma(olcu, boy = 500) {
  const k = sigmaKesit(olcu), g = new Ag();
  g.ekle(prizma(k.dis, [k.delik, ...k.kose], 0, boy));   // XZ kesit, Y boyunca boy (dikey dikme)
  return {
    parcalar: [{ ad: 'Sigma ' + olcu + ' × ' + boy, rol: 'profil', mat: 'aluminyum', pos: g.p }],
    bilgi: { ad: 'Sigma profil ' + olcu, olcu: [['Kesit', olcu], ['Boy', boy], ['Kanal ağzı', SIGMA[olcu][1]]], kaynak: 'Tipik 8 / 10 seri alüminyum makine profili (kanal biçimi üreticiye göre değişir)', not: 'Dikey üretilir; yatay kullanmak için Döndür.' },
  };
}

// imbus cıvata: eksen Y; yerel y = 0 sıkılan yüzey. Pullu: pul 0 … t, baş pulun üstünde; gövde başın altından aşağı (−Y) L boyunca.
function imbus(olcu, boy, pul) {
  const [dk, k, sw, ty] = IMBUS[olcu], dn = parseFloat(olcu.slice(1)), L = boyOku('imbus', boy);
  const [p1, p2, ph] = PUL_9021[olcu], y0 = pul ? ph : 0;
  const g = new Ag();
  // baş: silindir, üst kenarı pahlı; üstte altıgen yuva (ty derin, yuvanın dibi düz)
  const alti = Array.from({ length: 6 }, (_, i) => [sw / Math.sqrt(3) * Math.cos(PI / 6 + i * PI / 3), sw / Math.sqrt(3) * Math.sin(PI / 6 + i * PI / 3)]);
  const pah = Math.min(0.6, dk * 0.05);
  g.ekle(prizma(daire(0, 0, dk / 2, 40), [], y0, y0 + k - ty));                           // başın alt kısmı (üst yüzü yuvanın dibi)
  g.ekle(prizma(daire(0, 0, dk / 2 - pah, 40), [alti], y0 + k - ty, y0 + k));            // yuvalı üst kısım
  g.ekle(torna([[dk / 2 - pah, y0 + k - ty], [dk / 2, y0 + k - ty], [dk / 2, y0 + k - pah], [dk / 2 - pah, y0 + k]], 40));   // pah halkası
  g.ekle(torna([[0, y0 - L], [dn / 2 - 0.3, y0 - L], [dn / 2, y0 - L + 0.3], [dn / 2, y0 + 0.01], [0, y0 + 0.01]], 24));   // gövde (uç pahlı)
  // kozmetik diş: uçtan b = 2d + 12 boyunca (ISO 4762), eksen +Y, uç y0 − L
  const P = KABA_DIS[olcu], b = Math.min(L, 2 * dn + 12);
  const disler = P ? [{ yan: 'dis', olcu, d: dn, P, bas: 0, boy: b, r: dn / 2, eks: { o: [0, y0 - L, 0], ax: [0, 1, 0] } }] : [];
  const parcalar = [{ ad: 'ISO 4762 ' + olcu + '×' + L + ' imbus cıvata', rol: 'civata', mat: 'celik', renk: '#4b5563', pos: g.p, disler }];
  if (pul) parcalar.push({ ad: 'DIN 9021 ' + olcu + ' geniş pul (Ø' + p2 + ')', rol: 'pul', mat: 'celik', renk: '#cbd5e1', pos: torna(halka(p1 / 2, p2 / 2, 0, ph), 40).p, ayri: true });
  return {
    parcalar,
    bilgi: { ad: 'ISO 4762 ' + olcu + '×' + L, olcu: [['Diş', olcu], ['Boy (baş altından)', L], ['Baş Ø × yükseklik', dk + ' × ' + k], ['İmbus anahtarı', sw]].concat(pul ? [['Pul DIN 9021', p1 + ' / ' + p2 + ' × ' + ph]] : []), kaynak: 'ISO 4762, DIN 9021 (tipik ölçüler)', not: 'Eksen Y, baş yukarıda; y = 0 sıkılan yüzey. Yatay kullanmak için Döndür X ±90°.' },
  };
}
// paralel kama: boy X, genişlik Z, yükseklik Y (0 … h); uçlar yarım daire (A biçimi)
function zincir(olcu, disSayisi = 18, delik = 20) {
  const z = Math.max(10, Math.min(80, Math.round(Number(disSayisi) || 18)));
  const d = Math.max(0, Math.min(200, Number(delik) || 0));
  const o = zincirOlcu(olcu, z), kal = Math.max(3, o.bf);
  const profil = zincirCevre(olcu, z);
  const delikler = d > 0 ? [daire(0, 0, d / 2, 64)] : [];
  const g = new Ag().ekle(prizma(profil, delikler, -kal / 2, kal / 2));
  return {
    parcalar: [{ ad: 'Zincir dişlisi ' + olcu + ' · ' + z + ' diş · Ø' + r3(o.da), rol: 'disli', mat: 'celik', renk: '#64748b', pos: g.p }],
    bilgi: { ad: 'Zincir dişlisi ' + olcu, olcu: [['Zincir standardı', olcu + ' (ISO 606 B serisi)'], ['Diş sayısı', z], ['Hatve', o.p], ['Makara Ø', o.d1], ['Bölüm dairesi Ø', r3(o.d)], ['Dış çap Ø', r3(o.da)], ['Diş genişliği', r3(kal)], ['Mil deliği Ø', d || 'deliksiz']], kaynak: 'ISO 606 / DIN 8187 B serisi; diş profili zincir makarası geometrisinden hesaplanır', not: 'Bu geometri standart zincir dişlisi çevresine göre oluşturulmuş 3B ön modeldir. Kama, göbek ve üreticiye özgü gövde/bağlantı ölçüleri ayrıca tanımlanmalıdır.' },
  };
}
// mil + DIN 6885 kama (X ekseninde, x0 → x0 + L, yE ekseninde); kama üstte
function milKamali(d, L, [b, h], x0, yE) {
  const m = new Ag(), c = Math.min(1, d * 0.06);
  xEkseni([[0, x0], [d / 2, x0], [d / 2, x0 + L - c], [d / 2 - c, x0 + L], [0, x0 + L]], 32, 0, yE, 0)(m);
  const kL = Math.max(b * 2, L - 6), t1 = h * 0.6;
  const k = new Ag().ekle(prizma(yuvDik(x0 + 3 + kL / 2, 0, kL, b, b / 2, 6), [], d / 2 - t1, d / 2 - t1 + h), T(0, yE, 0));
  return { m, k };
}
// AC servo motor: kare flanş (köşeleri pahlı, köşegenlerde 4 delik), merkezleme bileziği, kare gövde, arka enkoder kapağı, üstte güç ve
// enkoder soketleri; mil kamalı. Eksen X, flanş ön yüzü x = 0, mil +X; eksen yüksekliği LC / 2 (gövde tabanı y = 0)
function servo(olcu, boy) {
  const [LC, LB, tb, LA, LZ, tf, S, LR, kama, Lv] = SERVO[olcu] || SERVO[60];
  const Lg = Math.max(80, Math.min(400, Number(boy) || Lv)), yE = LC / 2, g = new Ag();
  const XZ = (v) => [v[1], v[0] + yE, v[2]];   // prizma (x: yükseklik, z | y: eksen) → eksen X
  const pah = LC * 0.12, kare = (a, p) => [[-a / 2 + p, -a / 2], [a / 2 - p, -a / 2], [a / 2, -a / 2 + p], [a / 2, a / 2 - p], [a / 2 - p, a / 2], [-a / 2 + p, a / 2], [-a / 2, a / 2 - p], [-a / 2, -a / 2 + p]];
  const del = [0, 1, 2, 3].map((i) => daire(Math.cos(PI / 4 + i * PI / 2) * LA / 2, Math.sin(PI / 4 + i * PI / 2) * LA / 2, LZ / 2, 16));
  g.ekle(prizma(kare(LC, pah), del, -tf, 0), XZ);
  xEkseni(halka(0, LB / 2, 0, tb), 48, 0, yE, 0)(g);
  // gövde: flanştan biraz küçük kare (köşe yuvarlak), arkada enkoder kapağı
  const Le = Math.min(30, Lg * 0.22);
  g.ekle(prizma(yuvDik(0, 0, LC - 4, LC - 4, LC * 0.1, 4), [], -(Lg - Le), -tf), XZ);
  g.ekle(prizma(yuvDik(0, 0, LC - 8, LC - 8, LC * 0.14, 4), [], -Lg, -(Lg - Le)), XZ);
  const govde = g.p;
  // soketler (üstte, arka bölümde): güç (büyük) ve enkoder; dik silindir + açılı fiş gövdesi
  const s = new Ag();
  const soket = (x, r) => { s.ekle(torna(halka(0, r, 0, r * 1.2), 24), T(x, LC - 2, 0)); s.ekle(kutu(x, LC - 2 + r * 1.2 + r * 0.75, 0, r * 2.2, r * 1.5, r * 1.9)); };
  soket(-(Lg - Le) + LC * 0.28, LC * 0.13); soket(-(Lg - Le) + LC * 0.62, LC * 0.11);
  const { m, k } = milKamali(S, LR, kama, 0, yE);
  return {
    parcalar: [{ ad: 'Servo motor □' + LC + ' gövde', rol: 'govde', renk: '#1f2937', pos: govde }, { ad: 'Servo motor soketleri', rol: 'soket', renk: '#6b7280', pos: s.p },
      { ad: 'Servo motor mili Ø' + S, rol: 'mil', mat: 'celik', pos: m.p }, { ad: 'Kama ' + kama[0] + '×' + kama[1], rol: 'kama', mat: 'celik', renk: '#94a3b8', pos: k.p, ayri: true }],
    bilgi: { ad: 'AC servo motor, kare flanş ' + LC, olcu: [['Flanş □ LC', LC], ['Merkezleme Ø LB × derinlik', LB + ' × ' + tb], ['Bağlantı çemberi Ø LA', LA + ' (4 × Ø' + LZ + ')'], ['Mil Ø × boy', S + ' × ' + LR], ['Gövde boyu (örnek)', Lg]],
      kaynak: 'Delta ECMA-C2 ve Moons SM060 / Omron R88M-K katalog ölçüleri (flanş, merkezleme, delik, mil)', not: 'Gövde boyu güce ve frene göre değişir; kullanılan motorun kataloğundan girilmeli. Eksen X, flanş yüzü x = 0.' },
  };
}
// planet redüktör (PLE tipi, 1 kademe): giriş tarafında motor flanşına uygun kare adaptör (x 0 …), yuvarlak gövde, çıkış merkezleme
// bileziği, kamalı çıkış mili +X. Eksen yüksekliği: motor flanşının yarısı (aynı boy motorla aynı eksen)
function planet(olcu, motorLC) {
  const [D6, D5, D3, L3, L1, kama] = PLANET[olcu] || PLANET[60];
  const LC = Number(motorLC) > 0 ? Number(motorLC) : D6, yE = Math.max(LC, D6) / 2, g = new Ag(), Lg = L1 - L3, La = Math.round(Lg * 0.34);
  const XZ = (v) => [v[1], v[0] + yE, v[2]];
  g.ekle(prizma(yuvDik(0, 0, LC, LC, LC * 0.08, 4), [], 0, La), XZ);                    // kare motor adaptörü
  xEkseni([[0, La], [D6 / 2, La], [D6 / 2, Lg - 4], [D6 / 2 - 2, Lg - 2], [0, Lg - 2]], 48, 0, yE, 0)(g);   // gövde
  xEkseni([[0, Lg - 2], [D5 / 2, Lg - 2], [D5 / 2, Lg], [0, Lg]], 40, 0, yE, 0)(g);  // çıkış merkezleme bileziği
  const { m, k } = milKamali(D3, L3, kama, Lg, yE);
  return {
    parcalar: [{ ad: 'Planet redüktör gövdesi (PLE ' + olcu + ')', rol: 'govde', renk: '#9ca3af', mat: 'aluminyum', pos: g.p }, { ad: 'Redüktör çıkış mili Ø' + D3, rol: 'mil', mat: 'celik', pos: m.p },
      { ad: 'Kama ' + kama[0] + '×' + kama[1], rol: 'kama', mat: 'celik', renk: '#94a3b8', pos: k.p, ayri: true }],
    bilgi: { ad: 'Planet redüktör ' + olcu + ' (1 kademe)', olcu: [['Gövde Ø D6', D6], ['Çıkış merkezleme Ø D5', D5], ['Çıkış mili Ø D3 × L3', D3 + ' × ' + L3], ['Toplam boy L1', L1], ['Motor flanşı □', LC]],
      kaynak: 'Neugart PLE ürün sayfası ve kataloğu (D3, D5, D6, L1, L3)', not: 'Giriş adaptörü motor flanşına göre üretilir; adaptör / gövde bölüm boyları ve çıkış yüzü delikleri yaklaşık, montaj ölçüsü için üretici çizimine bak.' },
  };
}
// çeneli elastik kaplin: iki göbek (bore d1, d2), aralarında kırmızı yıldız (spider); eksen X, x 0 … L
function kaplin(olcu, d1, d2) {
  const [L, l1, E, s, DH, dH, D, N, dmax] = KAPLIN[olcu] || KAPLIN[19], yE = DH / 2;
  const b = (v) => Math.max(0, Math.min(dmax, Number(v) || 0));
  const g1 = new Ag(), g2 = new Ag(), y = new Ag();
  const gobek = (g, x0, yon, d) => {   // yon +1: x0'dan +X'e, −1: −X'e
    const X = (a) => x0 + yon * a, P = [[d / 2, X(0)], [D / 2, X(0)], [D / 2, X(N)], [DH / 2, X(N)], [DH / 2, X(l1)], [d / 2, X(l1)]];
    xEkseni(yon > 0 ? P : [...P].reverse(), 48, 0, yE, 0)(g);
    // 3 tırnak (her biri 40°), yıldıza doğru E − s boyunca
    for (let i = 0; i < 3; i++) {
      const a0 = (yon > 0 ? 0 : PI / 3) + i * 2 * PI / 3;
      g.ekle(torna(yon > 0 ? halka(dH / 2 + 0.5, DH / 2, l1, l1 + E - s) : halka(dH / 2 + 0.5, DH / 2, -(l1 + E - s), -l1), 6, a0 - PI / 9, a0 + PI / 9), ZN(RZ(-PI / 2), T(x0, yE, 0)));
    }
  };
  gobek(g1, 0, 1, b(d1)); gobek(g2, L, -1, b(d2));
  y.ekle(torna(halka(dH / 2, DH / 2 - 0.5, l1 + s, l1 + E - s), 48), ZN(RZ(-PI / 2), T(0, yE, 0)));
  return {
    parcalar: [{ ad: 'Kaplin göbeği 1 (Ø' + b(d1) + ')', rol: 'gobek1', mat: 'aluminyum', renk: '#cbd5e1', pos: g1.p }, { ad: 'Kaplin göbeği 2 (Ø' + b(d2) + ')', rol: 'gobek2', mat: 'aluminyum', renk: '#cbd5e1', pos: g2.p },
      { ad: 'Kaplin yıldızı (elastomer)', rol: 'yildiz', renk: '#dc2626', pos: y.p }],
    bilgi: { ad: 'Çeneli kaplin boy ' + olcu, olcu: [['Toplam boy L', L], ['Göbek boyu l1', l1], ['Dış Ø DH', DH], ['Göbek Ø D', D], ['Delikler', b(d1) + ' / ' + b(d2) + ' (en çok ' + dmax + ')']],
      kaynak: 'KTR ROTEX alüminyum döküm (Al-D) tablosu; Anaheim Automation KTR ROTEX 19 / 24 sayfaları', not: 'Eksen X, x 0 … L. Delikler kamalı ya da sıkma vidalı yapılır; yıldız sertliği torka göre seçilir.' },
  };
}
function kama(olcu, boy) {
  const [b, h] = KAMA[olcu], L = Math.max(b, boyOku('kama', boy));
  const g = new Ag().ekle(prizma(yuvDik(0, 0, L, b, b / 2, 10), [], 0, h));
  return {
    parcalar: [{ ad: 'Kama DIN 6885-1 A ' + b + '×' + h + '×' + L, rol: 'kama', mat: 'celik', renk: '#94a3b8', pos: g.p }],
    bilgi: { ad: 'Kama ' + b + '×' + h + '×' + L, olcu: [['b × h', b + ' × ' + h], ['Boy', L]], kaynak: 'DIN 6885-1 (A biçimi)', not: 'Boy X, genişlik Z, alt yüz y = 0. Mil çapına göre seçim: Ø17–22 → 6×6, Ø22–30 → 8×7, Ø30–38 → 10×8.' },
  };
}

export function eleman(o = {}) {
  const tur = TURLER[o.tur] ? o.tur : 'motor', ol = OLCULER[tur].includes(String(o.olcu)) ? String(o.olcu) : OLCULER[tur][Math.min(2, OLCULER[tur].length - 1)];
  if (tur === 'motor') return motor(ol, ['b3', 'b5', 'b14', 'b35'].includes(o.varyant) ? o.varyant : 'b3');
  if (tur === 'ucp') return ucp(ol);
  if (tur === 'ucf') return ucf(ol, Math.max(0, Math.min(50, +o.sac || 0)));
  if (tur === 'nmrv') return nmrv(ol);
  if (tur === 'ayak') return ayak(ol);
  if (tur === 'teker') return teker(ol, o.varyant === 'sabit' ? 'sabit' : 'oynak');
  if (tur === 'imbus') return imbus(ol, o.boy, o.varyant !== 'yok');
  if (tur === 'kama') return kama(ol, o.boy);
  if (tur === 'zincir') return zincir(ol, o.dis, o.delik);
  if (tur === 'servo') return servo(ol, o.boy);
  if (tur === 'planet') return planet(ol, o.motor);
  if (tur === 'kaplin') return kaplin(ol, o.d1 ?? 14, o.d2 ?? 20);
  return sigma(ol, boyOku('sigma', o.boy));
}

// Uygulamaya: tek alt parçanın (rol) konumları, sınır kutusu ortası x/z = 0, taban y = 0'a taşınmış hâli + kayma (orijinal → yeni)
export function elemanAg(o, rol) {
  const e = eleman(o), p = e.parcalar.find((q) => q.rol === rol) || e.parcalar[0];
  return Float32Array.from(p.pos);
}
// elemanın bütün alt parçalarının ortak sınır kutusu (yerleştirme için)
export function kutuOf(pos) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
  return { min: mn, max: mx };
}
export const __ic = { torna, kutu, prizma, daire, yuvDik, slot };
