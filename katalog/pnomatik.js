// Ürün Kataloğu — 5. bölüm: Pnömatik silindirler. Saf veri + tarif modülü; ölçüler mm. hirdavat.js ile aynı arayüz
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim).
// ISO 15552 (eski ISO 6431 / VDMA 24562) Ø32–125 ve ISO 6432 mini silindir Ø8–25: yalnız standardın bağlantı ve
// değiştirilebilirlik ölçüleri alınır. Her değer en az iki ayrı kaynakla karşılaştırılmıştır (kaynak alanında);
// tek kaynakta bulunan değer alınmamıştır. Üreticiye göre değişen ölçüler (gövde profili, gövde boyu ayrıntıları,
// burun boyu) modelde görsel yaklaşık değerle çizilir ve bilgi kartında öyle yazılır. Marka / logo yoktur.
// Model: silindir dik durur, rot yukarı; rot geri çekilmiş (strok 0 konumu) çizilir. Boy = strok.

const r3 = (v) => Math.round(v * 1000) / 1000;
const tf_ = (v) => String(r3(v)).replace('.', ',');
const mm = (v) => tf_(v) + ' mm';
const daire = (d) => (Math.PI / 4) * d * d;
const disCap = (m) => parseFloat(String(m).replace(/^M/, '').split('×')[0].replace(',', '.'));   // 'M10×1,25' → 10
export const GOMME = 0.05;   // iç içe geçen eş eksenli parçaların gömülme payı (yüzeyler çakışıp CSG çatlak bırakmasın)

// ISO 15552 temel ölçüler: çap → [MM rot çapı, KK rot dişi, A diş boyu, B burun (merkezleme) çapı d11, WH, L8 (strok 0),
// TG bağlantı dişleri arası, E kapak kenarı en çok, EE hava bağlantısı, RT bağlantı dişi, SW rot anahtar ağzı].
// Kaynak 1: ISO 15552:2018 Tablo 2 (iTeh önizlemesi). Kaynak 2: Metalwork ISO 15552 kataloğu (KK, B, WH, TG, EE, RT,
// L8 = L0, SW = CH1, rot çapı D) ve Tameson ISO 15552 tablosu (KK, rot çapı, B, A, WH, L8 + WH = 120…225, RT).
export const ISO15552 = {
  32: [12, 'M10×1,25', 22, 30, 26, 94, 32.5, 50, 'G1/8', 'M6', 10],
  40: [16, 'M12×1,25', 24, 35, 30, 105, 38, 58, 'G1/4', 'M6', 13],
  50: [20, 'M16×1,5', 32, 40, 37, 106, 46.5, 70, 'G1/4', 'M8', 17],
  63: [20, 'M16×1,5', 32, 45, 37, 121, 56.5, 85, 'G3/8', 'M8', 17],
  80: [25, 'M20×1,5', 40, 45, 46, 128, 72, 105, 'G3/8', 'M10', 22],
  100: [25, 'M20×1,5', 40, 55, 51, 138, 89, 130, 'G1/2', 'M10', 22],
  125: [32, 'M27×2', 54, 60, 65, 160, 110, 157, 'G1/2', 'M12', 27],
};
// ISO 6432 mini silindir: çap → [MM rot çapı, KK rot dişi, AM diş boyu, EE hava bağlantısı, BE burun dişi, WF, XC (arka göz
// pim merkezi → rot omzu, strok 0), CD göz pim deliği, EW göz genişliği, KW burun somunu kalınlığı en çok].
// Kaynak 1: ISO 6432:1985 Tablo 1, 3, 4 (iTeh önizlemesi: AM, KK, EE, BE, WF, XC, EW, KW). Kaynak 2: Camozzi 16/23/24/25
// serisi ölçü tablosu (KK, BE, EE, WF, XC, CD, EW, rot çapı) ve Aignep mini seri tablosu (KK, BE, AM, EE, XC, CD, rot çapı).
export const ISO6432 = {
  8: [4, 'M4×0,7', 12, 'M5', 'M12×1,25', 16, 64, 4, 8, 7],
  10: [4, 'M4×0,7', 12, 'M5', 'M12×1,25', 16, 64, 4, 8, 7],
  12: [6, 'M6×1', 16, 'M5', 'M16×1,5', 22, 75, 6, 12, 8],
  16: [6, 'M6×1', 16, 'M5', 'M16×1,5', 22, 82, 6, 12, 8],
  20: [8, 'M8×1,25', 20, 'G1/8', 'M22×1,5', 24, 95, 8, 16, 11],
  25: [10, 'M10×1,25', 22, 'G1/8', 'M22×1,5', 28, 104, 8, 16, 11],
};

export const GRUPLAR = [['pnomatik', 'Pnömatik silindir (ISO 15552, ISO 6432)']];
const STROK_15552 = [25, 50, 80, 100, 125, 160, 200, 250, 320, 400, 500];
const STROK_6432 = [10, 25, 40, 50, 80, 100, 125, 160, 200];
const NOT_ORTAK = 'Strok isteğe göre; en büyük strok, yastıklama, sızdırmazlık, mıknatıslı piston ve sensör yuvası üreticiye göre değişir. Kuvvet satırları teorik hesaptır (sürtünme ve basınç düşümü hariç), gerçek kuvvet daha düşüktür.';
export const AILELER = [
  { id: 'iso15552', grup: 'pnomatik', ad: 'Pnömatik silindir ISO 15552 (Ø32–125)', std: 'ISO 15552', es: 'eski ISO 6431 / VDMA 24562', tablo: ISO15552, vars: '50',
    ara: 'pnomatik silindir hava silindiri havali silindir piston pistonu cift etkili tek etkili profil silindir standart silindir vdma iso 6431',
    on: 'Silindir ISO 15552 Ø', boy: STROK_15552, serbestBoy: [1, 2000],
    kaynak: 'ISO 15552:2018 Tablo 2 (iTeh önizlemesi); Metalwork ISO 15552 kataloğu ve Tameson ISO 15552 ölçü tablosu ile karşılaştırıldı. Rot çapı iki üretici tablosunda aynı (12–32 mm). E yalnız standarttaki en çok değerdir.',
    not: 'Gövde, standarttaki en büyük kapak ölçüsü E ile kare çizilir (gerçek profil biraz küçüktür; Metalwork Ø32 için 46 mm). Burun çıkıntısı 4 mm görsel değerdir. ' + NOT_ORTAK },
  { id: 'iso6432', grup: 'pnomatik', ad: 'Mini silindir ISO 6432 (Ø8–25)', std: 'ISO 6432', es: '', tablo: ISO6432, vars: '16',
    ara: 'pnomatik mini silindir kalem silindir yuvarlak silindir hava silindiri havali silindir piston kucuk silindir',
    on: 'Mini silindir ISO 6432 Ø', boy: STROK_6432, serbestBoy: [1, 500],
    kaynak: 'ISO 6432:1985 Tablo 1, 3 ve 4 (iTeh önizlemesi); Camozzi 16 / 23 / 24 / 25 serisi ve Aignep mini seri ölçü tabloları ile karşılaştırıldı. Rot çapı ve göz pim deliği (CD) iki üretici tablosunda aynı.',
    not: 'Gövde borusu (çap + 2 mm), burun diş boyu (2 × KW) ve arka göz biçimi görsel yaklaşık değerdir; standart ölçüler XC, WF, AM, KK, BE, EE, CD, EW ve rot çapıdır. ' + NOT_ORTAK },
];
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
export const olculer = (id) => Object.keys((AILE[id] || {}).tablo || {}).sort((x, y) => x - y);

export function normal(o = {}) {
  const a = AILE[o.aile] || AILELER[0];
  const ol = olculer(a.id);
  const olcu = ol.includes(String(o.olcu)) ? String(o.olcu) : a.vars;
  const b = +o.boy;
  const boy = Number.isFinite(b) && b >= a.serbestBoy[0] && b <= a.serbestBoy[1] ? Math.round(b) : a.boy[3];
  return { aile: a.id, olcu, boy };
}
export const boylar = (id) => (AILE[id] ? AILE[id].boy : []);
export const ad = (o) => { const n = normal(o); return AILE[n.aile].on + n.olcu + ' × ' + n.boy; };

// Teorik kuvvet (N): F = p · A; 6 bar = 0,6 N/mm²
const itme = (D, bar = 6) => (bar / 10) * daire(D);
const cekme = (D, d, bar = 6) => (bar / 10) * (daire(D) - daire(d));

// Çizim ölçüleri (y ekseni, mm): her parça { y0, y1 } aralığında
export function geometri(o) {
  const n = normal(o), s = n.boy, D = +n.olcu;
  if (n.aile === 'iso15552') {
    const [MM, KK, A, B, WH, L8, , E] = ISO15552[n.olcu];
    const L = L8 + s, BURUN = 4;
    return { tur: 'iso15552', E, B, MM, kk: disCap(KK), A, govde: [0, L], burun: [L - GOMME, L + BURUN], rot: [L + BURUN - GOMME, L + WH], dis: [L + WH - GOMME, L + WH + A], toplam: L + WH + A };
  }
  const [MM, KK, AM, , BE, WF, XC, CD, EW, KW] = ISO6432[n.olcu];
  const omuz = XC + s, burunUst = omuz - WF, Lb = 2 * KW, Dg = D + 2;
  return { tur: 'iso6432', Dg, BE: disCap(BE), MM, kk: disCap(KK), AM, CD, EW, goz: [-CD, CD + GOMME], govde: [CD, burunUst - Lb + GOMME], burun: [burunUst - Lb, burunUst],
    // Ø8 / Ø10: rot Ø4 ile M4 dişi aynı çapta; diş ayrı parça çizilmez (eş silindir yüzleri CSG'de çatlak bırakır), rot diş boyunca uzar
    ...(disCap(KK) < MM ? { rot: [burunUst - GOMME, omuz], dis: [omuz - GOMME, omuz + AM] } : { rot: [burunUst - GOMME, omuz + AM], dis: null }), omuz, toplam: omuz + AM + CD };
}

export function bilgi(o) {
  const n = normal(o), a = AILE[n.aile], D = +n.olcu, std = ['Standart', a.std + (a.es ? ' (eşdeğer ' + a.es + ')' : '')];
  const kuvvet = (d) => [['Teorik itme kuvveti, 6 bar (hesap)', Math.round(itme(D)) + ' N'], ['Teorik çekme kuvveti, 6 bar (hesap)', Math.round(cekme(D, d)) + ' N']];
  if (n.aile === 'iso15552') {
    const [MM, KK, A, B, WH, L8, TG, E, EE, RT, SW] = ISO15552[n.olcu];
    return { ad: ad(n), kaynak: a.kaynak, not: a.not, satirlar: [std, ['Piston çapı', mm(D)], ['Strok', mm(n.boy)], ['Rot çapı', mm(MM)], ['Rot dişi KK × boyu A', KK + ' × ' + tf_(A)],
      ['Rot anahtar ağzı SW', mm(SW)], ['Burun çapı B (d11)', mm(B)], ['Kapak yüzü → rot omzu WH', mm(WH)], ['Gövde boyu L8 + strok', mm(L8 + n.boy) + ' (L8 = ' + tf_(L8) + ')'],
      ['Toplam boy (L8 + WH + strok)', mm(L8 + WH + n.boy)], ['Bağlantı dişleri RT, aralık TG', RT + ', ' + tf_(TG) + ' × ' + tf_(TG) + ' mm kare'], ['Kapak kenarı E (en çok)', mm(E)],
      ['Hava bağlantısı EE', EE], ...kuvvet(MM)] };
  }
  const [MM, KK, AM, EE, BE, WF, XC, CD, EW, KW] = ISO6432[n.olcu];
  return { ad: ad(n), kaynak: a.kaynak, not: a.not, satirlar: [std, ['Piston çapı', mm(D)], ['Strok', mm(n.boy)], ['Rot çapı', mm(MM)], ['Rot dişi KK × boyu AM', KK + ' × ' + tf_(AM)],
    ['Burun dişi BE', BE], ['Burun somunu kalınlığı KW (en çok)', mm(KW)], ['Burun yüzü → rot omzu WF', mm(WF)], ['Göz pimi → rot omzu XC + strok', mm(XC + n.boy) + ' (XC = ' + tf_(XC) + ')'],
    ['Arka göz pim deliği CD, genişlik EW', tf_(CD) + ' / ' + tf_(EW) + ' mm'], ['Hava bağlantısı EE', EE], ...kuvvet(MM)] };
}

const kare = (k) => { const h = k / 2; return [[-h, -h], [h, -h], [h, h], [-h, h]]; };
const dikdortgen = (u, v) => [[-u / 2, -v / 2], [u / 2, -v / 2], [u / 2, v / 2], [-u / 2, v / 2]];
const sil = (d, [y0, y1], isim) => ({ tip: 'cylinder', op: 'add', d, di: 0, h: r3(y1 - y0), taban: r3(y0), ad: isim, yardimci: true });

export function tarif(o) {
  const n = normal(o), a = AILE[n.aile], g = geometri(n), isim = ad(n);
  let parcalar;
  if (g.tur === 'iso15552') {
    parcalar = [
      { tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: kare(g.E), h: r3(g.govde[1] - g.govde[0]), taban: 0, ad: isim },
      sil(g.B, g.burun, isim + ' · burun'), sil(g.MM, g.rot, isim + ' · rot'), sil(g.kk, g.dis, isim + ' · rot dişi'),
    ];
  } else {
    parcalar = [
      { tip: 'cylinder', op: 'add', d: g.Dg, di: 0, h: r3(g.govde[1] - g.govde[0]), taban: r3(g.govde[0]), ad: isim },
      { tip: 'sketch', op: 'add', mode: 'extrude', plane: 'top', pts: dikdortgen(2 * g.CD, g.EW), h: r3(g.goz[1] - g.goz[0]), taban: r3(g.goz[0]), ad: isim + ' · arka göz', yardimci: true },
      sil(g.BE, g.burun, isim + ' · burun dişi'), sil(g.MM, g.rot, isim + (g.dis ? ' · rot' : ' · rot ve dişi')), ...(g.dis ? [sil(g.kk, g.dis, isim + ' · rot dişi')] : []),
    ];
  }
  return { parcalar, ad: isim, yazi: 'Ø' + n.olcu + ' × ' + n.boy, disler: [], std: { tur: 'katalog', aile: a.id, olcu: n.olcu, boy: n.boy, standart: a.std } };
}

// Dikdörtgen (±u, ±v) ile merkezli R yarıçaplı dairenin kesişim alanı (u ≤ R)
export function dikdortgenDaire(u, v, R) {
  const F = (x) => (x * Math.sqrt(Math.max(R * R - x * x, 0)) + R * R * Math.asin(Math.min(x / R, 1))) / 2;
  const x0 = Math.min(u, Math.sqrt(Math.max(R * R - v * v, 0)));
  return 2 * (2 * v * x0 + 2 * (F(u) - F(x0)));
}

// Kesin hacim (mm³): çizilen parçaların birleşimi (gömülen paylar bir kez sayılır)
export function hacim(o) {
  const g = geometri(o), boy = ([y0, y1]) => y1 - y0;
  if (g.tur === 'iso15552') {
    return g.E * g.E * boy(g.govde) + daire(g.B) * (boy(g.burun) - GOMME) + daire(g.MM) * (boy(g.rot) - GOMME) + daire(g.kk) * (boy(g.dis) - GOMME);
  }
  const R = g.Dg / 2;
  const goz = 2 * g.CD * g.EW * boy(g.goz) - dikdortgenDaire(g.CD, g.EW / 2, R) * GOMME;
  const govde = daire(g.Dg) * boy(g.govde), burun = daire(g.BE) * boy(g.burun) - daire(Math.min(g.Dg, g.BE)) * GOMME;
  return goz + govde + burun + daire(g.MM) * (boy(g.rot) - GOMME) + (g.dis ? daire(g.kk) * (boy(g.dis) - GOMME) : 0);
}
