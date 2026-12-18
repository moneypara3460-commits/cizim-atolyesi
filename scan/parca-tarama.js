// Parça tarama (fotoğraf) ve malzeme analizi.
//  - Parça tarama: Android'de yerel ekran (FotoTaramaActivity) dokunulan parçayı ML Kit nesne ayırmayla izler, net ve
//    farklı açılardan tam çözünürlüklü fotoğrafları kendiliğinden çeker, maskeleriyle tek pakete koyar. Hassas model
//    (fotogrametri) telefonda hesaplanmaz; deneme aşamasında paket paylaşılıp işlenir.
//  - Malzeme analizi: telefon manyetometresiyle mıknatıs testi + ağırlık / hacim → yoğunluk → olası malzemeler.
import { pencere } from './canli-tarama.js?v=20261217d';
import { malzemeTahmin, miknatisKarari, yogunluk } from './malzeme.js?v=20261217d';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ar = () => window.__mobil && window.__mobil.arTarama;
const KARE_ANAHTAR = 'cizim:parca-tarama-kare-mm';
const okuKare = () => { try { return Number(localStorage.getItem(KARE_ANAHTAR)) || ''; } catch (e) { return ''; } };
const yazKare = (v) => { try { localStorage.setItem(KARE_ANAHTAR, String(v)); } catch (e) { /* depolama yok */ } };

export function openParcaTarama(api) {
  const p = ar();
  if (!p || !p.fotoTara) {
    pencere('Parça tarama', 'Parça tarama telefonun kamerasını ve telefondaki nesne ayırma modelini kullanır; yalnız <b>Çizim Atölyesi Android uygulamasında</b> çalışır.', [['Kapat']]);
    return;
  }
  const d = pencere('Parça tarama (fotoğraf)', `<ol style="margin:0;padding-left:18px">
      <li><b>Ölçek:</b> kalibrasyon tahtasını A4'e gerçek boyutta yazdır, parçayı üstüne koy (tahta kadrajda görünsün). Bir siyah karenin kenarını kumpasla ölç:
        <div style="margin:6px 0"><input data-k="kare" type="number" inputmode="decimal" step="0.01" min="5" max="60" placeholder="kare kenarı, mm" value="${esc(okuKare())}" style="width:150px;padding:6px;border-radius:6px;border:1px solid #2a3b5c;background:#0b1120;color:#e6ecf5"> mm</div></li>
      <li>Ekranda <b>parçanın üstüne dokun</b>: yalnız o parça izlenir (yeşil). Yanındaki anahtar, tornavida, masa alınmaz.</li>
      <li>▶'ye bas, parçanın çevresinde yavaşça dön, üstten de çek. Fotoğraflar kendiliğinden çekilir (hedef ~60).</li>
      <li>Parlak metal yansıma yapar: güçlü direkt ışık yerine yaygın ışık kullan.</li></ol>
      <div style="color:#9fb3cf;margin-top:8px;font-size:12px">Deneme aşaması: hassas model hesaplaması henüz uygulamada değil. Çekim bitince paketi paylaşıp işlenmeye gönderirsin; hassasiyet ölçülmeden sonuç sunulmaz.</div>`,
    [['Vazgeç'], ['Tahtayı indir', () => api.kalibrasyonAc && api.kalibrasyonAc()], ['Kamerayı aç', () => baslat(api, p, Number(d.querySelector('[data-k="kare"]').value) || 0), true]]);
  const k = d.querySelector('[data-k="kare"]');
  k.addEventListener('change', () => { if (Number(k.value) > 0) yazKare(k.value); });
}

async function baslat(api, p, kareMm) {
  if (kareMm > 0) yazKare(kareMm);
  let s;
  try { s = await p.fotoTara(kareMm > 0 ? { kareMm } : {}); }
  catch (e) {
    const kod = e && (e.code || (e.data && e.data.code));
    if (kod === 'IPTAL') { api.toast('Tarama iptal edildi'); return; }
    pencere('Parça tarama tamamlanamadı', esc((e && e.message) || String(e)), [['Kapat']]);
    return;
  }
  const mb = (s.boyut / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const paylas = () => window.__mobil.dosyaPaylas(s.zip, s.ad).catch((e) => api.toast('Paylaşılamadı: ' + ((e && e.message) || e)));
  pencere('Çekim tamam', `<b>${s.adet}</b> fotoğraf ve parça maskeleri pakete kondu (${mb} MB).${kareMm > 0 ? '' : '<br><span style="color:#f0b35a">Tahta kare ölçüsü girilmedi: model ölçeksiz olur.</span>'}<br><br>Paylaş'a bas ve paketi işlenmek üzere gönder.`,
    [['Kapat'], ['Paylaş', paylas, true]]);
}

export function openMalzemeAnalizi(api) {
  const p = ar();
  const S = { taban: null, miknatis: null };
  const d = pencere('Malzeme analizi', `
    <div style="font-weight:600;margin-bottom:4px">1. Mıknatıs testi ${p && p.manyetik ? '' : '<span style="color:#9fb3cf;font-weight:400">(yalnız Android uygulamasında)</span>'}</div>
    <div style="font-size:13px;color:#b8c7dd">Parçayı telefondan uzak tut, <b>Taban</b>'a bas. Sonra <b>Parçayla</b>'ya bas ve 4 saniye boyunca parçayı telefonun arkasında (kamera çevresi ve üst kısım) gezdir.</div>
    <div style="display:flex;gap:8px;margin:8px 0"><button data-a="taban" ${p && p.manyetik ? '' : 'disabled'}>Taban</button><button data-a="parca" disabled>Parçayla</button></div>
    <div data-k="mk" style="font-size:13px;min-height:18px"></div>
    <div style="font-weight:600;margin:10px 0 4px">2. Yoğunluk</div>
    <div style="font-size:13px;color:#b8c7dd">Ağırlık: mutfak terazisi. Hacim: taramadan / modelden ya da su taşırma (dereceli kaba su doldur, parçayı batır; yükselen ml = cm³).</div>
    <div style="display:flex;gap:8px;margin:8px 0;flex-wrap:wrap">
      <label>Ağırlık <input data-k="g" type="number" inputmode="decimal" min="0" step="0.1" style="width:80px"> g</label>
      <label>Hacim <input data-k="v" type="number" inputmode="decimal" min="0" step="0.01" style="width:80px"> cm³</label></div>
    <div data-k="sonuc" style="font-size:13px"></div>
    <div style="color:#9fb3cf;margin-top:8px;font-size:12px">Sonuç olasılık sırasıdır, kesin değildir. Kaplama, boya, döküm boşlukları ve hacim hatası yoğunluğu değiştirir.</div>`, [['Kapat']]);
  const $ = (s) => d.querySelector(s);
  for (const b of d.querySelectorAll('button[data-a]')) b.style.cssText = 'background:#1d2b45;color:#e6ecf5;border:1px solid #2a3b5c;border-radius:8px;padding:8px 12px;font:14px system-ui';
  for (const i of d.querySelectorAll('input')) i.style.cssText += ';padding:6px;border-radius:6px;border:1px solid #2a3b5c;background:#0b1120;color:#e6ecf5';
  const guncelle = () => {
    const ro = yogunluk(Number($('[data-k="g"]').value), Number($('[data-k="v"]').value));
    if (ro == null && !S.miknatis) { $('[data-k="sonuc"]').innerHTML = ''; return; }
    const l = malzemeTahmin({ yogunluk: ro, miknatis: S.miknatis }).slice(0, 4);
    $('[data-k="sonuc"]').innerHTML = (ro != null ? `Yoğunluk: <b>${ro.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} g/cm³</b><br>` : '') +
      l.map((m, i) => `${i + 1}. <b>${esc(m.ad)}</b> · %${Math.round(m.olasilik * 100)} <span style="color:#9fb3cf">(${esc(m.neden)})</span>`).join('<br>');
  };
  $('[data-k="g"]').addEventListener('input', guncelle);
  $('[data-k="v"]').addEventListener('input', guncelle);
  $('[data-a="taban"]').onclick = async () => {
    $('[data-k="mk"]').textContent = 'Ölçülüyor…';
    try { S.taban = await p.manyetik({ sureMs: 1500 }); $('[data-k="mk"]').textContent = `Taban: ${S.taban.buyukluk.toFixed(1)} µT. Şimdi Parçayla'ya bas.`; $('[data-a="parca"]').disabled = false; }
    catch (e) { $('[data-k="mk"]').textContent = (e && e.message) || String(e); }
  };
  $('[data-a="parca"]').onclick = async () => {
    $('[data-k="mk"]').textContent = 'Parçayı telefonun arkasında gezdir (4 sn)…';
    try {
      const r = await p.manyetik({ sureMs: 4000, taban: S.taban.buyukluk });
      S.miknatis = miknatisKarari(0, r.enBuyukFark, S.taban.sapma);
      $('[data-k="mk"]').textContent = S.miknatis.metin;
      guncelle();
    } catch (e) { $('[data-k="mk"]').textContent = (e && e.message) || String(e); }
  };
}
