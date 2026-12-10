// Ürün Kataloğu — 3. bölüm: Demir profiller. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı arayüz
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// I / H: EN 10365 sıcak haddelenmiş paralel başlıklı profiller (h yükseklik, b başlık genişliği, tw gövde, tf başlık
// kalınlığı, r köşe yarıçapı). U: EN 10279 UPN. Kutu: EN 10219 soğuk şekillendirilmiş kare / dikdörtgen kutu.
// L: EN 10056-1 eşit ve eşit olmayan kollu köşebent. Her satır en az iki ayrı kaynakla karşılaştırılmıştır (kaynak
// alanında); tek kaynakta bulunan satır alınmamıştır. Marka / logo yoktur.
// Model: kesit (köşe yarıçaplarıyla) boy kadar çekilir; profil dik durur (y ekseni boyunca), kesit merkezi eksende.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf_ = (v) => String(r3(v)).replace('.', ',');
const YOGUNLUK = 7.85e-6;   // çelik, kg/mm³ (7850 kg/m³)

// EN 10365: [h, b, tw, tf, r]
export const IPE = { 80: [80, 46, 3.8, 5.2, 5], 100: [100, 55, 4.1, 5.7, 7], 120: [120, 64, 4.4, 6.3, 7], 140: [140, 73, 4.7, 6.9, 7], 160: [160, 82, 5, 7.4, 9], 180: [180, 91, 5.3, 8, 9], 200: [200, 100, 5.6, 8.5, 12], 220: [220, 110, 5.9, 9.2, 12], 240: [240, 120, 6.2, 9.8, 15], 270: [270, 135, 6.6, 10.2, 15], 300: [300, 150, 7.1, 10.7, 15] };
export const HEA = { 100: [96, 100, 5, 8, 12], 120: [114, 120, 5, 8, 12], 140: [133, 140, 5.5, 8.5, 12], 160: [152, 160, 6, 9, 15], 180: [171, 180, 6, 9.5, 15], 200: [190, 200, 6.5, 10, 18], 220: [210, 220, 7, 11, 18], 240: [230, 240, 7.5, 12, 21], 260: [250, 260, 7.5, 12.5, 24], 280: [270, 280, 8, 13, 24], 300: [290, 300, 8.5, 14, 27] };


// EN 10279 UPN: [h, b, tw, tf, r1, kütle kg/m, alan cm²]. h, b, tw, tf, kütle, alan iki kaynakta aynı
// (ArcelorMittal UPN çizelgesi, projectmaterials EN 10279 tablosu); r1 yalnız ArcelorMittal'de (yalnız çizim için).
export const UPN = { 50: [50, 38, 5, 7, 7, 5.59, 7.12], 65: [65, 42, 5.5, 7.5, 7.5, 7.09, 9.03], 80: [80, 45, 6, 8, 8, 8.64, 11.0], 100: [100, 50, 6, 8.5, 8.5, 10.6, 13.5],
  120: [120, 55, 7, 9, 9, 13.4, 17.0], 140: [140, 60, 7, 10, 10, 16.0, 20.4], 160: [160, 65, 7.5, 10.5, 10.5, 18.8, 24.0], 180: [180, 70, 8, 11, 11, 22.0, 28.0],
  200: [200, 75, 8.5, 11.5, 11.5, 25.3, 32.2], 220: [220, 80, 9, 12.5, 12.5, 29.4, 37.4], 240: [240, 85, 9.5, 13, 13, 33.2, 42.3], 260: [260, 90, 10, 14, 14, 37.9, 48.3],
  280: [280, 95, 10, 15, 15, 41.8, 53.3], 300: [300, 100, 10, 16, 16, 46.2, 58.8], 320: [320, 100, 14, 17.5, 17.5, 59.5, 75.8], 350: [350, 100, 14, 16, 16, 60.6, 77.3],
  380: [380, 102, 13.5, 16, 16, 63.1, 80.4], 400: [400, 110, 14, 18, 18, 71.8, 91.5] };
// EN 10219 kutu: [B, H, t, alan cm², kütle kg/m]. Kaynak 1 voestalpine Krems EN 10219 kataloğu; kaynak 2 Lefin Steel
// EN 10219 / thyssenkrupp / Tata Hybox. Köşe yarıçapları EN 10219-2 hesap değerleriyle (aşağıda); alan bu kesitle tutar.
export const KUTU = { '20×20×2': [20, 20, 2, 1.34, 1.05], '30×30×2': [30, 30, 2, 2.14, 1.68], '40×40×3': [40, 40, 3, 4.21, 3.30], '50×50×3': [50, 50, 3, 5.41, 4.25],
  '60×60×3': [60, 60, 3, 6.61, 5.19], '70×70×4': [70, 70, 4, 10.15, 7.97], '80×80×4': [80, 80, 4, 11.75, 9.22], '100×100×4': [100, 100, 4, 14.95, 11.73],
  '100×100×5': [100, 100, 5, 18.36, 14.41], '120×120×5': [120, 120, 5, 22.36, 17.55], '150×150×6': [150, 150, 6, 33.63, 26.40], '200×200×8': [200, 200, 8, 59.24, 46.51],
  '40×20×2': [40, 20, 2, 2.14, 1.68], '50×30×3': [50, 30, 3, 4.21, 3.30], '60×40×3': [60, 40, 3, 5.41, 4.25], '80×40×3': [80, 40, 3, 6.61, 5.19],
  '100×50×4': [100, 50, 4, 10.95, 8.59], '120×60×4': [120, 60, 4, 13.35, 10.48], '150×100×5': [150, 100, 5, 23.36, 18.33], '200×100×6': [200, 100, 6, 33.63, 26.40] };
// EN 10056-1 köşebent: [a, b, t, r1, r2, kütle kg/m, alan cm²]. Kaynak 1 ArcelorMittal köşebent çizelgeleri; kaynak 2
// Europanels / British Steel / Murray Steel (eşit olmayan). Tek kaynakta bulunan boylar (ör. 120×80×10) alınmadı.
export const L_ESIT = { '25×25×3': [25, 25, 3, 3.5, 1.75, 1.12, 1.42], '30×30×3': [30, 30, 3, 5, 2.5, 1.36, 1.74], '40×40×4': [40, 40, 4, 6, 3, 2.42, 3.08],
  '50×50×5': [50, 50, 5, 7, 3.5, 3.77, 4.80], '60×60×6': [60, 60, 6, 8, 4, 5.42, 6.91], '70×70×7': [70, 70, 7, 9, 4.5, 7.38, 9.40], '80×80×8': [80, 80, 8, 10, 5, 9.63, 12.3],
  '90×90×9': [90, 90, 9, 11, 5.5, 12.2, 15.5], '100×100×10': [100, 100, 10, 12, 6, 15.0, 19.2], '120×120×12': [120, 120, 12, 13, 6.5, 21.6, 27.5],
  '150×150×15': [150, 150, 15, 16, 8, 33.8, 43.0], '200×200×20': [200, 200, 20, 18, 9, 59.9, 76.3] };
export const L_ESITSIZ = { '100×65×7': [100, 65, 7, 10, 5, 8.77, 11.2], '100×65×8': [100, 65, 8, 10, 5, 9.94, 12.7], '100×65×10': [100, 65, 10, 10, 5, 12.3, 15.6],
  '150×90×10': [150, 90, 10, 12, 6, 18.2, 23.2], '200×100×10': [200, 100, 10, 15, 7.5, 23.0, 29.2], '200×100×12': [200, 100, 12, 15, 7.5, 27.3, 34.8] };

export const GRUPLAR = [['profil', 'Demir profil (I / H / U / kutu / köşebent)']];
const BOY = [500, 1000, 2000, 3000, 6000];
const NOT = 'Boy isteğe göre (piyasada çoğunlukla 6 m / 12 m çubuk). Ağırlık kesitten hesaplanır (çelik 7850 kg/m³); haddeleme toleransı yüzünden tartı biraz farklı çıkabilir.';
export const AILELER = [
  { id: 'ipe', grup: 'profil', ad: 'IPE profil (I kiriş)', std: 'EN 10365', es: 'DIN 1025-5', ara: 'ipe profil i profil kiriş putrel demir profil lama', tablo: IPE, on: 'IPE', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10365 ölçüleri; ArcelorMittal Avrupa I profilleri çizelgesi, BOLTS IPE tablosu ve wermac.org IPE tablosu ile karşılaştırıldı.', not: NOT },
  { id: 'hea', grup: 'profil', ad: 'HEA profil (geniş başlıklı H)', std: 'EN 10365', es: 'DIN 1025-3', ara: 'hea he a h profil geniş başlıklı kolon putrel demir profil', tablo: HEA, on: 'HEA', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10365 ölçüleri; ArcelorMittal Avrupa geniş başlıklı profiller çizelgesi, BOLTS HEA tablosu ve wermac.org / projectmaterials HEA tabloları ile karşılaştırıldı.', not: NOT },
  { id: 'upn', sekil: 'U', grup: 'profil', ad: 'UPN profil (U demir)', std: 'EN 10279', es: 'DIN 1026-1', ara: 'upn u profil u demir npu lama kanal profil demir profil', tablo: UPN, vars: '100', on: 'UPN', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10279 ölçüleri; ArcelorMittal UPN çizelgesi ve projectmaterials EN 10279 tablosu ile karşılaştırıldı (h, b, tw, tf, kütle, alan). Köşe yarıçapı yalnız ArcelorMittal\'de.',
    not: 'Çizimde başlık iç yüzü düz çizilir (standarttaki hafif eğim gösterilmez); kesit alanı ve ağırlık standart tablodan alınır. ' + NOT },
  { id: 'kutu', sekil: 'kutu', sira: true, grup: 'profil', ad: 'Kutu profil (kare / dikdörtgen)', std: 'EN 10219', es: 'TS EN 10219', ara: 'kutu profil kare dikdortgen boru kutu demir dortgen profil konstruksiyon', tablo: KUTU, vars: '40×40×3', on: 'Kutu', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10219 soğuk şekillendirilmiş kutu profil; voestalpine Krems EN 10219 kataloğu ile Lefin Steel EN 10219 / thyssenkrupp / Tata Hybox tabloları karşılaştırıldı. 70×70×4, 120×120×5, 80×40×3 ve 120×60×4 ikinci kaynakta da var, sütun hizası okunamadı; dört satırın alanı köşe yarıçaplı kesitle ayrıca hesaplanıp doğrulandı.',
    not: 'Köşe yarıçapları EN 10219-2 hesap değerleri: t ≤ 6 mm için dış 2t, iç t; 6–10 mm için dış 2,5t, iç 1,5t. ' + NOT },
  { id: 'kosebent', sekil: 'L', sira: true, grup: 'profil', ad: 'Köşebent (eşit kollu L)', std: 'EN 10056-1', es: 'DIN 1028', ara: 'kosebent l profil l demir aci demiri esit kollu kosebent demir profil', tablo: L_ESIT, vars: '40×40×4', on: 'L', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10056-1 ölçüleri; ArcelorMittal eşit kollu köşebent çizelgesi ile Europanels ve British Steel tabloları karşılaştırıldı. 25×25×3, 30×30×3 ve 70×70×7 ikinci kaynakta standart adı olmadan yer alıyor; alanları kesitten ayrıca hesaplanıp doğrulandı. 80×80×8 kütlesi bir kaynakta 9,66 kg/m; iki kaynağın verdiği 9,63 kg/m alındı.', not: NOT },
  { id: 'kosebent-esitsiz', sekil: 'L', sira: true, grup: 'profil', ad: 'Köşebent (eşit olmayan kollu L)', std: 'EN 10056-1', es: 'DIN 1029', ara: 'kosebent esit olmayan farkli kollu l profil l demir aci demiri', tablo: L_ESITSIZ, on: 'L', boy: BOY, serbestBoy: [10, 12000],
    kaynak: 'EN 10056-1 ölçüleri; ArcelorMittal eşit olmayan köşebent çizelgesi ile Murray Steel ve British Steel tabloları karşılaştırıldı. Tek kaynakta bulunan 120×80×10 ve 150×100×10 alınmadı.', not: NOT },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => { const a = AILE[id] || {}, k = Object.keys(a.tablo || {}); return a.sira ? k : k.sort((x, y) => x - y); };

export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : a.vars ? a.vars : (ol.includes('200') ? '200' : ol[0]);
  const b = +o.boy;
  const boy = Number.isFinite(b) && b >= a.serbestBoy[0] && b <= a.serbestBoy[1] ? Math.round(b) : 1000;
  return { aile: a.id, olcu, boy };
}
export const boylar = (id) => (AILE[id] ? AILE[id].boy : []);
export const ad = (o) => { const n = normal(o); return AILE[n.aile].on + ' ' + n.olcu + ' × ' + n.boy; };

// Kesit alanı (mm²). I / H: iki başlık + gövde + dört köşe dolgusu (4 − π) r². U, kutu, L: standart tablodaki alan
// (U'da başlık eğimi çizilmediği için çizim alanı tablodan biraz farklıdır; ağırlık tablodan gelir).
export function alan(o) {
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu];
  if (a.sekil === 'U') return v[6] * 100;
  if (a.sekil === 'kutu') return v[3] * 100;
  if (a.sekil === 'L') return v[6] * 100;
  const [h, b, tw, tf, r] = v;
  return 2 * b * tf + (h - 2 * tf) * tw + (4 - Math.PI) * r * r;
}
const kutle = (o) => { const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu]; return a.sekil === 'U' ? v[5] : a.sekil === 'kutu' ? v[4] : a.sekil === 'L' ? v[5] : alan(n) * YOGUNLUK * 1000; };

// Çokgen köşelerini yuvarla: r[i] > 0 olan köşeye o yarıçapta, köşeye teğet yay (iç ve dış köşede çalışır)
export function yuvarla(pts, r, n = 8) {
  const out = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const P = pts[i], R = r[i] || 0;
    if (!(R > 0)) { out.push([r3(P[0]), r3(P[1])]); continue; }
    const A = pts[(i + N - 1) % N], C = pts[(i + 1) % N];
    const u1 = [A[0] - P[0], A[1] - P[1]], u2 = [C[0] - P[0], C[1] - P[1]];
    const l1 = Math.hypot(...u1), l2 = Math.hypot(...u2);
    const d1 = [u1[0] / l1, u1[1] / l1], d2 = [u2[0] / l2, u2[1] / l2];
    const aci = Math.acos(Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1])));
    const tg = R / Math.tan(aci / 2), bis = [d1[0] + d2[0], d1[1] + d2[1]], bl = Math.hypot(...bis);
    const M = [P[0] + (bis[0] / bl) * (R / Math.sin(aci / 2)), P[1] + (bis[1] / bl) * (R / Math.sin(aci / 2))];
    const T1 = [P[0] + d1[0] * tg, P[1] + d1[1] * tg], T2 = [P[0] + d2[0] * tg, P[1] + d2[1] * tg];
    let a1 = Math.atan2(T1[1] - M[1], T1[0] - M[0]), a2 = Math.atan2(T2[1] - M[1], T2[0] - M[0]);
    let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= n; k++) { const a = a1 + (da * k) / n; out.push([r3(M[0] + R * Math.cos(a)), r3(M[1] + R * Math.sin(a))]); }
  }
  return out;
}
const ortala = (pts, w, h) => pts.map(([x, y]) => [r3(x - w / 2), r3(y - h / 2)]);
// EN 10219-2 hesap yarıçapları: [dış, iç]
export const kutuYaricap = (t) => (t <= 6 ? [2 * t, t] : t <= 10 ? [2.5 * t, 1.5 * t] : [3 * t, 2 * t]);

// Kesit çizimi: { pts, more } (u = genişlik, v = yükseklik; dış kutunun merkezi eksende)
export function kesitCiz(o) {
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu];
  if (a.sekil === 'U') {
    const [h, b, tw, tf, r1] = v, r2 = r1 / 2;   // uç yarıçapı yalnız çizim için (r1 / 2)
    const p = [[0, 0], [b, 0], [b, tf], [tw, tf], [tw, h - tf], [b, h - tf], [b, h], [0, h]];
    return { pts: ortala(yuvarla(p, [0, 0, r2, r1, r1, r2, 0, 0]), b, h) };
  }
  if (a.sekil === 'kutu') {
    const [B, H, t] = v, [ro, ri] = kutuYaricap(t);
    const dis = yuvarla([[0, 0], [B, 0], [B, H], [0, H]], [ro, ro, ro, ro]);
    const ic = yuvarla([[t, t], [B - t, t], [B - t, H - t], [t, H - t]], [ri, ri, ri, ri]);
    return { pts: ortala(dis, B, H), more: [ortala(ic, B, H)] };
  }
  if (a.sekil === 'L') {
    const [A, B, t, r1, r2] = v;   // A dikey kol, B yatay kol
    const p = [[0, 0], [B, 0], [B, t], [t, t], [t, A], [0, A]];
    return { pts: ortala(yuvarla(p, [0, 0, r2, r1, r2, 0]), B, A) };
  }
  const [h, b, tw, tf, r] = v;
  return { pts: kesit(h, b, tw, tf, r) };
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
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu], A = alan(n), kg = kutle(n);
  const mm = (x) => tf_(x) + ' mm', std = ['Standart', a.std + ' (eşdeğer ' + a.es + ')'];
  const agirlik = a.sekil ? [['Kesit alanı (' + a.std + ')', tf_(Math.round(A) / 100) + ' cm²'], ['Ağırlık (' + a.std + ')', tf_(kg) + ' kg/m'], ['Bu boyda', tf_(Math.round(kg * n.boy / 10) / 100) + ' kg']]
    : [['Kesit alanı (hesap)', tf_(Math.round(A / 10) / 10) + ' cm²'], ['Ağırlık (hesap)', tf_(Math.round(A * YOGUNLUK * 1000 * 10) / 10) + ' kg/m'], ['Bu boyda (hesap)', tf_(Math.round(A * YOGUNLUK * n.boy * 100) / 100) + ' kg']];
  let ol;
  if (a.sekil === 'U') ol = [['Yükseklik h', mm(v[0])], ['Başlık genişliği b', mm(v[1])], ['Gövde kalınlığı tw', mm(v[2])], ['Başlık kalınlığı tf', mm(v[3])], ['Köşe yarıçapı r1', mm(v[4])]];
  else if (a.sekil === 'kutu') { const [ro, ri] = kutuYaricap(v[2]); ol = [['Dış ölçü', tf_(v[0]) + ' × ' + tf_(v[1]) + ' mm'], ['Et kalınlığı t', mm(v[2])], ['Köşe yarıçapı (dış / iç)', tf_(ro) + ' / ' + tf_(ri) + ' mm']]; }
  else if (a.sekil === 'L') ol = [['Kollar', tf_(v[0]) + ' × ' + tf_(v[1]) + ' mm'], ['Kalınlık t', mm(v[2])], ['Kök yarıçapı r1', mm(v[3])], ['Uç yarıçapı r2', mm(v[4])]];
  else ol = [['Yükseklik h', tf_(v[0])], ['Başlık genişliği b', tf_(v[1])], ['Gövde kalınlığı tw', tf_(v[2])], ['Başlık kalınlığı tf', tf_(v[3])], ['Köşe yarıçapı r', tf_(v[4])]];
  return { ad: ad(n), satirlar: [std, ...ol, ...agirlik], kaynak: a.kaynak, not: a.not };
}

export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], isim = ad(n), k = kesitCiz(n);
  const sk = { tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: k.pts, h: n.boy, taban: 0, ad: isim };
  if (k.more) sk.more = k.more;
  return {
    parcalar: [sk],
    ad: isim, yazi: a.on + ' ' + n.olcu + ' L=' + n.boy, disler: [],
    std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: n.boy, standart: a.std },
  };
}

export const hacim = (o) => alan(o) * normal(o).boy;
