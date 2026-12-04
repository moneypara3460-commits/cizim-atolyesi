// AI Mühendis — sohbete eklenen dosyalar: fotoğraf, PDF (teknik resim, katalog) ve video (cihazda karelere ayrılır).
// Saf yardımcılar (kareZamanlari, pdfSayfaSay, pdfMi, base64) Node testleriyle sınanır; DOM gerektirenler tarayıcıda çalışır.

export const SINIR_EK = {
  FOTO: 4,                    // bir mesajda en çok fotoğraf
  PDF: 2,                     // bir mesajda en çok PDF
  VIDEO: 1,                   // bir mesajda en çok video
  PDF_BAYT: 4_500_000,        // tek PDF dosyası (sunucu sınırı ~4,6 MB)
  PDF_SAYFA: 60,              // tek PDF en çok sayfa (yaklaşık sayım)
  VIDEO_KARE: 12,             // videodan en çok kare
  KARE_PX: 1280,              // video karesinin uzun kenarı
};

// Videodan alınacak kare zamanları: süreye göre 4–12 kare, baştan ve sondan biraz içeride, eşit aralıklı.
export function kareZamanlari(sure, en = SINIR_EK.VIDEO_KARE) {
  if (!(sure > 0) || !Number.isFinite(sure)) return [0];
  const n = Math.max(1, Math.min(en, sure <= 3 ? 4 : sure <= 10 ? 6 : sure <= 30 ? 10 : 12));
  const bas = Math.min(0.15, sure * 0.05), son = Math.max(bas, sure - Math.min(0.25, sure * 0.05));
  if (n === 1) return [bas];
  return Array.from({ length: n }, (_, i) => Math.round((bas + (son - bas) * i / (n - 1)) * 100) / 100);
}

// PDF imzası
export const pdfMi = (bayt) => bayt && bayt.length > 4 && bayt[0] === 0x25 && bayt[1] === 0x50 && bayt[2] === 0x44 && bayt[3] === 0x46;   // %PDF

// Yaklaşık sayfa sayısı: "/Type /Page" (Pages değil) geçişleri. Sıkıştırılmış nesne akışlarında 0 çıkabilir → null (bilinmiyor).
export function pdfSayfaSay(bayt) {
  let s = '';
  const n = Math.min(bayt.length, 12_000_000);
  for (let i = 0; i < n; i += 65536) s += String.fromCharCode.apply(null, bayt.subarray(i, Math.min(n, i + 65536)));
  const m = s.match(/\/Type\s*\/Page(?![s\w])/g);
  return m ? m.length : null;
}

export function base64(bayt) {
  let s = '';
  for (let i = 0; i < bayt.length; i += 32768) s += String.fromCharCode.apply(null, bayt.subarray(i, i + 32768));
  return btoa(s);
}

const adKisalt = (ad) => String(ad || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80) || 'dosya';
const sn = (v) => (Math.round(v * 10) / 10).toLocaleString('tr-TR');

// fotoğraf → en uzun kenarı 1568 px JPEG (yapay zekâ bu boyuttan büyüğünü zaten küçültür)
export async function fotoHazirla(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Fotoğraf açılamadı')); i.src = url; });
    const k = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', 0.85);
    return { tur: 'foto', data: d.split(',')[1], kucuk: d };
  } finally { URL.revokeObjectURL(url); }
}

export async function pdfHazirla(file) {
  if (file.size > SINIR_EK.PDF_BAYT) throw new Error('PDF çok büyük (' + (file.size / 1e6).toFixed(1).replace('.', ',') + ' MB). En çok 4,5 MB; gerekirse yalnız ilgili sayfaları ayrı PDF yap ya da sayfanın fotoğrafını çek.');
  const bayt = new Uint8Array(await file.arrayBuffer());
  if (!pdfMi(bayt)) throw new Error('Bu dosya PDF değil ya da bozuk');
  const sayfa = pdfSayfaSay(bayt);
  if (sayfa && sayfa > SINIR_EK.PDF_SAYFA) throw new Error('PDF ' + sayfa + ' sayfa; en çok ' + SINIR_EK.PDF_SAYFA + ' sayfa. İlgili sayfaları ayrı PDF yap.');
  return { tur: 'pdf', ad: adKisalt(file.name), data: base64(bayt), sayfa, boyut: file.size };
}

// video → eşit aralıklı kareler (JPEG). Ses ve kareler arası hareket gönderilmez.
export async function videoHazirla(file, ilerleme = () => {}) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  const bekle = (olay, ms) => new Promise((res, rej) => {
    const t = setTimeout(() => { temizle(); rej(new Error('Video okunamadı (zaman aşımı). Başka bir video dene ya da ekran görüntüsü gönder.')); }, ms);
    const ok = () => { temizle(); res(); }, hata = () => { temizle(); rej(new Error('Bu video biçimi açılamadı. Telefonun kamerasıyla çekilmiş MP4 video dene.')); };
    const temizle = () => { clearTimeout(t); v.removeEventListener(olay, ok); v.removeEventListener('error', hata); };
    v.addEventListener(olay, ok); v.addEventListener('error', hata);
  });
  try {
    v.src = url;
    await bekle('loadeddata', 20000);
    // bazı Android WebView'lerde hiç oynatılmamış videonun karesi tuvale siyah çizilir: kısa oynat-durdur
    try { await v.play(); v.pause(); } catch (e) { /* oynatma izni yoksa da kareler çoğunlukla gelir */ }
    let sure = v.duration;
    if (!Number.isFinite(sure)) {   // bazı kayıtlar süreyi baştan bildirmez: sona atlayınca öğrenilir
      v.currentTime = 1e7; await bekle('seeked', 15000).catch(() => {}); sure = Number.isFinite(v.duration) ? v.duration : v.currentTime;
    }
    if (!v.videoWidth || !v.videoHeight) throw new Error('Videoda görüntü yok');
    const k = Math.min(1, SINIR_EK.KARE_PX / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    const g = c.getContext('2d');
    const zamanlar = kareZamanlari(sure), kareler = [];
    for (let i = 0; i < zamanlar.length; i++) {
      ilerleme(i, zamanlar.length);
      const t = Math.min(zamanlar[i], Math.max(0, sure - 0.05));
      if (Math.abs(v.currentTime - t) > 0.01) { v.currentTime = t; await bekle('seeked', 15000); }
      g.drawImage(v, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', 0.8);
      kareler.push({ t, data: d.split(',')[1], kucuk: d });
    }
    return { tur: 'video', ad: adKisalt(file.name), sure, kareler, kucuk: kareler[0] && kareler[0].kucuk };
  } finally { v.removeAttribute('src'); try { v.load(); } catch (e) { /* */ } URL.revokeObjectURL(url); }
}

// Seçilen dosyayı türüne göre hazırla
export function ekTuru(file) {
  const t = String(file.type || ''), ad = String(file.name || '').toLowerCase();
  if (t === 'application/pdf' || ad.endsWith('.pdf')) return 'pdf';
  if (t.startsWith('video/') || /\.(mp4|mov|webm|3gp|mkv|m4v)$/.test(ad)) return 'video';
  if (t.startsWith('image/') || /\.(jpe?g|png|webp|heic|gif)$/.test(ad)) return 'foto';
  return null;
}

// Ekler → yapay zekâya gidecek içerik blokları (mesaj metninden önce)
export function ekBloklari(ekler) {
  const out = [];
  for (const e of ekler) {
    if (e.tur === 'foto') out.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: e.data } });
    else if (e.tur === 'pdf') {
      out.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: e.data }, title: e.ad });
      out.push({ type: 'text', text: '[Ek PDF: ' + e.ad + (e.sayfa ? ', yaklaşık ' + e.sayfa + ' sayfa' : '') + ']' });
    } else if (e.tur === 'video') {
      out.push({ type: 'text', text: '[Ek video: ' + e.ad + ', ' + sn(e.sure) + ' sn. Videodan ' + e.kareler.length + ' kare alındı, sırasıyla şu saniyelerden: ' + e.kareler.map((k) => sn(k.t)).join(' / ') + '. Ses yok.]' });
      for (const k of e.kareler) out.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: k.data } });
    }
  }
  return out;
}

export const ekEtiketi = (e) => (e.tur === 'pdf' ? '📄 ' + e.ad + (e.sayfa ? ' · ' + e.sayfa + ' sf' : '') : e.tur === 'video' ? '🎬 ' + sn(e.sure) + ' sn · ' + e.kareler.length + ' kare' : '');
