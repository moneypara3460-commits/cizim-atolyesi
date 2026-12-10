// Otomatik bulut yedeği ve açılışta "yedek bulundu" kartı. Bölüm sayfalarına eklenir:
//   <script type="module" src="./yedek/oto.js?v=…"></script>
// - Girişli kullanıcıda, otomatik yedek açıksa: açılıştan ~40 sn sonra, sonra 5 dakikada bir (sayfa görünürken)
//   ve uygulamadan çıkarken; yalnız değişiklik varsa yükler. Boş telefon hesaptaki yedeği asla ezmez.
// - Telefonda hiç proje yoksa (yeni kurulum) ve hesapta yedek varsa geri yükleme teklif edilir; cevap verilene kadar
//   otomatik yedek bekler.
// - [data-yedek-ac] düğmeleri yedek penceresini açar.
const SURE = 5 * 60e3, ILK = 40e3, EN_AZ = 60e3;
let Y = null, C = null, kapali = false, sonDeneme = 0, teklifBekliyor = false;

// Durum, modül yüklenmeden okunur: otomatik yedek kapalıysa ya da teklif cevaplandıysa hiçbir dosya / istek yüklenmez
const durum = () => { try { return JSON.parse(localStorage.getItem('cizim:yedek')) || {}; } catch (e) { return {}; } };
const oturumVar = () => { try { const s = JSON.parse(localStorage.getItem('cizim:oturum')); return !!(s && s.refresh_token); } catch (e) { return false; } };
async function yukle() {
  if (!Y) { [Y, C] = await Promise.all([import('./yedek.js?v=20261210b'), import('./cekirdek.js?v=20261210b')]); }
  return Y;
}
const pencere = (o) => import('./ui.js?v=20261210b').then((m) => m.openYedek(o));

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-yedek-ac]');
  if (b) { e.preventDefault(); pencere(); }
});
window.__cizimYedek = { ac: pencere };

async function dene() {
  if (kapali || teklifBekliyor || !oturumVar() || window.__cizimYedekYukleme) return;
  if (durum().oto === false) return;
  if (Date.now() - sonDeneme < EN_AZ) return;
  sonDeneme = Date.now();
  try {
    await yukle();
    if (!Y.otomatikAcik()) return;
    await Y.yedekle();
  } catch (e) {
    if (e && e.code === 'auth') kapali = true;   // oturum yok / geçersiz: bu açılışta bir daha denenmez
  }
}

async function teklif() {
  if (!oturumVar() || durum().teklif) return false;
  teklifBekliyor = true;   // kontrol bitene kadar otomatik yedek beklesin
  try { return await teklifKontrol(); } finally { if (!document.getElementById('yd-kart')) teklifBekliyor = false; }
}
async function teklifKontrol() {
  await yukle();
  const d = Y.durumOku();
  if (d.teklif) return false;   // daha önce cevap verildi ya da yedek alındı
  const ic = C.icerik(await Y.yerelPaket());
  if (ic.toplam) { Y.durumYaz({ teklif: 'dolu' }); return false; }   // telefonda iş var: teklif gerekmez
  let son = null;
  try { son = (await Y.listele()).find((o) => o.yuva === 'son'); } catch (e) { return false; }   // internet yok: bir sonraki açılışta
  if (!son) return false;
  kart(son);
  return true;
}

function kart(son) {
  document.getElementById('yd-kart')?.remove();
  const d = document.createElement('div');
  d.id = 'yd-kart'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Proje yedeği bulundu');
  d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483400;display:flex;justify-content:center;font:15px/1.45 system-ui,sans-serif;pointer-events:none';
  const t = son.at ? new Date(son.at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  d.innerHTML = `<div style="pointer-events:auto;background:#13202f;color:#e6ecf5;width:min(520px,100%);border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px #0008">
    <div style="font-weight:700;font-size:17px;margin-bottom:6px">☁ Hesabında proje yedeği var</div>
    <div style="opacity:.9">Bu telefonda proje yok ama hesabında ${t ? t + ' tarihli ' : ''}bir yedek bulundu. Geri yüklemek ister misin?</div>
    <div style="opacity:.7;font-size:13px;margin-top:4px">Sonra da Projeler → ☁ Bulut yedeği'nden geri yükleyebilirsin.</div>
    <div style="display:flex;gap:8px;margin-top:12px"><button type="button" data-k="hayir" style="flex:1;padding:12px;border:0;border-radius:10px;background:#2b3a4d;color:#fff;font:600 15px system-ui,sans-serif">Şimdi değil</button>
    <button type="button" data-k="evet" style="flex:2;padding:12px;border:0;border-radius:10px;background:#1f8b4c;color:#fff;font:600 15px system-ui,sans-serif">Göster ve geri yükle</button></div></div>`;
  d.addEventListener('click', (e) => {
    const k = e.target.closest('[data-k]');
    if (!k) return;
    d.remove();
    Y.durumYaz({ teklif: k.dataset.k === 'evet' ? 'acildi' : 'hayir' });
    teklifBekliyor = false;
    if (k.dataset.k === 'evet') pencere({ yuva: 'son' });
  });
  document.body.appendChild(d);
}

async function basla() {
  if (!oturumVar()) return;
  setTimeout(dene, ILK);   // teklif cevaplanana kadar dene() bir şey yapmaz
  setInterval(() => { if (document.visibilityState === 'visible') dene(); }, SURE);
  try { await teklif(); } catch (e) { /* teklif yapılamadı: yedeğe devam */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { sonDeneme = 0; dene(); } });
window.addEventListener('pagehide', () => { sonDeneme = 0; dene(); });

if (document.readyState === 'complete') setTimeout(basla, 3000);
else window.addEventListener('load', () => setTimeout(basla, 3000), { once: true });
