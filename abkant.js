// Abkant (abkant pres, havada büküm) hesabı: büküm başına V kalıp ağzı, oluşan iç yarıçap, en kısa flanş ve büküm kuvveti.
// Saf hesap modülü; ölçüler mm, kuvvet kN ve ton (1 ton-kuvvet = 9,807 kN).
//
// Kurallar ve formüller (04.12.2026, her biri en az iki kaynakla):
// - V ağzı ≈ 8 × T (T < 12,7 mm), 10 × T (daha kalın) — Cincinnati Inc. abkant kitapçığı ("eight times the metal thickness",
//   ½"'den kalında 10 ×), MachineMFG / Amada büküm kuvveti tablosu, The Fabricator (S. Benson, "8 times rule").
// - Standart V ağızları ve en kısa flanş b ≈ 0,7 × V, havada bükümde iç yarıçap ≈ 0,16 × V — Amada ürün el kitabı büküm kuvveti
//   tablosu (V 8 → b 5,5, ir 1,3; V 50 → b 35, ir 8); iç yarıçap R = 5 × V / 32 — Engineers Edge abkant kuvveti hesabı.
// - Büküm kuvveti F (kN) = 1,42 × Rm × T² × L / (1000 × V), L mm — MachineMFG "air bending force" (P = 1,42 S² l σb / V, l m),
//   Engineers Edge (F = 1,42 Ts s² L / 1000 V). Rm: çekme dayanımı; aralık verilen malzemede üst sınır alınır (güvenli taraf).
// - Rm aralıkları: S235 360–510 MPa (EN 10025-2; Arvedi, thyssenkrupp, Metinvest veri sayfaları). Paslanmaz 1.4301 soğuk haddeli
//   540–750 (EN 10088-2), alüminyum 5052-H32 210–260 ve 6061-T6 ≥ 290 (EN 485-2) — yaklaşık, kendi sertifikandaki değeri gir.

export const V_STANDART = [4, 6, 7, 8, 10, 12, 14, 16, 18, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
// malzeme kimliği → [Rm alt, Rm üst] MPa (yaklaşık)
export const RM = { celik: [360, 510], paslanmaz: [540, 750], aluminyum: [210, 260], al6061: [290, 340] };

const tf = (v, n = 1) => String(Math.round(v * 10 ** n) / 10 ** n).replace('.', ',');
const enYakin = (x) => V_STANDART.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), V_STANDART[0]);

export function vSec(T) { return enYakin(T < 12.7 ? 8 * T : 10 * T); }
export const icYaricap = (V) => 5 * V / 32;
export const enKisaFlans = (V) => 0.7 * V;
export function kuvvet(Rm, T, L, V) { const kN = 1.42 * Rm * T * T * L / (1000 * V); return { kN, ton: kN / 9.807 }; }

// bukumler: [{ ad, L (büküm boyu), flanslar: [dış ölçü, dış ölçü] (bükümün iki yanındaki kanatların büküm çizgisinden boyu), a (°) }]
// opts: { T, R (tasarım iç yarıçapı), mat (malzeme kimliği), Rm (elle, MPa), V (elle seçilen ağız) }
export function abkantPlani(bukumler, opts) {
  const T = opts.T, R = opts.R ?? 0;
  const V = opts.V && V_STANDART.includes(opts.V) ? opts.V : vSec(T);
  const ri = icYaricap(V), b = enKisaFlans(V);
  const rm = opts.Rm > 0 ? opts.Rm : RM[opts.mat] ? RM[opts.mat][1] : null;
  const satir = [], uyarilar = [];
  let enBuyuk = 0;
  for (const k of bukumler) {
    const kisa = Math.min(...k.flanslar);
    const F = rm ? kuvvet(rm, T, k.L, V) : null;
    if (F && F.ton > enBuyuk) enBuyuk = F.ton;
    satir.push({ ad: k.ad, a: k.a, L: k.L, kisa, flansOk: kisa >= b - 1e-9, kN: F ? F.kN : null, ton: F ? F.ton : null });
    if (kisa < b - 1e-9) uyarilar.push({ sev: 'warn', metin: k.ad + ': kısa kanat ' + tf(kisa) + ' mm, V' + V + ' kalıpta en az ~' + tf(b) + ' mm (0,7 × V) olmalı; kanat kalıba oturmaz. Daha küçük V (iç yarıçap küçülür, kuvvet artar) ya da kanadı uzat.' });
  }
  // tasarımdaki iç yarıçap ile bu kalıbın verdiği yarıçap
  const Vr = enYakin(32 * Math.max(R, 0.1) / 5);
  if (Math.abs(R - ri) > Math.max(0.5, 0.25 * ri)) uyarilar.push({ sev: 'info', metin: 'Tasarımdaki iç yarıçap R ' + tf(R) + ' mm; V' + V + ' havada bükümde ~' + tf(ri) + ' mm verir. Açınım R ile hesaplandı: ölçü tutsun diye ya R\'yi ' + tf(ri) + ' yap ya da V' + Vr + ' kalıp kullan (~' + tf(icYaricap(Vr)) + ' mm).' });
  if (!rm) uyarilar.push({ sev: 'info', metin: 'Bu malzemenin çekme dayanımı (Rm) tabloda yok: kuvvet hesaplanmadı. Rm\'yi elle gir.' });
  return { T, V, ri, b, rm, rmAralik: RM[opts.mat] || null, satir, enBuyukTon: enBuyuk, uyarilar };
}

// sheetCalc (profil) ya da tava sonucundan büküm listesi
export function sacBukumleri(c, W) {
  if (c.tava) {
    const ad = { on: 'Ön kanat', arka: 'Arka kanat', sol: 'Sol kanat', sag: 'Sağ kanat' };
    return c.bends.map((x) => ({ ad: ad[x.kenar] || x.kenar, a: x.a, L: x.boy, flanslar: [c.kenar[x.kenar].L, x.kenar === 'on' || x.kenar === 'arka' ? c.B : c.A] }));
  }
  const L = (c.segs || []).map((s) => s.L);
  // kanat dış ölçüsü: düz kısım + her iki uçtaki dış geri çekilme (sanal keskin köşeye kadar)
  const sb = (a) => (c.R + c.T) * Math.tan(Math.abs(a) * Math.PI / 360);
  const disOlcu = (i) => L[i] + (i > 0 ? sb(c.bends[i - 1].a) : 0) + (i < c.bends.length ? sb(c.bends[i].a) : 0);
  return c.bends.map((x, i) => ({ ad: (i + 1) + '. büküm (' + (x.a > 0 ? '+' : '') + tf(x.a, 0) + '°)', a: x.a, L: W ?? c.W, flanslar: [disOlcu(i), disOlcu(i + 1)] }));
}
