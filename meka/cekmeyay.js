// Mekatronik Mühendisliği — silindirik helisel çekme yayı (makine kancalı, tam tur kanca). Saf hesap (tests/meka-cekmeyay.test.mjs).
//
// Shigley, Mechanical Engineering Design, bölüm 10-11 (çekme yayları):
//   C = D/d, aktif sarım N_a = N_b + G/E (kancaların katkısı), yay sabiti R = G·d⁴ / (8·D³·N_a).
//   Serbest boy (kanca içten kancaya, makine kancası): L₀ = (2C − 1 + N_b)·d.
//   Ön gerilme (sarılırken verilen) için kolay üretilen aralık (Shigley denk. 10-40, MPa):
//     τ_i ≈ 231 / e^(0,105·C) ± 6,9·(4 − (C − 3)/6,5); F_i = τ_i·π·d³ / (8·D).
//   Kuvvet F = F_i + R·(L − L₀). Gövde kayma gerilmesi τ = K_B·8·F·D / (π·d³), K_B = (4C + 2)/(4C − 3).
//   Kanca A (eğilme): σ_A = F·[(K)_A·16·D/(π·d³) + 4/(π·d²)], (K)_A = (4C₁² − C₁ − 1)/(4C₁(C₁ − 1)), C₁ = 2r₁/d ≈ C.
//   Kanca B (burulma): τ_B = (K)_B·8·F·D/(π·d³), (K)_B = (4C₂ − 1)/(4C₂ − 4), C₂ = 2r₂/d (r₂ kanca dönüş yarıçapı).
//   Statik sınırlar (Shigley tablo 10-7, R_m'nin yüzdesi): patentli / ıslah çelik tel gövde %45, kanca burulma %40, kanca eğilme %75;
//     paslanmaz tel gövde %35, kanca burulma %30, kanca eğilme %55.
//   Gövde yorulması: basma yayıyla aynı Zimmerli verisi ve Goodman (S_sa 241 / S_sm 379 MPa bilyesiz).
import { MALZEME, rmTel } from './yay.js?v=20261128a';

const PI = Math.PI;
const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
const SINIR = { dh: { govde: 0.45, kB: 0.40, kA: 0.75 }, ns: { govde: 0.35, kB: 0.30, kA: 0.55 }, ozel: { govde: 0.45, kB: 0.40, kA: 0.75 } };
export const CYAY_DEFAULTS = { d: 1.5, D: 12, Nb: 20, mat: 'dh', Rm: 2080, G: 81500, E: 206000, Fi: 0, L1: 60, L2: 75, r2: 0, dinamik: 'hayir', bilye: 'hayir' };
// "Ambalaj makinesi gerdirme kolu yayı" şablonu (temsilî)
export const CYAY_ORNEK = () => ({ ...CYAY_DEFAULTS, d: 1.5, D: 12, Nb: 20, L1: 60, L2: 75, Fi: 0, dinamik: 'evet' });
export function cyaySanitize(o) {
  const x = o && typeof o === 'object' ? o : {}, D = CYAY_DEFAULTS, out = {};
  for (const k of Object.keys(D)) out[k] = typeof D[k] === 'string' ? (typeof x[k] === 'string' ? x[k] : D[k]) : num(x[k], D[k]);
  if (!MALZEME[out.mat]) out.mat = 'dh';
  if (!['evet', 'hayir'].includes(out.dinamik)) out.dinamik = 'hayir';
  if (!['evet', 'hayir'].includes(out.bilye)) out.bilye = 'hayir';
  return out;
}
export function onGerilmeAraligi(d, D) {
  const C = D / d, orta = 231 / Math.exp(0.105 * C), pay = 6.9 * (4 - (C - 3) / 6.5), k = PI * d ** 3 / (8 * D);
  return { tauOrta: orta, tauMin: orta - pay, tauMax: orta + pay, Fmin: (orta - pay) * k, Forta: orta * k, Fmax: (orta + pay) * k };
}
export function cyayHesap(g0) {
  const g = cyaySanitize(g0), M = MALZEME[g.mat];
  if (!(g.d > 0 && g.D > g.d && g.Nb > 0)) return { g, hata: 'Tel çapı, sarım çapı ve gövde sarım sayısı sıfırdan büyük olmalı; sarım çapı tel çapından büyük olmalı' };
  const Rm = g.mat === 'ozel' ? g.Rm : rmTel(g.mat, g.d), G = g.mat === 'ozel' ? g.G : M.G, E = g.mat === 'ozel' ? g.E : M.E;
  if (!(Rm > 0 && G > 0 && E > G)) return { g, hata: 'Malzeme değerleri geçersiz (R_m, G > 0, E > G)' };
  const C = g.D / g.d, Na = g.Nb + G / E, R = G * g.d ** 4 / (8 * g.D ** 3 * Na), L0 = (2 * C - 1 + g.Nb) * g.d;
  if (!(g.L1 >= L0 - 1e-9 && g.L2 > g.L1)) return { g, hata: `Boylar: serbest boy ${tf(L0, 1)} mm; montaj boyu en az bu kadar, en uzun boy montaj boyundan büyük olmalı` };
  const ar = onGerilmeAraligi(g.d, g.D), Fi = g.Fi > 0 ? g.Fi : ar.Forta, otoFi = !(g.Fi > 0);
  const F1 = Fi + R * (g.L1 - L0), F2 = Fi + R * (g.L2 - L0);
  const KB = (4 * C + 2) / (4 * C - 3), t8 = 8 * g.D / (PI * g.d ** 3);
  const tau = (F) => KB * t8 * F;
  const C1 = C, KA = (4 * C1 * C1 - C1 - 1) / (4 * C1 * (C1 - 1)), sA = (F) => F * (KA * 16 * g.D / (PI * g.d ** 3) + 4 / (PI * g.d ** 2));
  const r2 = g.r2 > 0 ? g.r2 : 2 * g.d, C2 = 2 * r2 / g.d, KBh = C2 > 1 ? (4 * C2 - 1) / (4 * C2 - 4) : Infinity, tB = (F) => KBh * t8 * F;
  const S = SINIR[g.mat] || SINIR.dh, izG = S.govde * Rm, izB = S.kB * Rm, izA = S.kA * Rm;
  const t2 = tau(F2), sA2 = sA(F2), tB2 = tB(F2);
  const res = { g, Rm, G, E, C, Na, R, L0, Fi, otoFi, ar, F1, F2, KB, KA, KBh, C2, r2, tau2: t2, sA2, tB2, izG, izB, izA, nG: izG / t2, nA: izA / sA2, nB: izB / tB2 };
  const K = [], ok = (b, duzey, metin) => K.push({ ok: b, duzey, metin });
  ok(C >= 4 && C <= 12, 'uyari', C >= 4 && C <= 12 ? `Sarım oranı C = ${tf(C, 2)}.` : `Sarım oranı C = ${tf(C, 2)}: 4–12 arası önerilir (küçükse sarılması zor, büyükse yay dolaşır ve ön gerilme tutmaz).`);
  ok(t2 <= izG, 'hata', `Gövde gerilmesi ${tf(t2, 0)} MPa, izin verilen ${tf(izG, 0)} MPa (R_m'nin %${Math.round(S.govde * 100)}'i) — güvenlik ${tf(res.nG, 2)}` + (t2 <= izG ? '' : ': yay kalıcı uzar. Tel çapını büyüt ya da en uzun boyu kısalt.'));
  ok(sA2 <= izA, 'hata', `Kanca eğilme gerilmesi (A) ${tf(sA2, 0)} MPa, izin verilen ${tf(izA, 0)} MPa — güvenlik ${tf(res.nA, 2)}` + (sA2 <= izA ? '' : ': kanca açılır ya da kırılır.'));
  ok(tB2 <= izB, 'hata', `Kanca dönüş yerinde burulma (B) ${tf(tB2, 0)} MPa, izin verilen ${tf(izB, 0)} MPa — güvenlik ${tf(res.nB, 2)}` + (g.r2 > 0 ? '' : ' (kanca dönüş yarıçapı 2·d varsayıldı)') + (tB2 <= izB ? '' : ': kanca dönüşünü daha geniş yaptır.'));
  if (!otoFi) ok(Fi >= ar.Fmin - 1e-9 && Fi <= ar.Fmax + 1e-9, 'uyari', Fi >= ar.Fmin - 1e-9 && Fi <= ar.Fmax + 1e-9 ? `Ön gerilme ${tf(Fi, 1)} N kolay üretilen aralıkta (${tf(ar.Fmin, 1)}–${tf(ar.Fmax, 1)} N).` : `Ön gerilme ${tf(Fi, 1)} N kolay üretilen aralığın (${tf(ar.Fmin, 1)}–${tf(ar.Fmax, 1)} N) dışında: yay üreticisine sor.`);
  else ok(true, 'bilgi', `Ön gerilme girilmedi: kolay üretilen aralığın ortası ${tf(Fi, 1)} N alındı (${tf(ar.Fmin, 1)}–${tf(ar.Fmax, 1)} N). Üretilen yayda ölçülmeli.`);
  if (g.dinamik === 'evet') {
    const [Ssa, Ssm] = g.bilye === 'evet' ? [398, 534] : [241, 379], Ssu = 0.67 * Rm, Sse = Ssa / (1 - Ssm / Ssu);
    const ta = KB * t8 * (F2 - F1) / 2, tm = KB * t8 * (F2 + F1) / 2, nf = 1 / (ta / Sse + tm / Ssu);
    const taB = KBh * t8 * (F2 - F1) / 2, tmB = KBh * t8 * (F2 + F1) / 2, nfB = 1 / (taB / Sse + tmB / Ssu);
    Object.assign(res, { Sse, Ssu, ta, tm, nf, nfB });
    ok(nf >= 1.2, 'hata', `Gövde yorulma güvenliği ${tf(nf, 2)} (en az 1,2 önerilir; Zimmerli + Goodman)` + (nf >= 1.2 ? '' : ': sürekli çalışmada kırılabilir.'));
    ok(nfB >= 1.2, 'hata', `Kanca (B) burulma yorulma güvenliği ${tf(nfB, 2)} (en az 1,2)` + (nfB >= 1.2 ? '' : ': kanca dönüşünü genişlet ya da tel çapını büyüt.'));
    ok(true, 'bilgi', 'Kanca eğilme (A) yorulması bu hesapta yok: sürekli çalışan çekme yayında en sık kırılan yer kancadır. Üreticiye doğrulat; çok yüksek çevrimde kancasız (takozlu uç) yay ya da basma yayına dönüştüren düzen düşün.');
  }
  ok(true, 'bilgi', `Yay sabiti ${tf(R, 3)} N/mm · serbest boy ${tf(L0, 1)} mm (kanca içten kancaya) · montajda ${tf(F1, 1)} N, en uzunda ${tf(F2, 1)} N.`);
  res.kontroller = K; res.uygun = K.every((q) => q.ok || q.duzey !== 'hata');
  return res;
}
export function cyayRapor(r, ad = '') {
  const g = r.g, f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');
  const L = ['ÇİZİM ATÖLYESİ — ÇEKME YAYI HESAP RAPORU', ad, ''];
  L.push('GİRDİLER', `  Tel çapı d = ${g.d} mm · ortalama sarım çapı D = ${g.D} mm · gövde sarımı N_b = ${g.Nb} · malzeme: ${MALZEME[g.mat].ad}`,
    `  Montaj boyu ${g.L1} mm · en uzun boy ${g.L2} mm (kanca içten kancaya) · ön gerilme ${g.Fi > 0 ? g.Fi + ' N' : 'girilmedi (aralık ortası)'} · kanca dönüş yarıçapı ${g.r2 > 0 ? g.r2 + ' mm' : '2·d varsayıldı'}`,
    `  Yük şekli: ${g.dinamik === 'evet' ? 'sürekli ileri–geri (yorulma)' : 'statik / az tekrarlı'}${g.dinamik === 'evet' ? ' · tel ' + (g.bilye === 'evet' ? 'bilyeli dövülmüş' : 'bilyesiz') : ''}`,
    '', 'SONUÇLAR', `  R_m ${f(r.Rm, 0)} MPa · G ${f(r.G, 0)} MPa · C = ${f(r.C, 2)} · aktif sarım N_a = ${f(r.Na, 2)}`,
    `  Yay sabiti R = ${f(r.R, 3)} N/mm · serbest boy L0 = ${f(r.L0, 1)} mm · ön gerilme F_i = ${f(r.Fi, 1)} N (kolay üretilen ${f(r.ar.Fmin, 1)}–${f(r.ar.Fmax, 1)} N)`,
    `  Kuvvet: montajda ${f(r.F1, 1)} N · en uzunda ${f(r.F2, 1)} N`,
    `  Gövde ${f(r.tau2, 0)} / ${f(r.izG, 0)} MPa · kanca A eğilme ${f(r.sA2, 0)} / ${f(r.izA, 0)} MPa · kanca B burulma ${f(r.tB2, 0)} / ${f(r.izB, 0)} MPa`);
  if (r.nf != null) L.push(`  Yorulma güvenliği: gövde ${f(r.nf, 2)} · kanca B ${f(r.nfB, 2)} (S_se ${f(r.Sse, 0)} MPa, S_su ${f(r.Ssu, 0)} MPa)`);
  L.push('', 'KONTROLLER', ...r.kontroller.map((c) => '  ' + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : c.duzey === 'hata' ? '✗ ' : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  Shigley, Mechanical Engineering Design, bölüm 10 (çekme yayları: denklem 10-34…10-40, tablo 10-7); yorulma Zimmerli verisi + Goodman.',
    '  R_m tel çapına göre yaklaşık en düşük değerdir, tel sertifikasından doğrula. Ön boyutlandırmadır; seri üretimden önce yay üreticisinin onayı gerekir.');
  return L;
}
