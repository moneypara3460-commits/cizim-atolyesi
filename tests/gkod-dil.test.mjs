// G-kodu açıklamalarının dili: freze (5 kumanda), güvenlik satırları, kesilme, dışarı sızma (node tests/gkod-dil.test.mjs)
import assert from 'node:assert/strict';
import * as C from '../cam.js';
import { gkodAciklama as G } from '../dil/gkod.js';
import { parseProgram, guessDiameter, guessType } from '../gcheck.js';
import { karsilastir } from './gkod-dil-yardim.mjs';
const t = (ad, f) => { f(); console.log('ok   ' + ad); };
function kutu(a, b) { const [x0, y0, z0] = a, [x1, y1, z1] = b, v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; return [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]].flatMap((q) => q.flatMap((i) => v[i])); }
const job = { tris: Float32Array.from([...kutu([0, 0, 0], [60, 10, 40]), ...kutu([0, 10, 0], [15, 20, 40])]), res: 0.5, stock: { side: 2, top: 1, bottom: 5 }, name: 'Kapak parçası',
  tools: [{ id: 1, n: 1, type: 'flat', d: 8, flutes: 3, flute: 40, rpm: 8000, feed: 1200, plunge: 300 }, { id: 2, n: 2, type: 'ball', d: 6, flutes: 2, flute: 40, rpm: 10000, feed: 1500, plunge: 300 }],
  ops: [{ type: 'face', on: true, tool: 1, stepdown: 1, stepover: 0.6 }, { type: 'rough', on: true, tool: 1, stepdown: 3, stepover: 0.45, allowR: 0.3, allowZ: 0.2 }, { type: 'wall', on: true, tool: 1, stepdown: 4 }, { type: 'finish', on: true, tool: 2, stepoverMM: 1 }] };
const R = C.plan(job);
t('freze: beş kumandada yalnız açıklama değişir, komut ve sayılar aynı', () => {
  assert.ok(R.ops.length >= 3);
  for (const post of ['fanuc', 'mach3', 'grbl', 'heidenhain', 'mazak']) for (const zero of ['center', 'bottom', 'corner']) for (const o of [{}, { dryRun: { clear: 7 } }, { valuable: true, firstPass: 0.5 }, { hhRetract: { mode: 'deger', mm: 50 } }, { hhRetract: { mode: 'eski', mm: 50 } }]) {
    const J = { ...job, zero }, tr = C.gcode(R, J, post, o), en = C.gcode(R, J, post, { ...o, dil: 'en' });
    karsilastir(tr, en, post + ' ' + JSON.stringify(o), ['KAPAK']);
    assert.ok(en.includes('KAPAK'), 'kullanıcının proje adı değişmez');
    assert.equal(C.gcode(R, J, post, { ...o, dil: 'tr' }), tr, 'Türkçede birebir aynı');
  }
});
t('kuru çalıştırma ve ilk çalıştırma uyarıları İngilizcede eksiksiz ve kesilmeden', () => {
  const en = C.gcode(R, job, 'fanuc', { dil: 'en', dryRun: { clear: 7 }, valuable: true, firstPass: 0.5 });
  for (const x of ['DRY RUN - AIR TEST PROGRAM - DOES NOT CUT', 'ALL Z VALUES SHIFTED UP BY', 'TOOL PASSES AT LEAST 7.0 MM ABOVE STOCK TOP', 'CHECK MACHINE Z STROKE', 'COOLANT OFF. LOAD THE REAL PROGRAM AFTERWARDS']) assert.ok(en.includes(x), x);
  assert.ok(/VALUABLE PART: FIRST PASS 50% FEED, RISKY LINES SLOW, SAFE Z \S+ MM\)/.test(en), 'güvenli Z satırı kesilmemeli');
  for (const s of ['ILK CALISTIRMA: KUMANDADA SIMULASYON, TEK BLOK VE DUSUK ILERLEME ILE DENE', 'MAZAK EIA/ISO PROGRAMI - MAZATROL DEGIL. KUMANDADA EIA/ISO OLARAK AC', 'IS SIFIRI G54 = PARCA CERCEVESI ORIJINI, DONER EKSENLER 0 DERECEDE', 'GERI CEKME: M140 MB 250.5 CARPISMA IZLEME DCM ACIK MAKINE ICIN', 'EN BUYUK Z 1250.5 - MAKINE Z STROGUNU 1100.5 MM ASIYOR', 'TAKIM HAM ON YUZUNUN EN AZ 100 MM ONUNDEN GECER - SOGUTMA KAPALI']) { const y = G(s, 'en'); assert.notEqual(y, s); assert.ok(y.length <= 70, y.length + ': ' + y); }
});
t('tanınmayan ad, dil belirtilmemiş ve sözlüğü olmayan dil: metin değişmez', () => {
  for (const s of ['KAPAK V2', 'constructor', 'TOSTRING', 'BENIM TAKIMIM']) assert.equal(G(s, 'en'), s);
  assert.equal(G('SOGUTMA KAPALI', undefined), 'SOGUTMA KAPALI'); assert.equal(G('SOGUTMA KAPALI', 'de'), 'SOGUTMA KAPALI');
});
t('kendi G-kodu denetimimiz İngilizce programda da takım çapını ve türünü aynı okur', () => {
  for (const post of ['fanuc', 'mach3', 'grbl', 'mazak']) {
    const oku = (dil) => { const P = parseProgram(C.gcode(R, { ...job, name: 'X' }, post, { dil })); return { t: [...P.tools].map(([n, x]) => [n, x.d, x.type]), h: P.ops.map((o) => [o.tool, o.moves.length]) }; };
    const a = oku('tr'), b = oku('en'); assert.ok(a.t.length >= 1); assert.deepEqual(b, a, post);
  }
  assert.equal(guessType('T2 D6 BALL END MILL'), 'ball'); assert.equal(guessType('T3 D8 DRILL'), 'drill'); assert.equal(guessDiameter('T1 D8 FLAT END MILL'), 8);
});
