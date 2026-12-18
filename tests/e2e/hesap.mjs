// Hesap ve abonelik (hesap/): bölüm kilidi, Google ile giriş dönüşü, deneme, Google Play satın alma ve geri yükleme.
// Supabase ve Google Play taklit edilir (internet gerekmez). Kilit açık hali config.js değiştirilerek denenir.
// Çalıştır: node tests/e2e/hesap.mjs
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, createRunner, expect, ROOT, waitReady } from './lib.mjs';
import { SUPABASE_URL } from '../../hesap/config.js';

const R = createRunner('hesap');
const { srv, url } = await startServer();
const browser = await launch();
const DAY = 864e5;
const CFG = fs.readFileSync(path.join(ROOT, 'hesap/config.js'), 'utf8');
const CFG_ON = CFG.replace('export const PAYWALL = false;', 'export const PAYWALL = true;');
if (CFG_ON === CFG) throw new Error('config.js içinde PAYWALL satırı bulunamadı');

// Sahte Supabase: durum test içinden değiştirilir
function fakeBackend(state) {
  return async (route) => {
    const req = route.request(), u = new URL(req.url());
    state.calls.push(u.pathname);
    const ok = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const auth = req.headers()['authorization'] || '';
    if (u.pathname === '/auth/v1/user') return auth === 'Bearer erisim-1' ? ok({ email: 'deniz@ornek.com' }) : route.fulfill({ status: 401, body: '{}' });
    if (u.pathname === '/rest/v1/rpc/my_access') return ok({ trial_ends_at: new Date(Date.now() + state.trialDays * DAY).toISOString(), subscriptions: state.subs });
    if (u.pathname === '/functions/v1/play-verify') {
      const b = JSON.parse(req.postData() || '{}'); state.verified.push(b);
      state.subs = [{ product_id: b.productId, plan: 'atolye', sections: ['makine', 'tekstil', 'ayakkabi'], state: 'SUBSCRIPTION_STATE_ACTIVE', expires_at: new Date(Date.now() + 30 * DAY).toISOString(), auto_renewing: true }];
      return ok({ ok: true });
    }
    if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
    if (u.pathname === '/functions/v1/hesap-sil') { state.deleted = { auth, body: JSON.parse(req.postData() || '{}') }; return ok({ ok: true }); }
    return route.fulfill({ status: 404, body: '{}' });
  };
}

async function ctxWith({ paywall = true, billing = false, view } = {}) {
  // bypassCSP: yalnız test aracının kendi bekleme kodu için (yeni Playwright sürümleri sıkı CSP'de eval'e takılıyor).
  // Sayfanın güvenlik ayarı değişmez; ayrıca aşağıdaki test CSP'nin sayfada durduğunu doğrular.
  const ctx = await browser.newContext({ ...(view || { viewport: { width: 1280, height: 860 } }), bypassCSP: true });
  const state = { trialDays: 10, subs: [], calls: [], verified: [] };
  if (paywall) await ctx.route('**/hesap/config.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: CFG_ON }));
  await ctx.route(SUPABASE_URL + '/**', fakeBackend(state));
  await ctx.route('https://unpkg.com/**', (r) => r.abort());
  if (billing) {
    // Play Store içindeki uygulamayı taklit: Digital Goods + Payment Request
    await ctx.addInitScript(() => {
      window.getDigitalGoodsService = async () => ({
        getDetails: async (ids) => ids.map((id) => ({ itemId: id, price: { currency: 'TRY', value: id.startsWith('atolye_aylik') ? '9588.00' : '4788.00' } })),
        listPurchases: async () => (window.__owned || []),
      });
      window.PaymentRequest = class {
        constructor(m) { this.sku = m[0].data.sku; }
        async show() { window.__bought = this.sku; return { details: { purchaseToken: 'jeton-' + this.sku }, complete: async (r) => { window.__completed = r; } }; }
      };
    });
  }
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  return { ctx, p, state, errs };
}
// Google girişi bu sekmede başlatılmış gibi (oturum sabitlemeye karşı dönüş yalnız o zaman kabul edilir), sonra dönüş
const login = async (p, extra = '') => {
  await p.goto(url + 'kilavuz/index.html');
  await p.evaluate(() => sessionStorage.setItem('cizim:giris-bekliyor', String(Date.now())));
  return p.goto(url + 'hesap/' + extra + '#access_token=erisim-1&refresh_token=yenile-1&expires_in=3600&token_type=bearer');
};

await R.test('Saldırı (oturum sabitleme): bu sekmede başlatılmamış girişte bağlantıdaki anahtar oturum açmaz, adresten silinir', async () => {
  const { ctx, p } = await ctxWith({ paywall: true });
  await p.goto(url + 'hesap/?bolum=makine#access_token=SALDIRGAN&refresh_token=SR&expires_in=3600&token_type=bearer');
  await p.waitForSelector('#login:not([hidden])');
  expect(await p.evaluate(() => localStorage.getItem('cizim:oturum')) === null, 'saldırganın oturumu yazıldı');
  expect(!p.url().includes('access_token'), 'anahtar adreste kaldı');
  expect(/bu sekmede başlatılmadı/.test(await p.textContent('#msg')), 'kullanıcıya söylenmeli');
  await ctx.close();
});

await R.test('Kilit kapalıyken (varsayılan) bölümler açılır, sunucuya hiç istek gitmez', async () => {
  const { ctx, p, state } = await ctxWith({ paywall: false });
  await p.goto(url + 'ayakkabi.html'); await p.waitForTimeout(600);
  expect(p.url().endsWith('/ayakkabi.html'), 'yönlendirme olmadı: ' + p.url());
  expect(!state.calls.length, 'istek: ' + state.calls);
  await p.goto(url + '?sec=1'); await p.waitForTimeout(300);
  expect(await p.locator('#hesap-link').isHidden(), 'açılışta Hesabım bağlantısı gizli');
  await ctx.close();
});

await R.test('Kilit açık, giriş yok: bölüm ücretsiz sürümde açılır (yönlendirme yok); rozet Hesabım\'a götürür; giriş ve paketler görünür, satın alma kapalı', async () => {
  const { ctx, p, errs } = await ctxWith();
  await p.goto(url + 'ayakkabi.html');
  await p.waitForSelector('#hesap-pill');
  expect(p.url().endsWith('/ayakkabi.html'), 'bölümde kaldı: ' + p.url());
  expect((await p.textContent('#hesap-pill')).includes('Ücretsiz sürüm'), await p.textContent('#hesap-pill'));
  expect(await p.evaluate(() => window.__cizimYetki.durum) === 'ucretsiz', 'durum ücretsiz');
  await p.click('#hesap-pill'); await p.waitForURL(/\/hesap\/\?bolum=ayakkabi/);
  expect(decodeURIComponent(p.url()).includes('geri=' + url + 'ayakkabi.html'), 'geri adresi: ' + p.url());
  await p.waitForSelector('#login:not([hidden])');
  expect((await p.textContent('#msg')).includes('Ayakkabı Modelhanesi ücretsiz sürümde açık'), await p.textContent('#msg'));
  expect(await p.locator('#free').isVisible() && (await p.getAttribute('#free', 'href')) === url + 'ayakkabi.html', 'ücretsiz sürümle devam bağlantısı');
  expect(await p.locator('.card').count() === 4, '4 paket kartı');
  expect(await p.locator('.card button:disabled').count() === 4, 'giriş yokken satın alma kapalı');
  expect(await p.locator('#nobill').isVisible(), 'tarayıcıda "Android uygulamasından alınır" notu');
  // Google girişi Supabase'e gider, dönüş adresi bu sayfa
  let to = '';
  await p.route(SUPABASE_URL + '/auth/v1/authorize**', (r) => { to = r.request().url(); r.fulfill({ status: 200, body: 'ok' }); });
  await p.click('#google'); await p.waitForTimeout(300);
  const tu = new URL(to);
  expect(tu.searchParams.get('provider') === 'google', 'sağlayıcı google');
  expect(tu.searchParams.get('redirect_to').startsWith(url + 'hesap/?bolum=ayakkabi'), 'dönüş adresi: ' + tu.searchParams.get('redirect_to'));
  // makine bölümü (yeni/ alt klasörü) de ücretsiz açılır; kilit açıkken açılışta Hesabım bağlantısı görünür
  await p.goto(url + 'yeni/'); await p.waitForSelector('#hesap-pill');
  expect(/\/yeni\/(index\.html)?$/.test(p.url()), 'yeni arayüzde kaldı: ' + p.url());
  await p.goto(url + '?sec=1'); await p.waitForSelector('#hesap-link:not([hidden])');
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Girişten dönüş: oturum kaydedilir, adres temizlenir, deneme süresi görünür, bölüme dönülür ve deneme rozeti çıkar', async () => {
  const { ctx, p, errs } = await ctxWith();
  await login(p, '?bolum=ayakkabi&geri=' + encodeURIComponent(url + 'ayakkabi.html'));
  await p.waitForSelector('#status:not([hidden])');
  await p.waitForFunction(() => document.querySelector('#state').textContent.includes('gün kaldı'));
  expect(!p.url().includes('access_token'), 'anahtar adres çubuğundan silindi');
  expect((await p.textContent('#who')).includes('deniz@ornek.com'), 'e-posta');
  expect((await p.textContent('#state')).includes('10 gün kaldı'), await p.textContent('#state'));
  expect(await p.locator('#msg').isHidden(), 'erişim varken uyarı yok');
  expect(await p.locator('#restore').isHidden(), 'tarayıcıda geri yükleme düğmesi gizli');
  await p.click('#back'); await p.waitForURL(/ayakkabi\.html$/);
  await p.waitForSelector('#hesap-pill');
  expect((await p.textContent('#hesap-pill')).includes('Deneme · 10 gün'), await p.textContent('#hesap-pill'));
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Deneme bitti: bölüm ücretsiz sürümde açılır, Hesabım uyarısı; başka siteye "geri" bağlantısı kabul edilmez', async () => {
  const { ctx, p, state } = await ctxWith();
  state.trialDays = -1;
  await login(p, '?geri=' + encodeURIComponent('https://kotu.example/'));
  await p.waitForFunction(() => document.querySelector('#state').textContent.includes('Deneme süren doldu'));
  expect(await p.locator('#back').isHidden(), 'dış site geri bağlantısı gizli');
  await p.goto(url + 'ayakkabi.html'); await p.waitForSelector('#hesap-pill');
  expect(p.url().endsWith('/ayakkabi.html') && (await p.textContent('#hesap-pill')).includes('Ücretsiz sürüm'), 'ücretsiz sürüm: ' + p.url());
  await p.goto(url + 'hesap/?bolum=ayakkabi&geri=' + encodeURIComponent(url + 'ayakkabi.html'));
  await p.waitForFunction(() => !document.querySelector('#msg').hidden);
  expect((await p.textContent('#msg')).includes('paket gerekiyor') && (await p.textContent('#msg')).includes('ücretsiz sürümde'), await p.textContent('#msg'));
  expect((await p.textContent('#back')) === 'Ücretsiz sürümle devam et' && await p.locator('#back').isVisible(), 'geri düğmesi');
  await ctx.close();
});

await R.test('Play Store içinde: mağaza fiyatı görünür, Atölye satın alınır, sunucuda doğrulanır, bölüm açılır; geri yükleme çalışır', async () => {
  const { ctx, p, state, errs } = await ctxWith({ billing: true });
  state.trialDays = -1;
  await login(p, '?bolum=tekstil');
  await p.waitForSelector('#restore:not([hidden])');
  await p.waitForFunction(() => document.querySelector('.card.best .price').textContent.includes('9.588'));
  expect(await p.locator('#nobill').isHidden(), 'uygulama içinde not gizli');
  await p.click('.card.best button');
  await p.waitForFunction(() => document.querySelector('.card.best .own'));
  expect(await p.evaluate(() => window.__bought) === 'atolye_aylik', 'satın alınan ürün');
  expect(await p.evaluate(() => window.__completed) === 'success', 'ödeme penceresi başarıyla kapandı');
  expect(state.verified.some((v) => v.productId === 'atolye_aylik' && v.purchaseToken === 'jeton-atolye_aylik'), 'sunucu doğrulaması: ' + JSON.stringify(state.verified));
  expect((await p.textContent('#state')).includes('Atölye · 3 bölüm · Aylık'), await p.textContent('#state'));
  expect(await p.locator('#msg').isHidden(), 'tekstil artık açık');
  // yalnız aylık paket var (Play TR üst sınırı 40.800 TL): dönem seçimi görünmez
  expect(await p.locator('.period').isHidden(), 'dönem sekmesi gizli');
  // geri yükleme: telefonda süren satın alma sunucuya yeniden bildirilir
  state.verified.length = 0;
  await p.evaluate(() => { window.__owned = [{ itemId: 'tek_makine_aylik', purchaseToken: 'eski-jeton' }, { itemId: 'yabanci_urun', purchaseToken: 'x' }]; });
  await p.click('#restore'); await p.waitForTimeout(400);
  expect(state.verified.length === 1 && state.verified[0].purchaseToken === 'eski-jeton', 'yalnız tanınan ürün geri yüklendi: ' + JSON.stringify(state.verified));
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

// ---------- Ücretsiz sürüm kuralları (makine): sekme kilidi, dışa aktarma, proje sınırı, AI ----------
const appAct = (p, a) => p.evaluate((x) => { const b = document.createElement('button'); b.dataset.act = x; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, a);
const indirmeYok = async (p, fn) => { let n = 0; const say = () => n++; p.on('download', say); await fn(); await p.waitForTimeout(1500); p.off('download', say); return n === 0; };
const indir = async (p, fn) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), fn()]); return { ad: d.suggestedFilename(), b: fs.readFileSync(await d.path()) }; };
async function makineAc(p) {
  await p.addInitScript(() => { try { localStorage.setItem('cizim:guideSeen', '1'); } catch (e) { /* */ } });   // ilk açılış rehberi kapalı
  await p.goto(url + 'klasik.html'); await waitReady(p);
  await p.evaluate(() => window.__cizimYetki.bekle());
  await p.evaluate(() => { const A = window.__app; if (!A.parts.length) A.parts.push({ id: 900, type: 'box', op: 'add', w: 60, h: 30, l: 40, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0 }); A.refreshAll(true); });
  await p.waitForTimeout(500);
}

await R.test('Ücretsiz sürüm (makine): ileri sekmeler kilitli kart, temel sekmeler açık; CAD dosyaları paket penceresi; teknik resim PDF ve PNG işaretli iner; 4. proje paket ister, var olan kaydedilir; AI sunucuya gitmez, soru telefonda cevaplanır', async () => {
  const { ctx, p, state, errs } = await ctxWith();
  await makineAc(p);
  expect(await p.evaluate(() => window.__cizimYetki.durum) === 'ucretsiz', 'durum');
  // sekmeler
  for (const k of ['fem', 'cam', 'meka', 'sim']) {
    await p.evaluate((x) => { const b = document.querySelector(`#tabs [data-act="tab-${x}"]`); b.click(); }, k); await p.waitForTimeout(150);
    expect(await p.locator('#tabbody .ca-kilit').count() === 1, k + ' kilit kartı');
    expect((await p.textContent(`#tabs [data-act="tab-${k}"]`)).includes('🔒'), k + ' kilit işareti');
  }
  for (const k of ['dims', 'str', 'wgt', 'cost', 'mfg']) {
    await p.evaluate((x) => document.querySelector(`#tabs [data-act="tab-${x}"]`).click(), k); await p.waitForTimeout(150);
    expect(await p.locator('#tabbody .ca-kilit').count() === 0, k + ' açık');
    expect(!(await p.textContent(`#tabs [data-act="tab-${k}"]`)).includes('🔒'), k + ' işaretsiz');
  }
  // CAD / tablo dosyaları: paket penceresi, indirme yok
  for (const a of ['dxf-out', 'bom-csv']) {
    expect(await indirmeYok(p, () => appAct(p, a)), a + ' indirilmedi');
    await p.waitForSelector('#ca-paket');
    expect((await p.textContent('#ca-paket')).includes('Dosya dışa aktarma'), a + ' pencere: ' + await p.textContent('#ca-paket'));
    await p.click('#ca-paket [data-k="kapat"]'); expect(await p.locator('#ca-paket').count() === 0, 'pencere kapandı');
  }
  // teknik resim: PDF ve PNG işaretli
  await appAct(p, 'sheet-make');
  await p.waitForSelector('#sheetov canvas', { timeout: 30000 });
  const pdf = await indir(p, () => p.click('[data-sh="pdf"]'));
  const t = pdf.b.toString('latin1');
  expect(/\.pdf$/.test(pdf.ad) && t.startsWith('%PDF-1.') && /\/Prev \d+/.test(t) && t.includes('ucretsiz surumuyle olusturuldu'), 'PDF işaretli: ' + pdf.ad + ' ' + pdf.b.length);
  const png = await indir(p, () => p.click('[data-sh="png"]'));
  expect(/\.png$/.test(png.ad) && png.b.subarray(1, 4).toString() === 'PNG' && png.b.length > 1000, 'PNG indi: ' + png.ad + ' ' + png.b.length);
  await p.click('[data-sh="close"]');
  // proje sınırı: 3 kayıtlı proje varken yeni proje paket ister, var olan kaydedilir
  await p.evaluate(() => localStorage.setItem('cizim:projects', JSON.stringify({ P1: { data: null, at: 1 }, P2: { data: null, at: 2 }, P3: { data: null, at: 3 } })));
  await p.evaluate(() => { document.getElementById('pname').value = 'Yeni proje'; });
  await appAct(p, 'dlg-save');
  await p.waitForSelector('#ca-paket');
  expect((await p.textContent('#ca-paket')).includes("3'ten fazla proje") && (await p.textContent('#ca-paket')).includes('silinmez'), await p.textContent('#ca-paket'));
  await p.click('#ca-paket [data-k="kapat"]');
  let all = await p.evaluate(() => JSON.parse(localStorage.getItem('cizim:projects')));
  expect(Object.keys(all).length === 3 && !all['Yeni proje'], 'yeni proje kaydedilmedi: ' + Object.keys(all));
  await p.evaluate(() => { document.getElementById('pname').value = 'P2'; });
  await appAct(p, 'dlg-save'); await p.waitForTimeout(300);
  all = await p.evaluate(() => JSON.parse(localStorage.getItem('cizim:projects')));
  expect(Object.keys(all).length === 3 && all.P2.at > 1000 && all.P2.data, 'var olan proje kaydedildi');
  expect(await p.locator('#ca-paket').count() === 0, 'var olan için pencere yok');
  // AI: paket penceresi, sunucuya istek yok, yazılan soru kutuda kalır
  await appAct(p, 'muhendis'); await p.waitForSelector('#muh textarea');
  await p.fill('#muh-k', 'Bu şase dayanır mı?');
  await p.locator('#muh [data-a="gonder"]').click();
  await p.waitForSelector('#ca-paket');
  expect((await p.textContent('#ca-paket')).includes('AI Mühendis'), 'AI penceresi');
  expect(!state.calls.some((c) => c.includes('ai-muhendis')), 'AI isteği gitmedi: ' + state.calls);
  await p.waitForFunction(() => /Dayanım/.test(document.querySelector('#muh').innerText) && /ücretli paketlerde/.test(document.querySelector('#muh').innerText));
  expect((await p.inputValue('#muh-k')) === '', 'soru telefondaki hesaplarla cevaplandı');
  // "Paketleri gör" Hesabım sayfasına götürür
  await p.click('#ca-paket [data-ca-paket]'); await p.waitForURL(/\/hesap\/\?bolum=makine/);
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Deneme süresinde (makine) her şey açık: ileri sekmeler kilitsiz, DXF işaretsiz iner, proje sınırı yok', async () => {
  const { ctx, p, errs } = await ctxWith();
  await login(p); await p.waitForSelector('#status:not([hidden])');
  await makineAc(p);
  expect(await p.evaluate(() => window.__cizimYetki.durum) === 'tam', 'durum tam');
  await p.evaluate(() => document.querySelector('#tabs [data-act="tab-fem"]').click()); await p.waitForTimeout(200);
  expect(await p.locator('#tabbody .ca-kilit').count() === 0 && !(await p.textContent('#tabs [data-act="tab-fem"]')).includes('🔒'), 'FEA açık');
  const dxf = await indir(p, () => appAct(p, 'dxf-out'));
  expect(/\.dxf$/.test(dxf.ad) && /SECTION/.test(dxf.b.toString('latin1')), 'DXF: ' + dxf.ad);
  await p.evaluate(() => localStorage.setItem('cizim:projects', JSON.stringify({ P1: { data: null, at: 1 }, P2: { data: null, at: 2 }, P3: { data: null, at: 3 } })));
  await p.evaluate(() => { document.getElementById('pname').value = 'Dördüncü'; });
  await appAct(p, 'dlg-save'); await p.waitForTimeout(300);
  expect(Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem('cizim:projects')))).length === 4 && await p.locator('#ca-paket').count() === 0, '4. proje kaydedildi');
  expect((await p.textContent('#hesap-pill')).includes('Deneme'), 'deneme rozeti');
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Ücretsiz sürüm (tekstil): 3 proje açılır, 4. paket penceresi; proje yedeği (JSON) serbest iner', async () => {
  const { ctx, p, errs } = await ctxWith();
  await p.goto(url + 'tekstil.html'); await p.evaluate(() => window.__cizimYetki.bekle());
  for (let i = 1; i <= 3; i++) {
    await p.waitForSelector('#np-name');
    await p.fill('#np-name', 'Proje ' + i); await p.click('[data-a="create"]');
    await p.waitForSelector('[data-a="home"]'); await p.click('[data-a="home"]');
  }
  await p.waitForSelector('#np-name');
  await p.fill('#np-name', 'Proje 4'); await p.click('[data-a="create"]');
  await p.waitForSelector('#ca-paket');
  expect((await p.textContent('#ca-paket')).includes("3'ten fazla proje"), 'pencere');
  await p.click('#ca-paket [data-k="kapat"]');
  expect(await p.locator('[data-a="open"]').count() === 3, 'yalnız 3 proje: ' + await p.locator('[data-a="open"]').count());
  await p.locator('[data-a="open"]').first().click(); await p.waitForSelector('[data-a="export"]');
  const j = await indir(p, () => p.click('[data-a="export"]'));
  expect(/\.tekstil\.json$/.test(j.ad) && JSON.parse(j.b.toString('utf8')), 'yedek indi: ' + j.ad);
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Hesabım sayfası telefonda taşmaz; çıkış oturumu siler', async () => {
  const { ctx, p } = await ctxWith({ view: { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true } });
  await login(p);
  await p.waitForSelector('#status:not([hidden])');
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(ov <= 1, 'yatay taşma ' + ov);
  await p.click('#logout'); await p.waitForSelector('#login:not([hidden])');
  expect(await p.evaluate(() => localStorage.getItem('cizim:oturum')) === null, 'oturum silindi');
  await ctx.close();
});

await R.test('Hesabımı sil: SİL yazılmadan düğme kapalı; silince sunucuya onaylı istek gider, oturum temizlenir; gizlilik ve hesap silme sayfaları açılır', async () => {
  const { ctx, p, state, errs } = await ctxWith();
  await login(p);
  await p.waitForSelector('#status:not([hidden])');
  await p.click('details.danger summary');
  expect(await p.isDisabled('#delacc'), 'onaysız düğme kapalı');
  await p.fill('#delok', 'sil');
  expect(!(await p.isDisabled('#delacc')), 'küçük harf "sil" de kabul');
  await p.click('#delacc');
  await p.waitForSelector('#login:not([hidden])', { timeout: 10000 });
  expect(state.deleted && state.deleted.auth === 'Bearer erisim-1' && state.deleted.body.onay === 'SİL', 'istek: ' + JSON.stringify(state.deleted));
  expect(await p.evaluate(() => localStorage.getItem('cizim:oturum')) === null, 'oturum silindi');
  for (const pg of ['gizlilik.html', 'hesap-silme.html']) {
    const r = await p.goto(url + 'tanitim/' + pg); expect(r.ok(), pg + ' açılmadı');
    const t = await p.textContent('h1'); expect(/Gizlilik|silme/i.test(t), pg + ': ' + t);
    expect(await p.locator('a[href^="mailto:cizimatolyesi.destek@gmail.com"]').count() > 0, pg + ' iletişim adresi yok');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect(ov <= 1, pg + ' taşma ' + ov);
  }
  expect(!errs.length, errs.join(' | '));
  await ctx.close();
});

await R.test('Hesabım sayfasının güvenlik politikası sıkı kalır (eval yok, yalnız kendi sitesi + Supabase)', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'hesap/index.html'), 'utf8');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  expect(/script-src 'self';/.test(csp) && !/unsafe-eval/.test(csp), 'script-src: ' + csp);
  expect(csp.includes(`connect-src 'self' ${SUPABASE_URL};`), 'connect-src');
});

await browser.close(); srv.close();
const sum = R.summary(); fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'reports', 'e2e-hesap.json'), JSON.stringify(sum, null, 1));
console.log('\n' + JSON.stringify(sum.counts));
process.exit(sum.counts['başarısız'] ? 1 : 0);
