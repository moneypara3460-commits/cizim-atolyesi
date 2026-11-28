// Çalıştır: node tests/meka-proje-rapor.test.mjs — tek dosyada proje raporu (sayfalama, içindekiler, PDF)
import assert from 'node:assert/strict';
import { sar, sayfala, raporPDF, SATIR, GEN, ICINDEKILER_SATIR } from '../meka/proje-rapor.js';
import { pdfDoc } from '../tx/pdf.js';

let fail = 0;
const t = async (name, fn) => { try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const satirlar = (n) => Array.from({ length: n }, (_, i) => 'Satır ' + (i + 1));

await t('Satır sarma: uzun satır kelime sınırında bölünür, devamı girintili; kısa satır aynen', () => {
  assert.deepEqual(sar('kısa'), ['kısa']);
  const L = sar(('kelime ').repeat(40).trim()); assert.ok(L.length > 1 && L.every((s) => s.length <= GEN) && L[1].startsWith('     '));
  assert.equal(L.join(' ').replace(/\s+/g, ' ').trim(), ('kelime ').repeat(40).trim());
});
await t('Sayfalama: kapak + içindekiler, her bölüm yeni sayfadan, içindekiler sayfa numaraları doğru; boş bölüm atlanır', () => {
  const S = sayfala([{ ad: 'A', grup: 'G1', satirlar: satirlar(SATIR + 1) }, { ad: 'Boş', satirlar: [] }, { ad: 'B', grup: 'G2', satirlar: satirlar(3) }]);
  assert.equal(S.icSayfa, 1); assert.equal(S.sayfalar.length, 3); assert.equal(S.toplam, 5);
  assert.deepEqual(S.icindekiler.map((e) => [e.ad, e.sayfa]), [['A', 3], ['B', 5]]);
  const cok = sayfala(Array.from({ length: ICINDEKILER_SATIR + 1 }, (_, i) => ({ ad: 'H' + i, satirlar: ['x'] })));
  assert.equal(cok.icSayfa, 2); assert.equal(cok.icindekiler[0].sayfa, 4);
});
await t('PDF: geçerli dosya, sayfa sayısı = toplam, Türkçe metin', async () => {
  const B = [{ ad: 'Mil', grup: 'Hesaplar', satirlar: ['MİL HESABI', ...satirlar(70)] }, { ad: 'Teklif', grup: 'Proje', satirlar: ['TEKLİF', 'Ürün'] }];
  const blob = raporPDF(B, { pdfDoc, pdfText: (s) => s, proje: 'Deneme', tarih: new Date(2026, 10, 28) });
  const txt = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert.ok(txt.startsWith('%PDF'));
  const n = (txt.match(/\/Type\s*\/Page[^s]/g) || []).length; assert.equal(n, sayfala(B).toplam);
});

await t('Resim bölümü: tek yatay sayfa, içindekilerde yer alır, JPEG gömülür', async () => {
  const img = { jpeg: new Uint8Array([255, 216, 255, 217]), w: 400, h: 280 };
  const S = sayfala([{ ad: 'Hesap', satirlar: ['a'] }, { ad: 'Teknik resim', grup: 'Resim', resim: img }]);
  assert.equal(S.toplam, 4); assert.deepEqual(S.icindekiler.map((e) => e.sayfa), [3, 4]); assert.ok(S.sayfalar[1].resim === img);
  const txt = Buffer.from(await raporPDF([{ ad: 'Teknik resim', resim: img }], { pdfDoc, pdfText: (s) => s }).arrayBuffer()).toString('latin1');
  assert.ok(/Subtype \/Image/.test(txt) && /MediaBox \[0 0 841\.89\d* 595\.27\d*\]/.test(txt) && /\/Im0 Do/.test(txt));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
