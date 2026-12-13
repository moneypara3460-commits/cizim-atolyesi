// Ürün Kataloğu — 2. bölüm: Rulmanlar. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı arayüz
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// Ölçüler ISO 15 (DIN 625-1) sabit bilyalı rulman anma ölçüleridir (d iç çap, D dış çap, B genişlik); her satır
// en az iki ayrı kaynakla karşılaştırılmıştır (kaynak alanında). Yük değerleri ve devir sınırları ÜRETİCİYE GÖRE
// DEĞİŞTİĞİ için tabloya konmaz. Marka / logo yoktur.
// Model: iç bilezik + dış bilezik + iki yanda kapak (bilyalar ve kafes çizilmez; dış ölçüler standarttaki gibidir).
// Yerel eksen: y yukarı; y = 0 rulmanın bir yan yüzü, mil ekseni y.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf = (v) => String(r3(v)).replace('.', ',');

// ISO 15 / DIN 625-1: [d, D, B]
export const SERI60 = { 6000: [10, 26, 8], 6001: [12, 28, 8], 6002: [15, 32, 9], 6003: [17, 35, 10], 6004: [20, 42, 12], 6005: [25, 47, 12], 6006: [30, 55, 13], 6007: [35, 62, 14], 6008: [40, 68, 15], 6009: [45, 75, 16], 6010: [50, 80, 16], 6011: [55, 90, 18], 6012: [60, 95, 18] };
export const SERI62 = { 6200: [10, 30, 9], 6201: [12, 32, 10], 6202: [15, 35, 11], 6203: [17, 40, 12], 6204: [20, 47, 14], 6205: [25, 52, 15], 6206: [30, 62, 16], 6207: [35, 72, 17], 6208: [40, 80, 18], 6209: [45, 85, 19], 6210: [50, 90, 20], 6211: [55, 100, 21], 6212: [60, 110, 22] };
export const SERI63 = { 6300: [10, 35, 11], 6301: [12, 37, 12], 6302: [15, 42, 13], 6303: [17, 47, 14], 6304: [20, 52, 15], 6305: [25, 62, 17], 6306: [30, 72, 19], 6307: [35, 80, 21], 6308: [40, 90, 23], 6309: [45, 100, 25], 6310: [50, 110, 27], 6311: [55, 120, 29], 6312: [60, 130, 31] };

export const GRUPLAR = [['rulman', 'Sabit bilyalı rulman']];

const KAYNAK = 'ISO 15 / DIN 625-1 anma ölçüleri. Bütün satırlar igus DIN 625 ölçü tablosundan; her satır ikinci bir kaynakla karşılaştırıldı: JIS B 1512-1 çizelgesi (Miki Pulley), NTN-SNR 6000/6200/6300 kataloğu, NSK ürün sayfaları, McMaster-Carr DIN 625-1 listesi.';
const NOT = 'Kapaklı türleri aynı ölçüdedir: 2RS / 2RSH / DDU (iki yanı kauçuk keçeli), ZZ / 2Z (iki yanı metal kapaklı). Yük değeri ve devir sınırı üreticiye göre değişir; seçerken üreticinin kataloğuna bak. Bilyalar çizilmez.';
export const AILELER = [
  { id: 'r60', grup: 'rulman', ad: 'Sabit bilyalı rulman, 60 serisi (hafif)', std: 'ISO 15', es: 'DIN 625-1', ara: 'rulman bilyalı rulman yatak bilye 60 serisi hafif ince 2rs zz kapaklı keçeli', tablo: SERI60, kaynak: KAYNAK, not: NOT },
  { id: 'r62', grup: 'rulman', ad: 'Sabit bilyalı rulman, 62 serisi (orta)', std: 'ISO 15', es: 'DIN 625-1', ara: 'rulman bilyalı rulman yatak bilye 62 serisi orta 2rs zz kapaklı keçeli', tablo: SERI62, kaynak: KAYNAK, not: NOT },
  { id: 'r63', grup: 'rulman', ad: 'Sabit bilyalı rulman, 63 serisi (ağır)', std: 'ISO 15', es: 'DIN 625-1', ara: 'rulman bilyalı rulman yatak bilye 63 serisi ağır kalın 2rs zz kapaklı keçeli', tablo: SERI63, kaynak: KAYNAK, not: NOT },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => Object.keys((AILE[id] || {}).tablo || {});
// Rulman numarasından aile: "6204", "6204-2RS", "6204ZZ" → r62
export function numaradanAile(no) {
  const m = /^(6[0-3]\d\d)/.exec(String(no || '').replace(/\s+/g, ''));
  if (!m) return null;
  return AILELER.find((a) => a.tablo[m[1]]) ? { aile: AILELER.find((a) => a.tablo[m[1]]).id, olcu: m[1] } : null;
}

export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[1];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : ol[4];   // varsayılan: 20 mm milli (6004 / 6204 / 6304)
  return { aile: a.id, olcu, boy: null };
}
export const boylar = () => [];

export function ad(o) {
  const n = normal(o);
  return n.olcu + ' rulman';
}

// Bilezik kalınlıkları (görsel model): kesit yüksekliğinin (D − d) / 2 yaklaşık %28'i; kapak bileziklerin arasında.
const ORT_PAY = 0.05;
function kesit(d, D, B) {
  const h = (D - d) / 2, t = r3(h * 0.28), kap = r3(Math.min(0.6, B * 0.06));
  return { ic: [d, r3(d + 2 * t)], dis: [r3(D - 2 * t), D], kapak: [r3(d + 2 * t), r3(D - 2 * t)], kap, kapGomme: r3(Math.min(0.3, B * 0.03)) };
}

export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], [d, D, B] = a.tablo[n.olcu];
  return {
    ad: ad(n),
    satirlar: [['Standart', a.std + ' (eşdeğer ' + a.es + ')'], ['Rulman no', n.olcu], ['İç çap d (mil)', tf(d)], ['Dış çap D (yuva)', tf(D)], ['Genişlik B', tf(B)], ['Kapaklı türleri', n.olcu + '-2RS, ' + n.olcu + '-ZZ (aynı ölçü)']],
    kaynak: a.kaynak, not: a.not,
  };
}

// Tarif: dış bilezik (ana parça) + iç bilezik + iki yan kapak (stdparca.tarif ile aynı biçim)
export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], [d, D, B] = a.tablo[n.olcu], k = kesit(d, D, B), isim = ad(n);
  const parcalar = [
    { tip: 'tube', op: 'add', d: k.dis[1], di: k.dis[0], h: B, taban: 0, ad: isim },
    { tip: 'tube', op: 'add', d: k.ic[1], di: k.ic[0], h: B, taban: 0, ad: isim + ' · iç bilezik', yardimci: true },
    // kapak bileziklere ÖRT_PAY kadar gömülür: kapağın yan yüzü bileziğin yüzüyle çakışırsa (eş silindir) CSG çatlak / beyaz
    // boşluk bırakır. Gömülen kısım bileziğin içinde kaldığından görünüş ve hacim değişmez.
    { tip: 'tube', op: 'add', d: r3(k.kapak[1] + 2 * ORT_PAY), di: r3(k.kapak[0] - 2 * ORT_PAY), h: k.kap, taban: k.kapGomme, ad: isim + ' · kapak', yardimci: true },
    { tip: 'tube', op: 'add', d: r3(k.kapak[1] + 2 * ORT_PAY), di: r3(k.kapak[0] - 2 * ORT_PAY), h: k.kap, taban: r3(B - k.kapGomme - k.kap), ad: isim + ' · kapak', yardimci: true },
  ];
  return { parcalar, ad: isim, yazi: n.olcu + ' (Ø' + tf(d) + ' / Ø' + tf(D) + ' × ' + tf(B) + ')', disler: [], std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: null, standart: a.std } };
}

// Kesin hacim (mm³, kontrol için): çizilen bilezikler ve kapaklar (bilyalar yok)
export function hacim(o) {
  const n = normal(o), [d, D, B] = AILE[n.aile].tablo[n.olcu], k = kesit(d, D, B);
  const hal = (di, dd, h) => (Math.PI / 4) * (dd * dd - di * di) * h;
  return hal(k.dis[0], k.dis[1], B) + hal(k.ic[0], k.ic[1], B) + 2 * hal(k.kapak[0], k.kapak[1], k.kap);
}
