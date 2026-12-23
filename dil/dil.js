// Dil katmanı. Uygulama kodu Türkçe yazılır; başka dil seçiliyse ekrana çıkan metin sözlükten çevrilir.
// Türkçede hiçbir şey çalışmaz (gözlemci kurulmaz, sözlük yüklenmez): davranış ve hız aynı kalır.
// Çevrilen: yazılar, title / placeholder / aria-label / alt / label, kanvasa yazılan yazı (teknik resim, raporlar), onay pencereleri.
// Çevrilmeyen: yazı kutularının içi, [data-dil="yok"] alanlar, dosya içerikleri (DXF, STEP, G-kodu), kayıtlı proje verisi.
// Çeviri için internete ya da yapay zekâya istek atılmaz. Yeni dil: dil/xx.js sözlüğü + motor.js'teki DILLER.
import { motor, dilSec, DILLER, NOKTALI } from './motor.js?v=20261225a';
const ANAHTAR = 'cizim:dil', SURUM = '20261225a';
const NIT = ['title', 'placeholder', 'aria-label', 'alt', 'label'];
const SAYFA_SOZLUK = { en: ['tekstil', 'ayakkabi'] };   // dil/en-tekstil.js, dil/en-ayakkabi.js
const oku = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
// Bu güncellemeden önce uygulamayı Türkçe kullanmış kişi (telefonu İngilizce olabilir): ilk açılışta bir kez belirlenir
const eskiTr = () => { try { let k = oku('cizim:dil-eski'); if (k == null) { k = (oku('cizim:workspace') || oku('cizim:auto')) && Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Istanbul' ? '1' : '0'; localStorage.setItem('cizim:dil-eski', k); } return k === '1'; } catch (e) { return false; } };
const sistem = () => dilSec({ secim: null, diller: navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language], eskiTr: eskiTr() });
let dil = DILLER[oku(ANAHTAR)] ? oku(ANAHTAR) : sistem();
let cevir = (s) => s, gozcu = null;
const yazi = new WeakMap(), nit = new WeakMap();   // düğüm → { tr, son }

const atla = (el) => !el || /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(el.nodeName) || (el.closest && el.closest('[data-dil="yok"],[contenteditable="true"]'));
function yaziCevir(n) {
  const r = yazi.get(n), v = n.data;
  if (r && r.son === v) return;   // kendi yazdığımız
  if (!v || !v.trim() || atla(n.parentElement)) return;
  const y = cevir(v);
  if (y !== v) { yazi.set(n, { tr: v, son: y }); n.data = y; } else if (r) yazi.delete(n);
}
function nitCevir(el, a) {
  const v = el.getAttribute(a); if (!v) return;
  let k = nit.get(el); if (k && k[a] && k[a].son === v) return;
  if (el.closest('[data-dil="yok"]')) return;
  const y = cevir(v); if (y === v) return;
  if (!k) nit.set(el, k = {});
  k[a] = { tr: v, son: y }; el.setAttribute(a, y);
}
function gez(kok, f, g) {
  if (kok.nodeType === 3) { f(kok); return; }
  if (kok.nodeType !== 1 && kok.nodeType !== 9) return;
  const w = document.createTreeWalker(kok, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = kok; n; n = w.nextNode()) { if (n.nodeType === 3) f(n); else if (n.nodeType === 1) for (const a of NIT) if (n.hasAttribute(a)) g(n, a); }
}
const geriYaz = (n) => { const r = yazi.get(n); if (r && r.son === n.data) n.data = r.tr; yazi.delete(n); };
const geriNit = (el, a) => { const k = nit.get(el); if (k && k[a] && k[a].son === el.getAttribute(a)) el.setAttribute(a, k[a].tr); if (k) delete k[a]; };

// kanvas yazıları ve tarayıcı pencereleri (bir kez sarılır; Türkçede cevir metni olduğu gibi döndürür)
if (typeof CanvasRenderingContext2D !== 'undefined') {
  const P = CanvasRenderingContext2D.prototype;
  for (const ad of ['fillText', 'strokeText', 'measureText']) { const o = P[ad]; P[ad] = function (t, ...r) { return o.call(this, dil === 'tr' ? t : cevir(String(t)), ...r); }; }
}
for (const ad of ['alert', 'confirm', 'prompt']) { const o = window[ad]; if (typeof o === 'function') window[ad] = (m, ...r) => o.call(window, dil === 'tr' ? m : cevir(String(m ?? '')), ...r); }

// Sayı ve tarih biçimi: "5.574,8" İngilizcede 5,574 sanılabilir → "5 574.8" (binlik ince boşluk, ISO 80000);
// tarih "23 Dec 2026, 14:05" (gün / ay karışmasın)
{
  const tr = (l) => l == null || /^tr/i.test(String(l)), ol = Number.prototype.toLocaleString;
  Number.prototype.toLocaleString = function (l, o) { return dil === 'tr' || !tr(l) ? ol.call(this, l, o) : NOKTALI.has(dil) ? ol.call(this, 'en-US', o).replace(/,/g, '\u202f') : ol.call(this, dil, o); };
  for (const [ad, vars] of [['toLocaleString', { dateStyle: 'medium', timeStyle: 'short' }], ['toLocaleDateString', { dateStyle: 'medium' }], ['toLocaleTimeString', undefined]]) {
    const od = Date.prototype[ad];
    Date.prototype[ad] = function (l, o) { return dil === 'tr' || !tr(l) ? od.call(this, l, o) : od.call(this, dil === 'en' ? 'en-GB' : dil, o || vars); };
  }
}

// kılavuz sayfası (bağımsız betik) hangi dilde açılacağını buradan okur
const sonYaz = () => { try { localStorage.setItem('cizim:dil-son', dil); } catch (e) { /* bellek kapalı */ } };
async function uygula(yeni) {
  if (gozcu) { gozcu.disconnect(); gozcu = null; gez(document, geriYaz, geriNit); }
  let s = null;
  if (yeni !== 'tr') {
    s = (await import(`./${yeni}.js?v=${SURUM}`)).default;
    const e = SAYFA_SOZLUK[yeni]?.find((x) => location.pathname.endsWith(x + '.html'));   // bölüme özgü karşılıklar
    if (e) s = { ...s, ...(await import(`./${yeni}-${e}.js?v=${SURUM}`)).default };
  }
  dil = api.dil = yeni;
  document.documentElement.lang = yeni; sonYaz();
  if (!s) { cevir = (x) => x; return; }
  cevir = motor(s, { nokta: NOKTALI.has(yeni), tekil: yeni === 'en' });
  gez(document, yaziCevir, nitCevir);
  gozcu = new MutationObserver((L) => {
    for (const m of L) {
      if (m.type === 'characterData') yaziCevir(m.target);
      else if (m.type === 'attributes') nitCevir(m.target, m.attributeName);
      else for (const n of m.addedNodes) if (n.isConnected) gez(n, yaziCevir, nitCevir);
    }
  });
  gozcu.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: NIT });
}
async function sec(yeni) {
  const oto = yeni === 'oto', h = oto ? sistem() : yeni;   // oto: telefonun dilini izle
  if (!DILLER[h]) return;
  if (h !== dil) await uygula(h);   // sözlük yüklenemezse hata verir, eski dil kalır
  try { if (oto) localStorage.removeItem(ANAHTAR); else localStorage.setItem(ANAHTAR, h); localStorage.removeItem('cizim:command-language'); } catch (e) { /* */ }
  dugmeler();
  window.dispatchEvent(new CustomEvent('cizim:dil', { detail: h }));
}
const api = window.__dil = { dil, cevir: (s) => cevir(s), sec, diller: DILLER };

// ---- dil seçici: [data-dil-ac] düğmesi pencereyi açar ----
const dugmeler = () => { for (const b of document.querySelectorAll('[data-dil-ad]')) b.textContent = DILLER[dil]; };
function pencere() {   // biçim CSSOM ile verilir: giriş sayfasının güvenlik politikası satır içi style'a izin vermez
  document.getElementById('dilsec')?.remove();
  const el = (ad, css, yazi_, ust) => { const x = document.createElement(ad); x.style.cssText = css; if (yazi_) x.textContent = yazi_; if (ust) ust.appendChild(x); return x; };
  const d = el('div', 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(3,8,18,.6);font-family:system-ui,sans-serif');
  d.id = 'dilsec'; d.dataset.dil = 'yok'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Dil / Language');
  const k = el('div', 'width:min(420px,100%);box-sizing:border-box;padding:18px 16px 26px;border-radius:20px 20px 0 0;background:#111a2c;color:#e6ecf5', '', d);
  el('b', 'font-size:16px', 'Dil / Language', k);
  const secili = DILLER[oku(ANAHTAR)] ? oku(ANAHTAR) : 'oto';
  const dug = (kod, ad, s) => {
    const x = el('button', 'display:flex;gap:10px;justify-content:' + (kod ? 'space-between' : 'center') + ';align-items:center;width:100%;min-height:52px;margin:9px 0 0;padding:0 16px;border-radius:13px;text-align:left;font:600 16px system-ui,sans-serif;cursor:pointer;color:' + (kod ? '#e6ecf5' : '#9aa8bc') + ';border:1px solid ' + (s ? '#f0a43a' : kod ? '#33415d' : 'transparent') + ';background:' + (s ? '#33291f' : kod ? '#1a2438' : 'transparent'), '', k);
    x.type = 'button'; x.dataset.d = kod; el('span', '', ad, x); if (kod) { x.setAttribute('aria-pressed', String(s)); el('span', '', s ? '✓' : ' ', x); }
  };
  dug('oto', 'Otomatik (telefonun dili) / Automatic', secili === 'oto');
  for (const [kod, ad] of Object.entries(DILLER)) dug(kod, ad, secili === kod);
  dug('', 'Kapat / Close', false);
  d.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-d]'); if (!x && e.target !== d) return;
    if (x && x.dataset.d) { try { await sec(x.dataset.d); } catch (err) { x.lastChild.textContent = '⚠'; return; } }
    d.remove();
  });
  document.body.appendChild(d);
}
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-dil-ac]'); if (b) { e.preventDefault(); e.stopPropagation(); pencere(); } }, true);

document.documentElement.lang = dil; sonYaz();
dugmeler();
if (dil !== 'tr') {
  // sözlük gelene kadar (yerel dosya, çok kısa) Türkçe yazı görünüp değişmesin
  const h = document.documentElement; h.style.visibility = 'hidden';
  const ac = () => { h.style.visibility = ''; }, t = setTimeout(ac, 1500);
  uygula(dil).catch(() => { dil = api.dil = 'tr'; h.lang = 'tr'; dugmeler(); }).finally(() => { clearTimeout(t); ac(); });
}
