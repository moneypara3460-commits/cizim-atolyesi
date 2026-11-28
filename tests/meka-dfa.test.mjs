// Çalıştır: node tests/meka-dfa.test.mjs — montaj kolaylığı (DFA)
import assert from 'node:assert/strict';
import { dfaHesap, dfaSanitize, satirYeni, gerekli, sure, iyilestirilmis, montajdan, DFA_ORNEK, CEVIRME, dfaRapor } from '../meka/dfa.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Üç soru: taban ya da bir "evet" → gerekli; üçü "hayır" → aday; bağlantı elemanı hiç gerekli sayılmaz', () => {
  assert.ok(gerekli(satirYeni({ taban: true }))); assert.ok(gerekli(satirYeni({ hareket: true }))); assert.ok(gerekli(satirYeni({ malzeme: true }))); assert.ok(gerekli(satirYeni({ bakim: true })));
  assert.ok(!gerekli(satirYeni())); assert.ok(!gerekli(satirYeni({ tur: 'baglanti', hareket: true })));
});
t('Süre ve verim: kılavuz + simetri + geçme daha hızlı; çevirme yön sayısı − 1; E = 3·N_min / T', () => {
  assert.ok(sure(satirYeni({ simetri: 'tam', yerlesim: 'kilavuz', baglama: 'gecme' })) < sure(satirYeni({ simetri: 'yok', yerlesim: 'tut', baglama: 'vida' })));
  assert.ok(sure(satirYeni({ yon: 'ust' })) < sure(satirYeni({ yon: 'alt' })) && sure(satirYeni({ yon: 'yanX' })) < sure(satirYeni({ yon: 'acili' })));
  const r = dfaHesap(DFA_ORNEK());
  assert.equal(r.N, 21); assert.equal(r.Nmin, 3); assert.equal(r.bagAdet, 16); near(r.cevirme, CEVIRME, 1e-12);
  near(r.T, r.R.reduce((a, s) => a + s.t * s.adet, 0) + r.cevirme, 1e-9); near(r.E, 3 * 3 / r.T, 1e-12);
  const tek = dfaHesap({ satirlar: [satirYeni({ taban: true }), satirYeni({ hareket: true, yon: 'ust' }), satirYeni({ hareket: true, yon: 'ust' })] }); assert.equal(tek.cevirme, 0);
});
t('Dört kural mesajları: birleştirme adayı, 12 hareket örneği, yanlış takılma (bağlantı elemanı hariç), çok yön', () => {
  const r = dfaHesap(DFA_ORNEK()), m = r.kontroller.map((k) => k.metin).join('\n');
  assert.ok(/2 parça birleştirme adayı: Ara plaka, Kart tutucu braket/.test(m));
  assert.ok(/16 bağlantı elemanı = 16 ayrı montaj hareketi/.test(m));
  assert.ok(/Yanlış takılabilecek parçalar: Motor, Ara plaka, Kart tutucu braket, Kapak\./.test(m) && !/Yanlış takılabilecek.*cıvata/i.test(m));
  assert.ok(/2 farklı montaj yönü/.test(m));
  const vid = dfaHesap({ satirlar: [satirYeni({ taban: true }), satirYeni({ ad: 'Kapak', bakim: true }), satirYeni({ ad: 'Cıvata', adet: 6, tur: 'baglanti', baglama: 'vida' }), satirYeni({ ad: 'Pul', adet: 6, tur: 'baglanti' })] });
  assert.equal(vid.bagAdet, 12, 'videodaki 6 cıvata + 6 pul = 12 hareket');
});
t('Dört kural uygulanınca: parça azalır, süre kısalır, verim artar; tek yön, kılavuz', () => {
  const r = dfaHesap(DFA_ORNEK()), i = iyilestirilmis(r);
  assert.equal(i.N, 3); assert.equal(i.bagAdet, 0); assert.equal(i.cevirme, 0); assert.ok(i.T < r.T / 5 && i.E > r.E * 5);
  assert.ok(!i.yanlis.length && i.yonler.length === 1);
});
t('Montaj planından: sıra, taban, cıvata / pul tanınır, takma yönü eşlenir; sanitize tek taban; rapor', () => {
  const m = { steps: [{ ids: [1], names: ['Gövde'], base: true, ai: -1 }, { ids: [2], names: ['Kapak'], base: false, ai: 2 }, { ids: [3, 4], names: ['M6 cıvata', 'Pul'], base: false, ai: 0 }],
    parts: [{ id: 1, kind: 'Kutu' }, { id: 2, kind: 'Levha' }, { id: 3, kind: 'Cıvata' }, { id: 4, kind: 'Rondela' }] };
  const S = montajdan(m);
  assert.deepEqual(S.map((s) => [s.ad, s.taban, s.tur, s.yon, s.baglama]), [['Gövde', true, 'parca', 'ust', 'yok'], ['Kapak', false, 'parca', 'ust', 'yok'], ['M6 cıvata', false, 'baglanti', 'yanX', 'vida'], ['Pul', false, 'baglanti', 'yanX', 'yok']]);
  assert.equal(S[3].simetri, 'tam'); assert.equal(montajdan(null), null);
  const z = dfaSanitize({ satirlar: [{ taban: true }, { taban: true, simetri: 'x', adet: 0 }] }).satirlar; assert.deepEqual([z[0].taban, z[1].taban, z[1].simetri, z[1].adet], [true, false, 'eksen', 1]);
  assert.ok(/boş/.test(dfaHesap({ satirlar: [] }).hata));
  assert.ok(/DFA/.test(dfaRapor(dfaHesap(DFA_ORNEK()), 'D').join('\n')));
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
