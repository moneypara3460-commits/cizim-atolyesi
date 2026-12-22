// Yeni arayüz kabuğu. app.js'ye ve hesap modüllerine dokunmaz: yalnızca sayfadaki düzeni yönetir
// (bölümler, alt panel, araçlar, menü, komut arama). Uygulama düğmeleri aynı data-act değerleriyle çalışır.
try { localStorage.setItem('cizim:workspace', 'makine'); } catch (e) { /* */ }   // açılış ekranı son bölümü hatırlar

const $ = (id) => document.getElementById(id);
const appEl = $('app');
const tabsEl = $('tabs');
const chipsEl = $('chips');

/* ---------- bölümler ve sekmeler ---------- */
const MODES = {
  tasarim: ['dims', 'param', 'type', 'pos', 'rot', 'copy', 'face', 'edge', 'shell', 'mate', 'link', 'part', 'view', 'sheet', 'anim', 'occt'],
  analiz: ['fem', 'sim', 'str', 'wgt'],
  uretim: ['cam', 'mfg', 'kalip', 'cost', 'weld', 'asm', 'calc'],
  mekatronik: ['meka'],
};
const TAB_MODE = {};
for (const [m, ks] of Object.entries(MODES)) for (const k of ks) TAB_MODE[k] = m;
const FIRST = { tasarim: 'dims', analiz: 'fem', uretim: 'cam', mekatronik: 'meka' };
const MODE_NAME = { tasarim: 'Tasarım', analiz: 'Analiz', uretim: 'Üretim', mekatronik: 'Mekatronik' };
const TAB_LABEL = {
  dims: 'Ölçü', param: 'Değişken', type: 'Tür', pos: 'Konum', rot: 'Döndür', copy: 'Çoğalt', face: 'Yüz', edge: 'Kenar', shell: 'Kabuk', mate: 'Montaj',
  link: 'Bağ', part: 'Parça', view: 'Görünüm', sheet: 'Teknik resim', anim: 'Hareket', occt: 'B-Rep',
  fem: 'FEA analizi', sim: 'Sanal test', str: 'Dayanım', wgt: 'Ağırlık',
  cam: 'CNC', mfg: 'Üretilebilirlik', kalip: 'Kalıp', cost: 'Maliyet', weld: 'Kaynak', asm: 'Montaj sırası', calc: 'Hesap ve dışa aktarma',
};
// telefonda tasarım sekmeleri iki katlı: önce grup, sonra o grubun 2–3 sekmesi (uzun yatay kaydırma yok)
const GROUPS = [
  ['sekil', 'Şekil', ['dims', 'type', 'param']],
  ['islem', 'İşlem', ['face', 'edge', 'shell']],
  ['yer', 'Yerleşim', ['pos', 'rot', 'copy']],
  ['montaj', 'Montaj', ['mate', 'link', 'anim']],
  ['gorunum', 'Görünüm', ['part', 'view']],
  ['cikti', 'Çıktı', ['sheet', 'occt']],
];
const TAB_GROUP = {};
for (const [g, , ks] of GROUPS) for (const k of ks) TAB_GROUP[k] = g;
let grp = 'sekil', lastTab = null, showTabs = false;
const groupsEl = $('tgroups');
if (groupsEl) groupsEl.innerHTML = GROUPS.map(([g, l]) => `<button class="ui" type="button" data-grp="${g}" aria-pressed="false">${l}</button>`).join('');
function applyGroups() {
  for (const b of tabsEl.querySelectorAll('.tab')) {
    const g = TAB_GROUP[b.dataset.act.slice(4)];
    b.classList.toggle('gx', !!g && g !== grp);
  }
  if (groupsEl) for (const b of groupsEl.querySelectorAll('[data-grp]')) b.setAttribute('aria-pressed', String(b.dataset.grp === grp));
}
if (groupsEl) groupsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-grp]'); if (!b) return;
  e.stopPropagation();
  grp = b.dataset.grp; applyGroups();
  const ks = GROUPS.find(([g]) => g === grp)[2];
  if (!ks.includes(currentTab())) clickTab(ks[0]);
  const on = groupsEl.querySelector('[aria-pressed="true"]'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
let mode = 'tasarim';
const isDesk = () => matchMedia('(min-width: 1000px)').matches;
const currentTab = () => { const b = tabsEl.querySelector('.tab.on'); return b ? b.dataset.act.slice(4) : null; };
const clickTab = (k) => { const b = tabsEl.querySelector(`[data-act="tab-${k}"]`); if (b) b.click(); };

function setSheet(s) { appEl.dataset.sheet = s; }
function sheet() { return appEl.dataset.sheet; }

function paintMode() {
  appEl.dataset.mode = mode;
  tabsEl.dataset.mode = mode;
  for (const b of document.querySelectorAll('#nav [data-mode]')) {
    if (b.dataset.mode === mode) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  updateTitles();
}

function setMode(m, { pickTab = true, open = true } = {}) {
  if (!MODES[m]) return;
  mode = m;
  paintMode();
  if (pickTab && TAB_MODE[currentTab()] !== m) clickTab(FIRST[m]);
  if (!isDesk() && open) {
    if (m !== 'tasarim') { if (sheet() === 'closed') setSheet('half'); }
    else setSheet(selected() ? (sheet() === 'full' ? 'full' : 'half') : 'closed');
  }
}

// sekme şeridi her yeniden çizildiğinde: bölüm etiketi, sade adlar, etkin sekmenin bölümüne geçiş
function onTabs() {
  for (const b of tabsEl.querySelectorAll('.tab')) {
    const k = b.dataset.act.slice(4);
    b.dataset.m = TAB_MODE[k] || 'tasarim';
    const ord = MODES[b.dataset.m].indexOf(k); if (ord >= 0 && b.style.order !== String(ord)) b.style.order = String(ord);
    // sade ad; kilitli sekmenin 🔒 işareti korunur (uygulama işareti sekme adının sonuna koyar)
    const lbl = TAB_LABEL[k] && TAB_LABEL[k] + (b.textContent.includes('🔒') ? ' 🔒' : '');
    if (lbl && b.textContent !== lbl) b.textContent = lbl;
  }
  const k = currentTab(), m = TAB_MODE[k];
  if (k !== lastTab) { lastTab = k; if (TAB_GROUP[k]) grp = TAB_GROUP[k]; }
  applyGroups();
  if (m && m !== mode) { mode = m; paintMode(); if (!isDesk() && m !== 'tasarim' && sheet() === 'closed') setSheet('half'); }
  const on = tabsEl.querySelector('.tab.on');
  if (on) { const l = on.offsetLeft, r = l + on.offsetWidth; if (l < tabsEl.scrollLeft || r > tabsEl.scrollLeft + tabsEl.clientWidth) tabsEl.scrollLeft = l - 12; }
  updateTitles();
}
new MutationObserver(onTabs).observe(tabsEl, { childList: true });

/* ---------- parça seçimi ---------- */
let lastTap = 0;
const selected = () => chipsEl.querySelector('.chip.on');
const cleanName = (s) => String(s || '').replace(/\s*(\(oyuk\)|⊘|🔗|⚠)/gu, '').trim();
let lastSel = null;
function onChips() {
  const s = selected(), key = s ? s.dataset.sel : null;
  if (key !== lastSel && Date.now() - lastTap < 900 && !isDesk() && mode === 'tasarim') {
    if (key) { if (sheet() === 'closed') setSheet('half'); } else setSheet('closed');
  }
  lastSel = key;
  if (s) { const l = s.offsetLeft, r = l + s.offsetWidth; if (!isDesk() && (l < chipsEl.scrollLeft || r > chipsEl.scrollLeft + chipsEl.clientWidth)) chipsEl.scrollLeft = l - 10; }
  updateTitles();
}
new MutationObserver(onChips).observe(chipsEl, { childList: true });
$('view').addEventListener('pointerup', () => { lastTap = Date.now(); }, true);
chipsEl.addEventListener('click', () => { lastTap = Date.now(); }, true);

/* ---------- bağlamsal araç şeridi ----------
   Parça seçiliyken (panel kapalı) alttaki sabit çubuğun hemen üstünde, parçanın türüne uygun 4–6 araç.
   Alttaki çubuk hiç değişmez; şerit yalnız seçim varken görünür. a: uygulama düğmesi (data-act), t: sekme. */
const CTX = {
  box: [['Ölçü', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Kabuk', 't', 'shell', 'shell'], ['Pah / radyüs', 't', 'edge', 'edge'], ['Yüze işlem', 't', 'face', 'sqhole']],
  cylinder: [['Ölçü ve diş', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Pah / radyüs', 't', 'edge', 'edge'], ['Kanal', 't', 'face', 'sqhole'], ['Dairesel dizi', 't', 'copy', 'copy']],
  tube: [['Ölçü', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Pah / radyüs', 't', 'edge', 'edge'], ['Çoğalt', 't', 'copy', 'copy']],
  cone: [['Ölçü', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Kabuk', 't', 'shell', 'shell'], ['Çoğalt', 't', 'copy', 'copy']],
  sphere: [['Ölçü', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Kabuk', 't', 'shell', 'shell'], ['Çoğalt', 't', 'copy', 'copy']],
  sheet: [['Ölçü', 't', 'dims', 'ruler'], ['Büküm ve kenarlar', 't', 'type', 'sheet'], ['Açınımı göster', 'a', 'sh-flat', 'eye'], ['Açınım DXF', 'a', 'sh-dxf', 'download']],
  frame: [['Profil ve iskelet', 't', 'type', 'frame'], ['Ölçü', 't', 'dims', 'ruler'], ['Kesim listesi', 'a', 'fr-csv', 'doc'], ['Ağırlık', 't', 'wgt', 'weight']],
  gear: [['Ölçü', 't', 'dims', 'ruler'], ['Dişli türü', 't', 'type', 'gear'], ['Hareket', 't', 'anim', 'play'], ['Çoğalt', 't', 'copy', 'copy']],
  sketch: [['Krokiyi düzenle', 'a', 'sketch-edit', 'pen'], ['Ölçü', 't', 'dims', 'ruler'], ['Delik', 'a', 'hole-round', 'hole'], ['Pah / radyüs', 't', 'edge', 'edge']],
  sweep: [['Profil ve yol', 't', 'type', 'sweep'], ['Ölçü', 't', 'dims', 'ruler'], ['Çoğalt', 't', 'copy', 'copy']],
  loft: [['Kesitler', 't', 'type', 'loft'], ['Ölçü', 't', 'dims', 'ruler'], ['Kabuk', 't', 'shell', 'shell']],
};
const CTX_GENEL = [['Ölçü', 't', 'dims', 'ruler'], ['Konum', 't', 'pos', 'move'], ['Döndür', 't', 'rot', 'rotate'], ['Çoğalt', 't', 'copy', 'copy']];
const ctxEl = $('ctxbar');
let ctxKey = '';
function selPart() {
  const a = window.__app; if (!a || !a.hasSel) return null;
  try { return (a.parts || []).find((p) => p.id === a.sel) || null; } catch (e) { return null; }
}
function renderCtx() {
  if (!ctxEl) return;
  const p = mode === 'tasarim' ? selPart() : null;
  const n = chipsEl.querySelectorAll('.chip').length;
  const tip = p ? (p.gear ? 'gear' : p.type) : '';   // dişli, kroki türünde bir parçadır (p.gear)
  const list = p ? (CTX[tip] || CTX_GENEL).slice() : [];
  if (p && n > 1) list.push(['Montaj', 't', 'mate', 'link']);
  const key = p ? p.id + ':' + tip + ':' + list.length : '';
  if (key === ctxKey) return;
  ctxKey = key;
  ctxEl.hidden = !p;
  ctxEl.innerHTML = p ? list.map(([l, k, v, ic]) => `<button class="ui" type="button" ${k === 'a' ? `data-act="${v}"` : `data-ctab="${v}"`}><svg><use href="#i-${ic}"/></svg>${l}</button>`).join('') : '';
}
if (ctxEl) ctxEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ctab]'); if (!b) return;
  e.stopPropagation(); showTab(b.dataset.ctab);
});

/* ---------- başlıklar ---------- */
function projectName() {
  try { const a = JSON.parse(localStorage.getItem('cizim:auto') || 'null'); if (a && a.projName && a.projName !== 'model') return a.projName; /* 'model' varsayılan ad: başlıkta hep 'Model' */ } catch (e) { /* */ }
  return 'Model';
}
function updateTitles() {
  const n = chipsEl.querySelectorAll('.chip').length, s = selected(), sn = s ? cleanName(s.textContent) : '';
  const name = projectName();
  if (n) showTabs = false;
  appEl.dataset.empty = n || showTabs ? '0' : '1';
  $('t-name').textContent = name;
  $('t-sub').textContent = n ? `${n} parça${sn ? ' · ' + sn + ' seçili' : ''}` : 'Boş proje';
  const k = currentTab();
  if (mode === 'tasarim') {
    $('sh-name').textContent = sn || name;
    $('sh-sub').textContent = sn ? (TAB_LABEL[k] || 'Özellikler') : (n ? 'Bir parçaya dokun, ölçüleri açılsın' : 'Bir şekil ekleyerek başla');
  } else {
    $('sh-name').textContent = MODE_NAME[mode];
    $('sh-sub').textContent = TAB_LABEL[k] || '';
  }
  $('sh-del').hidden = !(mode === 'tasarim' && s);
  renderCtx();
  document.title = name === 'Model' ? 'Çizim Atölyesi' : name + ' · Çizim Atölyesi';
}
setInterval(updateTitles, 2500);
setInterval(renderCtx, 700);   // tür değişince (Tür sekmesi) şerit de değişsin

/* ---------- menü, araçlar, panel ---------- */
function closeAll() { appEl.classList.remove('tools-open', 'menu-open'); }
function openPalette() {
  closeAll(); appEl.classList.add('pal-open');
  const q = $('pal-q'); q.value = ''; renderPalette(); setTimeout(() => q.focus(), 0);
}
function closePalette() { appEl.classList.remove('pal-open'); }
const UI = {
  menu: () => { appEl.classList.toggle('menu-open'); appEl.classList.remove('tools-open'); },
  tools: () => { appEl.classList.add('tools-open'); appEl.classList.remove('menu-open'); },
  close: () => { closeAll(); closePalette(); },
  search: openPalette,
  props: () => setSheet(sheet() === 'closed' ? 'half' : 'closed'),
  'sheet-cycle': () => setSheet(sheet() === 'half' ? 'full' : 'half'),
  'sheet-close': () => setSheet('closed'),
  'show-tabs': () => { showTabs = true; updateTitles(); },
};
window.addEventListener('click', (e) => {
  const u = e.target.closest('[data-ui]');
  if (u && UI[u.dataset.ui]) { e.stopPropagation(); e.preventDefault(); UI[u.dataset.ui](); return; }
  const m = e.target.closest('#nav [data-mode]');
  if (m && m.dataset.mode !== 'tekstil') {
    e.stopPropagation(); e.preventDefault();
    const was = mode;
    setMode(m.dataset.mode);
    if (!isDesk() && was === m.dataset.mode && m.dataset.mode !== 'tasarim') setSheet(sheet() === 'closed' ? 'half' : sheet());
    return;
  }
  // araç ya da menü düğmesi uygulamaya gider; açık listeyi kapat
  if (e.target.closest('#tools [data-act], #menu [data-act], #menu a')) setTimeout(closeAll, 0);
}, true);

// alt paneli parmakla sürükleyerek büyüt / küçült / kapat
let dragY = null;
$('sheethead').addEventListener('pointerdown', (e) => { if (isDesk() || (e.target.closest('button') && !e.target.closest('.grab'))) return; dragY = e.clientY; });
window.addEventListener('pointerup', (e) => {
  if (dragY == null) return;
  const dy = e.clientY - dragY; dragY = null;
  if (dy > 50) setSheet(sheet() === 'full' ? 'half' : 'closed');
  else if (dy < -50) setSheet('full');
});
window.addEventListener('pointercancel', () => { dragY = null; });

/* ---------- komut arama ---------- */
const C = (grp, title, sub, kw, run, icon, tag) => ({ grp, title, sub, kw, run, icon, tag });
const T = (k, title, sub, kw, icon) => C(MODE_NAME[TAB_MODE[k]], title, sub, kw, { tab: k }, icon);
const CMDS = [
  C('Uygulama', 'Klavye kısayolları', 'Bütün tuşlar ve komutlar (? ya da F1)', 'kısayol kısayollar klavye tuş tuşlar yardım komut listesi', { line: 'KISAYOLLAR' }, 'help'),
  C('Tasarım', 'Kutu ekle', 'Dikdörtgen prizma, blok', 'kutu prizma blok plaka', { act: 'add-box' }, 'cube'),
  C('Tasarım', 'Silindir ekle', 'Mil, disk, flanş tabanı', 'silindir mil disk yuvarlak', { act: 'add-cylinder' }, 'cyl'),
  C('Tasarım', 'Küre ekle', '', 'küre top bilye', { act: 'add-sphere' }, 'sphere'),
  C('Tasarım', 'Koni ekle', 'Koni ya da kesik koni', 'koni huni', { act: 'add-cone' }, 'cone'),
  C('Tasarım', 'Boru ekle', 'İçi boş silindir', 'boru tüp', { act: 'add-tube' }, 'tube'),
  C('Tasarım', 'Kroki çiz', '2B şekil çiz, kalınlık ver ya da döndür', 'kroki sketch ekstrüzyon döndür profil çiz', { act: 'sketch-new' }, 'pen'),
  C('Tasarım', 'Süpürme', 'Profili bir yol boyunca süpür', 'süpürme sweep dirsek yol', { act: 'add-sweep' }, 'sweep'),
  C('Tasarım', 'Boru hattı', 'Noktalardan geçen bükümlü boru: standart borular, bükme tablosu (LRA)', 'boru hattı güzergâh hortum kablo bükme tablosu lra hidrolik boru', { act: 'add-boru' }, 'sweep'),
  C('Tasarım', 'Loft', 'İki kesit arasında geçiş', 'loft geçiş', { act: 'add-loft' }, 'loft'),
  C('Tasarım', 'Sac metal', 'Bükümlü sac, açınım', 'sac metal büküm açınım', { act: 'add-sheet' }, 'sheet'),
  C('Tasarım', 'Konstrüksiyon', 'Profil iskelet, kaynaklı çerçeve', 'konstrüksiyon profil iskelet kaynak çerçeve masa', { act: 'add-frame' }, 'frame'),
  C('Tasarım', 'Dişli çark', 'Evolvent düz dişli', 'dişli çark gear', { act: 'add-gear' }, 'gear'),
  C('Tasarım', 'Helis dişli', 'Helis açılı evolvent dişli, ters elli eşiyle', 'helis dişli helisel helical gear', { act: 'add-gear-helis' }, 'gear'),
  C('Tasarım', 'Konik dişli', '90° eksenli konik dişli çifti', 'konik dişli bevel gear açılı', { act: 'add-gear-konik' }, 'gear'),
  C('Tasarım', 'Sonsuz vida ve çark', 'DIN 3975 ölçüleriyle sonsuz vida, çarkıyla', 'sonsuz vida çark worm redüktör', { act: 'add-gear-vida' }, 'gear'),
  C('Tasarım', 'Kremayer', 'Düz dişliyle çalışan dişli çubuk', 'kremayer rack dişli çubuk', { act: 'add-gear-kremayer' }, 'gear'),
  C('Tasarım', 'Zincir dişlisi', 'ISO 606 zincire göre (06B–16B)', 'zincir dişlisi sprocket zincir', { act: 'add-gear-zincir' }, 'gear'),
  C('Tasarım', 'Yuvarlak delik aç', 'Seçili parçaya delik', 'delik matkap yuvarlak', { act: 'hole-round' }, 'hole'),
  C('Tasarım', 'Kare delik aç', '', 'delik kare cep', { act: 'hole-square' }, 'sqhole'),
  C('Tasarım', '2B çizim', 'AutoCAD tarzı çizim, DXF', '2b çizim dxf autocad', { act: 'cad2d' }, 'draw'),
  C('Tasarım', 'Tarama / STL içe aktar', 'STL, OBJ, PLY, GLB → düzenlenebilir CAD ya da ağ', 'tarama stl obj ply glb içe aktar mesh ağ fotogrametri photo cad tersine mühendislik', { act: 'scan-import' }, 'cube'),
  C('Tasarım', 'Ürün Kataloğu', 'Standart ölçülü hırdavat, rulman, demir profil ve makine elemanı: cıvata, somun, pul, rulman, IPE, HEA, UPN, kutu, köşebent, pim, segman, kama, O-ring (ISO / DIN / EN) (U)', 'ürün katalog katalogu hırdavat rulman bilyalı yatak 6204 profil ipe hea upn u demir kutu profil köşebent l demir pim segman sekman kama o-ring oring conta putrel kiriş nalbur cıvata civata vida alyan imbus somun pul rondela grover dişli çubuk saplama setskur iso din standart parça kütüphane', { act: 'katalog' }, 'cube'),
  C('Tasarım', 'Telefon cetveli', 'Su terazisi, açı ölçer, gönye kontrolü, ekran cetveli, fotoğraftan ölçü (kart / A4 ile) (T)', 'telefon cetvel cetveli su terazisi terazi açı ölçer iletki gönye eğim ölçü ölç ölçmek metre mezura fotoğraftan ölçü kamera kart a4 kumpas', { act: 'cetvel' }, 'ruler'),
  C('Tasarım', 'İş emri PDF', 'Atölyeye: parça listesi, işlem sırası, kesim listesi, satın alma, montaj sırası, kontrol ve imza (I)', 'iş emri is emri iş emri pdf üretim emri atölye föy talimat kesim listesi parça listesi kontrol listesi', { act: 'is-emri' }, 'doc'),
  C('Tasarım', 'Makine elemanları', 'Standart ölçülü IEC motor, UCP / UCF rulman, NMRV redüktör, ayak, tekerlek, sigma profil (E)', 'makine eleman motor elektrik motoru rulman yatak ucp ucf redüktör sonsuz vida nmrv ayak teker tekerlek sigma profil kütüphane hazır parça', { act: 'elemanlar' }, 'gear'),
  C('Tasarım', 'Parça tarama (fotoğraf)', 'Parçaya dokun: yalnız o parça izlenir, farklı açılardan fotoğraflar kendiliğinden çekilir (Android uygulaması)', 'parça tarama fotoğraf fotogrametri kırık parça tersine mühendislik nesne ayırma', { act: 'parca-tarama' }, 'eye'),
  C('Tasarım', 'LUMEN SCAN (deneysel)', 'Telefon ışığını uygulama yönetir: flaşlı / flaşsız ölçüm kareleri tek kesintisiz akışta (Android)', 'lumen scan flaş ışık optik tarama fotometrik deneysel', { act: 'lumen-tarama' }, 'eye'),
  C('Tasarım', 'Malzeme analizi', 'Mıknatıs testi (telefon pusulası) + ağırlık / hacim → olası malzeme', 'malzeme analizi mıknatıs yoğunluk alüminyum çelik pirinç ahşap plastik hangi malzeme', { act: 'malzeme-analizi' }, 'cube'),
  C('Tasarım', 'Canlı 3B tarama', 'Telefonu nesnenin çevresinde gezdir: ARCore derinliğiyle gerçek zamanlı ağ, eksik yerler kırmızı (Android uygulaması)', 'canlı tarama 3b tarama arcore derinlik kamera nokta bulutu tsdf tersine mühendislik gerçek zamanlı', { act: 'canli-tarama' }, 'cube'),
  C('Tasarım', 'Kamera kalibrasyonu', 'ChArUco tahtası + 12 fotoğrafla lens profili: fotoğraftan ölçüde bükülme düzeltmesi, internetsiz', 'kamera kalibrasyonu kalibrasyon lens bozulma düzeltme charuco tahta odak fotogrametri tarama', { act: 'kamera-kalibrasyon' }, 'cube'),
  C('Tasarım', 'Titreşim ölçümü (rezonans avcısı)', 'Telefonun ivme sensörüyle doğal frekans, sönüm ve devir katları (R)', 'titreşim titresim rezonans rezonans avcısı doğal frekans ivme sensör darbe testi dengesizlik hizasızlık gevşeklik', { act: 'cetvel-titresim' }, 'wave'),
  C('Tasarım', 'Tırlama dinleyici', 'Kesim sesinden tırlama ve tırlamasız devirler (D)', 'tırlama tirlama titreme ses dinle kesimi dinle mikrofon kararlı devir chatter freze tezgâh', { act: 'cetvel-tirlama' }, 'wave'),
  C('Mekatronik', 'Hareketi anlat', 'Hareketi yaz, uygun mekanizmayı uygulama seçsin (A)', 'hareketi anlat hareket mekanizma seç eksantrik krank silindir servo malta strok çevrim', { line: 'HAREKETİ ANLAT' }, 'gear'),
  C('Mekatronik', 'Sıcakta geçme', 'Delik / mil geçmesi çalışma sıcaklığında, ISO 286 (G)', 'sıcakta geçme sicakta gecme geçme tolerans h7 sıkı geçme ısıl genleşme sıcak geçirme', { line: 'SICAKTA GEÇME' }, 'calc'),
  C('Üretim', 'Montaj kitapçığı (PDF)', 'Adım adım resimli montaj talimatı, sıkma torkları, alet listesi (Shift+K)', 'montaj kitapçığı kitapçık montaj talimatı resimli talimat tork anahtar alet listesi', { line: 'MONTAJ KİTAPÇIĞI' }, 'doc'),
  C('Üretim', 'Montaj videosu', 'Montaj sırası baştan sona oynatılır, video iner (V)', 'montaj videosu video montaj sırası animasyon kayıt webm', { line: 'MONTAJ VİDEOSU' }, 'play'),
  C('Üretim', 'Ters takılamaz kontrolü (poka-yoke)', 'Ters çevrilince yine oturan parçaları bulur (P)', 'poka yoke pokayoke ters takılma ters takılamaz yanlış montaj konum pimi', { line: 'TERS TAKILAMAZ' }, 'link'),
  C('Tasarım', 'Tek fotoğraftan tahmini model', 'Yapay zekâ ile kaba 3B model (internet, giriş gerekir)', 'fotoğraf foto resim tahmini model yapay zeka 3b photo', { act: 'photo-model' }, 'eye'),
  C('Tasarım', 'Sunum görünümü', 'SolidWorks gibi açık zemin, gölge, yansıma ve gerçek malzeme görünüşü (aç / kapat)', 'sunum görünüm gerçekçi render gölge malzeme parlak solidworks fotoğraf beyaz zemin', { act: 'sunum' }, 'eye'),
  C('Tasarım', 'Yazıyla düzenle', 'Yapay zekâya yaz: kapak ekle, delik aç, boyu uzat (internet, giriş gerekir)', 'yazı komut düzenle yapay zeka kapak ekle değiştir ai edit', { act: 'ai-duzenle' }, 'pen'),
  T('dims', 'Ölçüler', 'Seçili parçanın boyutları', 'ölçü boyut çap yükseklik genişlik', 'ruler'),
  T('type', 'Tür değiştir', 'Parçanın şeklini değiştir', 'tür şekil', 'cube'),
  T('pos', 'Konum', 'X, Y, Z konumu', 'konum yer taşı', 'move'),
  T('rot', 'Döndür', 'X°, Y°, Z° döndürme', 'döndür açı', 'rotate'),
  T('copy', 'Çoğalt, dizi, ayna', '', 'çoğalt kopya dizi ayna', 'copy'),
  T('face', 'Yüze işlem', 'Yüze delik, çıkıntı, kroki, desen', 'yüz delik çıkıntı desen', 'hole'),
  T('edge', 'Kenar yuvarlama ve pah', '', 'kenar yuvarlama pah radyus', 'edge'),
  T('shell', 'Kabuk', 'İçini boşalt', 'kabuk boşalt et kalınlığı', 'shell'),
  T('mate', 'Montaj eşleşmeleri', 'Yüzü yüze, eş merkez', 'montaj eşleşme mate', 'link'),
  T('link', 'Bağ ve eklemler', 'Menteşe, kayar eklem', 'bağ menteşe eklem kayar', 'link'),
  T('part', 'Parça ayarları', 'Renk, gizle, ad', 'parça renk gizle', 'stack'),
  T('param', 'Değişkenler ve denklemler', 'Ölçüleri değişkene bağla, geçmişi geri sar', 'değişken denklem parametrik formül ifade geçmiş geri sar ağaç', 'calc'),
  T('view', 'Görünüm', 'Kesit, ölçüm, birim', 'görünüm kesit ölçüm birim', 'eye'),
  T('sheet', 'Teknik resim', 'Ölçülü görünüşler, PDF', 'teknik resim pdf görünüş kesit', 'doc'),
  T('anim', 'Hareket etüdü', 'Mekanizmayı oynat', 'hareket animasyon mekanizma', 'play'),
  T('occt', 'B-Rep hassas katı', 'STEP, IGES, kesin Boolean', 'brep b-rep step iges occt katı', 'cube'),
  C('Tasarım', 'Ekrana sığdır', '', 'sığdır yakınlaştır görünüm', { act: 'fit' }, 'fit'),
  C('Tasarım', 'Taşı (sürükle)', 'Parçayı sürükleyerek taşı', 'taşı sürükle', { act: 'move' }, 'move'),
  C('Tasarım', 'Seçili parçayı sil', '', 'sil kaldır', { act: 'del' }, 'trash'),
  C('Tasarım', 'Geri al', '', 'geri al undo', { act: 'undo' }, 'undo'),
  C('Tasarım', 'İleri al', '', 'ileri al redo', { act: 'redo' }, 'redo'),
  T('fem', 'Mühendislik analizi (FEA)', 'Gerilme, frekans, ısı, burkulma', 'fea analiz gerilme sehim frekans ısı burkulma sonlu eleman', 'chart'),
  T('sim', 'Sanal test', 'Dayanım, titreşim, ömür, öneriler', 'sanal test gelecek ömür yorulma', 'wave'),
  T('str', 'Dayanım uyarıları', '', 'dayanım büküm uyarı', 'chart'),
  T('wgt', 'Ağırlık ve ağırlık merkezi', '', 'ağırlık kütle kg merkez', 'weight'),
  T('meka', 'Mekatronik Mühendisliği', 'Motor + vida, rulman ömrü, pnömatik silindir; hesap raporu', 'mekatronik motor servo vida bilyalı rulman ömür pnömatik silindir tork atalet iso 281 15552', 'gear'),
  T('cam', 'CNC freze', '3 eksen takım yolu, simülasyon, G-kodu', 'cnc freze g-kodu gkod takım yolu cam 3 eksen', 'cnc'),
  C('Üretim', 'CNC torna', '11 operasyon, simülasyon, Fanuc G-kodu', 'cnc torna lathe mil vida g-kodu', { lathe: true }, 'lathe', 'Torna'),
  T('mfg', 'Üretilebilirlik kontrolü', '', 'üretilebilirlik üretim kontrol', 'check'),
  T('kalip', 'Kalıp tasarımı (plastik enjeksiyon)', 'Çıkma açısı, ters açı, kapama kuvveti, erkek / dişi kalıp', 'kalıp enjeksiyon plastik çıkma açısı draft ters açı undercut erkek dişi maça boşluk çekme payı kapama kuvveti ayırma düzlemi', 'stack'),
  T('cost', 'Maliyet', '', 'maliyet fiyat para', 'coin'),
  T('weld', 'Kaynak planı', '', 'kaynak dikiş', 'flame'),
  T('asm', 'Montaj sırası', 'Patlatılmış görünüm, montaj adımları', 'montaj sırası patlatılmış', 'stack'),
  T('calc', 'Hesap ve dışa aktarma', 'Hacim, STEP, 3MF', 'hesap dışa aktar step 3mf hacim', 'calc'),
  C('Üretim', 'STL indir', '3B yazıcı için', 'stl indir yazıcı 3b baskı', { act: 'stl' }, 'download'),
  ...[['braket', 'L braket', 'Delik, pah, yuvarlama'], ['flans', 'Flanş', 'Daire üzerinde delikler, göbek'], ['kutu', 'Menteşeli kutu', 'Kabuk ve menteşe'],
    ['mil', 'Mil ve burç', 'Eş merkezli montaj'], ['sac', 'Sac U kanal', 'Sac metal açınımı'], ['masa', 'Masa iskeleti', 'Konstrüksiyon, kaynak'],
    ['dirsek', 'Boru dirseği', 'Süpürme']].map(([k, t, s]) => C('Örnekler', t + ' örneğini aç', s, 'örnek ' + t, { ex: k }, 'folder')),
  C('Uygulama', 'Projeler', 'Kaydet, aç, yeni proje', 'proje kaydet aç yeni dosya', { act: 'projects' }, 'folder'),
  C('Uygulama', 'Bulut yedeği', 'Projeleri Google hesabına yedekle, silip yükleyince ya da yeni telefonda geri yükle', 'yedek yedekle bulut geri yükle kaybolan proje silindi telefon değiştir hesap otomatik yedek', { act: 'yedek-ac' }, 'folder'),
  C('Uygulama', 'Komut kılavuzu', 'Bütün komutlar, sesli komutlar ve tuşlar açıklamalarıyla', 'kılavuz kullanma kılavuzu komut komutlar nasıl yardım sesli anlatım', { href: '../kilavuz/index.html' }, 'help'),
  C('Uygulama', 'Rehber ve örnekler', '', 'rehber yardım örnek nasıl', { act: 'guide' }, 'help'),
  C('Uygulama', 'Sesli komut', '', 'ses mikrofon konuş', { act: 'mic' }, 'mic'),
  C('Uygulama', 'Ana ekran', 'Makine / Tekstil / Ayakkabı seçimi', 'ana ekran tekstil moda makine ayakkabı bölüm değiştir', { href: '../?sec=1' }, 'home'),
];
const DEFAULT = ['Kutu ekle', 'Silindir ekle', 'Kroki çiz', 'Yuvarlak delik aç', 'Mühendislik analizi (FEA)', 'CNC freze', 'CNC torna', 'Teknik resim', 'Flanş örneğini aç', 'Projeler'];

const norm1 = (c) => c.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const norm = (s) => [...String(s)].map(norm1).join('');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function highlight(title, q) {
  if (!q) return esc(title);
  const chars = [...title], map = []; let n = '';
  chars.forEach((c, i) => { const x = norm1(c); for (let j = 0; j < x.length; j++) map.push(i); n += x; });
  const at = n.indexOf(q);
  if (at < 0) return esc(title);
  const a = map[at], b = map[at + q.length - 1] + 1;
  return esc(chars.slice(0, a).join('')) + '<mark>' + esc(chars.slice(a, b).join('')) + '</mark>' + esc(chars.slice(b).join(''));
}
let palItems = [], palSel = 0;
function renderPalette() {
  const q = norm($('pal-q').value.trim());
  let list;
  if (!q) list = DEFAULT.map((t) => CMDS.find((c) => c.title === t)).filter(Boolean);
  else {
    list = CMDS.map((c) => {
      const D = window.__dil, en = D && D.dil !== 'tr' ? D.cevir : null;
      const t = norm(en ? en(c.title) : c.title), k = norm((en ? c.title + ' ' + en(c.sub) + ' ' : '') + c.kw + ' ' + c.sub);
      let s = 0;
      if (t.startsWith(q)) s = 4; else if (t.split(/\s+/).some((w) => w.startsWith(q))) s = 3; else if (t.includes(q)) s = 2;
      else if (k.split(/\s+/).some((w) => w.startsWith(q))) s = 1.5; else if (k.includes(q)) s = 1;
      return [s, c];
    }).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, c]) => c).slice(0, 14);
    // komut satırı (MOVE 10 0 0, DELİK 8, BOX 100 50 30): uygulamanın komut sistemine gider.
    // Parametreli satır en üste (Enter onu çalıştırır); tek kelimelik komut adı aramanın sonuna eklenir.
    const raw = $('pal-q').value.trim();
    const info = window.__commandSystem && window.__commandSystem.inspect(raw);
    if (info) {
      const hasArgs = /\s/.test(raw) && !info.error;
      const item = { title: (hasArgs ? '▶ ' : '') + raw, sub: info.error ? info.name + ' — ' + info.error + (info.usage ? ' · ' + info.usage : '') : info.name + (info.usage ? ' · ' + info.usage : ''), icon: 'play', tag: 'Komut', run: { line: raw } };
      if (hasArgs) list = [item, ...list]; else list = [...list, item];
    }
  }
  palItems = list; palSel = 0;
  const box = $('pal-list');
  if (!list.length) { box.innerHTML = `<div class="pal-empty">“${esc($('pal-q').value)}” için sonuç yok. Başka bir kelime dene: delik, CNC, analiz, kalıp…</div>`; return; }
  // arama varken en iyi eşleşme en üstte (Enter onu çalıştırır); bölüm adı sağdaki etikette
  const groups = [[q ? 'SONUÇLAR' : 'SIK KULLANILANLAR', list]];
  let i = 0;
  box.innerHTML = groups.map(([g, xs]) => `<div class="pal-h">${esc(g)}</div>` + xs.map((c) => {
    const idx = i++;
    const tag = c.tag || c.grp;
    return `<button class="ui pal-it" role="option" data-i="${idx}" aria-selected="${idx === 0}"><span class="pal-ic"><svg><use href="#i-${c.icon}"/></svg></span>` +
      `<span class="pal-t"><b>${highlight(window.__dil && window.__dil.dil !== 'tr' ? window.__dil.cevir(c.title) : c.title, q)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</span>${tag ? `<span class="pal-tag">${esc(tag)}</span>` : ''}</button>`;
  }).join('')).join('');
}
function movePal(d) {
  if (!palItems.length) return;
  palSel = (palSel + d + palItems.length) % palItems.length;
  for (const b of $('pal-list').querySelectorAll('.pal-it')) b.setAttribute('aria-selected', String(Number(b.dataset.i) === palSel));
  const cur = $('pal-list').querySelector(`[data-i="${palSel}"]`); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
const clickAct = (a) => { const b = [...document.querySelectorAll(`[data-act="${a}"]`)].find((x) => x.offsetParent) || document.querySelector(`[data-act="${a}"]`); if (b) b.click(); };
function waitFor(sel, cb, ms = 4000) {
  const t0 = Date.now();
  const tick = () => { const el = document.querySelector(sel); if (el) cb(el); else if (Date.now() - t0 < ms) setTimeout(tick, 60); };
  tick();
}
// sekme görünür olsun: bölümü, grubu seçer, boş model ekranını açar (sekmeye tıklamaz)
function reveal(k) {
  const m = TAB_MODE[k] || 'tasarim';
  if (m !== mode) { mode = m; paintMode(); }
  if (TAB_GROUP[k]) grp = TAB_GROUP[k];
  showTabs = true; updateTitles(); applyGroups();
  if (!isDesk() && sheet() === 'closed') setSheet('half');
}
function showTab(k) {
  reveal(k);
  const m = TAB_MODE[k] || 'tasarim';
  mode = m; paintMode();
  clickTab(k);
  if (!isDesk()) setSheet(sheet() === 'full' ? 'full' : 'half');
}
function runCmd(c) {
  closePalette();
  const r = c.run;
  if (r.line != null) {
    const cs = window.__commandSystem;
    if (cs) cs.runLine(r.line, 'palette').catch((e) => { if (e && e.code !== 'EXECUTION_FAILED' && e.code !== 'NOT_AVAILABLE') cs.toast(e.message); });
  } else if (r.act) clickAct(r.act);
  else if (r.tab) showTab(r.tab);
  else if (r.ex) { clickAct('guide'); waitFor(`[data-ex="${r.ex}"]`, (el) => el.click()); }
  else if (r.lathe) { showTab('cam'); waitFor('#tabbody [data-act="lz-on"]', (el) => el.click()); }
  else if (r.href) location.href = r.href;
}
$('pal-list').addEventListener('click', (e) => { const b = e.target.closest('.pal-it'); if (b) { e.stopPropagation(); runCmd(palItems[Number(b.dataset.i)]); } });
$('pal-q').addEventListener('input', renderPalette);
$('palette').addEventListener('click', (e) => { if (e.target.id === 'palette') closePalette(); });
document.addEventListener('keydown', (e) => {
  const open = appEl.classList.contains('pal-open');
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (open) closePalette(); else openPalette(); return; }
  if (open) {
    if (e.key === 'ArrowDown') { e.preventDefault(); movePal(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); movePal(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (palItems[palSel]) runCmd(palItems[palSel]); }
    else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    e.stopPropagation();
    return;
  }
  if (e.key === 'Escape' && (appEl.classList.contains('menu-open') || appEl.classList.contains('tools-open'))) closeAll();
}, true);

/* ---------- akıllı rehber: "Yerini ekranda göster" ----------
   Yardım konusunun hedefini (sekme ya da düğme) yapmadan işaretler; kullanıcı yerini görüp kendisi dokunur. */
function isaretle(el, msg) {
  if (!el) return false;
  try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* */ }
  el.classList.remove('isaret'); void el.offsetWidth; el.classList.add('isaret');
  setTimeout(() => el.classList.remove('isaret'), 6000);
  if (msg && window.__commandSystem && window.__commandSystem.toast) window.__commandSystem.toast(msg);
  return true;
}
function goster(g) {
  if (!g) return;
  closeAll(); closePalette();
  const acts = g.act || [];
  if (g.tab && TAB_MODE[g.tab]) {
    const m = TAB_MODE[g.tab];
    reveal(g.tab);
    setTimeout(() => {
      if (m !== 'tasarim') isaretle(document.querySelector(`#nav [data-mode="${m}"]`));
      else if (!isDesk() && groupsEl && TAB_GROUP[g.tab]) isaretle(groupsEl.querySelector(`[data-grp="${TAB_GROUP[g.tab]}"]`));
      isaretle(tabsEl.querySelector(`[data-act="tab-${g.tab}"]`), `İşaretli yer: ${MODE_NAME[m]} → ${TAB_LABEL[g.tab] || g.tab}. Dokununca açılır.`);
    }, 320);
    return;
  }
  const a = acts[0];
  const all = a ? [...document.querySelectorAll(`[data-act="${a}"]`)] : [];
  const gorunur = all.find((x) => x.offsetParent && !x.closest('#tools, #menu, #panel, #ctxbar'));
  if (gorunur) { isaretle(gorunur, 'İşaretli düğmeye dokun.'); return; }
  const liste = all.find((x) => x.closest('#tools'));
  if (liste) {
    if (!isDesk()) { UI.tools(); }
    const d = liste.closest('details'); if (d) d.open = true;
    setTimeout(() => isaretle(liste, 'Tümü listesinde işaretli satıra dokun.'), 300);
    return;
  }
  const menude = all.find((x) => x.closest('#menu'));
  if (menude) { appEl.classList.add('menu-open'); setTimeout(() => isaretle(menude, '☰ menüde işaretli satıra dokun.'), 280); return; }
  isaretle(document.querySelector('#top [data-ui="search"]'), 'Üstteki büyütece dokun, işin adını yaz.');
}

// testler ve ileride başka modüller için küçük bir kapı
window.__shell = { setMode, showTab, reveal, goster, groupOf: (k) => TAB_GROUP[k] || null, setSheet, openPalette, closePalette, modeOf: (k) => TAB_MODE[k] || 'tasarim', isDesk, get mode() { return mode; }, get sheet() { return sheet(); } };
paintMode();
