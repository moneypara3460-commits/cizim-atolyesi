// Çalıştır: node tests/pokayoke.test.mjs
// Ters takılamaz kontrolü: hacimsel ızgara, dönüş eşleşmesi, delik deseni, risk / simetrik / tek yön / deliksiz ayrımı,
// delik kaydırma önerisinin gerçekten deseni bozduğu.
import assert from 'node:assert/strict';
import { pokaYoke, pokaYokeRapor, kutu, izgara, farkOrani } from '../pokayoke.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
// kutu üçgenleri (dışa bakan)
function kutuTris(x0, y0, z0, x1, y1, z1) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]];
  return f.flatMap((q) => q.flatMap((i) => v[i]));
}
const birles = (...L) => new Float32Array(L.flat());
const delik = (id, x, z, d = 8) => ({ id, ad: 'Delik ' + id, tris: new Float32Array(kutuTris(x - d / 2, -5, z - d / 2, x + d / 2, 15, z + d / 2)) });
// 100 × 10 × 60 plaka (y: 0–10), dört köşe deliği simetrik
const plaka = () => kutuTris(-50, 0, -30, 50, 10, 30);
const dortDelik = [delik(1, -40, -20), delik(2, 40, -20), delik(3, -40, 20), delik(4, 40, 20)];

t('Izgara: kutu dolu, hacim doğru; simetrik kutuda bütün dönüşlerde fark yok', () => {
  const tr = new Float32Array(plaka()), B = kutu(tr), Z = izgara(tr, B, 40);
  const dolu = Z.G.reduce((s, v) => s + v, 0), hacim = dolu * Z.h ** 3;
  assert.ok(Math.abs(hacim - 60000) / 60000 < 0.05, 'hacim ' + hacim);
  for (const R of [{ eksen: 0, aci: 180 }, { eksen: 1, aci: 180 }, { eksen: 2, aci: 180 }]) assert.equal(farkOrani(Z, R), 0);
});

t('Simetrik plaka + simetrik delikler: yönü fark etmez', () => {
  const r = pokaYoke([{ id: 10, ad: 'Plaka', tris: new Float32Array(plaka()) }], dortDelik);
  assert.equal(r.parcalar[0].durum, 'simetrik'); assert.equal(r.risk, 0);
});

t('Bir köşesinde kulak olan plaka + simetrik delikler: TERS TAKILABİLİR, fark yeri ve öneriler', () => {
  const tr = birles(plaka(), kutuTris(30, 10, 10, 50, 30, 30));   // sağ ön üstte 20 mm kulak
  const r = pokaYoke([{ id: 10, ad: 'Braket', tris: tr }], dortDelik);
  const p = r.parcalar[0];
  assert.equal(p.durum, 'risk'); assert.equal(r.risk, 1);
  assert.ok(p.riskler.some((R) => R.id === 'y180'), JSON.stringify(p.riskler));
  assert.ok(p.oneriler.length === 3 && /kaydır/.test(p.oneriler[0]) && /ISO 8734/.test(p.oneriler[1]));
  assert.ok(/üst/.test(p.yer), p.yer);
});

t('Aynı braket, delik deseni kaçık: yalnız doğru yönde takılır (risk yok)', () => {
  const tr = birles(plaka(), kutuTris(30, 10, 10, 50, 30, 30));
  const kacik = [delik(1, -40, -20), delik(2, 40, -20), delik(3, -40, 20), delik(4, 35, 20)];
  const r = pokaYoke([{ id: 10, ad: 'Braket', tris: tr }], kacik);
  assert.equal(r.parcalar[0].durum, 'tekyon');
});

t('Önerilen delik kaydırma gerçekten deseni bozar', () => {
  const tr = birles(plaka(), kutuTris(30, 10, 10, 50, 30, 30));
  const p = pokaYoke([{ id: 10, ad: 'Braket', tris: tr }], dortDelik).parcalar[0];
  const m = /"Delik (\d)" deliğini ([XYZ]) yönünde ([+-]?\d+) mm/.exec(p.oneriler[0]);
  assert.ok(m, p.oneriler[0]);
  const yeni = dortDelik.map((h) => (h.id === +m[1] ? (() => { const k = { X: 0, Y: 1, Z: 2 }[m[2]], d = +m[3], tr2 = Float32Array.from(h.tris, (v, i) => (i % 3 === k ? v + d : v)); return { ...h, tris: tr2 }; })() : h));
  assert.equal(pokaYoke([{ id: 10, ad: 'Braket', tris: tr }], yeni).parcalar[0].durum, 'tekyon');
});

t('Deliksiz asimetrik parça bilgi olarak; standart parça denetlenmez; sıralama risk önce', () => {
  const tr = birles(plaka(), kutuTris(30, 10, 10, 50, 30, 30));
  const r = pokaYoke([{ id: 1, ad: 'Cıvata', tris: new Float32Array(plaka()), std: true }, { id: 2, ad: 'Düz plaka', tris: new Float32Array(plaka()) }, { id: 3, ad: 'Braket', tris: tr }], dortDelik);
  assert.deepEqual(r.parcalar.map((p) => [p.ad, p.durum]), [['Braket', 'risk'], ['Düz plaka', 'simetrik'], ['Cıvata', 'std']]);
  assert.equal(pokaYoke([{ id: 2, ad: 'Kaynaklı kulak', tris: tr }], []).parcalar[0].durum, 'deliksiz');
});

t('Kare taban: 90° döndürünce delikler denk geliyorsa 90° riski de yazılır', () => {
  const kare = birles(kutuTris(-40, 0, -40, 40, 10, 40), kutuTris(20, 10, 20, 40, 25, 40));
  const D = [delik(1, -30, -30), delik(2, 30, -30), delik(3, -30, 30), delik(4, 30, 30)];
  const p = pokaYoke([{ id: 5, ad: 'Kare flanş', tris: kare }], D).parcalar[0];
  assert.equal(p.durum, 'risk');
  assert.ok(p.riskler.some((R) => R.id === 'y90') && p.riskler.some((R) => R.id === 'y180'), JSON.stringify(p.riskler.map((R) => R.id)));
});

t('Birleşik parça (iç içe gövdeler ayrı dizi): her gövde ayrı doldurulur, risk yine bulunur', () => {
  const r = pokaYoke([{ id: 10, ad: 'Braket', tris: [new Float32Array(plaka()), new Float32Array(kutuTris(30, 5, 10, 50, 30, 30))] }], dortDelik);
  assert.equal(r.parcalar[0].durum, 'risk');
  const B = kutu([new Float32Array(plaka()), new Float32Array(kutuTris(30, 5, 10, 50, 30, 30))]);
  const Z = izgara([new Float32Array(plaka()), new Float32Array(kutuTris(30, 5, 10, 50, 30, 30))], B, 40);
  const v = Z.G.reduce((s, x) => s + x, 0) * Z.h ** 3;
  assert.ok(Math.abs(v - (60000 + 20 * 20 * 20)) / 68000 < 0.06, 'birleşim hacmi ' + v);
});

t('Rapor', () => {
  const tr = birles(plaka(), kutuTris(30, 10, 10, 50, 30, 30));
  const L = pokaYokeRapor(pokaYoke([{ id: 10, ad: 'Braket', tris: tr }], dortDelik), 'deneme');
  assert.ok(L[0].includes('POKA-YOKE') && L.some((x) => /TERS TAKILABİLİR/.test(x)) && L.some((x) => /Öneri:/.test(x)));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
