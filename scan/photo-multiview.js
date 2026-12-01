// Çok açılı fotoğraftan CAD için istemci yardımcıları.
// Dört zorunlu görünüş: ön, üst, yan, perspektif. İsteğe bağlı detay görüntüleri.
// Bu modül görüntüleri doğrular ve güvenli, boyutu sınırlandırılmış JPEG data URL'lerine dönüştürür.
// Gerçek ölçü çıkarımı için en az bir kullanıcı referans ölçüsü gereklidir; ölçüsüz sonuçlar tahmindir.

export const PHOTO_VIEWS = Object.freeze([
  { id: 'front', label: 'Ön görünüş', help: 'Parçayı tam karşıdan, mümkün olduğunca dik açıyla çek.' },
  { id: 'top', label: 'Üst görünüş', help: 'Kamerayı parçanın tam üstüne getir.' },
  { id: 'side', label: 'Yan görünüş', help: 'Sağ veya sol profili göster.' },
  { id: 'perspective', label: 'Perspektif görünüş', help: 'Parçanın derinliğini ve genel formunu gösteren 3/4 açı.' },
]);

export const OPTIONAL_VIEWS = Object.freeze([
  { id: 'back', label: 'Arka görünüş' },
  { id: 'bottom', label: 'Alt görünüş' },
  { id: 'detail1', label: 'Detay fotoğrafı 1' },
  { id: 'detail2', label: 'Detay fotoğrafı 2' },
]);

export const MAX_PHOTOS = 8;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 24 * 1024 * 1024;

export function validatePhotoSet(photos) {
  const errors = [];
  const list = Array.isArray(photos) ? photos : [];
  const required = PHOTO_VIEWS.map(v => v.id);
  for (const id of required) {
    const item = list.find(p => p && p.view === id && p.file);
    if (!item) errors.push(required.find(x => x === id) + ' görünüşü eksik.');
  }
  if (list.length > MAX_PHOTOS) errors.push('En fazla ' + MAX_PHOTOS + ' fotoğraf yükleyebilirsin.');
  let total = 0;
  for (const p of list) {
    if (!p || !p.file) continue;
    if (!String(p.file.type || '').startsWith('image/')) errors.push('Yalnızca resim dosyaları kabul edilir.');
    if (p.file.size > MAX_IMAGE_BYTES) errors.push('Her fotoğraf en fazla 12 MB olabilir.');
    total += p.file.size;
  }
  if (total > MAX_TOTAL_BYTES) errors.push('Fotoğrafların toplam boyutu 24 MB sınırını aşıyor.');
  return { ok: errors.length === 0, errors, count: list.length, totalBytes: total };
}

export async function imageFileToDataUrl(file, maxSide = 1600, quality = 0.86) {
  if (!file || !String(file.type || '').startsWith('image/')) throw new Error('Geçerli bir resim seç.');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Fotoğraf 12 MB sınırını aşıyor.');
  const bmp = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Fotoğraf işleme başlatılamadı.');
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    try { bmp.close(); } catch (_) {}
  }
}

export function validateReferenceDimension(axis, value) {
  const mm = Number(String(value ?? '').replace(',', '.'));
  if (!['x', 'y', 'z', 'diameter', 'length', 'width', 'height'].includes(axis)) {
    return { ok: false, error: 'Referans ölçünün eksenini seç.' };
  }
  if (!Number.isFinite(mm) || mm < 1 || mm > 5000) {
    return { ok: false, error: 'Referans ölçüsü 1 ile 5000 mm arasında olmalı.' };
  }
  return { ok: true, mm, axis };
}
