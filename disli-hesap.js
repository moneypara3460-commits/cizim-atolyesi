// Dişli atölye hesapları (saf JS, tests/disli-hesap.test.mjs):
//  - Kırık / bilinmeyen dişliden modülü bulma: sayılan diş + ölçülen dış çap (ya da diş dibi çapı, ya da eksen mesafesi).
//    Standart modüle (ISO 54) ve inç dişliye (diametral pitch) yakınlık, profil kaydırma ve aşınma yorumu.
//  - Güç aktarımı: motor torku, çıkış devri ve torku, çevre hızı, teğetsel kuvvet, eksen mesafesi, kavrama oranı,
//    Lewis diş dibi eğilme gerilmesi (Barth hız katsayısıyla) ve akmaya göre yaklaşık güvenlik.
// Hepsi 20° basınç açılı, standart diş başı (m) ve diş dibi (1,25·m) düz dişliler içindir. Sonuçlar ön boyutlandırmadır;
// kesin dayanım için ISO 6336 / AGMA hesabı gerekir.

// ISO 54 standart modüller (mm): 1. seri öncelikli, 2. seri ikinci tercih
export const MODUL_1 = [0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
export const MODUL_2 = [0.7, 0.9, 1.125, 1.375, 1.75, 2.25, 2.75, 3.5, 4.5, 5.5, 7, 9, 11, 14, 18, 22, 28, 36, 45];
// yaygın inç dişliler (diametral pitch, diş / inç)
export const DP_STD = [2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64];
// Lewis form katsayısı Y (20° tam diş, yük diş ucunda) — Shigley, Mechanical Engineering Design, Tablo 14-2
const LEWIS = [[12, 0.245], [13, 0.261], [14, 0.277], [15, 0.290], [16, 0.296], [17, 0.303], [18, 0.309], [19, 0.314], [20, 0.322], [21, 0.328], [22, 0.331], [24, 0.337], [26, 0.346], [28, 0.353], [30, 0.359], [34, 0.371], [38, 0.384], [43, 0.397], [50, 0.409], [60, 0.422], [75, 0.435], [100, 0.447], [150, 0.460], [300, 0.472], [400, 0.480]];

const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const yuv = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const tr = (v) => String(v).replace('.', ',');   // notlarda Türkçe ondalık virgül

export function lewisY(z) {
  if (!(z >= 12)) return LEWIS[0][1];
  if (z >= 400) return 0.480;
  for (let i = 1; i < LEWIS.length; i++) {
    const [z1, y1] = LEWIS[i];
    if (z <= z1) { const [z0, y0] = LEWIS[i - 1]; return y0 + (y1 - y0) * (z - z0) / (z1 - z0); }
  }
  return 0.480;
}

// en yakın standart modül: { m, seri, fark (%) }
export function standartModul(m) {
  let best = null;
  for (const [liste, seri] of [[MODUL_1, 1], [MODUL_2, 2]]) for (const s of liste) {
    const f = Math.abs(s - m) / s;
    // 1. seri, 2. seriye göre biraz öncelikli
    const puan = f + (seri === 2 ? 0.004 : 0);
    if (!best || puan < best.puan) best = { m: s, seri, fark: f * 100, puan };
  }
  return { m: best.m, seri: best.seri, fark: yuv(best.fark, 2) };
}

// Kırık dişliden modül: { z, da?, df?, a?, z2? } → { ok, kaynak, mHam, std, dp, kaydirma, notlar[], hata }
export function moduldenBul(g) {
  const z = Math.round(num(g.z)), da = num(g.da), df = num(g.df), a = num(g.a), z2 = Math.round(num(g.z2));
  if (!(z >= 6 && z <= 400)) return { ok: false, hata: 'Diş sayısını gir (6–400). Kırık dişte sağlam dişleri say, kırık bölgedekileri boşluk aralığından tamamla.' };
  let mHam, kaynak;
  if (da > 0) { mHam = da / (z + 2); kaynak = 'dış çap'; }
  else if (df > 0 && z > 3) { mHam = df / (z - 2.5); kaynak = 'diş dibi çapı'; }
  else if (a > 0 && z2 >= 6) { mHam = 2 * a / (z + z2); kaynak = 'eksen mesafesi'; }
  else return { ok: false, hata: 'Dış çapı (ya da diş dibi çapını, ya da eş dişliyle eksen mesafesini) gir.' };
  if (!(mHam > 0.1 && mHam < 80)) return { ok: false, hata: 'Bu ölçülerle modül ' + tr(yuv(mHam, 3)) + ' çıkıyor; ölçüyü ve diş sayısını kontrol et.' };
  const std = standartModul(mHam), notlar = [];
  // inç dişli (DP): m = 25,4 / DP
  const dpHam = 25.4 / mHam;
  let dp = null;
  for (const d of DP_STD) { const f = Math.abs(d - dpHam) / d; if (!dp || f < dp.farkOran) dp = { dp: d, m: yuv(25.4 / d, 4), farkOran: f }; }
  const dpFark = dp.farkOran * 100;
  dp = { dp: dp.dp, m: dp.m, fark: yuv(dpFark, 2) };
  let oneri = { m: std.m, tur: 'metrik' };
  if (dpFark + 0.5 < std.fark && dpFark < 1.5) { oneri = { m: dp.m, tur: 'inç', dp: dp.dp }; notlar.push('Ölçü inç dişliye (DP ' + dp.dp + ') metrik modülden daha yakın: dişli ithal / eski bir makineden olabilir.'); }
  // ölçü sapması: profil kaydırma ya da aşınma (yalnız dış çapla)
  let kaydirma = null;
  if (kaynak === 'dış çap') {
    const fark = da - oneri.m * (z + 2);
    kaydirma = yuv(fark / (2 * oneri.m), 2);
    if (Math.abs(kaydirma) >= 0.1) {
      if (fark < 0) notlar.push('Dış çap standarttan ' + tr(yuv(-fark, 2)) + ' mm küçük: dişler aşınmış ya da eksi profil kaydırmalı (x ≈ ' + tr(kaydirma) + ') olabilir. Mümkünse sağlam bir dişin üstünden ölç.');
      else notlar.push('Dış çap standarttan ' + tr(yuv(fark, 2)) + ' mm büyük: artı profil kaydırmalı (x ≈ +' + tr(kaydirma) + ') olabilir. Eş dişliyle eksen mesafesini de ölçüp doğrula.');
    }
  }
  if (std.fark > 3 && dpFark > 3) notlar.push('Hiçbir standart modüle tam oturmuyor (en yakın m ' + tr(std.m) + ', %' + tr(std.fark) + ' fark). Ölçüyü tekrarla; özel üretim ya da helis dişli olabilir.');
  if (z < 17) notlar.push(z + ' diş: standart dişlide alttan kesilme sınırının altında; orijinali profil kaydırmalı olabilir.');
  return { ok: true, kaynak, z, mHam: yuv(mHam, 4), std, dp, oneri, kaydirma, notlar, da: yuv(oneri.m * (z + 2), 3), d: yuv(oneri.m * z, 3), df: yuv(oneri.m * (z - 2.5), 3) };
}

// Kavrama oranı (standart düz dişli çifti, dış temas)
export function kavramaOrani(m, z1, z2, alpha = 20) {
  const al = alpha * Math.PI / 180;
  const r1 = m * z1 / 2, r2 = m * z2 / 2, ra1 = r1 + m, ra2 = r2 + m, rb1 = r1 * Math.cos(al), rb2 = r2 * Math.cos(al), a = r1 + r2;
  return (Math.sqrt(ra1 * ra1 - rb1 * rb1) + Math.sqrt(ra2 * ra2 - rb2 * rb2) - a * Math.sin(al)) / (Math.PI * m * Math.cos(al));
}

// Güç aktarımı: { m, z1, z2, n1 (dev/dk), P (kW), b (diş genişliği mm), sy (malzeme akma MPa), eta (kademe verimi) }
export function aktarim(g) {
  const m = num(g.m), z1 = Math.round(num(g.z1)), z2 = Math.round(num(g.z2)), n1 = num(g.n1), P = num(g.P), b = num(g.b), sy = num(g.sy);
  const eta = num(g.eta) > 0 && num(g.eta) <= 1 ? num(g.eta) : 0.98;
  if (!(m > 0 && z1 >= 6 && z2 >= 6)) return { ok: false, hata: 'Modül ve iki dişlinin diş sayısı gerekli.' };
  const i = z2 / z1, a = m * (z1 + z2) / 2, eps = kavramaOrani(m, z1, z2), d1 = m * z1;
  const out = { ok: true, i: yuv(i, 3), a: yuv(a, 3), eps: yuv(eps, 2), notlar: [] };
  if (eps < 1.2) out.notlar.push('Kavrama oranı ' + tr(yuv(eps, 2)) + ': 1,2\'nin altında, dişli sarsıntılı ve gürültülü çalışır. Diş sayılarını artır.');
  if (n1 > 0) { out.n2 = yuv(n1 / i, 1); out.v = yuv(Math.PI * d1 * n1 / 60000, 2); }
  if (n1 > 0 && P > 0) {
    const T1 = 9550 * P / n1, Ft = 2000 * T1 / d1;
    Object.assign(out, { T1: yuv(T1, 2), T2: yuv(T1 * i * eta, 2), Ft: yuv(Ft, 0), eta });
    if (b > 0) {
      const Y = lewisY(z1), Kv = (6.1 + out.v) / 6.1, sigma = Kv * Ft / (b * m * Y);
      Object.assign(out, { Y: yuv(Y, 3), Kv: yuv(Kv, 2), sigma: yuv(sigma, 1) });
      if (sy > 0) {
        out.guvenlik = yuv(sy / sigma, 2);
        if (out.guvenlik < 1) out.notlar.push('Diş dibi gerilmesi malzemenin akma sınırını aşıyor: diş kırılır. Modülü ya da diş genişliğini büyüt, daha sağlam malzeme seç.');
        else if (out.guvenlik < 2) out.notlar.push('Güvenlik ' + tr(out.guvenlik) + ': darbeli yükte ve uzun ömürde yetersiz kalabilir; 2\'nin üstü önerilir.');
      }
    }
    if (out.v > 10) out.notlar.push('Çevre hızı ' + tr(out.v) + ' m/s: düz dişlide yüksek; taşlanmış diş, iyi yağlama ya da helis dişli düşün.');
  }
  return out;
}
