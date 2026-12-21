// LUMEN SCAN v0 (deneysel): tek kesintisiz kamera akışında ışığı (LED) uygulama yönetir; flaşlı / flaşsız ölçüm
// üçlüleri ve geometri kareleri toplanır (mobil/yerel/LumenTaramaActivity.java). Kullanıcı yalnız başlatır, gezdirir,
// bitirir. Optik analiz (fark / yansıma / güvenilirlik haritası, yüzey normali) henüz uygulamada değil: paket işlenir.
import { pencere, openCanliTarama } from './canli-tarama.js?v=20261217d';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function openLumenTarama(api) {
  const p = window.__mobil && window.__mobil.arTarama;
  if (!p || !p.lumenTara) {
    pencere('LUMEN SCAN', 'LUMEN SCAN telefonun kamerasını ve LED ışığını kullanır; yalnız <b>Çizim Atölyesi Android uygulamasında</b> çalışır.', [['Kapat']]);
    return;
  }
  pencere('LUMEN SCAN (deneysel)', `<ol style="margin:0;padding-left:18px">
      <li><b>Başlat</b>: kamera açılır, pozlama birkaç saniyede kilitlenir.</li>
      <li>Telefonu parçanın çevresinde yavaşça gezdir. Uygulama gerektiğinde ışığı kısa süre kendisi açıp kapatır; o an telefonu yarım saniye sabit tut.</li>
      <li><b>Bitir</b>: veriler pakete konur.</li></ol>
      <div style="color:#f0b35a;margin-top:8px;font-size:12px">Işık aralıklı yanıp söner. Işığa duyarlılığın (ör. epilepsi) varsa kullanma. Işığı istediğin an "Işık kapalı" ile durdurabilirsin; telefon ısınırsa ya da pil azalırsa kendiliğinden durur.</div>
      <div style="color:#9fb3cf;margin-top:6px;font-size:12px"><b>Telefonda 3B:</b> ayrı ARCore taraması ile PLY açılır. Flaş ölçümleri bu modele birleşmez. Fotoğraf destekli mod ARCore pozları ve RGB maskelerinden siluet dış hacmi oluşturmayı dener.<br><b>Optik ZIP:</b> LUMEN ışık verisini bilgisayarda işlemek için toplar.</div>`,
    [['Vazgeç'], ['Optik ZIP çek', () => baslat(api, p)], ['Telefonda 3B (ARCore)', () => openCanliTarama(api, { kucuk: true })], ['Fotoğraf destekli 3B (deneysel)', () => openCanliTarama(api, { kucuk: true, fotoSiluet: true }), true]]);
}

async function baslat(api, p) {
  let s;
  try { s = await p.lumenTara({}); }
  catch (e) {
    const kod = e && (e.code || (e.data && e.data.code));
    if (kod === 'IPTAL') { api.toast('Tarama iptal edildi'); return; }
    pencere('LUMEN SCAN tamamlanamadı', esc((e && e.message) || String(e)), [['Kapat']]);
    return;
  }
  const mb = (s.boyut / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const paylas = () => window.__mobil.dosyaPaylas(s.zip, s.ad).catch((e) => api.toast('Paylaşılamadı: ' + ((e && e.message) || e)));
  pencere('LUMEN SCAN tamam', `${esc(s.ozet || s.adet + ' kare')} · ${mb} MB.<br><br>Paylaş'a bas ve paketi işlenmek üzere gönder.`, [['Kapat'], ['Paylaş', paylas, true]]);
}
