// Bölüm erişimi. Bölüm sayfası şöyle yükler:  <script type="module" src="./hesap/guard.js?b=tekstil"></script>
// PAYWALL kapalıyken hiçbir şey yapmaz (her şey açık). Açıkken:
//  - bölümde ücretli paket ya da deneme süresi varsa her şey açık ("tam");
//  - yoksa bölüm ÜCRETSİZ SÜRÜMDE açılır: temel çizim ve hesaplar çalışır; AI, dışa aktarma, 3'ten fazla proje ve ileri
//    analiz sekmeleri paket ister (kurallar hesap/yetki.js). Projeler hiçbir durumda silinmez, proje yedeği hep alınır.
// Uygulama kodu kuralı window.__cizimYetki üzerinden sorar; nesne yoksa (kilit kapalı) her şey serbesttir.
import { PAYWALL } from './config.js';
import { UCRETLI_SEKMELER, OZELLIK_ADI, UCRETSIZ_PROJE, indirmeKarari, projeIzni, pdfDamgala } from './yetki.js';

const bolum = new URL(import.meta.url).searchParams.get('b');
const HOME = new URL('./', import.meta.url).href;
const DAY = 864e5;
const paketAdresi = () => HOME + '?bolum=' + encodeURIComponent(bolum) + '&geri=' + encodeURIComponent(location.href);

if (PAYWALL && bolum) kur();

function kur() {
  let durum = 'bekliyor', hazir;
  const sonuc = new Promise((r) => { hazir = r; });
  const ayarla = (d) => {
    durum = d;
    document.documentElement.classList.toggle('ca-ucretsiz', d === 'ucretsiz');
    hazir(d);
  };
  const Y = {
    get durum() { return durum; },
    bekle: () => sonuc,
    ucretsiz: () => durum === 'ucretsiz',
    // ozellik: 'ai' | 'sekme' (bilgi: sekme anahtarı) | 'proje' (bilgi: { adet, yeni })
    izin(ozellik, bilgi) {
      if (durum !== 'ucretsiz') return true;   // tam erişim ya da henüz bilinmiyor (kısa süre; kayıtlı erişim yoksa)
      if (ozellik === 'ai') return false;
      if (ozellik === 'sekme') return !UCRETLI_SEKMELER.includes(bilgi);
      if (ozellik === 'proje') return projeIzni(+(bilgi && bilgi.adet) || 0, !!(bilgi && bilgi.yeni));
      return true;
    },
    ozellikAdi: (o) => OZELLIK_ADI[o] || 'Bu özellik',
    sekmeKarti(sekme) {
      return `<div class="ca-kilit" style="flex:1 0 100%;padding:14px;border:1px solid #2a6f9e;border-radius:12px;background:#0f2436;color:#e6ecf5;font:14px/1.45 system-ui,sans-serif">` +
        `<div style="font-weight:700;font-size:15px;margin-bottom:6px">🔒 ${esc(Y.ozellikAdi(sekme))} ücretli paketlerde</div>` +
        `<div style="opacity:.9">Ücretsiz sürümde çizim, ölçü, temel dayanım, ağırlık, maliyet ve üretilebilirlik kontrolleri açık. Bu sekme bir paketle ya da deneme süresinde açılır.</div>` +
        `<button type="button" data-ca-paket="1" style="margin-top:10px;width:100%;padding:11px;border:0;border-radius:10px;background:#1f8b4c;color:#fff;font:600 15px system-ui,sans-serif">Paketleri gör</button></div>`;
    },
    yukselt: (ozellik) => pencere(ozellik),
    paketler: () => { location.href = paketAdresi(); },
  };
  Object.defineProperty(window, '__cizimYetki', { value: Y, configurable: false, writable: false });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-ca-paket]')) { e.preventDefault(); Y.paketler(); } });
  indirmeKilidi(Y);
  yazdirmaIsareti();
  denetle(ayarla).then(() => rozet(durum));
}

async function denetle(ayarla) {
  const S = await import('./session.js');
  if (S.allowedOffline(bolum)) {
    ayarla('tam');
    const c = S.cachedAccess();
    if (navigator.onLine !== false && Date.now() - (c.checkedAt || 0) > 6 * 3600e3) {
      // arka planda tazele; abonelik / deneme bittiyse ücretsiz sürüme geç (sayfa yeniden açılmaz, iş kaybolmaz)
      S.fetchAccess().then((a) => { if (!a.sections.includes(bolum)) { ayarla('ucretsiz'); rozet('ucretsiz'); } else rozet('tam'); })
        .catch((e) => { if (e.code === 'auth') { ayarla('ucretsiz'); rozet('ucretsiz'); } });
    }
    return;
  }
  try {
    const a = await S.fetchAccess();
    ayarla(a.sections.includes(bolum) ? 'tam' : 'ucretsiz');
  } catch (e) { ayarla('ucretsiz'); }   // giriş yok ya da internet yok (son 7 günde doğrulanmış erişim de yok)
}

// Sol altta küçük hatırlatma: "Deneme · 9 gün · Abone ol" ya da "Ücretsiz sürüm · Paketler"
function rozet(durum) {
  document.getElementById('hesap-pill')?.remove();
  let metin = '';
  if (durum === 'ucretsiz') metin = 'Ücretsiz sürüm · Paketler';
  else {
    let c = null;
    try { c = JSON.parse(localStorage.getItem('cizim:erisim')); } catch (e) { /* yok */ }
    if (!c || !(c.trialEnd > Date.now()) || (c.until?.[bolum] || 0) > c.trialEnd) return;   // ücretli erişim varsa gösterme
    metin = `Deneme · ${Math.ceil((c.trialEnd - Date.now()) / DAY)} gün · Abone ol`;
  }
  const a = document.createElement('a');
  a.id = 'hesap-pill';
  a.href = paketAdresi();
  a.textContent = metin;
  Object.assign(a.style, {
    position: 'fixed', left: '8px', bottom: 'calc(8px + env(safe-area-inset-bottom))', zIndex: 9999,
    padding: '5px 10px', borderRadius: '999px', font: '600 12px/1.2 system-ui, sans-serif',
    background: durum === 'ucretsiz' ? '#7a4b0f' : '#1f5f8b', color: '#fff', textDecoration: 'none', boxShadow: '0 2px 8px #0004', opacity: '.92',
  });
  // yeni arayüzde alt gezinme çubuğunun üstüne binmesin: üst çubuğun hemen altında, modelin üzerinde durur
  const ust = document.getElementById('top');
  if (ust && document.getElementById('nav')) { a.style.top = Math.round(ust.getBoundingClientRect().bottom + 6) + 'px'; a.style.bottom = 'auto'; }
  document.body.appendChild(a);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Paket penceresi: neden kilitli, ücretsizde neler açık, "Paketleri gör"
function pencere(ozellik) {
  document.getElementById('ca-paket')?.remove();
  const d = document.createElement('div');
  d.id = 'ca-paket';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#000a;display:flex;align-items:flex-end;justify-content:center;font:15px/1.45 system-ui,sans-serif';
  const ad = ozellik === 'proje' ? `${UCRETSIZ_PROJE}'ten fazla proje` : (OZELLIK_ADI[ozellik] || 'Bu özellik');
  d.innerHTML = `<div style="background:#13202f;color:#e6ecf5;width:min(520px,100%);border-radius:16px 16px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px #0008">` +
    `<div style="font-weight:700;font-size:17px;margin-bottom:8px">🔒 ${esc(ad)} ücretli paketlerde</div>` +
    (ozellik === 'proje' ? `<div style="margin-bottom:8px">Ücretsiz sürümde ${UCRETSIZ_PROJE} proje kaydedilir. Kayıtlı projelerin silinmez; açıp düzenlemeye devam edebilirsin.</div>` : '') +
    `<div style="opacity:.9;margin-bottom:6px"><b>Ücretsiz sürümde açık:</b> çizim ve modelleme, ölçü, temel dayanım, ağırlık, maliyet, üretilebilirlik kontrolü, ${UCRETSIZ_PROJE} proje, işaretli PDF / resim çıktısı, proje yedeği.</div>` +
    `<div style="opacity:.9;margin-bottom:14px"><b>Paketle:</b> AI Mühendis, bütün dosya çıktıları (STEP, DXF, STL, G-kodu…), sınırsız proje, sonlu elemanlar analizi, CNC, mekatronik.</div>` +
    `<div style="display:flex;gap:8px"><button type="button" data-k="kapat" style="flex:1;padding:12px;border:0;border-radius:10px;background:#2b3a4d;color:#fff;font:600 15px system-ui,sans-serif">Kapat</button>` +
    `<button type="button" data-ca-paket="1" style="flex:2;padding:12px;border:0;border-radius:10px;background:#1f8b4c;color:#fff;font:600 15px system-ui,sans-serif">Paketleri gör</button></div></div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-k="kapat"]')) d.remove(); });
  document.body.appendChild(d);
}

// ---------- Dışa aktarma ----------
// Uygulamadaki bütün dosya çıktıları <a download> ile verilir (Android'de mobil/kopru.js bunu paylaşım ekranına çevirir).
// Ücretsizde: proje yedeği serbest; PDF ve resim işaretlenip verilir; diğer dosyalar paket penceresi açar.
function indirmeKilidi(Y) {
  const bloblar = new Map();
  const olustur = URL.createObjectURL;
  URL.createObjectURL = function (o) {
    const u = olustur.call(URL, o);
    if (o instanceof Blob) { bloblar.set(u, o); setTimeout(() => bloblar.delete(u), 120000); }
    return u;
  };
  const tikla = HTMLAnchorElement.prototype.click;
  const ver = (blob, ad, href) => {
    const a = document.createElement('a');
    a.href = blob ? olustur.call(URL, blob) : href;
    a.download = ad;
    a.__caGecti = true;
    document.body.appendChild(a);
    tikla.call(a);
    a.remove();
    if (blob) setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  HTMLAnchorElement.prototype.click = function () {
    if (this.__caGecti || !this.hasAttribute('download') || Y.durum === 'tam') return tikla.call(this);
    const ad = this.getAttribute('download') || 'dosya', href = this.href;
    const blob = bloblar.get(href) || null;
    if (Y.durum === 'ucretsiz' && indirmeKarari(ad) === 'serbest') return tikla.call(this);
    (async () => {
      const d = await Y.bekle();
      const karar = d === 'tam' ? 'serbest' : indirmeKarari(ad);
      if (karar === 'kapali') { Y.yukselt('indir'); return; }
      let b = blob;
      if (!b) { try { b = await (await fetch(href)).blob(); } catch (e) { b = null; } }
      if (karar === 'serbest') { ver(b, ad, href); return; }
      const isaretli = b ? await isaretle(b, ad) : null;
      if (!isaretli) { Y.yukselt('indir'); return; }
      ver(isaretli, ad);
    })();
  };
}

async function isaretle(blob, ad) {
  try {
    if (/\.pdf$/i.test(ad)) {
      const out = pdfDamgala(new Uint8Array(await blob.arrayBuffer()));
      return out ? new Blob([out], { type: 'application/pdf' }) : null;
    }
    const jpg = /\.jpe?g$/i.test(ad);
    const bm = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bm.width; c.height = bm.height;
    const g = c.getContext('2d');
    if (jpg) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(bm, 0, 0);
    const yazi = 'Çizim Atölyesi · Ücretsiz sürüm';
    const kosegen = Math.hypot(c.width, c.height);
    const fs = Math.max(12, Math.min(160, kosegen * 0.7 / (yazi.length * 0.58)));
    g.save();
    g.translate(c.width / 2, c.height / 2);
    g.rotate(-Math.atan2(c.height, c.width));
    g.font = `700 ${fs}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(1, fs / 28);
    g.strokeStyle = 'rgba(90,100,120,.55)';
    g.fillStyle = 'rgba(140,150,170,.18)';
    g.fillText(yazi, 0, 0); g.strokeText(yazi, 0, 0);
    g.restore();
    const kf = Math.max(10, Math.round(Math.min(c.width, c.height) / 45));
    g.font = `${kf}px system-ui, sans-serif`;
    g.fillStyle = 'rgba(60,70,85,.85)';
    g.textAlign = 'left'; g.textBaseline = 'bottom';
    g.fillText('Bu çıktı Çizim Atölyesi ücretsiz sürümüyle oluşturuldu.', kf, c.height - kf / 2);
    return await new Promise((r) => c.toBlob(r, jpg ? 'image/jpeg' : 'image/png', 0.92));
  } catch (e) {
    return null;
  }
}

// Yazdırma (tekstil föyü vb.): ücretsizde her sayfada aynı işaret
function yazdirmaIsareti() {
  const s = document.createElement('style');
  s.textContent = '@media print{html.ca-ucretsiz body::after{content:"Çizim Atölyesi · Ücretsiz sürüm";position:fixed;left:50%;top:50%;' +
    'transform:translate(-50%,-50%) rotate(-35deg);font:700 56px system-ui,sans-serif;color:rgba(120,130,150,.28);white-space:nowrap;z-index:2147483647;pointer-events:none}}';
  document.head.appendChild(s);
}
