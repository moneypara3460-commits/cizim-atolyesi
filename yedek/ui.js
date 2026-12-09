// Bulut proje yedeği penceresi: durum, otomatik yedek anahtarı, "Şimdi yedekle", hesaptaki yedekler ve geri yükleme.
// Bütün bölümlerde (makine, tekstil, ayakkabı) ve Hesabım sayfasında aynı pencere açılır.
import * as Y from './yedek.js?v=20261209d';
import * as C from './cekirdek.js?v=20261209d';

const HESAP = new URL('../hesap/', import.meta.url).href;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zaman = (ms) => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const CSS = `#yd{position:fixed;inset:0;z-index:2147483500;background:#000a;display:flex;align-items:flex-end;justify-content:center;font:15px/1.45 system-ui,sans-serif;color:#e6ecf5}
#yd .k{background:#13202f;width:min(560px,100%);max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px #0008}
#yd h3{margin:0 0 6px;font-size:18px;display:flex;align-items:center;gap:8px}#yd h3 span{flex:1}
#yd p{margin:6px 0}#yd .s{opacity:.8;font-size:13px}#yd .uy{color:#ffcf7a}#yd .ok{color:#8fe0a8}
#yd button{font:600 15px system-ui,sans-serif;border:0;border-radius:10px;padding:11px 14px;background:#2b3a4d;color:#fff;cursor:pointer;flex:none;width:auto;min-width:0;margin:0;height:auto}
#yd h3 button{padding:6px 12px;font-size:16px}
#yd button.y{background:#1f8b4c}#yd button:disabled{opacity:.55}
#yd .sat{display:flex;gap:8px;align-items:center;padding:9px 0;border-top:1px solid #ffffff1a}#yd .sat div{flex:1;min-width:0}
#yd .sat b{display:block;font-size:14px}#yd .sat small{opacity:.75}
#yd .kutu{margin:10px 0;padding:12px;border:1px solid #2a6f9e;border-radius:12px;background:#0f2436}
#yd label.an{display:flex;gap:10px;align-items:center;margin:10px 0;font-size:14px}#yd label.an input{width:20px;height:20px}
#yd .row{display:flex;gap:8px;margin-top:10px;padding:0}#yd .row button{flex:1}`;

let acik = null;

// secenek.yuva: pencere açılır açılmaz bu yedeğin önizlemesini başlat (açılıştaki "yedek bulundu" kartından)
export function openYedek(secenek = {}) {
  if (acik) acik.remove();
  if (!document.getElementById('yd-css')) { const st = document.createElement('style'); st.id = 'yd-css'; st.textContent = CSS; document.head.appendChild(st); }
  const d = document.createElement('div');
  d.id = 'yd'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Proje yedeği');
  d.innerHTML = `<div class="k"><h3><span>☁ Proje yedeği</span><button type="button" data-y="kapat" aria-label="Kapat">✕</button></h3>
    <p class="s">Makine, tekstil ve ayakkabı projelerin, son çalışman ve 2B çizimin Google hesabına yedeklenir. Uygulamayı silip yüklediğinde ya da telefon değiştirdiğinde buradan geri yüklersin.</p>
    <div id="yd-govde"><p class="s">Hazırlanıyor…</p></div></div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-y="kapat"]')) kapat(); });
  document.body.appendChild(d);
  acik = d;
  ciz(secenek.yuva);
  return d;
}
function kapat() { if (acik) { acik.remove(); acik = null; } }

async function ciz(onizle) {
  const g = acik && acik.querySelector('#yd-govde');
  if (!g) return;
  let s = null;
  try { s = JSON.parse(localStorage.getItem('cizim:oturum')); } catch (e) { /* yok */ }
  if (!s || !s.refresh_token) {
    g.innerHTML = `<div class="kutu"><b>Giriş yapılmamış</b><p class="s">Yedek, Google hesabına kaydedilir. Önce hesabınla giriş yap.</p><div class="row"><button type="button" class="y" data-y="giris">Hesabım sayfasına git</button></div></div>`;
    g.querySelector('[data-y="giris"]').onclick = () => { location.href = HESAP + '?geri=' + encodeURIComponent(location.href); };
    return;
  }
  const d = Y.durumOku();
  const yerel = await Y.yerelPaket().then(C.icerik).catch(() => null);
  g.innerHTML = `<div class="kutu" id="yd-durum">${durumHtml(d)}</div>
    <p class="s">Bu telefonda: ${yerel ? esc(C.icerikYazi(yerel)) : 'okunamadı'}</p>
    <label class="an"><input type="checkbox" id="yd-oto" ${Y.otomatikAcik() ? 'checked' : ''}> Otomatik yedekle (değişiklik olunca, birkaç dakikada bir ve uygulamadan çıkarken)</label>
    <div class="row"><button type="button" class="y" data-y="yedekle">☁ Şimdi yedekle</button></div>
    <h3 style="margin-top:16px;font-size:16px"><span>Hesabındaki yedekler</span></h3>
    <div id="yd-liste"><p class="s">Yükleniyor…</p></div><div id="yd-onizle"></div>`;
  g.querySelector('#yd-oto').onchange = (e) => { Y.durumYaz({ oto: e.target.checked }); };
  g.querySelector('[data-y="yedekle"]').onclick = (e) => yedekle(e.target);
  await liste();
  if (onizle) onizleme(onizle);
}

function durumHtml(d) {
  let h = d.sonYedek ? `<b class="ok">✓ Son yedek: ${esc(zaman(d.sonYedek))}</b>${d.sonBoyut ? ` <span class="s">(${C.boyutYazi(d.sonBoyut)})</span>` : ''}` : '<b>Bu telefondan henüz yedek alınmadı.</b>';
  if (d.revizyonsuz) h += '<p class="s uy">Projeler büyük olduğu için tekstil / ayakkabı revizyon geçmişi yedeğe alınmadı; projelerin son hali yedekte.</p>';
  if (d.sonHata && (!d.sonYedek || d.sonHataAt > d.sonYedek)) h += `<p class="s uy">Son deneme yapılamadı: ${esc(d.sonHata)}</p>`;
  return h;
}

async function yedekle(b) {
  b.disabled = true; const eski = b.textContent; b.textContent = 'Yedekleniyor…';
  const kutu = acik && acik.querySelector('#yd-durum');
  try {
    const r = await Y.yedekle({ zorla: true });
    if (r.durum === 'bos') { if (kutu) kutu.innerHTML = '<b>Bu telefonda yedeklenecek proje yok.</b><p class="s">Boş yedek, hesabındaki eski yedeğin üstüne yazılmaz.</p>'; }
    else { if (kutu) kutu.innerHTML = durumHtml(Y.durumOku()); await liste(); }
  } catch (e) {
    if (kutu) kutu.innerHTML = durumHtml(Y.durumOku());
  } finally { b.disabled = false; b.textContent = eski; }
}

async function liste() {
  const l = acik && acik.querySelector('#yd-liste');
  if (!l) return;
  try {
    const y = await Y.listele();
    if (!acik) return;
    if (!y.length) { l.innerHTML = '<p class="s">Hesabında henüz yedek yok.</p>'; return; }
    l.innerHTML = y.map((o) => `<div class="sat"><div><b>${esc(o.ad)}</b><small>${o.at ? esc(zaman(o.at)) : ''}${o.boyut ? ' · ' + C.boyutYazi(o.boyut) : ''}</small></div><button type="button" data-yuva="${esc(o.yuva)}">Geri yükle</button></div>`).join('');
    for (const b of l.querySelectorAll('[data-yuva]')) b.onclick = () => onizleme(b.dataset.yuva);
  } catch (e) {
    l.innerHTML = `<p class="s uy">Yedekler alınamadı: ${esc(e.message)}</p><div class="row"><button type="button" data-y="tekrar">Tekrar dene</button></div>`;
    l.querySelector('[data-y="tekrar"]').onclick = () => { l.innerHTML = '<p class="s">Yükleniyor…</p>'; liste(); };
  }
}

async function onizleme(yuva) {
  const o = acik && acik.querySelector('#yd-onizle');
  if (!o) return;
  o.innerHTML = `<div class="kutu"><p class="s">${esc(C.yuvaAdi(yuva))} indiriliyor…</p></div>`;
  o.scrollIntoView({ block: 'nearest' });
  let paket;
  try { paket = await Y.indir(yuva); } catch (e) {
    o.innerHTML = `<div class="kutu"><p class="uy">${esc(e.message)}</p></div>`; return;
  }
  if (!acik) return;
  const ic = C.icerik(paket);
  o.innerHTML = `<div class="kutu"><b>${esc(C.yuvaAdi(yuva))}</b> <span class="s">(${esc(zaman(paket.at))})</span>
    <p>Bu yedekte: <b>${esc(C.icerikYazi(ic))}</b></p>
    <p class="s">Telefondaki projeler silinmez, üstüne yazılmaz. Telefonda olmayanlar eklenir; aynı adlı ama farklı projeler "(yedek)" ekiyle ayrıca eklenir.</p>
    <div class="row"><button type="button" data-y="vazgec">Vazgeç</button><button type="button" class="y" data-y="yukle" ${ic.toplam ? '' : 'disabled'}>Geri yükle</button></div></div>`;
  o.querySelector('[data-y="vazgec"]').onclick = () => { o.innerHTML = ''; };
  o.querySelector('[data-y="yukle"]').onclick = async (e) => {
    const b = e.target; b.disabled = true; b.textContent = 'Geri yükleniyor…';
    try {
      window.__cizimYedekYukleme = true;   // makine bölümünün otomatik kaydı geri gelen son çalışmanın üstüne yazmasın
      const r = await Y.geriYukle(paket);
      o.innerHTML = `<div class="kutu"><b class="ok">✓ Geri yüklendi</b><p>${esc(C.sonucYazi(r))}</p><p class="s">Projelerin görünmesi için sayfa yenileniyor…</p></div>`;
      setTimeout(() => location.reload(), 1800);
    } catch (err) {
      window.__cizimYedekYukleme = false;
      b.disabled = false; b.textContent = 'Geri yükle';
      o.querySelector('.kutu').insertAdjacentHTML('beforeend', `<p class="uy">Geri yüklenemedi: ${esc(err.message)}</p>`);
    }
  };
}
