// Kamera kalibrasyonu (ChArUco) — tools/kalibrasyon-v0/calibrate.py'nin JS/WebAssembly karşılığı.
// OpenCV, vendor/opencv/opencv.{js,wasm} (daraltılmış özel derleme; bkz. tools/opencv-wasm/README.md).
// Bu modül cv nesnesini dışarıdan alır: DOM, ağ, dosya yok. İşçide (scan/kalibrasyon-worker.js) ve Node testinde
// (tests/kalibrasyon.test.mjs) aynı kod çalışır.
//
// Kurallar Python prototipiyle birebir aynıdır (eşikler, hata metinleri, çıktı alanları). Sonuç bir eleme sonucudur,
// fiziksel doğruluk kanıtı değildir: scaleVerified ve physicalAccuracyVerified her zaman false döner.
//
// Bellek: her Mat / MatVector kullanıldığı yerde delete() edilir (WASM yığını çöp toplayıcıya bağlı değil).
// Gözlemler düz JS dizileri olarak tutulur (köşe başına 2 sayı + kimlik); görüntülerin kendisi saklanmaz.

export const SCHEMA = 'camera-calibration/0';
export const MIN_VIEWS = 12;
export const MIN_CORNERS = 12;
export const ESIK = Object.freeze({ rmsPx: 0.5, viewRmsPx: 1.0, focalRel: 0.02, principalRel: 0.015, spread: 0.12, tiltRad: 15 * Math.PI / 180 });
const NAMES = ['fx', 'fy', 'cx', 'cy', 'k1', 'k2', 'p1', 'p2', 'k3'];
const DICTS = { DICT_4X4_50: 'DICT_4X4_50' };

// Silinecek nesneleri toplayan küçük yardımcı: try/finally içinde tek çağrı ile temizler.
function havuz() {
  const l = [];
  const h = (o) => { l.push(o); return o; };
  h.sil = () => { for (const o of l.splice(0)) { try { if (o && !o.isDeleted?.()) o.delete(); } catch (e) { /* zaten silinmiş */ } } };
  return h;
}

// WASM yığınının o anki boyutu (bayt). Emscripten 7, HEAPU8'i dışa vermiyor; Mat.data aynı belleğin görünümü.
export function yiginBoyutu(cv) {
  const m = new cv.Mat(1, 1, cv.CV_8UC1);
  try { return m.data.buffer.byteLength; } finally { m.delete(); }
}

const sonlu = (x) => typeof x === 'number' && Number.isFinite(x);
const metin = (s) => typeof s === 'string' && s.trim().length > 0;

// board: { squaresX, squaresY, squareMm, markerMm, dictionary } — Python board_create ile aynı denetim.
export function tahtaTanimi(o = {}) {
  const b = { type: 'charuco', squaresX: o.squaresX ?? 7, squaresY: o.squaresY ?? 5, squareMm: o.squareMm, markerMm: o.markerMm, dictionary: o.dictionary ?? 'DICT_4X4_50' };
  if (!(sonlu(b.squareMm) && sonlu(b.markerMm) && b.markerMm > 0 && b.markerMm < b.squareMm)) throw new Error('Invalid physical board dimensions');
  if (!Number.isInteger(b.squaresX) || !Number.isInteger(b.squaresY) || b.squaresX < 3 || b.squaresY < 3) throw new Error('Invalid board grid');
  if (!DICTS[b.dictionary]) throw new Error('Unsupported dictionary');
  return b;
}

export const koseSayisi = (b) => (b.squaresX - 1) * (b.squaresY - 1);

// OpenCV tahta nesnesi. Çağıran delete() etmelidir (ya da tahtaSil).
export function tahtaOlustur(cv, tanim) {
  const b = tahtaTanimi(tanim);
  const dict = cv.getPredefinedDictionary(cv[b.dictionary]);
  const ids = new cv.Mat();
  try {
    return new cv.aruco_CharucoBoard(new cv.Size(b.squaresX, b.squaresY), b.squareMm, b.markerMm, dict, ids);
  } finally { ids.delete(); dict.delete?.(); }
}

// CharucoDetector, Python'daki varsayılan parametrelerle (embind tüm yapıcı bağımsız değişkenlerini ister).
export function dedektorOlustur(cv, board) {
  const cp = new cv.aruco_CharucoParameters(), dp = new cv.aruco_DetectorParameters(), rp = new cv.aruco_RefineParameters(10, 3, true);
  try { return new cv.aruco_CharucoDetector(board, cp, dp, rp); } finally { cp.delete(); dp.delete(); rp.delete(); }
}

// Gri tonlu görüntüde tahtayı bulur. img: { data: Uint8Array|Uint8ClampedArray, width, height, channels: 1|4 }.
// Dönen: { corners: number[] (x0,y0,x1,y1,…), ids: number[] } ya da köşe < MIN_CORNERS ise null.
export function tespitEt(cv, board, img, detector = null) {
  const p = havuz();
  try {
    const { data, width, height } = img, ch = img.channels ?? (data.length === width * height ? 1 : 4);
    if (!(width > 0 && height > 0) || data.length !== width * height * ch || (ch !== 1 && ch !== 4)) throw new Error('Invalid image');
    const src = p(new cv.Mat(height, width, ch === 1 ? cv.CV_8UC1 : cv.CV_8UC4));
    src.data.set(data);
    let gray = src;
    if (ch === 4) { gray = p(new cv.Mat()); cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY); src.delete(); }
    const det = detector || p(dedektorOlustur(cv, board));
    const cc = p(new cv.Mat()), ci = p(new cv.Mat()), mc = p(new cv.MatVector()), mi = p(new cv.Mat());
    det.detectBoard(gray, cc, ci, mc, mi);
    const n = ci.rows * ci.cols;
    if (n < MIN_CORNERS) return null;
    return { corners: Array.from(cc.data32F.subarray(0, 2 * n)), ids: Array.from(ci.data32S.subarray(0, n)) };
  } finally { p.sil(); }
}

function gozlemDenetle(tanim, obs, size) {
  const n = koseSayisi(tanim);
  const ids = obs?.ids, c = obs?.corners;
  if (!Array.isArray(ids) && !ArrayBuffer.isView(ids)) throw new Error('Invalid or incomplete observation');
  if (!Array.isArray(c) && !ArrayBuffer.isView(c)) throw new Error('Invalid or incomplete observation');
  if (ids.length < MIN_CORNERS || c.length !== 2 * ids.length || new Set(ids).size !== ids.length || !Array.from(c).every(Number.isFinite)) throw new Error('Invalid or incomplete observation');
  for (let k = 0; k < ids.length; k++) {
    const id = ids[k], x = c[2 * k], y = c[2 * k + 1];
    if (!Number.isInteger(id) || id < 0 || id >= n || x < 0 || y < 0 || x >= size[0] || y >= size[1]) throw new Error('Corner outside valid range');
  }
}

// R (3x3, satır sıralı) üçüncü sütunu
const normalOf = (R) => [R[2], R[5], R[8]];

// observations: [{ corners, ids }], size: [w, h], meta: { device, lens, focus }
// Python calibrate_observations ile aynı kurallar ve aynı çıktı alanları.
export function kalibreEt(cv, tanimGirdi, observations, size, meta = {}) {
  const { device, lens, focus } = meta;
  if (![device, lens, focus].every(metin)) throw new Error('Device, lens and focus identifiers required');
  if (!Array.isArray(size) || size.length !== 2 || !(Math.min(...size) > 0) || !Array.isArray(observations) || observations.length < MIN_VIEWS) throw new Error('At least 12 observations and valid image size required');
  const tanim = tahtaTanimi(tanimGirdi);
  for (const o of observations) gozlemDenetle(tanim, o, size);
  const p = havuz();
  try {
    const objV = p(new cv.MatVector()), imgV = p(new cv.MatVector());
    const imgPts = [];   // her görünüm: düz [x,y,...] (eşleşen sıra)
    const objPts = [];
    const centers = [];
    for (const o of observations) {
      const n = o.ids.length;
      // Tahta köşe kimliği → tahta düzleminde 3B nokta (mm). CharucoBoard.getChessboardCorners ile aynı yerleşim
      // (OpenCV ≥ 4.6, eski desen kapalı); Python'daki matchImagePoints çıktısıyla aynı sıra.
      const ia = Array.from(o.corners, Number), oa = [];
      for (const id of o.ids) oa.push(((id % (tanim.squaresX - 1)) + 1) * tanim.squareMm, (Math.floor(id / (tanim.squaresX - 1)) + 1) * tanim.squareMm, 0);
      const om = p(cv.matFromArray(n, 1, cv.CV_32FC3, oa)), im = p(cv.matFromArray(n, 1, cv.CV_32FC2, ia));
      objV.push_back(om); imgV.push_back(im);
      imgPts.push(ia); objPts.push(om);
      let sx = 0, sy = 0; const m = ia.length / 2;
      for (let k = 0; k < m; k++) { sx += ia[2 * k]; sy += ia[2 * k + 1]; }
      centers.push([sx / m, sy / m]);
    }
    // Kapsama / poz çeşitliliği (Python ile aynı: merkezlerin yayılımı / görüntü boyutu)
    const spread = [0, 1].map((a) => { const v = centers.map((c) => c[a]); return (Math.max(...v) - Math.min(...v)) / size[a]; });
    if (Math.min(...spread) < ESIK.spread) throw new Error('Insufficient image coverage / pose diversity');

    const K = p(new cv.Mat()), D = p(new cv.Mat()), rv = p(new cv.MatVector()), tv = p(new cv.MatVector());
    const sI = p(new cv.Mat()), sE = p(new cv.Mat()), pv = p(new cv.Mat());
    const rms = cv.calibrateCameraExtended(objV, imgV, new cv.Size(size[0], size[1]), K, D, rv, tv, sI, sE, pv);
    const Ka = Array.from(K.data64F), Da = Array.from(D.data64F), std = Array.from(sI.data64F);
    if (!Ka.every(Number.isFinite) || !Da.every(Number.isFinite) || !Number.isFinite(rms) || Math.min(Ka[0], Ka[4]) <= 0) throw new Error('Invalid calibration result');

    // Eğim çeşitliliği: tahta normalleri arasındaki en büyük açı
    const normals = [];
    for (let k = 0; k < rv.size(); k++) {
      const R = p(new cv.Mat()); cv.Rodrigues(p(rv.get(k)), R);
      normals.push(normalOf(Array.from(R.data64F)));
    }
    let maxAng = 0;
    for (let a = 0; a < normals.length; a++) for (let b = a + 1; b < normals.length; b++) {
      const d = normals[a][0] * normals[b][0] + normals[a][1] * normals[b][1] + normals[a][2] * normals[b][2];
      maxAng = Math.max(maxAng, Math.acos(Math.max(-1, Math.min(1, d))));
    }
    if (maxAng < ESIK.tiltRad) throw new Error('Insufficient board tilt diversity');

    // Görünüm başına yeniden izdüşüm hatası (Python ile aynı: projectPoints + RMS)
    const errors = [];
    for (let k = 0; k < objPts.length; k++) {
      const pr = p(new cv.Mat()); cv.projectPoints(objPts[k], p(rv.get(k)), p(tv.get(k)), K, D, pr);
      const q = pr.depth() === cv.CV_64F ? pr.data64F : pr.data32F, ia = imgPts[k], m = ia.length / 2;
      let s = 0; for (let j = 0; j < m; j++) { const dx = q[2 * j] - ia[2 * j], dy = q[2 * j + 1] - ia[2 * j + 1]; s += dx * dx + dy * dy; }
      errors.push(Math.sqrt(s / m));
    }
    const sd = {}; NAMES.forEach((n, i) => { sd[n] = std[i]; });
    if (!Object.values(sd).every((v) => Number.isFinite(v) && v >= 0)) throw new Error('Invalid parameter uncertainty');
    const reasons = [];
    if (rms > ESIK.rmsPx) reasons.push('RMS_ABOVE_0_5_PX');
    if (Math.max(...errors) > ESIK.viewRmsPx) reasons.push('VIEW_RMS_ABOVE_1_PX');
    if (sd.fx / Ka[0] > ESIK.focalRel || sd.fy / Ka[4] > ESIK.focalRel) reasons.push('FOCAL_UNCERTAINTY_ABOVE_2_PERCENT');
    if (sd.cx > ESIK.principalRel * size[0] || sd.cy > ESIK.principalRel * size[1]) reasons.push('PRINCIPAL_POINT_UNCERTAINTY_ABOVE_1_5_PERCENT');
    return {
      schema: SCHEMA, device, lens, focus, imageSize: [size[0], size[1]],
      board: { type: 'charuco', squaresX: tanim.squaresX, squaresY: tanim.squaresY, squareMm: tanim.squareMm, markerMm: tanim.markerMm, dictionary: tanim.dictionary },
      cameraMatrix: [Ka.slice(0, 3), Ka.slice(3, 6), Ka.slice(6, 9)], distortion: Da, intrinsicsStd: sd, rmsPx: rms, perViewRmsPx: errors, views: observations.length,
      screeningPassed: !reasons.length, screeningReasons: reasons, scaleVerified: false, physicalAccuracyVerified: false,
      engine: { name: 'opencv.js', version: String(cv.getBuildInformation ? (/General configuration for OpenCV ([^\s=]+)/.exec(cv.getBuildInformation()) || [])[1] || '' : '') },
    };
  } finally { p.sil(); }
}
