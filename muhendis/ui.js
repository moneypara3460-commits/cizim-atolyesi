// AI Mühendis paneli: her bölümden açılan sohbet. Telefonda alttan açılan pencere, geniş ekranda sağda yan panel.
// api: { araclar (aracKatmani), parcalar(), parcaAdi(p), modelIzi(), oneriUygula({notes,ops}) → {ok,yazi}, geriAl(),
//        sekmeAc(k), komutCalistir(id), parcaGoster(id), toast(m) }
import { ENDPOINT, bicimle, esc, saklanacak, soruCalistir, konusmaKapat, oneriSatirlari } from './sohbet.js?v=20261204a';
import { aiHata, AG_HATASI } from '../ai-hata.js?v=20261202a';

const PUB_KEY = 'sb_publishable_urzQtn-1lE1-obSXF_ivQg_wZbQMRDr';
const ANAHTAR = 'cizim:muhendis:v1', IZIN = 'cizim:muhendis:baglam';
const ORNEKLER = ['Takıldım, şu an ne yapmalıyım?', 'Bu modelde çakışan parça var mı?', 'Sac açınımı nasıl alınır?', 'Seçili parçayı nasıl üretirim?', 'Modelin ağırlığı ne kadar?', 'Dişli nasıl eklenir?'];
const ARAC_ADI = {
  rehber_ara: '📖 Rehbere baktı', komut_ara: '⌘ Komutlara baktı', ekran_durumu: '👀 Ekrana baktı', proje_ozeti: '🗂 Projeyi okudu',
  parca_bilgisi: '🔍 Parçayı inceledi', montaj_kontrol: '🧩 Montajı kontrol etti', agirlik_hesapla: '⚖ Ağırlığı hesapladı',
  uretilebilirlik: '🏭 Üretilebilirliği kontrol etti', kalip_analizi: '🧪 Kalıp analizi yaptı', parca_dayanim: '💪 Dayanıma baktı',
  arac_ac: '↗ Kısayol hazırladı', parca_goster: '🎯 Parçayı işaretledi', model_duzenleme_oner: '✏ Değişiklik önerdi',
};
const MAX_FOTO = 4;

async function basliklar() {
  let session;
  try { session = await (await import('../hesap/session.js')).validSession(); } catch (_) { /* giriş yok */ }
  if (!session?.access_token) { const e = new Error('AI Mühendis için önce Google ile giriş yap (Menü → Hesap).'); e.giris = true; throw e; }
  return { 'content-type': 'application/json', apikey: PUB_KEY, authorization: 'Bearer ' + session.access_token };
}
function oku() {
  try {
    const j = JSON.parse(localStorage.getItem(ANAHTAR) || '{}');
    return { konusma: Array.isArray(j.konusma) ? j.konusma : [], kartlar: j.kartlar && typeof j.kartlar === 'object' ? j.kartlar : {}, bildirim: Array.isArray(j.bildirim) ? j.bildirim.filter((x) => typeof x === 'string').slice(-5) : [] };
  } catch (e) { return { konusma: [], kartlar: {}, bildirim: [] }; }
}
function yaz(S) {
  const kon = saklanacak(S.konusma), ids = new Set(kon.flatMap((m) => m.content.filter((b) => b.type === 'tool_use').map((b) => b.id)));
  const kartlar = Object.fromEntries(Object.entries(S.kartlar).filter(([k]) => ids.has(k)));
  try { localStorage.setItem(ANAHTAR, JSON.stringify({ konusma: kon, kartlar, bildirim: S.bildirim.slice(-5) })); } catch (e) { /* kota dolu: saklanmaz */ }
}
export const baglamIzni = () => { try { return localStorage.getItem(IZIN) !== '0'; } catch (e) { return true; } };
const izinYaz = (v) => { try { localStorage.setItem(IZIN, v ? '1' : '0'); } catch (e) { /* */ } };

// fotoğraf → en uzun kenarı 1568 px JPEG (yapay zekâ bu boyuttan büyüğünü zaten küçültür)
async function fotoHazirla(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Fotoğraf açılamadı')); i.src = url; });
    const k = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', 0.85);
    return { data: d.split(',')[1], kucuk: c.width > 0 ? d : '' };
  } finally { URL.revokeObjectURL(url); }
}

let acik = null;
export function openMuhendis(api) {
  if (acik) { acik.kapat(); return; }
  if (!document.getElementById('muh-css')) {
    const st = document.createElement('style'); st.id = 'muh-css';
    st.textContent = `#muh{position:fixed;z-index:60;background:#0b1220;color:#e5e7eb;display:flex;flex-direction:column;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 -10px 40px #000a}
@media (max-width:999px){#muh{left:0;right:0;bottom:0;height:min(82vh,820px);border-top:1px solid #334155;border-radius:16px 16px 0 0}}
@media (min-width:1000px){#muh{top:0;right:0;bottom:0;width:440px;border-left:1px solid #334155}}
#muh .hd{display:flex;align-items:center;gap:6px;padding:10px 12px;border-bottom:1px solid #1e293b}#muh .hd b{flex:1;font-size:16px}
#muh button{font:inherit;color:#fff;background:#1e293b;border:0;border-radius:9px;padding:8px 11px;font-weight:600;cursor:pointer;width:auto;min-width:0;min-height:0;height:auto;margin:0;flex:none}
#muh button:disabled{opacity:.45}#muh button.ana{background:#7c3aed}#muh button.yesil{background:#16a34a}#muh .izin{font-size:12.5px;padding:6px 9px}#muh .izin.on{background:#14532d}
#muh .ak{flex:1;overflow:auto;padding:10px 12px;-webkit-overflow-scrolling:touch}
#muh .m{margin:8px 0;max-width:100%}#muh .m.k{display:flex;justify-content:flex-end}#muh .m.k .b{background:#1d4ed8;border-radius:14px 14px 4px 14px;padding:8px 11px;max-width:88%;white-space:pre-wrap;word-break:break-word}
#muh .m.y .b{background:#111a2e;border:1px solid #1e293b;border-radius:14px 14px 14px 4px;padding:9px 12px;word-break:break-word}
#muh .b p{margin:0 0 6px}#muh .b ul,#muh .b ol{margin:4px 0 6px;padding-left:20px}#muh .b li{margin:2px 0}#muh .b .mh{font-weight:800;margin:8px 0 4px;color:#c4b5fd}#muh .b code{background:#0f172a;padding:1px 4px;border-radius:4px}
#muh .cip{display:inline-block;font-size:12px;color:#94a3b8;background:#0f172a;border:1px solid #1e293b;border-radius:999px;padding:2px 8px;margin:2px 4px 2px 0}
#muh .kart{border:1px solid #334155;border-radius:12px;padding:9px 11px;margin:6px 0;background:#0f172a}#muh .kart .sat{font-size:13.5px;margin:3px 0}
#muh .kart .r{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#muh .muted{color:#94a3b8;font-size:12.5px}#muh .err{color:#fca5a5}#muh .ok{color:#4ade80}
#muh .gir{border-top:1px solid #1e293b;padding:8px 10px calc(8px + env(safe-area-inset-bottom))}
#muh textarea{width:100%;box-sizing:border-box;min-height:46px;max-height:140px;resize:none;font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:9px}
#muh .gr{display:flex;gap:6px;align-items:center;margin-top:6px}#muh .gr .bos{flex:1}
#muh .fotolar{display:flex;gap:6px;flex-wrap:wrap}#muh .fotolar img{width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid #334155}
#muh .orn{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#muh .orn button{background:#172036;font-weight:500;font-size:13.5px}
#muh .dus{display:flex;align-items:center;gap:8px;color:#c4b5fd;font-size:13.5px;margin:8px 0}#muh .dus i{width:8px;height:8px;border-radius:50%;background:#a78bfa;animation:muhn 1s infinite alternate}
@keyframes muhn{from{opacity:.25}to{opacity:1}}`;
    document.head.appendChild(st);
  }
  const S = { bildirim: [], ...oku(), calisiyor: false, iptal: null, fotolar: [], hata: '', durum: '' };
  const root = document.createElement('div');
  root.id = 'muh';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'AI Mühendis');
  root.innerHTML = `<div class="hd"><b>🤖 AI Mühendis</b><button class="izin" data-a="izin"></button><button data-a="yeni" title="Yeni konuşma">＋ Yeni</button><button data-a="kapat" aria-label="Kapat">✕</button></div>
<div class="ak" id="muh-ak"></div>
<div class="gir"><div class="fotolar" id="muh-fotolar"></div><textarea id="muh-k" maxlength="4000" placeholder="Sor: nasıl yaparım, neden olmuyor, bu parça dayanır mı…"></textarea>
<div class="gr"><button data-a="foto" title="Fotoğraf ekle">📷</button><span class="bos muted" id="muh-durum"></span><button class="ana" data-a="gonder" id="muh-gonder">Gönder</button></div>
<input type="file" id="muh-dosya" accept="image/*" multiple style="display:none"></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);

  const izinCiz = () => { const b = root.querySelector('[data-a="izin"]'); const on = baglamIzni(); b.className = 'izin' + (on ? ' on' : ''); b.textContent = on ? '📎 Projemi görür' : '🚫 Projemi görmez'; b.title = on ? 'Proje özeti ve analiz sonuçları yapay zekâya gönderilir. Kapatmak için dokun.' : 'Yalnız genel sorular cevaplanır. Açmak için dokun.'; };

  function kartHtml(id) {
    const K = S.kartlar[id]; if (!K) return '';
    if (K.tur === 'ac') return `<div class="kart"><button class="yesil" data-a="ac" data-k="${esc(id)}">↗ ${esc(K.veri.etiket)}</button></div>`;
    if (K.tur === 'goster') return `<div class="kart"><button data-a="goster" data-k="${esc(id)}">🎯 ${esc(K.veri.etiket)}</button></div>`;
    if (K.tur === 'oneri') {
      const sat = oneriSatirlari(K.veri, api.parcalar(), api.parcaAdi);
      const d = K.durum || 'bekliyor';
      const alt = d === 'bekliyor' ? `<div class="r"><button class="ana" data-a="uygula" data-k="${esc(id)}">✓ Uygula</button><button data-a="vazgec" data-k="${esc(id)}">Vazgeç</button></div><div class="muted" style="margin-top:6px">Uygulamadan önce model değişmez; uygulanınca "Geri al" ile döner.</div>`
        : d === 'uygulandi' ? `<div class="ok" style="margin-top:6px">✓ Uygulandı${K.yazi ? ': ' + esc(K.yazi) : ''}</div><div class="r"><button data-a="geri" data-k="${esc(id)}">↶ Geri al</button></div>`
        : d === 'geri' ? '<div class="muted" style="margin-top:6px">↶ Geri alındı.</div>'
        : d === 'eski' ? '<div class="err" style="margin-top:6px">Model bu öneriden sonra değişti; uygulanmadı. Yeniden öneri iste.</div>'
        : d === 'hata' ? `<div class="err" style="margin-top:6px">${esc(K.yazi || 'Uygulanamadı')}</div>`
        : '<div class="muted" style="margin-top:6px">Vazgeçildi.</div>';
      return `<div class="kart"><div style="font-weight:700">✏ Önerilen değişiklik</div>${K.veri.notes ? `<div class="sat">${esc(K.veri.notes)}</div>` : ''}${sat.map((s) => `<div class="sat">${esc(s)}</div>`).join('')}${alt}</div>`;
    }
    return '';
  }

  function ciz(asagi = true) {
    const ak = $('muh-ak');
    let h = '';
    if (!S.konusma.length) {
      h += `<div class="m y"><div class="b"><p><b>Merhaba!</b> Uygulamada takıldığın yerde, çiziminle ya da üretimle ilgili her soruda yardım ederim.</p>
<ul><li>"Nasıl yaparım" sorularını uygulamanın kendi rehberinden, gerçek menü adlarıyla anlatırım.</li><li>Projeni görmeme izin verirsen çakışma, ağırlık, üretilebilirlik, kalıp gibi kontrolleri uygulamanın kendi hesaplarıyla yaparım; tahminleri ayrıca belirtirim.</li><li>Modelde değişiklik yalnız önerilir; sen "Uygula"ya basmadan hiçbir şey değişmez.</li><li>Fotoğraf ekleyebilirsin (📷).</li></ul>
<p class="muted">Projeni görme izni açıkken proje özeti ve analiz sonuçları yapay zekâ hizmetine gönderilir; sohbet bu cihazda saklanır.</p></div></div>`;
      h += `<div class="orn">${ORNEKLER.map((o) => `<button data-a="ornek" data-t="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    }
    // kısayol düğmeleri (aç / göster) o sorunun cevabının altında toplanır; öneri kartı yerinde kalır
    let kisayol = '';
    const bosalt = () => { h += kisayol; kisayol = ''; };
    for (const m of S.konusma) {
      if (m.meta && m.meta.gizli) continue;
      if (m.role === 'user') {
        if (m.content.some((b) => b.type === 'tool_result')) continue;
        bosalt();
        const metin = m.content.filter((b) => b.type === 'text' && !(m.meta && m.meta.not === b.text)).map((b) => b.text).join('\n');
        const foto = m.content.filter((b) => b.type === 'image').map((b) => `<img src="data:${esc(b.source.media_type)};base64,${b.source.data}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;margin:2px">`).join('');
        h += `<div class="m k"><div class="b">${foto ? '<div>' + foto + '</div>' : ''}${esc(metin)}</div></div>`;
      } else {
        const cipler = m.content.filter((b) => b.type === 'tool_use').map((b) => `<span class="cip">${esc(ARAC_ADI[b.name] || b.name)}</span>`).join('');
        const metin = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
        const cagri = m.content.filter((b) => b.type === 'tool_use');
        if (metin.trim()) h += `<div class="m y"><div class="b">${bicimle(metin)}</div></div>`;
        if (cipler) h += `<div class="m">${cipler}</div>`;
        h += cagri.filter((b) => b.name === 'model_duzenleme_oner').map((b) => kartHtml(b.id)).join('');
        kisayol += cagri.filter((b) => b.name !== 'model_duzenleme_oner').map((b) => kartHtml(b.id)).join('');
      }
    }
    if (!S.calisiyor) bosalt();
    if (S.calisiyor) h += `<div class="dus"><i></i><span>${esc(S.durum || 'Düşünüyor…')}</span><button data-a="durdur" style="margin-left:auto">■ Durdur</button></div>`;
    if (S.hata) h += `<div class="m y"><div class="b err">${esc(S.hata)}</div></div>`;
    ak.innerHTML = h;
    $('muh-fotolar').innerHTML = S.fotolar.map((f, i) => `<span style="position:relative"><img src="${f.kucuk}"><button data-a="fotosil" data-i="${i}" style="position:absolute;top:-6px;right:-6px;padding:0 6px;border-radius:999px;font-size:12px">✕</button></span>`).join('');
    $('muh-gonder').disabled = S.calisiyor;
    $('muh-durum').textContent = S.fotolar.length ? S.fotolar.length + ' fotoğraf' : '';
    izinCiz();
    if (asagi && S.konusma.length) ak.scrollTop = ak.scrollHeight;
  }

  async function gonder() {
    if (S.calisiyor) return;
    const metin = $('muh-k').value.trim();
    if (!metin && !S.fotolar.length) { $('muh-k').focus(); return; }
    let h;
    try { h = await basliklar(); } catch (e) { S.hata = e.message; ciz(); return; }
    const icerik = [...S.fotolar.map((f) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.data } }))];
    // önceki öneri kartlarında kullanıcının verdiği karar yapay zekâya not olarak gider
    const not = S.bildirim.splice(0).join(' ');
    if (not) icerik.push({ type: 'text', text: not });
    icerik.push({ type: 'text', text: metin || 'Bu fotoğrafa bak.' });
    S.konusma.push({ role: 'user', content: icerik, ...(not ? { meta: { not } } : {}) });
    $('muh-k').value = ''; S.fotolar = []; S.hata = ''; S.calisiyor = true; S.durum = 'Düşünüyor…';
    const iptal = { var: false }; S.iptal = iptal;
    ciz();
    try {
      const r = await soruCalistir(S.konusma, {
        iptal,
        gonder: async (mesajlar) => {
          const parcaKimlikleri = api.parcalar().map((q) => q.id);
          let res;
          try { res = await fetch(ENDPOINT, { method: 'POST', headers: h, body: JSON.stringify({ mesajlar, parcaKimlikleri }) }); } catch (_) { throw new Error(AG_HATASI); }
          const j = await res.json().catch(() => ({}));
          if (!res.ok || !j.ok) throw new Error(aiHata(res.status, j));
          return j;
        },
        aracCalistir: (ad, girdi, kimlik) => api.araclar.calistir(ad, girdi, kimlik),
        olay: (tur, veri) => {
          if (tur === 'arac') S.durum = (ARAC_ADI[veri.name] || veri.name).replace(/^\S+\s/, '') + '…';
          if (tur === 'yanit') S.durum = 'Düşünüyor…';
          ciz();
        },
      });
      if (r.durum === 'sinir') S.hata = 'Soru çok uzun sürdü (çok fazla adım). Daha dar bir soru sor.';
      if (r.bitis === 'max_tokens') S.hata = 'Yanıt uzun olduğu için kesildi. "devam et" yazabilirsin.';
    } catch (e) {
      S.hata = e.message || String(e);
    } finally {
      konusmaKapat(S.konusma);
      S.calisiyor = false; S.iptal = null;
      yaz(S); ciz();
    }
  }

  const kartAyarla = (id, d) => { S.kartlar[id] = { ...S.kartlar[id], ...d }; yaz(S); ciz(false); };
  // araç katmanı kart / düğme eklemek için bu paneli kullanır
  api.araclar.dugmeHedef = (tur, veri, kimlik) => { S.kartlar[kimlik] = { tur, veri, durum: tur === 'oneri' ? 'bekliyor' : undefined, iz: tur === 'oneri' ? api.modelIzi() : undefined }; };

  root.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a, k = el.dataset.k;
    if (a === 'kapat') { kapat(); return; }
    if (a === 'izin') { izinYaz(!baglamIzni()); api.toast(baglamIzni() ? 'AI Mühendis projeni görebilir' : 'AI Mühendis projeni görmeyecek'); ciz(false); return; }
    if (a === 'yeni') { if (S.calisiyor) return; S.konusma = []; S.kartlar = {}; S.hata = ''; S.bildirim = []; yaz(S); ciz(); return; }
    if (a === 'ornek') { $('muh-k').value = el.dataset.t; gonder(); return; }
    if (a === 'gonder') { gonder(); return; }
    if (a === 'durdur') { if (S.iptal) S.iptal.var = true; S.durum = 'Durduruluyor…'; ciz(); return; }
    if (a === 'foto') { $('muh-dosya').click(); return; }
    if (a === 'fotosil') { S.fotolar.splice(+el.dataset.i, 1); ciz(false); return; }
    const K = k && S.kartlar[k]; if (!K) return;
    if (a === 'ac') { if (K.veri.sekme) api.sekmeAc(K.veri.sekme); else if (K.veri.komut) api.komutCalistir(K.veri.komut); if (matchMedia('(max-width:999px)').matches) kapat(); return; }
    if (a === 'goster') { api.parcaGoster(K.veri.id); if (matchMedia('(max-width:999px)').matches) kapat(); return; }
    if (a === 'uygula' && K.durum === 'bekliyor') {
      if (K.iz && K.iz !== api.modelIzi()) { kartAyarla(k, { durum: 'eski' }); S.bildirim.push('[Bilgi: son önerin uygulanmadı çünkü model öneriden sonra değişti.]'); return; }
      let r;
      try { r = api.oneriUygula(K.veri); } catch (e) { r = { ok: false, yazi: 'Uygulanamadı: ' + e.message }; }
      kartAyarla(k, r.ok ? { durum: 'uygulandi', yazi: r.yazi } : { durum: 'hata', yazi: r.yazi });
      S.bildirim.push(r.ok ? '[Bilgi: kullanıcı önerdiğin değişikliği uyguladı.]' : '[Bilgi: önerdiğin değişiklik uygulanamadı: ' + (r.yazi || '') + ']');
      return;
    }
    if (a === 'vazgec' && K.durum === 'bekliyor') { kartAyarla(k, { durum: 'vazgec' }); S.bildirim.push('[Bilgi: kullanıcı önerdiğin değişikliği uygulamadı.]'); return; }
    if (a === 'geri' && K.durum === 'uygulandi') { api.geriAl(); kartAyarla(k, { durum: 'geri' }); S.bildirim.push('[Bilgi: kullanıcı uyguladığı değişikliği geri aldı.]'); }
  });
  $('muh-k').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(min-width:1000px)').matches) { e.preventDefault(); gonder(); } });
  $('muh-dosya').addEventListener('change', async (e) => {
    const fs = [...(e.target.files || [])].filter((f) => /^image\//.test(f.type)).slice(0, MAX_FOTO - S.fotolar.length);
    e.target.value = '';
    for (const f of fs) { try { S.fotolar.push(await fotoHazirla(f)); } catch (er) { api.toast(er.message); } }
    if ((e.target.files || []).length > fs.length) api.toast('En çok ' + MAX_FOTO + ' fotoğraf');
    ciz(false);
  });
  function kapat() { if (S.iptal) S.iptal.var = true; yaz(S); root.remove(); acik = null; api.araclar.dugmeHedef = null; }
  acik = { kapat, S };
  ciz();
  setTimeout(() => { if (!matchMedia('(max-width:999px)').matches) $('muh-k').focus(); }, 50);
  return acik;
}
export const muhendisAcikMi = () => !!acik;
