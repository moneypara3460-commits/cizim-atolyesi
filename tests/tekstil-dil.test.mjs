// Tekstil çıktılarının İngilizcesi: yazılı örgü talimatı, operatör programı, knitout, SVG, PDF satırları (node tests/tekstil-dil.test.mjs)
import assert from 'node:assert/strict';
import { motor } from '../dil/motor.js';
import en from '../dil/en.js';
import ek from '../dil/en-tekstil.js';
import { svgDil, satirDil, knitoutDil, metinDil } from '../dil/cikti.js';
import * as K from '../tx/knit/chart.js';
import * as MC from '../tx/knit/machine.js';
import { pdfDoc } from '../tx/pdf.js';
import { OP_MACHINES, OP_TEMPLATES } from '../tx/production.js';
let n = 0; const t = (ad, f) => { f(); n++; console.log('ok   ' + ad); };
const cevir = motor({ ...en, ...ek }, { nokta: true, tekil: true }), TR = /[ğışĞİŞçöüÇÖÜ]/;
const ing = (f) => { globalThis.__dil = { dil: 'en', cevir }; try { return f(); } finally { delete globalThis.__dil; } };
t('bölüm sözlüğü: aynı sözcük tekstilde doğru anlama gelir', () => {
  for (const [a, b] of [['Kalıp', 'Pattern'], ['Kol', 'Sleeve'], ['Kaynak', 'Source'], ['Yay', 'Grade'], ['Parça', 'Piece'], ['Fire (%)', 'Waste (%)']]) assert.equal(cevir(a), b);
  assert.equal(motor(en)('Kalıp'), 'Mold');
});
t('yazılı örgü talimatı İngilizce: örgü terimleri, ilmek sayıları aynı', () => {
  for (const k of Object.keys(K.TEMPLATES)) { const ch = K.fromTemplate(k), L = K.instructions(ch), E = ing(() => satirDil(L)); assert.equal(E.length, L.length);
    E.forEach((s, i) => { assert.ok(!TR.test(s), k + ': ' + s); assert.equal((s.match(/\d+/g) || []).join(), (L[i].match(/\d+/g) || []).join(), s); }); assert.deepEqual(satirDil(L), L); }
  assert.match(ing(() => satirDil(K.instructions(K.fromTemplate(Object.keys(K.TEMPLATES)[0]))))[0], /^row 1 \(right side, right to left\): \d+ knit/);
});
t('operasyon ve makine adları çevrilmiş', () => { for (const v of Object.values(OP_MACHINES)) assert.ok(!TR.test(cevir(v)), v); for (const L of Object.values(OP_TEMPLATES)) for (const o of L) assert.ok(!TR.test(cevir(Array.isArray(o) ? o[0] : o.name)), JSON.stringify(o)); });
t('knitout: komut ve başlıklar aynı, yalnız açıklama değişir', () => {
  const m = ';!knitout-2\n;;Machine: X\n;Çizim Atölyesi — A · 12 iğne × 8 sıra · DOĞRULANMAMIŞ\nknit + f1 1\n', c = ing(() => knitoutDil(m)).split('\n');
  assert.equal(c[0], ';!knitout-2'); assert.equal(c[1], ';;Machine: X'); assert.equal(c[3], 'knit + f1 1'); assert.match(c[2], /12 needles × 8 rows/); assert.equal(knitoutDil(m), m);
});
t('SVG: yalnız yazı değişir, kaçış korunur', () => {
  const s = '<svg><path d="M0 0"/><text x="1">KUMAŞ KATI</text><text>A &amp; B</text></svg>', c = ing(() => svgDil(s));
  assert.equal(c, '<svg><path d="M0 0"/><text x="1">FABRIC FOLD</text><text>A &amp; B</text></svg>'); assert.equal(svgDil(s), s);
});
t('PDF yazısı merkezde çevrilir, olmayan işaret ? çıkmaz', () => {
  const yaz = (s) => { const d = pdfDoc(), p = d.page(100, 100); p.text(1, 1, 8, s); return p.ops.join('\n'); };
  assert.match(ing(() => yaz('KUMAŞ KATI')), /FABRIC FOLD/); assert.ok(!/FABRIC/.test(yaz('KUMAŞ KATI'))); assert.ok(!yaz('• A ↔ B ≥ 2').includes('?')); assert.equal(metinDil('Kalıp'), 'Kalıp');
});
console.log(`tekstil-dil: ${n} test geçti`);
