// Çalıştır: node tests/kalibrasyon.test.mjs
// GERÇEK OpenCV WebAssembly (vendor/opencv, daraltılmış özel derleme) ile kamera kalibrasyonu.
// Python prototipi (tools/kalibrasyon-v0/calibrate.py, OpenCV-Python) "altın sonuç" üreticidir:
// tests/fixtures/kalibrasyon-altin.json aynı gözlemleri ve Python sonucunu taşır (üretici: tools/opencv-wasm/altin_uret.py).
// JS sonucu K, D, σ, rms ve eleme kararında Python ile karşılaştırılır. Sentetik veridir; fiziksel doğruluk kanıtı değildir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { tahtaTanimi, tahtaOlustur, dedektorOlustur, tespitEt, kalibreEt, koseSayisi, yiginBoyutu } from '../scan/kalibrasyon.js';

const require = createRequire(import.meta.url);
let cv = require('../vendor/opencv/opencv.js');
if (cv && typeof cv.then === 'function') cv = await cv;
const A = JSON.parse(fs.readFileSync(new URL('./fixtures/kalibrasyon-altin.json', import.meta.url), 'utf8'));
const META = { device: 'synthetic', lens: 'main', focus: 'fixed' };

let fail = 0;
const t = async (name, fn) => {
  try { await fn(); console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n').slice(0, 4).join(' / ')); }
};
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b} (±${tol})`);
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const obsOf = (c) => c.observations.map((o) => ({ corners: o.corners.flat(), ids: o.ids }));

// Python ile karşılaştırma toleransları. İki taraf aynı algoritmayı (LM) farklı OpenCV sürümü (Python 5.0.0, WASM 4.14.0)
// ve farklı derleyiciyle koşar; sonuçlar bit düzeyinde aynı olmaz. Toleranslar parametre belirsizliğinin (σ) çok altında
// tutuldu: K için σ'nın %5'i ya da 1e-3 px, D için 1e-4, rms için 1e-4 px.
function karsilastir(js, py, ad) {
  assert.equal(js.screeningPassed, py.screeningPassed, `${ad}: eleme kararı`);
  assert.deepEqual(js.screeningReasons, py.screeningReasons, `${ad}: eleme gerekçeleri`);
  const ix = { fx: [0, 0], fy: [1, 1], cx: [0, 2], cy: [1, 2] };
  for (const [n, [r, c]] of Object.entries(ix)) near(js.cameraMatrix[r][c], py.cameraMatrix[r][c], Math.max(0.05 * py.intrinsicsStd[n], 1e-3), `${ad} ${n}`);
  js.distortion.forEach((v, i) => near(v, py.distortion[i], Math.max(0.05 * py.intrinsicsStd[['k1', 'k2', 'p1', 'p2', 'k3'][i]], 1e-4), `${ad} D[${i}]`));
  for (const n of Object.keys(py.intrinsicsStd)) assert.ok(rel(js.intrinsicsStd[n], py.intrinsicsStd[n]) < 0.01 || Math.abs(js.intrinsicsStd[n] - py.intrinsicsStd[n]) < 1e-6, `${ad} σ${n}: ${js.intrinsicsStd[n]} ≉ ${py.intrinsicsStd[n]}`);
  near(js.rmsPx, py.rmsPx, 1e-4, `${ad} rms`);
  js.perViewRmsPx.forEach((v, i) => near(v, py.perViewRmsPx[i], 1e-3, `${ad} görünüm ${i} rms`));
  assert.deepEqual(js.board, py.board, `${ad}: tahta`);
  for (const k of ['schema', 'device', 'lens', 'focus', 'views', 'scaleVerified', 'physicalAccuracyVerified']) assert.deepEqual(js[k], py[k], `${ad}: ${k}`);
  assert.deepEqual(js.imageSize, py.imageSize);
}

await t('OpenCV WASM yüklenir; gereken sınıf ve işlevler derlemede var', () => {
  for (const k of ['Mat', 'MatVector', 'aruco_CharucoBoard', 'aruco_CharucoDetector', 'getPredefinedDictionary', 'calibrateCameraExtended', 'projectPoints', 'Rodrigues', 'solvePnP', 'undistort', 'initUndistortRectifyMap', 'cvtColor', 'matFromArray'])
    assert.equal(typeof cv[k], 'function', k);
  assert.equal(typeof cv.DICT_4X4_50, 'number');
  // daraltılmış derleme: kullanılmayan modüller yok
  for (const k of ['dnn_Net', 'ORB', 'calcOpticalFlowPyrLK', 'inpaint', 'CascadeClassifier']) assert.equal(cv[k], undefined, 'olmamalı: ' + k);
  assert.match(cv.getBuildInformation(), /4\.14\.0/);
});

for (const c of A.cases) {
  await t(`altın sonuç [${c.name}]: JS = Python (${c.python ? (c.python.screeningPassed ? 'geçer' : 'elenir: ' + c.python.screeningReasons.join(',')) : 'hata: ' + c.pythonError})`, () => {
    const b = { ...A.board };
    if (c.pythonError) { assert.throws(() => kalibreEt(cv, b, obsOf(c), A.imageSize, META), new RegExp(c.pythonError.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))); return; }
    const js = kalibreEt(cv, b, obsOf(c), A.imageSize, META);
    karsilastir(js, c.python, c.name);
  });
}

await t('kötü koşullu set (11 eğimsiz + 1 eğik): JS de FOCAL_UNCERTAINTY ile eler', () => {
  const c = A.cases.find((x) => x.name === 'kotu_kosullu_11_1');
  const r = kalibreEt(cv, A.board, obsOf(c), A.imageSize, META);
  assert.equal(r.screeningPassed, false); assert.ok(r.screeningReasons.includes('FOCAL_UNCERTAINTY_ABOVE_2_PERCENT'));
  assert.ok(r.intrinsicsStd.fx / r.cameraMatrix[0][0] > 0.02);
});

await t('gürültüsüz set: gerçek K ve D geri bulunur', () => {
  const r = kalibreEt(cv, A.board, obsOf(A.cases[0]), A.imageSize, META);
  near(r.cameraMatrix[0][0], 1000, 0.1); near(r.cameraMatrix[1][1], 1020, 0.1); near(r.cameraMatrix[0][2], 640, 0.1); near(r.cameraMatrix[1][2], 480, 0.1);
  r.distortion.forEach((v, i) => near(v, A.trueD[i], 1e-4, 'D' + i));
  assert.ok(r.rmsPx < 1e-3);
});

await t('girdi denetimi: Python ile aynı hata metinleri', () => {
  const o = obsOf(A.cases[1]);
  assert.throws(() => kalibreEt(cv, A.board, o, A.imageSize, { device: 'x', lens: '', focus: 'f' }), /Device, lens and focus identifiers required/);
  assert.throws(() => kalibreEt(cv, A.board, o.slice(0, 11), A.imageSize, META), /At least 12 observations/);
  assert.throws(() => kalibreEt(cv, { ...A.board, markerMm: 25 }, o, A.imageSize, META), /Invalid physical board dimensions/);
  const kotu = o.map((x) => ({ ...x })); kotu[3] = { corners: [...o[3].corners], ids: [...o[3].ids] }; kotu[3].ids[1] = kotu[3].ids[0];
  assert.throws(() => kalibreEt(cv, A.board, kotu, A.imageSize, META), /Invalid or incomplete observation/);
  const disari = o.map((x) => ({ ...x })); disari[2] = { corners: [...o[2].corners], ids: o[2].ids }; disari[2].corners[0] = 5000;
  assert.throws(() => kalibreEt(cv, A.board, disari, A.imageSize, META), /Corner outside valid range/);
  const nan = o.map((x) => ({ ...x })); nan[0] = { corners: [...o[0].corners], ids: o[0].ids }; nan[0].corners[4] = NaN;
  assert.throws(() => kalibreEt(cv, A.board, nan, A.imageSize, META), /Invalid or incomplete observation/);
  // aynı poz tekrar: kapsama elemesi
  assert.throws(() => kalibreEt(cv, A.board, Array(12).fill(o[0]), A.imageSize, META), /Insufficient image coverage/);
  assert.equal(koseSayisi(tahtaTanimi(A.board)), 24);
});

// Görüntüden uçtan uca. İki ayrı soru:
//  (a) Tespit Python ile aynı mı? → Python'un çizdiği 16 görüntünün KENDİSİ (fixture'da) JS'e verilir; köşeler aynı olmalı.
//  (b) Zincir kendi içinde doğru mu? → aynı homografilerle görüntüler JS'te çizilir, tespit + kalibrasyon gerçek K'yı bulmalı.
//      (warpPerspective INTER_AREA çıktısı OpenCV 4.14 WASM ile 5.0 arasında ±4 gri düzeyi farklı → köşelerde ~0,1 px.)
const R = A.render;
const pyGoruntu = (i) => zlib.inflateSync(Buffer.from(R.imagesZlibB64[i], 'base64'));
await t('tespit: Python\'un çizdiği 16 görüntüde JS köşeleri Python ile aynı (≤ 0,001 px), kalibrasyon Python ile aynı', () => {
  const board = tahtaOlustur(cv, A.board), det = dedektorOlustur(cv, board), obs = [];
  let maxD = 0;
  try {
    R.detections.forEach((py, i) => {
      const o = tespitEt(cv, board, { data: pyGoruntu(i), width: A.imageSize[0], height: A.imageSize[1], channels: 1 }, det);
      assert.ok(o, `görüntü ${i}: tahta bulunamadı`); assert.deepEqual(o.ids, py.ids, `görüntü ${i}: kimlikler`);
      o.ids.forEach((_, k) => { maxD = Math.max(maxD, Math.hypot(o.corners[2 * k] - py.corners[k][0], o.corners[2 * k + 1] - py.corners[k][1])); });
      obs.push(o);
    });
  } finally { det.delete(); board.delete(); }
  assert.ok(maxD <= 1e-3, 'köşe farkı ' + maxD);
  const r = kalibreEt(cv, A.board, obs, A.imageSize, { device: 'render', lens: 'pinhole', focus: 'fixed' });
  karsilastir(r, R.python, 'render');
});

await t('görüntüden uçtan uca (JS içinde çizim): 16 perspektif → tespit → kalibrasyon gerçek K\'yı %2 / 10 px içinde bulur', () => {
  const board = tahtaOlustur(cv, A.board), det = dedektorOlustur(cv, board), obs = [];
  const bimg = new cv.Mat(); board.generateImage(new cv.Size(R.boardImageSize[0], R.boardImageSize[1]), bimg, 0, 1);
  let maxD = 0;
  try {
    R.homographies.forEach((H, i) => {
      const Hm = cv.matFromArray(3, 3, cv.CV_64F, H.flat()), out = new cv.Mat();
      cv.warpPerspective(bimg, out, Hm, new cv.Size(A.imageSize[0], A.imageSize[1]), cv.INTER_AREA, cv.BORDER_CONSTANT, new cv.Scalar(255, 255, 255, 255));
      const o = tespitEt(cv, board, { data: out.data, width: out.cols, height: out.rows, channels: 1 }, det);
      Hm.delete(); out.delete();
      assert.ok(o, `görüntü ${i}: tahta bulunamadı`);
      const py = R.detections[i];
      o.ids.forEach((id, k) => { const j = py.ids.indexOf(id); if (j >= 0) maxD = Math.max(maxD, Math.hypot(o.corners[2 * k] - py.corners[j][0], o.corners[2 * k + 1] - py.corners[j][1])); });
      obs.push(o);
    });
  } finally { bimg.delete(); det.delete(); board.delete(); }
  assert.ok(maxD <= 0.25, 'Python köşelerinden fark ' + maxD);
  const r = kalibreEt(cv, A.board, obs, A.imageSize, { device: 'render', lens: 'pinhole', focus: 'fixed' });
  const k = r.cameraMatrix;
  assert.ok(Math.abs(k[0][0] - 900) / 900 < 0.02 && Math.abs(k[0][2] - 640) < 10 && Math.abs(k[1][2] - 480) < 10, JSON.stringify(k));
  assert.equal(r.screeningPassed, true, r.screeningReasons.join(','));
});

await t('RGBA görüntü de kabul edilir; geçersiz görüntü reddedilir; boş görüntüde null', () => {
  const board = tahtaOlustur(cv, A.board);
  try {
    const w = 64, h = 48;
    assert.equal(tespitEt(cv, board, { data: new Uint8Array(w * h * 4).fill(255), width: w, height: h, channels: 4 }), null);
    assert.throws(() => tespitEt(cv, board, { data: new Uint8Array(10), width: w, height: h, channels: 1 }), /Invalid image/);
  } finally { board.delete(); }
});

await t('bellek: 100 kez kalibrasyon sonrası WASM yığınında sızıntı yok (aynı adres yeniden ayrılır)', () => {
  const o = obsOf(A.cases[1]);
  kalibreEt(cv, A.board, o, A.imageSize, META);   // ısınma
  const yokla = () => { const p = cv._malloc(1 << 20); cv._free(p); return p; };
  const a = yokla(), h0 = yiginBoyutu(cv);
  for (let i = 0; i < 100; i++) kalibreEt(cv, A.board, o, A.imageSize, META);
  assert.equal(yokla(), a, 'boş blok adresi kaydı: Mat / MatVector silinmiyor');
  assert.equal(yiginBoyutu(cv), h0);
});

console.log(fail ? `\n${fail} başarısız` : '\ntümü geçti');
process.exit(fail ? 1 : 0);
