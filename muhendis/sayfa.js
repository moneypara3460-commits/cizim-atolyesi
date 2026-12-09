// Tekstil ve ayakkabı sayfalarına AI Mühendis düğmesini ekler. Bölüm, betik adresindeki ?b= ile gelir.
// <script type="module" src="./muhendis/sayfa.js?b=tekstil&v=…"></script>
// Bu bölümlerde yapay zekâ projeyi okur ve yönlendirir; projede değişiklik yapmaz.
import { openMuhendis, baglamIzni } from './ui.js?v=20261209b';
import { sayfaAraclari } from './araclar.js?v=20261205a';
import { ara, dizinle } from '../yardim/ara.js?v=20261129a';
import { KONULAR } from '../yardim/konular.js?v=20261209b';

const bolum = new URL(import.meta.url).searchParams.get('b') === 'ayakkabi' ? 'ayakkabi' : 'tekstil';
const $ = (s) => document.querySelector(s);

// son uyarılar: sayfanın #toast öğesine yazılanlar izlenir
const mesajlar = [];
function toastIzle() {
  const t = $('#toast'); if (!t || toastIzle.on) return; toastIzle.on = true;
  new MutationObserver(() => { const m = (t.textContent || '').trim(); if (m && (!mesajlar.length || mesajlar[mesajlar.length - 1].metin !== m)) { mesajlar.push({ metin: m.slice(0, 300), zaman: Date.now() }); if (mesajlar.length > 6) mesajlar.shift(); } }).observe(t, { childList: true, characterData: true, subtree: true });
}
function bildir(m) {
  const t = $('#toast'); if (!t) return;
  t.textContent = m; t.style.opacity = '1';
  clearTimeout(bildir.z); bildir.z = setTimeout(() => { t.style.opacity = '0'; }, 2800);
}

let dizin = null;
function rehber(q) {
  if (!dizin) dizin = KONULAR.map(dizinle);
  return ara(q, dizin, { en: 5, bolum }).map((r) => { const k = r.k || r; return { baslik: k.baslik, ozet: k.ozet, adimlar: k.adimlar, ipucu: k.ipucu }; });
}

const AYK_SAYFA = () => [...document.querySelectorAll('#nav [data-page]')].map((b) => ({ anahtar: b.dataset.page, ad: (b.textContent || '').replace(/^\d+/, '').trim() }));
function durum() {
  if (bolum === 'tekstil') { try { return window.__txDurum ? window.__txDurum() : null; } catch (e) { return null; } }
  const A = window.__ayk;
  return A && A.S ? { gorunum: A.S.page, sekme: A.S.page, sekmeler: AYK_SAYFA(), proje: A.S.p || null } : null;
}
function sekmeler() { const d = durum(); return d && Array.isArray(d.sekmeler) ? d.sekmeler : []; }

function ekran() {
  const d = durum() || {}, ana = $('#main');
  const gorunen = ana ? (ana.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 2500) : '';
  const dugmeler = ana ? [...ana.querySelectorAll('button, a.btn, [role="button"]')].filter((b) => b.offsetParent !== null).map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 60) : [];
  const ss = sekmeler(), acik = ss.find((x) => x.anahtar === d.sekme);
  return {
    bolum: bolum === 'tekstil' ? 'Tekstil ve Moda' : 'Ayakkabı Modelhanesi',
    sayfa: bolum === 'tekstil' ? (d.gorunum === 'home' ? 'Proje listesi (ana sayfa)' : 'Proje sayfası') : (acik ? acik.ad : d.gorunum),
    acik_sekme: acik ? acik.ad : bolum === 'tekstil' && d.gorunum !== 'home' ? d.sekme : undefined,
    gidilebilir_sekmeler: ss,
    proje_adi: d.proje && d.proje.name ? String(d.proje.name).slice(0, 120) : null,
    dogrulama_bulgulari: Array.isArray(d.dogrulama) && d.dogrulama.length ? d.dogrulama.map((x) => ({ seviye: x.level, metin: String(x.text || x.msg || x.message || '').slice(0, 200) })) : undefined,
    ekranda_gorunen_metin: gorunen, ekrandaki_dugmeler: dugmeler,
    son_mesajlar: mesajlar.map((m) => ({ metin: m.metin, saniye_once: Math.round((Date.now() - m.zaman) / 1000) })).reverse(),
    ekran_duzeni: bolum === 'tekstil'
      ? 'Üstte başlık, 🔎 Nasıl yaparım?, mor AI, 📖 Komut kılavuzu, ⌂ Ana ekran. Proje açıkken içerikte "← Projeler" ve sekme düğmeleri (Koleksiyon, Teknik çizim, Kalıp, Örgü, Renkler, Bedenler, Malzemeler, Föy, Doğrulama, Revizyonlar, Dal araçları; Kalıp yalnız dokuma, Örgü yalnız örme ürünlerde).'
      : 'Üstte başlık, 🔎 Nasıl yaparım?, mor AI, 📖 Komut kılavuzu, ⌂ Ana ekran; altında numaralı sayfa düğmeleri (Projelerim, Yeni Ayakkabı Projesi, Stampa Atölyesi, Saya Parçaları, Malzeme Kütüphanesi, Proje Dosyaları, Numara ve Kesim, Dışa Aktarma, Ayarlar).',
  };
}

function sekmeAc(k) {
  if (bolum === 'tekstil') { const b = document.querySelector(`[data-a="tab"][data-v="${CSS.escape(k)}"]`); if (b) b.click(); else bildir('Önce bir proje aç; sonra bu sekme açılır.'); return; }
  const b = document.querySelector(`#nav [data-page="${CSS.escape(k)}"]`); if (b) b.click(); else bildir('Bu sayfa bulunamadı.');
}

const araclar = sayfaAraclari({
  baglamIzni, rehber, ekran, sekmeler,
  proje: () => { const d = durum(); return d ? d.proje : null; },
  dugme: (tur, veri, kimlik) => { if (araclar.dugmeHedef) araclar.dugmeHedef(tur, veri, kimlik); },
});

export function ac() {
  openMuhendis({ bolum, araclar, sekmeAc, toast: bildir, komutCalistir: () => {}, parcaGoster: () => {} });
}

function dugme() {
  if ($('#b-muhendis')) return;
  const yer = $('#b-yardim') || $('#to-guide') || $('#to-home');
  const ust = yer ? yer.parentElement : $('#top');
  if (!ust) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'b-muhendis'; b.className = 'btn';
  b.title = 'AI Mühendis: sor, yardım etsin'; b.setAttribute('aria-label', 'AI Mühendis');
  b.innerHTML = '<b style="color:#c4b5fd;letter-spacing:.5px">AI</b>';
  b.addEventListener('click', ac);
  if (yer) ust.insertBefore(b, yer); else ust.appendChild(b);
}
toastIzle();
// yardım düğmesi (yardim/sayfa.js) aynı anda eklenir: o eklendikten sonra yanına yerleş
if ($('#b-yardim')) dugme(); else setTimeout(dugme, 0);
