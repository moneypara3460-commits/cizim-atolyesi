// Çalıştır: node tests/meka-gecme.test.mjs — sıcakta geçme kontrolü
import assert from 'node:assert/strict';
import { gecmeHesap, gecmeSanitize, milSapma, MIL_SINIF, MALZ, GECME_ORNEK, gecmeRapor, tur } from '../meka/gecme.js';
import { itDeger } from '../teknik.js';
import { MATPROPS } from '../fea.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);

t('Mil tablosu: her sınıfın genişliği IT derecesine eşit (f7 → IT7, diğerleri IT6)', () => {
  for (const s of MIL_SINIF) for (const d of [5, 8, 15, 25, 40, 60, 75, 90, 110]) {
    const m = milSapma(s, d), it = itDeger(s === 'f7' ? 7 : 6, d);
    near((m.es - m.ei) * 1000, it, 1e-9, `${s} Ø${d}`);
  }
});
t('Mil tablosu: bilinen değerler ve sınırlar (Ø40 k6 +18/+2, Ø60 r6 +60/+41, Ø70 r6 +62/+43, aralık uçları)', () => {
  assert.deepEqual(milSapma('k6', 40), { es: 0.018, ei: 0.002 });
  assert.deepEqual(milSapma('r6', 60), { es: 0.06, ei: 0.041 });
  assert.deepEqual(milSapma('r6', 70), { es: 0.062, ei: 0.043 });
  assert.deepEqual(milSapma('g6', 30), { es: -0.007, ei: -0.02 });    // 30 dahil: 18–30 satırı
  assert.deepEqual(milSapma('g6', 30.01), { es: -0.009, ei: -0.025 });
  assert.equal(milSapma('h6', 3), null); assert.equal(milSapma('h6', 121), null); assert.equal(milSapma('x9', 40), null);
  assert.ok(/3–120 mm/.test(gecmeHesap({ D: 150, mil: 'k6' }).hata));
});
t('α ve sıcaklık sınırları fea.js MATPROPS ile aynı', () => {
  for (const [k, m] of Object.entries(MALZ)) { assert.equal(m.alpha, MATPROPS[k].alpha, k); assert.equal(m.Tmax, MATPROPS[k].Tmax, k); assert.equal(m.Tmin, MATPROPS[k].Tmin, k); }
});
t('20 °C geçme: Ø40 H7/k6 geçiş (+23 boşluk … −18 sıkılık), H7/g6 boşluklu, H7/p6 sıkı', () => {
  const k = gecmeHesap({ D: 40, delik: 'H7', mil: 'k6', durumlar: [{ ad: 'a', Td: 20, Tm: 20 }] });
  assert.equal(k.tur0, 'gecis'); near(k.c0.max, 25 - 2, 1e-9); near(k.c0.min, 0 - 18, 1e-9);
  assert.equal(gecmeHesap({ D: 40, mil: 'g6' }).tur0, 'bosluklu');
  assert.equal(gecmeHesap({ D: 40, mil: 'p6' }).tur0, 'siki');
  assert.equal(tur(0, 5), 'bosluklu'); assert.equal(tur(-3, 0), 'siki');
});
t('Genleşme farkı: Δ = D·(αd·(Td−20) − αm·(Tm−20)), aynı malzeme birlikte ısınınca geçme değişmez', () => {
  const r = gecmeHesap({ D: 50, delik: 'H7', mil: 'g6', mDelik: 'al6061', mMil: 'celik', durumlar: [{ ad: 's', Td: 80, Tm: 100 }] });
  near(r.durumlar[0].delta, 50 * (23.6e-6 * 60 - 12e-6 * 80) * 1000, 1e-9);
  const ayni = gecmeHesap({ D: 50, mil: 'g6', mDelik: 'celik', mMil: 'celik', durumlar: [{ ad: 's', Td: 90, Tm: 90 }] });
  near(ayni.durumlar[0].delta, 0, 1e-9); assert.ok(ayni.kontroller.some((c) => /aynı malzemeden/.test(c.metin)));
});
t('Boşluklu geçme: mil göbekten sıcaksa boşluk kapanır → hata', () => {
  // Ø40 H7/g6: boşluk 9…50 µm. Çelik göbek 20 °C, çelik mil 150 °C: Δ = −40·12e-6·130·1000 = −62,4 µm → tamamen sıkışır
  const r = gecmeHesap({ D: 40, mil: 'g6', durumlar: [{ ad: 'Motor mili sıcak', Td: 20, Tm: 150 }] });
  near(r.durumlar[0].delta, -62.4, 1e-9); assert.equal(r.durumlar[0].tur, 'siki');
  assert.equal(r.uygun, false); assert.ok(r.kontroller.some((c) => c.duzey === 'hata' && /sıkışır/.test(c.metin)));
});
t('Sıkı geçme: alüminyum göbek ısınınca sıkılık kaybolur → hata; kritik sıcaklık doğru', () => {
  const r = gecmeHesap(GECME_ORNEK());     // Ø40 H7/p6, 6061 göbek, çelik mil; sıcak: göbek 90, mil 70
  assert.equal(r.tur0, 'siki'); near(r.c0.min, -42, 1e-9); near(r.c0.max, 25 - 26, 1e-9);
  const s = r.durumlar[1]; near(s.delta, 40 * (23.6e-6 * 70 - 12e-6 * 50) * 1000, 1e-9);
  assert.ok(s.min >= 0 || s.max > 0); assert.equal(r.uygun, false);
  // birlikte ısınma: sıkılık −1 µm'den başlayıp (αd−αm)·D µm/°C hızla kaybolur
  near(r.kritik.T, 20 + 1 / ((23.6e-6 - 12e-6) * 40 * 1000), 1e-9);
  // soğukta (−10) alüminyum daha çok büzülür: daha sıkı → göbek gerilme uyarısı (hata değil)
  assert.ok(r.kontroller.some((c) => /Kışın/.test(c.metin) && /sıkılaşır/.test(c.metin)));
  // montaj ısıtma: en sıkı 42 µm'yi sıfırlayan sıcaklık
  near(r.isit.T, 20 + 42 / (23.6e-6 * 40 * 1000), 1e-9);
});
t('Sıkı geçme yeterli kalırsa uygun; tutma oranı raporlanır', () => {
  const r = gecmeHesap({ D: 60, mil: 's6', mDelik: 'celik', mMil: 'celik', durumlar: [{ ad: 'Ilık', Td: 50, Tm: 40 }] });
  assert.equal(r.uygun, true); assert.ok(r.kontroller.some((c) => c.ok && /tutma gücü/.test(c.metin)));
});
t('Malzeme sıcaklık sınırı, plastik, elle sapma ve elle α, sanitize', () => {
  const r = gecmeHesap({ D: 20, mil: 'h6', mDelik: 'pla', mMil: 'celik', durumlar: [{ ad: 'Sıcak', Td: 70, Tm: 70 }] });
  assert.ok(r.kontroller.some((c) => /önerilen üst sıcaklık 50/.test(c.metin))); assert.ok(r.kontroller.some((c) => /sürünme/.test(c.metin)));
  const e = gecmeHesap({ D: 200, delik: 'elle', ES: 46, EI: 0, mil: 'elle', es: 33, ei: 17, mDelik: 'ozel', aDelik: 10.5, durumlar: [{ ad: 'x', Td: 60, Tm: 20 }] });
  assert.equal(e.tur0, 'gecis'); near(e.durumlar[0].delta, 200 * 10.5e-6 * 40 * 1000, 1e-9);
  assert.ok(/üst sapması/.test(gecmeHesap({ delik: 'elle', ES: 0, EI: 5 }).hata));
  const g = gecmeSanitize({ mil: 'zz', mDelik: 'yok', durumlar: 'x' });
  assert.equal(g.mil, 'k6'); assert.equal(g.mDelik, 'celik'); assert.equal(g.durumlar.length, 2);
  const L = gecmeRapor(GECME_ORNEK().durumlar ? gecmeHesap(GECME_ORNEK()) : null, 'P');
  assert.ok(L[0] === 'SICAKTA GEÇME KONTROLÜ' && L.some((x) => /YÖNTEM/.test(x)) && !L.some((x) => /undefined|NaN/.test(x)));
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nHepsi geçti');
process.exit(fail ? 1 : 0);
