// Kamera kalibrasyon profilleri (camera-calibration/0, scan/kalibrasyon.js çıktısı): cihazda saklama ve lens bozulması
// düzeltmesi. OpenCV gerekmez (fotoğraftan ölçü bu modülü yükler; OpenCV yalnız kalibrasyon sırasında yüklenir).
// Saklama: localStorage 'cizim:kamera-profilleri' (yalnız bu cihazda; hiçbir yere gönderilmez).

export const KAYIT = 'cizim:kamera-profilleri';
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

export function profilGecerliMi(p) {
  return !!p && p.schema === 'camera-calibration/0' && Array.isArray(p.imageSize) && p.imageSize.length === 2 &&
    Array.isArray(p.cameraMatrix) && p.cameraMatrix.length === 3 && p.cameraMatrix.flat().every(fin) &&
    Array.isArray(p.distortion) && p.distortion.length >= 5 && p.distortion.every(fin) && p.cameraMatrix[0][0] > 0 && p.cameraMatrix[1][1] > 0;
}

// Piksel noktasının lens bozulmasız (iğne deliği) karşılığı, aynı kamera matrisiyle piksel olarak.
// OpenCV undistortPoints ile aynı yineleme (k1, k2, p1, p2, k3). p: [u, v] → [u', v']
export function noktaDuzelt(profil, [u, v], yineleme = 20) {
  const K = profil.cameraMatrix, D = profil.distortion;
  const fx = K[0][0], fy = K[1][1], cx = K[0][2], cy = K[1][2], s = K[0][1] || 0;
  const [k1, k2, p1, p2, k3 = 0] = D;
  const y0 = (v - cy) / fy, x0 = (u - cx - s * y0) / fx;
  let x = x0, y = y0;
  for (let i = 0; i < yineleme; i++) {
    const r2 = x * x + y * y, ic = 1 / (1 + ((k3 * r2 + k2) * r2 + k1) * r2);
    const dx = 2 * p1 * x * y + p2 * (r2 + 2 * x * x), dy = p1 * (r2 + 2 * y * y) + 2 * p2 * x * y;
    x = (x0 - dx) * ic; y = (y0 - dy) * ic;
  }
  return [fx * x + s * y + cx, fy * y + cy];
}

// Bozulma uygulama (sınama ve hata kestirimi için): iğne deliği piksel → bozulmuş piksel
export function noktaBoz(profil, [u, v]) {
  const K = profil.cameraMatrix, D = profil.distortion;
  const fx = K[0][0], fy = K[1][1], cx = K[0][2], cy = K[1][2];
  const [k1, k2, p1, p2, k3 = 0] = D;
  const x = (u - cx) / fx, y = (v - cy) / fy, r2 = x * x + y * y, rad = 1 + ((k3 * r2 + k2) * r2 + k1) * r2;
  return [fx * (x * rad + 2 * p1 * x * y + p2 * (r2 + 2 * x * x)) + cx, fy * (y * rad + p1 * (r2 + 2 * y * y) + 2 * p2 * x * y) + cy];
}

function depo() { try { return globalThis.localStorage || null; } catch (e) { return null; } }
export function profiller() {
  const d = depo(); if (!d) return [];
  try { const l = JSON.parse(d.getItem(KAYIT) || '[]'); return Array.isArray(l) ? l.filter((x) => x && x.id && profilGecerliMi(x.profil)) : []; } catch (e) { return []; }
}
export function profilKaydet(ad, profil) {
  if (!profilGecerliMi(profil)) throw new Error('Geçersiz kalibrasyon profili');
  const d = depo(); if (!d) throw new Error('Bu tarayıcıda kayıt alanı yok');
  const l = profiller(), id = 'k' + Date.now().toString(36);
  l.push({ id, ad: String(ad || 'Kamera').slice(0, 60), tarih: new Date().toISOString(), profil });
  d.setItem(KAYIT, JSON.stringify(l));
  return id;
}
export function profilSil(id) {
  const d = depo(); if (!d) return;
  d.setItem(KAYIT, JSON.stringify(profiller().filter((x) => x.id !== id)));
}
// Fotoğrafın piksel boyutuna uyan, elemeden geçmiş en yeni profil (yön dahil birebir boyut; döndürülmüş fotoğraf uymaz)
export function eslesenProfil(w, h) {
  const l = profiller().filter((x) => x.profil.screeningPassed === true && x.profil.imageSize[0] === w && x.profil.imageSize[1] === h);
  return l.length ? l[l.length - 1] : null;
}
