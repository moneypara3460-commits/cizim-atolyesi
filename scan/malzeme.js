// Malzeme tahmini: ölçülen yoğunluk (ağırlık / hacim) ve mıknatıs testi (telefon manyetometresi) birlikte değerlendirilir.
// Görüntüden "çelik mi alüminyum mu" güvenilir ayrılmaz; bu iki fiziksel ölçüm ayırır. Sonuç olasılık sırasıdır, kesin değildir.

// yoğunluk aralıkları g/cm³ (tipik); miknatis: 'evet' ferromanyetik, 'hayir' değil, 'zayif' kısmen (soğuk işlenmiş 304 vb.)
export const MALZEMELER = [
  { ad: 'Ahşap (kuru)', min: 0.35, max: 0.95, miknatis: 'hayir' },
  { ad: 'Plastik: PE / PP', min: 0.89, max: 0.97, miknatis: 'hayir' },
  { ad: 'Plastik: ABS / PS', min: 1.03, max: 1.08, miknatis: 'hayir' },
  { ad: 'Plastik: naylon (PA)', min: 1.12, max: 1.16, miknatis: 'hayir' },
  { ad: 'Plastik: PVC / POM (delrin)', min: 1.35, max: 1.43, miknatis: 'hayir' },
  { ad: 'Magnezyum alaşımı', min: 1.74, max: 1.84, miknatis: 'hayir' },
  { ad: 'Alüminyum alaşımı', min: 2.6, max: 2.85, miknatis: 'hayir' },
  { ad: 'Titanyum alaşımı', min: 4.4, max: 4.6, miknatis: 'hayir' },
  { ad: 'Çinko döküm (zamak)', min: 6.6, max: 6.8, miknatis: 'hayir' },
  { ad: 'Dökme demir (pik)', min: 6.8, max: 7.35, miknatis: 'evet' },
  { ad: 'Çelik (karbon / alaşımlı)', min: 7.75, max: 7.9, miknatis: 'evet' },
  { ad: 'Paslanmaz çelik, ferritik/martenzitik (430, 420)', min: 7.6, max: 7.8, miknatis: 'evet' },
  { ad: 'Paslanmaz çelik, östenitik (304, 316)', min: 7.9, max: 8.03, miknatis: 'hayir' },   // soğuk işlenmişse zayıf manyetik olabilir
  { ad: 'Pirinç', min: 8.4, max: 8.75, miknatis: 'hayir' },
  { ad: 'Bronz', min: 8.7, max: 8.95, miknatis: 'hayir' },
  { ad: 'Bakır', min: 8.9, max: 8.96, miknatis: 'hayir' },
];

// Mıknatıs testi: iki ölçümün |B| farkı (µT). Yeryüzü alanı ~25–65 µT; telefonun içi de alan üretir, bu yüzden
// taban (parça uzakta) ölçülüp parça sensöre değdirilince fark alınır.
export function miknatisKarari(tabanUT, parcaUT, sapmaUT = 0.5) {
  const fark = Math.abs(parcaUT - tabanUT);
  const gurultu = Math.max(1, 3 * sapmaUT);
  if (fark >= Math.max(8, 2 * gurultu)) return { karar: 'evet', fark, metin: `Belirgin manyetik etki (${fark.toFixed(1)} µT): demir / çelik içeriyor.` };
  if (fark <= Math.max(2, gurultu)) return { karar: 'hayir', fark, metin: `Manyetik etki yok (${fark.toFixed(1)} µT): demir değil (alüminyum, pirinç, bakır, östenitik paslanmaz, ahşap, plastik…).` };
  return { karar: 'zayif', fark, metin: `Zayıf etki (${fark.toFixed(1)} µT): parçayı sensöre daha yakın tutup tekrarla; östenitik paslanmaz ya da küçük çelik parça olabilir.` };
}

// yoğunluk: g / cm³ ; hacimHata: hacmin göreli belirsizliği (ör. 0.05 = %5)
export function yogunluk(agirlikG, hacimCm3) {
  if (!(agirlikG > 0) || !(hacimCm3 > 0)) return null;
  return agirlikG / hacimCm3;
}

export function malzemeTahmin({ yogunluk: d = null, hacimHata = 0.05, miknatis = null } = {}) {
  const sonuc = MALZEMELER.map((m) => {
    let puan = 1, neden = [];
    if (d != null) {
      const tol = Math.max(0.03, d * hacimHata);
      const uzak = d < m.min ? m.min - d : d > m.max ? d - m.max : 0;
      const p = Math.exp(-0.5 * (uzak / tol) ** 2);
      puan *= p;
      neden.push(uzak === 0 ? `yoğunluk aralıkta (${m.min}–${m.max})` : `yoğunluk ${uzak.toFixed(2)} g/cm³ uzak (${m.min}–${m.max})`);
    }
    if (miknatis) {
      const k = miknatis.karar;
      const p = k === m.miknatis ? 1 : (k === 'zayif' || m.miknatis === 'zayif') ? 0.4 : 0.02;
      puan *= p;
      neden.push(m.miknatis === 'evet' ? 'manyetik olmalı' : m.miknatis === 'zayif' ? 'zayıf manyetik olabilir' : 'manyetik olmamalı');
    }
    return { ad: m.ad, puan, neden: neden.join(', ') };
  });
  const top = sonuc.reduce((a, b) => a + b.puan, 0) || 1;
  for (const s of sonuc) s.olasilik = s.puan / top;
  sonuc.sort((a, b) => b.puan - a.puan);
  return sonuc;
}
