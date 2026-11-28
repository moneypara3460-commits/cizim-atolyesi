// Mekatronik Mühendisliği — tolerans zinciri (ölçü zinciri, stack-up). Saf hesap (tests/meka-tolerans.test.mjs).
//
// Zincirdeki her halka: nominal ölçü N, üst sapma u, alt sapma l (u ≥ l), yön s = +1 (kapanan ölçüyü büyütür) ya da −1 (küçültür).
// Kapanan ölçü (ör. montaj boşluğu): nominal Σ s·N; en kötü durum en büyük = Σ (s > 0 ? N + u : −(N + l)), en küçük = Σ (s > 0 ? N + l : −(N + u)).
// İstatistiksel (RSS): her halka ortası N + (u + l)/2 olan normal dağılım, yarı tolerans T = (u − l)/2 = 3σ kabul edilir;
//   ortalama μ = Σ s·(N + (u + l)/2), σ = √Σ (T/3)². Istenen sınır dışına düşme olasılığı Φ((alt − μ)/σ) + 1 − Φ((üst − μ)/σ).
// Katkı payı T²/ΣT²: hangi toleransı daraltmanın en çok işe yarayacağını gösterir.
// Sınıftan sapma: ISO 2768-1 genel tolerans (±) ve ISO 286-1 IT derecesi (simetrik ±IT/2) — teknik.js tabloları.
import { genelTol, itDeger } from '../teknik.js?v=20261119f';

const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const SINIFLAR = [['elle', 'Elle (üst / alt sapma)'], ['f', 'ISO 2768 ince (f)'], ['m', 'ISO 2768 orta (m)'], ['c', 'ISO 2768 kaba (c)'], ['IT6', 'IT6 (±)'], ['IT7', 'IT7 (±)'], ['IT8', 'IT8 (±)'], ['IT9', 'IT9 (±)'], ['IT10', 'IT10 (±)'], ['IT11', 'IT11 (±)']];
const SINIF_K = new Set(SINIFLAR.map((x) => x[0]));
export const halkaYeni = (o = {}) => ({ ad: 'Halka', N: 10, u: 0.1, l: -0.1, s: -1, sinif: 'elle', ...o });
export const TOL_DEFAULTS = { halkalar: [], alt: 0, ust: 0 };
// "Mil üzerinde dizilen parçalar" şablonu (temsilî): gövde iç boyu içinde rulman + burç + dişli göbeği + segman; kapanan ölçü eksenel boşluk
export const TOL_ORNEK = () => ({
  halkalar: [
    halkaYeni({ ad: 'Gövde iç boyu', N: 62, u: 0.1, l: 0, s: 1 }),
    halkaYeni({ ad: 'Rulman genişliği', N: 15, u: 0, l: -0.12, s: -1 }),
    halkaYeni({ ad: 'Ara burç', N: 20, u: 0.05, l: -0.05, s: -1, sinif: 'elle' }),
    halkaYeni({ ad: 'Dişli göbeği', N: 24, s: -1, sinif: 'm' }),
    halkaYeni({ ad: 'Segman kalınlığı', N: 1.5, u: 0, l: -0.06, s: -1 }),
  ],
  alt: 0.2, ust: 2,
});
export function halkaSapma(h) {
  if (h.sinif === 'elle') return { u: h.u, l: h.l };
  if (/^IT\d+$/.test(h.sinif)) { const it = itDeger(+h.sinif.slice(2), Math.abs(h.N)); return it == null ? null : { u: it / 2000, l: -it / 2000 }; }
  const g = genelTol(h.sinif, Math.abs(h.N)); return g == null ? null : { u: g, l: -g };
}
export function tolSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  const halkalar = (Array.isArray(x.halkalar) ? x.halkalar : []).slice(0, 40).map((h) => {
    const y = h && typeof h === 'object' ? h : {}, d = halkaYeni();
    return { ad: typeof y.ad === 'string' ? y.ad.slice(0, 60) : d.ad, N: num(y.N, d.N), u: num(y.u, d.u), l: num(y.l, d.l), s: y.s === 1 ? 1 : -1, sinif: SINIF_K.has(y.sinif) ? y.sinif : 'elle' };
  });
  return { halkalar, alt: num(x.alt, 0), ust: num(x.ust, 0) };
}
// standart normal birikimli dağılım (Abramowitz–Stegun 7.1.26, hata < 1,5·10⁻⁷)
export function Phi(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

export function tolHesap(g0) {
  const g = tolSanitize(g0);
  if (!g.halkalar.length) return { g, hata: 'Zincire en az bir halka ekle' };
  const H = [];
  for (const [i, h] of g.halkalar.entries()) {
    const sp = halkaSapma(h);
    if (!sp) return { g, hata: `${i + 1}. halka (${h.ad}): bu ölçü için seçilen tolerans sınıfının tablo değeri yok` };
    if (!(sp.u >= sp.l)) return { g, hata: `${i + 1}. halka (${h.ad}): üst sapma alt sapmadan küçük olamaz` };
    H.push({ ...h, ...sp, T: (sp.u - sp.l) / 2, orta: h.N + (sp.u + sp.l) / 2 });
  }
  let nom = 0, wcMax = 0, wcMin = 0, mu = 0, var_ = 0, Tsum = 0;
  for (const h of H) {
    nom += h.s * h.N; mu += h.s * h.orta; Tsum += h.T; var_ += (h.T / 3) ** 2;
    if (h.s > 0) { wcMax += h.N + h.u; wcMin += h.N + h.l; } else { wcMax -= h.N + h.l; wcMin -= h.N + h.u; }
  }
  const sigma = Math.sqrt(var_), T2 = H.reduce((a, h) => a + h.T * h.T, 0);
  for (const h of H) h.pay = T2 > 0 ? h.T * h.T / T2 : 0;
  const istek = g.ust > g.alt, K = [], ok = (bb, duzey, metin) => K.push({ ok: bb, duzey, metin });
  let red = null, kWC = null;
  if (istek) {
    red = sigma > 0 ? Phi((g.alt - mu) / sigma) + 1 - Phi((g.ust - mu) / sigma) : (mu < g.alt || mu > g.ust ? 1 : 0);
    const wcOk = wcMin >= g.alt - 1e-12 && wcMax <= g.ust + 1e-12;
    ok(wcOk, 'bilgi', wcOk ? `En kötü durumda bile kapanan ölçü ${tf(wcMin, 3)}–${tf(wcMax, 3)} mm, istenen ${tf(g.alt, 3)}–${tf(g.ust, 3)} mm içinde: her parça tolerans içindeyse montaj her zaman olur.` : `En kötü durumda kapanan ölçü ${tf(wcMin, 3)}–${tf(wcMax, 3)} mm, istenen ${tf(g.alt, 3)}–${tf(g.ust, 3)} mm aralığından taşabiliyor (bütün parçalar aynı anda sınırda olursa).`);
    const pp = red * 1e6, ppY = pp < 1 ? "milyonda 1'den az" : `milyonda ${tf(pp, 0)}`;
    ok(red <= 0.0027, red > 0.05 ? 'hata' : 'uyari', red <= 0.0027 ? `İstatistiksel olarak montajların neredeyse hepsi istenen aralıkta (${ppY} hatalı).` : `İstatistiksel olarak montajların %${tf(red * 100, 2)}'i istenen aralığın dışında kalır (${ppY}). En çok katkı veren toleransı daralt.`);
    const yari = (g.ust - g.alt) / 2, kay = (g.ust + g.alt) / 2 - (wcMax + wcMin) / 2;
    kWC = Tsum > 0 ? yari / Tsum : null;
    if (!wcOk) {
      if (Tsum <= yari + 1e-12) ok(true, 'bilgi', `Toleranslar yeterince dar (toplam ±${tf(Tsum, 3)} mm, izin ±${tf(yari, 3)} mm) ama zincir ortadan kaymış: kapanan ölçüyü ${tf(Math.abs(kay), 3)} mm ${kay > 0 ? 'büyütecek' : 'küçültecek'} şekilde bir nominal ölçüyü değiştir.`);
      else ok(true, 'bilgi', `Toleransların toplamı ±${tf(Tsum, 3)} mm, istenen aralık ±${tf(yari, 3)} mm: en kötü durumda tutması için toleranslar ortalama ${tf(kWC, 2)} katına inmeli${Math.abs(kay) > 1e-6 ? ` ve zincir ${tf(kay, 3)} mm kaydırılmalı` : ''}.`);
    }
  }
  const enc = H.reduce((a, h) => (h.pay > a.pay ? h : a), H[0]);
  ok(true, 'bilgi', `En çok etki eden: ${enc.ad} (değişimin %${tf(enc.pay * 100, 0)}'i). Önce onu daralt.`);
  const res = { g, H, nom, wcMin, wcMax, mu, sigma, rssMin: mu - 3 * sigma, rssMax: mu + 3 * sigma, red, kWC, kontroller: K };
  res.uygun = K.every((q) => q.ok || q.duzey !== 'hata');
  return res;
}
export function tolRapor(r, ad = '') {
  const g = r.g, f = (v, d = 3) => v.toFixed(d), L = ['ÇİZİM ATÖLYESİ — TOLERANS ZİNCİRİ RAPORU', ad, ''];
  L.push('HALKALAR (yön: + kapanan ölçüyü büyütür, − küçültür)');
  r.H.forEach((h, i) => L.push(`  ${i + 1}. ${h.ad}: ${h.s > 0 ? '+' : '−'} ${f(h.N)} mm  üst ${h.u >= 0 ? '+' : ''}${f(h.u)} / alt ${h.l >= 0 ? '+' : ''}${f(h.l)}${h.sinif !== 'elle' ? ' (' + h.sinif + ')' : ''} · katkı %${f(h.pay * 100, 1)}`));
  L.push('', 'SONUÇLAR', `  Kapanan ölçü nominal ${f(r.nom)} mm`, `  En kötü durum: ${f(r.wcMin)} … ${f(r.wcMax)} mm`,
    `  İstatistiksel (±3σ): ${f(r.rssMin)} … ${f(r.rssMax)} mm (ortalama ${f(r.mu)}, σ ${f(r.sigma, 4)})`);
  if (g.ust > g.alt) L.push(`  İstenen aralık ${f(g.alt)} … ${f(g.ust)} mm · dışarıda kalma olasılığı %${f(r.red * 100, 4)}`);
  L.push('', 'KONTROLLER', ...r.kontroller.map((c) => '  ' + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : c.duzey === 'hata' ? '✗ ' : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  Doğrusal ölçü zinciri: en kötü durum (aritmetik) ve kök kareler toplamı (RSS, her tolerans ±3σ normal dağılım, ortalanmış üretim).',
    '  ISO 2768-1 ve ISO 286-1 tablo değerleri. Gerçek üretimde dağılım ortalanmamış olabilir; kritik zincirde ölçüm verisiyle doğrula.');
  return L;
}
