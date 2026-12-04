// Boru hattı: standart boru ölçüleri ve bükme tablosu (LRA: düz boy, dönüş, büküm açısı). Saf modül, birim mm.
// Kaynaklar (4.12.2026):
// - Diş açılabilir / kaynaklık çelik boru EN 10255 orta seri (M): dış çap ISO 4200 seri 1, et kalınlığı 2,6 … 4,5 mm
//   (EN 10255 tablo; Engineering ToolBox ve valvestubesfittings tablolarıyla karşılaştırıldı).
// - Hidrolik hassas boru (EN 10305-4, dikişsiz soğuk çekilmiş): sık kullanılan dış çap × et kalınlığı çiftleri (katalog değerleri, standart
//   başka et kalınlıklarına da izin verir).
export const BORULAR = {
  'EN 10255 M (su / gaz borusu)': [
    ['DN15 ½"', 21.3, 2.6], ['DN20 ¾"', 26.9, 2.6], ['DN25 1"', 33.7, 3.2], ['DN32 1¼"', 42.4, 3.2], ['DN40 1½"', 48.3, 3.2],
    ['DN50 2"', 60.3, 3.6], ['DN65 2½"', 76.1, 3.6], ['DN80 3"', 88.9, 4.0], ['DN100 4"', 114.3, 4.5],
  ],
  'EN 10305-4 hidrolik boru': [
    ['6×1', 6, 1], ['8×1', 8, 1], ['10×1,5', 10, 1.5], ['12×1,5', 12, 1.5], ['15×2', 15, 2], ['16×2', 16, 2], ['18×2', 18, 2],
    ['20×2,5', 20, 2.5], ['22×2', 22, 2], ['25×3', 25, 3], ['28×2,5', 28, 2.5], ['30×3', 30, 3], ['38×4', 38, 4], ['42×4', 42, 4],
  ],
};

const fark = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nokta = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const boy = (a) => Math.hypot(a[0], a[1], a[2]);
const birim = (a) => { const l = boy(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
const DEG = 180 / Math.PI;

// pts: [[x,y,z], ...] orta eksen köşe noktaları; R: orta eksen büküm yarıçapı (CLR).
// Dönüş: { satir: [{ L, rot, aci, yay }], son: L (son düz), toplam (açınım boyu), hata? }
// Satır i: i. bükümden ÖNCEKİ düz boy L, o bükümün düzlemini bir öncekine göre ilerleme ekseni etrafında döndürme (sağ el, °), büküm açısı.
export function bukmeTablosu(pts, R) {
  const P = (pts || []).filter((q, i, a) => i === 0 || boy(fark(q, a[i - 1])) > 1e-9);
  if (P.length < 2) return { satir: [], son: 0, toplam: 0, hata: 'En az iki nokta gerekli' };
  const d = [], l = [];
  for (let i = 0; i < P.length - 1; i++) { const v = fark(P[i + 1], P[i]); l.push(boy(v)); d.push(birim(v)); }
  const bk = [];   // her iç köşe: { aci (rad), T, n }
  for (let i = 1; i < P.length - 1; i++) {
    const c = Math.max(-1, Math.min(1, nokta(d[i - 1], d[i]))), th = Math.acos(c);
    bk.push({ th, T: th > 1e-9 ? R * Math.tan(th / 2) : 0, n: th > 1e-9 ? birim(capraz(d[i - 1], d[i])) : null, i });
  }
  const satir = [];
  let onceT = 0, onceN = null, hata = null;
  for (const b of bk) {
    const L = l[b.i - 1] - onceT - b.T;
    if (L < -1e-6 && !hata) hata = b.i + '. köşeye kadar düz boy yetmiyor (' + L.toFixed(1) + ' mm): noktaları aç ya da yarıçapı küçült';
    if (b.th > PI_180 * 175) hata = hata || b.i + '. köşe neredeyse geri dönüyor (' + (b.th * DEG).toFixed(1) + '°)';
    let rot = 0;
    if (b.n && onceN) {
      const ax = d[b.i - 1], s = nokta(capraz(onceN, b.n), ax), c = nokta(onceN, b.n);
      rot = Math.atan2(s, c) * DEG;
    }
    satir.push({ L: Math.max(0, L), rot: Math.abs(rot) < 1e-9 ? 0 : rot, aci: b.th * DEG, yay: R * b.th });
    onceT = b.T; if (b.n) onceN = b.n;
  }
  const son = l[l.length - 1] - onceT;
  if (son < -1e-6 && !hata) hata = 'Son düz boy yetmiyor (' + son.toFixed(1) + ' mm)';
  const toplam = satir.reduce((s, r) => s + r.L + r.yay, 0) + Math.max(0, son);
  return { satir, son: Math.max(0, son), toplam, hata };
}
const PI_180 = Math.PI / 180;

// CSV (Türkçe, ; ayraç, virgüllü ondalık)
export function bukmeCsv(t, R, ad = 'Boru') {
  const f = (v, n = 1) => v.toFixed(n).replace('.', ',');
  const s = ['Parça;' + ad, 'Büküm yarıçapı (orta eksen);' + f(R), '', 'Sıra;Düz boy L (mm);Dönüş R (°);Büküm A (°);Yay boyu (mm)'];
  t.satir.forEach((r, i) => s.push([i + 1, f(r.L), f(r.rot), f(r.aci), f(r.yay)].join(';')));
  s.push('Son;' + f(t.son) + ';;;', '', 'Açınım boyu (kesim boyu, uzama payı hariç);' + f(t.toplam));
  return s.join('\n');
}
