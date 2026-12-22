// Hesabım sayfası: giriş, deneme/abonelik durumu, paketler, Google Play'den satın alma ve geri yükleme.
//   ?bolum=tekstil  : kilitli bölümden gelindi
//   ?geri=<adres>   : erişim varsa "Bölüme dön" bu adrese gider (yalnız aynı site)
import * as S from './session.js';
import * as B from './billing.js';
import { PAYWALL, ODEME_DENEYENLER } from './config.js';
import { PLANS, SECTION_NAME, ALL_PRODUCTS, productId, productInfo } from './plans.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const bolum = SECTION_NAME[q.get('bolum')] ? q.get('bolum') : null;
const geri = sameSite(q.get('geri'));
const billing = B.billingAvailable();
let period = 'aylik', acc = null, prices = {}, busy = false;

function sameSite(u) {
  if (!u) return null;
  try { const x = new URL(u, location.href); return x.origin === location.origin ? x.href : null; } catch (e) { return null; }
}
const fmtDate = (ms) => new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
let tt = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => { el.hidden = true; }, 4000); }
function message(t) { const el = $('msg'); el.textContent = t || ''; el.hidden = !t; }
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

$('google').addEventListener('click', () => {
  // Android uygulamasında giriş sistem tarayıcısında açılır (Google, uygulama içi girişe izin vermez): mobil/kopru.js
  if (window.__mobil && window.__mobil.girisAc) { window.__mobil.girisAc(location.pathname + location.search); return; }
  S.girisBaslat();   // dönüşteki anahtar yalnız bu sekmede başlayan girişten kabul edilir
  location.href = S.loginUrl(location.origin + location.pathname + location.search);
});
$('logout').addEventListener('click', () => { S.logout(); location.replace(location.pathname + location.search); });
$('restore').addEventListener('click', () => restore(false));
$('yedekac').addEventListener('click', () => { import('../yedek/ui.js?v=20261222a').then((m) => m.openYedek()).catch(() => toast('Yedek penceresi açılamadı')); });
// Yapay zekâ yurt dışı aktarım rızası (KVKK m.9/6-a): durum ve geri alma
const AIO = '../ai-onay.js?v=20261210b';
async function rizaDurum() {
  try {
    const O = await import(AIO);
    const t = O.onayTarihi();
    $('airizadurum').textContent = t ? 'Rıza verdin: ' + new Date(t).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }) + '.' : (O.onayliMi() ? 'Rıza verdin.' : 'Bu cihazda rıza verilmemiş. Bir yapay zekâ özelliğini ilk kullandığında sorulur.');
    $('airizageri').hidden = !O.onayliMi();
  } catch (e) { $('airizadurum').textContent = ''; }
}
rizaDurum();
$('airizageri').addEventListener('click', async () => {
  const b = $('airizageri'); b.disabled = true;
  try {
    const O = await import(AIO);
    const sunucu = await O.aiRizaGeriAl();
    toast(sunucu ? 'Rızan geri alındı. Yapay zekâ özellikleri yeniden rıza verene kadar çalışmaz.' : 'Rızan bu cihazda geri alındı (sunucuya şu an yazılamadı; yapay zekâ yine de rızasız çalışmaz).');
  } catch (e) { toast('Geri alınamadı: ' + e.message); }
  b.disabled = false; rizaDurum();
});
$('delok').addEventListener('input', (e) => { $('delacc').disabled = !['SİL', 'DELETE'].includes(e.target.value.trim().toLocaleUpperCase('tr')); });
$('delacc').addEventListener('click', async () => {
  const b = $('delacc'); b.disabled = true; b.textContent = 'Siliniyor…';
  try {
    await S.deleteAccount();
    try { localStorage.removeItem('cizim:oturum'); localStorage.removeItem('cizim:erisim'); } catch (e) { /* yok */ }
    // hesaba bağlı cihaz verisi: AI Mühendis sohbet geçmişi ve yapay zekâ bilgilendirme onayı (çizimler kullanıcının, dokunulmaz)
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('cizim:muhendis') || k.startsWith('cizim:ai-onay')) localStorage.removeItem(k); } catch (e) { /* yok */ }
    toast('Hesabın ve sunucudaki verilerin silindi.');
    setTimeout(() => location.replace(location.pathname + location.search), 1500);
  } catch (e) { b.disabled = false; b.textContent = 'Hesabımı kalıcı olarak sil'; toast('Silinemedi: ' + e.message); }
});
$('promobtn').addEventListener('click', async () => {
  const b = $('promobtn'), kod = $('promokod').value.trim();
  if (!kod || busy) return;
  busy = true; b.disabled = true; b.textContent = 'Kontrol ediliyor…';
  try {
    const r = await S.redeemPromo(kod);
    if (!r || !r.ok) { toast((r && r.hata) || 'Kod kullanılamadı.'); return; }
    $('promokod').value = '';
    $('promo').open = false;
    await refresh(); renderPlans();
    toast(`Kod kabul edildi: ${fmtDate(Date.parse(r.bitis))} tarihine kadar açık.`);
  } catch (e) { toast('Kod kullanılamadı: ' + e.message); } finally { busy = false; b.disabled = false; b.textContent = 'Kodu kullan'; }
});
for (const b of document.querySelectorAll('.period button')) {
  b.addEventListener('click', () => {
    period = b.dataset.period;
    for (const x of document.querySelectorAll('.period button')) x.setAttribute('aria-selected', String(x === b));
    renderPlans();
  });
}

async function refresh() {
  try { acc = await S.fetchAccess(); } catch (e) {
    if (e.code === 'auth') { S.logout(); location.replace(location.pathname + location.search); return; }
    acc = null;
  }
  renderState();
}

function renderState() {
  const box = $('state'); box.textContent = '';
  // Google Play aboneliği yoksa yönetilecek bir şey de yok (promosyon Play'de görünmez)
  $('manage').hidden = !(acc && acc.subs.some((s) => s.product_id !== 'promo'));
  if (!acc) { box.append(el('p', 'note warn', 'Durum alınamadı. İnternet bağlantını kontrol edip sayfayı yenile.')); return; }
  if (acc.subs.length) {
    box.append(el('p', null, 'Aboneliklerin:'));
    const ul = el('ul', 'subs');
    for (const s of acc.subs) {
      if (s.product_id === 'promo') {
        const kapsam = s.sections.length === 3 ? 'tüm bölümler' : s.sections.map((b) => SECTION_NAME[b] || b).join(', ');
        ul.append(el('li', null, `Promosyon (${kapsam}) — bitiş: ${fmtDate(s.expires)}`));
        continue;
      }
      const info = productInfo(s.product_id);
      const name = info ? `${info.name} · ${info.period === 'yillik' ? 'Yıllık' : 'Aylık'}` : s.product_id;
      ul.append(el('li', null, `${name} — ${s.auto_renewing ? 'yenilenme' : 'bitiş'}: ${fmtDate(s.expires)}`));
    }
    box.append(ul);
  }
  if (acc.onTrial) box.append(el('p', 'note', `Deneme süren devam ediyor: ${acc.trialDaysLeft} gün kaldı (${fmtDate(acc.trialEnd)} tarihine kadar). Bu sürede tüm bölümler açık.`));
  else if (!acc.subs.length) box.append(el('p', 'note warn', 'Deneme süren doldu. Ücretsiz sürümle devam edebilir ya da bütün özellikler için bir paket seçebilirsin.'));
  const ok = !bolum || acc.sections.includes(bolum);
  message(bolum && !ok ? `${SECTION_NAME[bolum]} şu an ücretsiz sürümde açılır. AI Mühendis, dosya çıktıları (STEP, DXF, STL, G-kodu…), sınırsız proje ve ileri analizler için bu bölümü içeren bir paket gerekiyor.` : '');
  const back = $('back');
  back.hidden = !geri;
  back.textContent = ok ? 'Bölüme dön' : 'Ücretsiz sürümle devam et';
  if (geri) back.href = geri;
}

function renderPlans() {
  const cards = $('cards'); cards.textContent = '';
  const logged = !!S.getSession();
  for (const p of PLANS) {
    const pid = productId(p.id, period);
    const c = el('div', 'card' + (p.best ? ' best' : ''));
    if (p.best) c.append(el('span', 'tag', 'En avantajlı'));
    c.append(el('h3', null, p.name));
    const price = el('div', 'price', prices[pid] || p[period]);
    price.append(el('small', null, period === 'yillik' ? ' / yıl' : ' / ay'));
    c.append(price);
    c.append(el('div', 'muted small', p.sections.map((s) => SECTION_NAME[s]).join(' + ')));
    const owned = !!acc?.subs.some((s) => s.product_id.startsWith(p.id + '_'));
    if (owned) c.append(el('div', 'own', '✓ Aboneliğin var'));
    const b = el('button', 'btn' + (p.best ? ' primary' : ''), !logged ? 'Önce giriş yap' : owned ? 'Abonesin' : 'Abone ol');
    b.type = 'button';
    b.disabled = !billing || !logged || owned;
    b.addEventListener('click', () => purchase(pid));
    c.append(b);
    cards.append(c);
  }
  $('nobill').hidden = billing;
}

async function purchase(pid) {
  if (busy) return; busy = true;
  try {
    const r = await B.buy(pid);
    if (!r.token) throw new Error('Google Play satın alma bilgisini vermedi');
    try {
      await S.verifyPurchase(pid, r.token);
      r.complete(true);
    } catch (e) { r.complete(false); throw e; }
    await refresh(); renderPlans();
    toast('Abonelik açıldı, teşekkürler!');
  } catch (e) {
    if (e && e.name === 'AbortError') return;   // kullanıcı vazgeçti
    toast('Satın alma tamamlanamadı: ' + (e.message || e) + '. Ödeme alındıysa "Satın alımları geri yükle"ye dokun.');
  } finally { busy = false; }
}

async function restore(silent) {
  if (!billing) return;
  try {
    const list = await B.ownedPurchases();
    let n = 0;
    for (const p of list || []) {
      if (!productInfo(p.itemId)) continue;
      try { await S.verifyPurchase(p.itemId, p.purchaseToken); n++; } catch (e) { if (!silent) toast(e.message); }
    }
    if (n) { await refresh(); renderPlans(); }
    if (!silent) toast(n ? `${n} abonelik geri yüklendi.` : 'Bu Google hesabında abonelik bulunamadı.');
  } catch (e) { if (!silent) toast('Geri yükleme yapılamadı: ' + e.message); }
}

// Android uygulamasında paketler mobil/kopru.js'in 'odeme-gizle' stiliyle gizlidir. Kilit (PAYWALL) açıksa herkese,
// kapalıyken yalnız ödeme denemesine izinli hesaplara (config.js ODEME_DENEYENLER, e-postanın SHA-256 özeti) gösterilir.
async function odemeGorunurlugu(email) {
  const gizle = document.getElementById('odeme-gizle');
  if (!gizle) return;
  if (PAYWALL) { gizle.remove(); return; }
  if (!email || !(window.crypto && crypto.subtle)) return;
  const ozet = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(email).trim().toLowerCase()));
  const h = Array.from(new Uint8Array(ozet), (b) => b.toString(16).padStart(2, '0')).join('');
  if (ODEME_DENEYENLER.includes(h)) gizle.remove();
}

async function init() {
  const h = S.takeSessionFromHash();
  if (h && h.error) message('Giriş yapılamadı: ' + h.error);
  $('plans').hidden = false;
  if (!S.getSession()) {
    $('login').hidden = false;
    if (bolum && !(h && h.error)) message(`${SECTION_NAME[bolum]} ücretsiz sürümde açık. Deneme süresi ve paketler için giriş yap.`);
    if (geri) { const f = $('free'); f.href = geri; f.hidden = false; }
    renderPlans();
    return;
  }
  $('status').hidden = false;
  $('restore').hidden = !billing;
  try { const u = await S.getUser(); $('who').textContent = u.email ? 'Giriş: ' + u.email : ''; await odemeGorunurlugu(u.email); } catch (e) {
    if (e.code === 'auth') { S.logout(); location.replace(location.pathname + location.search); return; }
  }
  await refresh();
  if (billing) { prices = await B.storePrices(ALL_PRODUCTS); await restore(true); }
  renderPlans();
}
init();
