// Çalıştır: node tests/cetvel.test.mjs
// Telefon cetveli (cetvel/hesap.js): sensör açılarından yerçekimi, su terazisi, açı ölçer ve gönye kontrolü, kalibrasyon,
// ekran cetveli ölçeği, fotoğraftan ölçüde izdüşüm (eğik çekilmiş fotoğraf) düzeltmesi ve belirsizlik.
import assert from 'node:assert/strict';
import * as C from '../cetvel/hesap.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b} (±${e})`);
const R = Math.PI / 180;
// ekran düşey, portreden saat yönünün tersine θ dönmüş telefon: yerçekimi cihaz ekseninde
const dikDuran = (th) => ({ gx: -Math.sin(th * R), gy: -Math.cos(th * R), gz: 0 });

t('Sensör açısından yerçekimi: masada düz, dik tutulmuş, sağa eğik; birim uzunluk', () => {
  let g = C.yercekimi(0, 0); yakin(g.gx, 0); yakin(g.gy, 0); yakin(g.gz, -1);
  g = C.yercekimi(90, 0); yakin(g.gx, 0); yakin(g.gy, -1); yakin(g.gz, 0);
  g = C.yercekimi(0, 30); assert.ok(g.gx > 0, 'sağ kenar aşağı → gx > 0'); yakin(Math.hypot(g.gx, g.gy, g.gz), 1);
  assert.equal(C.mod(C.yercekimi(5, -3)), 'duz'); assert.equal(C.mod(C.yercekimi(80, 2)), 'kenar');
  assert.equal(C.mod(C.yercekimi(175, 0)), 'duz', 'ekran aşağı da düz');
});

t('Su terazisi (düz): eğim bileşenleri, toplam açı, kabarcık yüksek tarafa kaçar, terazi toleransı', () => {
  let o = C.duzOlcum(C.yercekimi(0, 0)); yakin(o.toplam, 0); assert.equal(o.terazi, true);
  o = C.duzOlcum(C.yercekimi(0, 3)); yakin(o.egimX, 3, 1e-9); yakin(o.egimY, 0, 1e-9); assert.ok(o.kabarcik.x < 0, 'sağ aşağı → kabarcık sola'); assert.equal(o.terazi, false);
  o = C.duzOlcum(C.yercekimi(-2, 0)); yakin(o.egimY, 2, 1e-9); assert.ok(o.kabarcik.y > 0, 'üst kenar aşağı → kabarcık ekranın altına');
  o = C.duzOlcum(C.yercekimi(0, 0.4)); assert.equal(o.terazi, true, '0,4° tolerans içinde');
  o = C.duzOlcum(C.yercekimi(0, 30)); yakin(o.kabarcik.x, -1, 1e-12, 'kabarcık kenara dayanır');
  o = C.duzOlcum(C.yercekimi(0, 3), { x: 3, y: 0 }); yakin(o.toplam, 0, 1e-9, 'kalibrasyon farkı düşülür');
});

t('Açı ölçer (kenar): uzun / kısa kenar, 0–90°, en yakın gönye hedefi ve ±0,5° kabul', () => {
  let o = C.kenarOlcum(dikDuran(90), { kenar: 'uzun' }); yakin(o.aci, 0, 1e-9); assert.equal(o.hedef, 0); assert.equal(o.gonye, true);
  o = C.kenarOlcum(dikDuran(0), { kenar: 'uzun' }); yakin(o.aci, 90, 1e-9, 'uzun kenar dik'); assert.equal(o.hedef, 90);
  o = C.kenarOlcum(dikDuran(0), { kenar: 'kisa' }); yakin(o.aci, 0, 1e-9, 'kısa kenar yatay');
  o = C.kenarOlcum(dikDuran(30), { kenar: 'uzun' }); yakin(o.aci, 60, 1e-9, '60° eğime dayanan uzun kenar');
  o = C.kenarOlcum(dikDuran(30), { kenar: 'kisa' }); yakin(o.aci, 30, 1e-9);
  o = C.kenarOlcum(dikDuran(-30), { kenar: 'uzun' }); yakin(o.aci, 60, 1e-9, 'öbür yöne eğim de aynı açı');
  o = C.kenarOlcum(dikDuran(45.3), { kenar: 'uzun' }); assert.equal(o.hedef, 45); yakin(o.sapma, 0.3, 1e-9); assert.equal(o.gonye, true);
  o = C.kenarOlcum(dikDuran(46), { kenar: 'uzun' }); assert.equal(o.gonye, false, '1° sapma gönyede değil');
  o = C.kenarOlcum(dikDuran(270.2), { kenar: 'uzun' }); yakin(o.aci, 0.2, 1e-9, 'baş aşağı tutuş da aynı kenar');
});

t('Sıfırla (iki yüzey arası açı) ve ters çevirme kalibrasyonu', () => {
  // "Sıfırla": 1. yüzeyde sıfır alınır, telefon 35° dönmüş 2. yüzeye dayanınca aradaki açı 35°
  const s = C.kenarOlcum(dikDuran(80), { kenar: 'uzun' }).egim;
  yakin(C.kenarOlcum(dikDuran(80 - 35), { kenar: 'uzun', sifir: s }).aci, 35, 1e-9);
  // sensör 0,8° şaşı, gerçek eğim 2°: ilk okuma -2 + 0,8; telefon ters çevrilince (uçlar yer değişir) +2 + 0,8
  const o1 = C.kenarOlcum(dikDuran(90 - 1.2), { kenar: 'uzun' }).egim, o2 = C.kenarOlcum(dikDuran(90 + 2.8), { kenar: 'uzun' }).egim;
  yakin(o1, -1.2, 1e-9); yakin(o2, 2.8, 1e-9);
  const e = C.kalibre(o1, o2); yakin(e, 0.8, 1e-9);
  const o = C.kenarOlcum(dikDuran(90 - 1.2), { kenar: 'uzun', kal: e });
  yakin(o.aci, 2, 1e-9, 'kalibrasyonla gerçek değer');
});

t('Gürültü süzme ve denge: titrek okuma yumuşar, sabitlenince "sabit" olur', () => {
  let g = null;
  for (let i = 0; i < 60; i++) g = C.yumusat(g, C.yercekimi(0, 5 + (i % 2 ? 0.6 : -0.6)), 0.2);
  yakin(C.duzOlcum(g).egimX, 5, 0.15, 'ortalama korunur');
  yakin(Math.hypot(g.gx, g.gy, g.gz), 1, 1e-12);
  assert.equal(C.sabitMi([5, 5.05, 4.98, 5.02, 5, 5.01, 4.99, 5.03]), true);
  assert.equal(C.sabitMi([5, 5.5, 4.98, 5.02, 5, 5.01, 4.99, 5.03]), false);
  assert.equal(C.sabitMi([5, 5]), false, 'az okumayla karar verilmez');
});

t('Açı sarma: (-180,180] ve (-90,90]', () => {
  assert.equal(C.sar180(190), -170); assert.equal(C.sar180(-180), 180); assert.equal(C.sar180(540), 180);
  assert.equal(C.sar90(100), -80); assert.equal(C.sar90(-90), 90); assert.equal(C.sar90(270), 90); yakin(C.sar90(179.5), -0.5, 1e-12);
});

t('Ekran cetveli: kart genişliğinden piksel / mm ve makul aralık denetimi', () => {
  yakin(C.pxMm(342.4), 4, 1e-9);
  assert.equal(C.pxMmGecerli(4), true); assert.equal(C.pxMmGecerli(0.5), false); assert.equal(C.pxMmGecerli(NaN), false);
  assert.equal(C.REFERANS.kart.uzun, 85.6); assert.equal(C.REFERANS.kart.kisa, 53.98); assert.equal(C.REFERANS.a4.uzun, 297);
});

t('Homografi: bilinen eğik görüntüden mm düzlemine geri dönüş (gidiş-dönüş)', () => {
  // Gerçek düzlem (mm) → görüntü: izdüşüm (eğik çekim)
  const P = [[1.8, 0.35, 120], [-0.12, 1.6, 90], [0.0009, 0.0004, 1]];
  const ileri = (p) => { const w = P[2][0] * p[0] + P[2][1] * p[1] + P[2][2]; return [(P[0][0] * p[0] + P[0][1] * p[1] + P[0][2]) / w, (P[1][0] * p[0] + P[1][1] * p[1] + P[1][2]) / w]; };
  const mm = [[0, 0], [297, 0], [297, 210], [0, 210]];
  const H = C.homografi(mm.map(ileri), mm);
  for (const q of [[10, 20], [150, 100], [280, 5], [-40, 260]]) { const r = C.uygula(H, ileri(q)); yakin(r[0], q[0], 1e-6); yakin(r[1], q[1], 1e-6); }
  assert.equal(C.homografi([[0, 0], [1, 1], [2, 2], [3, 3]], mm), null, 'doğrusal noktalar çözülemez');
});

t('Fotoğraftan ölçü: A4 köşeleri karışık sırayla, eğik fotoğraf; 150 mm nesne ±1 mm içinde; belirsizlik yazılır', () => {
  const P = [[1.5, 0.3, 200], [0.1, 1.3, 150], [0.0006, 0.0008, 1]];
  const ileri = (p) => { const w = P[2][0] * p[0] + P[2][1] * p[1] + P[2][2]; return [(P[0][0] * p[0] + P[0][1] * p[1] + P[0][2]) / w, (P[1][0] * p[0] + P[1][1] * p[1] + P[1][2]) / w]; };
  const kose = [[297, 210], [0, 0], [0, 210], [297, 0]].map(ileri);   // kullanıcı rastgele sırayla dokundu
  const d = C.referansDonusum(kose, C.REFERANS.a4);
  assert.ok(d.H, d.hata);
  const a = ileri([320, 40]), b = ileri([320, 190]);                  // A4'ün yanındaki 150 mm'lik nesne, aynı düzlemde
  const o = C.olc((p) => C.uygula(d.H, p), a, b, 3);
  yakin(o.mm, 150, 1, '150 mm');
  assert.ok(o.pay > 0 && o.pay < 5, 'belirsizlik makul: ' + o.pay);
  assert.match(C.olcuYazi(o.mm, o.pay), /^≈ 150,0 mm ± \d,\d mm$/);
  // portre / yatay: görüntüde uzun görünen kenar 297
  const dik = C.referansDonusum([[0, 0], [210, 0], [210, 297], [0, 297]], C.REFERANS.a4);
  yakin(C.olc((p) => C.uygula(dik.H, p), [0, 0], [0, 297], 0).mm, 297, 1e-6);
  assert.ok(C.referansDonusum([[0, 0], [10, 10], [20, 20], [30, 30]], C.REFERANS.kart).hata, 'çizgi üstündeki köşeler reddedilir');
  assert.ok(C.referansDonusum([[0, 0], [1, 1]], C.REFERANS.kart).hata);
});

t('İki noktalı referans (bilinen uzunluk): ölçek, hatalı girişte uyarı', () => {
  const d = C.olcekDonusum([100, 100], [400, 100], 150);
  yakin(d.k, 0.5); yakin(C.olc(d.donustur, [0, 0], [0, 200], 0).mm, 100);
  assert.ok(C.olcekDonusum([0, 0], [2, 0], 150).hata); assert.ok(C.olcekDonusum([0, 0], [200, 0], 0).hata);
  assert.equal(C.olcuYazi(12.34, 0.2), '≈ 12,3 mm ± 0,2 mm'); assert.equal(C.olcuYazi(812.6, 7.4), '≈ 813 mm ± 7 mm');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
