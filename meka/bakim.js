// Mekatronik Mühendisliği — bakım planı. Projedeki hesaplardan ve bileşenlerden bakım kalemleri, çalışma düzeninden takvim karşılığı.
// Saf hesap (tests/meka-bakim.test.mjs). İLKE: hesaplanan aralık (rulman ömrü) "hesap" olarak işaretlenir; genel uygulamadan gelen aralıklar
// "tipik başlangıç" olarak işaretlenir ve üretici kılavuzu her zaman önceliklidir; üreticiye çok bağlı aralıklar (yağ, gres, filtre elemanı)
// uydurulmaz: "kılavuza göre" bırakılır, kullanıcı girer.
const tf = (v, d = 0) => v.toLocaleString('tr-TR', { maximumFractionDigits: d });
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const BIRIM = [['saat', 'çalışma saati'], ['gun', 'gün'], ['hafta', 'hafta'], ['ay', 'ay'], ['yil', 'yıl']];
const BK = new Set(BIRIM.map((b) => b[0]));
export const BAKIM_DEFAULTS = { saatGun: 16, gunHafta: 5, duzelt: {}, ekler: [] };
export function bakimSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  const duzelt = {};
  for (const [k, v] of Object.entries(x.duzelt && typeof x.duzelt === 'object' ? x.duzelt : {}).slice(0, 200)) if (v && typeof v === 'object') duzelt[String(k).slice(0, 80)] = { aralik: Number.isFinite(+v.aralik) && +v.aralik > 0 ? +v.aralik : null, birim: BK.has(v.birim) ? v.birim : null, kapali: v.kapali === true };
  const ekler = (Array.isArray(x.ekler) ? x.ekler : []).slice(0, 100).map((e) => ({ ad: typeof e?.ad === 'string' ? e.ad.slice(0, 80) : 'Bakım kalemi', is: typeof e?.is === 'string' ? e.is.slice(0, 200) : '', aralik: Number.isFinite(+e?.aralik) && +e.aralik > 0 ? +e.aralik : null, birim: BK.has(e?.birim) ? e.birim : 'ay' }));
  return { saatGun: Math.min(24, Math.max(1, num(x.saatGun, 16))), gunHafta: Math.min(7, Math.max(1, num(x.gunHafta, 5))), duzelt, ekler };
}
// k: { rulmanSaat, kinds: Set, kasnak, pno, konv, guvFonk: [ad], elek, vida }
export function otoKalemler(k) {
  const L = [], ekle = (id, ad, is, aralik, birim, kaynak, not = '') => L.push({ id, ad, is, aralik, birim, kaynak, not });
  ekle('genel', 'Genel temizlik ve görsel kontrol', 'Talaş, toz, ürün artığını temizle; gevşek parça, kaçak, olağan dışı ses var mı bak.', 1, 'gun', 'tipik');
  if (Number.isFinite(k.rulmanSaat) && k.rulmanSaat > 0) ekle('rulman', 'Rulman değişimi', 'Hesaplanan nominal ömür dolunca rulmanı değiştir (ses / ısınma artarsa daha önce).', Math.round(k.rulmanSaat), 'saat', 'hesap', 'Rulman ömrü hesabından (ISO 281).');
  if (k.kinds.has('rulman') || (Number.isFinite(k.rulmanSaat) && k.rulmanSaat > 0)) { ekle('rulman-kontrol', 'Rulman ses ve sıcaklık kontrolü', 'Elle / termometreyle ısınma, kulakla ses kontrolü.', 1, 'ay', 'tipik'); ekle('rulman-yag', 'Rulman gres yağlaması', 'Kapalı (2RS / ZZ) rulmanlar yağlanmaz; açık rulmanlarda gres miktarı ve aralığı üretici kılavuzundan.', null, null, 'kilavuz'); }
  if (k.vida || k.kinds.has('vida')) { ekle('vida-yag', 'Bilyalı vida yağlama', 'Somun yağlama deliğinden; yağ / gres türü ve aralığı üreticiden.', null, null, 'kilavuz'); ekle('vida-kontrol', 'Bilyalı vida temizlik ve boşluk kontrolü', 'Körük / sileceği kontrol et, vida milini temizle, eksenel boşluğu yokla.', 1, 'ay', 'tipik'); }
  if (k.kinds.has('reduktor')) { ekle('reduktor-kontrol', 'Redüktör yağ seviyesi ve sızıntı kontrolü', 'Gösterge / tapadan seviye, keçelerde sızıntı.', 1, 'ay', 'tipik'); ekle('reduktor-yag', 'Redüktör yağ değişimi', 'Yağ türü ve değişim aralığı redüktör etiketinden / kılavuzundan (ömür boyu yağlı olabilir).', null, null, 'kilavuz'); }
  if (k.kinds.has('motor') || k.kinds.has('surucu')) ekle('surucu-fan', 'Motor ve sürücü soğutması', 'Motor kanatları ve sürücü fan / filtresini temizle; hata kayıtlarına bak.', 6, 'ay', 'tipik');
  if (k.kasnak) ekle('kayis', 'Kayış gerginliği ve aşınma kontrolü', 'Gerginlik, çatlak, diş aşınması, kasnak hizası.', 1, 'ay', 'tipik', 'Yeni kayışta ilk çalışma gününden sonra gerginliği yeniden ayarla.');
  if (k.pno > 0 || k.kinds.has('silindir') || k.kinds.has('valf')) {
    ekle('pno-su', 'Şartlandırıcı: filtre suyunu boşalt', 'Otomatik tahliye yoksa elle boşalt; yağlayıcı varsa seviyesine bak.', 1, 'gun', 'tipik');
    ekle('pno-kacak', 'Hava kaçağı kontrolü', 'Makine dururken bağlantıları dinle / köpükle kontrol et; basınç göstergesini oku.', 1, 'ay', 'tipik');
    ekle('pno-filtre', 'Şartlandırıcı filtre elemanı değişimi', 'Basınç düşümü artınca ya da üretici aralığında.', null, null, 'kilavuz');
  }
  if (k.konv) { ekle('konv-bant', 'Konveyör bant gerginliği ve hizası', 'Bant ortada mı, kayıyor mu; germe tertibatı ve kenarlar.', 1, 'hafta', 'tipik'); ekle('konv-tambur', 'Tambur ve rulo yatakları kontrolü', 'Ses, sıcaklık, serbest dönme.', 1, 'ay', 'tipik'); }
  for (const [i, f] of (k.guvFonk || []).entries()) ekle('guv-' + i, 'Güvenlik işlevi testi: ' + f, 'İşlevi gerçekten tetikle (acil stop bas, kapağı aç) ve makinenin güvenli duruma geçtiğini doğrula.', 1, 'hafta', 'tipik', 'Aralığı risk değerlendirmesine göre belirle.');
  if (k.elek) { ekle('elek-pano', 'Elektrik panosu kontrolü', 'Klemens sıkılığı, toz, pano fanı filtresi; kaçak akım rölesinin test düğmesi.', 6, 'ay', 'tipik'); ekle('elek-olcum', 'Topraklama sürekliliği ve yalıtım ölçümü', 'Yetkili elektrikçi tarafından ölçüm ve kayıt (IEC 60204-1 bölüm 18 ölçümleri).', 1, 'yil', 'tipik', 'Periyodik kontrol aralığı ulusal mevzuata göre.'); }
  return L;
}
// takvim karşılığı (gün) ve yılda kaç kez
export function takvimGun(aralik, birim, saatGun, gunHafta) {
  if (!(aralik > 0) || !birim) return null;
  if (birim === 'saat') return aralik / saatGun * 7 / gunHafta;   // takvim günü
  return aralik * { gun: 7 / gunHafta, hafta: 7, ay: 30.44, yil: 365.25 }[birim];
}
export function periyotAd(g) { if (g == null) return 'Kılavuza göre'; if (g <= 1.5) return 'Günlük'; if (g <= 10) return 'Haftalık'; if (g <= 45) return 'Aylık'; if (g <= 200) return '3–6 aylık'; if (g <= 400) return 'Yıllık'; return 'Uzun aralıklı (ömür)'; }
const SIRA = ['Günlük', 'Haftalık', 'Aylık', '3–6 aylık', 'Yıllık', 'Uzun aralıklı (ömür)', 'Kılavuza göre'];
export function bakimPlan(g0, k) {
  const g = bakimSanitize(g0), R = [];
  for (const o of otoKalemler(k)) {
    const d = g.duzelt[o.id] || {}; if (d.kapali) continue;
    const aralik = d.aralik ?? o.aralik, birim = d.birim ?? o.birim;
    R.push({ ...o, aralik, birim, kaynak: d.aralik != null ? 'kullanici' : o.kaynak });
  }
  g.ekler.forEach((e, i) => R.push({ id: 'ek-' + i, ad: e.ad, is: e.is, aralik: e.aralik, birim: e.aralik ? e.birim : null, kaynak: 'kullanici', not: '' }));
  for (const r of R) { r.gun = takvimGun(r.aralik, r.birim, g.saatGun, g.gunHafta); r.periyot = periyotAd(r.gun); r.yilda = r.gun ? 365.25 / r.gun : 0; }
  R.sort((a, b) => SIRA.indexOf(a.periyot) - SIRA.indexOf(b.periyot) || (a.gun ?? 1e9) - (b.gun ?? 1e9));
  const gruplar = SIRA.map((p) => ({ periyot: p, kalemler: R.filter((r) => r.periyot === p) })).filter((x) => x.kalemler.length);
  const kapali = Object.entries(g.duzelt).filter(([, v]) => v.kapali).map(([k2]) => k2);
  return { g, R, gruplar, kapali, eksik: R.filter((r) => r.kaynak === 'kilavuz' && !r.aralik).length };
}
export const aralikYazi = (r) => (r.aralik ? `${tf(r.aralik)} ${BIRIM.find((b) => b[0] === r.birim)[1]}` : 'üretici kılavuzuna göre');
export function bakimRapor(p, ad = '') {
  const g = p.g, L = ['ÇİZİM ATÖLYESİ — BAKIM PLANI', ad, '', `Çalışma düzeni: günde ${g.saatGun} saat, haftada ${g.gunHafta} gün. Aralıklar ilk hangisi dolarsa.`, ''];
  const etiket = { hesap: '[hesap]', tipik: '[tipik başlangıç]', kilavuz: '[kılavuza göre]', kullanici: '[kullanıcı]' };
  for (const gr of p.gruplar) {
    L.push(gr.periyot.toUpperCase());
    for (const r of gr.kalemler) L.push(`  • ${r.ad} — ${aralikYazi(r)}${r.gun && r.birim === 'saat' ? ` (≈ ${tf(r.gun / 30.44, 1)} ay)` : ''} ${etiket[r.kaynak]}`, `      ${r.is}${r.not ? ' ' + r.not : ''}`);
    L.push('');
  }
  L.push('BAKIM KAYIT FORMU', '  Tarih        | Kalem                              | Yapılan iş / bulgu                   | Yapan    | İmza', ...Array.from({ length: 12 }, () => '  ____________ | __________________________________ | ____________________________________ | ________ | _____'),
    '', 'NOT', '  [hesap] aralıklar projedeki hesaptan gelir. [tipik başlangıç] aralıklar genel uygulamadır; bileşen üreticisinin kılavuzu her zaman önceliklidir.',
    '  [kılavuza göre] kalemlerin aralığını üretici kılavuzundan gir. Güvenlik işlevi testi ve elektrik ölçümleri risk değerlendirmesine ve ulusal mevzuata göre belirlenir.');
  return L;
}
