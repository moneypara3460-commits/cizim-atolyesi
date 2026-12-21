// Çalıştır: node tests/canli-tarama.test.mjs
// Canlı tarama web tarafı: ARCore raporu → bilgi satırı (doğruluk iddiası yok), base64 → bayt, Android dışında açıklama.
import assert from 'node:assert/strict';
import { raporNotu, base64Bayt } from '../scan/canli-tarama.js';

let fail = 0;
const t = (ad, fn) => { try { fn(); console.log('ok   ', ad); } catch (e) { fail++; console.log('FAIL ', ad, '\n     ', e.message); } };

const rapor = { sozlesme: 'canli-tarama/1', cihaz: 'Xiaomi POCO X7 Pro', voksel_mm: 3.0, sure_sn: 74.2, kare_kaynasan: 812, kapsama_yon: 21, kapsama_toplam: 36, takip_kaybi: 2, ana_kare: 64, dogruluk: 'DOĞRULANMADI', piksel_toplam: 1000, piksel_derinlikli: 640, piksel_kullanilan: 570, derinlik_cozunurluk: '160x90', masa_suzgeci: true };
t('rapor notu: kare, voksel, kapsama, takip kaybı, ana kare ve DOĞRULANMADI uyarısı', () => {
  const n = raporNotu(rapor);
  for (const p of ['812 derinlik karesi', 'voksel 3 mm', '21/36 yönden', '2 kez konum takibi koptu', '64 ana kare', 'DOĞRULANMADI', '%64', '%57', '160x90', 'masa yüzeyi çıkarıldı']) assert.ok(n.includes(p), p + ' yok: ' + n);
  assert.ok(!/hassasiyet(i)? \d|± ?\d/.test(n), 'sayısal hassasiyet iddiası olmamalı');
});
t('MobileSAM maske raporu', () => assert.match(raporNotu({ ...rapor, mobilesam_deneme: 4, mobilesam_kabul: 3 }), /MobileSAM: 3\/4 maske/));
t('OpenCV kalite raporu', () => assert.match(raporNotu({ ...rapor, opencv: true, opencv_olculen: 8, opencv_red: 2 }), /OpenCV: 8 kalite ölçümü, 2 red/));
t('cihaz profili raporu', () => assert.match(raporNotu({ ...rapor, tarama_profili: 'REFERANS' }), /cihaz profili: REFERANS/));
t('nesne maskesi raporu: kabul ve red', () => assert.match(raporNotu({ ...rapor, nesne_maskesi: 'derinlik_bagli_bilesen/1', maske_kabul: 12, maske_red: 3 }), /nesne maskesi: 12 kabul, 3 red/));
t('masa algılanmadıysa söylenir', () => assert.match(raporNotu({ ...rapor, masa_suzgeci: false }), /masa algılanmadı/));
t('takip kopmadıysa o parça yazılmaz', () => assert.ok(!raporNotu({ ...rapor, takip_kaybi: 0 }).includes('takibi koptu')));
t('bilinmeyen / bozuk rapor: yine doğrulanmadı der, çökmez', () => {
  assert.match(raporNotu(null), /Doğruluk doğrulanmadı/);
  assert.match(raporNotu({ sozlesme: 'baska/1' }), /okunamadı/);
});
t('base64 → bayt (ikili PLY başlığı)', () => {
  const b = Buffer.from('ply\nformat binary_little_endian 1.0\n\u0000\u00ff', 'latin1');
  assert.deepEqual([...base64Bayt(b.toString('base64'))], [...b]);
});
console.log(fail ? fail + ' başarısız' : 'tümü geçti');
process.exit(fail ? 1 : 0);
