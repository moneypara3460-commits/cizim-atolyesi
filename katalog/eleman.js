// Ürün Kataloğu — 4. bölüm: Pim, segman, kama, O-ring. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı
// arayüz (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// Her satır en az iki bağımsız kaynakla karşılaştırılmıştır (kaynak alanında); tek kaynakta bulunan satır alınmamıştır.
// Marka / logo yoktur.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf_ = (v) => String(r3(v)).replace('.', ',');
const mm = (v) => tf_(v) + ' mm';

// ISO 2338 silindirik pim: d → c (pah). Kaynak: ISO 2338:1997 önizlemesi, Boltport ISO 2338; 2–20 mm Böllhoff ile de aynı.
export const PIM = { '0,6': [0.6, 0.12], '0,8': [0.8, 0.16], 1: [1, 0.2], '1,2': [1.2, 0.25], '1,5': [1.5, 0.3], 2: [2, 0.35], '2,5': [2.5, 0.4], 3: [3, 0.5], 4: [4, 0.63], 5: [5, 0.8],
  6: [6, 1.2], 8: [8, 1.6], 10: [10, 2], 12: [12, 2.5], 16: [16, 3], 20: [20, 3.5], 25: [25, 4], 30: [30, 5], 40: [40, 6.3], 50: [50, 8] };
export const PIM_BOY = [2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 120, 140, 160, 180, 200];

// DIN 471 mil segmanı: d1 (mil) → [d1, s, d2 kanal çapı, m kanal genişliği]. Westfield DIN 471; Mädler DIN 471 (3–60), DIN 471:2011 tablosu (60–100).
export const DIN471 = { 3: [3, 0.4, 2.8, 0.5], 4: [4, 0.4, 3.8, 0.5], 5: [5, 0.6, 4.8, 0.7], 6: [6, 0.7, 5.7, 0.8], 8: [8, 0.8, 7.6, 0.9], 10: [10, 1, 9.6, 1.1], 12: [12, 1, 11.5, 1.1],
  15: [15, 1, 14.3, 1.1], 16: [16, 1, 15.2, 1.1], 20: [20, 1.2, 19, 1.3], 25: [25, 1.2, 23.9, 1.3], 30: [30, 1.5, 28.6, 1.6], 35: [35, 1.5, 33, 1.6], 40: [40, 1.75, 37.5, 1.85],
  45: [45, 1.75, 42.5, 1.85], 50: [50, 2, 47, 2.15], 60: [60, 2, 57, 2.15], 70: [70, 2.5, 67, 2.65], 80: [80, 2.5, 76.5, 2.65], 100: [100, 3, 96.5, 3.15] };
// DIN 472 delik segmanı: d1 (delik) → [d1, s, d2 kanal çapı, m]. Mädler DIN 472; HC Maschinentechnik (70 mm: HC ve Aspen).
export const DIN472 = { 8: [8, 0.8, 8.4, 0.9], 10: [10, 1, 10.4, 1.1], 12: [12, 1, 12.5, 1.1], 15: [15, 1, 15.7, 1.1], 16: [16, 1, 16.8, 1.1], 20: [20, 1, 21, 1.1], 25: [25, 1.2, 26.2, 1.3],
  30: [30, 1.2, 31.4, 1.3], 35: [35, 1.5, 37, 1.6], 40: [40, 1.75, 42.5, 1.85], 45: [45, 1.75, 47.5, 1.85], 50: [50, 2, 53, 2.15], 60: [60, 2, 63, 2.15], 70: [70, 2.5, 73, 2.65],
  80: [80, 2.5, 83.5, 2.65], 100: [100, 3, 103.5, 3.15] };

// DIN 6885-1 paralel kama: 'b×h' → [mil çapı üstü, mil çapı dahil, b, h, t1 mil kanalı, t2 göbek kanalı].
// Engineers Edge (ISO 773 / DIN 6885-1 serisi); GANTER DIN 6885 (6–44), AIMS Industrial (44–130); 6–44 MISUMI ile de aynı.
export const DIN6885 = { '2×2': [6, 8, 2, 2, 1.2, 1], '3×3': [8, 10, 3, 3, 1.8, 1.4], '4×4': [10, 12, 4, 4, 2.5, 1.8], '5×5': [12, 17, 5, 5, 3, 2.3], '6×6': [17, 22, 6, 6, 3.5, 2.8],
  '8×7': [22, 30, 8, 7, 4, 3.3], '10×8': [30, 38, 10, 8, 5, 3.3], '12×8': [38, 44, 12, 8, 5, 3.3], '14×9': [44, 50, 14, 9, 5.5, 3.8], '16×10': [50, 58, 16, 10, 6, 4.3],
  '18×11': [58, 65, 18, 11, 7, 4.4], '20×12': [65, 75, 20, 12, 7.5, 4.9], '22×14': [75, 85, 22, 14, 9, 5.4], '25×14': [85, 95, 25, 14, 9, 5.4], '28×16': [95, 110, 28, 16, 10, 6.4],
  '32×18': [110, 130, 32, 18, 11, 7.4] };

// ISO 3601-1 A sınıfı O-ring (kodlar AS568 ile aynı): kod → [d1 iç çap, d2 kesit]. ISO 3601-1:2012 önizlemesi / Prepol / ERIKS.
export const ORING = { '006': [2.9, 1.78], '008': [4.47, 1.78], '010': [6.07, 1.78], '012': [9.25, 1.78], '014': [12.42, 1.78], '016': [15.6, 1.78], '018': [18.77, 1.78], '020': [21.95, 1.78],
  110: [9.19, 2.62], 112: [12.37, 2.62], 114: [15.54, 2.62], 116: [18.72, 2.62], 118: [21.89, 2.62], 120: [25.07, 2.62],
  210: [18.64, 3.53], 212: [21.82, 3.53], 214: [24.99, 3.53], 216: [28.17, 3.53], 218: [31.34, 3.53], 220: [34.52, 3.53], 222: [37.69, 3.53],
  325: [37.47, 5.33], 330: [53.34, 5.33], 425: [113.67, 6.99], 430: [129.54, 6.99] };

export const GRUPLAR = [['eleman', 'Pim, segman, kama, O-ring']];
const sayiSira = (k) => k.sort((x, y) => parseFloat(String(x).replace(',', '.')) - parseFloat(String(y).replace(',', '.')));
export const AILELER = [
  { id: 'pim', grup: 'eleman', ad: 'Silindirik pim', std: 'ISO 2338', es: 'DIN 7', ara: 'pim silindirik pim merkezleme pimi dubel pimi pin', tablo: PIM, on: 'Pim', boy: PIM_BOY, vars: '6', birim: 'Ø',
    kaynak: 'ISO 2338 (çap d, pah c); ISO 2338:1997 resmi önizlemesi ile Boltport ISO 2338 tablosu karşılaştırıldı, 2–20 mm Böllhoff veri sayfasıyla da aynı. Çap toleransı m6 ya da h8.',
    not: 'Uçlar pahlı çizilir. Boy toleransı: 10 mm\'ye kadar ±0,25, 12–50 mm ±0,5, 55 mm ve üstü ±0,75 mm. Her çapın her boyu üretilmez; satın almadan önce tedarikçiye sorun.' },
  { id: 'segman-mil', grup: 'eleman', ad: 'Segman (mil, dış)', std: 'DIN 471', es: 'mil segmanı', ara: 'segman mil segmani dis segman sekman circlips seeger tutucu halka', tablo: DIN471, on: 'Mil segmanı', boy: null, vars: '20', birim: 'Ø',
    kaynak: 'DIN 471 normal tip; Westfield Fasteners DIN 471 ile Mädler DIN 471 veri sayfası (3–60 mm) ve DIN 471:2011 tablosu (60–100 mm) karşılaştırıldı.',
    not: 'Çizimde segmanın kanala oturan halkası gösterilir (iç çap = kanal çapı d2); kulaklar ve dış serbest çap çizilmez. Kanal ölçüleri (d2, m) tezgâhta işlemek içindir.' },
  { id: 'segman-delik', grup: 'eleman', ad: 'Segman (delik, iç)', std: 'DIN 472', es: 'delik segmanı', ara: 'segman delik segmani ic segman sekman circlips seeger tutucu halka', tablo: DIN472, on: 'Delik segmanı', boy: null, vars: '20', birim: 'Ø',
    kaynak: 'DIN 472 normal tip; Mädler DIN 472 veri sayfası ile HC Maschinentechnik segman tablosu karşılaştırıldı (70 mm: HC Maschinentechnik ve Aspen Fasteners).',
    not: 'Çizimde segmanın kanala oturan halkası gösterilir (dış çap = kanal çapı d2); kulaklar ve iç serbest çap çizilmez. Kanal ölçüleri (d2, m) tezgâhta işlemek içindir.' },
  { id: 'kama', grup: 'eleman', ad: 'Paralel kama (A biçimi, yuvarlak uçlu)', std: 'DIN 6885-1', es: 'ISO 773', ara: 'kama paralel kama mil kamasi feder kama kanali', tablo: DIN6885, sira: true, on: 'Kama', boy: true, serbestBoy: [6, 400], vars: '8×7',
    kaynak: 'DIN 6885-1 (b × h, mil kanalı t1, göbek kanalı t2); Engineers Edge paralel kama tablosu ile GANTER DIN 6885 (6–44 mm) ve AIMS Industrial (44–130 mm) karşılaştırıldı, 6–44 mm MISUMI ile de aynı.',
    not: 'Kama boyu standart seriden seçilir; burada istenen boy yazılır. Kanal toleransları bu kartta yok.' },
  { id: 'oring', grup: 'eleman', ad: 'O-ring (ISO 3601-1 A sınıfı)', std: 'ISO 3601-1', es: 'AS568', ara: 'oring o ring o-ring conta sizdirmazlik halkasi', tablo: ORING, sira: true, on: 'O-ring', boy: null, vars: '112',
    kaynak: 'ISO 3601-1 A sınıfı (kodlar AS568 ile aynı); 006–120 ISO 3601-1:2012 resmi önizlemesi, Prepol ve ERIKS; 210–430 Prepol ve ERIKS boyut tabloları karşılaştırıldı.',
    not: 'Malzeme (NBR, FKM…) ve sertlik bu kartta yok; çalışma ortamına göre seçilir.' },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => { const a = AILE[id] || {}, k = Object.keys(a.tablo || {}); return a.sira ? k : sayiSira(k); };

export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : ol.includes(a.vars) ? a.vars : ol[0];
  let boy = null;
  if (a.id === 'pim') { const d = PIM[olcu][0]; boy = PIM_BOY.includes(+o.boy) ? +o.boy : PIM_BOY.find((l) => l >= 4 * d) || PIM_BOY[PIM_BOY.length - 1]; }
  if (a.id === 'kama') {
    const b = DIN6885[olcu][2], v = +o.boy;
    boy = Number.isFinite(v) && v >= Math.max(a.serbestBoy[0], b) && v <= a.serbestBoy[1] ? Math.round(v) : Math.max(10, Math.round((3 * b) / 5) * 5);
  }
  return { aile: a.id, olcu, boy };
}
export const boylar = (id) => (id === 'pim' ? PIM_BOY : []);

export function ad(o) {
  const n = normal(o), a = AILE[n.aile];
  if (a.id === 'pim') return 'Pim ISO 2338 Ø' + n.olcu + ' × ' + n.boy;
  if (a.id === 'kama') return 'Kama DIN 6885 A ' + n.olcu + ' × ' + n.boy;
  if (a.id === 'oring') { const [d1, d2] = ORING[n.olcu]; return 'O-ring ' + n.olcu + ' (' + tf_(d1) + ' × ' + tf_(d2) + ')'; }
  return a.on + ' ' + a.std + ' Ø' + n.olcu;
}

export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu], std = ['Standart', a.std + ' (' + a.es + ')'];
  let s;
  if (a.id === 'pim') s = [['Çap d', mm(v[0])], ['Boy l', mm(n.boy)], ['Pah c ≈', mm(v[1])]];
  else if (a.id === 'segman-mil' || a.id === 'segman-delik') {
    const mil = a.id === 'segman-mil';
    s = [[mil ? 'Mil çapı d1' : 'Delik çapı d1', mm(v[0])], ['Segman kalınlığı s', mm(v[1])], ['Kanal çapı d2', mm(v[2])], ['Kanal genişliği m', mm(v[3])], ['Kanal derinliği', mm(Math.abs(v[0] - v[2]) / 2)]];
  } else if (a.id === 'kama') s = [['Mil çapı', '' + tf_(v[0]) + ' mm üstü – ' + tf_(v[1]) + ' mm dahil'], ['Kama kesiti b × h', tf_(v[2]) + ' × ' + tf_(v[3]) + ' mm'], ['Boy', mm(n.boy)], ['Mil kanalı derinliği t1', mm(v[4])], ['Göbek kanalı derinliği t2', mm(v[5])]];
  else s = [['Kod', n.olcu], ['İç çap d1', mm(v[0])], ['Kesit d2', mm(v[1])], ['Dış çap', mm(v[0] + 2 * v[1])]];
  return { ad: ad(n), satirlar: [std, ...s], kaynak: a.kaynak, not: a.not };
}

const daire = (cx, cy, r, n = 24) => Array.from({ length: n }, (_, i) => { const t = (i * 2 * Math.PI) / n; return [r3(cx + r * Math.cos(t)), r3(cy + r * Math.sin(t))]; });
// Yuvarlak uçlu kama kesiti (üstten): boy L, genişlik b; merkez eksende
function stadyum(L, b, n = 12) {
  const R = b / 2, x = L / 2 - R, pts = [];
  for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (Math.PI * i) / n; pts.push([r3(x + R * Math.cos(t)), r3(R * Math.sin(t))]); }
  for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + (Math.PI * i) / n; pts.push([r3(-x + R * Math.cos(t)), r3(R * Math.sin(t))]); }
  return pts;
}

export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu], isim = ad(n), out = [];
  if (a.id === 'pim') {
    const [d, c] = v, l = n.boy;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: [[0, 0], [r3(d / 2 - c), 0], [d / 2, c], [d / 2, r3(l - c)], [r3(d / 2 - c), l], [0, l]], taban: 0, ad: isim });
  } else if (a.id === 'segman-mil') out.push({ tip: 'tube', op: 'add', d: v[0], di: v[2], h: v[1], taban: 0, ad: isim });
  else if (a.id === 'segman-delik') out.push({ tip: 'tube', op: 'add', d: v[2], di: v[0], h: v[1], taban: 0, ad: isim });
  else if (a.id === 'kama') out.push({ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: stadyum(n.boy, v[2]), h: v[3], taban: 0, ad: isim });
  else { const [d1, d2] = v; out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: daire(d1 / 2 + d2 / 2, d2 / 2, d2 / 2), taban: 0, ad: isim }); }
  return { parcalar: out, ad: isim, yazi: isim, disler: [], std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: n.boy, standart: a.std } };
}

export function hacim(o) {
  const n = normal(o), a = AILE[n.aile], v = a.tablo[n.olcu];
  if (a.id === 'pim') return (Math.PI / 4) * v[0] * v[0] * n.boy;
  if (a.id === 'segman-mil' || a.id === 'segman-delik') return (Math.PI / 4) * Math.abs(v[0] * v[0] - v[2] * v[2]) * v[1];
  if (a.id === 'kama') return (v[2] * (n.boy - v[2]) + (Math.PI / 4) * v[2] * v[2]) * v[3];
  return 2 * Math.PI * (v[0] / 2 + v[1] / 2) * (Math.PI / 4) * v[1] * v[1];
}
