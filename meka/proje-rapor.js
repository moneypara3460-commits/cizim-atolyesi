// Mekatronik Mühendisliği — tek dosyada proje hesap raporu: kapak, içindekiler, seçilen hesapların raporları, sayfa numarası.
// Sayfalama saf (tests/meka-proje-rapor.test.mjs); PDF çizimi tx/pdf.js ile.
export const SATIR = 56, GEN = 112, ICINDEKILER_SATIR = 40;
export function sar(s, gen = GEN) {   // uzun satırı kelime sınırında böl; devam satırları girintili
  const out = []; let cur = String(s ?? '');
  while (cur.length > gen) { let k = cur.lastIndexOf(' ', gen); if (k < gen * 0.5) k = gen; out.push(cur.slice(0, k)); cur = '     ' + cur.slice(k).trimStart(); }
  out.push(cur); return out;
}
// bolumler: [{ ad, grup, satirlar: [..] }] → sayfalar (kapak 1, içindekiler, sonra her bölüm yeni sayfadan)
export function sayfala(bolumler, satir = SATIR) {
  const B = bolumler.filter((b) => b && Array.isArray(b.satirlar) && b.satirlar.length);
  const icS = Math.max(1, Math.ceil(B.length / ICINDEKILER_SATIR)), sayfalar = [], ic = [];
  let no = 1 + icS;
  for (const b of B) {
    const L = b.satirlar.flatMap((s) => sar(s));
    ic.push({ ad: b.ad, grup: b.grup || '', sayfa: no + 1 });
    for (let i = 0; i < L.length; i += satir) { sayfalar.push({ bolum: b.ad, satirlar: L.slice(i, i + satir) }); no++; }
  }
  return { sayfalar, icindekiler: ic, icSayfa: icS, toplam: 1 + icS + sayfalar.length };
}
export function raporPDF(bolumler, { pdfDoc, pdfText, proje = '', tarih = new Date() }) {
  const S = sayfala(bolumler), T = pdfText, doc = pdfDoc(), N = S.toplam;
  let sayfaNo = 0;
  const yeni = () => { const p = doc.page(210, 297); sayfaNo++; p.color(0.4, 0.4, 0.4); p.text(14, 8, 7, T(`Çizim Atölyesi - ${proje || 'proje'} - Mekatronik hesap raporu`)); p.text(176, 8, 7, T(`Sayfa ${sayfaNo} / ${N}`)); p.color(0, 0, 0); return p; };
  // kapak
  let p = yeni();
  p.text(20, 220, 22, T('MEKATRONİK HESAP RAPORU')); p.lineWidth(0.6); p.line(20, 214, 190, 214);
  p.text(20, 200, 14, T(proje || 'Proje'));
  p.text(20, 190, 10, T('Tarih: ' + tarih.toLocaleDateString('tr-TR')));
  p.text(20, 183, 10, T(`${S.icindekiler.length} hesap, ${N} sayfa`));
  const uyari = ['Bu rapor Çizim Atölyesi uygulamasındaki ön tasarım hesaplarından oluşturulmuştur.', 'Katalog değerleri kullanıcı tarafından girilmiştir; örnek değerler temsilîdir.', 'Seçimler, üretimden önce yetkin mühendis ve üretici onayıyla kesinleşmelidir.'];
  uyari.forEach((u, i) => p.text(20, 60 - i * 6, 8.5, T(u)));
  // içindekiler
  for (let k = 0; k < S.icSayfa; k++) {
    p = yeni(); p.text(14, 280, 13, T('İÇİNDEKİLER')); let y = 268, grup = null;
    for (const e of S.icindekiler.slice(k * ICINDEKILER_SATIR, (k + 1) * ICINDEKILER_SATIR)) {
      if (e.grup !== grup) { grup = e.grup; if (grup) { p.color(0.3, 0.3, 0.3); p.text(14, y, 8.5, T(grup.toUpperCase())); p.color(0, 0, 0); y -= 5.5; } }
      const no = S.icindekiler.indexOf(e) + 1; p.text(18, y, 10, T(`${no}. ${e.ad}`)); p.text(186, y, 10, T(String(e.sayfa))); p.lineWidth(0.1); p.dash && p.dash([0.6, 1.2]); p.line(110, y + 0.8, 184, y + 0.8); p.dash && p.dash([]); y -= 5.5;
    }
  }
  // bölümler
  for (const sf of S.sayfalar) {
    p = yeni(); let y = 283;
    for (const s of sf.satirlar) { const t = T(s), baslik = /^[A-ZÇĞİÖŞÜ0-9 ()—–/.-]+$/.test(t.trim()) && t.trim().length > 2; p.text(14, y, baslik ? 9.5 : 8.3, t); y -= baslik ? 4.9 : 4.6; }
  }
  return new Blob([doc.build()], { type: 'application/pdf' });
}
