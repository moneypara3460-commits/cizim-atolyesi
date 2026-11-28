// Mekatronik Mühendisliği — makine teklifi: imalat (Maliyet sekmesinden) + satın alınan parçalar + işçilik + genel gider + kâr + KDV.
// Saf hesap (tests/meka-teklif.test.mjs). İLKE (cost.js ile aynı): hiçbir fiyat uydurulmaz; fiyatı girilmeyen kalem "eksik" sayılır ve toplamın
// eksik olduğu açıkça yazılır.
//   doğrudan maliyet = satın alma Σ(adet × birim) + imalat + (montaj + devreye alma saati) × saat ücreti + ek giderler
//   maliyet = doğrudan × (1 + genel gider %); satış (KDV hariç) = maliyet × (1 + kâr %); KDV = satış × KDV %. Hepsi bir makine içindir; × makine adedi.
const tf = (v, d = 2) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const kalemYeni = (o = {}) => ({ ad: 'Kalem', kod: '', adet: 1, birim: 0, tur: 'satin', itemId: null, ...o });
export const TUR = [['satin', 'Satın alma'], ['hizmet', 'Dış hizmet (boya, kaplama, ısıl işlem…)']];
export const TEKLIF_DEFAULTS = { musteri: '', kalemler: [], imalatKaynak: 'elle', imalat: 0, montajSaat: 0, devreyeSaat: 0, saatUcret: 0, ekGider: 0, genel: 15, kar: 20, kdv: 20, makine: 1, gecerlilik: 15, teslim: '' };
// "Poşet makinesi" şablonu: miktarlar temsilî, fiyatlar BOŞ (kullanıcı tedarikçiden girer)
export const TEKLIF_ORNEK = () => ({ ...TEKLIF_DEFAULTS, musteri: '', imalatKaynak: 'elle', montajSaat: 40, devreyeSaat: 8, kalemler: [
  kalemYeni({ ad: 'Servo motor + sürücü', adet: 1 }), kalemYeni({ ad: 'PLC + HMI', adet: 1 }), kalemYeni({ ad: 'Pnömatik valf adası', adet: 1 }),
  kalemYeni({ ad: 'Pnömatik silindir', adet: 4 }), kalemYeni({ ad: 'Sensör', adet: 6 }), kalemYeni({ ad: 'Elektrik panosu malzemesi', adet: 1 }),
  kalemYeni({ ad: 'Elektrostatik boya', adet: 1, tur: 'hizmet' }),
] });
export function teklifSanitize(o) {
  const x = o && typeof o === 'object' ? o : {}, D = TEKLIF_DEFAULTS, out = {};
  for (const k of Object.keys(D)) if (k !== 'kalemler') out[k] = typeof D[k] === 'number' ? num(x[k], D[k]) : (typeof x[k] === 'string' ? x[k].slice(0, 200) : D[k]);
  if (out.imalatKaynak !== 'model') out.imalatKaynak = 'elle';
  out.makine = Math.max(1, Math.round(out.makine));
  out.kalemler = (Array.isArray(x.kalemler) ? x.kalemler : []).slice(0, 200).map((k) => {
    const y = k && typeof k === 'object' ? k : {}, d = kalemYeni();
    return { ad: typeof y.ad === 'string' ? y.ad.slice(0, 80) : d.ad, kod: typeof y.kod === 'string' ? y.kod.slice(0, 60) : '', adet: Math.max(0, num(y.adet, 1)), birim: Math.max(0, num(y.birim, 0)), tur: y.tur === 'hizmet' ? 'hizmet' : 'satin', itemId: Number.isInteger(y.itemId) ? y.itemId : null };
  });
  return out;
}
// ürün ağacından kalem ekle (aynı bileşen ikinci kez eklenmez)
export function agactanEkle(t, items) {
  let n = 0;
  for (const it of items || []) {
    if (t.kalemler.some((k) => k.itemId === it.id)) continue;
    t.kalemler.push(kalemYeni({ ad: it.ad || 'Bileşen', kod: [it.uretici, it.kod].filter(Boolean).join(' '), adet: Number(it.adet) > 0 ? Number(it.adet) : 1, birim: Number(it.fiyat) > 0 ? Number(it.fiyat) : 0, itemId: it.id })); n++;
  }
  return n;
}
// ürün ağacındaki fiyatları teklife al (bileşene bağlı kalemler); değişen kalem sayısı
export function fiyatlariAl(t, items) {
  let n = 0;
  for (const k of t.kalemler) { const it = (items || []).find((i) => i.id === k.itemId); if (it && Number(it.fiyat) > 0 && it.fiyat !== k.birim) { k.birim = it.fiyat; n++; } }
  return n;
}
// teklifte girilen fiyatı bileşene yaz (ürün ağacı ve oradan kütüphane aynı fiyatı kullanır)
export function fiyatiYaz(kalem, items) { const it = (items || []).find((i) => i.id === kalem.itemId); if (it && kalem.birim > 0) { it.fiyat = kalem.birim; return true; } return false; }
// imalat: { total, complete, eksik, adet } (Maliyet sekmesi) — model seçiliyse makine başına birim maliyet kullanılır
export function teklifHesap(g0, imalatModel = null) {
  const g = teklifSanitize(g0), eksik = [];
  const satin = g.kalemler.filter((k) => k.tur === 'satin'), hiz = g.kalemler.filter((k) => k.tur === 'hizmet');
  const top = (L) => L.reduce((a, k) => a + k.adet * k.birim, 0);
  for (const k of g.kalemler) if (k.adet > 0 && !(k.birim > 0)) eksik.push(`${k.ad}: birim fiyat`);
  let imalat = g.imalat, imalatNot = 'elle girildi';
  if (g.imalatKaynak === 'model') {
    if (imalatModel && Number.isFinite(imalatModel.unit)) { imalat = imalatModel.unit; imalatNot = `Maliyet sekmesinden (${imalatModel.adet} adet partide birim)${imalatModel.complete ? '' : ' — EKSİK fiyatlar var'}`; if (!imalatModel.complete) eksik.push('İmalat: Maliyet sekmesinde fiyatı girilmeyen kalemler'); }
    else { imalat = 0; imalatNot = 'Maliyet sekmesi hesaplanamadı (modelde parça yok)'; eksik.push('İmalat maliyeti'); }
  }
  const saat = g.montajSaat + g.devreyeSaat;
  if (saat > 0 && !(g.saatUcret > 0)) eksik.push('İşçilik saat ücreti');
  const T = { satin: top(satin), hizmet: top(hiz), imalat, iscilik: saat * g.saatUcret, ek: g.ekGider };
  const dogrudan = T.satin + T.hizmet + T.imalat + T.iscilik + T.ek, genel = dogrudan * g.genel / 100, maliyet = dogrudan + genel, kar = maliyet * g.kar / 100;
  const satis = maliyet + kar, toplam = satis * g.makine, kdv = toplam * g.kdv / 100;
  const pay = dogrudan > 0 ? Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v / dogrudan])) : {};
  return { g, T, dogrudan, genel, maliyet, kar, satis, toplam, kdv, genelToplam: toplam + kdv, pay, imalatNot, eksik, tamam: !eksik.length && dogrudan > 0 };
}
export function teklifRapor(r, ad = '', tarih = new Date()) {
  const g = r.g, tl = (v) => tf(v) + ' TL', L = ['TEKLİF', ad, ''];
  L.push(`Tarih: ${tarih.toLocaleDateString('tr-TR')}${g.musteri ? ' · Müşteri: ' + g.musteri : ''} · Geçerlilik: ${g.gecerlilik} gün${g.teslim ? ' · Teslim: ' + g.teslim : ''}`, '');
  if (!r.tamam) L.push('UYARI: Teklif EKSİK — fiyatı girilmeyen kalemler var:', ...r.eksik.map((e) => '  • ' + e), '');
  L.push('KALEMLER (bir makine)');
  for (const k of r.g.kalemler) L.push(`  ${k.ad}${k.kod ? ' (' + k.kod + ')' : ''} · ${k.adet} × ${k.birim > 0 ? tl(k.birim) : 'fiyat yok'} = ${tl(k.adet * k.birim)}${k.tur === 'hizmet' ? ' [hizmet]' : ''}`);
  L.push(`  İmalat (parçalar): ${tl(r.T.imalat)} — ${r.imalatNot}`, `  İşçilik: montaj ${g.montajSaat} sa + devreye alma ${g.devreyeSaat} sa × ${tl(g.saatUcret)} = ${tl(r.T.iscilik)}`);
  if (r.T.ek) L.push(`  Ek giderler: ${tl(r.T.ek)}`);
  L.push('', 'ÖZET', `  Doğrudan maliyet ${tl(r.dogrudan)} · genel gider %${g.genel} ${tl(r.genel)} · maliyet ${tl(r.maliyet)}`, `  Kâr %${g.kar} ${tl(r.kar)} · birim satış (KDV hariç) ${tl(r.satis)}`,
    `  ${g.makine} makine: ${tl(r.toplam)} + KDV %${g.kdv} ${tl(r.kdv)} = GENEL TOPLAM ${tl(r.genelToplam)}`,
    '', 'Fiyatlar kullanıcı tarafından girilmiştir; uygulama piyasa fiyatı kullanmaz. Teklif vermeden önce tedarikçi fiyatlarını ve süreleri doğrulayın.');
  return L;
}
