// Türkçe ve İngilizce programın yalnız AÇIKLAMA metninde ayrıştığını kanıtlar (cam / cam5 / lathe testleri kullanır).
import assert from 'node:assert/strict';
const parca = (l) => { const ac = []; let k = l.replace(/\([^()]*\)/g, (m) => { ac.push(m.slice(1, -1)); return '()'; }); const i = k.indexOf(';'); if (i >= 0) { ac.push(k.slice(i + 1).trim()); k = k.slice(0, i + 1); } return { k, ac }; };
const TURKCE = /\b(TAKIM|KESIM|KESME|KURU|CALISTIRMA|HAVADA|YAPMAZ|SIFIR|STOK|HAM|PARCA|MAKINE|KUMANDA|ILERLEME|GECISLER|SATIRLAR|DEGERLERI|YUKARI|EN AZ|UZERINDEN|USTUNDEN|SOGUTMA|KAPALI|GERI|CEKME|BOY|YAP|KONTROL ET|DENE|VE|ILE|EKSEN|DONER|KURESEL|PARMAK|FREZE|MATKAP|TASMA|TORNALAMA|TAKIMI|FINIS|KABA|ALIN|YUZ|YUZU|KANAL|VIDA|DELIK|BARA|KONTROLCU|YOK|YALNIZ|TARET|UYUMLU|PROGRAMLAMA)\b/;
export function karsilastir(tr, en, ad, muaf = []) {
  const A = tr.split("\n"), B = en.split("\n"); let farkli = 0;
  assert.equal(A.length, B.length, ad + ': satır sayısı aynı');
  A.forEach((a, i) => {
    const x = parca(a), y = parca(B[i]);
    assert.equal(y.k, x.k, `${ad} satır ${i + 1}: komut değişmemeli`);
    assert.equal(y.ac.length, x.ac.length, ad + ': açıklama sayısı');
    y.ac.forEach((c, j) => {
      assert.ok(/^[\x20-\x7e]*$/.test(c) && !/[a-z()]/.test(c), `${ad}: kumandanın okuyamayacağı karakter: ${c}`);
      assert.ok(c.length <= 76, ad + ': uzun açıklama ' + c);
      if (!muaf.some((m) => c.includes(m))) assert.ok(!TURKCE.test(c), `${ad}: Türkçe kaldı: ${c}`);
      // sayılar (güvenli yükseklik, kaydırma, takım çapı) aynı olmalı
      const n = (s) => (s.match(/\d+(?:\.\d+)?/g) || []).join(' '); if (x.ac[j].length < 70 && c.length < 70) assert.equal(n(c), n(x.ac[j]), `${ad}: açıklamadaki sayılar: ${x.ac[j]} → ${c}`);
      if (c !== x.ac[j]) farkli++;
    });
  });
  assert.ok(farkli >= 3, ad + ': çevrilen açıklama yok');
}
