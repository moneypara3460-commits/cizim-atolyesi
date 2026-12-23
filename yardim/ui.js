// "🔎 Nasıl yaparım?" — tam ekran yardım: kullanıcı ne yapmak istediğini kendi cümlesiyle yazar, ilgili konular adım adım açılır.
// openYardim({ bolum: 'makine' | 'tekstil' | 'ayakkabi' | null, sorgu?, git?: (konu.git) => void })
import { ara, dizinle } from './ara.js?v=20261224b';
import { metinDil, dilKodu } from '../dil/cikti.js?v=20261224c';
import { KONULAR } from './konular.js?v=20261218a';

// renkler yeni arayüzün değişkenlerinden (yoksa aynı değerler): uygulamanın geri kalanıyla tek görsel dil
const STIL = `#yardim{position:fixed;inset:0;z-index:70;background:var(--bg,#0a1120);color:var(--text,#e6ecf5);display:flex;flex-direction:column;font:15px/1.45 var(--font,system-ui,sans-serif)}
#yardim .ust{display:flex;gap:8px;align-items:center;padding:8px 8px 6px 16px;border-bottom:1px solid var(--line,#24304a);margin-bottom:10px}#yardim .ust b{flex:1;font-size:17px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#yardim .ust button{white-space:nowrap;padding:8px 12px;flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:none!important}#yardim .ust b{flex:1 1 auto;min-width:0}
#yardim button{font:inherit;border-radius:10px;border:1px solid var(--line2,#33415d);background:var(--s2,#18233a);color:inherit;padding:9px 12px}
#yardim .kapat{background:transparent;border-color:transparent;font-size:19px;width:44px;height:44px;padding:0!important}#yardim .ara{padding:0 12px 8px}
#yardim input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:12px 14px;border-radius:12px;border:1.5px solid var(--acc,#f0a43a);background:#0b1324;color:var(--text,#e6ecf5)}
#yardim .liste{flex:1;overflow-y:auto;padding:4px 12px 40px}#yardim .not{color:var(--muted,#9aa8bc);font-size:13px;margin:6px 2px}
#yardim .kart{background:var(--s1,#111a2c);border:1px solid var(--line,#24304a);border-radius:14px;padding:11px 14px;margin:8px 0;cursor:pointer}
#yardim .kart.acik{border-color:rgba(240,164,58,.55);cursor:default}#yardim .kart h3{margin:0 0 3px;font-size:15.5px;font-weight:600;color:var(--text,#e6ecf5)}
#yardim .bol{font-size:11px;color:var(--muted,#9aa8bc);text-transform:uppercase;letter-spacing:.06em}
#yardim ol{margin:8px 0 4px;padding-left:22px}#yardim li{margin:5px 0}#yardim li::marker{color:var(--acc,#f0a43a);font-weight:600}#yardim .ipucu{color:#ffd59a;font-size:14px;margin:6px 0}
#yardim .git{display:block;width:100%;margin-top:10px;background:var(--acc,#f0a43a);border-color:var(--acc,#f0a43a);color:var(--acc-ink,#1a1206);font-weight:600}
#yardim .git.goster{background:var(--acc-soft,rgba(240,164,58,.15));border-color:rgba(240,164,58,.55);color:#ffd59a}
#yardim .cip{display:inline-block;margin:4px 6px 4px 0;padding:7px 11px;border-radius:999px;background:var(--s2,#18233a);border:1px solid var(--line2,#33415d);font-size:13.5px;cursor:pointer}
#yardim .ilgili{margin-top:8px;font-size:13px;color:var(--muted,#9aa8bc)}`;
let cssTamam = false, DIZIN = null;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BOLUM_AD = { makine: 'Makine ve Mühendislik', tekstil: 'Tekstil ve Moda', ayakkabi: 'Ayakkabı Modelhanesi', genel: 'Genel' };
// bölüm sayfaları (bu dosyaya göre); başka bölümün konusu "…bölümünü aç" ile o sayfada yardım açık gelir
const SAYFA = { makine: '../yeni/', tekstil: '../tekstil.html', ayakkabi: '../ayakkabi.html' };
let DIL = null, EK = null;
const dizin = () => {
  const dil = dilKodu(); if (DIZIN && DIL === dil) return DIZIN;
  DIL = dil; return (DIZIN = KONULAR.map((k) => dizinle(k, { dil, cevir: metinDil, ek: EK })));
};
const konuBul = (id) => KONULAR.find((k) => k.id === id);

export function openYardim(o = {}) {
  if (!cssTamam) { const st = document.createElement('style'); st.textContent = STIL; document.head.appendChild(st); cssTamam = true; }
  document.getElementById('yardim')?.remove();
  const root = document.createElement('div');
  root.id = 'yardim';
  root.innerHTML = `<div class="ust"><b>🔎 Nasıl yaparım?</b><button data-y="pdf" title="Bütün konular tek PDF kılavuz">📄 PDF</button><button class="kapat" data-y="kapat" title="Kapat">✕</button></div>
    <div class="ara"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Ne yapmak istiyorsun? Ör: mile kama kanalı açmak" aria-label="Ne yapmak istiyorsun"></div>
    <div class="liste" aria-live="polite"></div>`;
  document.body.appendChild(root);
  const inp = root.querySelector('input'), liste = root.querySelector('.liste');
  let acik = null;
  const kart = (k, ac) => {
    let h = `<div class="kart${ac ? ' acik' : ''}" data-k="${esc(k.id)}"><div class="bol">${esc(BOLUM_AD[k.bolum] || '')}</div><h3>${esc(k.baslik)}</h3><div>${esc(k.ozet)}</div>`;
    if (ac) {
      h += '<ol>' + (k.adimlar || []).map((a) => `<li>${esc(a)}</li>`).join('') + '</ol>';
      for (const i of k.ipucu || []) h += `<div class="ipucu">💡 ${esc(i)}</div>`;
      const burada = !k.bolum || k.bolum === o.bolum || k.bolum === 'genel';
      if (k.git && burada && o.goster) h += `<button class="git goster" data-y="goster" data-k="${esc(k.id)}">👆 Yerini ekranda göster</button>`;
      if (k.git && burada && o.git) h += `<button class="git" data-y="git" data-k="${esc(k.id)}">➜ Beni oraya götür</button>`;
      else if (!burada && SAYFA[k.bolum]) h += `<button class="git" data-y="sayfa" data-k="${esc(k.id)}">➜ ${esc(BOLUM_AD[k.bolum])} bölümünde aç</button>`;
      const il = (k.ilgili || []).map(konuBul).filter(Boolean);
      if (il.length) h += '<div class="ilgili">İlgili: ' + il.map((x) => `<span class="cip" data-k="${esc(x.id)}">${esc(x.baslik)}</span>`).join('') + '</div>';
    }
    return h + '</div>';
  };
  function yaz() {
    const q = inp.value.trim();
    if (!q) {
      const bas = o.bolum ? KONULAR.filter((k) => k.bolum === o.bolum || k.bolum === 'genel').slice(0, 14) : ['m-ilk-parca', 'm-sase', 'm-teknik-resim', 'c-cnc3', 'k-meka-giris', 't-proje', 't-kalip', 'a-proje', 'a-stampa'].map(konuBul).filter(Boolean);
      liste.innerHTML = '<div class="not">Aklındakini kendi cümlenle yaz: "flanşa 6 delik", "kaç kilo gelir", "şase çizmek istiyorum". Ya da bir konuya dokun:</div>' +
        bas.map((k) => `<span class="cip" data-k="${esc(k.id)}">${esc(k.baslik)}</span>`).join('') + (acik ? kart(konuBul(acik), true) : '');
      return;
    }
    const R = ara(q, dizin(), { en: 8, bolum: o.bolum, dil: dilKodu() });
    if (!R.length) { liste.innerHTML = `<div class="not">"${esc(q)}" için bir konu bulamadım. Daha kısa yaz (ör. "delik", "kanal", "kaydet") ya da başka kelime dene.</div>`; return; }
    liste.innerHTML = `<div class="not">${R.length} konu bulundu. Dokununca adımlar açılır.</div>` + R.map(({ k }) => kart(k, k.id === acik || (R.length === 1))).join('');
  }
  let zaman = 0;
  inp.addEventListener('input', () => { clearTimeout(zaman); zaman = setTimeout(() => { acik = null; yaz(); }, 120); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-y],[data-k]');
    if (!b) return;
    if (b.dataset.y === 'kapat') { root.remove(); return; }
    if (b.dataset.y === 'pdf') {
      b.disabled = true; b.textContent = "⏳";
      import('./kilavuz-pdf.js?v=20261224c').then(({ kilavuzPDF }) => kilavuzPDF(KONULAR)).then((blob) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cizim-atolyesi-kullanim-kilavuzu.pdf';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        b.textContent = "✓ İndi";
      }).catch(() => { b.textContent = "⚠ Olmadı"; }).finally(() => { setTimeout(() => { b.disabled = false; b.textContent = "📄 PDF"; }, 2500); });
      return;
    }
    const k = konuBul(b.dataset.k);
    if (b.dataset.y === 'goster' && k && o.goster) { root.remove(); o.goster(k.git, k); return; }
    if (b.dataset.y === 'git' && k && o.git) { root.remove(); o.git(k.git, k); return; }
    if (b.dataset.y === 'sayfa' && k && SAYFA[k.bolum]) { location.href = new URL(SAYFA[k.bolum] + '?yardim=' + encodeURIComponent(k.id), import.meta.url).href; return; }
    if (k) { if (b.classList.contains('kart') && acik === k.id) return; acik = k.id; yaz(); const el = liste.querySelector(`.kart.acik`); if (el) el.scrollIntoView({ block: 'nearest' }); }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') root.remove(); });
  if (o.sorgu) inp.value = o.sorgu;
  if (o.konu && konuBul(o.konu)) acik = o.konu;
  yaz();
  if (dilKodu() !== 'tr' && !EK) import('./en-arama.js?v=20261224b').then((m) => { EK = m.EN_ARAMA; DIZIN = null; yaz(); }).catch(() => { /* çevrilmiş başlıklarla arar */ });
  setTimeout(() => inp.focus(), 50);
  return root;
}

// sayfa adresindeki ?yardim=<konu> varsa yardımı o konu açık başlat (başka bölümden gelinince)
export function adrestenYardim(o) {
  try {
    const u = new URL(location.href), id = u.searchParams.get('yardim');
    if (!id || !konuBul(id)) return false;
    u.searchParams.delete('yardim'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    openYardim({ ...o, konu: id, sorgu: '' });
    return true;
  } catch (e) { return false; }
}
