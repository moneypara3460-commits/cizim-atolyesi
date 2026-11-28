// Mekatronik Mühendisliği — pnömatik devre: silindirlerin hava tüketimi, valf debisi, hortum çapı, kompresör. Saf hesap (tests/meka-pnodevre.test.mjs).
//
// Silindir (çift etkili): A = πD²/4, A' = π(D² − d²)/4. Bir çevrimde serbest hava (NL) = (A + A')·s·(p + 1,013)/1,013 / 10⁶;
//   iki hortumun her çevrimde atmosferden p'ye doldurulması: 2·(π/4)·d_h²·L_h·p/1,013 / 10⁶.
// Ortalama tüketim (NL/dk) = çevrim hava × çevrim/dk × adet. Kompresör = toplam × (1 + kaçak) × (1 + yedek); güç ≈ debi (m³/dk) × özgül güç.
// Valf: itme süresi t içinde tepe debi Q = A·s·(p + 1,013)/1,013 / t. Ses altı akışta debi ≈ √(Δp·p₂,mutlak) ile orantılı olduğundan
//   katalogdaki anma debisine (giriş 6 bar, çıkış 5 bar: Δp = 1, p₂ = 6,013 bar mutlak) çevrilir: Q_n = Q·√(1·6,013 / (Δp·(p − Δp + 1,013))).
// Hortum: hat basıncındaki gerçek debiyle hava hızı v = Q_gerçek / (π d_h²/4); öneri v ≤ 20 m/s olan en küçük standart hortum.
// Yaklaşık ön boyutlandırmadır; valf ve hortum seçimini üreticinin debi verisiyle (Q_n ya da ISO 6358 C, b) doğrula.
const PI = Math.PI;
const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const ROD = { 8: 4, 10: 4, 12: 6, 16: 6, 20: 8, 25: 10, 32: 12, 40: 16, 50: 20, 63: 20, 80: 25, 100: 25, 125: 32 };   // calc.js CYL_ROD ile aynı (ISO 6432 / 15552)
export const HORTUM = [4, 6, 8, 10, 12, 16];   // standart hortum dış çapları (mm)
export const HORTUM_IC = { 4: 2.5, 6: 4, 8: 5.5, 10: 7, 12: 8, 16: 11 };   // tipik PU hortum iç çapları (mm), üreticiye göre değişir
export const silYeni = (o = {}) => ({ ad: 'Silindir', D: 32, strok: 100, cevrim: 30, adet: 1, t: 0.5, hD: 6, hL: 1.5, ...o });
export const PNO_DEFAULTS = { p: 6, dp: 1, kacak: 10, yedek: 30, ozgul: 7, silindirler: [] };
// "Poşet makinesi" şablonu (temsilî): çene, bıçak, itici, film tutucu
export const PNO_ORNEK = () => ({ ...PNO_DEFAULTS, silindirler: [
  silYeni({ ad: 'Kaynak çenesi', D: 50, strok: 60, cevrim: 40, adet: 1, t: 0.25, hD: 8, hL: 1.5 }),
  silYeni({ ad: 'Bıçak', D: 25, strok: 40, cevrim: 40, adet: 1, t: 0.15, hD: 6, hL: 1.5 }),
  silYeni({ ad: 'Ürün itici', D: 32, strok: 150, cevrim: 40, adet: 1, t: 0.3, hD: 6, hL: 2 }),
  silYeni({ ad: 'Film tutucu', D: 16, strok: 20, cevrim: 40, adet: 2, t: 0.2, hD: 4, hL: 1 }),
] });
export function pnoSanitize(o) {
  const x = o && typeof o === 'object' ? o : {}, D = PNO_DEFAULTS, out = {};
  for (const k of ['p', 'dp', 'kacak', 'yedek', 'ozgul']) out[k] = num(x[k], D[k]);
  out.silindirler = (Array.isArray(x.silindirler) ? x.silindirler : []).slice(0, 40).map((c) => {
    const y = c && typeof c === 'object' ? c : {}, d = silYeni(), r = {};
    for (const k of Object.keys(d)) r[k] = k === 'ad' ? (typeof y.ad === 'string' ? y.ad.slice(0, 60) : d.ad) : num(y[k], d[k]);
    if (!(r.D in ROD)) r.D = 32;
    if (!(r.hD in HORTUM_IC)) r.hD = 6;
    r.adet = Math.max(1, Math.round(r.adet));
    return r;
  });
  return out;
}
export const anmaDebi = (Q, p, dp) => Q * Math.sqrt(6.013 / (dp * (p - dp + 1.013)));
export function hortumOner(Qgercek) {   // Qgercek: hat basıncında L/dk
  for (const h of HORTUM) { const A = PI * HORTUM_IC[h] ** 2 / 4 * 1e-6, v = Qgercek / 60000 / A; if (v <= 20) return h; }
  return null;
}

export function pnoHesap(g0) {
  const g = pnoSanitize(g0);
  if (!g.silindirler.length) return { g, hata: 'En az bir silindir ekle' };
  if (!(g.p > 0 && g.dp > 0 && g.dp < g.p)) return { g, hata: 'Basınç sıfırdan büyük, izin verilen düşüm basınçtan küçük olmalı' };
  const r = (g.p + 1.013) / 1.013, S = [], K = [], ok = (bb, duzey, metin) => K.push({ ok: bb, duzey, metin });
  let Q = 0;
  for (const [i, c] of g.silindirler.entries()) {
    if (!(c.strok > 0 && c.t > 0 && c.cevrim >= 0 && c.hL >= 0)) return { g, hata: `${i + 1}. silindir (${c.ad}): strok ve hareket süresi sıfırdan büyük olmalı` };
    const d = ROD[c.D], A1 = PI * c.D ** 2 / 4, A2 = PI * (c.D ** 2 - d ** 2) / 4, di = HORTUM_IC[c.hD];
    const Vh = 2 * PI / 4 * di * di * c.hL * 1000 * g.p / 1.013 / 1e6, Vc = (A1 + A2) * c.strok * r / 1e6 + Vh;
    const q = Vc * c.cevrim * c.adet, Qtepe = A1 * c.strok * r / 1e6 / c.t * 60, Qn = anmaDebi(Qtepe, g.p, g.dp);
    const Qg = Qtepe / r, vH = Qg / 60000 / (PI * di * di / 4 * 1e-6), hOn = hortumOner(Qg), v = c.strok / c.t, Ft = g.p * 0.1 * A1;
    Q += q;
    S.push({ ...c, d, Vc, Vh, q, Qtepe, Qn, vH, hOn, v, Ft });
    const ad = `${c.ad} (Ø${c.D})`;
    if (vH > 20) ok(false, 'uyari', `${ad}: hortumda hava hızı ${tf(vH, 0)} m/s, hortum dar; silindir yavaşlar. En az Ø${hOn ?? 16} hortum kullan.`);
    if (v > 1000) ok(false, 'uyari', `${ad}: piston hızı ${tf(v / 1000, 2)} m/s; 1 m/s üstünde ayarlı yastıklama ya da amortisör gerekir.`);
    if (c.cevrim > 0 && c.t * 2 > 60 / c.cevrim) ok(false, 'hata', `${ad}: gidiş + dönüş (${tf(2 * c.t, 2)} s) bir çevrimden (${tf(60 / c.cevrim, 2)} s) uzun; bu hızda yetişmez.`);
  }
  const Qk = Q * (1 + g.kacak / 100) * (1 + g.yedek / 100), P = Qk / 1000 * g.ozgul, Qn = Math.max(...S.map((x) => x.Qn));
  ok(true, 'bilgi', `Toplam ortalama hava tüketimi ${tf(Q, 0)} NL/dk; kaçak ve yedekle kompresör en az ${tf(Qk, 0)} NL/dk (${tf(Qk / 1000, 2)} m³/dk) vermeli, motor gücü yaklaşık ${tf(P, 1)} kW.`);
  ok(true, 'bilgi', `En büyük valf anma debisi ${tf(Qn, 0)} NL/dk (${S.find((x) => x.Qn === Qn).ad}). Valfleri bu debiyle ya da üstüyle seç.`);
  const res = { g, S, Q, Qk, P, kontroller: K };
  res.uygun = K.every((q) => q.ok || q.duzey !== 'hata');
  return res;
}
export function pnoRapor(r, ad = '') {
  const g = r.g, f = (v, d = 1) => v.toFixed(d), L = ['ÇİZİM ATÖLYESİ — PNÖMATİK DEVRE HESAP RAPORU', ad, ''];
  L.push('GİRDİLER', `  Hat basıncı ${g.p} bar · valfte izin verilen düşüm ${g.dp} bar · kaçak %${g.kacak} · yedek %${g.yedek} · kompresör özgül gücü ${g.ozgul} kW/(m³/dk)`, '', 'SİLİNDİRLER');
  for (const c of r.S) L.push(`  ${c.ad}: ${c.adet} × Ø${c.D}/${c.d} × ${c.strok} mm · ${c.cevrim} çevrim/dk · itme ${f(c.t, 2)} s · hortum Ø${c.hD} × ${c.hL} m`,
    `     çevrim başına ${f(c.Vc, 3)} NL (hortum ${f(c.Vh, 3)}) · ortalama ${f(c.q)} NL/dk · tepe ${f(c.Qtepe, 0)} NL/dk → valf anma debisi ≥ ${f(c.Qn, 0)} NL/dk · hortumda ${f(c.vH)} m/s · itme kuvveti ${f(c.Ft, 0)} N`);
  L.push('', 'SONUÇLAR', `  Toplam ortalama tüketim ${f(r.Q, 0)} NL/dk · kompresör ≥ ${f(r.Qk, 0)} NL/dk · motor gücü ≈ ${f(r.P)} kW`,
    '', 'KONTROLLER', ...r.kontroller.map((c) => '  ' + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : c.duzey === 'hata' ? '✗ ' : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  Serbest hava (NL) ideal gaz bağıntısıyla; valf debisi ses altı akış yaklaşımıyla anma koşuluna (6 → 5 bar) çevrilmiştir. Hortum iç çapları tipik',
    '  PU hortum değerleridir. Valf, hortum ve kompresör seçimi üretici verisiyle doğrulanmalıdır.');
  return L;
}
