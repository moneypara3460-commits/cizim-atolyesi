// Çoklu dil: Türkçe değişmedi mi, İngilizce ana akış çalışıyor mu, yeniden başlatmadan geçiş, sistem dili, taşma.
// Çalıştır: node tests/e2e/dil.mjs
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, openApp, waitReady, createRunner, expect, ROOT } from './lib.mjs';
const R = createRunner('dil');
const { srv, url } = await startServer();
const b = await launch();
const TEL = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, dpr: 2 };
const INIT = () => { localStorage.setItem('cizim:guideSeen', '1'); localStorage.setItem('cizim:workspace', 'makine'); };
const ac = async (o = {}) => { const a = await openApp(b, url, { ...TEL, path: 'yeni/index.html', init: INIT, ...o }); await waitReady(a.page); await a.page.waitForTimeout(300); return a; };
const kapat = async (a) => { const h = a.errors.slice(); await a.ctx.close(); expect(!h.length, 'sayfa hatası: ' + h[0]); };
const metin = (p, s) => p.locator(s).first().innerText();
const tasma = (p) => p.evaluate(() => {
  const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push('sayfa ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('button, .tr-t, label span')) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (r.width && r.height && c.overflow !== 'visible' && c.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2) o.push(e.textContent.trim().slice(0, 40)); }
  return o;
});
const sekme = (p, k) => p.evaluate((x) => { window.__shell.reveal(x); document.querySelector(`#tabs [data-act="tab-${x}"]`).click(); }, k);

await R.test('Türkçe: katman hiçbir metne dokunmaz, sözlük yüklenmez', async () => {
  const istek = [], a = await ac(); a.page.on('request', (r) => istek.push(r.url()));
  expect(await a.page.evaluate(() => window.__dil.dil) === 'tr', 'dil tr değil');
  expect(await a.page.evaluate(() => document.documentElement.lang) === 'tr', 'lang tr değil');
  expect(/Kutu/.test(await a.page.locator('#lib-quick, body').first().innerText()), 'Kutu yazısı yok');
  expect(await a.page.evaluate(() => (5574.8).toLocaleString('tr-TR')) === '5.574,8', 'Türkçe sayı biçimi değişmiş');
  expect(!await a.page.evaluate(() => performance.getEntriesByType('resource').some((r) => /dil\/en\.js/.test(r.name))), 'Türkçede İngilizce sözlük yüklenmiş');
  await kapat(a);
});

await R.test('Sistem dili: yeni kullanıcıda İngilizce telefon → İngilizce, Japonca → İngilizce, Türkçe → Türkçe', async () => {
  for (const [locale, d] of [['en-GB', 'en'], ['ja-JP', 'en'], ['tr-TR', 'tr']]) {
    const a = await openApp(b, url, { ...TEL, path: 'index.html?sec=1', dil: null, locale }); await a.page.waitForTimeout(500);
    expect(await a.page.evaluate(() => window.__dil.dil) === d, locale + ' → ' + d + ' olmalı');
    expect((d === 'en' ? /Which workshop/ : /Hangi/).test(await a.page.locator('body').innerText()), locale + ' açılış metni');
    await kapat(a);
  }
});

await R.test('Menüden dil değiştirme: yeniden başlatmadan geçer, saklanır, Türkçeye eksiksiz döner', async () => {
  const a = await ac(), p = a.page; await p.waitForTimeout(1500);
  const oku = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('#dilsec,script,style') && e.childElementCount === 0).map((e) => e.textContent + '|' + (e.title || '') + '|' + (e.getAttribute('aria-label') || '')).join('\n'));
  const once = await oku(); await p.evaluate(() => { window.__ayni = 1; });
  const degis = async (d) => { await p.evaluate(() => document.querySelector('[data-dil-ac]').click()); await p.locator(`#dilsec [data-d="${d}"]`).click(); await p.waitForFunction((x) => window.__dil.dil === x && !document.getElementById('dilsec'), d); };
  await degis('en');
  expect(/Change section/.test(await p.evaluate(() => document.getElementById('menu').textContent)), 'menü İngilizce değil');
  expect(await p.evaluate(() => window.__ayni === 1), 'sayfa yenilenmiş');
  await degis('tr');
  const sonra = await oku();
  expect(sonra === once, 'Türkçeye dönünce metin farklı: ' + sonra.split('\n').find((x, i) => x !== once.split('\n')[i]));
  await degis('en'); await p.reload(); await waitReady(p);
  expect(await p.evaluate(() => window.__dil.dil) === 'en', 'seçim saklanmamış');
  await kapat(a);
});

await R.test('İngilizce ana akış: kutu, ölçü, konum, delik, kaydet, geri aç', async () => {
  const a = await ac({ dil: 'en' }), p = a.page;
  await p.evaluate(() => document.querySelector('[data-act="add-box"]').click()); await p.waitForTimeout(400);
  expect(await p.evaluate(() => window.__app.parts.length) === 1, 'kutu eklenmedi');
  await sekme(p, 'dims'); await p.waitForTimeout(250);
  expect(/Width \(mm\)/.test(await metin(p, '#tabbody')), 'ölçü etiketi: ' + (await metin(p, '#tabbody')).slice(0, 80));
  await p.locator('#tabbody [data-k="w"]').first().fill('120.5'); await p.waitForTimeout(300);
  expect(Math.abs(await p.evaluate(() => window.__app.parts[0].w) - 120.5) < 1e-6, 'ölçü uygulanmadı');
  await sekme(p, 'pos'); await p.waitForTimeout(250); expect(/Ground plane/.test(await metin(p, '#tabbody')), 'konum sekmesi');
  await p.evaluate(() => document.querySelector('[data-act="hole-round"]').click()); await p.waitForTimeout(500);
  expect(!/[ğışİ]/.test(await metin(p, '#tabbody')), 'delik ekranında Türkçe kaldı: ' + (await metin(p, '#tabbody')).slice(0, 200));
  await p.evaluate(() => document.querySelector('[data-act="projects"]').click());
  await p.locator('#pname').fill('Kapak'); await p.evaluate(() => document.querySelector('[data-act="dlg-save"]').click()); await p.waitForTimeout(500);
  expect(/Saved: Kapak/.test(await p.evaluate(() => document.getElementById('toast').textContent)), 'kaydedildi iletisi: ' + await p.evaluate(() => document.getElementById('toast').textContent));
  await p.evaluate(() => document.querySelector('[data-act="projects"]').click()); await p.waitForTimeout(200);
  const l = await metin(p, '#plist');
  expect(/^Kapak/.test(l), 'proje adı çevrilmiş: ' + l); expect(/Open/.test(l) && /Delete/.test(l), 'düğmeler: ' + l);
  expect(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cizim:projects') || '{}')).includes('Kapak')), 'kayıtta ad değişmiş');
  await kapat(a);
});

await R.test('İngilizce arama: hem İngilizce hem Türkçe sözcük bulur', async () => {
  const a = await ac({ dil: 'en' }), p = a.page;
  for (const q of ['hole', 'delik']) {
    await p.evaluate(() => document.querySelector('[data-ui="search"]').click()); await p.locator('#pal-q').fill(q); await p.waitForTimeout(200);
    expect(/hole/i.test(await metin(p, '#pal-list')), q + ' → ' + (await metin(p, '#pal-list')).slice(0, 80));
    await p.keyboard.press('Escape');
  }
  await kapat(a);
});

await R.test('İngilizce telefon ekranı (360 px): sekmelerde taşma yok, temel ekranlarda Türkçe kalmadı', async () => {
  const a = await ac({ dil: 'en' }), p = a.page;
  await p.evaluate(() => document.querySelector('[data-act="add-box"]').click()); await p.waitForTimeout(400);
  for (const k of ['dims', 'type', 'pos', 'rot', 'copy', 'face', 'edge', 'shell', 'mate', 'link', 'part', 'view', 'sheet', 'anim', 'str', 'calc', 'wgt']) {
    await sekme(p, k); await p.waitForTimeout(250);
    const t = await metin(p, '#tabbody'), kal = t.split('\n').filter((x) => /[ğışİ]/.test(x));
    expect(!kal.length, k + ' sekmesinde Türkçe: ' + kal[0]);
    const s = await tasma(p); expect(!s.length, k + ' sekmesinde taşma: ' + s[0]);
  }
  await kapat(a);
});

await R.test('İngilizce Analiz ve Üretim: hesaplar çalışır, Türkçe kalmaz, taşma yok, G-kodu önizlemesi dosyayla aynı', async () => {
  const a = await ac({ dil: 'en' }), p = a.page;
  await p.evaluate(() => { document.querySelector('[data-act="add-box"]').click(); }); await p.waitForTimeout(500);
  const bak = async (yer) => {
    const kal = await p.evaluate(() => { const o = [], w = document.createTreeWalker(document.getElementById('tabbody'), 4); for (let n; (n = w.nextNode());) if (!n.parentElement.closest('[data-dil="yok"],style') && /[ğışİ]/.test(n.data)) o.push(n.data.trim()); return o; });
    expect(!kal.length, yer + ' Türkçe: ' + kal[0]); const s = await tasma(p); expect(!s.length, yer + ' taşma: ' + s[0]);
  };
  const bas = async (yazi, sart) => { await p.evaluate((x) => [...document.querySelectorAll('#tabbody button')].find((b) => b.textContent.includes(x)).click(), yazi); await p.waitForFunction((r) => new RegExp(r).test(document.getElementById('tabbody').innerText), sart, { timeout: 90000 }); };
  for (const k of ['cost', 'mfg', 'weld', 'kalip', 'asm', 'sim', 'fem', 'cam', 'occt']) { await sekme(p, k); await p.waitForTimeout(400); await bak(k); }
  await sekme(p, 'mfg'); await bas('ANALYZE MANUFACTURING', 'Checks made'); await bak('üretilebilirlik sonucu');
  await sekme(p, 'cam'); await bas('CALCULATE TOOLPATHS', 'Estimated machining time'); await bak('takım yolu sonucu');
  const kod = await p.evaluate(() => { const x = document.querySelector('#tabbody pre'); return x ? x.textContent : ''; });
  expect(/G21|G90|G54/.test(kod) && /CIZIM ATOLYESI CAM/.test(kod) && /ZERO: /.test(kod) && !/SIFIR|STOK/.test(kod), 'G-kodu açıklamaları İngilizce değil: ' + kod.slice(0, 160));
  await kapat(a);
});

await R.test('İngilizce: G-kodu, DXF ve proje verisi değişmez', async () => {
  const al = async (dil) => {
    const a = await ac({ dil }), p = a.page;
    await p.evaluate(() => document.querySelector('[data-act="add-box"]').click()); await p.waitForTimeout(400);
    const j = await p.evaluate(() => { window.dispatchEvent(new Event('pagehide')); return JSON.stringify(window.__app.parts); });
    const [d] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { const e = document.createElement('button'); e.dataset.act = 'dxf-out'; document.getElementById('tabbody').appendChild(e); e.click(); })]);
    const dxf = fs.readFileSync(await d.path(), 'utf8'); await kapat(a); return { j, dxf };
  };
  const t = await al('tr'), e = await al('en');
  expect(t.j === e.j, 'proje verisi dile göre değişiyor'); expect(t.dxf === e.dxf, 'DXF dile göre değişiyor');
});

await R.test('AI Mühendis: İngilizcede yanıt dili notu gider, kullanıcı ve AI metni çevrilmez', async () => {
  const sor = async (dil) => {
    const a = await ac({ dil }), p = a.page, istek = [];
    await p.route('**/functions/v1/ai-muhendis', async (r) => { istek.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, icerik: [{ type: 'text', text: 'Kutu' }], bitis: 'end_turn' }) }); });
    await p.evaluate(() => { localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })); localStorage.setItem('cizim:ai-onay', '2026-12-10'); document.querySelector('[data-act="muhendis"]').click(); });
    await p.waitForSelector('#muh textarea'); await p.fill('#muh-k', 'Silindir'); await p.locator('#muh [data-a="gonder"]').click();
    await p.waitForSelector('#muh .m.y[data-dil="yok"] .b', { timeout: 20000 });
    const ekran = await p.locator('#muh').innerText(); await kapat(a);
    return { istek: JSON.stringify(istek[0] || null), ekran };
  };
  const e = await sor('en'), t = await sor('tr');
  expect(/Answer in English/.test(e.istek), 'İngilizcede dil notu gitmedi: ' + e.istek.slice(0, 200));
  expect(!/Answer in/.test(t.istek) && /Silindir/.test(t.istek), 'Türkçede istek değişmiş');
  expect(/Silindir/.test(e.ekran) && /Kutu/.test(e.ekran) && !/Answer in/.test(e.ekran), 'sohbet metni çevrilmiş ya da not görünüyor: ' + e.ekran.replace(/\n/g, ' / ').slice(0, 300));
});

await R.test('İngilizce Mekatronik: hesap, hareket anlatımı, Malta haçı, PLC kodu ve indirilen dosyalar; Türkçede değişmez', async () => {
  const TR = /[ğışĞİŞçöüÇÖÜ]/, izin = /Çizim Atölyesi|Türkiye: Makine Emniyeti Yönetmeliği/g;
  for (const dil of ['en', 'tr']) {
    const a = await ac({ dil }), p = a.page, bas = async (x) => { await p.evaluate((k) => document.querySelector(`#tabbody [data-act="${k}"]`).click(), x); await p.waitForTimeout(350); };
    await sekme(p, 'meka'); await p.waitForTimeout(600);
    const oku = () => p.evaluate(() => { const w = document.createTreeWalker(document.getElementById('tabbody'), NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) if (!n.parentElement.closest('style,[data-dil="yok"]') && n.data.trim()) o.push(n.data.trim()); return o; });
    const bak = async (yer) => { const k = (await oku()).filter((x) => TR.test(x.replace(izin, ''))); if (dil === 'en') { expect(!k.length, yer + ' Türkçe kaldı: ' + k[0]); const t = await tasma(p); expect(!t.length, yer + ' taşma: ' + t[0]); } else expect(k.length > 3, yer + ' Türkçe değil'); };
    await bas('mk-ornek'); await bak('hesap'); await bas('mk-v-hareket'); await bas('mk-w-ornek-0'); if (dil === 'en') expect(/Push 40 mm/.test(await p.locator('[data-mkw="metin"]').inputValue()), 'İngilizce örnek yazılmadı');
    if (await p.locator('[data-act="mk-w-dusun"]').count()) await bas('mk-w-dusun'); await bak('hareket');
    await bas('mk-v-mek'); await bas('mk-mornek'); await bak('Malta');
    const indir = async (x) => { const [d] = await Promise.all([p.waitForEvent('download'), bas(x)]); return fs.readFileSync(await d.path(), 'utf8'); };
    const csv = await indir('mk-mcsv'); expect(/krank_derece/.test(csv) === (dil === 'tr') && /crank_deg/.test(csv) === (dil === 'en'), 'CSV başlığı: ' + csv.split('\n')[0]);
    await bas('mk-v-plc'); await bas('mk-pornek'); await bas('mk-palt-kod'); await bak('PLC');
    const st = await indir('mk-pst'); expect(/CASE Adim OF/.test(st) && (dil === 'en' ? /\(\* Push the part \*\)/ : /\(\* Parçayı it \*\)/).test(st), 'ST kodu açıklaması yanlış dilde');
    await kapat(a);
  }
});

await R.test('İngilizce yardım: arama, konu adımları, PDF kılavuz, komut kılavuzu İngilizce; Türkçede Türkçe', async () => {
  for (const dil of ['en', 'tr']) {
    const a = await ac({ dil }), p = a.page, en = dil === 'en';
    await p.evaluate(() => document.querySelector('[data-act="yardim"]').click()); await p.waitForSelector('#yardim .cip'); await p.waitForTimeout(500);
    await p.fill('#yardim input', en ? 'how much does it weigh' : 'kaç kilo gelir'); await p.waitForTimeout(500);
    const ilk = p.locator('#yardim .kart').first(); await ilk.click(); await p.waitForTimeout(250);
    const m = await p.locator('#yardim .kart.acik').innerText(); expect((en ? /Weight tab/ : /Ağırlık sekmesi/).test(m), 'konu: ' + m.slice(0, 200));
    const hep = await p.locator('#yardim').innerText(); if (en) { expect(!/[ğışĞİŞçöüÇÖÜ]/.test(hep), 'yardımda Türkçe: ' + (hep.match(/.*[ğışĞİŞçöüÇÖÜ].*/) || [])[0]); const t = await tasma(p); expect(!t.length, 'yardım taşma: ' + t[0]); }
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#yardim [data-y="pdf"]').click()]); expect(fs.statSync(await d.path()).size > 20000, 'PDF kılavuz boş');
    await p.goto(url + 'kilavuz/index.html#4-tekstil-ve-moda'); await p.waitForTimeout(500);
    expect(/en\.html/.test(p.url()) === en, 'kılavuz adresi ' + p.url()); expect((en ? /Command guide/ : /Komut kılavuzu/).test(await p.locator('h1').innerText()), 'kılavuz başlığı');
    await p.fill('#ara', en ? 'chamfer' : 'pah'); await p.waitForTimeout(200); expect(await p.locator('tbody tr:visible').count() > 0, 'kılavuz araması'); expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kılavuz taşma');
    await kapat(a);
  }
});

await R.test('İngilizce Tekstil: proje, ürün, kalıp, beden, föy; bölüm sözlüğü (Kalıp = Pattern), föy PDF iner; Türkçede Türkçe', async () => {
  for (const dil of ['en', 'tr']) {
    const a = await openApp(b, url, { ...TEL, path: 'tekstil.html', dil, init: INIT }), p = a.page, en = dil === 'en'; await p.waitForSelector('[data-a="create"]'); await p.waitForTimeout(400);
    const tik = async (q, ms = 350) => { await p.evaluate((x) => document.querySelector(x).click(), q); await p.waitForTimeout(ms); };
    const metinler = () => p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) if (!n.parentElement.closest('script,style,noscript,[data-dil="yok"]') && n.data.trim()) o.push(n.data.trim()); return o; });
    const bak = async (yer) => { const k = (await metinler()).filter((x) => /[ğışĞİŞçöüÇÖÜ]/.test(x.replace(/Çizim Atölyesi/g, ''))); if (en) { expect(!k.length, yer + ' Türkçe kaldı: ' + k[0]); expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), yer + ' taşma'); } else expect(k.length > 2, yer + ' Türkçe değil'); };
    await bak('giriş'); await p.fill('#np-name', 'Deneme'); await tik('[data-a="create"]', 700);
    const sekme2 = (v) => tik(`[data-a="tab"][data-v="${v}"]`, 400);
    expect((en ? /Pattern/ : /Kalıp/).test(await metin(p, '[data-a="tab"][data-v="pat"]')), 'Kalıp sekmesinin adı');
    await sekme2('col'); await tik('[data-a="add-prod"]'); await bak('koleksiyon'); await sekme2('sizes'); await tik('[data-a="add-size-ex"]'); await bak('bedenler');
    await sekme2('pat'); await tik('[data-a="add-pattern"]', 900); if (await p.locator('[data-a="tab"][data-v="pat"]').isVisible()) await bak('kalıp');
    await p.reload(); await p.waitForTimeout(900); await tik('[data-a="open"]', 700); await sekme2('tp'); await bak('föy');
    const [d] = await Promise.all([p.waitForEvent('download'), tik('[data-a="prod-pdf"]')]); const pdf = fs.readFileSync(await d.path(), 'latin1'); expect(/Production tech pack/.test(pdf) === en, 'föy PDF dili');
    await kapat(a);
  }
});

await R.test('İngilizce Ayakkabı: proje, stampa, parçalar, kesim yerleşimi, çıktılar; bölüm sözlüğü; Türkçede Türkçe', async () => {
  for (const dil of ['en', 'tr']) {
    const a = await openApp(b, url, { ...TEL, path: 'ayakkabi.html', dil, init: INIT }), p = a.page, en = dil === 'en'; await p.waitForSelector('[data-page="yeni"]'); await p.waitForTimeout(400);
    const tik = async (q, ms = 400) => { await p.evaluate((x) => document.querySelector(x).click(), q); await p.waitForTimeout(ms); };
    const bak = async (yer) => {
      const k = await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) if (!n.parentElement.closest('script,style,noscript,[data-dil="yok"]') && /[ğışĞİŞçöüÇÖÜ]/.test(n.data.replace(/Çizim Atölyesi/g, ''))) o.push(n.data.trim()); return o; });
      if (en) { expect(!k.length, yer + ' Türkçe kaldı: ' + k[0]); expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), yer + ' taşma'); } else expect(k.length > 2, yer + ' Türkçe değil');
    };
    await tik('[data-page="yeni"]'); await bak('yeni proje'); await p.fill('[data-n="name"]', 'Deneme'); await p.evaluate(() => { const c = document.querySelector('[data-n="sample"]'); if (!c.checked) c.click(); }); await tik('[data-act="create"]', 900); await bak('stampa');
    for (const s of ['parcalar', 'malzeme', 'dosyalar', 'numara', 'aktar', 'ayarlar', 'projeler']) { await tik(`[data-page="${s}"]`); await bak(s); }
    await tik('[data-page="aktar"]'); const [d] = await Promise.all([p.waitForEvent('download'), tik('[data-act="svg"]')]); expect(/>#1 Vamp</.test(fs.readFileSync(await d.path(), 'utf8')) === en, 'SVG dili');
    await kapat(a);
  }
});

await b.close(); srv.close();
const s = R.summary(); fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'reports/e2e-dil.json'), JSON.stringify(s, null, 1));
console.log('dil e2e:', JSON.stringify(s.counts)); process.exit(s.counts['başarısız'] ? 1 : 0);
