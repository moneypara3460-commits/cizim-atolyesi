// Çalıştır: node tests/meka-omur.test.mjs — bilyalı vida / kızak ömrü, step motor kontrolü, motor bağlantısı
import assert from 'node:assert/strict';
import { screwAxis, beltAxis, rotaryTable, SCREW_DEFAULTS, reportLines } from '../meka/calc.js';
import { applyLinks, emptyProject, addItem } from '../meka/tree.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${m} ${a} ≉ ${b}`);
const G = 9.80665;
const YATAY = { ...SCREW_DEFAULTS, m: 50, aci: 0, mu: 0.01, Fdis: 100, P: 10, strok: 300, v: 0.25, ta: 0.15, td: 0.5 };

t('Vida ömrü: kübik ortalama eşdeğer yük ve L = (Ca/(fw·Fm))³·10⁶ elle hesapla aynı', () => {
  const r = screwAxis({ ...YATAY, Ca: 9000, fw: 1.2, hedefH: 20000 }), s = r.sonuc;
  const a = 0.25 / 0.15, tc = (0.3 - 0.25 * 0.15) / 0.25, sA = 0.25 * 0.15 / 2, sC = 0.25 * tc, Fu = 0.01 * 50 * G, ma = 50 * a;
  const P = [[Fu + ma + 100, sA], [Fu + 100, sC], [Fu - ma + 100, sA], [-Fu - ma, sA], [-Fu, sC], [-Fu + ma, sA]];
  const Fm = Math.cbrt(P.reduce((q, [F, x]) => q + Math.abs(F) ** 3 * x, 0) / P.reduce((q, [, x]) => q + x, 0));
  near(s.vida.Fm, Fm, 1e-12);
  const Lr = (9000 / (1.2 * Fm)) ** 3 * 1e6; near(s.vida.Lr, Lr, 1e-12); near(s.vida.Lkm, Lr * 0.01 / 1000, 1e-12);
  const tcyc = 2 * 0.15 + tc + 0.5; near(s.vida.Lh, Lr * 0.01 / 0.6 * 2 * tcyc / 3600, 1e-12);
  // küçük vidada hedef ömre yetmez → hata
  const k = screwAxis({ ...YATAY, m: 400, Ca: 1500, hedefH: 20000 });
  assert.ok(k.kontroller.some((c) => !c.ok && c.duzey === 'hata' && /Vida ömrü/.test(c.metin)));
  // Ca girilmezse hesaplanmaz, eski davranış aynı
  assert.equal(screwAxis(YATAY).sonuc.vida, undefined);
});
t('Kızak ömrü: araba başına yük ve 50 / 100 km tabanı; düşey eksende uygulanmaz', () => {
  const r = screwAxis({ ...YATAY, Ck: 8000, nk: 4, fw: 1.5 }), k = r.sonuc.kizak;
  near(k.P, 50 * G / 4, 1e-12); near(k.Lkm, (8000 / (1.5 * k.P)) ** 3 * 50, 1e-12);
  near(screwAxis({ ...YATAY, Ck: 8000, nk: 4, fw: 1.5, kBaz: 100 }).sonuc.kizak.Lkm, 2 * k.Lkm, 1e-12);
  const d = screwAxis({ ...YATAY, aci: 90, Ck: 8000 });
  assert.equal(d.sonuc.kizak, undefined); assert.ok(d.kontroller.some((c) => /moment yükünü taşır/.test(c.metin)));
});
t('Step motor: devre göre düşen çekme torku, güvenlik katsayısı, RMS kontrolü yapılmaz', () => {
  const g = { ...YATAY, motorTip: 'step', Tmax: 2, Tv: 0.5, SFs: 2, nmax: 3000 }, r = screwAxis(g), s = r.sonuc;
  near(s.Tstep, 2 - 1.5 * s.nM / 3000, 1e-12);
  const Tg = Math.max(Math.abs(s.Tacc), Math.abs(s.Tdec), Math.abs(s.Tl));
  near(s.stepPay, s.Tstep / Tg, 1e-12);
  assert.equal(r.uygun, Tg * 2 <= s.Tstep);
  assert.ok(!r.kontroller.some((c) => /RMS tork × güvenlik/.test(c.metin)));
  assert.throws(() => screwAxis({ ...g, Tv: 0 }), /çekme torkunu/);
  // kayış ve döner tabla aynı kontrolü kullanır
  assert.ok(beltAxis({ motorTip: 'step', Tmax: 2, Tv: 0.6 }).sonuc.Tstep > 0);
  assert.ok(rotaryTable({ motorTip: 'step', Tmax: 3, Tv: 1 }).sonuc.Tstep > 0);
  assert.ok(reportLines(r, 'P').some((l) => /Motor tipi = step/.test(l)));
});
t('Ürün ağacı: step motor ve vida C_a hesaba bağlanır', () => {
  const P = emptyProject(), m = addItem(P, 'motor'), v = addItem(P, 'vida');
  Object.assign(m.deger, { Jm: 0.0001, Tn: 1, Tmax: 2, nmax: 3000, adim: 1, Tv: 0.5 }); Object.assign(v.deger, { P: 10, d: 16, dr: 13, L: 500, eta: 0.9, Ca: 7600 });
  P.bag.vida = { motor: m.id, vida: v.id };
  const L = applyLinks('vida', { ...YATAY }, P);
  assert.equal(L.giris.motorTip, 'step'); assert.equal(L.giris.Tv, 0.5); assert.equal(L.giris.Ca, 7600);
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
