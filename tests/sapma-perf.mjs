// Çalıştır: node --expose-gc tests/sapma-perf.mjs [--hizli]
// Sapma motoru performans ve bellek ölçümü (gerçek OCCT, occt-ops 'deviation'). Ağır olduğu için run-all'a girmez.
// Çıktı: konsol tablosu + reports/sapma-perf.json. Ölçümler bu makineye özgüdür; telefonda ayrıca ölçülmelidir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Module from '../vendor/occt/replicad_single.js';
import { initOCCT } from '../occt.js';
import { runOp } from '../occt-ops.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HIZLI = process.argv.includes('--hizli');
const K = await initOCCT(Module, { print: () => {}, printErr: () => {} });
const gc = () => { if (global.gc) { global.gc(); global.gc(); } };
const MB = (b) => Math.round((b / 1048576) * 10) / 10;
const wasmMB = () => MB(K.oc.HEAPU8 ? K.oc.HEAPU8.buffer.byteLength : K.oc.wasmMemory?.buffer?.byteLength || 0);
const bellek = () => { gc(); const m = process.memoryUsage(); return { rssMB: MB(m.rss), heapMB: MB(m.heapUsed), externalMB: MB(m.external), arrayBuffersMB: MB(m.arrayBuffers), wasmMB: wasmMB() }; };
const P0 = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, op: 'add' }, p = (o) => ({ ...P0, ...o });

const PARCALAR = {
  'plaka 100 delik 200×200': [p({ type: 'box', w: 200, h: 8, l: 200, rv: 6 }), ...Array.from({ length: 100 }, (_, i) => p({ type: 'cylinder', d: 8, h: 12, x: -90 + 20 * (i % 10), z: -90 + 20 * Math.floor(i / 10), y: -2, op: 'sub' }))],
  'plaka 400 delik 300×300 (büyük)': [p({ type: 'box', w: 300, h: 10, l: 300, rv: 8 }), ...Array.from({ length: 400 }, (_, i) => p({ type: 'cylinder', d: 6, h: 14, x: -142.5 + 15 * (i % 20), z: -142.5 + 15 * Math.floor(i / 20), y: -2, op: 'sub' }))],
  'dönel mil (silindir + koni + küre)': [p({ type: 'cylinder', d: 40, h: 30 }), p({ type: 'cone', d: 40, d2: 20, h: 25, y: 30 }), p({ type: 'sphere', d: 26, y: 48 })],
  'radyuslu blok + cepler': [p({ type: 'box', w: 60, h: 40, l: 50, r: 4 }), p({ type: 'cylinder', d: 20, h: 44, y: -2, op: 'sub' }), p({ type: 'box', w: 12, h: 10, l: 30, x: 22, y: 32, op: 'sub', rv: 3 }), p({ type: 'box', w: 12, h: 10, l: 30, x: -22, y: 32, op: 'sub', rv: 3 })],
};

// yüzeye yakın tarama benzetimi (OCCT ağı 0,01; alan orantılı; normal yönünde ±0,3 mm)
function tarama(descs, n, seed = 1) {
  const sh = K.model(descs).shape, m = K.mesh(sh, 0.01, 0.2), P = m.positions, I = m.index, nT = I.length / 3;
  const cum = new Float64Array(nT + 1), N = new Float32Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x) || 1;
    cum[t + 1] = cum[t] + l / 2; N[t * 3] = x[0] / l; N[t * 3 + 1] = x[1] / l; N[t * 3 + 2] = x[2] / l;
  }
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = new Float32Array(n * 3);
  let t = 0;
  for (let i = 0; i < n; i++) {
    const hedef = ((i + rnd()) / n) * cum[nT]; while (t < nT - 1 && cum[t + 1] < hedef) t++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, w = 1 - u - v, dl = (rnd() - 0.5) * 0.6;
    for (let k = 0; k < 3; k++) pts[i * 3 + k] = w * P[a + k] + u * P[b + k] + v * P[c + k] + N[t * 3 + k] * dl;
  }
  K.free();
  return pts;
}

const satirlar = [];
async function olc(ad, descs, n, exact, extra = {}) {
  const pts = tarama(descs, n);
  const once = bellek();
  const t0 = performance.now();
  const r = await runOp(K, 'deviation', { descs, points: pts, exact, budgetMs: 900000, meshToleranceMm: 0.01, coverageRadiusMm: 1, ...extra });
  const toplam = performance.now() - t0;
  const tepe = process.memoryUsage();
  K.free();
  r.perPoint = null;
  const sonra = bellek();
  const sat = {
    parca: ad, noktalar: n, kip: exact, ucgen: r.mesh.triangles, yuz: r.faces.total,
    toplam_sn: +(toplam / 1000).toFixed(2),
    ag_ms: Math.round(r.timing.meshMs + r.timing.prepareMs), agHatasiOlcumu_ms: Math.round(r.timing.meshDeviationMs),
    agKatmani_ms: Math.round(r.timing.meshLayerMs), kesin_ms: r.timing.exactMs ? Math.round(r.timing.exactMs) : 0, rapor_ms: Math.round(r.timing.reportMs),
    nokta_basi_us: +((toplam * 1000) / n).toFixed(1),
    occtNokta: r.exactSelection.occtPoints, occtSorgu: r.exactSelection.occtQueries, duzlemKesin: r.exactSelection.planarOnly,
    kesinAtlanan: r.report.exactSkipped, kesinBasarisiz: r.report.exactFailed,
    agSiniri_mm: +r.mesh.boundMm.toFixed(4), olculenAgHatasi_mm: +r.report.reference.meshDeviation.observedMaxMm.toFixed(4), sinirAsimi: r.report.reference.meshDeviation.boundExceeded,
    bellek_once: once, bellek_tepe_rssMB: MB(tepe.rss), bellek_sonra: sonra,
  };
  satirlar.push(sat);
  console.log(`${ad.padEnd(34)} ${String(n).padStart(8)} ${exact.padEnd(4)} ${String(sat.toplam_sn).padStart(7)} sn  ${String(sat.nokta_basi_us).padStart(6)} µs/nokta  üçgen ${sat.ucgen}  OCCT ${sat.occtNokta}  RSS tepe ${sat.bellek_tepe_rssMB} MB  WASM ${sonra.wasmMB} MB  sınır ${sat.agSiniri_mm} (aşım ${sat.sinirAsimi})`);
  return r;
}

console.log('Node', process.version, '· başlangıç belleği', JSON.stringify(bellek()));
console.log('\n— Ölçek: nokta sayısı —');
const N1 = HIZLI ? [10000, 100000] : [10000, 100000, 1000000];
for (const n of N1) await olc('plaka 100 delik 200×200', PARCALAR['plaka 100 delik 200×200'], n, 'auto');
for (const n of N1) await olc('plaka 100 delik 200×200', PARCALAR['plaka 100 delik 200×200'], n, 'none');
console.log('\n— Büyük ve karmaşık geometriler (100 000 nokta) —');
for (const ad of ['plaka 400 delik 300×300 (büyük)', 'dönel mil (silindir + koni + küre)', 'radyuslu blok + cepler']) await olc(ad, PARCALAR[ad], HIZLI ? 20000 : 100000, 'auto');
console.log('\n— İnce ağ (0,002 mm): büyük üçgen sayısı, BVH belleği —');
await olc('plaka 400 delik 300×300 (büyük)', PARCALAR['plaka 400 delik 300×300 (büyük)'], HIZLI ? 20000 : 100000, 'auto', { meshToleranceMm: 0.002 });
console.log('\n— Kaba kuvvet karşılaştırması: auto / all (10 000 nokta, büyük plaka) —');
await olc('plaka 400 delik 300×300 (büyük)', PARCALAR['plaka 400 delik 300×300 (büyük)'], 10000, 'all');
await olc('plaka 400 delik 300×300 (büyük)', PARCALAR['plaka 400 delik 300×300 (büyük)'], 10000, 'auto');
console.log('\n— Sızıntı: aynı iş 8 kez (radyuslu blok, 50 000 nokta, auto) —');
const sizinti = [];
for (let k = 0; k < 8; k++) { await olc('radyuslu blok + cepler', PARCALAR['radyuslu blok + cepler'], 50000, 'auto'); sizinti.push(satirlar[satirlar.length - 1].bellek_sonra); }
const art = { heapMB: +(sizinti[7].heapMB - sizinti[1].heapMB).toFixed(1), wasmMB: +(sizinti[7].wasmMB - sizinti[1].wasmMB).toFixed(1), rssMB: +(sizinti[7].rssMB - sizinti[1].rssMB).toFixed(1) };
console.log('2. → 8. koşu bellek değişimi:', JSON.stringify(art));

fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', 'sapma-perf.json'), JSON.stringify({ at: new Date().toISOString(), node: process.version, cpu: (await import('node:os')).cpus()[0]?.model, cores: (await import('node:os')).cpus().length, hizli: HIZLI, satirlar, sizinti: { kosular: sizinti, degisim_2_8: art } }, null, 1));
console.log('\nreports/sapma-perf.json yazıldı');
