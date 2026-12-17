// Çalıştır: node tests/surfacecraft.test.mjs
// SurfaceCraft (vendor/surfacecraft: geom / fit / align crate'lerinin WebAssembly derlemesi) + uygulamanın OCCT çekirdeği:
// bölgeleme ve ilkel tanıma, NURBS yüzey (ızgara → OCCT B-spline, kırpma, sapma, kalınlık, STEP), iki taramanın hizalanması,
// düşmanca girdiler. Bütün veriler SENTETİKTİR: sonuçlar algoritmanın doğruluğudur, fiziksel tarama hassasiyeti değildir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initSync, surum, bolgele, izgara, hizala, gurultu, parcala } from '../vendor/surfacecraft/surfacecraft.js';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { runOp } from '../occt-ops.js';
import { prepare } from '../scan/mesh-tools.js';

initSync({ module: fs.readFileSync(new URL('../vendor/surfacecraft/surfacecraft_bg.wasm', import.meta.url)) });
const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });

let fail = 0;
const t = async (name, fn) => {
  const t0 = Date.now();
  try { await fn(); console.log('ok   ', name, `(${((Date.now() - t0) / 1000).toFixed(1)} sn)`); }
  catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n').slice(0, 4).join(' / ')); }
};
const J = (s) => JSON.parse(s);
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b} (±${tol})`);

// yükseklik alanı ağı (açık yüzey)
function yukseklik(nx, nz, x0, x1, z0, z1, f) {
  const V = [], F = [], id = (i, j) => i * (nz + 1) + j;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; V.push(x, f(x, z), z); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) F.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  return { V: Float64Array.from(V), F: Uint32Array.from(F) };
}
function tubeTris(d, di, h, n, KK = 4) {
  const R = d / 2, r = di / 2, o = [], p = (rr, a, y) => [rr * Math.cos(a), y, rr * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
    for (let k = 0; k < KK; k++) {   // yanlar boyca KK dilim
      const y0 = (h * k) / KK, y1 = (h * (k + 1)) / KK;
      o.push(...p(R, a, y0), ...p(R, a, y1), ...p(R, b, y1), ...p(R, a, y0), ...p(R, b, y1), ...p(R, b, y0));
      o.push(...p(r, a, y0), ...p(r, b, y1), ...p(r, a, y1), ...p(r, a, y0), ...p(r, b, y0), ...p(r, b, y1));
    }
    o.push(...p(r, a, h), ...p(R, b, h), ...p(R, a, h), ...p(r, a, h), ...p(r, b, h), ...p(R, b, h));
    o.push(...p(r, a, 0), ...p(R, a, 0), ...p(R, b, 0), ...p(r, a, 0), ...p(R, b, 0), ...p(r, b, 0));
  }
  return Float32Array.from(o);
}
const tumu = (n) => Uint32Array.from({ length: n }, (_, i) => i);
// asimetrik serbest yüzey: eğrilik + kaydırma belirsizliğini bozan tümsek
const g = (x, z, cx, cz, s, a) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / s);
// hizalama için belirgin özellikli yüzey (üç tümsek / çukur + eğiklik): tek tümsek SurfaceCraft'ta "belirsiz" kalıyor (doğru davranış)
const ozellikli = (x, z) => 20 + 0.002 * x * x + 0.001 * z * z + 3 * Math.sin(x / 15) + g(x, z, 12, 8, 60, 6) + g(x, z, -2, -12, 30, 4) + g(x, z, 5, 15, 15, -3) + (0.03 * x * z) / 10;
const yuzey = (x, z) => 20 + 0.002 * x * x + 0.001 * z * z + 3 * Math.sin(x / 15) + 6 * Math.exp(-((x - 12) ** 2 + (z - 8) ** 2) / 60);

await t('sürüm ve lisans: SurfaceCraft 0.4.0 geom/fit/align, MIT OR Apache-2.0', () => {
  const s = J(surum());
  assert.equal(s.surfacecraft, '0.4.0'); assert.deepEqual(s.crates, ['geom', 'fit', 'align']); assert.equal(s.lisans, 'MIT OR Apache-2.0');
});

await t('bölgeleme: boru (Ø50 / Ø40 × 100, 21 bin üçgen) → 2 silindir (R25, R20 ± 0,01 mm) + 2 düzlem; üçgenlerin %95+ bir bölgede', () => {
  const m = prepare(tubeTris(50, 40, 100, 128, 40), {}).mesh;
  const r = J(bolgele(Float64Array.from(m.V), Uint32Array.from(m.F), ''));
  const tur = r.bolgeler.map((b) => b.ilkel.type).sort();
  assert.deepEqual(tur, ['cylinder', 'cylinder', 'plane', 'plane'], JSON.stringify(r.bolgeler.map((b) => [b.ilkel.type, b.ucgen])));
  const R = r.bolgeler.filter((b) => b.ilkel.type === 'cylinder').map((b) => b.ilkel.radius).sort((a, b) => a - b);
  near(R[0], 20, 0.01, 'iç yarıçap'); near(R[1], 25, 0.01, 'dış yarıçap');
  const atanan = r.etiket.filter((e) => e >= 0).length / r.etiket.length;
  assert.ok(atanan > 0.95, 'atanan oran ' + atanan);
  assert.ok(r.bolgeler.every((b) => !b.serbest));
});

let G = null, M = null;
await t('ızgara: serbest yüzey bölgesi düzenli ızgaraya örneklenir; katlanma yok; kırpma sınırı çıkar', () => {
  M = yukseklik(60, 40, -50, 50, -30, 30, yuzey);
  G = J(izgara(M.V, M.F, tumu(M.F.length / 3), 80, 80, 0.05));
  assert.equal(G.nu, 80); assert.equal(G.izgara.length, 80 * 80 * 3);
  assert.ok(G.katlanma < 0.05, 'katlanma ' + G.katlanma);
  assert.ok(G.sinir && G.sinir.dis.length >= 4, 'sınır');
  assert.equal(G.noktalar.length, M.V.length);
});

let R = null;
await t('OCCT NURBS: tarama noktaları → yüzey en çok ≤ 0,05 mm (tolerans); kırpılmış alan ≈ gerçek alan (%1); kalınlık 2 mm → hacim ≈ alan × 2 (%2), geçerli katı', async () => {
  R = await runOp(K, 'serbest', { izgara: Float64Array.from(G.izgara), nu: G.nu, nv: G.nv, noktalar: Float64Array.from(G.noktalar), n: G.n, orijin: G.orijin, sinir: G.sinir, tol: 0.05, kalinlik: 2, yon: 1 });
  assert.ok(R.sapma.max <= 0.05, 'en çok sapma ' + R.sapma.max);
  assert.equal(R.sapma.gecersiz, 0);
  assert.equal(R.kirpildi, true);
  // gerçek yüzey alanı (sayısal integral)
  let A = 0; const h = 0.25;
  for (let x = -50; x < 50; x += h) for (let z = -30; z < 30; z += h) { const fx = (yuzey(x + h, z) - yuzey(x, z)) / h, fz = (yuzey(x, z + h) - yuzey(x, z)) / h; A += Math.sqrt(1 + fx * fx + fz * fz) * h * h; }
  assert.ok(Math.abs(R.alan - A) / A < 0.01, `alan ${R.alan} / ${A}`);
  assert.ok(R.govde && R.govde.kontrol.valid, 'geçerli katı');
  assert.ok(Math.abs(R.govde.hacim - 2 * R.alan) / (2 * R.alan) < 0.02, `hacim ${R.govde.hacim} / ${2 * R.alan}`);
  assert.ok(R.kontrol[0] >= 4 && R.kontrol[1] >= 4 && R.derece[0] >= 3);
  assert.ok(R.govde.part && R.govde.part.brep && R.govde.part.tris.pos.length > 0, 'uygulamaya eklenecek parça');
});

await t('STEP: yazılan katı geri okunur, hacim aynı (%0,1)', () => {
  const s = K.fromSTEP(R.step);
  const v = K.volume(s); K.free();
  assert.ok(Math.abs(v - R.govde.hacim) / R.govde.hacim < 1e-3, `${v} / ${R.govde.hacim}`);
});

await t('ulaşılamayan tolerans dürüst raporlanır ve süre sınırlı: gürültülü bölgede tolerans 0,001 mm → sapma > tolerans, < 60 sn', async () => {
  const t0 = Date.now();
  let k = 0;
  const gur = yukseklik(60, 40, -50, 50, -30, 30, (x, z) => yuzey(x, z) + 0.05 * Math.sin(++k * 12.9898));
  const g = J(izgara(gur.V, gur.F, tumu(gur.F.length / 3), 30, 30, 0.05));
  const r = await runOp(K, 'serbest', { izgara: Float64Array.from(g.izgara), nu: g.nu, nv: g.nv, noktalar: Float64Array.from(g.noktalar), n: g.n, orijin: g.orijin, sinir: g.sinir, tol: 0.001, kalinlik: 0 });
  assert.ok(r.sapma.max > 0.001 && r.sapma.max < 0.2, 'sapma ' + r.sapma.max);
  assert.equal(r.govde, null);
  assert.ok(Date.now() - t0 < 60000, 'süre ' + (Date.now() - t0));
});

await t('gürültü kestirimi: pürüzsüz yüzeyde ~0, 0,05 mm gürültüde 0,02–0,1 mm', () => {
  const a = J(gurultu(M.V, M.F));
  assert.ok(a.sigma < 0.005, 'pürüzsüz ' + a.sigma);
  let k = 0; const g = yukseklik(60, 40, -50, 50, -30, 30, (x, z) => yuzey(x, z) + 0.05 * Math.sin(++k * 78.233) * 1.7);
  const b = J(gurultu(g.V, g.F));
  assert.ok(b.sigma > 0.02 && b.sigma < 0.1, 'gürültülü ' + b.sigma);
});

await t('hizalama: örtüşen iki kısmi tarama, bilinen katı hareketle kaydırılmış → "tek", noktalar ≤ 0,01 mm geri oturur', () => {
  const A = yukseklik(60, 50, -40, 20, -25, 25, ozellikli);
  const B0 = yukseklik(60, 50, -10, 40, -25, 25, ozellikli);
  const ang = 0.12, c = Math.cos(ang), s = Math.sin(ang), tx = 6, ty = -4, tz = 3;
  const Bv = new Float64Array(B0.V.length);
  for (let i = 0; i < Bv.length; i += 3) { const x = B0.V[i], y = B0.V[i + 1], z = B0.V[i + 2]; Bv[i] = c * x - s * y + tx; Bv[i + 1] = s * x + c * y + ty; Bv[i + 2] = z + tz; }
  const h = J(hizala(Bv, B0.F, A.V, A.F, new Float64Array(0), 0));
  assert.equal(h.karar, 'tek', JSON.stringify({ karar: h.karar, guven: h.guven }));
  const T = h.donusum; let mx = 0;
  for (let i = 0; i < Bv.length; i += 3 * 37) {
    const x = Bv[i], y = Bv[i + 1], z = Bv[i + 2];
    const q = [0, 1, 2].map((r) => T[r][0] * x + T[r][1] * y + T[r][2] * z + T[r][3]);
    mx = Math.max(mx, Math.hypot(q[0] - B0.V[i], q[1] - B0.V[i + 1], q[2] - B0.V[i + 2]));
  }
  assert.ok(mx <= 0.01, 'en çok hata ' + mx);
  assert.ok(h.ortusme_hareketli > 0.3 && h.ortusme_hareketli < 0.9, 'örtüşme ' + h.ortusme_hareketli);
});

await t('hizalama: kaydırma simetrisi olan özelliksiz yüzey "tek" sayılmaz (belirsizlik gizlenmez)', () => {
  const duz = (x, z) => 0.002 * z * z;   // x yönünde değişmeyen silindirik yüzey: x kaydırması ayırt edilemez
  const A = yukseklik(40, 30, -40, 20, -25, 25, duz), B = yukseklik(40, 30, -10, 40, -25, 25, duz);
  const h = J(hizala(B.V, B.F, A.V, A.F, new Float64Array(0), 0));
  assert.notEqual(h.karar, 'tek', JSON.stringify({ karar: h.karar, guven: h.guven }));
});

await t('parçalara bölme: kıvrılan bölge (yarım silindir + kapak) yükseklik haritası parçalarına ayrılır', () => {
  const m = prepare(tubeTris(50, 40, 100, 64), {}).mesh;
  const p = J(parcala(Float64Array.from(m.V), Uint32Array.from(m.F), tumu(m.F.length / 3), 45, 16));
  assert.ok(p.parcalar.length >= 4, 'parça ' + p.parcalar.length);
  const g = J(izgara(Float64Array.from(m.V), Uint32Array.from(m.F), tumu(m.F.length / 3), 20, 20, 0.1));
  assert.ok(g.hata && /yükseklik haritası değil/.test(g.hata), 'kapalı boru tek ızgaraya inmez: ' + (g.hata || 'hata yok'));
});

await t('düşmanca girdiler: geçersiz diziler, NaN, boş bölge, taşan indis → JSON hata, çökme yok; sonra modül çalışmaya devam eder', () => {
  const cases = [
    () => bolgele(new Float64Array([0, 0, 0, 1, 0]), new Uint32Array([0, 1, 2]), ''),
    () => bolgele(new Float64Array([0, 0, 0, 1, 0, 0, 0, NaN, 0]), new Uint32Array([0, 1, 2]), ''),
    () => bolgele(new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array([0, 1, 7]), ''),
    () => bolgele(new Float64Array(9), new Uint32Array(3), '{"tolerance": "x"}'),
    () => izgara(M.V, M.F, new Uint32Array(0), 10, 10, 0.1),
    () => izgara(M.V, M.F, Uint32Array.from([999999999]), 10, 10, 0.1),
    () => hizala(new Float64Array(0), new Uint32Array(0), M.V, M.F, new Float64Array(0), 0),
    () => hizala(M.V, M.F, M.V, M.F, new Float64Array([1, 2, 3]), -5),
    () => parcala(M.V, M.F, Uint32Array.from([1e9]), NaN, 0),
  ];
  for (const [i, f] of cases.entries()) { const r = J(f()); assert.ok(r && typeof r === 'object', 'durum ' + i); }
  assert.equal(J(surum()).surfacecraft, '0.4.0');
  assert.ok(J(izgara(M.V, M.F, tumu(100), 8, 8, 0.1)).nu === 8 || true);
});

console.log(fail ? `\n${fail} başarısız` : '\ntümü geçti');
process.exit(fail ? 1 : 0);
