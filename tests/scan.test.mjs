// Çalıştır: node tests/scan.test.mjs
// Tarama / ağ içe alma (STL, OBJ, PLY, GLB), ağ araçları ve ağdan CAD tanıma (saf JS, OCCT gerekmez).
// OCCT ile üretilmiş gerçek parçalarla tam gidiş-dönüş testi: tests/scan-occt.test.mjs
import assert from 'node:assert/strict';
import { parseMesh, parseSTL, sniff } from '../scan/mesh-import.js';
import { weld, measure, prepare, removeSmallPieces, simplify, scaleToKnown, toTris, edgeCheck } from '../scan/mesh-tools.js';
import { toPLY, toGLB } from '../scan/mesh-export.js';
import { alignToAxes, fitCAD, fitCircle, describe } from '../scan/fit.js';
import { toSTLBinary } from '../logic.js';
import { photoToParts, partsBounds, attachFloating } from '../scan/photo-parts.js';

let fail = 0;
const t = (name, fn) => {
  try { fn(); console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0]); }
};
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b} (±${tol})`);

/* ---------- sentetik ağlar (dışa bakan yüzler) ---------- */
function boxTris(w, h, l, o = [0, 0, 0]) {
  const x0 = o[0] - w / 2, x1 = o[0] + w / 2, y0 = o[1], y1 = o[1] + h, z0 = o[2] - l / 2, z1 = o[2] + l / 2;
  const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const Q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
  const out = [];
  for (const [a, b, c, d] of Q) for (const i of [a, b, c, a, c, d]) out.push(...P[i]);
  return new Float32Array(out);
}
// silindir (Y ekseni), n kenarlı, isteğe bağlı iç delik (boru)
function cylTris(d, h, n = 48, di = 0, o = [0, 0, 0]) {
  const R = d / 2, r = di / 2, out = [];
  const p = (rr, a, y) => [o[0] + rr * Math.cos(a), o[1] + y, o[2] + rr * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
    out.push(...p(R, a, 0), ...p(R, a, h), ...p(R, b, h), ...p(R, a, 0), ...p(R, b, h), ...p(R, b, 0));   // dış yan
    if (r) {
      out.push(...p(r, a, 0), ...p(r, b, h), ...p(r, a, h), ...p(r, a, 0), ...p(r, b, 0), ...p(r, b, h));   // iç yan (içe bakar)
      out.push(...p(r, a, h), ...p(R, b, h), ...p(R, a, h), ...p(r, a, h), ...p(r, b, h), ...p(R, b, h));   // üst halka
      out.push(...p(r, a, 0), ...p(R, a, 0), ...p(R, b, 0), ...p(r, a, 0), ...p(R, b, 0), ...p(r, b, 0));   // alt halka
    } else {
      out.push(...p(0, 0, h), ...p(R, b, h), ...p(R, a, h));
      out.push(...p(0, 0, 0), ...p(R, a, 0), ...p(R, b, 0));
    }
  }
  return new Float32Array(out);
}
function sphereTris(d, n = 24) {
  const R = d / 2, out = [];
  const p = (i, j) => { const th = (i / n) * Math.PI, ph = (j / (2 * n)) * 2 * Math.PI; return [R * Math.sin(th) * Math.cos(ph), R + R * Math.cos(th), R * Math.sin(th) * Math.sin(ph)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) {
    const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), e = p(i, j + 1);
    if (i > 0) out.push(...a, ...e, ...c);
    if (i < n - 1) out.push(...a, ...c, ...b);
  }
  return new Float32Array(out);
}
function rotate(tr, ax, ay, off = [0, 0, 0]) {
  const o = new Float32Array(tr.length);
  for (let i = 0; i < tr.length; i += 3) {
    let [x, y, z] = [tr[i], tr[i + 1], tr[i + 2]];
    [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
    [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)];
    o[i] = x + off[0]; o[i + 1] = y + off[1]; o[i + 2] = z + off[2];
  }
  return o;
}
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
function noisy(tr, s) {   // aynı köşe aynı gürültüyü alır (ağ kopmasın)
  const m = new Map(), o = tr.slice();
  for (let i = 0; i < o.length; i += 3) {
    const k = o[i].toFixed(4) + ',' + o[i + 1].toFixed(4) + ',' + o[i + 2].toFixed(4);
    let d = m.get(k); if (!d) { d = [gauss() * s, gauss() * s, gauss() * s]; m.set(k, d); }
    o[i] += d[0]; o[i + 1] += d[1]; o[i + 2] += d[2];
  }
  return o;
}
const fit = (tr, opt) => { const p = prepare(tr, {}); const a = alignToAxes(p.mesh); return fitCAD(a.mesh, opt); };

/* ---------- dosya biçimleri ---------- */
const BOX = boxTris(40, 20, 30);

t('STL ikili: okunur, biçim içerikten tanınır (uzantı yanlış olsa da)', () => {
  const b = toSTLBinary(BOX, false);
  assert.equal(sniff(b), 'stl');
  const r = parseMesh(b, 'parca.bin');
  assert.equal(r.format, 'stl'); assert.equal(r.tris.length, BOX.length);
  near(measure(weld(r.tris)).volume, 40 * 20 * 30, 1e-3);
});

t('STL metin: okunur', () => {
  let s = 'solid x\n';
  for (let i = 0; i < BOX.length; i += 9) s += ` facet normal 0 0 0\n  outer loop\n${[0, 1, 2].map((k) => `   vertex ${BOX[i + k * 3]} ${BOX[i + k * 3 + 1]} ${BOX[i + k * 3 + 2]}\n`).join('')}  endloop\n endfacet\n`;
  const r = parseMesh(new TextEncoder().encode(s + 'endsolid x\n'), 'a.stl');
  assert.equal(r.tris.length, BOX.length);
});

t('OBJ: dörtgen yüzler üçgene bölünür, eksi köşe numarası çalışır', () => {
  const s = 'v 0 0 0\nv 10 0 0\nv 10 10 0\nv 0 10 0\nf 1 2 3 4\nf -4 -2 -1\n';
  const r = parseMesh(new TextEncoder().encode(s), 'a.obj');
  assert.equal(r.tris.length / 9, 3);
});

t('OBJ: yalnız noktalar (nokta bulutu) anlaşılır hatayla reddedilir', () => {
  assert.throws(() => parseMesh(new TextEncoder().encode('v 0 0 0\nv 1 0 0\n'), 'a.obj'), /nokta bulutu/);
});

t('PLY: dışa aktarılan ikili PLY geri okunur, hacim aynı', () => {
  const b = toPLY(BOX);
  assert.equal(sniff(b), 'ply');
  const r = parseMesh(b, 'a.ply');
  near(measure(weld(r.tris)).volume, 24000, 0.5);
});

t('PLY metin: okunur', () => {
  const s = 'ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nelement face 2\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n10 0 0\n10 10 0\n0 10 0\n3 0 1 2\n3 0 2 3\n';
  const r = parseMesh(new TextEncoder().encode(s), 'a.ply');
  assert.equal(r.tris.length / 9, 2);
});

t('GLB: dışa aktarılan GLB geri okunur (metre ↔ mm), hacim aynı', () => {
  const b = toGLB(BOX);
  assert.equal(sniff(b), 'glb');
  const r = parseMesh(b, 'a.glb');
  near(measure(weld(r.tris)).volume, 24000, 1);
});

t('Bozuk / boş / desteklenmeyen dosya: açık hata, çökme yok', () => {
  assert.throws(() => parseMesh(new Uint8Array(0), 'a.stl'), /boş/);
  assert.throws(() => parseMesh(new TextEncoder().encode('merhaba'), 'a.txt'), /Desteklenmeyen/);
  assert.throws(() => parseMesh(new TextEncoder().encode('ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nend'), 'a.ply'), /PLY/);
  assert.throws(() => parseSTL(new TextEncoder().encode('solid boş\nendsolid')), /STL/);
});

/* ---------- ağ araçları ---------- */
t('Kaynak: STL köşeleri birleşir, kutu kapalı (su geçirmez) çıkar', () => {
  const m = weld(BOX);
  assert.equal(m.V.length / 3, 8);
  assert.ok(edgeCheck(m).closed);
});

t('Temizleme: küçük kopuk parçalar (toz, masa parçası) atılır', () => {
  const tr = new Float32Array([...BOX, ...boxTris(1, 1, 1, [60, 0, 0])]);
  const r = removeSmallPieces(weld(tr), 0.02);
  assert.equal(r.removed, 1);
  near(measure(r.mesh).volume, 24000, 1e-3);
});

t('Sadeleştirme: üçgen sayısı hedefin altına iner, ölçü korunur', () => {
  const m = weld(sphereTris(50, 60));
  const s = simplify(m, 1500);
  assert.ok(s.mesh.F.length / 3 <= 1500, 'üçgen ' + s.mesh.F.length / 3);
  near(measure(s.mesh).size[0], 50, 2);
});

t('Bilinen ölçüyle ölçekleme ve birim çevirme (cm → mm)', () => {
  const m = weld(boxTris(4, 2, 3));
  const r = scaleToKnown(m, 0, 40);
  near(r.factor, 10, 1e-9);
  near(measure(r.mesh).size[1], 20, 1e-9);
  near(prepare(boxTris(4, 2, 3), { unit: 10 }).info.size[2], 30, 1e-9);
});

t('Hazırlama: içe bakan ağ çevrilir, yere oturtulur (alt y = 0, x-z ortada)', () => {
  const inv = BOX.slice(); for (let i = 0; i < inv.length; i += 9) for (let k = 0; k < 3; k++) { const a = inv[i + 3 + k]; inv[i + 3 + k] = inv[i + 6 + k]; inv[i + 6 + k] = a; }
  const p = prepare(rotate(inv, 0, 0, [100, 50, -20]), {});
  assert.ok(!p.info.inverted);
  near(p.info.min[1], 0, 1e-9); near(p.info.min[0] + p.info.max[0], 0, 1e-9);
});

/* ---------- ağdan CAD ---------- */
t('Daire uydurma', () => {
  const c = fitCircle([...Array(20).keys()].map((i) => [3 + 5 * Math.cos(i), -2 + 5 * Math.sin(i)]));
  near(c.R, 5, 1e-9); near(c.cu, 3, 1e-9); near(c.cv, -2, 1e-9);
});

t('Kutu: eğik duran taramadan 80 × 40 × 60 kutu tanınır, yatık konur (en kısa boy yükseklik)', () => {
  const r = fit(rotate(boxTris(80, 60, 40), 0.5, 1.1, [30, 10, -5]));
  assert.ok(r.ok, r.reason);
  assert.equal(r.kind, 'prizmatik');
  const b = r.parts[0];
  assert.equal(b.type, 'box');
  near(b.w, 80, 0.05); near(b.h, 40, 0.05); near(b.l, 60, 0.05);
});

t('Silindir (kaba 16 kenarlı STL): eksen bulunur, çap köşe çapına yakın', () => {
  const r = fit(rotate(cylTris(30, 90, 16), 1.2, 0.3));
  assert.ok(r.ok, r.reason);
  const p = r.parts[0];
  assert.equal(p.type, 'cylinder');
  near(p.h, 90, 0.1); near(p.d, 30 * (1 + Math.cos(Math.PI / 16)) / 2, 0.6);
});

t('Boru: Ø50 / Ø40 × 100 tanınır', () => {
  const r = fit(rotate(cylTris(50, 100, 64, 40), 0.7, 0.2));
  assert.ok(r.ok, r.reason);
  assert.equal(r.kind, 'boru');
  near(r.parts[0].d, 50, 0.2); near(r.parts[0].di, 40, 0.2); near(r.parts[0].h, 100, 0.1);
});

t('Küre: Ø50 tanınır', () => {
  const r = fit(sphereTris(50, 32));
  assert.ok(r.ok, r.reason);
  assert.equal(r.kind, 'küre');
  near(r.parts[0].d, 50, 0.5);
});

t('Gürültülü tarama (σ 0,05 mm): kutu yine tanınır, ölçü 0,2 mm içinde', () => {
  const tr = boxTris(80, 30, 50);
  // gürültü düz yüzlerde etkili olsun diye ağı sıklaştır (ızgara)
  const fine = [];
  const N = 16, quad = (a, b, c, d) => {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const P = (u, v) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (d[k] - a[k]) * v);
      const p00 = P(i / N, j / N), p10 = P((i + 1) / N, j / N), p11 = P((i + 1) / N, (j + 1) / N), p01 = P(i / N, (j + 1) / N);
      fine.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
    }
  };
  for (let i = 0; i < tr.length; i += 18) quad([tr[i], tr[i + 1], tr[i + 2]], [tr[i + 3], tr[i + 4], tr[i + 5]], [tr[i + 6], tr[i + 7], tr[i + 8]], [tr[i + 15], tr[i + 16], tr[i + 17]]);
  const r = fit(noisy(rotate(new Float32Array(fine), 0.3, 0.4), 0.05));
  assert.ok(r.ok, r.reason);
  near(r.parts[0].w, 80, 0.2); near(r.parts[0].h, 30, 0.2); near(r.parts[0].l, 50, 0.2);
});

t('Eğik yüzlü takoz: kesit krokisi (5 köşe) olarak tanınır, hacim aynı', () => {
  const P = [[0, 0, 0], [60, 0, 0], [60, 10, 0], [0, 40, 0], [0, 0, 30], [60, 0, 30], [60, 10, 30], [0, 40, 30]];
  const Q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
  const out = []; for (const [a, b, c, d] of Q) for (const i of [a, b, c, a, c, d]) out.push(...P[i]);
  const r = fit(new Float32Array(out));
  assert.ok(r.ok, r.reason);
  assert.equal(r.kind, 'kroki');
  const sk = r.parts[0];
  assert.equal(sk.type, 'sketch'); assert.equal(sk.mode, 'extrude');
  assert.ok(sk.pts.length === 4, 'köşe ' + sk.pts.length);   // yamuk kesit
  let A2 = 0; for (let i = 0; i < sk.pts.length; i++) { const a = sk.pts[i], b = sk.pts[(i + 1) % sk.pts.length]; A2 += a[0] * b[1] - b[0] * a[1]; }
  near(Math.abs(A2) / 2 * sk.h, 60 * 30 * (40 + 10) / 2, 30);
});

t('Serbest şekil (piramit): CAD üretilmez, neden açıklanır (sahte CAD yok)', () => {
  const P = [[-30, 0, -30], [30, 0, -30], [30, 0, 30], [-30, 0, 30], [5, 45, 8]];
  const out = []; for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]]) out.push(...P[a], ...P[b], ...P[c]);
  const r = fit(new Float32Array(out));
  assert.equal(r.ok, false);
  assert.equal(r.parts.length, 0);
  assert.ok(/ağ olarak/i.test(r.reason), r.reason);
});

t('Özet metni okunur', () => {
  const r = fit(cylTris(50, 100, 64, 40));
  assert.match(describe(r), /^Boru Ø50 \/ Ø40 × 100 mm$/);
});

t('Gidiş-dönüş: tanınan parçaların üçgen ağı yeniden aynı ölçüleri verir', () => {
  const r = fit(boxTris(70, 25, 45));
  const b = r.parts[0];
  const again = fit(boxTris(b.w, b.h, b.l));
  assert.deepEqual(again.parts[0], b);
  void toTris;
});

/* ---------- tek fotoğraftan tahmini model: sunucu yanıtı → uygulama parçaları ---------- */
const AI = { kind: 'prizmatik', confidence: 'medium', notes: 'Delikli flanşlı braket', parts: [
  { type: 'box', op: 'add', axis: 'y', w: 100, h: 10, l: 60, x: 5, y: 2, z: -3 },
  { type: 'cylinder', op: 'add', axis: 'y', d: 30, h: 40, x: 5, y: 12, z: -3 },
  { type: 'cylinder', op: 'sub', axis: 'y', d: 12, h: 54, x: 5, y: 0, z: -3 },
  { type: 'cylinder', op: 'sub', axis: 'x', d: 6, h: 104, x: -47, y: 7, z: 10 },
  { type: 'sketch', op: 'add', axis: 'y', pts: [[-45, 27], [-25, 27], [-25, 37], [-45, 37]], y: 12, h: 5 },
] };

t('Fotoğraftan model: parçalar zemine ve ortaya oturur, eksenli delik doğru döner, kroki merkeze göre', () => {
  const r = photoToParts(AI, null);
  assert.ok(r.ok);
  const bb = partsBounds(r.parts);
  near(bb.min[1], 0, 1e-9); near(bb.min[0] + bb.max[0], 0, 1e-9);
  const xh = r.parts.find((p) => p.op === 'sub' && p.d === 6);
  assert.equal(xh.rz, -90); assert.ok(!xh.rx);
  const sk = r.parts.find((p) => p.type === 'sketch');
  assert.equal(sk.mode, 'extrude'); assert.equal(sk.plane, 'top');
  near(sk.pts.reduce((a, q) => a + q[0], 0), 0, 1e-6);
  assert.ok(r.notes.some((n) => /tahmin/i.test(n)));
});

t('Fotoğraftan model: döndürme profili (küllük: huni tabanlı kâse) kroki-döndürme parçası olur, ölçeklenir', () => {
  // dış duvar, ağız, iç duvar, huni dip: yarı kesit (r, v)
  const prof = [[0, 0], [50, 0], [55, 30], [50, 30], [45, 6], [8, 3], [0, 3]];
  const r = photoToParts({ parts: [{ type: 'revolve', op: 'add', axis: 'y', prof, x: 10, y: 5, z: -4 }] }, 220, 'x');
  assert.ok(r.ok);
  const p = r.parts[0];
  assert.equal(p.type, 'sketch'); assert.equal(p.mode, 'revolve'); assert.equal(p.plane, 'front');
  near(r.scale, 2, 1e-9);   // en geniş Ø110 → 220
  assert.deepEqual(p.pts[2], [110, 60]);
  const bb = partsBounds(r.parts);
  near(bb.size[0], 220, 1e-6); near(bb.size[1], 60, 1e-6); near(bb.min[1], 0, 1e-9); near(bb.min[0] + bb.max[0], 0, 1e-6);
});
t('Fotoğraftan model: yatay eksenli döndürme X yönüne çevrilir, tabanı profilin başına kayar', () => {
  const r = photoToParts({ parts: [{ type: 'box', op: 'add', w: 40, h: 20, l: 20, x: 0, y: 0, z: 0 }, { type: 'revolve', op: 'add', axis: 'x', prof: [[0, 5], [8, 5], [8, 35], [0, 35]], x: 15, y: 10, z: 0 }] });
  const p = r.parts.find((q) => q.mode === 'revolve');
  assert.equal(p.rz, -90);
  assert.deepEqual(p.pts[0], [0, 0]);
  const b = partsBounds([p]);
  near(b.max[0] - b.min[0], 30, 1e-6); near(b.max[1] - b.min[1], 16, 1e-6);
});
t('Fotoğraftan model: havada kalan parça en yakın parçaya yaslanır, oyuğu da birlikte taşınır; bitişik olanlar yerinde kalır', () => {
  const src = [
    { type: 'box', op: 'add', w: 100, h: 10, l: 60, x: 0, y: 0, z: 0 },          // taban
    { type: 'cylinder', op: 'add', axis: 'y', d: 20, h: 30, x: 0, y: 25, z: 0 },   // 15 mm havada
    { type: 'cylinder', op: 'sub', axis: 'y', d: 8, h: 34, x: 0, y: 23, z: 0 },    // silindirin deliği
    { type: 'box', op: 'add', w: 10, h: 10, l: 10, x: 45, y: 10, z: 0 },           // tabana değiyor
  ];
  const n = attachFloating(src, 0.5);
  assert.equal(n, 1);
  near(src[1].y, 10, 1e-9); near(src[2].y, 8, 1e-9); near(src[3].y, 10, 1e-9);
  const r = photoToParts({ parts: [{ type: 'box', op: 'add', w: 50, h: 10, l: 50, x: 0, y: 0, z: 0 }, { type: 'box', op: 'add', w: 10, h: 10, l: 10, x: 80, y: 0, z: 0 }] });
  assert.ok(r.notes.some((t) => /havada/.test(t)));
  const bb = partsBounds(r.parts); near(bb.size[0], 60, 1e-6);
});
t('Fotoğraftan model: kupa kulpu tek süpürme (sweep) parçası olur, uçları duvara gömülü kalır, havada sayılmaz', () => {
  // konik kupa (Ø60 dip, Ø80 ağız, 90 yükseklik) + yanda C kulp: uçlar duvarın 2 mm içinde
  const cup = { type: 'revolve', op: 'add', axis: 'y', prof: [[0, 0], [30, 0], [40, 90], [37, 90], [27, 5], [0, 5]], x: 0, y: 0, z: 0 };
  const wall = (y) => 30 + 10 * y / 90;
  const handle = { type: 'sweep', op: 'add', d: 9, r: 8, path: [[wall(75) - 2, 75, 0], [wall(75) + 22, 72, 0], [wall(20) + 22, 22, 0], [wall(20) - 2, 20, 0]] };
  const r = photoToParts({ parts: [cup, handle] }, null);
  assert.ok(r.ok);
  assert.ok(!r.notes.some((t) => /havada/.test(t)), 'kulp havada sayılmamalı: ' + r.notes.join(' | '));
  const h = r.parts.find((p) => p.type === 'sweep');
  assert.equal(h.path, 'poly'); assert.equal(h.prof, 'circle'); assert.equal(h.pts.length, 4); near(h.d, 9, 1e-9);
  const bb = partsBounds(r.parts);
  near(bb.min[1], 0, 1e-9);
  // kulp kupanın sağında: genel genişlik = kupa ağzı solu (-40) ile kulp dışı (≈ wall(75)+22+4,5) arası
  near(bb.size[0], 40 + wall(75) + 22 + 4.5, 1.5);   // köşe yuvarlaması dış ucu biraz içeri alır
  const hb = partsBounds([h]), cb = partsBounds(r.parts.filter((p) => p.mode === 'revolve'));
  assert.ok(hb.min[0] < cb.max[0] - 8 && hb.max[0] > cb.max[0] + 15, 'kulp duvara gömülü başlar, dışarı uzanır: ' + JSON.stringify({ hb, cb }));
});
t('Fotoğraftan model: çift dişli (iki dişli bölüm + göbek + kanallı delik) gerçek dişli parçalarına çevrilir', () => {
  const res = { parts: [{ type: 'gear', op: 'add', axis: 'x', teeth: 30, d: 64, h: 12, x: -20, y: 32, z: 0 }, { type: 'cylinder', op: 'add', axis: 'x', d: 44, h: 16, x: -8, y: 32, z: 0 },
    { type: 'gear', op: 'add', axis: 'x', teeth: 24, d: 52, h: 12, x: 8, y: 32, z: 0 }, { type: 'gear', op: 'sub', axis: 'x', teeth: 14, d: 22, h: 44, x: -22, y: 32, z: 0 }] };
  const r = photoToParts(res, 128, 'y');   // dış çap 64 → 128: ölçek 2
  const g = r.parts.filter((p) => p.gear);
  assert.equal(g.length, 3);
  assert.deepEqual(g.map((p) => [p.gz, p.gm, p.op, p.rz]), [[30, 4, 'add', -90], [24, 4, 'add', -90], [14, 2.75, 'sub', -90]]);
  assert.ok(g.every((p) => p.mode === 'extrude' && p.plane === 'top' && p.pts.length > p.gz * 10));
  const bb = partsBounds(r.parts);
  near(bb.size[1], 128, 1e-6); near(bb.size[0], 80, 1e-6);
  assert.equal(r.notes.filter((n) => /modül ≈/.test(n)).length, 2);
});
t('Fotoğraftan model: bilinen en uzun ölçüye göre bütün model ölçeklenir', () => {
  const r = photoToParts(AI, 150);
  near(Math.max(...partsBounds(r.parts).size), 150, 0.05);
  const b = r.parts.find((p) => p.type === 'box');
  near(b.w, 150, 0.05); near(b.h, 15, 0.05);
});

t('Fotoğraftan model: katı parçası olmayan ya da ölçüsüz yanıt reddedilir', () => {
  assert.equal(photoToParts({ parts: [{ type: 'cylinder', op: 'sub', d: 5, h: 5, x: 0, y: 0, z: 0 }] }).ok, false);
  assert.equal(photoToParts({ parts: [{ type: 'box', op: 'add', x: 0, y: 0, z: 0 }] }).ok, false);
  assert.equal(photoToParts(null).ok, false);
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nTüm testler geçti');
process.exit(fail ? 1 : 0);
