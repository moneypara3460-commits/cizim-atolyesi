// Mekatronik Mühendisliği — satın alma listesi: modeldeki parçaların hammaddesi (sac, çubuk, boru, blok, profil) malzeme ve
// ölçüye göre toplanır, ürün ağacındaki hazır parçalar (motor, rulman, valf…) koda göre toplanır; N makine için miktar.
// Saf hesap (tests/meka-satinalma.test.mjs). Fiyat uydurulmaz: yalnız ürün ağacında girilmiş birim fiyatlar toplanır.
//
// Varsayımlar (kullanıcı değiştirir): işleme payı her yüzde a mm (Maliyet sekmesindeki değer), testere kesim payı 3 mm,
// sac yerleşim firesi % (Maliyet sekmesi), çubuk çapı bir üst standart çapa yuvarlanır, sac plaka sayısı alandan yaklaşık
// bulunur (gerçek yerleşim yapılmadı).
import { KINDS } from './tree.js?v=20261129b';

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
export const STD_CAP = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200, 220, 250, 300];
export const PLAKALAR = [['1000x2000', '1000 × 2000 mm'], ['1250x2500', '1250 × 2500 mm'], ['1500x3000', '1500 × 3000 mm']];
export const SATIN_DEFAULTS = { adet: 1, plaka: '1000x2000', testere: 3, stokBoy: 3000 };
export function satinSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  return {
    adet: fin(x.adet) && x.adet >= 1 ? Math.min(10000, Math.round(x.adet)) : 1,
    plaka: PLAKALAR.some(([k]) => k === x.plaka) ? x.plaka : SATIN_DEFAULTS.plaka,
    testere: fin(x.testere) && x.testere >= 0 && x.testere <= 20 ? x.testere : SATIN_DEFAULTS.testere,
    stokBoy: fin(x.stokBoy) && x.stokBoy >= 500 && x.stokBoy <= 12000 ? x.stokBoy : SATIN_DEFAULTS.stokBoy,
  };
}
export const stdCap = (d) => STD_CAP.find((c) => c >= d - 1e-9) ?? Math.ceil(d / 10) * 10;
const r0 = (v) => Math.round(v);
const t1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');

// parcalar: [{ ad, malzeme, rho (g/cm³), kg, stock: { kind, dims | D,H | D,Di,H | flatL,W,T } }]
// profiller: [{ ad (profil + malzeme), boy (adet), stok (mm), kg }] — kesim optimizasyonundan (Q makine için)
// kalemler: ürün ağacı [{ kind, ad, kod, uretici, adet, fiyat }]
// ayar: satinSanitize + { pay (işleme payı mm), sacFire (%) }
export function satinAlma({ parcalar = [], profiller = [], kalemler = [] }, ayar0 = {}) {
  const A = { ...satinSanitize(ayar0), pay: fin(ayar0.pay) && ayar0.pay >= 0 ? ayar0.pay : 3, sacFire: fin(ayar0.sacFire) && ayar0.sacFire >= 0 ? ayar0.sacFire : 15 };
  const Q = A.adet, a = A.pay, G = new Map(), atl = [];
  const ekle = (key, base, add) => { const g = G.get(key) || { ...base, miktar: 0, kg: 0, parcalar: [], adetParca: 0 }; add(g); G.set(key, g); };
  for (const p of parcalar) {
    const s = p.stock || {}, mz = p.malzeme || 'Malzeme seçilmemiş', kg = fin(p.kg) ? p.kg : 0;
    if (!(kg > 0)) { atl.push(p.ad + ': hacmi yok'); continue; }
    if (s.kind === 'sheet' && s.T > 0) {
      const alan = s.flatL * s.W * (1 + A.sacFire / 100) / 1e6;   // m²
      ekle(`sac|${mz}|${s.T}`, { grup: 'Sac', malzeme: mz, olcu: `${t1(s.T)} mm kalınlık`, birim: 'm²', T: s.T }, (g) => { g.miktar += alan * Q; g.kg += kg * (1 + A.sacFire / 100) * Q; g.parcalar.push(p.ad); g.adetParca += Q; });
    } else if (s.kind === 'bar' && s.D > 0 && s.H > 0) {
      const D = stdCap(s.D + 2 * a), L = (s.H + 2 * a + A.testere) / 1000, kgm = Math.PI * D * D / 4 / 1000 * (fin(p.rho) && p.rho > 0 ? p.rho : kg / (Math.PI * s.D * s.D / 4 * s.H / 1e6));   // rho g/cm³
      ekle(`cubuk|${mz}|${D}`, { grup: 'Çubuk (dolu)', malzeme: mz, olcu: `Ø${D} mm`, birim: 'm', D }, (g) => { g.miktar += L * Q; g.kg += kgm * L * Q; g.parcalar.push(p.ad); g.adetParca += Q; });
    } else if (s.kind === 'pipe' && s.D > 0 && s.H > 0) {
      const L = (s.H + 2 * a + A.testere) / 1000, kgm = kg / (s.H / 1000);
      ekle(`boru|${mz}|${r0(s.D)}|${r0(s.Di)}`, { grup: 'Boru', malzeme: mz, olcu: `Ø${r0(s.D)} × ${t1((s.D - s.Di) / 2)} mm et`, birim: 'm' }, (g) => { g.miktar += L * Q; g.kg += kgm * L * Q; g.parcalar.push(p.ad); g.adetParca += Q; });
    } else if ((s.kind === 'block' || s.kind === 'bbox') && Array.isArray(s.dims)) {
      const d = s.dims.map((v) => r0(v + 2 * a)).sort((x, y) => y - x), v = d[0] * d[1] * d[2] / 1e6, rho = fin(p.rho) && p.rho > 0 ? p.rho : kg / Math.max(s.dims[0] * s.dims[1] * s.dims[2] / 1e6, 1e-12);   // dm³ · g/cm³ = kg
      const tahmin = s.kind === 'bbox';
      ekle(`blok|${mz}|${d.join('x')}`, { grup: 'Blok / plaka parçası', malzeme: mz, olcu: d.join(' × ') + ' mm' + (tahmin ? ' (dış ölçüden, tahmini)' : ''), birim: 'adet' }, (g) => { g.miktar += Q; g.kg += Math.min(rho, 25) * v * Q; g.parcalar.push(p.ad); g.adetParca += Q; });
    } else if (s.kind === 'profile') { /* profiller kesim optimizasyonundan gelir */ }
    else atl.push(p.ad + ': hammadde biçimi bilinmiyor');
  }
  for (const pr of profiller) ekle(`profil|${pr.ad}|${pr.stok}`, { grup: 'Profil', malzeme: pr.ad, olcu: `${pr.stok} mm boy`, birim: 'boy' }, (g) => { g.miktar += pr.boy; g.kg += fin(pr.kg) ? pr.kg : 0; g.parcalar.push('kesim planı'); });
  const ham = [...G.values()].map((g) => {
    const out = { ...g, parcalar: [...new Set(g.parcalar)] };
    if (g.grup === 'Sac') { const [w, l] = A.plaka.split('x').map(Number), pa = w * l / 1e6; out.plaka = Math.ceil(g.miktar / pa - 1e-9); out.not = `≈ ${out.plaka} plaka ${w}×${l} (alandan, yerleşim yapılmadı)`; }
    if (g.birim === 'm') { out.stok = Math.ceil(g.miktar * 1000 / A.stokBoy - 1e-9); out.not = `≈ ${out.stok} adet ${A.stokBoy} mm boy (kesim planı yapılmadı)`; }
    return out;
  });
  const SIRA = ['Sac', 'Profil', 'Çubuk (dolu)', 'Boru', 'Blok / plaka parçası'];
  ham.sort((x, y) => SIRA.indexOf(x.grup) - SIRA.indexOf(y.grup) || x.malzeme.localeCompare(y.malzeme, 'tr') || (x.T ?? x.D ?? 0) - (y.T ?? y.D ?? 0));
  // hazır parçalar: tür + kod (yoksa ad + üretici)
  const H = new Map();
  for (const it of kalemler) {
    if (!it || !KINDS[it.kind]) continue;
    const k = it.kind + '|' + (it.kod ? 'k:' + it.kod : 'a:' + it.ad + '|' + (it.uretici || ''));
    const g = H.get(k) || { tur: KINDS[it.kind].ad, ad: it.ad, kod: it.kod || '', uretici: it.uretici || '', adet: 0, fiyat: fin(it.fiyat) ? it.fiyat : null };
    g.adet += (fin(it.adet) && it.adet > 0 ? it.adet : 1) * Q;
    if (g.fiyat == null && fin(it.fiyat)) g.fiyat = it.fiyat;
    H.set(k, g);
  }
  const hazir = [...H.values()].map((g) => ({ ...g, tutar: g.fiyat != null ? g.fiyat * g.adet : null }));
  const fiyatsiz = hazir.filter((g) => g.fiyat == null).length;
  return { A, ham, hazir, toplamKg: ham.reduce((t, g) => t + g.kg, 0), hazirTutar: hazir.reduce((t, g) => t + (g.tutar || 0), 0), fiyatsiz, atlanan: atl };
}
const miktarYazi = (g) => (g.birim === 'adet' || g.birim === 'boy' ? String(r0(g.miktar)) : t1(g.miktar)) + ' ' + g.birim;
export function satinCSV(S) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const para = (v) => (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
  const L = [['Satın alma listesi', S.A.adet + ' makine için'], [], ['HAMMADDE'], ['Grup', 'Malzeme', 'Ölçü', 'Miktar', 'Birim', 'Yaklaşık kg', 'Not', 'Parçalar']];
  for (const g of S.ham) L.push([g.grup, g.malzeme, g.olcu, g.birim === 'adet' || g.birim === 'boy' ? r0(g.miktar) : para(g.miktar), g.birim, para(g.kg), g.not || '', g.parcalar.join(', ')]);
  L.push([], ['HAZIR PARÇALAR'], ['Tür', 'Ad', 'Ürün kodu', 'Üretici', 'Adet', 'Birim fiyat (TL)', 'Tutar (TL)']);
  for (const g of S.hazir) L.push([g.tur, g.ad, g.kod, g.uretici, g.adet, para(g.fiyat), para(g.tutar)]);
  return '﻿' + L.map((l) => l.map(q).join(';')).join('\r\n') + '\r\n';
}
export function satinRapor(S, ad = '') {
  const L = ['ÇİZİM ATÖLYESİ — SATIN ALMA LİSTESİ', (ad ? ad + ' · ' : '') + S.A.adet + ' makine için', ''];
  L.push('HAMMADDE');
  if (!S.ham.length) L.push('  Modelde hammaddesi hesaplanabilen parça yok.');
  let grup = null;
  for (const g of S.ham) { if (g.grup !== grup) { grup = g.grup; L.push('  ' + grup); } L.push(`    ${g.malzeme} — ${g.olcu}: ${miktarYazi(g)} · ≈ ${t1(g.kg)} kg${g.not ? ' · ' + g.not : ''}`, `      (${g.parcalar.join(', ')})`); }
  L.push(`  Toplam hammadde ≈ ${t1(S.toplamKg)} kg`, '', 'HAZIR PARÇALAR (ürün ağacından)');
  if (!S.hazir.length) L.push('  Ürün ağacında bileşen yok.');
  for (const g of S.hazir) L.push(`  ${g.adet} × ${g.ad}${g.kod ? ' · ' + g.kod : ''}${g.uretici ? ' · ' + g.uretici : ''} (${g.tur})${g.tutar != null ? ' · ' + t1(g.tutar) + ' TL' : ''}`);
  if (S.hazir.length) L.push(`  Fiyatı girilen hazır parçaların toplamı ${t1(S.hazirTutar)} TL` + (S.fiyatsiz ? ` (${S.fiyatsiz} kalemin fiyatı yok)` : ''));
  if (S.atlanan.length) L.push('', 'LİSTEYE GİRMEYENLER', ...S.atlanan.map((x) => '  ' + x));
  L.push('', 'VARSAYIMLAR', `  İşleme payı her yüzde ${S.A.pay} mm · testere kesim payı ${S.A.testere} mm · sac yerleşim firesi %${S.A.sacFire} · çubuk çapı bir üst standart çapa yuvarlandı.`,
    '  Plaka ve boy sayıları alandan / toplam boydan yaklaşıktır; kesin sayı için sac yerleşimi ve profil kesim planı yapılmalıdır. Ağırlıklar teoriktir.');
  return L;
}
