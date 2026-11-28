// Mekatronik Mühendisliği — hafif hizmet bant konveyör (parça / paket taşıma). Saf hesap (tests/meka-konveyor.test.mjs).
//
// Çevre kuvveti (tahrik tamburunda bantın çekmesi gereken kuvvet), g = 9,81:
//   taşıyan kol sürtünmesi  F₁ = μ_t·g·L·(q_ü + q_b)     (μ_t: kayar tabla 0,2–0,5; rulolu yatak 0,03–0,05)
//   dönüş kolu              F₂ = μ_d·g·L·q_b             (dönüş rulolarında 0,03)
//   yükseltme               F₃ = g·H·q_ü                 (H > 0 yukarı)
//   birikim (ürün durur, bant altından kayar) F₄ = μ_ü·g·L_b·q_ü
//   kalkış ivmesi           F₅ = (L·(q_ü + 2q_b) + m_tambur)·v / t_k  (döner kütleler yaklaşık bant kütlesine katılır)
//   T_e = F₁ + F₂ + F₃ + F₄ (sürekli), T_e,kalkış = T_e + F₅.
// Tamburda kaymama (Euler–Eytelwein): T₁/T₂ ≤ e^(μ_T·φ) → gerekli en küçük gevşek kol T₂ = T_e,kalkış / (e^(μ_T·φ) − 1), T₁ = T₂ + T_e,kalkış.
// Tambur torku M = T_e·D/2, devri n = 60·v/(π·D); motor gücü P = T_e·v / η (kalkışta T_e,kalkış); redüktör oranı i = n_motor / n_tambur.
// Bant: en büyük kuvvet T₁ / genişlik ≤ bantın izin verilen çalışma çekmesi (N/mm, katalog). Tambur miline gelen yük ≈ T₁ + T₂ (180° sarım).
// Kaynak: CEMA "Belt Conveyors for Bulk Materials" ve üretici (Habasit, Forbo) hafif konveyör hesap yönteminin sadeleştirilmiş biçimi.
const PI = Math.PI, G = 9.81;
const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const TABLA = [[0.35, 'Kayar tabla (sac üstünde, μ ≈ 0,35)'], [0.25, 'Kayar tabla, düşük sürtünmeli bant (μ ≈ 0,25)'], [0.04, 'Rulolu (taşıyıcı rulolar, μ ≈ 0,04)']];
export const KONV_DEFAULTS = { L: 3, H: 0, v: 0.3, qu: 10, qb: 1.5, mut: 0.35, mud: 0.03, Lb: 0, muu: 0.35, D: 80, muT: 0.3, phi: 180, b: 400, kN: 10, eta: 0.85, nm: 1400, tk: 0.5, mT: 4, KA: 1.2 };
// "Ambalaj çıkış konveyörü" şablonu (temsilî): 3 m, 0,3 m/s, metrede 10 kg paket, 1 m birikim
export const KONV_ORNEK = () => ({ ...KONV_DEFAULTS, L: 3, H: 0, v: 0.3, qu: 10, qb: 1.5, mut: 0.35, Lb: 1, muu: 0.35, D: 80, b: 400, kN: 10 });
export function konvSanitize(o) {
  const x = o && typeof o === 'object' ? o : {}, D = KONV_DEFAULTS, out = {};
  for (const k of Object.keys(D)) out[k] = num(x[k], D[k]);
  return out;
}
export function konvHesap(g0) {
  const g = konvSanitize(g0);
  if (!(g.L > 0 && g.v > 0 && g.D > 0 && g.b > 0 && g.eta > 0 && g.eta <= 1 && g.nm > 0 && g.tk > 0)) return { g, hata: 'Boy, hız, tambur çapı, bant genişliği, verim, motor devri ve kalkış süresi sıfırdan büyük olmalı' };
  if (g.qu < 0 || g.qb < 0 || g.Lb < 0 || g.Lb > g.L) return { g, hata: 'Yükler negatif olamaz; birikim boyu konveyör boyunu aşamaz' };
  const F1 = g.mut * G * g.L * (g.qu + g.qb), F2 = g.mud * G * g.L * g.qb, F3 = G * g.H * g.qu, F4 = g.muu * G * g.Lb * g.qu;
  const Te = F1 + F2 + F3 + F4, m = g.L * (g.qu + 2 * g.qb) + g.mT, F5 = m * g.v / g.tk, Tk = Te + F5;
  const e = Math.exp(g.muT * g.phi * PI / 180), T2 = Tk / (e - 1), T1 = T2 + Tk;
  const Dm = g.D / 1000, M = Te * Dm / 2, Mk = Tk * Dm / 2, n = 60 * g.v / (PI * Dm), i = g.nm / n;
  const P = Te * g.v / g.eta, Pk = Tk * g.v / g.eta, Pmot = P * g.KA, Fw = Math.sqrt(T1 * T1 + T2 * T2 - 2 * T1 * T2 * Math.cos(g.phi * PI / 180));
  const kBant = T1 / g.b, aci = Math.atan2(g.H, Math.sqrt(Math.max(0, g.L * g.L - g.H * g.H))) * 180 / PI;
  const K = [], ok = (bb, duzey, metin) => K.push({ ok: bb, duzey, metin });
  ok(kBant <= g.kN, 'hata', kBant <= g.kN ? `Bantta en büyük çekme ${tf(kBant, 2)} N/mm, izin verilen ${tf(g.kN, 1)} N/mm.` : `Bantta en büyük çekme ${tf(kBant, 2)} N/mm, bantın izin verilen çekmesini (${tf(g.kN, 1)} N/mm) aşıyor: bant uzar ya da kopar. Daha güçlü bant seç ya da yükü azalt.`);
  ok(Math.abs(aci) <= 18, Math.abs(aci) > 25 ? 'hata' : 'uyari', Math.abs(aci) <= 18 ? (g.H ? `Eğim ${tf(aci, 1)}°.` : 'Yatay konveyör.') : `Eğim ${tf(aci, 1)}°: düz bantta ürün kayabilir (yaklaşık 18°'ye kadar önerilir); profilli / kaba yüzeyli bant kullan.`);
  ok(F4 <= 0.5 * Te || !g.Lb, 'uyari', !g.Lb ? 'Ürün birikmesi yok.' : F4 <= 0.5 * Te ? `Birikim kuvveti ${tf(F4, 0)} N.` : `Birikim kuvveti (${tf(F4, 0)} N) toplamın yarısından fazla: duran ürün bantı çok frenliyor. Düşük sürtünmeli bant ya da birikim bölgesinde rulolu tabla düşün.`);
  ok(true, 'bilgi', `Tamburda kaymaması için gevşek kolda en az ${tf(T2, 0)} N gerginlik gerekir (germe tertibatı bunu sağlamalı).`);
  ok(true, 'bilgi', `Motor: en az ${tf(Pmot, 0)} W (servis katsayısı ${tf(g.KA, 2)}), tambur ${tf(n, 1)} d/dk, redüktör oranı ≈ ${tf(i, 1)}, tambur torku ${tf(M, 2)} N·m (kalkışta ${tf(Mk, 2)}).`);
  const res = { g, F1, F2, F3, F4, F5, Te, Tk, T1, T2, M, Mk, n, i, P, Pk, Pmot, Fw, kBant, aci, kontroller: K };
  res.uygun = K.every((q) => q.ok || q.duzey !== 'hata');
  return res;
}
export function konvRapor(r, ad = '') {
  const g = r.g, f = (v, d = 1) => v.toFixed(d), L = ['ÇİZİM ATÖLYESİ — BANT KONVEYÖR HESAP RAPORU', ad, ''];
  L.push('GİRDİLER', `  Boy ${g.L} m · yükseklik farkı ${g.H} m · hız ${g.v} m/s · ürün yükü ${g.qu} kg/m · bant ${g.qb} kg/m · bant genişliği ${g.b} mm (izin ${g.kN} N/mm)`,
    `  Taşıyan kol sürtünmesi ${g.mut} · dönüş ${g.mud} · birikim boyu ${g.Lb} m (ürün–bant ${g.muu}) · tambur Ø${g.D} mm, bant–tambur ${g.muT}, sarım ${g.phi}°`,
    `  Verim ${g.eta} · motor ${g.nm} d/dk · kalkış ${g.tk} s · tambur kütlesi ${g.mT} kg · servis katsayısı ${g.KA}`,
    '', 'SONUÇLAR', `  Taşıyan kol ${f(r.F1)} · dönüş ${f(r.F2)} · yükseltme ${f(r.F3)} · birikim ${f(r.F4)} · kalkış ivmesi ${f(r.F5)} N`,
    `  Çevre kuvveti ${f(r.Te)} N (kalkışta ${f(r.Tk)} N) · T₁ ${f(r.T1)} N · T₂ ${f(r.T2)} N · bant ${f(r.kBant, 2)} N/mm`,
    `  Tambur ${f(r.n)} d/dk · tork ${f(r.M, 2)} N·m (kalkış ${f(r.Mk, 2)}) · redüktör oranı ${f(r.i)} · güç ${f(r.P, 0)} W (kalkış ${f(r.Pk, 0)}) · motor ≥ ${f(r.Pmot, 0)} W`,
    `  Tahrik tamburu miline gelen yük ≈ ${f(r.Fw, 0)} N`,
    '', 'KONTROLLER', ...r.kontroller.map((c) => '  ' + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : c.duzey === 'hata' ? '✗ ' : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  CEMA ve hafif konveyör bant üreticilerinin hesap yönteminin sadeleştirilmiş biçimi (sürtünme + yükseltme + birikim + kalkış ivmesi, Euler–Eytelwein).',
    '  Bant çekme dayanımı, tambur en küçük çapı ve sürtünme katsayıları bant üreticisinin kataloğundan alınmalıdır.');
  return L;
}
