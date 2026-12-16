// Ürün Kataloğu — 6. bölüm: Valf ve rakor. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı arayüz
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// Yalnız standartta sabit olan ölçüler alınır ve her biri en az iki ayrı kaynakla karşılaştırılmıştır (kaynak alanında):
//  - EN 10242 / ISO 49 temper döküm dirsek (A1) ve te (B1): merkez–ağız ölçüsü a, diş (ISO 7-1 Rp), diş kavrama boyu.
//    Muf (M2) boyu iki üreticide farklı çıktığı için (Crane 1/2" 34, GF 36 mm) alınmadı.
//  - ISO 5599-1 beş yollu pnömatik valf: altlık / manifold adımı (43, 56, 71) ve bağlantı vidası (M5, M6, M8).
// Üreticiye göre değişen ölçüler (rakor dış çapı, valf gövde boyu ve yüksekliği) görsel yaklaşık çizilir, kartta öyle yazılır.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf_ = (v) => String(r3(v)).replace('.', ',');
const mm = (v) => tf_(v) + ' mm';
const PI = Math.PI;

// ISO 7-1 / ISO 228-1 boru dişi: inç → [dış çap (gauge düzlemi), iç (diş dibi) çapı, diş/inç, DN].
// Kaynak 1: REMS diş tabloları (ISO 7-1, EN 10226). Kaynak 2: Engineering ToolBox ve Tameson BSP tabloları (ISO 228-1 diş dibi).
export const BORU_DIS = {
  '1/8': [9.728, 8.566, 28, 6], '1/4': [13.157, 11.445, 19, 8], '3/8': [16.662, 14.95, 19, 10], '1/2': [20.955, 18.631, 14, 15],
  '3/4': [26.441, 24.117, 14, 20], '1': [33.249, 30.291, 11, 25], '1 1/4': [41.91, 38.952, 11, 32], '1 1/2': [47.803, 44.845, 11, 40], '2': [59.614, 56.656, 11, 50],
};
// Diş kavrama boyu (ISO 7-1 boru ucunun rakora girdiği boy, mm). Kaynak: ISO 49:1983 Tablo 3 (iTeh önizlemesi) ve Crane "A" tablosu.
export const KAVRAMA = { '1/8': 7, '1/4': 10, '3/8': 10, '1/2': 13, '3/4': 15, '1': 17, '1 1/4': 19, '1 1/2': 19, '2': 24 };
// A1 dirsek merkez–ağız a: ISO 49:1983 Tablo 6 (iTeh önizlemesi), Crane Fig. 151 (1/4–2) ve castingquality EN 10242 tablosu (1/8–1 1/2).
export const A1 = { '1/8': 19, '1/4': 21, '3/8': 25, '1/2': 28, '3/4': 33, '1': 38, '1 1/4': 45, '1 1/2': 50, '2': 58 };
// B1 te merkez–ağız a: Crane Fig. 161 ve Atusa EN 10242 kataloğu (iki kaynakta da bulunan ölçüler: 1/2, 3/4, 1).
export const B1 = { '1/2': 28, '3/4': 33, '1': 38 };
// ISO 5599-1 boyut → [altlık / manifold adımı mm, bağlantı vidası]. Kaynak: ISO 5599-1:1989 Tablo 1 (iTeh önizlemesi: Y, T),
// Festo ISO 5599-1 valf kataloğu (ızgara ölçüsü 43 / 56 / 71, vida M5 / M6 / M8), Parker ISOMAX ve ROSS altlık tabloları (43 / 56 / 71).
export const ISO5599 = { 1: [43, 'M5'], 2: [56, 'M6'], 3: [71, 'M8'] };

const INC_SIRA = ['1/8', '1/4', '3/8', '1/2', '3/4', '1', '1 1/4', '1 1/2', '2'];   // (Object.keys tam sayı anahtarları öne alır)
export const GRUPLAR = [['tesisat', 'Valf ve rakor (EN 10242, ISO 5599-1)']];
const NOT_RAKOR = 'Rakor dış çapı üreticiye göre değişir; modelde görsel yaklaşık (diş dış çapı × 1,3) çizilir. İç delik diş dibi çapındadır (diş kozmetik). Standart ölçüler: a, diş ve kavrama boyu.';
export const AILELER = [
  { id: 'a1', grup: 'tesisat', ad: 'Dirsek 90° iç-iç (EN 10242 A1)', std: 'EN 10242 A1', es: 'ISO 49 A1, GF 90', tablo: A1, vars: '1/2', on: 'Dirsek 90° ',
    ara: 'dirsek 90 derece kosebent rakor dokum boru dirsegi su borusu galvaniz siyah fitings fittings',
    kaynak: 'ISO 49:1983 Tablo 6 (iTeh önizlemesi), Crane Fig. 151 ve castingquality EN 10242 dirsek tablosu karşılaştırıldı; diş ISO 7-1 (REMS ve Engineering ToolBox tabloları), kavrama boyu ISO 49 Tablo 3 ve Crane tablosu.',
    not: NOT_RAKOR },
  { id: 'b1', grup: 'tesisat', ad: 'Te iç-iç-iç (EN 10242 B1)', std: 'EN 10242 B1', es: 'ISO 49 B1, GF 130', tablo: B1, vars: '1/2', on: 'Te ',
    ara: 'te tee rakor uclu dokum boru su borusu galvaniz siyah fitings fittings',
    kaynak: 'Crane Fig. 161 ve Atusa EN 10242 kataloğu karşılaştırıldı (yalnız iki kaynakta bulunan 1/2, 3/4, 1 alındı); diş ISO 7-1, kavrama boyu ISO 49 Tablo 3 ve Crane tablosu.',
    not: NOT_RAKOR + ' Öteki ölçüler (1/4, 3/8, 1 1/4…) ikinci kaynakla doğrulanınca eklenecek.' },
  { id: 'iso5599', grup: 'tesisat', ad: 'Pnömatik valf 5/2 ISO 5599-1 (boyut 1–3)', std: 'ISO 5599-1', es: 'VDMA 24345 altlık', tablo: ISO5599, vars: '1', on: 'Valf ISO 5599-1 boyut ',
    ara: 'valf pnomatik valf yon valfi 5/2 5 2 selenoid bobinli valf hava valfi altlik manifold vdma',
    kaynak: 'ISO 5599-1:1989 Tablo 1 (iTeh önizlemesi), Festo ISO 5599-1 valf kataloğu, Parker ISOMAX ve ROSS altlık tabloları karşılaştırıldı.',
    not: 'Standart yalnız bağlantı yüzünü belirler: modelde valf, altlık adımı genişliğinde bir yerleşim zarfı olarak çizilir. Gövde boyu (adım × 3) ve yüksekliği (adım × 1,2) görseldir; bobin, el kumandası ve hava bağlantıları üreticiye göre değişir.' },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => { const a = AILE[id]; if (!a) return []; const k = Object.keys(a.tablo); return a.id === 'iso5599' ? k.sort((x, y) => x - y) : INC_SIRA.filter((i) => k.includes(i)); };
export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  return { aile: a.id, olcu: olculer(a.id).includes(String(o.olcu)) ? String(o.olcu) : a.vars, boy: null };
}
export const boylar = () => [];
export const ad = (o) => { const n = normal(o), a = AILE[n.aile]; return a.on + n.olcu + (a.id === 'iso5599' ? '' : '"'); };

// Rakor geometrisi (yerel çerçeve, mm): kollar y = C yüksekliğinde. Dirsek: yatay kol x ∈ [−R, a], dik kol y ∈ [C, C + a];
// te: ana kol x ∈ [−a, a], dal y ∈ [C, C + a]. Ağızlarda diş dibi çapında, kavrama boyu + 2 mm derin yuva; ortada daha dar geçiş.
// Dik kesişen silindirler eşit çaplı olmasın diye (CSG'de teğet nokta çatlak bırakır) dik kol 0,4 mm, dik geçiş %4 incedir (görsel ölçüler).
export function geometri(o) {
  const n = normal(o);
  if (n.aile === 'iso5599') { const [p] = ISO5599[n.olcu]; return { tur: 'valf', g: p, L: 3 * p, H: r3(1.2 * p) }; }
  const [dd, di] = BORU_DIS[n.olcu], a = AILE[n.aile].tablo[n.olcu];
  const D = Math.round(1.3 * dd * 500) / 500, R = D / 2, k = KAVRAMA[n.olcu] + 2;   // D 0,002 katı: R üç ondalıkta tam
  return { tur: n.aile, a, D, R, Dv: r3(D - 0.4), db: di, rb: di / 2, k, gp: a - k + 1.5, dph: r3(0.8 * di), dpv: r3(0.76 * di), C: R };
}

export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], std = ['Standart', a.std + (a.es ? ' (eşdeğer ' + a.es + ')' : '')];
  if (n.aile === 'iso5599') {
    const [p, vida] = ISO5599[n.olcu];
    return { ad: ad(n), kaynak: a.kaynak, not: a.not, satirlar: [std, ['Boyut', n.olcu], ['Altlık / manifold adımı', mm(p)], ['Bağlantı vidası', vida],
      ['Valf tipi', '5 yollu (5/2 ya da 5/3), altlıklı'], ['Çizilen zarf (görsel)', tf_(p) + ' × ' + tf_(3 * p) + ' × ' + tf_(r3(1.2 * p)) + ' mm']] };
  }
  const [dd, di, tpi, dn] = BORU_DIS[n.olcu], g = geometri(n);
  return { ad: ad(n), kaynak: a.kaynak, not: a.not, satirlar: [std, ['Boyut', n.olcu + '" (DN' + dn + ')'], ['Diş', 'Rp ' + n.olcu + ' (ISO 7-1), ' + tpi + ' diş/inç'],
    ['Diş dış çapı / diş dibi', tf_(dd) + ' / ' + tf_(di) + ' mm'], ['Merkez → ağız a', mm(g.a)], ['Boru ucu kavrama boyu', mm(KAVRAMA[n.olcu])],
    ['Boru boyu hesabı', 'boru = merkezler arası − 2·a + 2·kavrama'], ['Dış çap (görsel)', mm(g.D)]] };
}

const sil = (d, h, taban, ad, x, rz, op = 'add') => ({ tip: 'cylinder', op, d: r3(d), di: 0, h: r3(h), taban: r3(taban), ...(x ? { x: r3(x) } : {}), ...(rz ? { rz } : {}), ad, yardimci: true });

export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], g = geometri(n), isim = ad(n);
  let parcalar;
  if (g.tur === 'valf') {
    parcalar = [{ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: [[-g.L / 2, -g.g / 2], [g.L / 2, -g.g / 2], [g.L / 2, g.g / 2], [-g.L / 2, g.g / 2]], h: g.H, taban: 0, ad: isim }];
  } else {
    const te = g.tur === 'b1', x0 = te ? -g.a : -g.R, Lh = te ? 2 * g.a : g.a + g.R;
    parcalar = [
      { tip: 'cylinder', op: 'add', d: g.D, di: 0, h: r3(Lh), taban: r3(g.C), x: r3(x0), rz: -90, ad: isim },
      sil(g.Dv, g.a, g.C, isim + (te ? ' · dal' : ' · dik kol')),
      sil(g.db, g.k, g.C, isim + ' · sağ ağız yuvası', g.a - g.k + 1, -90, 'sub'),
      sil(g.db, g.k, g.C + g.a - g.k + 1, isim + ' · üst ağız yuvası', 0, 0, 'sub'),
      // geçişler yuvanın 0,5 mm içinde biter (ağız yüzüyle çakışmasın)
      sil(g.dph, (te ? 2 : 1) * g.gp, g.C, isim + ' · yatay geçiş', te ? -g.gp : 0, -90, 'sub'),
      sil(g.dpv, g.gp, g.C, isim + ' · dik geçiş', 0, 0, 'sub'),
    ];
    if (te) parcalar.push(sil(g.db, g.k, g.C, isim + ' · sol ağız yuvası', -g.a - 1, -90, 'sub'));
  }
  return { parcalar, ad: isim, yazi: n.olcu + (a.id === 'iso5599' ? '' : '"'), disler: [], std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: null, standart: a.std } };
}

// Dik kesişen iki silindirin (yarıçap r ≤ R, eksenler kesişir) y ≥ eksen yarısındaki ortak hacmi: ∫ 2·√(r²−z²)·√(R²−z²) dz
// (eşit çapta 8r³/3, Steinmetz). Simpson, 4000 aralık (bağıl hata < 1e−9).
export function kesisim(r, R) {
  const N = 4000, h = (2 * r) / N, f = (z) => 2 * Math.sqrt(Math.max(r * r - z * z, 0)) * Math.sqrt(Math.max(R * R - z * z, 0));
  let t = f(-r) + f(r);
  for (let i = 1; i < N; i++) t += (i % 2 ? 4 : 2) * f(-r + i * h);
  return (t * h) / 3;
}

// Hacim (mm³): dış kollar − ortak kısım − (ağız yuvaları + yuva dışında kalan geçişler − geçişlerin ortak kısmı)
export function hacim(o) {
  const g = geometri(o);
  if (g.tur === 'valf') return g.g * g.L * g.H;
  const te = g.tur === 'b1', A = (d) => (PI * d * d) / 4;
  const dis = A(g.D) * (te ? 2 * g.a : g.a + g.R) + A(g.Dv) * g.a - kesisim(g.Dv / 2, g.R);
  const kac = te ? 3 : 2;   // ağız sayısı
  const yuva = kac * A(g.db) * (g.k - 1);   // yuva ağızdan 1 mm dışarı taşar: içerde k − 1
  const gecis = A(g.dph) * (te ? 2 * (g.a - (g.k - 1)) : g.a - (g.k - 1)) + A(g.dpv) * (g.a - (g.k - 1));
  const ortak = (te ? 1 : 0.5) * kesisim(g.dpv / 2, g.dph / 2);
  return dis - (yuva + gecis - ortak);
}

// Aramada ölçü: "1/2", "1 1/4", "3/4 inç", "dn20", 1" ; valfte boyut sayısı
const DN = Object.fromEntries(Object.entries(BORU_DIS).map(([k, v]) => [String(v[3]), k]));
export function tesisatCoz(a, q, ham) {
  const s = String(q || '').toLocaleLowerCase('tr-TR');
  if (a.id === 'iso5599') { const b = /(?:boyut|size|iso|no)\s*([123])\b/.exec(s) || /\b([123])\b/.exec(s.replace(/5599(-1)?/g, ' ').replace(/\b[35]\s*\/\s*[23]\b/g, ' ')); return b && a.tablo[b[1]] ? b[1] : null; }
  const k = /\b(\d)\s+(\d)\s*\/\s*(\d)\b/.exec(s) || /\b(\d)\s*\/\s*(\d)\b/.exec(s);
  let olcu = null;
  if (k) olcu = k.length === 4 ? k[1] + ' ' + k[2] + '/' + k[3] : k[1] + '/' + k[2];
  else { const d = /\bdn\s?(\d{1,2})\b/.exec(s); if (d) olcu = DN[d[1]] || null; else { const i = /\b([12])\s*(?:"|''|inç|inc|inch|parmak)/.exec(s) || /(?:^|\s)([12])(?:\s|$)/.exec(s); if (i) olcu = i[1]; } }
  void ham;
  return olcu && a.tablo[olcu] != null ? olcu : null;
}

// Aramada boru / valf ölçüsü yazılmış mı (yazılmadıysa "bu ölçü yok" cezası verilmez; valf işlev kodu 5/2, 5/3, 3/2 ölçü sayılmaz)
export function tesisatOlcuYazili(q) {
  const s = String(q || '').toLocaleLowerCase('tr-TR').replace(/\b[35]\s*\/\s*[23]\b/g, ' ');
  return /\d\s*\/\s*\d|\bdn\s?\d|\d\s*(?:"|''|inç|inc|inch|parmak)|boyut|(?:^|\s)[123](?:\s|$)/.test(s);
}
