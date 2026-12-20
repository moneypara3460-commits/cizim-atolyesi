// MOTION LINK — arayüz (Makine bölümü). Sayfaya tek <script type="module"> ile eklenir; app.js'ye dokunmaz.
// Sayfa açılınca Bluetooth'a dokunulmaz: tarama / bağlanma yalnız kullanıcı düğmeye basınca olur
// (tek istisna: kullanıcının kendisinin açtığı "uygulama açılınca bağlan" ayarı, yalnız Android'de).
import { motionLinkKur } from './cekirdek.js?v=20261219a';
import { GorunumSurucusu } from './gorunum.js?v=20261219a';
import { KURALLAR } from './haptik.js?v=20261219a';
import { DURUM, DURUM_ADI } from './suruculer.js?v=20261219b';
import { metinKodla } from './protokol.js?v=20261219b';

import { wearPanelKur } from './wear-panel.js?v=20261220q';
import { phonePanelKur } from './phone-panel.js?v=20261220q';
import { cameraRotate } from './kamera.js?v=20261220q';

const V = '20261220q';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (html) e.innerHTML = html; return e; };
const saat = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="6" width="10" height="12" rx="2.5"/><path d="M9 6l1-3h4l1 3M9 18l1 3h4l1-3M12 10v2.5l1.5 1"/></svg>';
const DURUM_YAZI = { kapali: 'Bağlı değil', taraniyor: 'Saat aranıyor…', baglaniyor: 'Bağlanıyor…', bagli: 'Bağlı', yeniden: 'Yeniden bağlanıyor…', hata: 'Hata' };
const SONUC_YAZI = { kuyruk: 'sırada', gonderildi: 'saate gönderildi', tekrar: 'tekrar (gönderilmedi)', birlesti: 'birleştirildi', kapali: 'bildirim kapalı', 'bagli-degil': 'saat bağlı değil', sinir: 'sınır: atlandı', hata: 'gönderilemedi', bilinmiyor: 'bilinmeyen olay' };

document.head.appendChild(el('link', { rel: 'stylesheet', href: new URL('./ml.css?v=' + V, import.meta.url).href }));
const root = el('div', { id: 'ml-root' });
root.innerHTML = `
<div id="ml-panel" role="dialog" aria-label="Akıllı saat" hidden>
  <div class="ml-hd"><h3>⌚ Akıllı Saat <small>Motion Link</small></h3><button type="button" class="sq" data-ml="kapat" aria-label="Kapat">✕</button></div>
  <div class="ml-body">
    <div id="ml-wear"></div>
    <div id="ml-celly">
    <section class="ml-kart" id="ml-baglanti"></section>
    <section class="ml-kart" id="ml-tarama" hidden></section>
    <section class="ml-kart" id="ml-test"></section>
    <section class="ml-kart" id="ml-bildirim"></section>
    <section class="ml-kart" id="ml-tuslar"></section>
    <section class="ml-kart" id="ml-hareket"></section>
    <section class="ml-kart" id="ml-yetenek"></section>
    <section class="ml-kart" id="ml-gunluk"></section>
    </div>
  </div>
</div>
<div id="ml-toast" role="status"></div>`;
document.body.appendChild(root);
const $ = (id) => document.getElementById(id);
const panel = $('ml-panel');
const gorunum = new GorunumSurucusu(document);
const M = motionLinkKur({ gorunum });
const cadStop=el('button',{id:'ml-phone-cad-stop',type:'button',hidden:'',class:'bad'},'■ Telefon 3B kontrolünü durdur');
root.appendChild(cadStop);
const held=new Set();
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&!e.target.closest?.('#ml-root'))held.add(e.pointerId);},true);
for(const event of ['pointerup','pointercancel'])document.addEventListener(event,e=>held.delete(e.pointerId),true);
window.addEventListener('blur',()=>{held.clear();phonePanel.stop();});
function canPhoneCad(){
  const view=$('view'),app=window.__app;
  return !document.hidden&&!!view?.getClientRects().length&&!!app?.controls?.enabled&&!held.size&&!window.__hand?.active&&!$('b-mic')?.classList.contains('rec')&&!M.sim&&!M.gercek.bagli&&!M.hareket.calisiyor&&Date.now()-M.hakem.sonDokunma>=1500;
}
const phonePanel=phonePanelKur({canCad:canPhoneCad,rotate:d=>cameraRotate(window.__app,d),onCad:on=>{
  cadStop.hidden=!on;
  if(on)panel.hidden=true;
  else if(!document.hidden)panel.hidden=false;
}});
cadStop.addEventListener('click',()=>phonePanel.stop());
wearPanelKur($('ml-wear'), $('ml-celly'), phonePanel);
window.__motionLink = M;   // testler ve tanılama için

/* ---------- menü satırı + bağlıyken yüzen gösterge ---------- */
const menu = $('menu');
if (menu) {
  const yer = menu.querySelector('#m-hand') || menu.querySelector('[data-act="mic"]');
  const m = el('button', { class: 'ui trow', type: 'button', id: 'm-saat' }, ICON + '<span class="tr-t">Akıllı saat<small>Motion Link · CELLY / Samsung / Telefon</small></span>');
  m.addEventListener('click', () => { const s = $('scrim'); if (s) s.click(); ac(true); });
  if (yer) yer.after(m); else menu.appendChild(m);
  // parmakla kontrol satırı sonradan eklenirse yine onun altına geç
  setTimeout(() => { const h = menu.querySelector('#m-hand'); if (h && h.nextSibling !== m) h.after(m); }, 0);
}
const floats = $('floats');
const gosterge = el('button', { id: 'b-saat', class: 'ui ib', type: 'button', 'aria-label': 'Akıllı saat', title: 'Akıllı saat' }, ICON + '<i></i>');
gosterge.hidden = true;
gosterge.addEventListener('click', () => ac(panel.hidden));
if (floats) floats.appendChild(gosterge);

let toastT = 0;
function toast(s, ms = 4200) { const t = $('ml-toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function ac(on = true) { if(phonePanel.cad)phonePanel.stop(); panel.hidden = !on; if (on) { ciz(); destekOku(); } else { phonePanel.stop(); } }

/* ---------- durum ---------- */
let destek = null, bulunan = new Map(), taramaDur = null, gunlukAcik = false, kayitAsamasi = null, analiz = null;
async function destekOku() { try { destek = await M.destek(); } catch (e) { destek = { var: false, neden: String(e.message || e) }; } cizBaglanti(); }

function cizBaglanti() {
  const B = M.aktif, sim = M.sim;
  const d = B.durum, y = DURUM_YAZI[d] || d;
  const yol = sim ? 'Simülasyon (gerçek Bluetooth kullanılmıyor)' : M.tasimaAdi;
  let h = `<div class="ml-ust"><b>Bağlantı</b><span class="ml-rozet ${sim ? 'sim' : 'gercek'}">${sim ? 'SİMÜLASYON' : 'GERÇEK CİHAZ'}</span></div>`;
  h += `<div class="ml-satir"><span>Durum</span><b class="ml-d-${esc(d)}">${esc(y)}${d === 'yeniden' ? ' (' + B._deneme + '. deneme)' : ''}</b></div>`;
  if (B.hata && d !== 'bagli') h += `<div class="ml-not kotu">${esc(B.hata)}</div>`;
  h += `<div class="ml-satir"><span>Bağlantı yolu</span><span>${esc(yol)}</span></div>`;
  if (B.cihaz) h += `<div class="ml-satir"><span>Saat</span><span>${esc(B.cihaz.ad || '(adsız)')} <small>${esc(B.cihaz.kimlik)}</small></span></div>`;
  if (B.bagli) {
    h += `<div class="ml-satir"><span>Uyumluluk</span><span class="iyi">✓ ${esc(M.surucu.ad)}</span></div>`;
    h += `<div class="ml-satir"><span>MTU</span><span>${B.mtu ? B.mtu + ' bayt' : 'bilinmiyor (23 varsayıldı)'} · mesaj en çok ${B.mesajKapasitesi} karakter</span></div>`;
    h += `<div class="ml-satir"><span>Batarya</span><span>${B.batarya != null ? '%' + B.batarya + (sim ? ' (simülasyon)' : '') : B.uyum && B.uyum.batarya ? 'okunuyor…' : 'Saatte standart batarya servisi yok'}</span></div>`;
  }
  if (!sim && destek && !destek.var) h += `<div class="ml-not kotu">${esc(destek.neden)}</div>`;
  else if (!sim && destek && destek.kapali) h += `<div class="ml-not">${esc(destek.neden)}</div>`;
  h += '<div class="ml-btns">';
  if (!sim) {
    if (B.bagli || d === 'yeniden' || d === 'baglaniyor') h += '<button type="button" data-ml="kes" class="bad">Bağlantıyı kes</button>';
    else {
      const olmaz = destek && !destek.var;
      h += `<button type="button" data-ml="bul" class="on"${olmaz ? ' disabled' : ''}>${M.tasimaTuru === 'web' ? 'Saati seç ve bağlan' : d === 'taraniyor' ? 'Aramayı durdur' : 'Saati bul'}</button>`;
      if (M.tasimaTuru === 'web') h += `<button type="button" data-ml="bul-tumu"${olmaz ? ' disabled' : ''}>Tüm cihazları göster</button>`;
      if (B.kayitliCihaz && M.tasimaTuru === 'android') h += `<button type="button" data-ml="kayitli">Son saate bağlan</button>`;
    }
    h += '<button type="button" data-ml="sim-ac">Simülasyonla dene</button>';
  } else h += '<button type="button" data-ml="sim-kapat" class="on">Simülasyondan çık</button><button type="button" data-ml="sim-kop">Kopmayı dene</button>';
  h += '</div>';
  if (!sim) {
    h += `<label class="ml-sec"><input type="checkbox" data-mla="yenidenBaglan"${B.ayar.yenidenBaglan ? ' checked' : ''}> Bağlantı koparsa otomatik yeniden bağlan</label>`;
    if (M.tasimaTuru === 'android') h += `<label class="ml-sec"><input type="checkbox" data-mla="acilistaBaglan"${B.ayar.acilistaBaglan ? ' checked' : ''}${B.kayitliCihaz ? '' : ' disabled'}> Uygulama açılınca son saate bağlan</label>`;
    if (B.kayitliCihaz) h += `<div class="ml-not">Kayıtlı saat: ${esc(B.kayitliCihaz.ad || B.kayitliCihaz.kimlik)} <button type="button" class="link" data-ml="unut">Unut</button></div>`;
  }
  $('ml-baglanti').innerHTML = h;
  gosterge.hidden = !(B.bagli || d === 'yeniden' || d === 'baglaniyor');
  gosterge.dataset.d = d; gosterge.classList.toggle('sim', sim);
  gosterge.title = 'Akıllı saat: ' + y + (B.batarya != null ? ' · %' + B.batarya : '') + (sim ? ' (simülasyon)' : '');
}

function cizTarama() {
  const s = $('ml-tarama');
  if (M.tasimaTuru !== 'android' || M.sim || (!bulunan.size && M.gercek.durum !== 'taraniyor')) { s.hidden = true; return; }
  s.hidden = false;
  const l = [...bulunan.values()].sort((a, b) => (b.uygun - a.uygun) || ((b.rssi ?? -999) - (a.rssi ?? -999)));
  s.innerHTML = `<b>Bulunan cihazlar</b>${M.gercek.durum === 'taraniyor' ? ' <small>aranıyor…</small>' : ''}` + (l.length ? l.map((c) =>
    `<div class="ml-cihaz${c.uygun ? ' uygun' : ''}"><span><b>${esc(c.ad || '(adsız)')}</b><small>${esc(c.kimlik)} · ${c.rssi ?? '?'} dBm${c.uygun ? ' · uyumlu saat' : ''}</small></span><button type="button" data-ml-bag="${esc(c.kimlik)}"${c.uygun ? ' class="on"' : ''}>Bağlan</button></div>`).join('') : '<div class="ml-not">Henüz cihaz yok. Saatin açık ve telefona yakın olduğundan emin ol.</div>');
}

function cizTest() {
  const B = M.aktif, on = B.bagli;
  const kap = B.mesajKapasitesi;
  const sim = M.sim;
  $('ml-test').innerHTML = `<b>Saate gönder</b>${sim ? '<div class="ml-not kotu"><b>SİMÜLASYON AÇIK:</b> bu düğmeler gerçek saate hiçbir şey göndermez. Saatle denemek için yukarıdan "Simülasyondan çık", sonra "Saati bul".</div>' : ''}<div class="ml-not">"Saati bul": saat 3 kez titrer, 2,5 sn sonra ekranı kapatılır. Yazı WhatsApp bildirimi olarak görünür ve saatin "bilgi" menüsünde kalır.</div>
    <div class="ml-btns"><button type="button" data-ml="titret"${on ? '' : ' disabled'}>📳 ${sim ? 'Saati bul (simülasyon)' : 'Saati bul (3 titreşim)'}</button></div>
    <div class="ml-mesaj"><input id="ml-metin" type="text" maxlength="200" placeholder="Saate yazı (en çok ${kap} karakter)" ${on ? '' : 'disabled'}><button type="button" data-ml="mesaj"${on ? '' : ' disabled'}>${sim ? 'Simülasyona gönder' : 'Gönder'}</button></div>
    <div class="ml-not" id="ml-onizleme">Türkçe harfler ASCII karşılığına, metin büyük harfe çevrilir (yalnız bu biçim saatte doğrulandı).</div>`;
}

function cizBildirim() {
  const A = M.haptik.ayar;
  let h = `<div class="ml-ust"><b>Mühendislik bildirimleri</b><label class="ml-sec"><input type="checkbox" data-mlh="acik"${A.acik ? ' checked' : ''}> Açık</label></div>`;
  h += '<div class="ml-not">Uygulamanın kendi kontrolleri bir sorun bulunca saat titrer ve kısa yazı gelir. Aynı bulgu kısa sürede tekrarlanmaz; dakikada en çok 6 bildirim.</div>';
  h += '<table class="ml-tablo"><tr><th>Olay</th><th>Titreşim</th><th>Yazı</th></tr>' + Object.entries(KURALLAR).map(([k, r]) => {
    const a = A.tur[k];
    return `<tr><td>${esc(r.ad)}${r.seviye === 'kritik' ? ' <i class="krit">kritik</i>' : ''}</td><td><input type="checkbox" aria-label="${esc(r.ad)} titreşim" data-mlt="${k}.titresim"${a.titresim ? ' checked' : ''}></td><td><input type="checkbox" aria-label="${esc(r.ad)} yazı" data-mlt="${k}.mesaj"${a.mesaj ? ' checked' : ''}></td></tr>`;
  }).join('') + '</table>';
  const g = M.haptik.gecmis.slice(0, 8);
  h += '<b class="ml-alt">Son olaylar</b>' + (g.length ? '<ul class="ml-liste">' + g.map((x) => `<li><small>${saat(x.zaman)}</small> ${esc(x.ad)} — <span class="s-${esc(x.sonuc)}">${esc(SONUC_YAZI[x.sonuc] || x.sonuc)}</span>${x.metin ? ' <code>' + esc(x.metin) + '</code>' : ''}</li>`).join('') + '</ul>' : '<div class="ml-not">Henüz olay yok. Ör. Montaj → Bağ → "Çarpışmaları bul" ya da Üretim → "Üretimi analiz et".</div>');
  $('ml-bildirim').innerHTML = h;
}

let sonTus = null;
function cizTuslar() {
  const B = M.aktif, on = B.bagli;
  let h = `<div class="ml-ust"><b>Saat tuşlarıyla kontrol</b><label class="ml-sec"><input type="checkbox" data-mla="tusKontrol"${M.gercek.ayar.tusKontrol ? ' checked' : ''}> Açık</label></div>`;
  h += '<div class="ml-not">Saatte <b>Müzik</b> ekranını aç: ◀ sola döndürür, ▶ sağa döndürür, ⏯ ekrana sığdırır. <b>Bir resim çekin</b> (kamera) ortadaki parçayı seçer, <b>Aramak</b> telefonu titretir. Yalnız görünüm değişir; proje değişmez.</div>';
  if (sonTus) h += `<div class="ml-not">Son tuş: <b>${esc(sonTus.tus)}</b> → ${esc(sonTus.yapilan)} <small>${saat(sonTus.zaman || Date.now())}</small></div>`;
  if (M.sim && on) h += '<div class="ml-btns"><button type="button" data-ml-tus="10">◀ (sim)</button><button type="button" data-ml-tus="11">⏯ (sim)</button><button type="button" data-ml-tus="12">▶ (sim)</button><button type="button" data-ml-tus="2">📷 (sim)</button></div>';
  $('ml-tuslar').innerHTML = h;
}

function cizHareket() {
  const sensor = M.surucu.yetenekler.hareketSensoru;
  const dog = sensor.durum === DURUM.DOGRULANDI, A = M.hareket.ayar, B = M.aktif;
  let h = `<b>Bilek hareketiyle kontrol</b><div class="ml-not ${dog ? '' : 'uyari'}">${dog ? 'Saatin hareket sensörü doğrulandı.' : 'Saatin hareket sensörüne Bluetooth ile erişim <b>doğrulanmadı</b>. Bilek kontrolü gerçek saatle çalışmaz; aşağıda yalnız simülasyonla denenebilir.'}</div>`;
  h += `<div class="ml-btns"><button type="button" data-ml="hsim" class="${M.simHareket ? 'on' : ''}">${M.simHareket ? '⏹ Simülasyonu durdur' : '▶ Simüle bilek hareketi (6 sn)'}</button></div>`;
  h += `<label class="ml-f"><span>Yöntem</span><select data-mlm="mod"><option value="dondur"${A.mod === 'dondur' ? ' selected' : ''}>Döndür</option><option value="tasi"${A.mod === 'tasi' ? ' selected' : ''}>Taşı</option></select></label>`;
  h += `<label class="ml-f"><span>Hassasiyet: ${A.hassasiyet.toFixed(1)} px/°</span><input type="range" min="0.2" max="4" step="0.1" value="${A.hassasiyet}" data-mlm="hassasiyet"></label>`;
  h += `<label class="ml-f"><span>Ölü bölge: ${A.oluBolge} °/s</span><input type="range" min="0" max="20" step="1" value="${A.oluBolge}" data-mlm="oluBolge"></label>`;
  h += `<label class="ml-f"><span>Titreşim azaltma: ${A.minKesim.toFixed(1)} Hz (küçük = daha yumuşak)</span><input type="range" min="0.2" max="5" step="0.1" value="${A.minKesim}" data-mlm="minKesim"></label>`;
  h += '<div class="ml-not">Parmakla kontrol açıkken, sesli komut dinlenirken ve ekrana dokunurken bilek komutları susar. Bağlantı koparsa hareket hemen durur. Bilek yalnız görünümü değiştirir; projeye dokunmaz.</div>';
  h += `<b class="ml-alt">Sensör araştırması</b><div class="ml-not">Saat bilek hareket edince Bluetooth'tan kendiliğinden veri gönderiyor mu? Kayıt yalnız <b>dinler</b>, saate komut göndermez.</div>`;
  const on = B.bagli && !M.sim;
  h += `<div class="ml-btns"><button type="button" data-ml="ar-durgun"${on ? '' : ' disabled'} class="${kayitAsamasi === 'hareketsiz' ? 'on' : ''}">1) Bilek sabit · 10 sn</button><button type="button" data-ml="ar-hareket"${on ? '' : ' disabled'} class="${kayitAsamasi === 'hareket' ? 'on' : ''}">2) Bileği döndür · 10 sn</button><button type="button" data-ml="ar-analiz"${M.arastirma.kayit.length || M.arastirma.sureler.hareketsiz ? '' : ' disabled'}>Sonuç</button></div>`;
  if (analiz) h += `<div class="ml-not">${esc(analiz.sonuc)}</div>` + (analiz.satirlar.length ? '<table class="ml-tablo"><tr><th>Komut</th><th>Sabit</th><th>Hareket</th><th>Aday</th></tr>' + analiz.satirlar.map((s) => `<tr><td>${esc(s.komut)}</td><td>${s.hareketsizAdet}</td><td>${s.hareketAdet}</td><td>${s.aday ? '✓' : ''}</td></tr>`).join('') + '</table>' : '');
  $('ml-hareket').innerHTML = h;
}

function cizYetenek() {
  const Y = M.surucu.yetenekler;
  const ad = { titresim: 'Saati bul (titreşim)', mesaj: 'Kısa yazı (bildirim)', uzunMesaj: 'Uzun yazı (parçalı)', bulDurdur: 'Saati bul ekranını kapatma', tuslar: 'Saat tuşları', baslatma: 'Bağlanınca başlatma ve veri onayı', bildirimAyari: 'Bildirim ayarı komutu', batarya: 'Batarya', turkceHarf: 'Türkçe harf', kucukHarf: 'Küçük harf', hareketSensoru: 'Hareket sensörü' };
  $('ml-yetenek').innerHTML = `<b>Saat: ${esc(M.surucu.ad)}</b><div class="ml-not">${esc(M.surucu.bilgi)}</div><ul class="ml-liste">` + Object.entries(Y).map(([k, v]) =>
    `<li><span class="ml-yd ${v.durum}">${esc(DURUM_ADI[v.durum])}</span> <b>${esc(ad[k] || k)}</b><br><small>${esc(v.not)}</small></li>`).join('') + '</ul>'
    + `<div class="ml-not">Firmware güncelleme servisine hiçbir koşulda yazılmaz; saatin yazılımı değiştirilmez.</div>`
    + `<details class="ml-det"><summary>Deneysel (doğrulanmamış)</summary><div class="ml-not">Bildirim ayarı komutu saatte cevap aldı ama hangi ayarı değiştirdiği bilinmiyor. Yalnız deneme için.</div><button type="button" data-ml="bildirim-ayari"${M.aktif.bagli ? '' : ' disabled'}>Bildirim ayarı komutunu gönder</button>`
    + `<label class="ml-sec"><input type="checkbox" data-mla="yanitsizYaz"${M.gercek.ayar.yanitsizYaz ? ' checked' : ''}> Yanıtsız yazma (saat komutları kaçırıyorsa dene)</label>`
    + `<label class="ml-sec"><input type="checkbox" data-mla="baslatma"${M.gercek.ayar.baslatma !== false ? ' checked' : ''}> Bağlanınca FitPro başlatma sırasını gönder (saat ayarı dahil)</label></details>`;
}

function cizGunluk() {
  const G = M.aktif.gunluk.slice(-60).reverse();
  $('ml-gunluk').innerHTML = `<div class="ml-ust"><b>Bluetooth günlüğü</b><span><button type="button" class="link" data-ml="gunluk">${gunlukAcik ? 'Gizle' : 'Göster (' + M.aktif.gunluk.length + ')'}</button> <button type="button" class="link" data-ml="gunluk-indir"${M.aktif.gunluk.length ? '' : ' disabled'}>İndir</button></span></div>`
    + (gunlukAcik ? '<ul class="ml-liste ml-log">' + G.map((k) => `<li class="y-${esc(k.yon)}"><small>${saat(k.zaman)} ${k.yon === 'giden' ? '→' : k.yon === 'gelen' ? '←' : '•'}</small> ${esc(k.metin)}${k.hex ? '<br><code>' + esc(k.hex) + '</code>' : ''}</li>`).join('') + '</ul>' : '');
}

function ciz() { if (panel.hidden) { cizBaglanti(); return; } cizBaglanti(); cizTarama(); cizTest(); cizBildirim(); cizTuslar(); cizHareket(); cizYetenek(); cizGunluk(); }

/* ---------- olaylar ---------- */
M.on('durum', () => { cizBaglanti(); if (!panel.hidden) { cizTarama(); cizTest(); cizTuslar(); cizHareket(); cizYetenek(); } });
M.on('bagli', (c) => toast('Saate bağlandı: ' + (c.ad || c.kimlik) + (M.sim ? ' (simülasyon)' : '')));
M.on('kopma', (k) => { if (!k.elle) toast('Saat bağlantısı koptu. ' + (M.aktif.ayar.yenidenBaglan ? 'Yeniden bağlanılıyor…' : '')); });
M.on('gunluk', () => { if (!panel.hidden && gunlukAcik) cizGunluk(); });
M.on('olay', () => { if (!panel.hidden) cizBildirim(); });
M.haptik.on('gecmis', () => { if (!panel.hidden) cizBildirim(); });
M.on('hareket', () => { if (!panel.hidden) cizHareket(); });
M.on('tus', (t) => { sonTus = { ...t, zaman: Date.now() }; if (!panel.hidden) cizTuslar(); else toast('Saat tuşu: ' + t.yapilan, 1800); });
M.gercek.on('cihaz', (c) => { bulunan.set(c.kimlik, c); if (!panel.hidden) cizTarama(); });

async function bul(tumu = false) {
  const B = M.gercek;
  if (M.tasimaTuru === 'web') {
    try {
      const c = await B.tasima.sec({ tumu });
      await B.baglan(c, { kullanici: true });
    } catch (e) { if (e && e.name !== 'NotFoundError') toast(e.message || String(e)); }
    return;
  }
  if (B.durum === 'taraniyor') { if (taramaDur) taramaDur(); taramaDur = null; return; }
  const izin = await B.tasima.izinIste().catch(() => false);
  if (!izin) { toast('Bluetooth izni verilmedi. Ayarlar → Uygulamalar → Çizim Atölyesi → İzinler.'); return; }
  const d = await M.destek(); destek = d;
  if (!d.var || d.kapali) { toast(d.neden); cizBaglanti(); return; }
  bulunan = new Map();
  taramaDur = B.tara(null, { sure: 12000, bitti: () => { taramaDur = null; cizTarama(); } });
  cizTarama();
}
async function bagKimlik(kimlik) {
  if (taramaDur) { taramaDur(); taramaDur = null; }
  if (M.tasimaTuru === 'android' && !(await M.gercek.tasima.izinIste().catch(() => false))) { toast('Bluetooth izni verilmedi.'); return; }
  const c = bulunan.get(kimlik) || (M.gercek.kayitliCihaz && M.gercek.kayitliCihaz.kimlik === kimlik ? M.gercek.kayitliCihaz : { kimlik });
  const ok = await M.gercek.baglan(c, { kullanici: true }).catch((e) => { toast(e.message || String(e)); return false; });
  if (ok) { bulunan = new Map(); cizTarama(); }
}
function arastirmaKaydi(asama) {
  if (kayitAsamasi) return;
  kayitAsamasi = asama; analiz = null;
  if (asama === 'hareketsiz') M.arastirma.temizle();
  M.arastirma.basla(asama, Date.now()); cizHareket();
  toast(asama === 'hareketsiz' ? 'Bileğini 10 saniye hareketsiz tut…' : 'Bileğini 10 saniye boyunca çevir, kaldır, indir…', 10000);
  setTimeout(() => { M.arastirma.bitir(Date.now()); kayitAsamasi = null; analiz = M.arastirma.analiz(); cizHareket(); }, 10000);
}
function gunlukIndir() {
  const s = M.aktif.gunluk.map((k) => `${new Date(k.zaman).toISOString()}\t${k.yon}\t${k.metin}\t${k.hex}`).join('\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([s], { type: 'text/plain' })), download: 'motion-link-gunluk.txt' });
  document.body.appendChild(a); a.click(); a.remove();
}

panel.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const a = b.dataset.ml, bag = b.dataset.mlBag;
  if (bag) { await bagKimlik(bag); return; }
  if (b.dataset.mlTus && M.sim) { M.aktif.tasima.tusBas(Number(b.dataset.mlTus)); return; }
  try {
    if (a === 'kapat') ac(false);
    else if (a === 'bul') await bul(false);
    else if (a === 'bul-tumu') await bul(true);
    else if (a === 'kayitli') await bagKimlik(M.gercek.kayitliCihaz.kimlik);
    else if (a === 'kes') await M.gercek.kes();
    else if (a === 'unut') { M.gercek.unut(); cizBaglanti(); }
    else if (a === 'sim-ac') { await M.simulasyon(true); ciz(); }
    else if (a === 'sim-kapat') { await M.simulasyon(false); ciz(); }
    else if (a === 'sim-kop') M.aktif.tasima.kopar('Simülasyon: saat menzil dışına çıktı');
    else if (a === 'titret') { await M.aktif.titret(); toast(M.sim ? 'SİMÜLASYON — saate gitmedi (titreşim)' : 'Titreşim gönderildi'); }
    else if (a === 'mesaj') { const r = await M.aktif.mesaj($('ml-metin').value); toast((M.sim ? 'SİMÜLASYON — saate gitmedi: ' : 'Saate gönderildi: ') + r.metin + (r.kesildi ? ' (kısaltıldı)' : '')); }
    else if (a === 'bildirim-ayari') { if (confirm('Bu komutun saatteki etkisi doğrulanmadı. Yine de gönderilsin mi?')) { await M.aktif.bildirimAyariGonder(); toast('Bildirim ayarı komutu gönderildi (etkisi doğrulanmadı)'); } }
    else if (a === 'hsim') { if (M.simHareket) M.simHareketDurdur(); else M.simHareketBaslat(); }
    else if (a === 'ar-durgun') arastirmaKaydi('hareketsiz');
    else if (a === 'ar-hareket') arastirmaKaydi('hareket');
    else if (a === 'ar-analiz') { analiz = M.arastirma.analiz(); cizHareket(); }
    else if (a === 'gunluk') { gunlukAcik = !gunlukAcik; cizGunluk(); }
    else if (a === 'gunluk-indir') gunlukIndir();
  } catch (err) { toast(err.message || String(err)); }
});
panel.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'ml-metin') { const k = metinKodla(t.value, { buyukHarf: M.aktif.ayar.buyukHarf, sinir: M.aktif.mesajKapasitesi }); $('ml-onizleme').textContent = k.metin ? 'Saatte görünecek: ' + k.metin + (k.kesildi ? ' (kısaltıldı)' : '') : 'Türkçe harfler ASCII karşılığına, metin büyük harfe çevrilir (yalnız bu biçim saatte doğrulandı).'; return; }
  if (t.dataset.mlm && t.type === 'range') M.hareket.ayarla({ [t.dataset.mlm]: Number(t.value) });   // etiket 'change' ile yenilenir (sürükleme bozulmasın)
});
panel.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.mla) { M.gercek.ayarla({ [t.dataset.mla]: t.checked }); cizBaglanti(); }
  else if (t.dataset.mlh) { M.haptik.ayar.acik = t.checked; M.haptik.ayarKaydet(); }
  else if (t.dataset.mlt) { const [k, f] = t.dataset.mlt.split('.'); M.haptik.ayar.tur[k][f] = t.checked; M.haptik.ayarKaydet(); }
  else if (t.dataset.mlm === 'mod') M.hareket.ayarla({ mod: t.value });
  else if (t.dataset.mlm && t.type === 'range') cizHareket();
});
document.addEventListener('keydown', (e) => { if(e.key==='Escape'&&phonePanel.cad)phonePanel.stop();else if (e.key === 'Escape' && !panel.hidden) ac(false); });
cizBaglanti();
