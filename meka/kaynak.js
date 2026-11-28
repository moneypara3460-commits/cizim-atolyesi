// Mekatronik Mühendisliği — köşe kaynağı (fillet weld) dikiş hesabı. Saf hesap (tests/meka-kaynak.test.mjs).
//
// Dikiş "çizgi" olarak ele alınır (çizgi yöntemi, Shigley tablo 9-2 / Blodgett): boğaz kalınlığı a, toplam dikiş boyu L_w,
//   birim kesit modülü S_w (mm²) ve daire için birim kutupsal moment J_w (mm³).
//   Tek dikey dikiş d: L_w = d, S_w = d²/6.  İki paralel dikey dikiş (boy d): L_w = 2d, S_w = d²/3.
//   Dikdörtgen çevre b × d: L_w = 2(b + d), S_w = b·d + d²/3.  Daire (boru) D: L_w = πD, S_w = πD²/4, J_w = πD³/4.
// Gerilmeler (boğaz kesitinde, tasarım yükleri = yük katsayısı × çalışma yükü):
//   kesme τ_F = F/(a·L_w), eksenel σ_N = N/(a·L_w), eğilme σ_M = F·e/(a·S_w), burulma τ_T = T·(D/2)/(a·J_w) = 2T/(a·π·D²).
//   Bileşke f = √((σ_N + σ_M)² + τ_F² + τ_T²) ≤ f_vw,d = f_u / (√3·β_w·γ_M2)  (EN 1993-1-8 4.5.3.3 basit yöntem, γ_M2 = 1,25).
// Sınırlar: a ≥ 3 mm (EN 1993-1-8 4.5.2), a ≤ 0,7·t_min; önerilen en küçük a ≈ √t_max − 0,5 (DIN 18800-1); etkin boy ≥ max(30 mm, 6a).
const PI = Math.PI;
const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const CELIK = { S235: { fu: 360, bw: 0.8 }, S275: { fu: 430, bw: 0.85 }, S355: { fu: 510, bw: 0.9 } };   // EN 1993-1-1 tablo 3.1 (t ≤ 40), EN 1993-1-8 tablo 4.1
export const DESEN = [['tek', 'Tek dikiş (bir kenar)'], ['iki', 'İki paralel dikiş (iki kenar)'], ['dikdortgen', 'Dört kenar (dikdörtgen çevre)'], ['boru', 'Boru / mil çevresi (daire)']];
export const KAYNAK_DEFAULTS = { desen: 'iki', d: 100, b: 60, D: 40, a: 4, F: 5000, e: 150, N: 0, T: 0, t1: 10, t2: 12, celik: 'S235', gF: 1.5 };
// "Konsol braket" şablonu (temsilî): 100 mm lamanın iki kenarı kolona kaynaklı, uçta 5 kN
export const KAYNAK_ORNEK = () => ({ ...KAYNAK_DEFAULTS, desen: 'iki', d: 100, a: 4, F: 5000, e: 150, N: 0, T: 0, t1: 10, t2: 12, celik: 'S235', gF: 1.5 });
export function kaynakSanitize(o) {
  const x = o && typeof o === 'object' ? o : {}, D = KAYNAK_DEFAULTS, out = {};
  for (const k of Object.keys(D)) out[k] = typeof D[k] === 'number' ? num(x[k], D[k]) : (typeof x[k] === 'string' ? x[k] : D[k]);
  if (!DESEN.some((q) => q[0] === out.desen)) out.desen = 'iki';
  if (!(out.celik in CELIK)) out.celik = 'S235';
  return out;
}
export function birim(g) {
  if (g.desen === 'tek') return { Lw: g.d, Sw: g.d * g.d / 6, parca: [g.d] };
  if (g.desen === 'iki') return { Lw: 2 * g.d, Sw: g.d * g.d / 3, parca: [g.d] };
  if (g.desen === 'dikdortgen') return { Lw: 2 * (g.b + g.d), Sw: g.b * g.d + g.d * g.d / 3, parca: [g.b, g.d] };
  return { Lw: PI * g.D, Sw: PI * g.D * g.D / 4, Jw: PI * g.D ** 3 / 4, parca: [PI * g.D] };
}
export const fvw = (celik) => { const c = CELIK[celik]; return c.fu / (Math.sqrt(3) * c.bw * 1.25); };

export function kaynakHesap(g0) {
  const g = kaynakSanitize(g0), boru = g.desen === 'boru';
  if (!(g.a > 0 && g.gF > 0)) return { g, hata: 'Dikiş kalınlığı (a) ve yük katsayısı sıfırdan büyük olmalı' };
  if (boru ? !(g.D > 0) : !(g.d > 0 && (g.desen !== 'dikdortgen' || g.b > 0))) return { g, hata: 'Dikiş boylarını gir' };
  if (g.F < 0 || g.e < 0 || g.N < 0 || g.T < 0) return { g, hata: 'Yükler negatif olamaz (büyüklük gir)' };
  const u = birim(g), F = g.gF * g.F, N = g.gF * g.N, M = F * g.e, T = g.gF * g.T * 1000;
  const tF = F / (g.a * u.Lw), sN = N / (g.a * u.Lw), sM = M / (g.a * u.Sw), tT = boru ? 2 * T / (g.a * PI * g.D * g.D) : 0;
  const f = Math.sqrt((sN + sM) ** 2 + tF * tF + tT * tT), fv = fvw(g.celik), S = f > 0 ? fv / f : Infinity;
  const aGer = Math.max(3, Math.ceil(g.a * f / fv * 2) / 2), tmin = Math.min(g.t1, g.t2), tmax = Math.max(g.t1, g.t2), aOner = Math.sqrt(tmax) - 0.5;
  const K = [], ok = (bb, duzey, metin) => K.push({ ok: bb, duzey, metin });
  ok(S >= 1, 'hata', S >= 1 ? `Dikişte bileşke gerilme ${tf(f, 1)} MPa / dayanım ${tf(fv, 1)} MPa (kullanım %${tf(100 / S, 0)}).` : `Dikişte bileşke gerilme ${tf(f, 1)} MPa, dayanımı (${tf(fv, 1)} MPa) aşıyor: dikiş kopar. Dikiş kalınlığını en az a = ${tf(aGer, 1)} mm yap ya da dikişi uzat.`);
  ok(g.a >= 3, 'hata', g.a >= 3 ? `Dikiş kalınlığı a = ${tf(g.a, 1)} mm (bacak ≈ ${tf(g.a * Math.SQRT2, 1)} mm).` : 'Dikiş kalınlığı 3 mm\'den az olamaz (EN 1993-1-8).');
  if (tmin > 0) ok(g.a <= 0.7 * tmin + 1e-9, 'uyari', g.a <= 0.7 * tmin + 1e-9 ? `İnce sacın (${tf(tmin, 0)} mm) 0,7 katını aşmıyor.` : `Dikiş kalınlığı ince sacın (${tf(tmin, 0)} mm) 0,7 katından (${tf(0.7 * tmin, 1)} mm) fazla: sac yanar, çarpılma artar.`);
  if (tmax > 0) ok(g.a >= aOner - 1e-9, 'uyari', g.a >= aOner - 1e-9 ? 'Kalın sac için de yeterli kalınlıkta.' : `Kalın sac (${tf(tmax, 0)} mm) için en az a ≈ ${tf(aOner, 1)} mm önerilir; ince dikiş kalın sacta soğuyup çatlayabilir.`);
  const Lmin = Math.max(30, 6 * g.a), kisa = u.parca.filter((L) => L < Lmin);
  ok(!kisa.length, 'uyari', !kisa.length ? 'Dikiş boyları yeterli.' : `${tf(Math.min(...kisa), 0)} mm'lik dikiş çok kısa (en az ${tf(Lmin, 0)} mm): kısa dikiş taşıyıcı sayılmaz.`);
  ok(true, 'bilgi', `Bu yük için gereken en ince dikiş a = ${tf(aGer, 1)} mm.`);
  const res = { g, ...u, tF, sN, sM, tT, f, fv, S, aGer, kontroller: K };
  res.uygun = K.every((q) => q.ok || q.duzey !== 'hata');
  return res;
}
export function kaynakRapor(r, ad = '') {
  const g = r.g, f = (v, d = 2) => v.toFixed(d), L = ['ÇİZİM ATÖLYESİ — KÖŞE KAYNAĞI HESAP RAPORU', ad, ''];
  L.push('GİRDİLER', `  Desen: ${DESEN.find((q) => q[0] === g.desen)[1]} · ${g.desen === 'boru' ? `D ${g.D} mm` : `d ${g.d} mm${g.desen === 'dikdortgen' ? `, b ${g.b} mm` : ''}`} · boğaz a ${g.a} mm`,
    `  Kesme kuvveti ${g.F} N, kaçıklık ${g.e} mm · eksenel ${g.N} N · burulma ${g.T} N·m · yük katsayısı ${g.gF}`,
    `  Çelik ${g.celik} (f_u ${CELIK[g.celik].fu} MPa, β_w ${CELIK[g.celik].bw}) · sac kalınlıkları ${g.t1} / ${g.t2} mm`,
    '', 'SONUÇLAR', `  Dikiş boyu ${f(r.Lw, 1)} mm · birim kesit modülü ${f(r.Sw, 0)} mm²${r.Jw ? ` · birim kutupsal moment ${f(r.Jw, 0)} mm³` : ''}`,
    `  Kesme ${f(r.tF, 1)} · eksenel ${f(r.sN, 1)} · eğilme ${f(r.sM, 1)} · burulma ${f(r.tT, 1)} MPa → bileşke ${f(r.f, 1)} MPa`,
    `  Dayanım f_vw,d ${f(r.fv, 1)} MPa · emniyet ${Number.isFinite(r.S) ? f(r.S) : '∞'} · gereken en ince dikiş a ${f(r.aGer, 1)} mm`,
    '', 'KONTROLLER', ...r.kontroller.map((c) => '  ' + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : c.duzey === 'hata' ? '✗ ' : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  Çizgi yöntemi (Shigley / Blodgett) ve EN 1993-1-8 4.5.3.3 basit yöntem (yöne bağlı olmayan, güvenli taraf). Statik yük içindir;',
    '  titreşimli / tekrarlı yükte yorulma (EN 1993-1-9) ayrıca değerlendirilmelidir. Kaynak dolgusu ana malzemeye uygun (eşleşen) varsayılır.');
  return L;
}
