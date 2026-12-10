// "🔎 Nasıl yaparım?" — tam ekran yardım: kullanıcı ne yapmak istediğini kendi cümlesiyle yazar, ilgili konular adım adım açılır.
// openYardim({ bolum: 'makine' | 'tekstil' | 'ayakkabi' | null, sorgu?, git?: (konu.git) => void })
import { ara, dizinle } from './ara.js?v=20261129a';
import { KONULAR } from './konular.js?v=20261210b';

const STIL = `#yardim{position:fixed;inset:0;z-index:70;background:#0b1220;color:#e2e8f0;display:flex;flex-direction:column;font:15px/1.45 system-ui,sans-serif}
#yardim .ust{display:flex;gap:8px;align-items:center;padding:10px 12px 6px}#yardim .ust b{flex:1;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#yardim .ust button{white-space:nowrap;padding:8px 12px;flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:none!important}#yardim .ust b{flex:1 1 auto;min-width:0}
#yardim button{font:inherit;border-radius:10px;border:1px solid #334155;background:#1e293b;color:inherit;padding:9px 12px}
#yardim .kapat{background:#7f1d1d;border-color:#7f1d1d}#yardim .ara{padding:0 12px 8px}
#yardim input{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:13px 14px;border-radius:12px;border:2px solid #0284c7;background:#0f172a;color:#e2e8f0}
#yardim .liste{flex:1;overflow-y:auto;padding:4px 12px 40px}#yardim .not{color:#94a3b8;font-size:13.5px;margin:6px 2px}
#yardim .kart{background:#111c33;border:1px solid #1e293b;border-radius:12px;padding:11px 13px;margin:8px 0;cursor:pointer}
#yardim .kart.acik{border-color:#0284c7;cursor:default}#yardim .kart h3{margin:0 0 3px;font-size:16.5px;color:#7dd3fc}
#yardim .bol{font-size:11.5px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}
#yardim ol{margin:8px 0 4px;padding-left:22px}#yardim li{margin:5px 0}#yardim .ipucu{color:#fde68a;font-size:14px;margin:6px 0}
#yardim .git{display:block;width:100%;margin-top:10px;background:#15803d;border-color:#15803d;font-weight:700}
#yardim .cip{display:inline-block;margin:4px 6px 4px 0;padding:7px 11px;border-radius:999px;background:#1e293b;border:1px solid #334155;font-size:14px;cursor:pointer}
#yardim .ilgili{margin-top:8px;font-size:13.5px;color:#94a3b8}`;
let cssTamam = false, DIZIN = null;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BOLUM_AD = { makine: 'Makine ve Mühendislik', tekstil: 'Tekstil ve Moda', ayakkabi: 'Ayakkabı Modelhanesi', genel: 'Genel' };
// bölüm sayfaları (bu dosyaya göre); başka bölümün konusu "…bölümünü aç" ile o sayfada yardım açık gelir
const SAYFA = { makine: '../yeni/', tekstil: '../tekstil.html', ayakkabi: '../ayakkabi.html' };
const dizin = () => DIZIN || (DIZIN = KONULAR.map(dizinle));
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
    const R = ara(q, dizin(), { en: 8, bolum: o.bolum });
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
      import('./kilavuz-pdf.js?v=20261129a').then(({ kilavuzPDF }) => kilavuzPDF(KONULAR)).then((blob) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cizim-atolyesi-kullanim-kilavuzu.pdf';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        b.textContent = "✓ İndi";
      }).catch(() => { b.textContent = "⚠ Olmadı"; }).finally(() => { setTimeout(() => { b.disabled = false; b.textContent = "📄 PDF"; }, 2500); });
      return;
    }
    const k = konuBul(b.dataset.k);
    if (b.dataset.y === 'git' && k && o.git) { root.remove(); o.git(k.git, k); return; }
    if (b.dataset.y === 'sayfa' && k && SAYFA[k.bolum]) { location.href = new URL(SAYFA[k.bolum] + '?yardim=' + encodeURIComponent(k.id), import.meta.url).href; return; }
    if (k) { if (b.classList.contains('kart') && acik === k.id) return; acik = k.id; yaz(); const el = liste.querySelector(`.kart.acik`); if (el) el.scrollIntoView({ block: 'nearest' }); }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') root.remove(); });
  if (o.sorgu) inp.value = o.sorgu;
  if (o.konu && konuBul(o.konu)) acik = o.konu;
  yaz();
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
