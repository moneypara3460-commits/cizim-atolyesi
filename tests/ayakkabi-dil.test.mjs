// Ayakkabı Modelhanesi'nin İngilizcesi: bölüm sözlüğü, hazır parçalar, SVG, DXF ve PDF çıktısı (node tests/ayakkabi-dil.test.mjs)
import assert from 'node:assert/strict';
import { motor } from '../dil/motor.js';
import en from '../dil/en.js';
import ek from '../dil/en-ayakkabi.js';
import { svgDil } from '../dil/cikti.js';
import * as M from '../ayk/model.js';
import * as E from '../ayk/export.js';
import * as NE from '../ayk/nest.js';
import { MODELS } from '../ayk/auto.js';
import { addSample } from '../ayk/sample.js';
let n = 0; const t = (ad, f) => { f(); n++; console.log('ok   ' + ad); };
const cevir = motor({ ...en, ...ek }, { nokta: true, tekil: true }), TR = /[ğışĞİŞçöüÇÖÜ]/, temiz = (s) => s.replace(/Çizim Atölyesi/g, '');
const ing = (f) => { globalThis.__dil = { dil: 'en', cevir }; try { return f(); } finally { delete globalThis.__dil; } };
const proje = () => { const p = M.createProject({ name: 'Test', size: '40' }); addSample(p); return p; };
const yazilar = (svg) => [...svg.matchAll(/<(?:text|title|desc)\b[^>]*>([^<]*)/g)].map((m) => m[1]);
t('bölüm sözlüğü: aynı sözcük ayakkabıda doğru anlama gelir', () => {
  for (const [a, b] of [['Kalıp', 'Last'], ['Saya', 'Upper'], ['Ön saya', 'Vamp'], ['Yan saya', 'Quarter'], ['Dil', 'Tongue'], ['Montaj payı', 'Lasting allowance'], ['Numara serisi', 'Size range'], ['1. Orta çizgi (simetri ekseni) (128,6 mm, Pay yok)', '1. Center line (axis of symmetry) (128.6 mm, No allowance)'], ['Deri · 1,4 mm · En yönünde (boy %8, en %15)', 'Leather · 1.4 mm · Widthwise (length 8%, width 15%)']]) assert.equal(cevir(a), b);
  assert.equal(motor(en)('Kalıp'), 'Mold');
});
t('model tipleri, malzemeler, paylar, katmanlar ve yöntemler çevrilmiş', () => {
  const L = [...Object.values(MODELS).map((m) => m.name), ...Object.values(M.ALLOW).flatMap((a) => [a.name, a.desc]), ...M.LAYERS.map((l) => l.name)].filter(Boolean);
  assert.ok(L.length > 20); for (const x of L) assert.ok(!TR.test(cevir(x)), x);
});
t('SVG: yazılar İngilizce, çizim birebir aynı; Türkçede dosya değişmez', () => {
  const p = proje(), a = E.toSVG(p, {}), b = ing(() => svgDil(E.toSVG(p, {}))); assert.equal(svgDil(a), a);
  const y = yazilar(b); assert.ok(y.length > 10); for (const s of y) assert.ok(!TR.test(temiz(s)), s);
  const yol = (s) => [...s.matchAll(/ d="([^"]*)"| points="([^"]*)"/g)].map((m) => m[0]).join(); assert.equal(yol(a), yol(b)); assert.match(b, /scale 1:1 · size 40/);
});
t('DXF: yalnız yazı satırı değişir; katman adları, ölçüler ve satır sayısı aynı', () => {
  const p = proje(), a = E.toDXF(p, {}).split(/\r?\n/), b = ing(() => E.toDXF(p, {})).split(/\r?\n/); assert.equal(a.length, b.length); let f = 0;
  a.forEach((x, i) => { if (x !== b[i]) { f++; assert.equal(a[i - 1].trim(), '1', x + ' → ' + b[i]); } }); assert.ok(f > 2); assert.ok(b.includes('KESIM'));
});
t('PDF: sayfa sayısı aynı, başlıklar İngilizce', () => {
  const p = proje(), a = E.toPDF(p, {}), b = ing(() => E.toPDF(p, {})), s = Buffer.from(b.bytes).toString('latin1'); assert.equal(a.pages, b.pages);
  assert.match(s, /SCALE 1:1/); assert.match(s, /Vamp/); assert.match(Buffer.from(a.bytes).toString('latin1'), /1:1/); assert.ok(!/SCALE/.test(Buffer.from(a.bytes).toString('latin1')));
});
assert.equal(typeof NE.nestSVG, 'function');
console.log(`ayakkabi-dil: ${n} test geçti`);
