// AI Mühendis paneli: her bölümden açılan sohbet. Telefonda alttan açılan pencere, geniş ekranda sağda yan panel.
// api: { bolum ('makine' | 'tekstil' | 'ayakkabi'), araclar (aracKatmani), parcalar(), parcaAdi(p), modelIzi(),
//        oneriUygula({notes,ops}) → {ok,yazi}, oneriOnizle({notes,ops}) → {ok,yazi}, onizlemeKapat(), geriAl(),
//        sekmeAc(k), komutCalistir(id), parcaGoster(id), toast(m), tuval (çizim alanı öğesi) }
// Tekstil / ayakkabıda parça, öneri ve önizleme işlevleri yoktur (yalnız okuma ve yönlendirme).
import { ENDPOINT, bicimle, esc, saklanacak, soruCalistir, konusmaKapat, oneriSatirlari } from './sohbet.js?v=20261211f';
import { SINIR_EK, ekTuru, fotoHazirla, pdfHazirla, videoHazirla, ekBloklari, ekEtiketi } from './ekler.js?v=20261205a';
import { aiHata, AG_HATASI } from '../ai-hata.js?v=20261202a';
import { yerelCevap, yerelNeden, NEDEN_BASLIK } from './cevrimdisi.js?v=20261210b';
import { aiOnayZorunlu } from '../ai-onay.js?v=20261210b';
import { muhendislikOlayi } from '../motion-link/olay.js?v=20261219a';

const PUB_KEY = 'sb_publishable_urzQtn-1lE1-obSXF_ivQg_wZbQMRDr';
const IZIN = 'cizim:muhendis:baglam';
const anahtar = (bolum) => (bolum && bolum !== 'makine' ? 'cizim:muhendis:' + bolum + ':v1' : 'cizim:muhendis:v1');
const ORNEKLER = {
  makine: ['Takıldım, şu an ne yapmalıyım?', 'Bu modelde çakışan parça var mı?', 'Sac açınımı nasıl alınır?', 'Seçili parçayı nasıl üretirim?', 'Modelin ağırlığı ne kadar?', 'Bu parça 100 kg taşır mı?'],
  tekstil: ['Takıldım, şu an ne yapmalıyım?', 'Yeni koleksiyon nasıl başlatılır?', 'Beden tablosu nasıl girilir?', 'Föy (teknik paket) nasıl çıkarılır?', 'Doğrulamadaki uyarılar ne demek?'],
  ayakkabi: ['Takıldım, şu an ne yapmalıyım?', 'Stampadan kalıp nasıl çıkarılır?', 'Numaralandırma nasıl yapılır?', 'Kesim yerleşimi nasıl yapılır?', 'Kalıbı nasıl yazdırırım?'],
};
const BOLUM_AD = { makine: '', tekstil: ' · Tekstil', ayakkabi: ' · Ayakkabı' };
const ARAC_ADI = {
  rehber_ara: '📖 Rehbere baktı', komut_ara: '⌘ Komutlara baktı', ekran_durumu: '👀 Ekrana baktı', proje_ozeti: '🗂 Projeyi okudu',
  parca_bilgisi: '🔍 Parçayı inceledi', montaj_kontrol: '🧩 Montajı kontrol etti', agirlik_hesapla: '⚖ Ağırlığı hesapladı',
  uretilebilirlik: '🏭 Üretilebilirliği kontrol etti', kalip_analizi: '🧪 Kalıp analizi yaptı', parca_dayanim: '💪 Dayanıma baktı',
  arac_ac: '↗ Kısayol hazırladı', parca_goster: '🎯 Parçayı işaretledi', model_duzenleme_oner: '✏ Değişiklik önerdi',
  yuk_testi: '🔬 Yük testi yaptı', sase_analiz: '📐 Şaseyi 3B inceledi',
};

async function basliklar() {
  let session;
  try { session = await (await import('../hesap/session.js')).validSession(); } catch (_) { /* giriş yok */ }
  if (!session?.access_token) { const e = new Error('AI Mühendis için önce Google ile giriş yap (Menü → Hesap).'); e.giris = true; throw e; }
  return { 'content-type': 'application/json', apikey: PUB_KEY, authorization: 'Bearer ' + session.access_token };
}
function oku(ANAHTAR) {
  try {
    const j = JSON.parse(localStorage.getItem(ANAHTAR) || '{}');
    return { konusma: Array.isArray(j.konusma) ? j.konusma : [], kartlar: j.kartlar && typeof j.kartlar === 'object' ? j.kartlar : {}, bildirim: Array.isArray(j.bildirim) ? j.bildirim.filter((x) => typeof x === 'string').slice(-5) : [] };
  } catch (e) { return { konusma: [], kartlar: {}, bildirim: [] }; }
}
function yaz(S, ANAHTAR) {
  const kon = saklanacak(S.konusma), ids = new Set(kon.flatMap((m) => m.content.filter((b) => b.type === 'tool_use').map((b) => b.id)));
  const kartlar = Object.fromEntries(Object.entries(S.kartlar).filter(([k]) => ids.has(k)));
  try { localStorage.setItem(ANAHTAR, JSON.stringify({ konusma: kon, kartlar, bildirim: S.bildirim.slice(-5) })); } catch (e) { /* kota dolu: saklanmaz */ }
}
export const baglamIzni = () => { try { return localStorage.getItem(IZIN) !== '0'; } catch (e) { return true; } };
const izinYaz = (v) => { try { localStorage.setItem(IZIN, v ? '1' : '0'); } catch (e) { /* */ } };

let acik = null;
export function openMuhendis(api) {
  if (acik) { if (acik.kucukMu()) acik.goster(); else acik.kapat(); return; }
  let kucuk = false, cip = null;   // çalışırken küçültülmüş panel ve köşedeki çip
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
#muh .ekc{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;background:#172036;border:1px solid #334155;border-radius:8px;padding:4px 8px;max-width:220px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#muh.gizli,#muh.kucuk{display:none}
#muh-cip{position:fixed;z-index:61;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));max-width:min(78vw,360px);font:600 14px/1.3 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#fff;background:#4c1d95;border:1px solid #7c3aed;border-radius:999px;padding:10px 14px;box-shadow:0 6px 24px #000a;cursor:pointer;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#muh-cip.bitti{background:#14532d;border-color:#22c55e}#muh-cip.hata{background:#7f1d1d;border-color:#ef4444}
#muh-onz{position:fixed;z-index:61;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));background:#0b1220f2;color:#e5e7eb;border:1px solid #7c3aed;border-radius:14px;padding:10px 12px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 8px 30px #000a}
@media (min-width:1000px){#muh-onz{left:auto;width:420px;right:12px}}
#muh-onz b{font-size:15px}#muh-onz .r{display:flex;gap:8px;margin-top:8px}#muh-onz button{font:inherit;font-weight:700;color:#fff;border:0;border-radius:9px;padding:8px 12px;cursor:pointer;background:#1e293b}#muh-onz button.ana{background:#7c3aed}
#muh-onz .lj{display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#cbd5e1;margin-top:4px}#muh-onz .lj i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
#muh .orn{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#muh .orn button{background:#172036;font-weight:500;font-size:13.5px}
#muh .dus{display:flex;align-items:center;gap:8px;color:#c4b5fd;font-size:13.5px;margin:8px 0}#muh .dus i{width:8px;height:8px;border-radius:50%;background:#a78bfa;animation:muhn 1s infinite alternate}
@keyframes muhn{from{opacity:.25}to{opacity:1}}`;
    document.head.appendChild(st);
  }
  const bolum = api.bolum || 'makine', ANAHTAR = anahtar(bolum), makine = bolum === 'makine';
  const S = { bildirim: [], ...oku(ANAHTAR), calisiyor: false, iptal: null, ekler: [], hazirlaniyor: '', hata: '', durum: '', onizleme: null, yerel: [], bekleyen: null };
  // internetsiz sorulan soru: internet gelince yapay zekâya kendiliğinden gider (cihazda saklanır)
  const BEKLEYEN = ANAHTAR + ':bekleyen';
  try { S.bekleyen = localStorage.getItem(BEKLEYEN) || null; } catch (e) { /* */ }
  const bekleyenYaz = () => { try { if (S.bekleyen) localStorage.setItem(BEKLEYEN, S.bekleyen); else localStorage.removeItem(BEKLEYEN); } catch (e) { /* */ } };
  const root = document.createElement('div');
  root.id = 'muh';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'AI Mühendis');
  root.innerHTML = `<div class="hd"><b>🤖 AI Mühendis${BOLUM_AD[bolum] || ''}</b><button class="izin" data-a="izin"></button><button data-a="yeni" title="Yeni konuşma">＋ Yeni</button><button data-a="kapat" aria-label="Kapat">✕</button></div>
<div class="ak" id="muh-ak"></div>
<div class="gir"><div class="fotolar" id="muh-fotolar"></div><textarea id="muh-k" maxlength="4000" placeholder="Sor: nasıl yaparım, neden olmuyor, bu parça dayanır mı…"></textarea>
<div class="gr"><button data-a="foto" title="Fotoğraf, PDF ya da video ekle" aria-label="Dosya ekle">📎</button><span class="bos muted" id="muh-durum"></span><button class="ana" data-a="gonder" id="muh-gonder">Gönder</button></div>
<input type="file" id="muh-dosya" accept="image/*,application/pdf,.pdf,video/*" multiple style="display:none"></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);

  const izinCiz = () => { const b = root.querySelector('[data-a="izin"]'); const on = baglamIzni(); b.className = 'izin' + (on ? ' on' : ''); b.textContent = on ? '📎 Projemi görür' : '🚫 Projemi görmez'; b.title = on ? 'Proje özeti ve analiz sonuçları yapay zekâya gönderilir. Kapatmak için dokun.' : 'Yalnız genel sorular cevaplanır. Açmak için dokun.'; };

  function kartHtml(id) {
    const K = S.kartlar[id]; if (!K) return '';
    if (K.tur === 'ac') return `<div class="kart"><button class="yesil" data-a="ac" data-k="${esc(id)}">↗ ${esc(K.veri.etiket)}</button></div>`;
    if (K.tur === 'hazir') {
      const d = K.durum || 'bekliyor';
      const alt = d === 'bekliyor' ? '<div class="r"><button class="ana" data-a="hazir-ekle" data-k="' + esc(id) + '">＋ Hazır parçayı ekle</button><button data-a="vazgec" data-k="' + esc(id) + '">Vazgeç</button></div><div class="muted">Uygulamanın hazır 3B kütüphanesindeki geometri eklenecek. Model yalnız onayından sonra değişir.</div>'
        : d === 'uygulandi' ? '<div class="ok">✓ Hazır eleman modele eklendi.</div><div class="r"><button data-a="geri" data-k="' + esc(id) + '">↶ Geri al</button></div>'
        : d === 'geri' ? '<div class="muted">↶ Geri alındı.</div>' : d === 'eski' ? '<div class="err">Model öneriden sonra değişti. Yeniden öneri iste.</div>' : '<div class="muted">Vazgeçildi.</div>';
      return '<div class="kart"><b>⚙ Hazır makine elemanı</b><div class="sat">' + esc(K.veri.ad || '') + '</div><div class="sat">' + esc(K.veri.not || '') + '</div>' + alt + '</div>';
    }
    if (K.tur === 'goster') return `<div class="kart"><button data-a="goster" data-k="${esc(id)}">🎯 ${esc(K.veri.etiket)}</button></div>`;
    if (K.tur === 'oneri') {
      const sat = oneriSatirlari(K.veri, api.parcalar(), api.parcaAdi);
      const d = K.durum || 'bekliyor';
      const alt = d === 'bekliyor' ? `<div class="r">${api.oneriOnizle ? `<button data-a="onizle" data-k="${esc(id)}">👁 Önizle</button>` : ''}<button class="ana" data-a="uygula" data-k="${esc(id)}">✓ Uygula</button><button data-a="vazgec" data-k="${esc(id)}">Vazgeç</button></div><div class="muted" style="margin-top:6px">Uygulamadan önce model değişmez; Önizle değişikliği modelde renkli gösterir, kaydetmez. Uygulanınca "Geri al" ile döner.</div>`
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
    cipCiz();
    const ak = $('muh-ak');
    let h = '';
    if (!S.konusma.length && !S.yerel.length) {
      h += makine ? `<div class="m y"><div class="b"><p><b>Merhaba!</b> Uygulamada takıldığın yerde, çiziminle ya da üretimle ilgili her soruda yardım ederim.</p>
<ul><li>"Nasıl yaparım" sorularını uygulamanın kendi rehberinden, gerçek menü adlarıyla anlatırım.</li><li>Projeni görmeme izin verirsen çakışma, ağırlık, üretilebilirlik, kalıp ve yük testi gibi kontrolleri uygulamanın kendi hesaplarıyla yaparım; tahminleri ayrıca belirtirim.</li><li>Modelde değişiklik yalnız önerilir; önce 👁 Önizle ile görebilirsin, sen "Uygula"ya basmadan hiçbir şey değişmez.</li><li>📎 ile fotoğraf, PDF teknik resim ya da video ekleyebilirsin.</li></ul>
<p class="muted">Projeni görme izni açıkken proje özeti ve analiz sonuçları yapay zekâ hizmetine gönderilir; sohbet bu cihazda saklanır.</p></div></div>`
        : `<div class="m y"><div class="b"><p><b>Merhaba!</b> ${bolum === 'tekstil' ? 'Tekstil ve Moda' : 'Ayakkabı'} bölümünde takıldığın yerde yardım ederim.</p>
<ul><li>"Nasıl yaparım" sorularını uygulamanın kendi rehberinden, gerçek sekme adlarıyla anlatırım.</li><li>Projeni görmeme izin verirsen ekrandaki uyarıları ve projendeki bilgileri okuyup yorumlarım.</li><li>Bu bölümde projende değişiklik yapmam; ne yapacağını adım adım anlatırım.</li><li>📎 ile fotoğraf, PDF ya da video ekleyebilirsin.</li></ul>
<p class="muted">Projeni görme izni açıkken proje bilgisi ve ekrandaki metin yapay zekâ hizmetine gönderilir; sohbet bu cihazda saklanır.</p></div></div>`;
      h += `<div class="orn">${(ORNEKLER[bolum] || ORNEKLER.makine).map((o) => `<button data-a="ornek" data-t="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    }
    // kısayol düğmeleri (aç / göster) o sorunun cevabının altında toplanır; öneri kartı yerinde kalır
    let kisayol = '';
    const bosalt = () => { h += kisayol; kisayol = ''; };
    const yerelHtml = (y) => `<div class="m k"><div class="b">${esc(y.soru)}</div></div><div class="m y"><div class="b"><div class="muted" style="margin-bottom:6px">${esc(NEDEN_BASLIK[y.neden] || '')}</div>${y.cevap == null ? '<div class="muted">Telefonda hesaplanıyor…</div>' : bicimle(y.cevap)}${S.bekleyen && y.bekle && S.bekleyen === y.soru ? '<div class="muted" style="margin-top:6px;color:#fcd34d">⏳ Soru bekliyor: internet gelince gönderilecek.</div>' : ''}</div></div>`;
    const yerelYaz = (i) => { const ys = S.yerel.filter((y) => (i < 0 ? y.sonra >= S.konusma.length : y.sonra === i)); if (ys.length) { bosalt(); h += ys.map(yerelHtml).join(''); } };
    for (const [mi, m] of S.konusma.entries()) {
      yerelYaz(mi);
      if (m.meta && m.meta.gizli) continue;
      if (m.role === 'user') {
        if (m.content.some((b) => b.type === 'tool_result')) continue;
        bosalt();
        const metin = m.content.filter((b) => b.type === 'text' && !(m.meta && m.meta.not === b.text)).map((b) => b.text).join('\n');
        const vid = !!(m.meta && m.meta.video), ks = vid ? 40 : 64;
        const foto = m.content.filter((b) => b.type === 'image').map((b) => `<img src="data:${esc(b.source.media_type)};base64,${esc(b.source.data)}" style="width:${ks}px;height:${ks}px;object-fit:cover;border-radius:6px;margin:2px">`).join('');
        const belge = m.content.filter((b) => b.type === 'document').map((b) => `<span class="ekc">📄 ${esc(b.title || 'PDF')}</span>`).join(' ');
        const gorunen = metin.split('\n').filter((x) => !/^\[Ek (PDF|video):/.test(x)).map((x) => x.replace(/^\[Ek video: [^\]]*\]$/, '')).join('\n')
          .replace(/^\[Kullanıcı bir (fotoğraf|PDF|video) ekledi[^\]]*\]$/gm, (x) => x.slice(1, -1));
        const vidYazi = vid ? `<div class="muted" style="color:#c7d2fe">🎬 ${esc((m.content.find((b) => b.type === 'text' && /^\[Ek video/.test(b.text)) || {}).text || '').replace(/^\[Ek video: /, '').replace(/\. Videodan.*$/, '')}</div>` : '';
        h += `<div class="m k" data-dil="yok"><div class="b">${belge ? '<div style="margin-bottom:4px">' + belge + '</div>' : ''}${vidYazi}${foto ? '<div>' + foto + '</div>' : ''}${esc(gorunen.trim())}</div></div>`;
      } else {
        const cipler = m.content.filter((b) => b.type === 'tool_use').map((b) => `<span class="cip">${esc(ARAC_ADI[b.name] || b.name)}</span>`).join('');
        const metin = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
        const cagri = m.content.filter((b) => b.type === 'tool_use');
        if (metin.trim()) h += `<div class="m y" data-dil="yok"><div class="b">${bicimle(metin)}</div></div>`;
        if (cipler) h += `<div class="m">${cipler}</div>`;
        h += cagri.filter((b) => ['model_duzenleme_oner','hazir_eleman_oner'].includes(b.name)).map((b) => kartHtml(b.id)).join('');
        kisayol += cagri.filter((b) => !['model_duzenleme_oner','hazir_eleman_oner'].includes(b.name)).map((b) => kartHtml(b.id)).join('');
      }
    }
    yerelYaz(-1);
    if (!S.calisiyor) bosalt();
    if (S.calisiyor) h += `<div class="dus"><i></i><span>${esc(S.durum || 'Düşünüyor…')}</span><button data-a="durdur" style="margin-left:auto">■ Durdur</button></div>`;
    if (S.hata) h += `<div class="m y"><div class="b err">${esc(S.hata)}</div></div>`;
    ak.innerHTML = h;
    const sil = (i) => `<button data-a="fotosil" data-i="${i}" style="position:absolute;top:-6px;right:-6px;padding:0 6px;border-radius:999px;font-size:12px" aria-label="Eki kaldır">✕</button>`;
    $('muh-fotolar').innerHTML = S.ekler.map((f, i) => (f.tur === 'pdf' ? `<span style="position:relative;padding-top:6px"><span class="ekc">${esc(ekEtiketi(f))}</span>${sil(i)}</span>`
      : `<span style="position:relative">${f.kucuk ? `<img src="${f.kucuk}">` : ''}${f.tur === 'video' ? `<span class="ekc" style="position:absolute;left:0;bottom:0;font-size:10.5px;padding:1px 4px">${esc(ekEtiketi(f))}</span>` : ''}${sil(i)}</span>`)).join('');
    $('muh-gonder').disabled = S.calisiyor || !!S.hazirlaniyor;
    const say = (t) => S.ekler.filter((e) => e.tur === t).length;
    $('muh-durum').textContent = S.hazirlaniyor || [[say('foto'), 'fotoğraf'], [say('pdf'), 'PDF'], [say('video'), 'video']].filter(([n]) => n).map(([n, a]) => n + ' ' + a).join(', ');
    izinCiz();
    if (asagi && (S.konusma.length || S.yerel.length)) ak.scrollTop = ak.scrollHeight;
  }

  // Yapay zekâ olmadan cevap: soru telefondaki hesaplarla ve rehberle cevaplanır (muhendis/cevrimdisi.js)
  async function yerelSor(metin, neden, bekle) {
    const y = { soru: metin, neden, bekle, sonra: S.konusma.length, cevap: null };
    S.yerel.push(y); S.hata = '';
    if (bekle) { S.bekleyen = metin; bekleyenYaz(); }
    ciz();
    try { y.cevap = await yerelCevap(metin, api.araclar); } catch (e) { y.cevap = 'Telefondaki hesap yapılamadı: ' + ((e && e.message) || e); }
    if (acik && acik.S === S) ciz();
  }

  async function gonder(otomatik = false) {
    if (S.calisiyor) return;
    const metin = $('muh-k').value.trim();
    if (S.hazirlaniyor) return;
    if (!metin && !S.ekler.length) { $('muh-k').focus(); return; }
    const yalnizYazi = !!metin && !S.ekler.length;
    // ücretsiz sürüm (hesap/guard.js): AI paket ya da deneme süresi ister; soru telefondaki hesaplarla cevaplanır
    const yetki = window.__cizimYetki;
    if (yetki && !yetki.izin('ai')) {
      if (yalnizYazi) { $('muh-k').value = ''; yerelSor(metin, 'ucretli', false); }
      yetki.yukselt('ai');
      return;
    }
    // internet yok: hemen telefondaki hesaplarla cevap, soru internet gelince gider
    if (navigator.onLine === false && yalnizYazi && !otomatik) { $('muh-k').value = ''; yerelSor(metin, 'internet', true); return; }
    let h;
    try { h = await basliklar(); } catch (e) {
      if (e.giris && yalnizYazi && !otomatik) { $('muh-k').value = ''; yerelSor(metin, 'giris', false); return; }
      S.hata = e.message; ciz(); return;
    }
    if (otomatik || S.bekleyen === metin) { S.bekleyen = null; bekleyenYaz(); }
    const icerik = ekBloklari(S.ekler), video = S.ekler.some((e) => e.tur === 'video');
    // önceki öneri kartlarında kullanıcının verdiği karar yapay zekâya not olarak gider
    // hazır komple makine istenince yapay zekâ kütüphanede olduğunu bilsin (yoksa kutulardan çizmeye kalkıyordu)
    if (api.hazirElemanEkle && /makin[ea]|konvey|ekstr[üu]der|flow/i.test(metin) && /ekle|getir|bul|koy|yükle|aç|hazır/i.test(metin)) S.bildirim.push('[Bilgi: uygulamada komple hazır makineler var. hazir_eleman_katalog ile makine adını ara; "makine" türündeki kaydı hazir_eleman_oner ile öner (olcu = kayıttaki anahtar, konum verme: modelin yanına eklenir). Makineyi parçalardan çizme.]');
    if (window.__dil && window.__dil.dil !== 'tr') S.bildirim.push('[Bilgi: kullanıcının uygulama dili ' + window.__dil.diller[window.__dil.dil] + '. Answer in ' + window.__dil.diller[window.__dil.dil] + ' (card notes too), unless the user writes in another language. Tool results and the guide are Turkish; the menus on the user\'s screen are shown in English, so give the English menu names. Use international engineering terms.]');
    const not = S.bildirim.splice(0).join(' ');
    if (not) icerik.push({ type: 'text', text: not });
    icerik.push({ type: 'text', text: metin || (S.ekler.some((e) => e.tur === 'pdf') ? 'Bu PDF\'e bak.' : video ? 'Bu videoya bak.' : 'Bu fotoğrafa bak.') });
    const meta = { ...(not ? { not } : {}), ...(video ? { video: true } : {}) };
    const soruMesaji = { role: 'user', content: icerik, ...(Object.keys(meta).length ? { meta } : {}) };
    S.konusma.push(soruMesaji);
    let cagri = 0;
    $('muh-k').value = ''; S.ekler = []; S.hata = ''; S.calisiyor = true; S.durum = 'Düşünüyor…';
    const iptal = { var: false }; S.iptal = iptal;
    ciz();
    try {
      const r = await soruCalistir(S.konusma, {
        iptal,
        gonder: async (mesajlar) => {
          const parcaKimlikleri = api.parcalar ? api.parcalar().map((q) => q.id) : [];
          await aiOnayZorunlu();
          let res;
          cagri++;
          try { res = await fetch(ENDPOINT, { method: 'POST', headers: h, body: JSON.stringify({ mesajlar, parcaKimlikleri, bolum }) }); } catch (_) { throw Object.assign(new Error(AG_HATASI), { ag: true }); }
          const j = await res.json().catch(() => ({}));
          if (!res.ok || !j.ok) throw Object.assign(new Error(aiHata(res.status, j)), { status: res.status, kod: j && j.kod });
          return j;
        },
        aracCalistir: (ad, girdi, kimlik) => api.araclar.calistir(ad, girdi, kimlik),
        olay: (tur, veri) => {
          if (tur === 'arac') S.durum = (ARAC_ADI[veri.name] || veri.name).replace(/^\S+\s/, '') + '…';
          if (tur === 'yanit') S.durum = 'Düşünüyor…';
          ciz();
        },
      });
      if (r.durum === 'bitti') muhendislikOlayi('ai_yanit', { anahtar: 'ai:' + S.konusma.length });   // Motion Link: saate "AI HAZIR"
      if (r.durum === 'sinir') S.hata = 'Soru çok uzun sürdü (çok fazla adım). Daha dar bir soru sor.';
      if (r.bitis === 'max_tokens') S.hata = 'Yanıt uzun olduğu için kesildi. "devam et" yazabilirsin.';
    } catch (e) {
      const neden = yerelNeden(e);
      // ilk istekte yapay zekâya ulaşılamadıysa (internet, kredi, hak, paket): soru konuşmadan çıkar, telefonda cevaplanır
      if (neden && yalnizYazi && cagri <= 1 && S.konusma[S.konusma.length - 1] === soruMesaji && !otomatik) {
        S.konusma.pop();
        if (not) S.bildirim.unshift(not);
        S.calisiyor = false; S.iptal = null;
        yerelSor(metin, neden, neden === 'internet');
      } else if (otomatik && neden === 'internet' && cagri <= 1 && S.konusma[S.konusma.length - 1] === soruMesaji) {
        S.konusma.pop();   // internet yine gitti: soru beklemeye devam eder
        if (not) S.bildirim.unshift(not);
        S.bekleyen = metin; bekleyenYaz();
      } else S.hata = e.message || String(e);
    } finally {
      konusmaKapat(S.konusma);
      S.calisiyor = false; S.iptal = null;
      yaz(S, ANAHTAR); ciz();
    }
  }

  const kartAyarla = (id, d) => { S.kartlar[id] = { ...S.kartlar[id], ...d }; yaz(S, ANAHTAR); ciz(false); };
  // araç katmanı kart / düğme eklemek için bu paneli kullanır
  api.araclar.dugmeHedef = (tur, veri, kimlik) => { S.kartlar[kimlik] = { tur, veri, durum: ['oneri','hazir'].includes(tur) ? 'bekliyor' : undefined, iz: ['oneri','hazir'].includes(tur) ? api.modelIzi() : undefined }; if (tur === 'oneri') muhendislikOlayi('ai_oneri', { anahtar: 'oneri:' + kimlik }); };

  root.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a, k = el.dataset.k;
    if (a === 'kapat') { kapat(); return; }
    if (a === 'izin') { izinYaz(!baglamIzni()); api.toast(baglamIzni() ? 'AI Mühendis projeni görebilir' : 'AI Mühendis projeni görmeyecek'); ciz(false); return; }
    if (a === 'yeni') { if (S.calisiyor) return; S.konusma = []; S.kartlar = {}; S.hata = ''; S.bildirim = []; S.yerel = []; S.bekleyen = null; bekleyenYaz(); yaz(S, ANAHTAR); ciz(); return; }
    if (a === 'ornek') { $('muh-k').value = el.dataset.t; gonder(); return; }
    if (a === 'gonder') { gonder(); return; }
    if (a === 'durdur') { if (S.iptal) S.iptal.var = true; S.durum = 'Durduruluyor…'; ciz(); return; }
    if (a === 'foto') { if (!S.hazirlaniyor) $('muh-dosya').click(); return; }
    if (a === 'fotosil') { S.ekler.splice(+el.dataset.i, 1); ciz(false); return; }
    const K = k && S.kartlar[k]; if (!K) return;
    if (a === 'ac') { if (K.veri.sekme) api.sekmeAc(K.veri.sekme); else if (K.veri.komut) api.komutCalistir(K.veri.komut); if (matchMedia('(max-width:999px)').matches) kapat(); return; }
    if (a === 'goster') { api.parcaGoster(K.veri.id); if (matchMedia('(max-width:999px)').matches) kapat(); return; }
    if (a === 'hazir-ekle' && K.tur === 'hazir' && K.durum !== 'uygulandi') {
      if (K.iz && K.iz !== api.modelIzi()) { kartAyarla(k, { durum: 'eski' }); return; }
      try {
        const r = api.hazirElemanEkle ? api.hazirElemanEkle(K.veri.o, K.veri.yer, K.veri.yerler) : null;
        if (!r) { api.toast('Hazır eleman eklenemedi'); return; }
        kartAyarla(k, { durum: 'uygulandi' });
        S.bildirim.push('[Bilgi: kullanıcı hazır katalog elemanını modele ekledi.]');
      } catch (e) { api.toast('Hazır eleman eklenemedi: ' + (e.message || e)); }
      return;
    }
    if (a === 'onizle' && K.durum === 'bekliyor') { onizlemeAc(k); return; }
    if (a === 'uygula' && K.durum === 'bekliyor') {
      onizlemeBitir();
      if (K.iz && K.iz !== api.modelIzi()) { kartAyarla(k, { durum: 'eski' }); S.bildirim.push('[Bilgi: son önerin uygulanmadı çünkü model öneriden sonra değişti.]'); return; }
      let r;
      try { r = api.oneriUygula(K.veri); } catch (e) { r = { ok: false, yazi: 'Uygulanamadı: ' + e.message }; }
      kartAyarla(k, r.ok ? { durum: 'uygulandi', yazi: r.yazi } : { durum: 'hata', yazi: r.yazi });
      S.bildirim.push(r.ok ? '[Bilgi: kullanıcı önerdiğin değişikliği uyguladı.]' : '[Bilgi: önerdiğin değişiklik uygulanamadı: ' + (r.yazi || '') + ']');
      return;
    }
    if (a === 'vazgec' && K.durum === 'bekliyor') { onizlemeBitir(); kartAyarla(k, { durum: 'vazgec' }); S.bildirim.push('[Bilgi: kullanıcı önerdiğin değişikliği uygulamadı.]'); return; }
    if (a === 'geri' && K.durum === 'uygulandi') { api.geriAl(); kartAyarla(k, { durum: 'geri' }); S.bildirim.push('[Bilgi: kullanıcı uyguladığı değişikliği geri aldı.]'); }
  });
  $('muh-k').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(min-width:1000px)').matches) { e.preventDefault(); gonder(); } });
  $('muh-dosya').addEventListener('change', async (e) => {
    const secilen = [...(e.target.files || [])];
    e.target.value = '';
    const say = (t) => S.ekler.filter((x) => x.tur === t).length, sinir = { foto: SINIR_EK.FOTO, pdf: SINIR_EK.PDF, video: SINIR_EK.VIDEO };
    for (const f of secilen) {
      const tur = ekTuru(f);
      if (!tur) { api.toast('Bu dosya eklenemez: yalnız fotoğraf, PDF ya da video'); continue; }
      if (say(tur) >= sinir[tur]) { api.toast(tur === 'foto' ? 'Bir mesajda en çok ' + SINIR_EK.FOTO + ' fotoğraf' : tur === 'pdf' ? 'Bir mesajda en çok ' + SINIR_EK.PDF + ' PDF' : 'Bir mesajda tek video'); continue; }
      S.hazirlaniyor = tur === 'video' ? 'Video karelere ayrılıyor…' : tur === 'pdf' ? 'PDF okunuyor…' : 'Fotoğraf hazırlanıyor…'; ciz(false);
      try {
        const ek = tur === 'foto' ? await fotoHazirla(f) : tur === 'pdf' ? await pdfHazirla(f) : await videoHazirla(f, (i, n) => { S.hazirlaniyor = 'Video karelere ayrılıyor… ' + (i + 1) + '/' + n; const d = $('muh-durum'); if (d) d.textContent = S.hazirlaniyor; });
        if (acik && acik.S === S) S.ekler.push(ek);
      } catch (er) { api.toast(er.message || 'Dosya eklenemedi'); }
      S.hazirlaniyor = '';
    }
    if (acik && acik.S === S) ciz(false);
  });

  // ---- önizleme: öneri modelde renkli gösterilir, kaydedilmez; panel gizlenir, üstte bir şerit kalır ----
  let engel = null;
  function onizlemeAc(k) {
    const K = S.kartlar[k];
    if (!K || !api.oneriOnizle) return;
    if (K.iz && api.modelIzi && K.iz !== api.modelIzi()) { kartAyarla(k, { durum: 'eski' }); S.bildirim.push('[Bilgi: son önerin uygulanmadı çünkü model öneriden sonra değişti.]'); return; }
    onizlemeBitir();
    const satir = oneriSatirlari(K.veri, api.parcalar(), api.parcaAdi);   // eski değerler önizlemeden önce okunur
    let r;
    try { r = api.oneriOnizle(K.veri); } catch (e) { r = { ok: false, yazi: e.message }; }
    if (!r || !r.ok) { api.toast((r && r.yazi) || 'Önizleme gösterilemedi'); return; }
    S.onizleme = k;
    root.classList.add('gizli');
    const band = document.createElement('div');
    band.id = 'muh-onz'; band.setAttribute('role', 'dialog'); band.setAttribute('aria-label', 'Öneri önizlemesi');
    band.innerHTML = `<b>👁 Önizleme</b> <span style="color:#94a3b8">— model henüz değişmedi</span>
<div class="lj"><span><i style="background:#22c55e"></i>eklenen</span><span><i style="background:#f59e0b"></i>değişen</span><span><i style="background:#ef4444"></i>silinen / eski hâli</span></div>
<div style="font-size:13px;margin-top:4px;max-height:7.5em;overflow:auto">${satir.slice(0, 8).map((x) => `<div>${esc(x)}</div>`).join('')}${satir.length > 8 ? `<div>… +${satir.length - 8}</div>` : ''}</div>
<div class="r"><button class="ana" data-o="uygula">✓ Uygula</button><button data-o="kapat">✕ Kapat</button></div>`;
    document.body.appendChild(band);
    band.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-o]'); if (!b) return;
      const kk = S.onizleme;
      onizlemeBitir();
      if (b.dataset.o === 'uygula' && kk) { const bt = root.querySelector(`[data-a="uygula"][data-k="${CSS.escape(kk)}"]`); if (bt) bt.click(); }
    });
    // önizleme sırasında yalnız çizim alanı (döndürme / yakınlaştırma) ve şerit kullanılabilir: model düzenlenemez
    const izin = (t) => band.contains(t) || (api.tuval && (t === api.tuval || api.tuval.contains(t)));
    const dur = (ev) => { if (!izin(ev.target)) { ev.stopPropagation(); ev.preventDefault(); } };
    const tus = (ev) => { if (ev.key === 'Escape') onizlemeBitir(); else if (!band.contains(ev.target)) { ev.stopPropagation(); ev.preventDefault(); } };
    engel = { dur, tus };
    for (const t of ['pointerdown', 'click', 'dblclick', 'contextmenu', 'touchstart']) document.addEventListener(t, dur, { capture: true, passive: false });
    document.addEventListener('keydown', tus, true);
  }
  function onizlemeBitir() {
    if (engel) { for (const t of ['pointerdown', 'click', 'dblclick', 'contextmenu', 'touchstart']) document.removeEventListener(t, engel.dur, true); document.removeEventListener('keydown', engel.tus, true); engel = null; }
    const band = document.getElementById('muh-onz'); if (band) band.remove();
    if (S.onizleme) { S.onizleme = null; try { api.onizlemeKapat && api.onizlemeKapat(); } catch (e) { /* */ } }
    root.classList.remove('gizli');
  }
  // internet gelince bekleyen soru kendiliğinden gönderilir
  const cevrimici = () => {
    if (!S.bekleyen || S.calisiyor || !acik || acik.S !== S || navigator.onLine === false) return;
    const t = S.bekleyen;
    S.bekleyen = null; bekleyenYaz();   // aynı anda gelen ikinci "online" olayı soruyu iki kez göndermesin
    $('muh-k').value = t;
    gonder(true);
  };
  window.addEventListener('online', cevrimici);
  // Çalışırken ✕: yapay zekâ durmaz, panel küçülür (kullanıcı modeli izler); köşedeki çipe dokununca geri açılır.
  // Durdurmak için paneldeki "■ Durdur" düğmesi. Çalışmıyorken ✕ paneli kapatır.
  function cipCiz() {
    if (!kucuk) { if (cip) { cip.remove(); cip = null; } return; }
    if (!cip) { cip = document.createElement('button'); cip.id = 'muh-cip'; cip.type = 'button'; cip.addEventListener('click', goster); document.body.appendChild(cip); }
    const bitti = !S.calisiyor, hata = bitti && !!S.hata;
    cip.textContent = !bitti ? '🤖 AI çalışıyor: ' + (S.durum || 'Düşünüyor…') + ' · aç' : hata ? '⚠ AI Mühendis: bir sorun çıktı · aç' : '✓ AI Mühendis cevap verdi · aç';
    cip.classList.toggle('bitti', bitti && !hata); cip.classList.toggle('hata', hata);
    cip.setAttribute('aria-label', cip.textContent);
  }
  function kucult() { onizlemeBitir(); kucuk = true; root.classList.add('kucuk'); cipCiz(); }
  function goster() { kucuk = false; root.classList.remove('kucuk'); cipCiz(); ciz(); }
  function kapat() {
    if (S.calisiyor) { kucult(); return; }
    kucuk = false; cipCiz();
    onizlemeBitir(); if (S.iptal) S.iptal.var = true; yaz(S, ANAHTAR); window.removeEventListener('online', cevrimici); root.remove(); acik = null; api.araclar.dugmeHedef = null;
  }
  acik = { kapat, S, onizlemeBitir, goster, kucukMu: () => kucuk };
  ciz();
  if (S.bekleyen && navigator.onLine !== false) setTimeout(cevrimici, 400);
  setTimeout(() => { if (!matchMedia('(max-width:999px)').matches) $('muh-k').focus(); }, 50);
  return acik;
}
export const muhendisAcikMi = () => !!acik;
