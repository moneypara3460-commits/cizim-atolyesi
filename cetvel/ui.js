// Telefon cetveli penceresi: 📐 Açı / su terazisi (eğim sensörü), 📏 ekran cetveli (kartla ayarlanır),
// 📷 fotoğraftan ölçü (kart / A4 / bilinen uzunluk referansıyla). Ölçü seçili parçaya aktarılabilir.
// 〰 titreşim (rezonans avcısı) ve 🎤 tırlama sekmeleri olcum-ui.js'te.
// api: { toast(m), alanlar() → { ad, liste: [{ ad, key, deger }] } | null, aktar(key, mm) → bool, aciAktar(eksen, deg) → bool, modelFrekanslari()? → [Hz] }
import * as C from './hesap.js?v=20261210b';
import { createOlcumUI } from './olcum-ui.js?v=20261211e';
import { eslesenProfil, noktaDuzelt } from '../scan/kamera-profil.js?v=20261217b';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace('-0,0', '0,0');
const KAYIT = 'cizim:cetvel';
const ayarOku = () => { try { const j = JSON.parse(localStorage.getItem(KAYIT) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } };
const ayarYaz = (a) => { try { localStorage.setItem(KAYIT, JSON.stringify(a)); } catch (e) { /* */ } };
// eğim yönü: "Sol taraf 3,0° aşağıda" (işaretli sayı yerine)
const yonYazi = (v, arti, eksi) => (Math.abs(v) < 0.05 ? (arti === 'Sağ' ? 'Sağ–sol' : 'Ön–arka') + ' düz' : (v > 0 ? arti : eksi) + ' taraf ' + f1(Math.abs(v)) + '° aşağıda');
const HEDEF_AD = { 0: 'yatay', 45: '45° gönye', 90: 'dik (90°)' };

// pencere kapanıp açılınca kalan durum (son ölçü, fotoğraf noktaları)
const durum = { sekme: 'aci', kenar: 'uzun', sifir: null, don: null, son: null, foto: null, ref: 'kart', refMm: 100, noktalar: [] };

export function openCetvel(api) {
  document.getElementById('ctv')?.remove();
  if (!document.getElementById('ctv-css')) {
    const st = document.createElement('style'); st.id = 'ctv-css';
    st.textContent = `#ctv{position:fixed;inset:0;z-index:58;background:#0b1220;color:#e5e7eb;display:flex;flex-direction:column;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;touch-action:manipulation}
@media (min-width:1000px){#ctv{left:auto;width:520px;border-left:1px solid #334155;box-shadow:-10px 0 40px #000a}}
#ctv .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:calc(10px + env(safe-area-inset-top));border-bottom:1px solid #1e293b}#ctv .hd b{flex:1;font-size:17px}
#ctv button{font:inherit;color:#fff;background:#1e293b;border:0;border-radius:9px;padding:9px 12px;font-weight:600;cursor:pointer;width:auto;min-width:0;min-height:0;height:auto;margin:0;flex:none}
#ctv button.on{background:#2563eb}#ctv button.ok{background:#16a34a}#ctv button.yil{background:#172036}
#ctv .sk{display:flex;gap:6px;padding:8px 12px;border-bottom:1px solid #1e293b;overflow-x:auto;scrollbar-width:none}#ctv .sk button{flex:1 0 auto;white-space:nowrap}
#ctv .ic{flex:1;overflow:auto;padding:10px 12px calc(16px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch;position:relative}
#ctv .buyuk{font-size:64px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;line-height:1.1;margin:6px 0}
#ctv .dr{text-align:center;font-weight:700;padding:8px;border-radius:10px;margin:6px 0}#ctv .dr.iyi{background:#14532d;color:#bbf7d0}#ctv .dr.orta{background:#1e293b}
#ctv .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}#ctv .muted{color:#94a3b8;font-size:12.5px}
#ctv .kab{position:relative;width:220px;height:220px;margin:10px auto;border-radius:50%;border:2px solid #475569;background:radial-gradient(circle,#13203a 0 30%,#0f172a 31%)}
#ctv .kab:before,#ctv .kab:after{content:'';position:absolute;background:#334155}#ctv .kab:before{left:50%;top:0;bottom:0;width:1px}#ctv .kab:after{top:50%;left:0;right:0;height:1px}
#ctv .kab i{position:absolute;left:50%;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;background:#a3e635;box-shadow:0 0 12px #a3e63599;transition:transform .08s linear}
#ctv .kab.iyi{border-color:#22c55e}
#ctv .kart{background:#111a2e;border:1px solid #334155;border-radius:14px;padding:12px;margin:10px 0}
#ctv input[type=number]{font:inherit;font-size:16px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:8px;width:100px}
#ctv select{font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:9px}
#ctv canvas{display:block;touch-action:none}
#ctv .kal{border:2px solid #f59e0b;border-radius:3.4%/5.4%;margin:14px auto;position:relative}
#ctv .sonuc{font-size:26px;font-weight:800;text-align:center;margin:8px 0;font-variant-numeric:tabular-nums}
#ctv .aktar button{margin:3px 0}`;
    document.head.appendChild(st);
  }
  // klavye komutu / kısayolla belirli sekmede açılabilir (ör. TİTREŞİM, TIRLAMA)
  if (['aci', 'cetvel', 'foto', 'titresim', 'tirlama'].includes(api.sekme)) durum.sekme = api.sekme;
  const ayar = ayarOku();
  const root = document.createElement('div');
  root.id = 'ctv';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Telefon cetveli');
  root.innerHTML = `<div class="hd"><b>📐 Telefon cetveli</b><button data-a="kapat" aria-label="Kapat">✕</button></div>
<div class="sk"><button data-a="sekme" data-v="aci">📐 Açı / Terazi</button><button data-a="sekme" data-v="cetvel">📏 Cetvel</button><button data-a="sekme" data-v="foto">📷 Fotoğraftan</button><button data-a="sekme" data-v="titresim">〰 Titreşim</button><button data-a="sekme" data-v="tirlama">🎤 Tırlama</button></div>
<div class="ic" id="ctv-ic"></div>`;
  document.body.appendChild(root);
  const ic = root.querySelector('#ctv-ic');
  const olc = createOlcumUI({ api, ic: () => ic, yenile: () => ciz() });

  // ---------------- sensör ----------------
  let g = null, sonlar = [], sensorVar = false, sensorYok = false, izinIstendi = false, dinliyor = false, cizBekle = false, kalAdim = null, bekleZaman = null;
  const yon = (e) => {
    if (e.beta == null || e.gamma == null) return;
    sensorVar = true;
    g = C.yumusat(g, C.yercekimi(e.beta, e.gamma), 0.2);
    if (!cizBekle) { cizBekle = true; requestAnimationFrame(() => { cizBekle = false; if (durum.sekme === 'aci') aciGuncelle(); }); }
  };
  const sensorBaslat = () => {
    if (dinliyor) return;
    dinliyor = true;
    window.addEventListener('deviceorientation', yon);
    clearTimeout(bekleZaman);
    bekleZaman = setTimeout(() => { if (!sensorVar) { sensorYok = true; if (durum.sekme === 'aci') ciz(); } }, 2500);
  };
  const izinGerek = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

  function kapat() {
    olc.kapat();
    window.removeEventListener('deviceorientation', yon);
    clearTimeout(bekleZaman);
    root.remove();
  }

  // ---------------- çizime aktar ----------------
  function aktarKarti(tur, deger) {
    const a = api.alanlar ? api.alanlar() : null;
    if (!a) return `<div class="kart aktar"><b>Çizime aktar</b><div class="muted">Ölçüyü bir parçaya vermek için önce çizimde parçayı seç, sonra bu pencereyi yeniden aç; son ölçü burada bekler.</div></div>`;
    if (tur === 'aci') return `<div class="kart aktar"><b>Çizime aktar: ${esc(a.ad)}</b><div class="muted">Parçayı bu açıyla döndür (${f1(deger)}°):</div>
<div class="r">${['x', 'y', 'z'].map((e) => `<button data-a="aci-aktar" data-v="${e}">${e.toUpperCase()} ekseninde ${f1(deger)}°</button>`).join('')}</div></div>`;
    const liste = a.liste.length ? a.liste.map((x) => `<button data-a="mm-aktar" data-v="${esc(x.key)}">${esc(x.ad)} (${esc(x.deger)}) → ${f1(deger).replace(',0', '')} mm</button>`).join('<br>') : '<div class="muted">Bu parçanın ölçü alanı yok.</div>';
    return `<div class="kart aktar"><b>Çizime aktar: ${esc(a.ad)}</b><div class="muted">Ölçüyü hangi alana yazayım?</div>${liste}</div>`;
  }

  // ---------------- 📐 açı / terazi ----------------
  function aciHtml() {
    sensorBaslat();
    // bazı tarayıcılar (iPhone) sensörü izin almadan vermez: değer gelmezse izin düğmesi
    if (!sensorVar && sensorYok && izinGerek && !izinIstendi) return `<div class="kart"><b>Eğim sensörü izni</b><p>Telefonun eğim sensörünü kullanmak için izin ver.</p><button class="ok" data-a="izin">Sensörü aç</button></div>`;
    if (!sensorVar) return sensorYok
      ? `<div class="kart" id="ctv-yok"><b>Eğim sensörü okunamadı</b><div class="muted">Bu cihaz eğim bilgisi vermiyor (bilgisayarda olmaz). Açı ölçer ve su terazisi için telefonda aç; Cetvel ve Fotoğraftan sekmeleri burada da çalışır.</div></div>`
      : `<div class="kart" id="ctv-yok"><b>Sensör bekleniyor…</b></div>`;
    return `<div id="ctv-aci"></div>
<div class="muted" style="margin-top:10px">Açı ölçerken yüzeye dayanan kenar:</div>
<div class="r"><button style="flex:1" data-a="kenar" data-v="uzun" class="${durum.kenar === 'uzun' ? 'on' : 'yil'}">▭ Uzun kenar</button><button style="flex:1" data-a="kenar" data-v="kisa" class="${durum.kenar === 'kisa' ? 'on' : 'yil'}">▯ Kısa kenar</button></div>
<div class="r"><button data-a="sifir">${durum.sifir !== null ? 'Sıfırı kaldır' : 'Sıfırla (iki yüzey arası açı)'}</button><button data-a="dondur">${durum.don ? 'Devam et' : '⏸ Dondur'}</button><button data-a="kal">Kalibre et</button></div>
<div id="ctv-kal"></div><div id="ctv-akt"></div>
<div class="muted">Masaya düz koyunca su terazisi, kenarı üstünde tutunca açı ölçer olur. Telefon sensörleri birkaç onda bir derece şaşabilir; ilk kullanımda "Kalibre et". Kılıf ve kamera çıkıntısı ölçüyü bozar: düz kenarı daya. Ölçüyü parçaya aktarmak için ⏸ Dondur.</div>`;
  }

  function okuma() {
    if (!g) return null;
    const m = C.mod(g);
    if (m === 'duz') return { mod: 'duz', ...C.duzOlcum(g, ayar.kalDuz || { x: 0, y: 0 }) };
    const kal = (ayar.kalKenar || {})[durum.kenar] || 0;
    return { mod: 'kenar', ...C.kenarOlcum(g, { kenar: durum.kenar, kal, sifir: durum.sifir }) };
  }

  function aciGuncelle() {
    const kutu = ic.querySelector('#ctv-aci');
    if (!kutu) { ciz(); return; }
    const o = durum.don || okuma();
    if (!o) return;
    if (!durum.don) { sonlar.push(o.mod === 'duz' ? o.toplam : o.aci); if (sonlar.length > 15) sonlar.shift(); }
    const sabit = !!durum.don || C.sabitMi(sonlar);
    if (!durum.don) durum.son = o;
    let h;
    if (o.mod === 'duz') {
      const b = 92;
      h = `<div class="kab${o.terazi ? ' iyi' : ''}"><i style="transform:translate(${(o.kabarcik.x * b).toFixed(1)}px,${(o.kabarcik.y * b).toFixed(1)}px)"></i></div>
<div class="buyuk">${f1(o.toplam)}°</div>
<div class="dr ${o.terazi ? 'iyi' : 'orta'}">${o.terazi ? '✓ Terazide' : 'Su terazisi · eğim ' + f1(o.toplam) + '°'}${sabit ? ' · sabit' : ''}</div>
<div class="muted" style="text-align:center">${yonYazi(o.egimX, 'Sağ', 'Sol')} · ${yonYazi(o.egimY, 'Üst', 'Alt')}</div>`;
    } else {
      const ad = HEDEF_AD[o.hedef];
      h = `<div class="buyuk">${f1(o.aci)}°</div>
<div class="dr ${o.gonye ? 'iyi' : 'orta'}">${o.gonye ? '✓ ' + ad.charAt(0).toUpperCase() + ad.slice(1) + ' · sapma ' + f1(o.sapma) + '°' : 'En yakın: ' + ad + ' · sapma ' + f1(o.sapma) + '°'}${sabit ? ' · sabit' : ''}</div>
<div class="muted" style="text-align:center">${durum.sifir !== null ? 'Sıfırlanan yüzeye göre açı' : (durum.kenar === 'uzun' ? 'Uzun' : 'Kısa') + ' kenarın yatayla açısı'} · gönye kabulü ±${f1(C.GONYE_TOL)}°</div>`;
    }
    kutu.innerHTML = h + (durum.don ? '<div class="muted" style="text-align:center">⏸ Donduruldu</div>' : '');
    const akt = ic.querySelector('#ctv-akt');
    if (akt && durum.don && !akt.dataset.dolu) { akt.innerHTML = aktarKarti('aci', durum.don.mod === 'duz' ? durum.don.toplam : durum.don.aci); akt.dataset.dolu = '1'; }
    if (akt && !durum.don && akt.dataset.dolu) { akt.innerHTML = ''; delete akt.dataset.dolu; }
  }

  function kalHtml() {
    if (!kalAdim) return '';
    const kenarda = kalAdim.mod === 'kenar';
    const ilk = kalAdim.o1 == null;
    return `<div class="kart"><b>Kalibrasyon ${ilk ? '1/2' : '2/2'}</b><p>${ilk
      ? (kenarda ? 'Telefonun ' + (durum.kenar === 'uzun' ? 'uzun' : 'kısa') + ' kenarını düz bir yüzeye daya, yerini işaretle. Sabitlenince "Oku"ya bas.' : 'Telefonu düz bir yüzeye koy, yerini işaretle. Sabitlenince "Oku"ya bas.')
      : (kenarda ? 'Telefonu aynı yere uçları yer değiştirecek şekilde ters çevirerek daya (ekran öbür tarafa baksın). Sabitlenince "Oku".' : 'Telefonu aynı yerde masada yarım tur (180°) döndür. Sabitlenince "Oku".')}</p>
<div class="r"><button class="ok" data-a="kal-oku">Oku</button><button data-a="kal-iptal">Vazgeç</button>${ayar.kalDuz || ayar.kalKenar ? '<button data-a="kal-sil">Kalibrasyonu sil</button>' : ''}</div></div>`;
  }

  function kalOku() {
    if (!g) return;
    if (!C.sabitMi(sonlar)) { api.toast('Telefon sabit dursun, biraz bekle'); return; }
    const m = C.mod(g);
    if (m !== kalAdim.mod) { api.toast(kalAdim.mod === 'duz' ? 'Telefonu düz yüzeye koy' : 'Telefonu kenarı üstünde tut'); return; }
    const ham = m === 'duz' ? C.duzOlcum(g) : C.kenarOlcum(g, { kenar: durum.kenar });
    const v = m === 'duz' ? [ham.egimX, ham.egimY] : [ham.egim];
    if (kalAdim.o1 == null) { kalAdim.o1 = v; ciz(); return; }
    if (m === 'duz') {
      const e = { x: C.kalibre(kalAdim.o1[0], v[0]), y: C.kalibre(kalAdim.o1[1], v[1]) };
      if (Math.hypot(e.x, e.y) > 5) { api.toast('Fark çok büyük: telefon iki okumada aynı yerde değildi; yeniden dene'); kalAdim = null; ciz(); return; }
      ayar.kalDuz = e;
    } else {
      const e = C.kalibre(kalAdim.o1[0], v[0]);
      if (Math.abs(e) > 5) { api.toast('Fark çok büyük: telefon iki okumada aynı yere dayanmadı; yeniden dene'); kalAdim = null; ciz(); return; }
      ayar.kalKenar = { ...(ayar.kalKenar || {}), [durum.kenar]: e };
    }
    ayarYaz(ayar); kalAdim = null; sonlar = []; api.toast('Kalibre edildi'); ciz();
  }

  // ---------------- 📏 ekran cetveli ----------------
  let cet = { kalib: !C.pxMmGecerli(ayar.pxMm), gen: null, isaret: null };
  function cetvelHtml() {
    if (cet.kalib) {
      const genMax = Math.min(ic.clientWidth || 360, 560) - 24;
      if (!cet.gen) cet.gen = Math.min(genMax, C.pxMmGecerli(ayar.pxMm) ? ayar.pxMm * C.REFERANS.kart.uzun : 340);
      return `<div class="kart"><b>Cetveli ayarla (bir kez)</b><div class="muted">Her telefonun ekranı farklıdır. Banka ya da kimlik kartını (standart boy, 85,6 × 54 mm) turuncu çerçevenin üstüne koy; düğmelerle çerçeveyi kartın kenarlarına tam oturt.</div></div>
<div class="kal" id="ctv-kart" style="width:${cet.gen.toFixed(1)}px;height:${(cet.gen * C.REFERANS.kart.kisa / C.REFERANS.kart.uzun).toFixed(1)}px"></div>
<div class="r" style="justify-content:center"><button data-a="gen" data-v="-5">−−</button><button data-a="gen" data-v="-0.5">−</button><button data-a="gen" data-v="0.5">+</button><button data-a="gen" data-v="5">++</button></div>
<div class="r" style="justify-content:center"><button class="ok" data-a="cet-kaydet">Kart tam oturdu, kaydet</button>${C.pxMmGecerli(ayar.pxMm) ? '<button data-a="cet-vazgec">Vazgeç</button>' : ''}</div>`;
    }
    return `<div class="r"><span class="muted">Nesneyi üstteki 0 çizgisine daya, kaydırıcıyı ucuna çek.</span><button data-a="cet-ayar">Ayarı yenile</button></div>
<canvas id="ctv-cet"></canvas><div class="sonuc" id="ctv-cet-o"></div><div id="ctv-akt"></div>
<div class="muted">Ekran boyu kadar ölçer; daha uzun nesne için 📷 Fotoğraftan sekmesini kullan.</div>`;
  }
  function cetvelCiz() {
    const cv = ic.querySelector('#ctv-cet');
    if (!cv) return;
    const pm = ayar.pxMm, dpr = window.devicePixelRatio || 1;
    const W = ic.clientWidth - 24, H = Math.max(200, window.innerHeight - cv.getBoundingClientRect().top - 120);
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 64, H);
    x.strokeStyle = '#0f172a'; x.fillStyle = '#0f172a'; x.font = '600 12px system-ui'; x.lineWidth = 1;
    const ust = 10;
    for (let mm = 0; ust + mm * pm <= H; mm++) {
      const y = Math.round(ust + mm * pm) + 0.5, uz = mm % 10 === 0 ? 30 : mm % 5 === 0 ? 20 : 12;
      x.beginPath(); x.moveTo(0, y); x.lineTo(uz, y); x.stroke();
      if (mm % 10 === 0) x.fillText(String(mm / 10), 34, y + 4);
    }
    x.fillText('cm', 40, H - 6);
    x.strokeStyle = '#ef4444'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, ust); x.lineTo(W, ust); x.stroke();
    if (cet.isaret == null) cet.isaret = Math.min(H - 10, ust + 50 * pm);
    const iy = cet.isaret;
    x.strokeStyle = '#22c55e'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, iy); x.lineTo(W, iy); x.stroke();
    x.fillStyle = '#22c55e'; x.beginPath(); x.arc(W - 22, iy, 14, 0, Math.PI * 2); x.fill();
    const mm = (iy - ust) / pm;
    durum.son = { mod: 'mm', mm, pay: 0.5 };
    ic.querySelector('#ctv-cet-o').textContent = f1(mm) + ' mm';
    const akt = ic.querySelector('#ctv-akt'); if (akt) akt.innerHTML = aktarKarti('mm', Math.round(mm * 2) / 2);
  }
  function cetvelSurukle(cv) {
    const al = (e) => { const r = cv.getBoundingClientRect(); return Math.max(10, Math.min(r.height - 4, e.clientY - r.top)); };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); cet.isaret = al(e); cetvelCiz(); });
    cv.addEventListener('pointermove', (e) => { if (!cv.hasPointerCapture(e.pointerId)) return; cet.isaret = al(e); cetvelCiz(); });
  }

  // ---------------- 📷 fotoğraftan ölçü ----------------
  let gor = null, surukle = -1, buyutec = null;
  const refSayi = () => (durum.ref === 'uzunluk' ? 2 : 4);
  function fotoHtml() {
    const refBtn = (k, ad) => `<button data-a="ref" data-v="${k}" class="${durum.ref === k ? 'on' : 'yil'}">${ad}</button>`;
    return `<div class="kart"><div class="r"><b>Referans:</b>${refBtn('kart', '💳 Kart')}${refBtn('a4', '📄 A4')}${refBtn('uzunluk', '📏 Bilinen uzunluk')}</div>
${durum.ref === 'uzunluk' ? `<div class="r">Referansın boyu <input type="number" id="ctv-refmm" min="1" step="0.1" value="${durum.refMm}"> mm</div>` : ''}
<div class="muted">Ölçülecek şey ile referans (${durum.ref === 'kart' ? 'kart' : durum.ref === 'a4' ? 'A4 kâğıt' : 'cetvel, bilinen parça'}) aynı düzlemde, yan yana olsun. ${durum.ref === 'uzunluk' ? 'Fotoğrafı tam karşıdan çek; eğik fotoğrafta bu yöntem düzeltme yapamaz.' : 'Fotoğraf eğik çekilse de 4 köşe düzeltir.'} Sonuç yaklaşıktır.</div>
${api.kalibrasyon ? '<div class="r"><button data-a="kalib" class="yil">🎯 Kamera kalibrasyonu (lens düzeltmesi)</button></div>' : ''}
<div class="r"><label class="ok" style="background:#16a34a;color:#fff;border-radius:9px;padding:9px 12px;font-weight:600;cursor:pointer">📷 Fotoğraf çek / seç<input type="file" accept="image/*" id="ctv-dosya" hidden></label>${durum.foto ? '<button data-a="foto-temizle">Noktaları sil</button>' : ''}</div></div>
${durum.foto ? `<div class="muted" id="ctv-adim">${adimMetni()}</div><canvas id="ctv-foto"></canvas><div class="sonuc" id="ctv-foto-o"></div><div id="ctv-akt"></div>` : ''}`;
  }
  function adimMetni() {
    const n = durum.noktalar.length, rs = refSayi();
    if (n < rs) return durum.ref === 'uzunluk' ? `Referansın iki ucuna dokun (${n}/2).` : `Referansın 4 köşesine dokun (${n}/4), sıra önemli değil.`;
    if (n < rs + 2) return `Ölçülecek iki noktaya dokun (${n - rs}/2).`;
    return 'Noktaları sürükleyerek düzelt; büyüteç parmağının altını gösterir.';
  }
  // Lens düzeltmesi: fotoğrafın ORİJİNAL boyutuna uyan kalibrasyon profili varsa noktalar bükülmesiz konuma taşınır
  // (ekrandaki işaretler dokunulan yerde kalır; hesap düzeltilmiş noktalarla yapılır)
  function duzNoktalar() {
    const pr = durum.profil, k = durum.fotoK || 1;
    if (!pr) return durum.noktalar;
    return durum.noktalar.map((p) => { const [u, v] = noktaDuzelt(pr.profil, [p[0] / k, p[1] / k]); return [u * k, v * k]; });
  }
  function donusum() {
    const n = duzNoktalar(), rs = refSayi();
    if (n.length < rs) return null;
    if (durum.ref === 'uzunluk') return C.olcekDonusum(n[0], n[1], +durum.refMm);
    const d = C.referansDonusum(n.slice(0, 4), C.REFERANS[durum.ref]);
    return d.H ? { donustur: (p) => C.uygula(d.H, p), koseler: d.koseler } : d;
  }
  function fotoCiz() {
    const cv = ic.querySelector('#ctv-foto');
    if (!cv || !durum.foto) return;
    const img = durum.foto, dpr = window.devicePixelRatio || 1;
    const W = ic.clientWidth - 24, Hm = Math.max(260, window.innerHeight * 0.62);
    const s = Math.min(W / img.width, Hm / img.height);
    const w = img.width * s, h = img.height * s;
    gor = { s };
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.dataset.olcek = String(s);
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.drawImage(img, 0, 0, w, h);
    const n = durum.noktalar, rs = refSayi();
    const P = (p) => [p[0] * s, p[1] * s];
    // referans
    x.lineWidth = 2; x.strokeStyle = '#f59e0b';
    const d = donusum();
    if (rs === 4 && n.length >= 4) { const k = d && d.koseler ? d.koseler : n.slice(0, 4); x.beginPath(); k.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke(); }
    if (rs === 2 && n.length >= 2) { x.beginPath(); x.moveTo(...P(n[0])); x.lineTo(...P(n[1])); x.stroke(); }
    if (n.length >= rs + 2) { x.strokeStyle = '#22c55e'; x.beginPath(); x.moveTo(...P(n[rs])); x.lineTo(...P(n[rs + 1])); x.stroke(); }
    n.forEach((p, i) => {
      const [a, b] = P(p);
      x.fillStyle = i < rs ? '#f59e0b' : '#22c55e'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
      x.beginPath(); x.arc(a, b, 7, 0, Math.PI * 2); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(a - 3, b); x.lineTo(a + 3, b); x.moveTo(a, b - 3); x.lineTo(a, b + 3); x.stroke();
    });
    // büyüteç (nokta sürüklenirken parmağın altı görünsün)
    if (buyutec) {
      const r = 58, z = 3, [bx, by] = buyutec, cx = bx * s < w / 2 ? w - r - 8 : r + 8, cy = r + 8;
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
      const kaynak = r / (z * s);
      x.drawImage(img, bx - kaynak, by - kaynak, kaynak * 2, kaynak * 2, cx - r, cy - r, r * 2, r * 2);
      x.restore(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = '#ef4444'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 10, cy); x.lineTo(cx + 10, cy); x.moveTo(cx, cy - 10); x.lineTo(cx, cy + 10); x.stroke();
    }
    // sonuç
    const o = ic.querySelector('#ctv-foto-o'), akt = ic.querySelector('#ctv-akt');
    if (d && d.hata) { o.innerHTML = `<span style="font-size:15px;color:#fca5a5">${esc(d.hata)}</span>`; if (akt) akt.innerHTML = ''; return; }
    if (d && n.length >= rs + 2) {
      // dokunma hatası: ekranda ~3 px → görüntü pikseline çevrilir
      const nd = duzNoktalar(), r = C.olc(d.donustur, nd[rs], nd[rs + 1], 3 / s);
      durum.son = { mod: 'mm', mm: r.mm, pay: r.pay };
      o.textContent = C.olcuYazi(r.mm, r.pay);
      const ln = document.createElement('div'); ln.className = 'muted'; ln.style.fontSize = '12px';
      ln.textContent = durum.profil ? '🎯 Lens bozulması düzeltildi: ' + durum.profil.ad : 'Lens bozulması düzeltilmedi (bu fotoğraf boyutu için kamera kalibrasyonu profili yok).';
      o.appendChild(ln);
      if (akt && surukle < 0) akt.innerHTML = aktarKarti('mm', Math.round(r.mm * 10) / 10);
    } else { o.textContent = ''; if (akt) akt.innerHTML = ''; }
  }
  function fotoOlaylar(cv) {
    const al = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / gor.s, (e.clientY - r.top) / gor.s]; };
    cv.addEventListener('pointerdown', (e) => {
      const p = al(e), n = durum.noktalar;
      let en = -1, ed = 26 / gor.s;
      n.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < ed) { ed = d; en = i; } });
      if (en < 0) {
        if (n.length >= refSayi() + 2) return;
        n.push(p); en = n.length - 1;
      }
      surukle = en; buyutec = n[en]; cv.setPointerCapture(e.pointerId); fotoCiz();
      const adim = ic.querySelector('#ctv-adim'); if (adim) adim.textContent = adimMetni();
    });
    cv.addEventListener('pointermove', (e) => { if (surukle < 0) return; const p = al(e); p[0] = Math.max(0, Math.min(durum.foto.width, p[0])); p[1] = Math.max(0, Math.min(durum.foto.height, p[1])); durum.noktalar[surukle] = p; buyutec = p; fotoCiz(); });
    const bit = () => { if (surukle < 0) return; surukle = -1; buyutec = null; fotoCiz(); };
    cv.addEventListener('pointerup', bit); cv.addEventListener('pointercancel', bit);
  }
  async function fotoYukle(dosya) {
    if (!dosya || !/^image\//.test(dosya.type)) { api.toast('Bir fotoğraf seç'); return; }
    try {
      const bm = await createImageBitmap(dosya, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(dosya));
      const bw = bm.width, bh = bm.height;
      // bellek: uzun kenar en çok 2400 px
      const k = Math.min(1, 2400 / Math.max(bm.width, bm.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k);
      cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
      bm.close && bm.close();
      durum.foto = cv; durum.fotoK = cv.width / bw; durum.noktalar = []; durum.son = null;
      durum.profil = eslesenProfil(bw, bh);
      ciz();
    } catch (e) { api.toast('Fotoğraf açılamadı'); }
  }

  // ---------------- çizim ve olaylar ----------------
  function ciz() {
    root.querySelectorAll('.sk button').forEach((b) => b.classList.toggle('on', b.dataset.v === durum.sekme));
    if (durum.sekme === 'aci') { ic.innerHTML = aciHtml(); const k = ic.querySelector('#ctv-kal'); if (k) k.innerHTML = kalHtml(); if (ic.querySelector('#ctv-aci')) aciGuncelle(); }
    else if (durum.sekme === 'cetvel') { ic.innerHTML = cetvelHtml(); const cv = ic.querySelector('#ctv-cet'); if (cv) { cetvelSurukle(cv); cetvelCiz(); } }
    else if (durum.sekme === 'titresim' || durum.sekme === 'tirlama') { ic.innerHTML = olc.html(durum.sekme); olc.sonra(durum.sekme, ic); }
    else { ic.innerHTML = fotoHtml(); const cv = ic.querySelector('#ctv-foto'); if (cv) { fotoOlaylar(cv); fotoCiz(); } }
  }

  root.addEventListener('change', (e) => {
    if (olc.input(e.target)) return;
    if (e.target.id === 'ctv-dosya') fotoYukle(e.target.files && e.target.files[0]);
  });
  root.addEventListener('input', (e) => {
    if (olc.input(e.target)) return;
    if (e.target.id === 'ctv-refmm') { durum.refMm = Math.max(0, +e.target.value || 0); fotoCiz(); }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'kapat') { kapat(); return; }
    if (a === 'sekme') { if (olc.olcuyor) { api.toast('Ölçüm sürüyor: önce bitmesini bekle'); return; } durum.sekme = v; kalAdim = null; ciz(); return; }
    if (await olc.act(a, v)) return;
    if (a === 'izin') {
      izinIstendi = true;
      try { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { api.toast('Sensör izni verilmedi'); ciz(); return; } } catch (er) { api.toast('Sensör izni alınamadı'); ciz(); return; }
      sensorYok = false; dinliyor = false; window.removeEventListener('deviceorientation', yon); sensorBaslat(); ciz(); return;
    }
    if (a === 'kenar') { durum.kenar = v; durum.sifir = null; sonlar = []; ciz(); return; }
    if (a === 'sifir') {
      if (durum.sifir !== null) durum.sifir = null;
      else { const o = okuma(); if (!o || o.mod !== 'kenar') { api.toast('Sıfırlamak için telefonu kenarı üstünde ilk yüzeye daya'); return; } durum.sifir = o.egim; }
      sonlar = []; ciz(); return;
    }
    if (a === 'dondur') { durum.don = durum.don ? null : okuma(); ciz(); return; }
    if (a === 'kal') { const o = okuma(); kalAdim = { mod: o ? o.mod : 'duz', o1: null }; durum.don = null; ciz(); return; }
    if (a === 'kal-oku') { kalOku(); return; }
    if (a === 'kal-iptal') { kalAdim = null; ciz(); return; }
    if (a === 'kal-sil') { delete ayar.kalDuz; delete ayar.kalKenar; ayarYaz(ayar); kalAdim = null; api.toast('Kalibrasyon silindi'); ciz(); return; }
    if (a === 'aci-aktar') {
      const o = durum.don; if (!o) return;
      if (api.aciAktar(v, Math.round((o.mod === 'duz' ? o.toplam : o.aci) * 10) / 10)) api.toast('Parça döndürüldü (geri al ile döner)');
      return;
    }
    if (a === 'mm-aktar') {
      const o = durum.son; if (!o || o.mod !== 'mm') return;
      const mm = durum.sekme === 'cetvel' ? Math.round(o.mm * 2) / 2 : Math.round(o.mm * 10) / 10;
      if (api.aktar(v, mm)) { api.toast(f1(mm).replace(',0', '') + ' mm aktarıldı (geri al ile döner)'); const akt = ic.querySelector('#ctv-akt'); if (akt) akt.innerHTML = aktarKarti('mm', mm); }
      return;
    }
    if (a === 'gen') { cet.gen = Math.max(120, cet.gen + +v); const k = ic.querySelector('#ctv-kart'); if (k) { k.style.width = cet.gen.toFixed(1) + 'px'; k.style.height = (cet.gen * C.REFERANS.kart.kisa / C.REFERANS.kart.uzun).toFixed(1) + 'px'; } return; }
    if (a === 'cet-kaydet') {
      const v2 = C.pxMm(cet.gen);
      if (!C.pxMmGecerli(v2)) { api.toast('Bu boy bir telefon ekranı için olağan dışı; kartı yeniden oturt'); return; }
      ayar.pxMm = v2; ayarYaz(ayar); cet = { kalib: false, gen: null, isaret: null }; api.toast('Cetvel ayarlandı'); ciz(); return;
    }
    if (a === 'cet-vazgec') { cet.kalib = false; ciz(); return; }
    if (a === 'cet-ayar') { cet.kalib = true; cet.gen = null; ciz(); return; }
    if (a === 'ref') { durum.ref = v; durum.noktalar = []; durum.son = null; ciz(); return; }
    if (a === 'kalib' && api.kalibrasyon) { api.kalibrasyon(); return; }
    if (a === 'foto-temizle') { durum.noktalar = []; durum.son = null; ciz(); return; }
  });

  ciz();
}
