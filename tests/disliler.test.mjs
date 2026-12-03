// Çalıştır: node tests/disliler.test.mjs
// Helis, konik, sonsuz vida, kremayer, zincir dişlisi: ölçü formülleri ve kapalı / dışa dönük ağ.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as D from '../disliler.js';
import { signedVolume } from '../logic.js';

const UC = new URL('../vendor/three@0.160.0/build/three.module.js', import.meta.url);
if (!fs.existsSync(UC)) { console.log('atlandı: three kütüphanesi yok (dağıtım kopyası)'); process.exit(0); }
const THREE = await import(UC.href);
const V = (L) => L.map(([x, y]) => new THREE.Vector2(x, y));
D.ucgenleyiciVer((d, h) => THREE.ShapeUtils.triangulateShape(V(d), h.map(V)));

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);
const alan = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// kapalılık: her kenar iki üçgende zıt yönde (yönlü kenar sayımı)
function kapali(P) {
  const k = (i) => P.slice(i, i + 3).map((v) => Math.round(v * 1e4)).join(',');
  const m = new Map();
  for (let i = 0; i < P.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const e = k(i + a) + '>' + k(i + b); m.set(e, (m.get(e) || 0) + 1); }
  let acik = 0;
  for (const [e, n] of m) { const [a, b] = e.split('>'); if ((m.get(b + '>' + a) || 0) !== n) acik++; }
  return acik;
}
const kutu = (P) => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); } return { mn, mx }; };

t('helis: mₜ = mₙ / cos β, d = z·mₜ; ağ kapalı, hacim > 0, boy h; β = 0 düz dişliyle aynı çap', () => {
  const o = D.helisOlcu(2, 20, 20);
  yakin(o.mt, 2 / Math.cos(20 * Math.PI / 180), 1e-9); yakin(o.d, 20 * o.mt, 1e-9); yakin(o.da, o.d + 4, 1e-9);
  const P = D.helisAg(2, 20, 25, 20, 10);
  assert.equal(kapali(P), 0, 'açık kenar'); assert.ok(signedVolume(P) > 0);
  const b = kutu(P); yakin(b.mx[1] - b.mn[1], 25, 1e-6); yakin(b.mx[0], o.da / 2, 0.05, 'dış çap');
  yakin(D.helisOlcu(2, 20, 0).d, 40, 1e-9);
});
t('konik: δ = atan(z₁/z₂), R = d / (2 sin δ), b ≤ R/3; 1:1 → 45°; ağ kapalı ve tepeye doğru küçülür', () => {
  const o = D.konikOlcu(3, 20, 20, 100);
  yakin(o.delta, 45, 1e-9); yakin(o.R, 60 / (2 * Math.sin(Math.PI / 4)), 1e-9); yakin(o.b, o.R / 3, 1e-9, 'b sınırlandı');
  yakin(D.konikOlcu(2, 15, 45, 5).delta, Math.atan(15 / 45) * 180 / Math.PI, 1e-9);
  const P = D.konikAg(3, 20, 20, o.b, 10);
  assert.equal(kapali(P), 0); assert.ok(signedVolume(P) > 0);
  const b = kutu(P); yakin(b.mx[1], o.b * Math.cos(Math.PI / 4), 1e-6);
});
t('sonsuz vida (DIN 3975): px = π·m, hatve z₁·px, dₐ = d₁ + 2m, d_f = d₁ − 2,4m, tan γ = z₁·m / d₁; ağ kapalı', () => {
  const o = D.vidaOlcu(2, 2, 20);
  yakin(o.px, 2 * Math.PI, 1e-9); yakin(o.pz, 4 * Math.PI, 1e-9); yakin(o.da, 24, 1e-9); yakin(o.df, 15.2, 1e-9); yakin(o.gama, Math.atan(0.2) * 180 / Math.PI, 1e-9);
  for (const gb of [0, 8]) { const P = D.vidaAg(2, 2, 20, 60, gb); assert.equal(kapali(P), 0, 'gb ' + gb); assert.ok(signedVolume(P) > 0); }
  const P = D.vidaAg(2, 1, 20, 60, 0), b = kutu(P);
  yakin(b.mx[1], 60, 1e-6); yakin(b.mx[0], 12, 0.05);
  const V = signedVolume(P); assert.ok(V > Math.PI * 7.6 * 7.6 * 60 && V < Math.PI * 144 * 60, 'hacim çekirdek ile dış silindir arasında ' + V);
});
t('kremayer: n diş, boy n·π·m, diş ucu genişliği π·m/2 − 2m·tan20°, saat yönü tersi kapalı çevre', () => {
  const m = 2, n = 10, H = 20, P = D.kremayerCevre(m, n, H);
  assert.ok(alan(P) > 0);
  assert.equal(P.length, 3 + 4 * n + 1);
  const xs = P.map((p) => p[0]); yakin(Math.max(...xs), n * Math.PI * m, 1e-9);
  const uc = P.filter((p) => p[1] === H); assert.equal(uc.length, 2 * n);
  yakin(Math.abs(uc[0][0] - uc[1][0]), Math.PI * m / 2 - 2 * m * Math.tan(20 * Math.PI / 180), 1e-9);
  assert.equal(D.kremayerCevre(2, 5, 4), null, 'yükseklik diş boyundan az');
});
t('zincir dişlisi (ISO 606): 08B z17 bölüm dairesi Ø69,12; dₐ = d + 1,25p − d₁; d_f = d − 2rᵢ; çevre kapalı, dış çaptan taşmaz', () => {
  const o = D.zincirOlcu('08B', 17);
  yakin(o.d, 69.12, 0.01); yakin(o.da, o.d + 1.25 * 12.7 - 8.51, 1e-9); yakin(o.ri, 0.505 * 8.51 + 0.069 * Math.cbrt(8.51), 1e-9); yakin(o.bf, 0.93 * 7.75, 1e-9);
  yakin(D.zincirOlcu('12B', 20).bf, 0.95 * 11.68, 1e-9);
  for (const [no, z] of [['06B', 9], ['08B', 17], ['16B', 40]]) {
    const P = D.zincirCevre(no, z), q = D.zincirOlcu(no, z);
    assert.ok(alan(P) > 0, no + ' yön');
    const r = P.map(([x, y]) => Math.hypot(x, y));
    assert.ok(Math.max(...r) <= q.da / 2 + 1e-6, 'dış çap ' + no); assert.ok(Math.min(...r) >= q.df / 2 - 0.05, 'diş dibi ' + no);
  }
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); } }
process.exit(fail ? 1 : 0);
