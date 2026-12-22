// MOTION LINK (akıllı saat) uçtan uca testleri: node tests/e2e/motion-link.mjs   (ayrıntı: TESTLER.md, docs/MOTION-LINK.md)
// Ortam: Chromium + SAHTE Web Bluetooth (sayfadan önce navigator.bluetooth yerine konan, CELLY T-BEAT servislerini taklit eden
// nesne). Gerçek saat ve gerçek Bluetooth DEĞİLDİR: arayüz, bağlantı yöneticisi, yazma koruması, haptik motor ve uygulamanın
// gerçek kaydetme işlevi birlikte sınanır. Saate giden BAYTLAR doğrulanmış paketlerle karşılaştırılır.
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, openApp, waitReady, createRunner, expect, ROOT } from './lib.mjs';

const OUT = path.join(ROOT, 'reports'), SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const R = createRunner('e2e-motion-link');
const { srv, url } = await startServer();
const browser = await launch();
const DESK = { viewport: { width: 1366, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, dpr: 2 };
const HEX = (a) => a.map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join('');

// sayfa açılmadan önce: rehber kapalı + başlangıç kutusu + sahte Web Bluetooth
const INIT = () => {
  try {
    localStorage.setItem('cizim:guideSeen', '1'); localStorage.setItem('cizim:ai-onay', '2026-12-10'); localStorage.setItem('cizim:workspace', 'makine');
    if (!localStorage.getItem('cizim:auto')) localStorage.setItem('cizim:auto', JSON.stringify({ projName: 'model', snap: JSON.stringify({ parts: [{ id: 1, type: 'box', op: 'add', w: 80, l: 60, h: 40, d: 50, d2: 0, di: 20, r: 0, c: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }], sel: 1, nextId: 2 }) }));
  } catch (e) { /* */ }
  const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9d', RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9d', TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9d';
  const BAT = '0000180f-0000-1000-8000-00805f9b34fb', LVL = '00002a19-0000-1000-8000-00805f9b34fb', FW = '5833ff01-9b8b-5191-6142-22a4536ef123';
  const log = window.__bt = { istek: null, yazilan: [], bagla: 0, fwErisim: 0 };
  class Ch extends EventTarget {
    constructor(uuid, properties) { super(); this.uuid = uuid; this.properties = properties; this.value = null; }
    async writeValueWithResponse(v) { const u = v instanceof Uint8Array ? v : new Uint8Array(v.buffer || v); log.yazilan.push(Array.from(u)); }
    async writeValueWithoutResponse(v) { return this.writeValueWithResponse(v); }
    async startNotifications() { return this; }
    async readValue() { return new DataView(Uint8Array.from([64]).buffer); }
  }
  const rx = new Ch(RX, { write: true, writeWithoutResponse: true }), tx = new Ch(TX, { notify: true }), lvl = new Ch(LVL, { read: true, notify: true });
  const servisler = { [NUS]: { getCharacteristic: async (u) => (u === RX ? rx : u === TX ? tx : Promise.reject(new DOMException('yok', 'NotFoundError'))) }, [BAT]: { getCharacteristic: async () => lvl }, [FW]: { getCharacteristic: async () => { log.fwErisim++; return new Ch('x', {}); } } };
  const dev = new EventTarget(); dev.id = 'SAHTE-TBEAT'; dev.name = 'T-BEAT';
  dev.gatt = {
    connected: false,
    async connect() { log.bagla++; if (log.reddet) throw new DOMException('Bağlantı kurulamadı', 'NetworkError'); this.connected = true; return this; },
    disconnect() { if (!this.connected) return; this.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); },
    async getPrimaryService(u) {
      if (!log.istek || !(log.istek.optionalServices || []).includes(u)) throw new DOMException('Bu servise erişim izni yok', 'SecurityError');   // gerçek tarayıcı davranışı
      if (!servisler[u]) throw new DOMException('Servis yok', 'NotFoundError');
      return servisler[u];
    },
  };
  log.kopar = () => { dev.gatt.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); };
  log.bildir = (a) => { tx.value = new DataView(Uint8Array.from(a).buffer); tx.dispatchEvent(new Event('characteristicvaluechanged')); };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { getAvailability: async () => true, requestDevice: async (o) => { log.istek = o; return dev; } } });
};

async function shot(page, name) { const p = path.join(SHOTS, 'ml_' + name.replace(/[^\w-]+/g, '_').slice(0, 80) + '.png'); try { await page.screenshot({ path: p }); } catch (e) { /* */ } return p; }
const T = (title, fn, { view = DESK } = {}) => R.test(title, async () => {
  const a = await openApp(browser, url, { ...view, path: 'yeni/index.html', init: INIT });
  try {
    await waitReady(a.page);
    await a.page.waitForFunction(() => !!window.__motionLink && !!document.getElementById('m-saat'), null, { timeout: 30000 });
    await fn(a);
    expect(!a.net.external.length, 'Dış siteye istek: ' + a.net.external.slice(0, 3).join(', '));
    const errs = a.errors.filter((e) => !/favicon|GPU stall|WebGL: |GL Driver Message|Automatic fallback to software/i.test(e));
    expect(!errs.length, 'Sayfa hatası: ' + errs.slice(0, 3).join(' || '));
  } catch (e) { e.shot = await shot(a.page, title); throw e; }
  finally { try { await a.ctx.close(); } catch (e) { /* */ } }
}, { area: 'MotionLink' });

const panelAc = (page) => page.evaluate(() => document.getElementById('m-saat').click());
const durum = (page) => page.evaluate(() => window.__motionLink.aktif.durum);
const yazilan = (page) => page.evaluate(() => window.__bt.yazilan);
async function baglan(page) {
  await panelAc(page);
  await page.locator('[data-ml="bul"]').click();
  await page.waitForFunction(() => window.__motionLink.aktif.durum === 'bagli', null, { timeout: 10000 });
  // Bağlanınca FitPro başlatma sırası (9 paket: saat ayarı ve veri istekleri) gider; sonraki testler için temizlenir
  await page.waitForFunction(() => window.__motionLink.aktif.gunluk.some((k) => /Başlatma sırası gönderildi/.test(k.metin)), null, { timeout: 8000 });
  const ilk = await page.evaluate(() => window.__bt.yazilan.map((b) => b.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()));
  expect(ilk.length === 9 && ilk[0] === 'CD000612010A000102' && ilk[8] === 'CD00052001020000', 'başlatma sırası: ' + ilk.join(' '));
  await page.evaluate(() => { window.__bt.yazilan.length = 0; });
}



await T('PHONE MODE: ayrı panel, tarayıcıda gerçek sensör uydurulmaz ve CELLY yazılmaz', async ({page}) => {
  await panelAc(page);
  await page.locator('[data-wear-model="phone"]').click();
  expect(await page.locator('#ml-phone-panel').isVisible(),'Telefon paneli yok');
  expect(await page.locator('#ml-celly').isHidden(),'CELLY paneli gizlenmedi');
  expect(await page.locator('#ml-wear-panel').isHidden(),'Samsung paneli gizlenmedi');
  await page.locator('[data-phone-action="start"]').click();
  expect(/Android paketi/.test(await page.locator('#ml-phone-status').innerText()),'yerel köprü yok uyarısı yok');
  expect(await page.locator('[data-phone-action="cad"]').isDisabled(),'doğrulanmamış CAD kontrolü açık');
  expect((await yazilan(page)).length===0,'CELLY yazma yapıldı');
  expect((await page.evaluate(()=>window.__bt.istek))===null,'Bluetooth tarandı');
  await page.locator('[data-wear-model="celly"]').click();
  expect(await page.locator('#ml-celly').isVisible(),'CELLY paneline dönülemedi');
}, {view:PHONE});
await T('PHONE MODE: sahte yerel köprü ile kalibrasyon, kamera ve güvenli duruş', async ({page}) => {
  // Explicitly mocked native sensor bridge, not a hardware test.
  await page.evaluate(() => {
    // Native sample timestamps belong to the simulated sensor clock, not Chromium's busy render loop.
    // The freeze below still repeats the exact same timestamp to exercise real wall-clock fail-safe logic.
    const f=window.__phoneTest={active:false,angle:0,freeze:false,t:0};
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',Plugins:{TelefonSensor:{
      baslat:async()=>{f.active=true;return {aktif:true};},
      durdur:async()=>{f.active=false;return {};},
      oku:async()=>{if(!f.freeze)f.t+=50;const a=f.angle*Math.PI/180;return {aktif:f.active,yonelimT:f.t,ivmeT:f.t,jiroskopT:f.t,yonelim:[Math.sin(a/2),0,0,Math.cos(a/2)],ivme:[0,9.81*Math.sin(a),9.81*Math.cos(a)],jiroskop:[0,0,0]};}
    }}};
  });
  await panelAc(page);
  await page.locator('[data-wear-model="phone"]').click();
  await page.locator('[data-phone-action="start"]').click();
  await page.locator('[data-phone-action="calibrate"]').click({timeout:5000});
  try {
    await page.waitForFunction(()=>/kalibrasyonu tamamlandı/.test(document.getElementById('ml-phone-status').textContent),null,{timeout:30000});
  } catch (err) {
    const detail=await page.evaluate(()=>({status:document.getElementById('ml-phone-status').textContent,log:document.getElementById('ml-phone-log').textContent,clock:window.__phoneTest.t}));
    throw new Error('Kalibrasyon tamamlanmadı: '+JSON.stringify(detail),{cause:err});
  }
  expect(/Düz/.test(await page.locator('#ml-phone-level').innerText()),'terazi düz yüzeyi göstermedi');
  const before=await page.evaluate(()=>({pos:window.__app.camera.position.toArray(),parts:JSON.stringify(window.__app.parts),hist:window.__app.histLen}));
  await page.locator('[data-phone-action="cad"]').click();
  await page.locator('#ml-phone-cad-stop').waitFor({state:'visible'});
  await page.waitForTimeout(250);
  await page.evaluate(()=>{window.__phoneTest.angle=25;});
  await page.waitForFunction(p=>window.__app.camera.position.distanceTo(new window.__app.THREE.Vector3(...p))>1,before.pos,{timeout:5000});
  expect(await page.evaluate(b=>JSON.stringify(window.__app.parts)===b.parts&&window.__app.histLen===b.hist,before),'kamera kontrolü modeli değiştirdi');
  await page.evaluate(()=>{window.__phoneTest.freeze=true;});
  await page.locator('#ml-phone-cad-stop').waitFor({state:'hidden',timeout:5000});
  expect(await page.locator('[data-phone-action="cad"]').isDisabled(),'eski sensör verisiyle CAD açık');
  expect((await yazilan(page)).length===0,'CELLY yazma yapıldı');
}, {view:PHONE});

await T('Samsung menüsü saat olmadan açılır; önizleme CELLY Bluetooth yazmaz', async ({page}) => {
  await panelAc(page);
  await page.locator('[data-wear-model="samsung"]').click();
  expect(await page.locator('#ml-wear-panel').isVisible(),'Samsung paneli yok');
  expect(await page.locator('#ml-celly').isHidden(),'CELLY paneli gizlenmedi');
  expect(await page.locator('[data-wear-action="find"]').isDisabled(),'bağlantısız gerçek komut açık');
  await page.locator('#ml-wear-sim').check();
  await page.locator('#ml-wear-message').fill('Merhaba');
  await page.locator('[data-wear-action="message"]').click();
  expect(/SİMÜLASYON.*Merhaba/.test(await page.locator('#ml-wear-preview').innerText()),'mesaj önizleme yok');
  expect((await yazilan(page)).length===0,'CELLY yazma yapıldı');
  expect((await page.evaluate(()=>window.__bt.istek))===null,'Bluetooth tarandı');
  await page.locator('[data-wear-model="celly"]').click();
  expect(await page.locator('#ml-celly').isVisible(),'CELLY paneline dönülemedi');
}, {view:PHONE});
await T('Sayfa açılınca Bluetooth\'a dokunulmaz; menüde "Akıllı saat", panel açılır', async ({ page }) => {
  expect((await page.evaluate(() => window.__bt.istek)) === null, 'kullanıcı basmadan cihaz istendi');
  expect(await page.evaluate(() => !!document.querySelector('#menu #m-saat')), 'menü satırı yok');
  expect(await page.locator('#b-saat').isHidden(), 'bağlı değilken gösterge görünmemeli');
  await panelAc(page);
  expect(await page.locator('#ml-panel').isVisible(), 'panel açılmadı');
  const t = await page.locator('#ml-panel').innerText();
  expect(/GERÇEK CİHAZ/.test(t) && /Web Bluetooth/.test(t), 'bağlantı yolu / rozet yok');
  expect(/Hareket sensörü/.test(t) && /Doğrulanmadı/.test(t), 'doğrulanmamış hareket sensörü açıkça yazmalı');
});

await T('Saati seç ve bağlan: firmware servisi istenmez, batarya okunur, gösterge yanar', async ({ page }) => {
  await baglan(page);
  const ist = await page.evaluate(() => window.__bt.istek);
  expect(ist.optionalServices.includes('6e400001-b5a3-f393-e0a9-e50e24dcca9d'), 'veri servisi istenmedi');
  expect(!ist.optionalServices.some((u) => /5833ff01/i.test(u)), 'firmware servisi tarayıcıdan istenmemeli');
  expect(ist.filters && ist.filters.some((f) => f.namePrefix === 'T-BEAT'), 'ad süzgeci yok');
  await page.waitForFunction(() => window.__motionLink.aktif.batarya === 64, null, { timeout: 5000 });
  expect(/%64/.test(await page.locator('#ml-baglanti').innerText()), 'batarya yazmıyor');
  expect(await page.locator('#b-saat').isVisible(), 'bağlıyken gösterge görünmeli');
  expect((await page.evaluate(() => window.__bt.fwErisim)) === 0, 'firmware servisine erişildi');
});

await T('Titreşim ve mesaj: saate doğrulanmış baytlar gider', async ({ page }) => {
  await baglan(page);
  await page.locator('[data-ml="titret"]').click();
  // titreşimden 2,5 sn sonra durdurma paketi (12 0B 00) da gider: yavaş makinede araya girebilir, sayım dışı tutulur
  const DUR = 'CD000612010B000100';
  await page.waitForFunction(() => window.__bt.yazilan.length >= 1);
  await page.locator('#ml-metin').fill('Merhaba');
  expect(/MERHABA/.test(await page.locator('#ml-onizleme').innerText()), 'önizleme büyük harf göstermeli');
  await page.locator('[data-ml="mesaj"]').click();
  await page.waitForFunction(() => window.__bt.yazilan.some((b) => b[5] === 0x12));
  const y = (await yazilan(page)).map(HEX).filter((h) => h !== DUR);
  expect(y[0] === 'CD000612010B000101', 'titreşim baytları: ' + y[0]);
  expect(y[1] === 'CD000F120112000A0800004D455248414241', 'MERHABA baytları: ' + y[1]);
});

await T('Uygulamada proje kaydedilince saate "KAYDEDILDI: FLANS" gider, 20 baytlık parçalarla (gerçek kaydetme işlevi)', async ({ page }) => {
  await baglan(page);
  await page.evaluate(() => { document.querySelector('[data-act="projects"]').click(); });
  await page.locator('#pname').fill('flans');
  await page.locator('[data-act="dlg-save"]').click();
  await page.waitForFunction(() => window.__bt.yazilan.length >= 1, null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const y = await yazilan(page);
  expect(y.every((p) => p.length <= 20), 'FitPro: her yazma en çok 20 bayt');
  const tum = y.flat(), metin = String.fromCharCode(...tum.slice(11));
  expect(metin === 'KAYDEDILDI: FLANS', 'saate giden yazı: ' + metin);
  expect(!y.some((p) => HEX(p) === 'CD000612010B000101'), 'bilgi olayı varsayılan olarak titretmemeli');
  const g = await page.evaluate(() => window.__motionLink.haptik.gecmis.map((x) => x.tur + ':' + x.sonuc));
  expect(g.includes('proje_kaydedildi:gonderildi'), 'geçmişte yok: ' + g.join(','));
});

await T('Bağlı değilken mühendislik olayı saate gitmez (uygulama normal çalışır)', async ({ page }) => {
  await page.evaluate(() => { document.querySelector('[data-act="projects"]').click(); });
  await page.locator('#pname').fill('baglisiz');
  await page.locator('[data-act="dlg-save"]').click();
  await page.waitForTimeout(300);
  expect((await yazilan(page)).length === 0, 'bağlı değilken yazıldı');
  const g = await page.evaluate(() => window.__motionLink.haptik.gecmis.map((x) => x.sonuc));
  expect(g[0] === 'bagli-degil', 'geçmiş: ' + g.join(','));
});

await T('Bağlantı kopunca yeniden bağlanır; elle kesince bağlanmaz', async ({ page }) => {
  await baglan(page);
  await page.evaluate(() => window.__bt.kopar());
  expect((await durum(page)) === 'yeniden', 'kopunca yeniden bağlanma başlamalı');
  await page.waitForFunction(() => window.__motionLink.aktif.durum === 'bagli', null, { timeout: 5000 });
  expect((await page.evaluate(() => window.__bt.bagla)) === 2, 'ikinci bağlantı yok');
  await page.locator('[data-ml="kes"]').click();
  await page.waitForFunction(() => window.__motionLink.aktif.durum === 'kapali');
  await page.waitForTimeout(2500);
  expect((await page.evaluate(() => window.__bt.bagla)) === 2, 'elle kesince yeniden bağlandı');
  expect(await page.locator('#b-saat').isHidden(), 'kapalıyken gösterge görünmemeli');
});

await T('Gelen bildirim çözülür ve günlükte görünür', async ({ page }) => {
  await baglan(page);
  await page.evaluate(() => { window.__bt.bildir([0xcd, 0x00, 0x06, 0x12, 0x01]); window.__bt.bildir([0x07, 0x00, 0x01, 0x01]); });
  await page.locator('[data-ml="gunluk"]').click();
  const t = await page.locator('#ml-gunluk').innerText();
  expect(/Bildirim ayarı/.test(t) && /CD 00 06 12 01 07 00 01 01/.test(t), 'günlükte çözülmüş çerçeve yok: ' + t.slice(0, 200));
});

await T('Saatin tuşları: ▶ sahneyi döndürür, ⏯ ekrana sığdırır; günlükte "Saat tuşu"', async ({ page }) => {
  await baglan(page);
  await page.evaluate(() => {
    window.__ev = { move: 0 }; window.__fit = 0;
    document.getElementById('view').addEventListener('pointermove', (e) => { if (e.pointerId === 7341) window.__ev.move++; }, true);
    const f = document.querySelector('[data-act="fit"]'); if (f) f.addEventListener('click', () => window.__fit++, true);
  });
  await page.evaluate(() => window.__bt.bildir([0xcd, 0x00, 0x06, 0x1c, 0x01, 0x0c, 0x00, 0x01, 0x01]));
  await page.waitForFunction(() => window.__ev.move >= 3, null, { timeout: 3000 });
  await page.evaluate(() => window.__bt.bildir([0xcd, 0x00, 0x06, 0x1c, 0x01, 0x0b, 0x00, 0x01, 0x01]));
  await page.waitForFunction(() => window.__fit >= 1, null, { timeout: 3000 });
  expect(/Son tuş: oynat/.test(await page.locator('#ml-tuslar').innerText()), 'son tuş yazmıyor');
  expect((await yazilan(page)).length === 0, 'tuşlar saate bir şey yazdırmamalı');
});

await T('Simülasyon gerçek saatten ayrıdır: rozet SİMÜLASYON, gerçek saate bayt gitmez', async ({ page }) => {
  await panelAc(page);
  await page.locator('[data-ml="sim-ac"]').click();
  await page.waitForFunction(() => window.__motionLink.sim && window.__motionLink.aktif.durum === 'bagli');
  expect(/SİMÜLASYON/.test(await page.locator('#ml-baglanti').innerText()), 'rozet yok');
  await page.locator('[data-ml="titret"]').click();
  await page.waitForTimeout(200);
  expect((await yazilan(page)).length === 0, 'simülasyonda gerçek saate yazıldı');
  expect((await page.evaluate(() => window.__motionLink.aktif.tasima.yazilanlar.length)) === 1, 'simülasyon paketi almadı');
  await page.locator('[data-ml="sim-kapat"]').click();
  await page.waitForFunction(() => !window.__motionLink.sim);
});

await T('Simüle bilek hareketi sahneyi sürükler; parmakla kontrol / dokunma açıkken susar; durunca bırakır', async ({ page }) => {
  await page.evaluate(() => {
    window.__ev = { move: 0, down: 0, up: 0 };
    const v = document.getElementById('view');
    for (const t of ['pointermove', 'pointerdown', 'pointerup']) v.addEventListener(t, (e) => { if (e.pointerId === 7341) window.__ev[t.replace('pointer', '')]++; }, true);
  });
  await panelAc(page);
  await page.locator('[data-ml="hsim"]').click();
  // yavaş CI makinesinde zamanlayıcılar seyrekleşir: sabit bekleme yerine olay sayısını bekle
  const gitti = await page.waitForFunction(() => window.__ev.down >= 1 && window.__ev.move >= 5, null, { timeout: 5000 }).then(() => true, () => false);
  expect(gitti, 'bilek komutları sahneye gitmedi: ' + JSON.stringify(await page.evaluate(() => window.__ev)));
  // hakem testi için simülasyon uzun sürsün (düğmedeki 6 sn yavaş makinede yetmeyebilir)
  await page.evaluate(() => window.__motionLink.simHareketBaslat(20000));
  // hakem: parmakla kontrol açık say → komut gitmemeli
  await page.evaluate(() => { window.__eskiHand = window.__hand; window.__hand = { active: true }; });
  await page.waitForFunction(() => window.__motionLink.hakem.parmakAktif, null, { timeout: 5000 });
  await page.waitForTimeout(100);   // o anda işlenmekte olan son komut
  const e2 = await page.evaluate(() => window.__ev.move);
  await page.waitForTimeout(600);
  expect((await page.evaluate(() => window.__ev.move)) === e2, 'parmakla kontrol açıkken bilek komutu gitti');
  await page.evaluate(() => { window.__hand = window.__eskiHand; });
  await page.locator('[data-ml="hsim"]').click();
  await page.waitForTimeout(200);
  const e3 = await page.evaluate(() => ({ ...window.__ev }));
  expect(e3.up >= e3.down, 'sürükleme bırakılmadı: ' + JSON.stringify(e3));
  expect(!(await page.evaluate(() => window.__motionLink.hareket.calisiyor)), 'hareket motoru durmadı');
});

await T('Telefon görünümü: panel alttan açılır, taşma yok', async ({ page }) => {
  await panelAc(page);
  const b = await page.locator('#ml-panel').boundingBox();
  expect(b && b.width <= 390 && b.y > 0, 'panel ekrana sığmadı: ' + JSON.stringify(b));
  const tasma = await page.evaluate(() => document.querySelector('#ml-panel .ml-body').scrollWidth > document.querySelector('#ml-panel .ml-body').clientWidth + 1);
  expect(!tasma, 'yatay taşma var');
  await shot(page, 'telefon_panel');
}, { view: PHONE });

await browser.close(); srv.close();
const sum = R.summary();
sum.env = { node: process.version, chromium: 'Playwright Chromium / Chrome', bluetooth: 'SAHTE Web Bluetooth (gerçek saat değil)' };
fs.writeFileSync(path.join(OUT, 'e2e-motion-link.json'), JSON.stringify(sum, null, 1));
console.log('\nÖzet:', JSON.stringify(sum.counts));
process.exit(sum.counts['başarısız'] ? 1 : 0);
