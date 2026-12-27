// Canlı 3B tarama: Android uygulamasında telefonun kamerası nesnenin çevresinde gezdirilir; ARCore ham derinliği
// TSDF hacminde kaynaşır (yerel ekran: mobil/yerel/ArTaramaActivity.java). Bitince üçgen ağ (PLY, mm) mevcut
// tarama penceresinde açılır: ölçekleme, ölçüm kontrolü, ilkel/serbest yüzey uydurma, OCCT aynen çalışır.
// Web sitesinde ARCore yoktur: kullanıcıya bunu açıkça söyler, dosyadan içe aktarmayı önerir.
import { openScanImport, openScanFile } from './scan-ui.js?v=20261222a';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function base64Bayt(b64) {
  const s = atob(b64);
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return o;
}

// Rapor (rapor.json, sözleşme canli-tarama/1) → tarama penceresindeki bilgi satırı. Doğruluk iddiası içermez.
export function raporNotu(r) {
  if (!r || r.sozlesme !== 'canli-tarama/1') return 'Canlı tarama raporu okunamadı. Doğruluk doğrulanmadı.';
  const nf = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('tr-TR');
  const p = [
    `Canlı tarama (${r.cihaz}): ${r.kare_kaynasan} derinlik karesi kaynaştı, voksel ${nf(r.voksel_mm)} mm, ${nf(r.sure_sn, 0)} sn`,
    r.kapsama_toplam ? `${r.kapsama_yon}/${r.kapsama_toplam} yönden tarandı` : '',
    r.takip_kaybi ? `${r.takip_kaybi} kez konum takibi koptu` : '',
    r.piksel_toplam ? `derinlik: piksellerin %${Math.round(100 * (r.piksel_derinlikli ?? r.piksel_kullanilan) / r.piksel_toplam)}'inde veri, %${Math.round(100 * r.piksel_kullanilan / r.piksel_toplam)}'i kullanıldı (${r.derinlik_cozunurluk})` : '',
    r.masa_suzgeci === true ? 'masa yüzeyi çıkarıldı' : r.masa_suzgeci === false ? 'masa algılanmadı, masa yüzeyi de ağda' : '',
    r.foto_siluet === 'TAMAM' ? `RGB siluet dış hacmi (${r.foto_siluet_kabul} maske); delik/oyuklar dolu çıkabilir, flaş kullanılmadı` : r.foto_siluet === 'DERINLIGE_DONDU' ? `Fotoğraf modeli oluşmadı; ARCore derinlik sonucu (${r.foto_siluet_neden || 'yetersiz veri'})` : '',
    r.mobilesam_deneme ? `MobileSAM: ${r.mobilesam_kabul ?? 0}/${r.mobilesam_deneme} maske` : r.mobilesam_durum === 'MODEL_YOK_VEYA_ACILAMADI' ? 'MobileSAM modeli bulunamadı/açılamadı' : '',
    r.opencv === true ? `OpenCV: ${r.opencv_olculen ?? 0} kalite ölçümü, ${r.opencv_red ?? 0} red${r.opencv_hata ? ', kalite denetimi kesildi' : ''}` : r.opencv === false ? 'OpenCV kalite denetimi kullanılamadı' : '',
    r.tarama_profili ? `cihaz profili: ${r.tarama_profili}` : '',
    r.ana_kare ? `${r.ana_kare} ana kare telefonda saklandı` : '',
    r.nesne_maskesi === 'derinlik_bagli_bilesen/1' ? `nesne maskesi: ${r.maske_kabul ?? 0} kabul, ${r.maske_red ?? 0} red` : '',
  ].filter(Boolean).join(' · ');
  return p + '. Doğruluk DOĞRULANMADI: telefon derinliği cm düzeyinde gürültülü olabilir; bilinen bir ölçüyle ölçekleyip ölçüm kontrolü yap.';
}

export function pencere(baslik, html, dugmeler) {
  const eski = document.getElementById('ct'); if (eski) eski.remove();
  const d = document.createElement('div');
  d.id = 'ct';
  d.setAttribute('role', 'dialog');
  d.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(5,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML = `<div style="background:#111a2b;color:#e6ecf5;border:1px solid #2a3b5c;border-radius:14px;max-width:460px;width:100%;padding:16px;font:14px/1.5 system-ui">
    <div style="font-weight:700;font-size:16px;margin-bottom:8px">${esc(baslik)}</div><div>${html}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap"></div></div>`;
  const kutu = d.querySelector('div > div:last-child');
  for (const [ad, fn, ana] of dugmeler) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = ad;
    b.style.cssText = ana ? 'background:#5aa9f0;color:#0b1120;border:0;border-radius:8px;padding:9px 14px;font:600 14px system-ui' : 'background:transparent;color:#9fb3cf;border:1px solid #2a3b5c;border-radius:8px;padding:9px 14px;font:14px system-ui';
    b.onclick = () => { d.remove(); if (fn) fn(); };
    kutu.appendChild(b);
  }
  document.body.appendChild(d);
  return d;
}

export async function openCanliTarama(api, secenek = {}) {
  const ar = window.__mobil && window.__mobil.arTarama;
  if (!ar) {
    pencere('Canlı 3B tarama', 'Canlı tarama telefonun ARCore derinlik özelliğini kullanır; yalnız <b>Çizim Atölyesi Android uygulamasında</b> çalışır. Tarayıcıda bu özellik yok.<br><br>Başka bir tarama uygulamasından aldığın STL / OBJ / PLY / GLB dosyasını içe aktarabilirsin.',
      [['Kapat'], ['Dosyadan içe aktar', () => openScanImport(api), true]]);
    return;
  }
  let d = null;
  try { d = await ar.durum(); } catch (e) { d = null; }
  if (d && d.destek === false && !d.bilinmiyor) {
    pencere('Canlı 3B tarama', `Bu telefon (${esc(d.model || '')}) ARCore'u desteklemiyor (${esc(d.arcore)}). Canlı tarama yapılamaz; tarama dosyasını içe aktarabilirsin.`,
      [['Kapat'], ['Dosyadan içe aktar', () => openScanImport(api), true]]);
    return;
  }
  const kenar = secenek.kucuk === true ? 0.15 : 0.3;
  const fotoSiluet = secenek.fotoSiluet === true;
  pencere('Canlı 3B tarama', `<ol style="margin:0;padding-left:18px">
      <li>Nesneyi masaya koy, iyi aydınlat. Masa tek renkse altına gazete ya da desenli kâğıt koy. Parlak, saydam, beyaz ve küçük (10 cm altı) nesneler zor taranır.</li>
      <li>Önce telefonu masanın üstünde sağa sola gezdir; "Masa algılandı" yazınca nesnenin üstüne dokun. Küçük parçalar için alttan 10 veya 15 cm kutu seç (parçadan büyük olmalı). Bu modda güvenilir nesne derinliği yoksa kilit kurulmaz; başka açıdan tekrar dokun. Nesneyi sabit tut; hedefe bağlı derinlik maskesi yetersiz kareleri atar (RGB nesne tanıma değildir).</li>
      <li>Telefonu nesnenin çevresinde yavaşça gezdir; kırmızı noktalar az taranmış yerdir, yeşile dönene kadar o tarafa bak. Üstten de tara.</li>
      <li><b>Bitir</b>e bas: ağ, tarama penceresinde açılır.</li></ol>
      ${fotoSiluet ? '<div>Fotoğraf modu (deneysel): 10/15 cm kutu, sabit nesne, çevre ve üst görünüş gerekli. ML Kit modeli ilk kez indirilebilir. Siluet dış hacimdir; başarısız olursa derinlik sonucu açıkça etiketlenir. Flaş kullanılmaz.</div>' : ''}
      <div style="color:#9fb3cf;margin-top:8px;font-size:12px">Sonuç telefon derinliğiyle üretilir; ölçü hassasiyeti doğrulanmamıştır. Kesin ölçü için bilinen bir ölçüyle ölçekle, ölçüm kontrolü yap.</div>`,
    secenek.kucuk === true || fotoSiluet ? [['Vazgeç'], ['Kamerayı aç', () => baslat(api, ar, kenar, fotoSiluet), true]] : [['Vazgeç'], ['Genel tarama (30 cm)', () => baslat(api, ar, 0.3, false)], ['Küçük nesne (15 cm)', () => baslat(api, ar, 0.15, false), true]]);
}

async function baslat(api, ar, kenar = 0.3, fotoSiluet = false) {
  let s;
  try { s = await ar.baslat({ kenar, fotoSiluet }); }
  catch (e) {
    const kod = e && (e.code || (e.data && e.data.code));
    if (kod === 'IPTAL') { api.toast('Tarama iptal edildi'); return; }
    pencere('Canlı tarama tamamlanamadı', esc((e && e.message) || String(e)), [['Kapat'], ['Yeniden dene', () => baslat(api, ar, kenar, fotoSiluet), true]]);
    return;
  }
  let rapor = null;
  try { rapor = JSON.parse(s.rapor); } catch (e) { rapor = null; }
  const f = new File([base64Bayt(s.ply)], 'canli-tarama.ply', { type: 'application/octet-stream' });
  openScanFile(f, api, { not: raporNotu(rapor) });
}
