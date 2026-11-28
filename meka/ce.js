// Mekatronik Mühendisliği — CE teknik dosyası taslağı. Saf (tests/meka-ce.test.mjs).
// Makine Direktifi 2006/42/AT Ek VII A (19 Ocak 2027'ye kadar piyasaya sürülen makineler) ve Makine Tüzüğü (AB) 2023/1230 Ek IV
// (20 Ocak 2027'den itibaren) teknik dosya içeriğinin ana başlıkları; uygulamadaki hesap ve kayıtlar ilgili başlığa yerleştirilir,
// uygulamanın üretemediği belgeler (kullanım kılavuzu, deney raporları, seri üretim önlemleri) "eksik" olarak listelenir.
// Bu bir hazırlık yardımcısıdır: uygunluk değerlendirmesinin ve beyanın sorumluluğu imalatçıdadır.
const str = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');
export const CE_ALAN = [['ad', 'Makinenin adı / ticari adı'], ['model', 'Model / tip'], ['seriNo', 'Seri numarası'], ['yil', 'İmal yılı'], ['islev', 'Genel tanım ve işlevi'], ['imalatci', 'İmalatçının unvanı'], ['adres', 'İmalatçının adresi'], ['yetkili', 'Teknik dosyayı derlemeye yetkili kişi (ad, adres)'], ['imzaYetkili', 'Beyanı imzalayan (ad, unvan)'], ['yer', 'Beyan yeri']];
export function ceSanitize(o) { const x = o && typeof o === 'object' ? o : {}, r = {}; for (const [k] of CE_ALAN) r[k] = str(x[k], k === 'islev' ? 600 : 200); return r; }
export function duzenleme(tarih = new Date()) {
  const yeni = tarih >= new Date(2027, 0, 20);
  return yeni ? { ad: 'Makine Tüzüğü (AB) 2023/1230', ek: 'Ek IV', beyan: 'AB Uygunluk Beyanı (Ek V)', isaret: 'Makine Tüzüğü (AB) 2023/1230' }
    : { ad: 'Makine Direktifi 2006/42/AT (Türkiye: Makine Emniyeti Yönetmeliği)', ek: 'Ek VII A', beyan: 'AT Uygunluk Beyanı (Ek II 1.A)', isaret: '2006/42/AT', not: '20 Ocak 2027\'den itibaren piyasaya sürülen makineler için Makine Tüzüğü (AB) 2023/1230 (Ek IV) uygulanır.' };
}
// k: projeden kanıt { guvTehlike, guvFonk, elekYuk, hesapSayi, bakim, resim, plc, standartlar: [..] }
export function ceKontrol(ce, k) {
  const c = ceSanitize(ce), L = [], ekle = (ad, durum, nerede) => L.push({ ad, durum, nerede });
  ekle('Makinenin genel tanımı', c.ad && c.islev ? 'var' : 'eksik', c.ad && c.islev ? 'Makine bilgileri' : 'Makine adı ve genel tanımını doldur');
  ekle('Genel montaj resmi', k.resim ? 'var' : 'eksik', k.resim ? 'Resim sekmesi (teknik resim)' : 'Resim sekmesinde montaj resmi oluştur');
  ekle('Kumanda devresi şemaları ve açıklaması', k.elekYuk ? 'kismen' : 'eksik', k.elekYuk ? 'Elektrik: tek hat şeması, kablo / klemens listesi' + (k.plc ? ' · PLC sinyal ve adım listesi' : '') + ' (ayrıntılı devre şeması ayrıca eklenmeli)' : 'Elektrik ve PLC sekmeleri boş');
  ekle('Hesap notları (ayrıntılı resimler, hesaplar)', k.hesapSayi ? 'var' : 'eksik', k.hesapSayi ? `${k.hesapSayi} hesap raporu` : 'Hesap yok');
  ekle('Risk değerlendirmesi (tehlikeler, önlemler, kalan riskler)', k.guvTehlike ? 'var' : 'eksik', k.guvTehlike ? `Güvenlik sekmesi: ${k.guvTehlike} tehlike${k.guvFonk ? `, ${k.guvFonk} güvenlik işlevi` : ''}` : 'Güvenlik sekmesinde risk değerlendirmesi yap (ISO 12100)');
  ekle('Uygulanan standartlar ve teknik şartnameler', k.standartlar.length ? 'var' : 'eksik', k.standartlar.length ? `${k.standartlar.length} standart (aşağıdaki liste)` : '—');
  ekle('Deney / muayene raporları', 'eksik', 'Ölçüm ve deney sonuçlarını (gürültü, elektrik ölçümleri, işlev testleri) ekle');
  ekle('Kullanım kılavuzu', k.bakim ? 'kismen' : 'eksik', k.bakim ? 'Bakım planı hazır; kullanım kılavuzunun geri kalanı (kurulum, kullanım, güvenlik uyarıları) ayrıca hazırlanmalı' : 'Kullanım kılavuzu hazırlanmalı');
  ekle('Uygunluk beyanı', c.imalatci && c.ad ? 'taslak' : 'eksik', c.imalatci && c.ad ? 'Taslak bu dosyanın sonunda; imzalanarak düzenlenmeli' : 'İmalatçı ve makine bilgilerini doldur');
  ekle('Seri üretimde uygunluğu sağlayan iç önlemler', 'eksik', 'Seri üretiliyorsa kalite kontrol önlemlerini ekle');
  return { L, tam: L.every((x) => x.durum === 'var'), eksik: L.filter((x) => x.durum === 'eksik').length };
}
// uygulamadaki modüllerin dayandığı standartlar (yalnız kullanılan bölümler)
export function standartlar(k) {
  const S = [['ISO 12100:2010', 'Makine emniyeti — Tasarım için genel prensipler — Risk değerlendirmesi ve risk azaltma', k.guvTehlike]];
  S.push(['EN ISO 13849-1:2023', 'Kumanda sistemlerinin emniyetle ilgili parçaları — Tasarım için genel prensipler', k.guvFonk]);
  S.push(['IEC 60204-1', 'Makinelerin elektrik donanımı — Genel kurallar', k.elekYuk || k.guvTehlike]);
  S.push(['ISO 281:2007', 'Rulmanlar — Dinamik yük sayıları ve nominal ömür', k.rulman]);
  S.push(['ISO 6336 (sadeleştirilmiş)', 'Düz ve helisel dişlilerin taşıma kapasitesi hesabı', k.disli]);
  S.push(['VDI 2230 (sadeleştirilmiş)', 'Cıvatalı bağlantıların sistematik hesabı', k.civata]);
  S.push(['EN 1993-1-8', 'Çelik yapıların tasarımı — Birleşimler (kaynak)', k.kaynak]);
  S.push(['EN 13906-1', 'Silindirik helisel basma yayları — Hesap ve tasarım', k.yay]);
  return S.filter((x) => x[2]).map(([no, ad]) => ({ no, ad }));
}
export function beyanTaslak(ce, std, tarih = new Date()) {
  const c = ceSanitize(ce), d = duzenleme(tarih), bos = (v) => v || '______________________';
  return [d.beyan.toUpperCase() + ' (TASLAK)', '',
    `İmalatçı: ${bos(c.imalatci)}`, `Adres: ${bos(c.adres)}`, `Teknik dosyayı derlemeye yetkili kişi: ${bos(c.yetkili)}`, '',
    `Makine: ${bos(c.ad)} · Model / tip: ${bos(c.model)} · Seri no: ${bos(c.seriNo)} · İmal yılı: ${bos(c.yil)}`, `İşlevi: ${bos(c.islev)}`, '',
    `Yukarıda tanımlanan makinenin ${d.ad} hükümlerine uygun olduğunu beyan ederiz.`,
    'Diğer ilgili mevzuat (uygulanıyorsa): Elektromanyetik Uyumluluk 2014/30/AB · ______________________', '',
    'Uygulanan uyumlaştırılmış standartlar / teknik şartnameler:', ...(std.length ? std.map((s) => `  ${s.no} — ${s.ad}`) : ['  ______________________']), '',
    `Yer ve tarih: ${bos(c.yer)}, ____ / ____ / ________`, `İmza: ______________________   Ad, unvan: ${bos(c.imzaYetkili)}`, '',
    'Not: Bu taslak teknik dosya hazırlığı içindir. Makinenin kategorisine göre (2006/42/AT Ek IV · 2023/1230 Ek I) onaylanmış kuruluş katılımı gerekebilir.',
    ...(d.not ? ['Not: ' + d.not] : [])];
}
export function ceGiris(ce, kontrol, std, tarih = new Date()) {
  const c = ceSanitize(ce), d = duzenleme(tarih), etk = { var: 'VAR', kismen: 'KISMEN', taslak: 'TASLAK', eksik: 'EKSİK' };
  return ['TEKNİK DOSYA — İÇERİK VE DURUM', `Düzenleme: ${d.ad} · teknik dosya içeriği: ${d.ek}`, ...(d.not ? [d.not] : []), '',
    'MAKİNE BİLGİLERİ', ...CE_ALAN.map(([k, a]) => `  ${a}: ${c[k] || '—'}`), '',
    'İÇERİK KONTROL LİSTESİ', ...kontrol.L.map((x) => `  [${etk[x.durum]}] ${x.ad} — ${x.nerede}`), '',
    'UYGULANAN STANDARTLAR', ...(std.length ? std.map((s) => `  ${s.no} — ${s.ad}`) : ['  —']), '',
    'NOT', '  Bu dosya Çizim Atölyesi\'ndeki kayıtlardan derlenmiş bir taslaktır. Eksik işaretli belgeler eklenmeden teknik dosya tamamlanmış sayılmaz.',
    '  Uygunluk değerlendirmesinin, beyanın ve CE işaretlemesinin sorumluluğu imalatçıdadır.'];
}
