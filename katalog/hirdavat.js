// Ürün Kataloğu — 1. bölüm: Hırdavat (bağlantı elemanları). Saf veri + tarif modülü; ölçüler mm.
// Her ölçü tablosu standardın yayımlanmış ölçü çizelgesinden alınmış ve en az iki ayrı kaynakla karşılaştırılmıştır
// (kaynaklar her ailenin "kaynak" alanında). Doğrulanamayan ölçüler tabloya KONMAZ. Standart metinleri kopyalanmaz;
// yalnız ölçü değerleri (anma ölçüleri ya da en büyük değerler) kullanılır. Marka / logo yoktur.
// Tarif biçimi stdparca.js ile aynıdır: { parcalar: [{ tip, op, mode, pts, more, h, taban, ad, yardimci }], ad, yazi, disler, std }.
// Yerel eksen: y yukarı; y = 0 oturma yüzeyi (vida başının altı / somunun ve pulun alt yüzü).
import * as STD from '../stdparca.js?v=20261216c';
import { KABA } from '../delik.js?v=20261120b';
import { vidaDisBoyu } from '../dis.js?v=20261213c';

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf = (v) => String(r3(v)).replace('.', ',');
const dOf = (m) => parseFloat(String(m).slice(1));

// ---------------- ölçü tabloları ----------------
// ISO 4017 altıgen başlı cıvata, tam dişli: [s, k]
export const ISO4017 = { M3: [5.5, 2], M4: [7, 2.8], M5: [8, 3.5], M6: [10, 4], M8: [13, 5.3], M10: [16, 6.4], M12: [18, 7.5], M16: [24, 10], M20: [30, 12.5], M24: [36, 15] };
// ISO 10642 havşa başlı alyan vida: [dk (teorik en büyük), k, s, t (en küçük)]
export const ISO10642 = { M3: [6.72, 1.86, 2, 1.1], M4: [8.96, 2.48, 2.5, 1.4], M5: [11.2, 3.1, 3, 1.75], M6: [13.44, 3.72, 4, 2.2], M8: [17.92, 4.96, 5, 2.9], M10: [22.4, 6.2, 6, 3.5], M12: [26.88, 7.44, 8, 4.3], M16: [33.6, 8.8, 10, 4.8], M20: [40.32, 10.16, 12, 5.6] };
// ISO 7380-1 mercimek (bombe) başlı alyan vida: [dk, k, s, t (en küçük)]
export const ISO7380 = { M3: [5.7, 1.65, 2, 1.04], M4: [7.6, 2.2, 2.5, 1.3], M5: [9.5, 2.75, 3, 1.56], M6: [10.5, 3.3, 4, 2.08], M8: [14, 4.4, 5, 2.6], M10: [17.5, 5.5, 6, 3.12], M12: [21, 6.6, 8, 4.16] };
// ISO 4026 setskur (başsız alyan vida), düz uçlu: [dp (uç çapı, en büyük), s, t (en küçük)]
export const ISO4026 = { M3: [2, 1.5, 1.2], M4: [2.5, 2, 1.5], M5: [3.5, 2.5, 2], M6: [4, 3, 2], M8: [5.5, 4, 3], M10: [7, 5, 4], M12: [8.5, 6, 4.8], M16: [12, 8, 6.4], M20: [15, 10, 8] };
// ISO 4035 ince (kontra) somun: [s, m]
export const ISO4035 = { M3: [5.5, 1.8], M4: [7, 2.2], M5: [8, 2.7], M6: [10, 3.2], M8: [13, 4], M10: [16, 5], M12: [18, 6], M16: [24, 8], M20: [30, 10], M24: [36, 12] };
// ISO 7040 fiberli (naylon halkalı) emniyet somunu: [s, h (toplam yükseklik, en büyük)]
export const ISO7040 = { M3: [5.5, 4.5], M4: [7, 6], M5: [8, 6.8], M6: [10, 8], M8: [13, 9.5], M10: [16, 11.9], M12: [18, 14.9], M16: [24, 19.1], M20: [30, 22.8], M24: [36, 27.1] };
// ISO 7093-1 geniş pul: [d1 iç, d2 dış, h]
export const ISO7093 = { M4: [4.3, 12, 1], M5: [5.3, 15, 1], M6: [6.4, 18, 1.6], M8: [8.4, 24, 2], M10: [10.5, 30, 2.5], M12: [13, 37, 3] };
// DIN 127 B yaylı (grover) pul, düz uçlu: [d1 iç (en küçük), d2 dış (en büyük), s kalınlık]
export const DIN127B = { M3: [3.1, 6.2, 0.8], M4: [4.1, 7.6, 0.9], M5: [5.1, 9.2, 1.2], M6: [6.1, 11.8, 1.6], M8: [8.1, 14.8, 2], M10: [10.2, 18.1, 2.2], M12: [12.2, 21.1, 2.5], M16: [16.2, 27.4, 3.5], M20: [20.2, 33.6, 4], M24: [24.5, 40, 5] };
// DIN 975 dişli çubuk: anma çapı ve kaba diş adımı (ISO 261); boy kullanıcıdan
export const DIN975 = { M3: [], M4: [], M5: [], M6: [], M8: [], M10: [], M12: [], M16: [], M20: [], M24: [] };

const BOYLAR = STD.BOYLAR;                                         // 6 … 120 mm (ISO anma boyları)
const SET_BOY = [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60];
const CUBUK_BOY = [100, 200, 250, 300, 500, 1000, 2000];

// ---------------- aileler ----------------
// grup: katalogdaki alt başlık; ara: arama sözcükleri (atölye dili dahil)
export const GRUPLAR = [
  ['civata', 'Cıvata ve vida'],
  ['somun', 'Somun'],
  ['pul', 'Pul'],
  ['cubuk', 'Dişli çubuk ve setskur'],
];

export const AILELER = [
  { id: 'iso4762', grup: 'civata', ad: 'Alyan başlı (silindir başlı) vida', std: 'ISO 4762', es: 'DIN 912', ara: 'alyan imbus allen silindir başlı lokma başlı vida civata cıvata', tablo: STD.VIDA_4762, boy: BOYLAR,
    kaynak: 'ISO 4762 ölçü çizelgesi; TR Fastenings / Farnell veri sayfası ve Keller & Kalmbach kataloğu ile karşılaştırıldı.' },
  { id: 'iso4017', grup: 'civata', ad: 'Altıgen başlı cıvata (tam dişli)', std: 'ISO 4017', es: 'DIN 933', ara: 'altıgen başlı cıvata civata bijon tam dişli anahtar başlı', tablo: ISO4017, boy: BOYLAR,
    kaynak: 'ISO 4017 ölçü çizelgesi (s, k); fasten.it DIN EN ISO 4017 tablosu ve BOLTS açık kütüphanesi ile karşılaştırıldı.', not: 'M10 ve M12 anahtar ağzı ISO\'da 16 ve 18 mm\'dir (eski DIN 933\'te 17 ve 19).' },
  { id: 'iso10642', grup: 'civata', ad: 'Havşa başlı alyan vida', std: 'ISO 10642', es: 'DIN 7991', ara: 'havşa havşalı gömme başlı alyan imbus vida', tablo: ISO10642, boy: BOYLAR,
    kaynak: 'ISO 10642 ölçü çizelgesi (dk, k, s, t); fasten.it DIN EN ISO 10642 (2020) ve Engineers Edge BS EN ISO 10642 tablosu ile karşılaştırıldı.', not: 'Boy, başın üst yüzünden ölçülür (vida yüzeyle aynı hizada oturur).' },
  { id: 'iso7380', grup: 'civata', ad: 'Mercimek (bombe) başlı alyan vida', std: 'ISO 7380-1', es: '', ara: 'mercimek bombe yuvarlak başlı alyan imbus vida', tablo: ISO7380, boy: BOYLAR,
    kaynak: 'ISO 7380-1 ölçü çizelgesi (dk, k, s); fasten.it DIN EN ISO 7380-1 tablosu ve Kipp / üretici katalogları ile karşılaştırıldı.' },
  { id: 'iso4032', grup: 'somun', ad: 'Altıgen somun', std: 'ISO 4032', es: 'DIN 934', ara: 'somun altıgen normal somun', tablo: STD.SOMUN_4032,
    kaynak: 'ISO 4032 ölçü çizelgesi; Wermac ve H&B Bolt veri sayfaları ile karşılaştırıldı.' },
  { id: 'iso4035', grup: 'somun', ad: 'İnce (kontra) somun', std: 'ISO 4035', es: 'DIN 439 B', ara: 'kontra ince somun yarım somun emniyet', tablo: ISO4035,
    kaynak: 'ISO 4035 ölçü çizelgesi (s, m); fasten.it DIN EN ISO 4035 ve Engineers Edge BS EN ISO 4035 tablosu ile karşılaştırıldı.' },
  { id: 'iso7040', grup: 'somun', ad: 'Fiberli (naylon halkalı) emniyet somunu', std: 'ISO 7040', es: 'DIN 982', ara: 'fiberli naylonlu emniyet somunu stop somun kilitli', tablo: ISO7040,
    kaynak: 'ISO 7040 ölçü çizelgesi (s, h); fasten.it DIN EN ISO 7040 tablosu ve metrik naylon somun veri sayfası ile karşılaştırıldı.', not: 'Naylon halka ayrı parça olarak çizilmez; dış ölçüler standarttaki en büyük değerlerdir.' },
  { id: 'iso7089', grup: 'pul', ad: 'Düz pul', std: 'ISO 7089', es: 'DIN 125 A', ara: 'pul rondela düz pul', tablo: STD.PUL_7089,
    kaynak: 'ISO 7089 ölçü çizelgesi; JC Fasteners, fasteners.eu ve BOLTS ile karşılaştırıldı.' },
  { id: 'iso7093', grup: 'pul', ad: 'Geniş pul', std: 'ISO 7093-1', es: 'DIN 9021', ara: 'geniş pul büyük pul rondela çamurluk pulu', tablo: ISO7093,
    kaynak: 'ISO 7093-1 ölçü çizelgesi; fasten.it DIN EN ISO 7093-1 tablosu ve Würth / McMaster ürün sayfaları ile karşılaştırıldı.' },
  { id: 'din127', grup: 'pul', ad: 'Yaylı (grover) pul', std: 'DIN 127 B', es: '', ara: 'yaylı pul grover emniyet pulu yarıklı', tablo: DIN127B,
    kaynak: 'DIN 127 B ölçü çizelgesi (d1, d2, s); fasten.it DIN 127 tablosu ve metrik yaylı pul veri sayfası ile karşılaştırıldı.', not: 'DIN 127 geri çekilmiş bir standarttır ama piyasada bu ölçülerle satılır. Yay eğimi çizilmez, yarık çizilir.' },
  { id: 'din975', grup: 'cubuk', ad: 'Dişli çubuk (saplama)', std: 'DIN 975', es: '', ara: 'dişli çubuk saplama rot çubuk', tablo: DIN975, boy: CUBUK_BOY, serbestBoy: [10, 3000],
    kaynak: 'Anma çapı ve kaba diş adımı ISO 261 / ISO 724; boy isteğe göre.' },
  { id: 'iso4026', grup: 'cubuk', ad: 'Setskur (başsız alyan vida), düz uçlu', std: 'ISO 4026', es: 'DIN 913', ara: 'setskur başsız vida alyan sıkma vidası', tablo: ISO4026, boy: SET_BOY,
    kaynak: 'ISO 4026 ölçü çizelgesi (dp, s, t); fasten.it DIN EN ISO 4026 tablosu ve ISO 4026:1993 ölçü sayfası ile karşılaştırıldı.' },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => Object.keys((AILE[id] || {}).tablo || {});

// seçimi geçerli hâle getir
export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : (ol.includes('M8') ? 'M8' : ol[Math.floor(ol.length / 2)]);
  let boy = null;
  if (a.boy) {
    const b = +o.boy;
    if (a.serbestBoy) boy = Number.isFinite(b) && b >= a.serbestBoy[0] && b <= a.serbestBoy[1] ? Math.round(b) : 500;
    else boy = a.boy.includes(b) ? b : (a.boy.includes(25) ? 25 : a.boy[Math.floor(a.boy.length / 2)]);
    // kısa boy uyarısı yerine: vidada boy, ölçünün en az 1,5 katı (aşırı kısa vida üretilmez)
    if (!a.serbestBoy && ['iso4762', 'iso4017', 'iso10642', 'iso7380'].includes(a.id)) {
      const enAz = a.boy.find((x) => x >= dOf(olcu) * 1.5) || a.boy[a.boy.length - 1];
      if (boy < enAz) boy = enAz;
    }
  }
  return { aile: a.id, olcu, boy };
}
export function boylar(id, olcu) {
  const a = AILE[id];
  if (!a || !a.boy) return [];
  if (a.serbestBoy || !['iso4762', 'iso4017', 'iso10642', 'iso7380'].includes(id)) return a.boy;
  return a.boy.filter((x) => x >= dOf(olcu) * 1.5);
}

// altıgen ve daire yardımcıları (stdparca ile aynı)
const altigen = STD.altigen, daire = STD.daire;

// Ölçü kartı: ekranda gösterilen [ad, değer] satırları
export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], t = a.tablo[n.olcu], d = dOf(n.olcu);
  const s = [['Standart', a.std + (a.es ? ' (eşdeğer ' + a.es + ')' : '')], ['Diş', n.olcu + ' × ' + tf(KABA[n.olcu]) + ' (kaba)']];
  if (n.boy) s.push(['Boy', n.boy + ' mm']);
  if (a.id === 'iso4762') s.push(['Baş çapı dk', tf(t[0])], ['Baş yüksekliği k', tf(t[1])], ['Alyan ağzı s', tf(t[2])]);
  if (a.id === 'iso4017') s.push(['Anahtar ağzı s', tf(t[0])], ['Baş yüksekliği k', tf(t[1])]);
  if (a.id === 'iso10642') s.push(['Baş çapı dk', tf(t[0])], ['Baş yüksekliği k', tf(t[1])], ['Alyan ağzı s', tf(t[2])], ['Havşa açısı', '90°']);
  if (a.id === 'iso7380') s.push(['Baş çapı dk', tf(t[0])], ['Baş yüksekliği k', tf(t[1])], ['Alyan ağzı s', tf(t[2])]);
  if (a.id === 'iso4026') s.push(['Uç çapı dp', tf(t[0])], ['Alyan ağzı s', tf(t[1])], ['Lokma derinliği t', tf(t[2])]);
  if (['iso4032', 'iso4035'].includes(a.id)) s.push(['Anahtar ağzı s', tf(t[0])], ['Yükseklik m', tf(t[1])]);
  if (a.id === 'iso7040') s.push(['Anahtar ağzı s', tf(t[0])], ['Toplam yükseklik h', tf(t[1])]);
  if (['iso7089', 'iso7093'].includes(a.id)) s.push(['İç çap', tf(t[0])], ['Dış çap', tf(t[1])], ['Kalınlık', tf(t[2])]);
  if (a.id === 'din127') s.push(['İç çap', tf(t[0])], ['Dış çap', tf(t[1])], ['Kesit kalınlığı s', tf(t[2])]);
  if (a.id === 'din975') s.push(['Çap', tf(d)]);
  return { ad: ad(n), satirlar: s, kaynak: a.kaynak, not: a.not || '' };
}
export function ad(o) {
  const n = normal(o), a = AILE[n.aile];
  return a.std + ' ' + n.olcu + (n.boy ? '×' + n.boy : '');
}

// bombe başlık yayı: (r, y) noktaları, kenardan tepeye
function bombe(r, k, y0, n = 10) {
  const R = (r * r + k * k) / (2 * k), yc = y0 + k - R, out = [];
  for (let i = 1; i < n; i++) {
    const u = r * (1 - i / n);   // yarıçap kenardan merkeze
    out.push([r3(u), r3(yc + Math.sqrt(Math.max(0, R * R - u * u)))]);
  }
  return out;
}

// dişli çubuk: iki ucu pahlı (ISO 4753 pahlı uç)
const dinProfil = (d, l, u) => [[0, 0], [u.r, 0], [d / 2, u.c], [d / 2, r3(l - u.c)], [u.r, l], [0, l]];

// Tarif: uygulamaya eklenecek parçalar (stdparca.tarif ile aynı biçim)
export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], t = a.tablo[n.olcu], d = dOf(n.olcu), l = n.boy, P = KABA[n.olcu];
  const isim = ad(n), out = [], u = STD.ucPah(d, P);
  let yazi, disler = [];
  const vidaDis = (boy) => [{ yan: 'dis', olcu: n.olcu, d, P, bas: 0, boy: r3(boy), r: d / 2 }];
  const somunDis = (boy) => [{ yan: 'ic', olcu: n.olcu, d, P, bas: 0, boy: r3(boy), r: d / 2 }];
  if (a.id === 'iso4762') {
    const s = STD.tarif({ tur: 'vida', olcu: n.olcu, boy: l });
    return { ...s, ad: isim, std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: l, standart: a.std } };
  } else if (a.id === 'iso4017') {
    const [s, k] = t;
    yazi = n.olcu + '×' + l;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: [[0, 0], [u.r, 0], [d / 2, u.c], [d / 2, l], [0, l]], taban: -l, ad: isim });
    out.push({ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: altigen(s), h: k, taban: 0, ad: isim + ' · baş', yardimci: true });
    out.push({ tip: 'sketch', op: 'sub', mode: 'revolve', pts: STD.altigenPah(s, 0, k, false, true), taban: 0, ad: isim + ' · pah', yardimci: true });
    disler = vidaDis(l);
  } else if (a.id === 'iso10642') {
    const [dk, k, s, tt] = t;
    yazi = n.olcu + '×' + l;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: [[0, 0], [u.r, 0], [d / 2, u.c], [d / 2, l - k], [dk / 2, l], [0, l]], taban: -l, ad: isim });
    out.push({ tip: 'sketch', op: 'sub', mode: 'extrude', plane: 'top', pts: altigen(s), h: tt + 0.5, taban: -tt, ad: isim + ' · lokma', yardimci: true });
    disler = vidaDis(Math.min(l - k, vidaDisBoyu(d, l)));
  } else if (a.id === 'iso7380') {
    const [dk, k, s, tt] = t;
    yazi = n.olcu + '×' + l;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: [[0, 0], [u.r, 0], [d / 2, u.c], [d / 2, l], [dk / 2, l], ...bombe(dk / 2, k, l), [0, l + k]], taban: -l, ad: isim });
    out.push({ tip: 'sketch', op: 'sub', mode: 'extrude', plane: 'top', pts: altigen(s), h: tt + 0.5, taban: k - tt, ad: isim + ' · lokma', yardimci: true });
    disler = vidaDis(l);
  } else if (a.id === 'iso4026') {
    const [dp, s, tt] = t, pah = Math.max(0, (d - dp) / 2);
    yazi = n.olcu + '×' + l;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: [[0, 0], [dp / 2, 0], [d / 2, pah], [d / 2, l], [0, l]], taban: 0, ad: isim });
    out.push({ tip: 'sketch', op: 'sub', mode: 'extrude', plane: 'top', pts: altigen(s), h: tt + 0.5, taban: l - tt, ad: isim + ' · lokma', yardimci: true });
    disler = vidaDis(l);
  } else if (a.id === 'din975') {
    yazi = n.olcu + '×' + l;
    out.push({ tip: 'sketch', op: 'add', mode: 'revolve', pts: dinProfil(d, l, u), taban: 0, ad: isim });
    disler = vidaDis(l);
  } else if (a.id === 'iso4032') {
    const s = STD.tarif({ tur: 'somun', olcu: n.olcu });
    return { ...s, ad: isim, std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: null, standart: a.std } };
  } else if (a.id === 'iso4035' || a.id === 'iso7040') {
    const [s, m] = t;
    yazi = n.olcu + ' (s ' + tf(s) + ', ' + (a.id === 'iso7040' ? 'h ' : 'm ') + tf(m) + ')';
    out.push({ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: altigen(s), more: [daire(d)], h: m, taban: 0, ad: isim });
    if (a.id === 'iso7040') out.push({ tip: 'sketch', op: 'sub', mode: 'revolve', pts: STD.altigenPah(s, 0, m, true, false), taban: 0, ad: isim + ' · pah', yardimci: true });   // naylon başlıklı üst yüz pahsız
    if (a.id === 'iso4035') out.push({ tip: 'sketch', op: 'sub', mode: 'revolve', pts: STD.altigenPah(s, 0, m), taban: 0, ad: isim + ' · pah', yardimci: true });
    disler = somunDis(m);
  } else if (a.id === 'iso7089') {
    const s = STD.tarif({ tur: 'pul', olcu: n.olcu });
    return { ...s, ad: isim, std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: null, standart: a.std } };
  } else if (a.id === 'iso7093') {
    const [d1, d2, h] = t;
    yazi = 'Ø' + tf(d1) + ' / Ø' + tf(d2) + ' × ' + tf(h);
    out.push({ tip: 'tube', op: 'add', d: d2, di: d1, h, taban: 0, ad: isim });
  } else if (a.id === 'din127') {
    const [d1, d2, s] = t;
    yazi = 'Ø' + tf(d1) + ' / Ø' + tf(d2) + ' × ' + tf(s);
    // yarıklı halka (C): yarık genişliği yaklaşık kesit kalınlığı kadar
    const ri = d1 / 2, ro = d2 / 2, ya = Math.asin(Math.min(0.9, s / 2 / ri)), N = 40, pts = [];
    for (let i = 0; i <= N; i++) { const q = ya + (2 * Math.PI - 2 * ya) * i / N; pts.push([r3(ro * Math.cos(q)), r3(ro * Math.sin(q))]); }
    for (let i = N; i >= 0; i--) { const q = ya + (2 * Math.PI - 2 * ya) * i / N; pts.push([r3(ri * Math.cos(q)), r3(ri * Math.sin(q))]); }
    out.push({ tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts, h: s, taban: 0, ad: isim });
  }
  return { parcalar: out, ad: isim, yazi, disler, std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: n.boy, standart: a.std } };
}

// Kesin hacim (mm³, kontrol için): dişler dolu silindir sayılır (çizimle aynı)
export function hacim(o) {
  const n = normal(o), a = AILE[n.aile], t = a.tablo[n.olcu], d = dOf(n.olcu), l = n.boy;
  const hex = (s) => (Math.sqrt(3) / 2) * s * s, cyl = (dd, h) => Math.PI * (dd / 2) ** 2 * h;
  const u = STD.ucPah(d, KABA[n.olcu]);
  if (a.id === 'iso4017') return STD.donelHacim([[0, 0], [u.r, 0], [d / 2, u.c], [d / 2, l], [0, l]]) + hex(t[0]) * t[1] - STD.altigenPahHacmi(t[0]);
  if (a.id === 'din975') return STD.donelHacim(dinProfil(d, l, u));
  if (a.id === 'iso4035') return (hex(t[0]) - Math.PI * (d / 2) ** 2) * t[1] - STD.altigenPahHacmi(t[0]) - STD.altigenPahHacmi(t[0], true);
  if (a.id === 'iso7040') return (hex(t[0]) - Math.PI * (d / 2) ** 2) * t[1] - STD.altigenPahHacmi(t[0], true);
  if (a.id === 'iso7093') return (Math.PI / 4) * (t[1] ** 2 - t[0] ** 2) * t[2];
  return null;
}
