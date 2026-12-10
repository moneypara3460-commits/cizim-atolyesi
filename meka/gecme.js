// Mekatronik Mühendisliği — sıcakta geçme kontrolü. Saf hesap (tests/meka-gecme.test.mjs).
// Delik / mil geçmesi 20 °C'de (ISO 1: ölçülerin referans sıcaklığı) çizilir; makine çalışırken parçalar ısınır, iki farklı malzeme
// farklı genleşir. Burada her çalışma durumunda boşluk / sıkılık yeniden hesaplanır:
//   Δ = D · (α_delik · (T_delik − 20) − α_mil · (T_mil − 20))      (pozitif Δ → boşluk büyür)
// Delik: ISO 286 H sınıfları teknik.js'ten. Mil sapmaları aşağıdaki tablo (ISO 286-2), iki kaynakla karşılaştırıldı:
// simplybearings.co.uk ISO 286 tablosu ve MISUMI tolerans tabloları (JIS B 0401 = ISO 286).
// α ve sıcaklık sınırları fea.js MATPROPS ile aynıdır (test eşitliği denetler).
// Sıkı geçmede tutma (temas basıncı) doğrusal-elastik kabulde sıkılıkla orantılıdır: kalan sıkılık oranı yaklaşık tutma oranıdır.
import { hSapma } from '../teknik.js?v=20261119f';

export const MALZ = {
  celik: { ad: 'Çelik', alpha: 12e-6, Tmax: 400, Tmin: -20 },
  paslanmaz: { ad: 'Paslanmaz (304)', alpha: 17.3e-6, Tmax: 800, Tmin: -196 },
  aluminyum: { ad: 'Alüminyum (5052)', alpha: 23.8e-6, Tmax: 100, Tmin: -200 },
  al6061: { ad: 'Alüminyum (6061-T6)', alpha: 23.6e-6, Tmax: 150, Tmin: -200 },
  pirinc: { ad: 'Pirinç', alpha: 20e-6, Tmax: 200, Tmin: -200 },
  bakir: { ad: 'Bakır', alpha: 17e-6, Tmax: 200, Tmin: -200 },
  titanyum: { ad: 'Titanyum (Gr2)', alpha: 8.6e-6, Tmax: 300, Tmin: -200 },
  pla: { ad: 'PLA', alpha: 68e-6, Tmax: 50, Tmin: -10, plastik: true },
  abs: { ad: 'ABS', alpha: 90e-6, Tmax: 80, Tmin: -20, plastik: true },
  petg: { ad: 'PETG', alpha: 68e-6, Tmax: 65, Tmin: -20, plastik: true },
  naylon: { ad: 'Naylon', alpha: 95e-6, Tmax: 80, Tmin: -30, plastik: true },
};
export const MALZ_SEC = [...Object.entries(MALZ).map(([k, m]) => [k, m.ad]), ['ozel', 'Diğer (α elle)']];

// Mil sapmaları (µm) [üst es, alt ei]; satır: çap aralığının üst sınırı (mm), alt sınır bir önceki satır (ilk satır 3 mm üstü).
const UST = [6, 10, 18, 30, 50, 65, 80, 100, 120];
const MIL = {
  f7: [[-10, -22], [-13, -28], [-16, -34], [-20, -41], [-25, -50], [-30, -60], [-30, -60], [-36, -71], [-36, -71]],
  g6: [[-4, -12], [-5, -14], [-6, -17], [-7, -20], [-9, -25], [-10, -29], [-10, -29], [-12, -34], [-12, -34]],
  h6: [[0, -8], [0, -9], [0, -11], [0, -13], [0, -16], [0, -19], [0, -19], [0, -22], [0, -22]],
  js6: [[4, -4], [4.5, -4.5], [5.5, -5.5], [6.5, -6.5], [8, -8], [9.5, -9.5], [9.5, -9.5], [11, -11], [11, -11]],
  k6: [[9, 1], [10, 1], [12, 1], [15, 2], [18, 2], [21, 2], [21, 2], [25, 3], [25, 3]],
  m6: [[12, 4], [15, 6], [18, 7], [21, 8], [25, 9], [30, 11], [30, 11], [35, 13], [35, 13]],
  n6: [[16, 8], [19, 10], [23, 12], [28, 15], [33, 17], [39, 20], [39, 20], [45, 23], [45, 23]],
  p6: [[20, 12], [24, 15], [29, 18], [35, 22], [42, 26], [51, 32], [51, 32], [59, 37], [59, 37]],
  r6: [[23, 15], [28, 19], [34, 23], [41, 28], [50, 34], [60, 41], [62, 43], [73, 51], [76, 54]],
  s6: [[27, 19], [32, 23], [39, 28], [48, 35], [59, 43], [72, 53], [78, 59], [93, 71], [101, 79]],
};
export const MIL_SINIF = Object.keys(MIL);
export const DMIN = 3, DMAX = 120;
// mil: { es, ei } mm ya da null (tablo dışı)
export function milSapma(sinif, d) {
  const t = MIL[sinif];
  if (!t || !(d > DMIN) || d > DMAX) return null;
  const i = UST.findIndex((u) => d <= u);
  return { es: t[i][0] / 1000, ei: t[i][1] / 1000 };
}
export const MIL_SEC = [['f7', 'f7 — rahat dönen'], ['g6', 'g6 — kayar, hassas'], ['h6', 'h6 — kaydırarak takılır'], ['js6', 'js6 — geçiş, hafif'], ['k6', 'k6 — geçiş (rulman iç bilezik)'], ['m6', 'm6 — geçiş, sıkıca'], ['n6', 'n6 — hafif sıkı'], ['p6', 'p6 — sıkı (preste)'], ['r6', 'r6 — sıkı, tork taşır'], ['s6', 's6 — çok sıkı (sıcak geçirme)'], ['elle', 'Elle sapma gir']];
export const DELIK_SEC = [['H6', 'H6'], ['H7', 'H7 (en yaygın)'], ['H8', 'H8'], ['elle', 'Elle sapma gir']];

const sayi = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const sinirla = (v, a, b, d) => { const n = sayi(v, d); return Math.min(b, Math.max(a, n)); };
const durumYeni = (o = {}) => ({ ad: String(o.ad || 'Çalışma').slice(0, 40), Td: sinirla(o.Td, -200, 1000, 20), Tm: sinirla(o.Tm, -200, 1000, 20) });
export function gecmeSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  const mal = (v) => (v === 'ozel' || MALZ[v] ? v : 'celik');
  const d = Array.isArray(x.durumlar) ? x.durumlar.slice(0, 6).map(durumYeni) : [];
  return {
    ad: String(x.ad || '').slice(0, 60),
    D: sinirla(x.D, 0, 10000, 40),
    delik: DELIK_SEC.some(([k]) => k === x.delik) ? x.delik : 'H7',
    mil: MIL_SEC.some(([k]) => k === x.mil) ? x.mil : 'k6',
    ES: sayi(x.ES, 25), EI: sayi(x.EI, 0), es: sayi(x.es, 18), ei: sayi(x.ei, 2),     // elle (µm)
    mDelik: mal(x.mDelik), mMil: mal(x.mMil),
    aDelik: sinirla(x.aDelik, 0, 300, 12), aMil: sinirla(x.aMil, 0, 300, 12),     // elle α (×10⁻⁶ 1/°C)
    durumlar: d.length ? d : [durumYeni({ ad: 'Soğuk ilk çalıştırma', Td: 5, Tm: 5 }), durumYeni({ ad: 'Sıcak çalışma', Td: 60, Tm: 80 })],
  };
}
export const durumEkle = durumYeni;
export const GECME_ORNEK = () => gecmeSanitize({
  ad: 'Alüminyum kasnak — çelik mil', D: 40, delik: 'H7', mil: 'p6', mDelik: 'al6061', mMil: 'celik',
  durumlar: [{ ad: 'Kışın soğuk depo', Td: -10, Tm: -10 }, { ad: 'Sıcak çalışma', Td: 90, Tm: 70 }],
});

const tf = (v, d = 1) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace(/,0+$/, '') : '—');
const um = (mm) => Math.round(mm * 1e4) / 10;     // mm → µm (0,1 µm)
// boşluk aralığı (µm) → geçme türü
export function tur(cmin, cmax) { return cmin >= 0 ? 'bosluklu' : cmax <= 0 ? 'siki' : 'gecis'; }
export const TUR_AD = { bosluklu: 'boşluklu', gecis: 'geçiş', siki: 'sıkı' };

export function gecmeHesap(G0) {
  const g = gecmeSanitize(G0), D = g.D;
  if (!(D > 0)) return { g, hata: 'Çapı gir' };
  let dl, ml;
  if (g.delik === 'elle') { if (!(g.ES > g.EI)) return { g, hata: 'Delik üst sapması alttan büyük olmalı' }; dl = { es: g.ES / 1000, ei: g.EI / 1000 }; }
  else if (D > 500 || !(dl = hSapma(g.delik, D))) return { g, hata: `${g.delik} delik toleransının tablo değeri yok (0–500 mm)` };
  if (g.mil === 'elle') { if (!(g.es > g.ei)) return { g, hata: 'Mil üst sapması alttan büyük olmalı' }; ml = { es: g.es / 1000, ei: g.ei / 1000 }; }
  else if (!(ml = milSapma(g.mil, D))) return { g, hata: `Mil tablosu ${DMIN}–${DMAX} mm arası çaplar için var; bu çapta sapmayı "Elle sapma gir" ile yaz` };
  const md = g.mDelik === 'ozel' ? { ad: 'Delik malzemesi', alpha: g.aDelik * 1e-6 } : MALZ[g.mDelik];
  const mm = g.mMil === 'ozel' ? { ad: 'Mil malzemesi', alpha: g.aMil * 1e-6 } : MALZ[g.mMil];
  // 20 °C boşluk (µm): en büyük = delik üst − mil alt, en küçük = delik alt − mil üst (negatif = sıkılık)
  const c0 = { min: um(dl.ei - ml.es), max: um(dl.es - ml.ei) };
  const tur0 = tur(c0.min, c0.max);
  const K = [], ok = (gecti, duzey, metin) => K.push({ ok: gecti, duzey, metin });
  const D_ = g.durumlar.map((s) => {
    const delta = D * (md.alpha * (s.Td - 20) - mm.alpha * (s.Tm - 20)) * 1000;   // µm
    const min = c0.min + delta, max = c0.max + delta;
    return { ...s, delta, min, max, tur: tur(min, max) };
  });
  const ad = g.ad ? g.ad + ': ' : '';
  ok(true, 'bilgi', `${ad}20 °C'de Ø${tf(D, 2)} ${g.delik === 'elle' ? 'delik' : g.delik}/${g.mil === 'elle' ? 'mil' : g.mil} ${TUR_AD[tur0]} geçme: ${aralikMetni(c0.min, c0.max)}.`);
  for (const s of D_) {
    const ne = `"${s.ad}" (delik ${tf(s.Td, 0)} °C, mil ${tf(s.Tm, 0)} °C)`;
    if (Math.abs(s.delta) < 0.05) { ok(true, 'bilgi', `${ne}: genleşme farkı yok sayılacak kadar küçük, geçme değişmez.`); continue; }
    const yon = s.delta > 0 ? `boşluk ${tf(s.delta, 1)} µm büyür` : `boşluk ${tf(-s.delta, 1)} µm küçülür`;
    if (tur0 === 'bosluklu') {
      if (s.max <= 0) ok(false, 'hata', `${ne}: ${yon}, boşluk tamamen kapanır ve parçalar sıkışır (${aralikMetni(s.min, s.max)}). Dönen ya da kayan bağlantı kilitlenir.`);
      else if (s.min < 0) ok(false, 'uyari', `${ne}: ${yon}; toleransın sıkı ucundaki parçalarda boşluk kapanır (${aralikMetni(s.min, s.max)}). Kayan/dönen bağlantıda sıkışma riski.`);
      else if (c0.max > 0 && s.max > 2 * c0.max) ok(false, 'uyari', `${ne}: ${yon}; boşluk 20 °C'dekinin iki katını aşar (${aralikMetni(s.min, s.max)}). Salgı, vuruntu ve aşınma artabilir.`);
      else ok(true, 'ok', `${ne}: ${yon}, geçme yine boşluklu (${aralikMetni(s.min, s.max)}).`);
    } else if (tur0 === 'siki') {
      const kalan = s.max < 0 ? -s.max / -c0.max : 0;     // en az sıkılığın oranı (tutma oranı, yaklaşık)
      if (s.min >= 0) ok(false, 'hata', `${ne}: ${yon}, sıkılık tamamen kaybolur (${aralikMetni(s.min, s.max)}). Parça mil üzerinde boşalır, dönerse kayar.`);
      else if (s.max > 0) ok(false, 'hata', `${ne}: ${yon}; toleransın gevşek ucundaki parçalarda sıkılık kaybolur (${aralikMetni(s.min, s.max)}). Kama ya da sıkıştırma ile emniyete al veya daha sıkı mil sınıfı seç.`);
      else if (s.delta > 0 && kalan < 0.5) ok(false, 'uyari', `${ne}: ${yon}; en gevşek durumda sıkılık 20 °C'dekinin %${tf(kalan * 100, 0)}'ine iner, tutma gücü de yaklaşık o kadar düşer (${aralikMetni(s.min, s.max)}).`);
      else if (s.delta < 0) ok(false, 'uyari', `${ne}: ${yon}, geçme daha da sıkılaşır (${aralikMetni(s.min, s.max)}). Göbekte gerilme artar; ince cidarlı ya da kırılgan göbekte (döküm, plastik) çatlama kontrol edilmeli.`);
      else ok(true, 'ok', `${ne}: ${yon}, geçme yine sıkı (${aralikMetni(s.min, s.max)}); tutma gücü en kötü durumda yaklaşık %${tf(kalan * 100, 0)}.`);
    } else {
      const t = s.tur;
      if (t === 'siki' && s.delta < 0) ok(false, 'uyari', `${ne}: ${yon}, geçiş geçmesi tamamen sıkıya döner (${aralikMetni(s.min, s.max)}). Sökülmesi gereken parçada (rulman, dişli) sökmek zorlaşır.`);
      else if (t === 'bosluklu' && s.delta > 0) ok(false, 'uyari', `${ne}: ${yon}, geçiş geçmesi tamamen boşluklu olur (${aralikMetni(s.min, s.max)}). Rulman iç bileziği gibi dönen yükte mil üzerinde sürünür (kayar).`);
      else ok(true, 'ok', `${ne}: ${yon} (${aralikMetni(s.min, s.max)}).`);
    }
  }
  // sıcaklık sınırları
  for (const s of D_) for (const [m, T, kim] of [[md, s.Td, 'Delik'], [mm, s.Tm, 'Mil']]) {
    if (m.Tmax != null && T > m.Tmax) ok(false, 'uyari', `"${s.ad}": ${kim} malzemesi (${m.ad}) ${tf(T, 0)} °C'de; yük taşımada önerilen üst sıcaklık ${m.Tmax} °C.`);
    if (m.Tmin != null && T < m.Tmin) ok(false, 'uyari', `"${s.ad}": ${kim} malzemesi (${m.ad}) ${tf(T, 0)} °C'de; ${m.Tmin} °C altında kırılganlaşabilir.`);
  }
  if (md.plastik || mm.plastik) ok(true, 'uyari', 'Plastik parçada sıkı geçme zamanla sürünme (creep) ile gevşer; sıcakta bu hızlanır. Hesap ilk takıldığı anı gösterir.');
  // ikisi birlikte aynı sıcaklığa gelirse geçme hangi sıcaklıkta değişir
  const fark = (md.alpha - mm.alpha) * D * 1000;   // µm/°C
  let kritik = null;
  if (Math.abs(fark) > 1e-9) {
    if (tur0 === 'bosluklu' && fark < 0) kritik = { T: 20 - c0.min / fark, ne: 'boşluk kapanmaya başlar' };
    else if (tur0 === 'siki' && fark > 0) kritik = { T: 20 - c0.max / fark, ne: 'sıkılık kaybolmaya başlar' };
    else if (tur0 === 'gecis') kritik = fark > 0 ? { T: 20 - c0.min / fark, ne: 'geçme tamamen boşluklu olur' } : { T: 20 - c0.max / fark, ne: 'geçme tamamen sıkı olur' };
  }
  if (kritik && Number.isFinite(kritik.T)) ok(true, 'bilgi', `İki parça birlikte ${tf(kritik.T, 0)} °C'ye gelirse ${kritik.ne} (${fark > 0 ? 'delik' : 'mil'} daha çok genleşiyor).`);
  else if (Math.abs(fark) <= 1e-9) ok(true, 'bilgi', 'İki parça aynı malzemeden (aynı α): birlikte ısınırsa geçme değişmez, yalnız aralarındaki sıcaklık farkı önemlidir.');
  // sıcak geçirme: sıkılığın sıfırlanması için göbeğin ısıtılacağı fark (mil 20 °C)
  let isit = null;
  if (c0.min < 0 && md.alpha > 0) {
    isit = { dT: -c0.min / (md.alpha * D * 1000) };
    isit.T = 20 + isit.dT;
    ok(true, 'bilgi', `Montaj: preste zorlamamak için göbeği en az ${tf(isit.T, 0)} °C'ye ısıt (mil 20 °C'de; en sıkı parçada sıkılığı sıfırlar). Kolay geçmesi için biraz daha fazla ısıtılır.${md.Tmax != null && isit.T > md.Tmax ? ` Bu sıcaklık ${md.ad} için önerilen ${md.Tmax} °C'yi aşıyor: mili soğutmayı ya da pres geçirmeyi düşün.` : ''}`);
  }
  const uygun = !K.some((c) => !c.ok && c.duzey === 'hata');
  return { g, D, dl, ml, md, mm, c0, tur0, durumlar: D_, kritik, isit, fark, kontroller: K, uygun };
}
export function aralikMetni(min, max) {
  const p = (v) => (v >= 0 ? `${tf(v, 1)} µm boşluk` : `${tf(-v, 1)} µm sıkılık`);
  return `en gevşek ${p(max)}, en sıkı ${p(min)}`;
}

export function gecmeRapor(r, proje = '') {
  const sg = (v) => (v > 0 ? '+' : '') + tf(v * 1000, 1);
  const g = r.g, L = ['SICAKTA GEÇME KONTROLÜ', proje ? 'Proje: ' + proje : '', g.ad ? 'Bağlantı: ' + g.ad : '', ''];
  L.push('GİRDİLER', `  Nominal çap Ø${tf(r.D, 2)} mm`, `  Delik ${g.delik === 'elle' ? 'elle' : g.delik}: ${sg(r.dl.es)} / ${sg(r.dl.ei)} µm — ${r.md.ad}, α = ${tf(r.md.alpha * 1e6, 1)}·10⁻⁶ 1/°C`,
    `  Mil ${g.mil === 'elle' ? 'elle' : g.mil}: ${sg(r.ml.es)} / ${sg(r.ml.ei)} µm — ${r.mm.ad}, α = ${tf(r.mm.alpha * 1e6, 1)}·10⁻⁶ 1/°C`, '');
  L.push('SONUÇ', `  20 °C: ${TUR_AD[r.tur0]} geçme — ${aralikMetni(r.c0.min, r.c0.max)}`);
  for (const s of r.durumlar) L.push(`  ${s.ad} (delik ${tf(s.Td, 0)} °C, mil ${tf(s.Tm, 0)} °C): Δ ${s.delta >= 0 ? '+' : ''}${tf(s.delta, 1)} µm → ${TUR_AD[s.tur]} — ${aralikMetni(s.min, s.max)}`);
  L.push('', 'KONTROLLER', ...r.kontroller.map((c) => `  ${c.ok ? (c.duzey === 'bilgi' ? 'i' : '✓') : c.duzey === 'hata' ? '✗' : '!'} ${c.metin}`));
  L.push('', 'YÖNTEM', '  Ölçüler 20 °C referans sıcaklığındadır (ISO 1). Çalışma sıcaklığında çap değişimi D·α·(T−20); boşluk değişimi Δ = D·(α_delik·(T_delik−20) − α_mil·(T_mil−20)).',
    '  Delik: ISO 286-1 H sınıfı (IT tablosu). Mil: ISO 286-2 sapma tablosu (3–120 mm). Sıkı geçmede tutma gücü doğrusal-elastik kabulle sıkılıkla orantılı alınmıştır (yaklaşık).',
    '  Isıl genleşme katsayıları oda sıcaklığı tipik değerleridir; kesin malzeme için üretici verisi kullanılmalıdır.');
  return L.filter((x, i) => x !== '' || L[i - 1] !== '');
}
