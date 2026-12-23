// "Nasıl yaparım?" konularından indirilebilir kullanım kılavuzu (PDF). Bölümleme saf (tests/yardim.test.mjs);
// PDF çizimi Mekatronik proje raporunun sayfalayıcısıyla (meka/proje-rapor.js + tx/pdf.js), yalnız düğmeye basınca yüklenir.
import { metinDil, dilKodu } from '../dil/cikti.js?v=20261225a';
const BOLUMLER = [
  ['m-', 'Makine ve Mühendislik: 3B çizim, resim, üretim'],
  ['k-', 'Mekatronik hesaplar'],
  ['c-', 'CNC: freze, 4 / 5 eksen, torna'],
  ['t-', 'Tekstil ve Moda'],
  ['a-', 'Ayakkabı Modelhanesi'],
];
// PDF yazı tipinde olmayan işaretler: anlamlı olanlar yazıya çevrilir, süs (emoji) atılır
const ESLE = { '➕': '+', 'ƒ': 'f', '✕': 'x', '→': '->', '←': '<-', '↔': '<->', '↕': '^v', '≤': '<=', '≥': '>=', '≈': '~', '’': "'", '‘': "'", '“': '"', '”': '"', '·': '-', '•': '-', '✓': 'tamam', '✗': 'x', '±': '+/-', '°': '°', '₁': '1', '₂': '2', '¹': '1', '²': '2', '³': '3', 'π': 'pi', 'Δ': 'D', 'σ': 's', 'τ': 't', 'Σ': 'Toplam' };
export function pdfYazi(s) {
  return String(s ?? '').normalize('NFC').replace(/./gu, (c) => {
    if (ESLE[c] != null) return ESLE[c];
    const n = c.codePointAt(0);
    if (n <= 0xff || [0x11e, 0x11f, 0x130, 0x131, 0x15e, 0x15f, 0x2026, 0x2014, 0x2013].includes(n)) return c;
    return '';
  }).replace(/\s{2,}/g, ' ').trim();
}
export function kilavuzBolumleri(konular) {
  return BOLUMLER.map(([on, ad]) => {
    const K = konular.filter((k) => k.id.startsWith(on));
    const satirlar = [], Y = (s) => pdfYazi(metinDil(s)), yerel = dilKodu() === 'tr' ? 'tr-TR' : 'en-US';   // önce çevir (sözlük anahtarı simgeli metindir), sonra yazı tipine uydur
    for (const k of K) {
      satirlar.push(Y(k.baslik).toLocaleUpperCase(yerel), Y(k.ozet));
      (k.adimlar || []).forEach((a, i) => satirlar.push(`  ${i + 1}. ${Y(a)}`));
      for (const i of k.ipucu || []) satirlar.push(`  ${metinDil('İpucu')}: ` + Y(i));
      satirlar.push('');
    }
    return { ad: metinDil(ad), grup: '', satirlar };
  }).filter((b) => b.satirlar.length);
}
export async function kilavuzPDF(konular) {
  const [{ pdfDoc }, { raporPDF }] = await Promise.all([import('../tx/pdf.js?v=20261225a'), import('../meka/proje-rapor.js?v=20261225a')]);
  return raporPDF(kilavuzBolumleri(konular), {
    pdfDoc, pdfText: (s) => pdfYazi(metinDil(s)), proje: 'Kullanım kılavuzu', baslik: 'KULLANIM KILAVUZU', altBaslik: 'Kullanım kılavuzu',
    uyari: ['Bu kılavuz uygulamadaki "Nasıl yaparım?" konularından otomatik derlenmiştir; uygulama güncellendikçe yenisini indir.', 'Ekrandaki düğme adları yeni arayüze göredir; eski arayüzde aynı düğmeler üst çubuktadır.'],
  });
}
