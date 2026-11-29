// Kanal / slot açma: uzun delik (cıvata ayar deliği), kör kanal (frezeyle açılan yuva), mile kama kanalı ve göbeğe kama kanalı.
// Saf hesap (tests/kanal.test.mjs). Kanal, yuvarlatılmış köşeli bir oyuk kutu olarak modele eklenir (app.js).
//
// Kaynaklar: uzun delik genişliği = cıvata geçiş deliği ISO 273 (delik.js GECIS); kama kanalı DIN 6885-1 — milde kanal derinliği
//   t1 ve genişlik b (meka/kama.js KAMA_TABLO), göbekte t2 (aynı standart, göbek sütunu). Mildeki kanal parmak frezeyle açılır
//   (A biçimi, uçları yuvarlak); göbek kanalı boydan boya, broş ya da kama kanalı tezgâhıyla açılır (köşeli).
import { GECIS, OLCULER } from './delik.js?v=20261120b';
import { KAMA_TABLO } from './meka/kama.js?v=20261128a';

// DIN 6885-1 göbek kanal derinliği t2 (mil çapı aralığı üstü, dahil, b, t2) — meka/kam.js ile aynı tablo
export const GOBEK_T2 = [[6, 8, 2, 1], [8, 10, 3, 1.4], [10, 12, 4, 1.8], [12, 17, 5, 2.3], [17, 22, 6, 2.8], [22, 30, 8, 3.3], [30, 38, 10, 3.3], [38, 44, 12, 3.3], [44, 50, 14, 3.8], [50, 58, 16, 4.3], [58, 65, 18, 4.4], [65, 75, 20, 4.9], [75, 85, 22, 5.4], [85, 95, 25, 5.4], [95, 110, 28, 6.4], [110, 130, 32, 7.4], [130, 150, 36, 8.4]];
// yaygın parmak freze çapları (mm)
export const FREZELER = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 25, 32];
export const TURLER = { uzun: 'Uzun delik (cıvata ayar deliği)', kanal: 'Kör kanal (freze ile)', 'kama-mil': 'Mile kama kanalı (DIN 6885)', 'kama-gobek': 'Göbeğe / deliğe kama kanalı (DIN 6885)' };
const SERI = { ince: 0, orta: 1, kaba: 2 };
const f = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
export const milKama = (d) => { for (const r of KAMA_TABLO) if (d > 6 && d <= r[0]) return { b: r[1], h: r[2], t1: r[3] }; return null; };
export const gobekKama = (d) => { const r = GOBEK_T2.find(([a, b]) => d > a && d <= b); return r ? { b: r[2], t2: r[3] } : null; };
const enYakinFreze = (b) => FREZELER.reduce((x, y) => (Math.abs(y - b) < Math.abs(x - b) ? y : x));

// o: { tur, vida, seri, ayar, gen, boy, der, uc ('yuvarlak' | 'koseli'), freze, d (kama: mil / delik çapı) }
// Dönüş: { L (kanal boyu, uçlar dahil), B (genişlik), H (derinlik: yüzeyden; göbekte delik ekseninden), rv (köşe yarıçapı), boydan, label, warn: [] } ya da { hata }
export function kanalOlcu(o = {}) {
  const tur = TURLER[o.tur] ? o.tur : 'uzun', warn = [];
  const sayi = (v, d) => (Number.isFinite(+v) ? +v : d);
  if (tur === 'uzun') {
    const vida = OLCULER.includes(o.vida) ? o.vida : 'M8', s = SERI[o.seri] ?? 1, B = GECIS[vida][s], ayar = Math.max(0, sayi(o.ayar, 20));
    if (!(ayar > 0)) return { hata: 'Ayar boyu sıfırdan büyük olmalı' };
    return { tur, L: ayar + B, B, H: null, rv: B / 2, boydan: true, label: `Uzun delik ${vida} · ${f(B)} × ${f(ayar + B)} (ayar ${f(ayar)} mm)`, warn };
  }
  if (tur === 'kanal') {
    const B = sayi(o.gen, 10), L = sayi(o.boy, 40), H = sayi(o.der, 5);
    if (!(B > 0 && L >= B && H > 0)) return { hata: 'Genişlik ve derinlik sıfırdan büyük, boy en az genişlik kadar olmalı' };
    let rv = B / 2;
    if (o.uc === 'koseli') {
      const fr = Math.min(sayi(o.freze, 6), B);
      if (!(fr > 0)) return { hata: 'Freze çapı sıfırdan büyük olmalı' };
      rv = fr / 2;
      if (fr >= B - 1e-9) warn.push('Köşeli uç için freze kanal genişliğinden küçük olmalı; freze genişliğe eşitse uçlar yuvarlak çıkar.');
    } else if (!FREZELER.some((x) => Math.abs(x - B) < 1e-9)) warn.push(`${f(B)} mm standart freze çapı değil: kanal iki pasoda açılır. Tek pasoda açılsın istersen genişliği ${f(enYakinFreze(B))} mm yap.`);
    if (H > 3 * Math.min(B, 2 * rv)) warn.push(`Derinlik genişliğin ${f(H / B)} katı: uzun boyunlu ince freze gerekir, işleme yavaşlar.`);
    return { tur, L, B, H, rv, boydan: false, label: `Kanal ${f(B)} × ${f(L)}, ${f(H)} derin${o.uc === 'koseli' ? ' (köşe R' + f(rv) + ')' : ''}`, warn };
  }
  const d = sayi(o.d, 0);
  if (tur === 'kama-mil') {
    const k = milKama(d); if (!k) return { hata: `Ø${f(d)} mil için DIN 6885-1 tablosunda kama yok (6 – 150 mm)` };
    const L = sayi(o.boy, 0) > 0 ? sayi(o.boy, 0) : Math.round(1.5 * d / 2) * 2;
    if (L < k.b) return { hata: 'Kanal boyu kama genişliğinden kısa olamaz' };
    return { tur, L, B: k.b, H: k.t1, rv: k.b / 2, boydan: false, kama: k, label: `Kama kanalı DIN 6885-1 ${k.b} × ${k.h} (mil Ø${f(d)}, t1 ${f(k.t1)}, boy ${f(L)})`, warn };
  }
  const k = gobekKama(d); if (!k) return { hata: `Ø${f(d)} delik için DIN 6885-1 tablosunda kama yok (6 – 150 mm)` };
  return { tur, L: null, B: k.b, H: d / 2 + k.t2, rv: 0, boydan: true, kama: k, label: `Göbek kama kanalı DIN 6885-1 b ${k.b} (delik Ø${f(d)}, t2 ${f(k.t2)})`, warn };
}

// silindir ekseni (dünya): { o (taban merkezi), a (birim eksen), d, h } ve bir nokta → yüzeyde mi, eksen boyunca konum, dışa doğru birim yön
export function silindirIzdusum(c, p) {
  const v = [p[0] - c.o[0], p[1] - c.o[1], p[2] - c.o[2]], t = v[0] * c.a[0] + v[1] * c.a[1] + v[2] * c.a[2];
  const r = [v[0] - c.a[0] * t, v[1] - c.a[1] * t, v[2] - c.a[2] * t], rl = Math.hypot(r[0], r[1], r[2]);
  return { t, uzak: rl, yon: rl > 1e-9 ? r.map((x) => x / rl) : null, yuzeyde: Math.abs(rl - c.d / 2) < Math.max(0.6, c.d * 0.02) && t >= -0.5 && t <= c.h + 0.5 };
}
