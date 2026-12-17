// Kamera kalibrasyonu işçisi (klasik işçi). OpenCV WASM ana iş parçacığını kilitlemesin diye burada yüklenir.
// opencv.js UMD biçimindedir: importScripts ile yüklenir (script-src 'self' yeterli; metinden kod çalıştırma yok,
// derleme -sDYNAMIC_EXECUTION=0 ile yapıldı). Kalibrasyon mantığı ES modülüdür, dinamik import ile alınır.
//
// Mesaj: { id, op, args } -> { id, ok, res } | { id, ok: false, err }
//   op 'hazir'   : yükler, { build, heap } döner
//   op 'tespit'  : args { board, img: { data, width, height, channels } } -> { corners, ids } | null
//                  Görüntü hemen işlenir ve atılır; işçide yalnız köşeler tutulur (12 MP RGBA ≈ 48 MB).
//   op 'kalibre' : args { board, observations, size, meta } -> camera-calibration/0 sonucu
//   op 'tahta'   : args { board, width, height, margin } -> { data (gri), width, height }
//   op 'bellek'  : { heap } (WASM yığını bayt)
/* global importScripts */
const BASE = new URL('../vendor/opencv/', self.location.href);
let cvP = null, K = null;

function yukle() {
  if (cvP) return cvP;
  cvP = (async () => {
    self.Module = { locateFile: (f) => new URL(f, BASE).href, print: () => {}, printErr: () => {} };
    importScripts(new URL('opencv.js', BASE).href);
    let cv = self.cv;
    if (cv && typeof cv.then === 'function') cv = await cv;
    K = await import('./kalibrasyon.js');
    return cv;
  })();
  return cvP;
}

let tahta = null, tahtaAnahtar = '', dedektor = null;
function tahtaAl(cv, b) {
  const k = JSON.stringify(b);
  if (k !== tahtaAnahtar) {
    if (dedektor) dedektor.delete();
    if (tahta) tahta.delete();
    tahta = K.tahtaOlustur(cv, b); dedektor = K.dedektorOlustur(cv, tahta); tahtaAnahtar = k;
  }
  return { tahta, dedektor };
}

self.onmessage = async (e) => {
  const { id, op, args = {} } = e.data || {};
  try {
    const cv = await yukle();
    let res;
    if (op === 'hazir') res = { build: (/General configuration for OpenCV ([^\s=]+)/.exec(cv.getBuildInformation()) || [])[1] || '', heap: K.yiginBoyutu(cv) };
    else if (op === 'tespit') { const t = tahtaAl(cv, args.board); res = K.tespitEt(cv, t.tahta, args.img, t.dedektor); }
    else if (op === 'kalibre') res = K.kalibreEt(cv, args.board, args.observations, args.size, args.meta);
    else if (op === 'tahta') {   // yazdırılacak tahta görüntüsü (8 bit gri)
      const t = tahtaAl(cv, args.board), m = new cv.Mat();
      try { t.tahta.generateImage(new cv.Size(args.width, args.height), m, args.margin || 0, 1); res = { data: new Uint8Array(m.data), width: m.cols, height: m.rows }; } finally { m.delete(); }
    }
    else if (op === 'bellek') res = { heap: K.yiginBoyutu(cv) };
    else throw new Error('bilinmeyen işlem: ' + op);
    self.postMessage({ id, ok: true, res });
  } catch (err) {
    let m = err && err.message;
    if (!m && typeof err === 'number' && self.cv && self.cv.exceptionFromPtr) { try { m = self.cv.exceptionFromPtr(err).msg; } catch (x) { /* */ } }
    self.postMessage({ id, ok: false, err: String(m || err) });
  }
};
