// Dişli türleri (saf modül): helis, konik, sonsuz vida, kremayer ve zincir dişlisi.
// Düz dişli profili mech.js gearOutline (evolvent, 20°). Birim mm.
// Ağ üreticileri [x,y,z,...] üçgen konumu verir: Y ekseni dişli ekseni, taban y = 0, tepe y = h.
//
// Kaynaklar (3.12.2026):
// - Helis: normal modül m_n, alın modülü m_t = m_n / cos β, bölüm dairesi d = z·m_t; diş helisi tan β_y = tan β · r_y / r (ISO 53 / ISO 21771).
// - Konik: bölüm konisi açısı δ₁ = atan(z₁ / z₂) (eksenler 90°), koni uzunluğu R = d / (2 sin δ), diş genişliği b ≤ R / 3 (ISO 23509 tanımları);
//   diş biçimi alın profili tepeye doğru ölçeklenir (görsel / montaj için; imalat profili için ISO 23509 hesabı gerekir).
// - Sonsuz vida: eksenel adım p_x = π·m, hatve p_z = z₁·p_x, d_a1 = d₁ + 2m, d_f1 = d₁ − 2,4m, adım açısı tan γ = z₁·m / d₁ (DIN 3975).
// - Kremayer: adım π·m, diş başı m, diş dibi 1,25m, yan açı 20° (ISO 53 temel kremayer profili).
// - Zincir dişlisi (ISO 606 / DIN 8187 B serisi): bölüm dairesi d = p / sin(180°/z), yuva yarıçapı r_i = 0,505·d₁ + 0,069·d₁^(1/3),
//   yuva açısı α = 140° − 90°/z, diş dibi d_f = d − d₁, dış çap d_a = d + 1,25p − d₁ (en büyük), diş genişliği b_f ≈ 0,93·b₁ (p ≤ 12,7) / 0,95·b₁.
import { gearOutline, gearDims } from './mech.js?v=20261203a';

const PI = Math.PI, RAD = PI / 180;
let ucgenle = () => { throw new Error('disliler: üçgenleyici verilmedi'); };
export function ucgenleyiciVer(fn) { ucgenle = fn; }   // fn(dış [[x,y]], delikler [[[x,y]]]) → [[i,j,k]]

const alan = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const daire = (r, n = 48) => Array.from({ length: n }, (_, i) => [r * Math.cos(2 * PI * i / n), r * Math.sin(2 * PI * i / n)]);

// Katmanlı katı: kesit (dış + delikler, XZ düzleminde [x, z]) katman katman dönüşür. kat(t) → { y, s (ölçek), a (döndürme, rad) }, t ∈ [0, 1]
function katmanli(dis, delikler, n, kat) {
  const D = alan(dis) > 0 ? dis : [...dis].reverse();
  const H = delikler.map((h) => (alan(h) > 0 ? [...h].reverse() : h));
  const tum = [D, ...H], duz = tum.flat();
  const out = [];
  const nok = (p, k) => { const c = Math.cos(k.a), s = Math.sin(k.a); const x = (p[0] * c - p[1] * s) * k.s, z = (p[0] * s + p[1] * c) * k.s; return [x, k.y, z]; };
  const t3 = (a, b, c) => out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const K = Array.from({ length: n + 1 }, (_, i) => kat(i / n));
  const tri = ucgenle(D, H);
  // kapaklar: alt (−Y'ye bakar), üst (+Y'ye bakar). (x, z) saat yönü tersi iken üstten bakınca normal +Y için ters sıra.
  for (const [i, j, k] of tri) {
    t3(nok(duz[i], K[n]), nok(duz[k], K[n]), nok(duz[j], K[n]));
    t3(nok(duz[i], K[0]), nok(duz[j], K[0]), nok(duz[k], K[0]));
  }
  for (const L of tum) for (let q = 0; q < n; q++) for (let i = 0; i < L.length; i++) {
    const a = L[i], b = L[(i + 1) % L.length];
    const a0 = nok(a, K[q]), b0 = nok(b, K[q]), a1 = nok(a, K[q + 1]), b1 = nok(b, K[q + 1]);
    t3(a0, a1, b1); t3(a0, b1, b0);
  }
  return out;
}
const bosluk = (gb) => (gb > 0 ? [daire(gb / 2, 48)] : []);

/* ---------- helis dişli ---------- */
// mn: normal modül, z, h: diş genişliği, beta: helis açısı (° ; + sağ el, − sol el), gb: mil deliği
export function helisOlcu(mn, z, beta) {
  const b = (beta || 0) * RAD, mt = mn / Math.cos(b), d = z * mt;
  return { mt, d, da: d + 2 * mn, df: d - 2.5 * mn, pz: Math.abs(b) > 1e-6 ? PI * d / Math.tan(Math.abs(b)) : Infinity };
}
// alın kesiti: alın modülü mₜ ve alın basınç açısı αₜ = atan(tan 20° / cos β); diş başı mₙ, diş dibi 1,25·mₙ
export function helisCevre(mn, z, beta) {
  const b = (beta || 0) * RAD, mt = mn / Math.cos(b), at = Math.atan(Math.tan(20 * RAD) / Math.cos(b)) / RAD;
  return gearOutline(mt, z, { alpha: at, ha: mn, hf: 1.25 * mn });
}
export function helisAg(mn, z, h, beta, gb = 0) {
  const o = helisOlcu(mn, z, beta), rp = o.d / 2;
  const tw = (h * Math.tan((beta || 0) * RAD)) / rp;   // toplam burulma (rad): yay uzunluğu h·tan β bölüm dairesinde
  const n = Math.max(2, Math.min(14, Math.ceil(Math.abs(tw) / (PI / z) * 2) + 1));   // katman: diş adımının yarısı kadar burulmada bir
  return katmanli(helisCevre(mn, z, beta), bosluk(gb), n, (t) => ({ y: t * h, s: 1, a: tw * t }));
}

/* ---------- konik dişli ---------- */
// m: dış (sırt) modül, z, z2: eş dişli (δ = atan(z / z2)), b: diş genişliği (koni boyunca), gb: mil deliği
export function konikOlcu(m, z, z2, b) {
  const d = m * z, delta = Math.atan2(z, z2), R = d / (2 * Math.sin(delta));
  const bMax = R / 3, bb = Math.min(b, bMax);
  return { d, da: d + 2 * m * Math.cos(delta), delta: delta / RAD, R, b: bb, bMax, yuk: bb * Math.cos(delta) };
}
export function konikAg(m, z, z2, b, gb = 0) {
  const o = konikOlcu(m, z, z2, b);
  // sırttan tepeye: ölçek (R − u)/R, eksen boyunca yükselme u·cos δ
  return katmanli(gearOutline(m, z), bosluk(gb), 6, (t) => { const u = t * o.b; return { y: u * Math.cos(o.delta * RAD), s: (o.R - u) / o.R, a: 0 }; });
}

/* ---------- sonsuz vida ---------- */
// m: eksenel modül, z1: ağız sayısı, d1: bölüm çapı, L: vida boyu (Y ekseni), gb: mil deliği (0 = dolu)
export function vidaOlcu(m, z1, d1) {
  const px = PI * m, pz = z1 * px;
  return { px, pz, da: d1 + 2 * m, df: d1 - 2.4 * m, gama: Math.atan(z1 * m / d1) / RAD, q: d1 / m };
}
export function vidaAg(m, z1, d1, L, gb = 0) {
  const o = vidaOlcu(m, z1, d1), ra = o.da / 2, rf = o.df / 2;
  const al = 20 * RAD, hx = (ra - rf);
  // eksenel kesitte diş profili (bir adım px içinde): yarı genişlikler (tepe ve dip) — eksenel basınç açısı 20°
  const tepeY = Math.max(0.05 * o.px, o.px / 4 - Math.tan(al) * (ra - d1 / 2)), dipY = o.px / 4 + Math.tan(al) * (d1 / 2 - rf);
  const r = (u) => {   // u: diş merkezine göre eksenel uzaklık (−px/2 … px/2)
    const a = Math.abs(u);
    if (a <= tepeY) return ra;
    if (a >= Math.min(dipY, o.px / 2)) return rf;
    return ra - (a - tepeY) / (dipY - tepeY) * hx;
  };
  const na = 64, ny = Math.max(8, Math.ceil(L / (o.px / 10)));
  const ri = gb > 0 ? gb / 2 : 0, out = [];
  const t3 = (a, b, c) => out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const P = (i, j) => {
    const a = 2 * PI * i / na, y = L * j / ny;
    let u = (y - o.pz * a / (2 * PI)) % o.px; if (u < 0) u += o.px; u -= o.px / 2;
    const rr = Math.min(ra, Math.max(rf, r(u)));
    return [rr * Math.cos(a), y, rr * Math.sin(a)];
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    t3(a, d, c); t3(a, c, b);
  }
  // uç kapakları (halka ya da disk)
  for (const [y, ust] of [[0, false], [L, true]]) for (let i = 0; i < na; i++) {
    const j = ust ? ny : 0, a = P(i, j), b = P(i + 1, j);
    const a2 = [ri * Math.cos(2 * PI * i / na), y, ri * Math.sin(2 * PI * i / na)], b2 = [ri * Math.cos(2 * PI * (i + 1) / na), y, ri * Math.sin(2 * PI * (i + 1) / na)];
    if (ust) { t3(a, b2, b); if (ri > 0) t3(a, a2, b2); } else { t3(a, b, b2); if (ri > 0) t3(a, b2, a2); }
  }
  if (ri > 0) for (let i = 0; i < na; i++) {   // delik yüzeyi (içe bakar)
    const a0 = 2 * PI * i / na, a1 = 2 * PI * (i + 1) / na;
    const A = [ri * Math.cos(a0), 0, ri * Math.sin(a0)], B = [ri * Math.cos(a1), 0, ri * Math.sin(a1)], C = [B[0], L, B[2]], D = [A[0], L, A[2]];
    t3(A, B, C); t3(A, C, D);
  }
  return out;
}

/* ---------- kremayer (2B çevre, ön düzlem: u boy, v yükseklik) ---------- */
// m: modül, n: diş sayısı, H: toplam yükseklik (taban → diş ucu). Bölüm çizgisi v = H − m.
export function kremayerCevre(m, n, H) {
  const p = PI * m, ha = m, hf = 1.25 * m, t = Math.tan(20 * RAD);
  const vt = H, vr = H - ha - hf;
  if (vr <= 0.5) return null;
  const L = n * p, ucY = p / 4 - ha * t, dipY = p / 4 + hf * t;
  // saat yönü tersi: alt kenar → sağ kenar → dişler sağdan sola (sağ dip, sağ uç, sol uç, sol dip) → sol kenar
  const pts = [[0, 0], [L, 0], [L, vr]];
  for (let k = n - 1; k >= 0; k--) {
    const c = (k + 0.5) * p;
    pts.push([c + dipY, vr], [c + ucY, vt], [c - ucY, vt], [c - dipY, vr]);
  }
  pts.push([0, vr]);
  return pts;
}

/* ---------- zincir dişlisi (ISO 606 B serisi) ---------- */
// [hatve p, makara Ø d1, iç genişlik b1]
export const ZINCIR = { '06B': [9.525, 6.35, 5.72], '08B': [12.7, 8.51, 7.75], '10B': [15.875, 10.16, 9.65], '12B': [19.05, 12.07, 11.68], '16B': [25.4, 15.88, 17.02] };
export function zincirOlcu(no, z) {
  const [p, d1, b1] = ZINCIR[no] || ZINCIR['08B'];
  const d = p / Math.sin(PI / z), ri = 0.505 * d1 + 0.069 * Math.cbrt(d1), da = d + 1.25 * p - d1;
  return { p, d1, b1, d, ri, df: d - 2 * ri, da, bf: (p <= 12.7 ? 0.93 : 0.95) * b1, alfa: 140 - 90 / z };
}
// 2B dış çevre (XZ, merkez 0,0, saat yönü tersi)
export function zincirCevre(no, z) {
  const o = zincirOlcu(no, z), rp = o.d / 2, ra = o.da / 2, step = 2 * PI / z, pts = [];
  const yarim = (o.alfa / 2) * RAD;              // yuva yayının yarı açısı (makara merkezinden)
  for (let k = 0; k < z; k++) {
    const c = k * step;                          // makara (yuva) merkezi açısı
    const cx = rp * Math.cos(c), cy = rp * Math.sin(c);
    // yuva yayı: makara merkezinin içe bakan yönü etrafında ±yarim (eksene doğru), 9 nokta
    const ic = c + PI;
    for (let i = 0; i <= 8; i++) { const a = ic + yarim - (2 * yarim) * i / 8; pts.push([cx + o.ri * Math.cos(a), cy + o.ri * Math.sin(a)]); }
    // diş yanı: yuva ucundan bir sonraki dişin ucuna (uç merkezi c + step/2), hafif dışbükey
    const sonY = pts[pts.length - 1], tm = c + step / 2, ucYari = Math.min(step * 0.12, (o.p * 0.08) / ra);
    const u0 = [ra * Math.cos(tm - ucYari), ra * Math.sin(tm - ucYari)], u1 = [ra * Math.cos(tm + ucYari), ra * Math.sin(tm + ucYari)];
    const acı = (q) => { let a = Math.atan2(q[1], q[0]) - c; a -= 2 * PI * Math.round(a / (2 * PI)); return c + a; };   // c'ye göre sarılmamış açı
    const ortaR = (Math.hypot(sonY[0], sonY[1]) + ra) / 2 * 1.015, ortaA = (acı(sonY) + tm - ucYari) / 2;
    const bez = (a, m2, b, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * m2[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * m2[1] + t * t * b[1]];
    const M = [ortaR * Math.cos(ortaA), ortaR * Math.sin(ortaA)];
    for (let i = 1; i <= 4; i++) pts.push(bez(sonY, M, u0, i / 4));
    pts.push(u1);
    // karşı yan: uçtan sonraki yuvanın başına
    const ns = c + step, ncx = rp * Math.cos(ns), ncy = rp * Math.sin(ns), nic = ns + PI;
    const sonrakiBas = [ncx + o.ri * Math.cos(nic + yarim), ncy + o.ri * Math.sin(nic + yarim)];
    const ortaA2 = (tm + ucYari + acı(sonrakiBas)) / 2;
    const M2 = [ortaR * Math.cos(ortaA2), ortaR * Math.sin(ortaA2)];
    for (let i = 1; i <= 3; i++) pts.push(bez(u1, M2, sonrakiBas, i / 4));
  }
  return pts;
}

/* ---------- ortak: dişli türü bilgisi ---------- */
export const TURLER = { duz: 'Düz (alın)', helis: 'Helis', konik: 'Konik', vida: 'Sonsuz vida', kremayer: 'Kremayer', zincir: 'Zincir dişlisi' };
export { gearDims };
