// Fotoğraftan modeli kumpas ölçülerine oturtma (kırık parça tamamlama ile birlikte). Saf fonksiyonlar: tests/olcu-oturt.test.mjs
// Yapay zekânın istediği kritik ölçüler (result.repair.measure) kullanıcı tarafından girilir:
//  1) girilen ölçülerin tahmine oranlarının ORTANCASI bütün modele ölçek olarak uygulanır (ölçülmeyen ölçüler de orantılanır),
//  2) girilen ölçüler ilgili parçaya BİREBİR yazılır,
//  3) dişliler standart modüle (ISO 54) ya da inç DP'ye oturtulur: dış çap = m·(z+2), diş profili hesaptan çizilir.
// Her ölçünün kaynağı döner: ölçüldü / standart / tahmin.

import { moduldenBul } from '../disli-hesap.js?v=20261202h';

const DOGRUSAL = ['w', 'h', 'l', 'd', 'd2', 'di', 'x', 'y', 'z', 'r', 'c', 'depth'];
const sayi = (v) => typeof v === 'number' && Number.isFinite(v);
const yuv = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;
// standart modüle oturtma sınırı: daha büyük farkta dişli olduğu gibi bırakılır, kullanıcı uyarılır
const STD_SINIR = 6;

function ortanca(a) {
  const s = [...a].sort((x, y) => x - y), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

function olcekle(p, s) {
  const o = { ...p };
  for (const k of DOGRUSAL) if (sayi(o[k])) o[k] = o[k] * s;
  if (Array.isArray(o.pts)) o.pts = o.pts.map((t) => t.map((v) => v * s));
  if (Array.isArray(o.prof)) o.prof = o.prof.map((t) => t.map((v) => v * s));
  if (Array.isArray(o.path)) o.path = o.path.map((t) => t.map((v) => v * s));
  return o;
}

// Girdi denetimi: ölçü mm (0,1–5000), diş sayısı tam sayı 6–400. Dönüş: { ok, deger } | { ok:false, hata }
export function olcuDenetle(alan, ham) {
  const v = Number(String(ham ?? '').trim().replace(',', '.'));
  if (String(ham ?? '').trim() === '') return { ok: true, deger: null };
  if (alan === 'teeth') return Number.isInteger(v) && v >= 6 && v <= 400 ? { ok: true, deger: v } : { ok: false, hata: 'Diş sayısı 6–400 arası tam sayı olmalı' };
  return v > 0.1 && v <= 5000 ? { ok: true, deger: v } : { ok: false, hata: 'Ölçü 0,1–5000 mm arası olmalı' };
}

// result: sunucu yanıtı (parts + repair). girilen: repair.measure ile aynı sırada sayı ya da null.
// Dönüş: { result (yeni kopya), olcek, durum: [{ label, alan, deger, kaynak: 'olculdu'|'standart'|'tahmin' }], disliler, notlar }
export function olcuyeOturt(result, girilen = []) {
  const olcu = (result.repair && Array.isArray(result.repair.measure)) ? result.repair.measure : [];
  let parts = (result.parts || []).map((p) => ({ ...p }));
  const notlar = [];
  // 1) ortak ölçek: doğrusal ölçülerin ölçülen / tahmin oranı
  const oranlar = [];
  olcu.forEach((m, i) => { const v = girilen[i]; if (m.field !== 'teeth' && sayi(v) && v > 0 && m.est > 0) oranlar.push(v / m.est); });
  let olcek = oranlar.length ? ortanca(oranlar) : 1;
  if (!(olcek > 0.05 && olcek < 20)) { notlar.push('Girilen ölçüler tahminden çok farklı; ölçek uygulanmadı, birimleri (mm) kontrol et.'); olcek = 1; }
  if (oranlar.length >= 2) {
    const sapma = Math.max(...oranlar.map((r) => Math.abs(r / olcek - 1))) * 100;
    if (sapma > 15) notlar.push('Bazı ölçüler birbirinden farklı oranda sapıyor (%' + Math.round(sapma) + '): ölçülen yerler birebir uygulandı, ölçülmeyenler ortalama orana göre büyütüldü — onları da ölçmen iyi olur.');
  }
  if (olcek !== 1) parts = parts.map((p) => olcekle(p, olcek));
  // 2) ölçülenler birebir
  const durum = olcu.map((m, i) => {
    const v = girilen[i], p = parts[m.part];
    if (!p) return { label: m.label, alan: m.field, deger: null, kaynak: 'tahmin' };
    if (sayi(v)) {
      if (m.field === 'teeth') p.teeth = Math.round(v); else p[m.field] = v;
      return { label: m.label, alan: m.field, deger: v, kaynak: 'olculdu' };
    }
    const tahmin = m.field === 'teeth' ? p.teeth : p[m.field];
    return { label: m.label, alan: m.field, deger: sayi(tahmin) ? yuv(tahmin, 2) : null, kaynak: 'tahmin' };
  });
  // 3) dişliler standarda
  const disliler = [];
  parts.forEach((p, i) => {
    if (p.type !== 'gear' || p.op === 'sub' || !(p.teeth >= 6) || !(p.d > 0)) return;
    const r = moduldenBul({ z: p.teeth, da: p.d });
    if (!r.ok) return;
    const fark = r.oneri.tur === 'inç' ? r.dp.fark : r.std.fark;
    if (fark > STD_SINIR) { disliler.push({ part: i, z: p.teeth, m: null, fark, not: 'Standart modüle oturmadı (en yakın m ' + r.std.m + ', %' + fark + ' fark); ölçüldüğü gibi bırakıldı.' }); return; }
    const da = yuv(r.oneri.m * (p.teeth + 2), 3);
    disliler.push({ part: i, z: p.teeth, m: r.oneri.m, tur: r.oneri.tur, dp: r.oneri.dp, da, olculenDa: yuv(p.d, 3), notlar: r.notlar });
    p.d = da;
    // bu dişlinin dış çap satırı artık standarttan
    // dış çap ölçüldüyse ya da model ölçülerle ölçeklendiyse standart değer kesindir; yoksa yalnız en yakın standart tahmindir
    olcu.forEach((m, k) => {
      if (m.part !== i || m.field !== 'd') return;
      const kesin = durum[k].kaynak === 'olculdu' || oranlar.length > 0;
      durum[k] = { ...durum[k], deger: da, kaynak: kesin ? 'standart' : 'tahmin', olculen: durum[k].kaynak === 'olculdu' ? girilen[k] : null };
    });
  });
  return { result: { ...result, parts }, olcek: yuv(olcek, 4), durum, disliler, notlar };
}

// Ölçü durumunun özeti: kaç ölçü kesin (ölçülen + standart), kaç tahmin
export function kesinlikOzeti(durum) {
  const kesin = durum.filter((d) => d.kaynak !== 'tahmin').length;
  return { kesin, tahmin: durum.length - kesin, tam: durum.length > 0 && kesin === durum.length };
}
