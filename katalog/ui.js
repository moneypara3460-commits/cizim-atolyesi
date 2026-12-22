// Ürün Kataloğu penceresi: bölüm → grup → ürün → ölçü / boy → "Çizime ekle". Büyük arama (yazı ya da ses),
// favoriler ve son kullanılanlar bu cihazda saklanır.
// api: { ekle(tarif) → void, toast(m) }
import * as H from './tum.js?v=20261216j';
import { ara } from './ara.js?v=20261216j';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KAYIT = 'cizim:katalog';
const oku = () => { try { const j = JSON.parse(localStorage.getItem(KAYIT) || '{}'); return { fav: Array.isArray(j.fav) ? j.fav.filter((x) => H.AILE[x]) : [], son: Array.isArray(j.son) ? j.son.filter((x) => x && H.AILE[x.aile]).slice(0, 12) : [] }; } catch (e) { return { fav: [], son: [] }; } };
const yaz = (k) => { try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch (e) { /* */ } };
const SIMGE = { civata: '🔩', somun: '⬡', pul: '◯', cubuk: '📏', rulman: '⚙️', profil: '🏗️', pnomatik: '💨', tesisat: '🔧', eleman: '🔗' };
// Bölümler (katalog/tum.js): yalnız içi dolu olanlar gösterilir (bitmemiş bölüm "var" gibi gösterilmez)
const BOLUMLER = H.BOLUMLER.map(([k, ad, M]) => [k, ad, M.GRUPLAR]);

let durum = { grup: 'tum', secili: null, olcu: null, boy: null, sorgu: '' };

export function openKatalog(api) {
  document.getElementById('ktl')?.remove();
  if (!document.getElementById('ktl-css')) {
    const st = document.createElement('style'); st.id = 'ktl-css';
    st.textContent = `#ktl{position:fixed;inset:0;z-index:58;background:#0b1220;color:#e5e7eb;display:flex;flex-direction:column;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
@media (min-width:1000px){#ktl{left:auto;width:520px;border-left:1px solid #334155;box-shadow:-10px 0 40px #000a}}
#ktl .hd{display:flex;align-items:center;gap:8px;padding:10px 12px calc(10px) ;border-bottom:1px solid #1e293b;padding-top:calc(10px + env(safe-area-inset-top))}#ktl .hd b{flex:1;font-size:17px}
#ktl button{font:inherit;color:#fff;background:#1e293b;border:0;border-radius:9px;padding:8px 11px;font-weight:600;cursor:pointer;width:auto;min-width:0;min-height:0;height:auto;margin:0;flex:none}
#ktl button.on{background:#2563eb}#ktl button.ok{background:#16a34a;padding:12px;flex:1}#ktl button.yil{background:#172036}
#ktl .ara{display:flex;gap:6px;padding:10px 12px 6px}#ktl .ara input{flex:1;font:inherit;font-size:16px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:11px 12px;min-width:0}
#ktl .chs{display:flex;gap:6px;overflow-x:auto;padding:4px 12px 8px;-webkit-overflow-scrolling:touch}#ktl .chs button{white-space:nowrap;font-weight:500;font-size:14px}
#ktl .ic{flex:1;overflow:auto;padding:4px 12px calc(16px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
#ktl .bas{font-weight:800;color:#c4b5fd;margin:12px 0 6px;font-size:14px}
#ktl .urun{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#111a2e;border:1px solid #1e293b;border-radius:12px;padding:10px 12px;margin:6px 0;font-weight:500}
#ktl .urun .s{font-size:22px;width:30px;text-align:center}#ktl .urun .t{flex:1}#ktl .urun small{display:block;color:#94a3b8;font-size:12.5px}
#ktl .kart{background:#111a2e;border:1px solid #334155;border-radius:14px;padding:12px;margin:8px 0}
#ktl .olc{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#ktl .olc button{min-width:52px;font-variant-numeric:tabular-nums}
#ktl select{font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:9px}
#ktl table{width:100%;border-collapse:collapse;margin:8px 0;font-size:14px}#ktl td{padding:5px 6px;border-bottom:1px solid #1e293b}#ktl td:last-child{text-align:right;font-variant-numeric:tabular-nums}
#ktl .muted{color:#94a3b8;font-size:12.5px}#ktl .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap}`;
    document.head.appendChild(st);
  }
  const K = oku();
  const root = document.createElement('div');
  root.id = 'ktl';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Ürün Kataloğu');
  const sesVar = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  root.innerHTML = `<div class="hd"><b>📦 Ürün Kataloğu</b><button data-a="kapat" aria-label="Kapat">✕</button></div>
<div class="ara"><input id="ktl-q" type="search" enterkeyhint="search" placeholder="Ara: m8 alyan 30, fiberli somun, DIN 933…" autocomplete="off" value="${esc(durum.sorgu)}">${sesVar ? '<button data-a="ses" aria-label="Sesle ara">🎤</button>' : ''}</div>
<div class="chs" id="ktl-g"></div><div class="ic" id="ktl-ic"></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);

  const urunSatir = (id, alt) => { const a = H.AILE[id]; return `<button class="urun" data-a="ac" data-v="${id}"><span class="s">${SIMGE[a.grup] || '🔩'}</span><span class="t">${esc(a.ad)}<small>${esc(a.std)}${a.es ? ' · ' + esc(a.es) : ''}${alt ? ' · ' + esc(alt) : ''}</small></span>${K.fav.includes(id) ? '★' : ''}</button>`; };

  function ciz() {
    $('ktl-g').innerHTML = [['tum', 'Tümü'], ...H.GRUPLAR, ['fav', '★ Favoriler'], ['son', '🕘 Son kullanılanlar']]
      .map(([k, ad]) => `<button class="${durum.grup === k && !durum.secili ? 'on' : 'yil'}" data-a="grup" data-v="${k}">${k in SIMGE ? SIMGE[k] + ' ' : ''}${esc(ad)}</button>`).join('');
    const ic = $('ktl-ic');
    if (durum.secili) { ic.innerHTML = detay(); return; }
    let h = '';
    const q = durum.sorgu.trim();
    if (q) {
      const r = ara(q);
      if (!r.sonuc.length) h += `<div class="kart">"${esc(q)}" için katalogda ürün bulunamadı. Şimdilik katalogda hırdavat (cıvata, somun, pul, dişli çubuk) rulmanlar (60 / 62 / 63 serisi) ve demir profiller (IPE, HEA) var; diğer bölümler sırayla eklenecek.</div>`;
      else h += `<div class="bas">Arama sonuçları</div>` + r.sonuc.slice(0, 8).map((x) => urunSatir(x.aile, r.olcu ? r.olcu + (r.boy ? '×' + r.boy : '') : '')).join('');
    } else if (durum.grup === 'fav') {
      h += K.fav.length ? K.fav.map((id) => urunSatir(id)).join('') : '<div class="kart muted">Henüz favori yok. Ürün sayfasında ☆ düğmesine dokun.</div>';
    } else if (durum.grup === 'son') {
      h += K.son.length ? K.son.map((s) => `<button class="urun" data-a="son" data-v="${esc(JSON.stringify(s))}"><span class="s">${SIMGE[H.AILE[s.aile].grup]}</span><span class="t">${esc(H.ad(s))}<small>${esc(H.AILE[s.aile].ad)}</small></span></button>`).join('') : '<div class="kart muted">Henüz çizime eklenen ürün yok.</div>';
    } else {
      for (const [, bad, gruplar] of BOLUMLER) {
        h += `<div class="bas">${esc(bad)}</div>`;
        for (const [g, gad] of gruplar) {
          if (durum.grup !== 'tum' && durum.grup !== g) continue;
          h += `<div class="muted" style="margin-top:8px">${SIMGE[g]} ${esc(gad)}</div>` + H.AILELER.filter((a) => a.grup === g).map((a) => urunSatir(a.id)).join('');
        }
      }
      h += '<div class="muted" style="margin-top:14px">Bütün ölçüler ISO / DIN standart çizelgelerinden alınır ve en az iki kaynakla karşılaştırılır; standardı her ürünün yanında yazar. Sıradaki bölümler: güç aktarma, doğrusal hareket, sac, elektrik, hazır ürünler.</div>';
    }
    ic.innerHTML = h;
  }

  function detay() {
    const a = H.AILE[durum.secili], o = H.normal({ aile: a.id, olcu: durum.olcu, boy: durum.boy });
    durum.olcu = o.olcu; durum.boy = o.boy;
    const b = H.bilgi(o), boylar = H.boylar(a.id, o.olcu);
    return `<div class="r" style="margin-top:6px"><button class="yil" data-a="geri">‹ Geri</button><span style="flex:1"></span><button class="yil" data-a="fav" aria-label="Favori">${K.fav.includes(a.id) ? '★ Favoride' : '☆ Favori'}</button></div>
<div class="kart"><div style="font-weight:800;font-size:16px">${SIMGE[a.grup]} ${esc(a.ad)}</div><div class="muted">${esc(a.std)}${a.es ? ' · eşdeğer ' + esc(a.es) : ''}</div>
<div class="muted" style="margin-top:8px">Ölçü</div><div class="olc">${H.olculer(a.id).map((m) => `<button class="${m === o.olcu ? 'on' : 'yil'}" data-a="olcu" data-v="${m}">${m}</button>`).join('')}</div>
${a.boy ? (a.serbestBoy ? `<div class="r"><span class="muted">Boy</span><input id="ktl-boy" type="text" inputmode="numeric" value="${o.boy}" style="width:90px;font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:9px"> mm <span class="muted">(${a.serbestBoy[0]}–${a.serbestBoy[1]})</span></div>`
    : `<div class="r"><span class="muted">Boy</span><select id="ktl-boy">${boylar.map((x) => `<option value="${x}"${x === o.boy ? ' selected' : ''}>${x} mm</option>`).join('')}</select></div>`) : ''}
<table>${b.satirlar.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<div class="muted">Kaynak: ${esc(b.kaynak)}${b.not ? '<br>' + esc(b.not) : ''}</div>
<div class="r" style="margin-top:12px"><button class="ok" data-a="ekle">＋ ${esc(b.ad)} — Çizime ekle</button></div>
<div class="muted" style="margin-top:8px">Bir yüzey seçiliyse parça o yüzeye (delik varsa deliğin eksenine) konur; seçili değilse modelin yanına. ${a.grup === 'rulman' ? 'Bilyalar çizilmez; iç çap, dış çap ve genişlik standarttaki gibidir.' : a.grup === 'profil' ? 'Profil dik durur (boy yukarı doğru); kesit köşe yarıçaplarıyla çizilir.' : a.grup === 'tesisat' ? (a.id === 'iso5599' ? 'Valf, altlık adımı genişliğinde yerleşim zarfı olarak çizilir.' : 'Rakor yatay ve dik kollarıyla çizilir; ağızlarda boru dişi yuvası (diş kozmetik).') : a.grup === 'pnomatik' ? 'Silindir dik durur, rot yukarı ve geri çekilmiş (strok 0) çizilir; Boy = strok. Bağlantı ölçüleri standarttaki gibidir.' : 'Dişler kozmetiktir (teknik resimde gösterilir).'}</div></div>`;
  }

  const ekle = () => {
    const o = H.normal({ aile: durum.secili, olcu: durum.olcu, boy: durum.boy });
    let t;
    try { t = H.tarif(o); } catch (e) { api.toast('Ürün çizilemedi: ' + e.message); return; }
    api.ekle(t);
    if (matchMedia('(max-width:999px)').matches) root.remove();   // telefonda eklenen parça görünsün
    K.son = [o, ...K.son.filter((s) => !(s.aile === o.aile && s.olcu === o.olcu && s.boy === o.boy))].slice(0, 12);
    yaz(K);
  };

  root.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a;
    if (a === 'kapat') { root.remove(); return; }
    if (a === 'grup') { durum = { ...durum, grup: el.dataset.v, secili: null, sorgu: '' }; $('ktl-q').value = ''; ciz(); return; }
    if (a === 'ac') {
      const r = durum.sorgu.trim() ? ara(durum.sorgu) : { olcu: null, boy: null };
      durum.secili = el.dataset.v; durum.olcu = r.olcu; durum.boy = r.boy; ciz(); $('ktl-ic').scrollTop = 0; return;
    }
    if (a === 'son') { const s = JSON.parse(el.dataset.v); durum.secili = s.aile; durum.olcu = s.olcu; durum.boy = s.boy; ciz(); return; }
    if (a === 'geri') { durum.secili = null; ciz(); return; }
    if (a === 'olcu') { durum.olcu = el.dataset.v; ciz(); return; }
    if (a === 'fav') { const id = durum.secili; K.fav = K.fav.includes(id) ? K.fav.filter((x) => x !== id) : [id, ...K.fav]; yaz(K); ciz(); return; }
    if (a === 'ekle') { const bi = $('ktl-boy'); if (bi) durum.boy = parseFloat(String(bi.value).replace(',', '.')); ekle(); return; }
    if (a === 'ses') {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      try {
        const r = new SR(); r.lang = 'tr-TR'; r.interimResults = false; r.maxAlternatives = 1;
        r.onresult = (e) => { const t = e.results[0][0].transcript || ''; $('ktl-q').value = t; durum.sorgu = t; durum.secili = null; ciz(); };
        r.onerror = (e) => api.toast('Ses anlaşılamadı' + (e && e.error ? ': ' + e.error : ''));
        r.start();
      } catch (e) { api.toast('Sesli arama bu cihazda açılamadı'); }
    }
  });
  root.addEventListener('change', (ev) => { if (ev.target.id === 'ktl-boy') { durum.boy = parseFloat(String(ev.target.value).replace(',', '.')); ciz(); } });
  $('ktl-q').addEventListener('input', (ev) => { durum.sorgu = ev.target.value; durum.secili = null; ciz(); });
  $('ktl-q').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    const r = ara(durum.sorgu);
    if (r.sonuc.length) { durum.secili = r.sonuc[0].aile; durum.olcu = r.olcu; durum.boy = r.boy; ciz(); }
  });
  ciz();
  if (!matchMedia('(max-width:999px)').matches) setTimeout(() => $('ktl-q').focus(), 50);
  return { kapat: () => root.remove() };
}
