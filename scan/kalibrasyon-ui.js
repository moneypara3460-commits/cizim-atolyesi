// 🎯 Kamera kalibrasyonu penceresi: ChArUco tahtası → 12+ fotoğraf → OpenCV (WebAssembly, işçide) → lens profili.
// Profil bu cihazda saklanır; "Telefon cetveli → fotoğraftan ölçü" aynı boyuttaki fotoğraflarda lens bozulmasını düzeltir.
// İnternetsiz çalışır; fotoğraflar cihazdan çıkmaz. Kullanım: openKalibrasyon({ toast, saveBlob })
import { profiller, profilKaydet, profilSil } from './kamera-profil.js?v=20261217b';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('tr-TR', { maximumFractionDigits: d }));
// Tahta: 7×5 kare, DICT_4X4_50, işaret/kare = 0,7 (scan/kalibrasyon.js ile aynı tanım; kare ölçüsü baskıdan sonra ölçülür)
const TAHTA = { squaresX: 7, squaresY: 5, dictionary: 'DICT_4X4_50' };
const ORAN = 0.7, PX = 200;   // tahta görüntüsünde kare başına piksel
const NEDEN = {
  RMS_ABOVE_0_5_PX: 'Ortalama yeniden izdüşüm hatası 0,5 pikselden büyük (bulanık ya da titrek fotoğraf, eğri kâğıt).',
  VIEW_RMS_ABOVE_1_PX: 'En az bir fotoğrafta hata 1 pikselden büyük: o fotoğrafı çıkarıp yeniden dene.',
  FOCAL_UNCERTAINTY_ABOVE_2_PERCENT: 'Odak uzaklığı belirsiz (%2 üstü): tahtayı farklı açılardan eğerek daha çok fotoğraf çek.',
  PRINCIPAL_POINT_UNCERTAINTY_ABOVE_1_5_PERCENT: 'Görüntü merkezi belirsiz: tahtayı karenin köşelerine ve kenarlarına da yerleştir.',
};
const HATA = {
  'Insufficient image coverage / pose diversity': 'Fotoğraflar birbirine çok benziyor: tahtayı görüntünün farklı yerlerine (köşeler, kenarlar) koy.',
  'Insufficient board tilt diversity': 'Tahta hep aynı açıda: bazı fotoğraflarda tahtayı 20–40° eğ.',
  'At least 12 observations and valid image size required': 'Tahtanın bulunduğu en az 12 fotoğraf gerekli.',
  'Invalid physical board dimensions': 'Kare ölçüsü geçersiz.',
};

const CSS = `
#kal { position: fixed; inset: 0; z-index: 60; background: #0b1220; color: #fff; display: flex; flex-direction: column; overflow: auto; font: 14px system-ui, -apple-system, Roboto, sans-serif; }
#kal .r { display: flex; gap: 6px; padding: 6px 10px 0; align-items: center; flex-wrap: wrap; }
#kal .ttl { flex: 1; text-align: center; font-weight: 700; }
#kal button, #kal .dugme { font: inherit; color: #fff; background: #1e293b; border: 0; border-radius: 8px; padding: 10px 8px; font-weight: 600; cursor: pointer; text-align: center; }
#kal .ok { background: #15803d; } #kal .on { background: #0284c7; } #kal .danger { background: #7f1d1d; }
#kal button:disabled { opacity: .45; }
#kal .card { background: #111c31; border: 1px solid #1f2d47; border-radius: 10px; padding: 10px; margin: 8px 10px 0; line-height: 1.45; }
#kal .card b { color: #7dd3fc; } #kal .warn { color: #fbbf24; } #kal .err { color: #fca5a5; } #kal .muted { color: #94a3b8; font-size: 12.5px; } #kal .yes { color: #86efac; }
#kal input { font: inherit; background: #0f172a; color: #fff; border: 1px solid #334155; border-radius: 7px; padding: 8px; min-width: 0; }
#kal .grow { flex: 1; }
#kal .liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; margin-top: 6px; }
#kal .liste div { background: #0f172a; border-radius: 7px; padding: 4px; font-size: 11.5px; text-align: center; overflow: hidden; }
#kal .liste canvas { width: 100%; border-radius: 5px; display: block; }
#kal table { width: 100%; border-collapse: collapse; font-size: 12.5px; } #kal td { border-bottom: 1px solid #1f2d47; padding: 3px; }
`;

let isci = null, sira = 0;
const bekleyen = new Map();
function isciCagir(op, args = {}, transfer = []) {
  if (!isci) {
    isci = new Worker(new URL('./kalibrasyon-worker.js?v=20261217b', import.meta.url));
    isci.onmessage = (e) => { const f = bekleyen.get(e.data.id); if (f) { bekleyen.delete(e.data.id); e.data.ok ? f.res(e.data.res) : f.rej(new Error(e.data.err)); } };
    isci.onerror = (e) => { const err = new Error('Kalibrasyon çekirdeği açılamadı' + (e && e.message ? ': ' + e.message : '')); for (const f of bekleyen.values()) f.rej(err); bekleyen.clear(); try { isci.terminate(); } catch (x) { /* */ } isci = null; };
  }
  return new Promise((res, rej) => { const id = ++sira; bekleyen.set(id, { res, rej }); isci.postMessage({ id, op, args }, transfer); });
}

export function openKalibrasyon(api) {
  if (document.getElementById('kal')) return;
  if (!document.getElementById('kal-css')) { const st = document.createElement('style'); st.id = 'kal-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div'); root.id = 'kal';
  const S = { kareMm: null, foto: [], boyut: null, sonuc: null, mesgul: false };
  root.innerHTML = `
    <div class="r"><button data-a="kapat" class="danger" style="flex:0 0 auto">✕ Kapat</button><div class="ttl">🎯 Kamera kalibrasyonu</div></div>
    <div class="card"><b>Ne işe yarar?</b> Telefon kamerasının merceği görüntüyü biraz büker (özellikle kenarlarda). Kalibrasyon bu bükülmeyi ölçer;
      profil kaydedilince <b>Telefon cetveli → Fotoğraftan ölçü</b> aynı kameradan, aynı boyuttaki fotoğraflarda bükülmeyi düzeltir. Fotoğraflar telefondan çıkmaz.</div>
    <div class="card"><b>1. Tahtayı yazdır</b>
      <div class="r" style="padding:6px 0 0"><button data-a="tahta" class="grow">⬇ Kalibrasyon tahtası (PNG)</button></div>
      <div class="muted" style="margin-top:4px">A4'e "gerçek boyut / sayfaya sığdırma kapalı" ile yazdır, düz ve sert bir yüzeye (karton, cam) kırışıksız yapıştır.</div></div>
    <div class="card"><b>2. Bir karenin kenarını ölç</b>
      <div class="r" style="padding:6px 0 0"><input data-k="kare" class="grow" type="number" inputmode="decimal" min="1" step="0.01" placeholder="Siyah karenin kenarı, mm (kumpasla)"></div>
      <div class="muted" style="margin-top:4px">Yazıcı ölçüyü değiştirebilir: kumpasla ölçtüğün değeri yaz. İşaret kenarı karenin %70'idir.</div></div>
    <div class="card"><b>3. 12–25 fotoğraf</b>
      <div class="muted">Aynı kamera, aynı yakınlaştırma. Tahtayı görüntünün ortasına, köşelerine ve kenarlarına koy; bazı fotoğraflarda 20–40° eğ. Bulanık fotoğraf çekme.</div>
      <div class="r" style="padding:6px 0 0"><label class="dugme ok grow">📷 Fotoğraf çek / seç<input type="file" accept="image/*" multiple data-k="foto" hidden></label><button data-a="temizle">Temizle</button></div>
      <div id="kal-durum" class="muted" style="margin-top:6px"></div>
      <div class="liste" id="kal-liste"></div></div>
    <div class="card"><b>4. Kalibre et</b>
      <div class="r" style="padding:6px 0 0"><button data-a="kalibre" class="on grow" disabled>🎯 Kalibre et</button></div>
      <div id="kal-sonuc" style="margin-top:6px"></div></div>
    <div class="card" id="kal-profiller"></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const kapat = () => root.remove();

  function profilCiz() {
    const l = profiller();
    $('#kal-profiller').innerHTML = '<b>Kayıtlı profiller</b>' + (l.length
      ? '<table>' + l.map((x) => `<tr><td>${esc(x.ad)}<div class="muted">${x.profil.imageSize.join(' × ')} px · rms ${nf(x.profil.rmsPx, 2)} px · ${x.profil.screeningPassed ? '<span class="yes">kullanılıyor</span>' : '<span class="warn">elemeden geçmedi, kullanılmaz</span>'}</div></td><td style="text-align:right"><button data-a="sil" data-id="${esc(x.id)}" style="padding:5px 9px">Sil</button></td></tr>`).join('') + '</table>'
      : '<div class="muted">Henüz profil yok.</div>');
  }
  const bulunan = () => S.foto.filter((f) => f.obs);
  function durumCiz() {
    const n = bulunan().length;
    $('#kal-durum').innerHTML = S.foto.length ? `${S.foto.length} fotoğraf · tahta bulunan: <b>${n}</b>${S.boyut ? ' · ' + S.boyut.join(' × ') + ' px' : ''}${n < 12 ? ' · <span class="warn">en az 12 gerekli</span>' : ''}` : '';
    $('[data-a="kalibre"]').disabled = S.mesgul || n < 12;
  }

  async function tahtaIndir() {
    try {
      const r = await isciCagir('tahta', { board: { ...TAHTA, squareMm: 20, markerMm: 14 }, width: TAHTA.squaresX * PX, height: TAHTA.squaresY * PX, margin: 0 });
      const pay = 100, cv = document.createElement('canvas'); cv.width = r.width + 2 * pay; cv.height = r.height + 2 * pay + 60;
      const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
      const img = x.createImageData(r.width, r.height);
      for (let i = 0; i < r.data.length; i++) { const v = r.data[i]; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
      x.putImageData(img, pay, pay);
      x.fillStyle = '#000'; x.font = '28px sans-serif'; x.fillText('Çizim Atölyesi kalibrasyon tahtası · ChArUco 7×5 · DICT_4X4_50 · işaret/kare 0,7', pay, cv.height - 40);
      cv.toBlob((b) => { if (b) api.saveBlob(b, 'kalibrasyon-tahtasi-charuco-7x5.png'); else api.toast('Resim oluşturulamadı'); }, 'image/png');
    } catch (e) { api.toast('Tahta oluşturulamadı: ' + (e.message || e)); }
  }

  async function fotoEkle(dosyalar) {
    if (S.mesgul) return;
    S.mesgul = true; durumCiz();
    const kare = Number(String($('[data-k="kare"]').value).replace(',', '.'));
    const board = { ...TAHTA, squareMm: kare > 0 ? kare : 20, markerMm: (kare > 0 ? kare : 20) * ORAN };
    try {
      for (const f of dosyalar) {
        const kayit = { ad: f.name, obs: null, not: 'işleniyor…' };
        S.foto.push(kayit); const kutu = document.createElement('div'); $('#kal-liste').appendChild(kutu);
        kutu.innerHTML = `<div>${esc(f.name.slice(0, 14))}</div><div>işleniyor…</div>`;
        let bm;
        try { bm = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { kayit.not = 'açılamadı'; kutu.lastChild.innerHTML = '<span class="err">açılamadı</span>'; continue; }
        const w = bm.width, h = bm.height;
        if (S.boyut && (S.boyut[0] !== w || S.boyut[1] !== h)) { bm.close(); kayit.not = 'farklı boyut'; kutu.lastChild.innerHTML = `<span class="err">farklı boyut ${w}×${h}</span>`; continue; }
        // küçük önizleme + tam çözünürlük (kalibrasyonda küçültme yok)
        const on = document.createElement('canvas'), k = 160 / Math.max(w, h); on.width = Math.round(w * k); on.height = Math.round(h * k);
        on.getContext('2d').drawImage(bm, 0, 0, on.width, on.height);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(bm, 0, 0); bm.close();
        const data = c2.getImageData(0, 0, w, h).data; cv.width = cv.height = 1;
        try {
          const r = await isciCagir('tespit', { board, img: { data, width: w, height: h, channels: 4 } }, [data.buffer]);
          if (r) { kayit.obs = r; S.boyut = S.boyut || [w, h]; kayit.not = r.ids.length + ' köşe'; }
          else kayit.not = 'tahta yok';
        } catch (e) { kayit.not = 'hata'; }
        kutu.innerHTML = ''; kutu.appendChild(on);
        const t = document.createElement('div'); t.innerHTML = kayit.obs ? `<span class="yes">✓ ${esc(kayit.not)}</span>` : `<span class="warn">✗ ${esc(kayit.not)}</span>`; kutu.appendChild(t);
        S.sonuc = null; $('#kal-sonuc').innerHTML = '';
        durumCiz();
      }
    } finally { S.mesgul = false; durumCiz(); }
  }

  async function kalibre() {
    const kare = Number(String($('[data-k="kare"]').value).replace(',', '.'));
    if (!(kare > 0)) { api.toast('Önce basılı karenin kenarını mm olarak yaz'); $('[data-k="kare"]').focus(); return; }
    S.mesgul = true; durumCiz();
    $('#kal-sonuc').textContent = 'Hesaplanıyor…';
    try {
      const r = await isciCagir('kalibre', { board: { ...TAHTA, squareMm: kare, markerMm: kare * ORAN }, observations: bulunan().map((f) => f.obs), size: S.boyut, meta: { device: 'telefon kamerası', lens: 'ana kamera', focus: 'otomatik odak (kilitlenmedi)' } });
      S.sonuc = r;
      const K = r.cameraMatrix, D = r.distortion, sd = r.intrinsicsStd;
      $('#kal-sonuc').innerHTML = `<div class="${r.screeningPassed ? 'yes' : 'warn'}" style="font-weight:700">${r.screeningPassed ? '✓ Kalibrasyon elemeden geçti' : '✗ Kalibrasyon elemeden geçmedi'}</div>
        ${r.screeningReasons.length ? '<ul style="margin:4px 0;padding-left:18px">' + r.screeningReasons.map((x) => '<li>' + esc(NEDEN[x] || x) + '</li>').join('') + '</ul>' : ''}
        <table>
          <tr><td>Odak uzaklığı fx / fy</td><td>${nf(K[0][0], 1)} / ${nf(K[1][1], 1)} px <span class="muted">± ${nf(sd.fx, 1)} / ${nf(sd.fy, 1)}</span></td></tr>
          <tr><td>Görüntü merkezi cx / cy</td><td>${nf(K[0][2], 1)} / ${nf(K[1][2], 1)} px <span class="muted">± ${nf(sd.cx, 1)} / ${nf(sd.cy, 1)}</span></td></tr>
          <tr><td>Bozulma k1 k2 k3</td><td>${nf(D[0], 4)} · ${nf(D[1], 4)} · ${nf(D[4], 4)}</td></tr>
          <tr><td>Teğetsel p1 p2</td><td>${nf(D[2], 5)} · ${nf(D[3], 5)}</td></tr>
          <tr><td>Yeniden izdüşüm hatası</td><td>${nf(r.rmsPx, 3)} px <span class="muted">(en kötü fotoğraf ${nf(Math.max(...r.perViewRmsPx), 3)} px)</span></td></tr>
          <tr><td>Fotoğraf</td><td>${r.views} · ${r.imageSize.join(' × ')} px</td></tr>
        </table>
        <div class="muted" style="margin-top:4px">Odak kilitlenemedi (tarayıcı kamerası): telefonun otomatik odağı odak uzaklığını biraz değiştirebilir. Profil yaklaşık mesafede en doğrudur; ölçüm sertifikası değildir.</div>
        <div class="r" style="padding:6px 0 0"><input data-k="ad" class="grow" maxlength="60" placeholder="Profil adı (ör. Poco X7 Pro ana kamera)"><button data-a="kaydet" class="ok"${r.screeningPassed ? '' : ' disabled'}>💾 Kaydet</button><button data-a="json">⬇ JSON</button></div>`;
    } catch (e) {
      const m = String(e.message || e);
      $('#kal-sonuc').innerHTML = '<span class="err">' + esc(HATA[m] || 'Kalibrasyon yapılamadı: ' + m) + '</span>';
    } finally { S.mesgul = false; durumCiz(); }
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'kapat') kapat();
    else if (a === 'tahta') tahtaIndir();
    else if (a === 'kalibre') kalibre();
    else if (a === 'temizle') { if (S.mesgul) return; S.foto = []; S.boyut = null; S.sonuc = null; $('#kal-liste').innerHTML = ''; $('#kal-sonuc').innerHTML = ''; durumCiz(); }
    else if (a === 'kaydet' && S.sonuc) {
      try { profilKaydet($('[data-k="ad"]').value.trim() || 'Kamera ' + S.sonuc.imageSize.join('×'), S.sonuc); api.toast('Profil kaydedildi: fotoğraftan ölçüde kullanılacak'); profilCiz(); }
      catch (x) { api.toast(String(x.message || x)); }
    } else if (a === 'json' && S.sonuc) api.saveBlob(new Blob([JSON.stringify(S.sonuc, null, 2)], { type: 'application/json' }), 'kamera-kalibrasyonu.json');
    else if (a === 'sil') { profilSil(b.dataset.id); profilCiz(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.k === 'foto') { const l = [...(e.target.files || [])]; e.target.value = ''; if (l.length) fotoEkle(l); }
  });
  profilCiz(); durumCiz();
}
