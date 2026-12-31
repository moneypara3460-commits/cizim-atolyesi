// Tarayıcı uçtan uca testleri (gerçek uygulama, gerçek kullanıcı etkileşimi): node tests/e2e/run.mjs
// Ortam: Chromium (Playwright), yazılımsal WebGL (SwiftShader). Ekran boyutları EMÜLASYONDUR (gerçek cihaz değildir).
// Çıktı: reports/e2e.json, başarısızlıkta reports/shots/*.png. Ayrıntı: TESTLER.md
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { startServer, launch, openApp, waitReady, createRunner, expect, ROOT } from './lib.mjs';

const OUT = path.join(ROOT, 'reports'), SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const only = process.argv.slice(2);
const R = createRunner('e2e');
const { srv, url } = await startServer();
const browser = await launch();
const NO_GUIDE = () => { try { localStorage.setItem('cizim:guideSeen', '1'); localStorage.setItem('cizim:ai-onay', '2026-12-10'); if (!localStorage.getItem('cizim:workspace')) localStorage.setItem('cizim:workspace', 'makine'); } catch (e) { /* */ } };
// Uygulama boş açılır. Senaryoların çoğu eski başlangıç modelini (tek kutu, 80×60×40 mm) varsayar: bu kutu, otomatik kayıt
// olarak verilir (kayıt yoksa; sayfa yenilenince kullanıcının kaydı korunur). Boş açılışı sınayan senaryo { empty: true } kullanır.
// (tarayıcıya kaynak metni olarak gider: dışarıdaki işlevlere başvuramaz, kendi içinde tam olmalı)
const NO_GUIDE_BOX = () => {
  try {
    localStorage.setItem('cizim:guideSeen', '1'); localStorage.setItem('cizim:ai-onay', '2026-12-10'); if (!localStorage.getItem('cizim:workspace')) localStorage.setItem('cizim:workspace', 'makine');
    if (!localStorage.getItem('cizim:auto')) localStorage.setItem('cizim:auto', JSON.stringify({ projName: 'model', snap: JSON.stringify({ parts: [{ id: 1, type: 'box', op: 'add', w: 80, l: 60, h: 40, d: 50, d2: 0, di: 20, r: 0, c: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }], sel: 1, nextId: 2 }) }));
  } catch (e) { /* */ }
};
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, dpr: 2 };
const DESK = { viewport: { width: 1366, height: 900 } };
const perf = [];

/* ---------- yardımcılar ---------- */
// E2E_UI=yeni: aynı testler yeni arayüzde (yeni/index.html) koşar; hesap kodu ortak
const UI_PATH = process.env.E2E_UI === 'yeni' ? 'yeni/index.html' : undefined;
// yeni arayüz koşusunda tekstil (ayrı sayfa) ve eski açılış seçimi (yalnız eski arayüzde var) tekrar koşulmaz
const SKIP_YENI = UI_PATH ? ['t-tekstil', 'w-alan'] : [];
async function app(view = DESK, empty = false) { const a = await openApp(browser, url, { ...view, path: UI_PATH, init: empty ? NO_GUIDE : NO_GUIDE_BOX }); await waitReady(a.page); return a; }
const act = async (page, a) => {
  // yeni arayüzde deneysel araçlar katlanır bir bölümde: görünür düğme yoksa bölümü aç
  if (!(await page.locator(`[data-act="${a}"]:visible`).count())) await page.evaluate((x) => { for (const el of document.querySelectorAll(`[data-act="${x}"]`)) { const d = el.closest('details'); if (d) d.open = true; } }, a);
  const b = page.locator(`[data-act="${a}"]:visible`).first(); if (process.env.E2E_ACTLOG) console.log("      act", a); await b.scrollIntoViewIfNeeded(); await b.click(); };
const tab = async (page, k) => {
  // yeni arayüz: sekme önce alttaki / üstteki bölüm düğmesiyle açılır (Tasarım, Analiz, Üretim); telefonda panel kapalıysa açılır
  const m = await page.evaluate((k) => (window.__shell ? window.__shell.modeOf(k) : null), k);
  if (m) {
    if (!(await page.locator(`#tabs [data-act="tab-${k}"]`).isVisible())) { await page.locator(`#nav [data-mode="${m}"]`).click(); await page.waitForTimeout(150); }
    if (await page.evaluate(() => !window.__shell.isDesk() && window.__shell.sheet === 'closed')) { await page.locator('#lfloats [data-ui="props"]').click(); await page.waitForTimeout(300); }
    // telefonda tasarım sekmeleri gruplu, model boşken gizli: sekmenin grubunu aç
    if (!(await page.locator(`#tabs [data-act="tab-${k}"]`).isVisible())) { await page.evaluate((x) => window.__shell.reveal(x), k); await page.waitForTimeout(150); }
  }
  const b = page.locator(`#tabs [data-act="tab-${k}"]`); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(150);
};
const body = (page) => page.locator('#tabbody').innerText();
// ekranda model varken örnek seçilince sorulur (yanına ekle / yeni aç): eski testler yeni proje olarak açar
const ornekAc = async (page) => { const b = page.locator('[data-os="ac"]'); if (await b.count()) await b.click(); };
const chips = (page) => page.locator('#chips .chip').count();
const selChips = (page) => page.locator('#chips .chip.on').count();
async function setK(page, k, v) { const i = page.locator(`#tabbody [data-k="${k}"]`).first(); await i.fill(String(v)); await page.waitForTimeout(250); }
async function waitText(page, sel, re, timeout = 60000) { await page.waitForFunction(([s, r]) => { const el = document.querySelector(s); return el && new RegExp(r).test(el.innerText); }, [sel, re.source], { timeout }); }
async function download(page, fn) { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), fn()]); const p = await d.path(); return { name: d.suggestedFilename(), text: fs.readFileSync(p, 'utf8'), size: fs.statSync(p).size }; }
// dosya seçici: yoğun CI makinesinde ilk basış bazen pencere açtırmıyor (tarayıcı kullanıcı etkileşimini geç sayıyor);
// pencere gelmezse düğmeye bir kez daha basılır. İkinci denemede de gelmezse test yine başarısız olur.
async function choose(page, fn, files) {
  let fc;
  try { [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), fn()]); }
  catch (e) { if (!/filechooser/.test(String(e && e.message))) throw e; [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), fn()]); }
  await fc.setFiles(files);
}
async function shot(page, name) { const p = path.join(SHOTS, name.replace(/[^\w-]+/g, '_') + '.png'); try { await page.screenshot({ path: p }); } catch (e) { /* */ } return p; }
const canvasBox = (page) => page.locator('#view canvas').boundingBox();
async function close(a) { try { await a.ctx.close(); } catch (e) { /* */ } }
const tmp = (name, text) => { const p = path.join(OUT, 'tmp_' + name); fs.writeFileSync(p, text); return p; };
// test gövdesi: hata olursa ekran görüntüsü + toplanan sayfa hataları
const T = (title, area, fn, meta = {}) => { if (only.length && !only.some((o) => area.toLowerCase().startsWith(o.toLowerCase()))) return; if (SKIP_YENI.includes(area.toLowerCase())) return; return R.test(title, async () => {
  const a = await app(meta.view || DESK, !!meta.empty);
  try { expect(!a.net.missing.length, 'Kütüphane dosyası bulunamadı: ' + a.net.missing[0]); await fn(a); expect(!a.net.external.length, 'Dış siteye istek: ' + a.net.external.slice(0, 3).join(', ')); const errs = a.errors.filter((e) => !(meta.allowErr || []).some((re) => re.test(e))); expect(!errs.length, 'Sayfa hataları: ' + errs.slice(0, 3).join(' | ')); }
  catch (e) { e.shot = await shot(a.page, area + '_' + title); throw e; }
  finally { await close(a); }
}, { area }); };

/* ---------- A. 2B CAD ---------- */
await T('2B: DWG aç (AutoCAD 2000): katman ve renk gelir, yaylı çoklu çizgi yay olur, yeni sürüm DWG anlaşılır hata verir', 'A-DWG', async ({ page }) => {
  const { ornekDwg } = await import('../dwg-yaz.mjs');
  await act(page, 'cad2d'); await page.waitForSelector('#cad');
  const A = async (a) => { await page.locator(`#cad [data-a="${a}"]`).first().click(); await page.waitForTimeout(60); };
  await A('tab-file'); await A('f-clear'); await A('f-clear');
  const u = ornekDwg();
  await choose(page, () => A('f-open'), tmp('cizim.dwg', Buffer.from(u)));
  // DWG okuyucu ayrı modül olarak yüklenir: yavaş makinede (derlenmiş kod, CI) 800 ms yetmeyebiliyor
  await page.waitForFunction(() => window.__cad2d.doc.ents.length > 0, null, { timeout: 15000 }).catch(() => {});
  const r = await page.evaluate(() => ({ n: window.__cad2d.doc.ents.length, t: window.__cad2d.doc.ents.map((e) => e.t).sort().join(','), ly: window.__cad2d.doc.layers.find((l) => l.name === 'Kesim'), hint: document.querySelector('#cad').innerText }));
  expect(r.n === 8 && r.t === 'arc,arc,circle,line,line,line,line,text' && r.ly && r.ly.aci === 1, 'DWG içe aktarıldı: ' + JSON.stringify({ n: r.n, t: r.t, ly: r.ly }));
  expect(/8 varlık açıldı \(DWG AutoCAD 2000\)/.test(r.hint), 'bilgi: ' + r.hint.slice(0, 300));
  const v = Buffer.from(u); v.write('AC1021', 0, 'latin1');
  const onceki = await page.evaluate(() => JSON.stringify({ ents: window.__cad2d.doc.ents, layers: window.__cad2d.doc.layers }));
  await choose(page, () => A('f-open'), tmp('yeni.dwg', v));
  // File.arrayBuffer ve dinamik DWG importu eşzamansız: sabit süre yerine gerçek hata durumunu bekle.
  await page.waitForFunction(() => {
    const h = document.querySelector('#cad-hint');
    return h && h.classList.contains('err') && /AutoCAD 2007 biçiminde/.test(h.textContent);
  }, null, { timeout: 15000 });
  const sonraki = await page.evaluate(() => JSON.stringify({ ents: window.__cad2d.doc.ents, layers: window.__cad2d.doc.layers }));
  expect(sonraki === onceki && await page.evaluate(() => window.__cad2d.doc.ents.length) === 8, 'yeni sürüm: anlaşılır hata, varlıklar ve katmanlar değişmez');
});

await T('2B: dikdörtgen + daire + ölçü çiz, geri al / ileri al, kalıcılık, DXF dışa ve geri içe aktar', 'A-2B', async ({ page }) => {
  await act(page, 'cad2d');
  await page.waitForSelector('#cad');
  const stat = async () => +((await page.locator('#cad-stat').innerText()).match(/Varlık: (\d+)/) || [])[1];
  const n0 = await stat();
  const fld = async (k, v) => { await page.locator(`#cad [data-k="${k}"]`).fill(String(v)); };
  const A = async (a) => { await page.locator(`#cad [data-a="${a}"]`).first().click(); await page.waitForTimeout(60); };
  await A('tool-rect'); await fld('x', 0); await fld('y', 0); await A('in-pt'); await fld('w', 100); await fld('h', 50); await A('in-rect');
  await A('tool-circle'); await fld('x', 50); await fld('y', 25); await A('in-pt'); await fld('d', 20); await A('in-circle');
  await A('tool-dim'); for (const [x, y] of [[0, 0], [100, 0], [50, -15]]) { await fld('x', x); await fld('y', y); await A('in-pt'); }
  const n1 = await stat();
  expect(n1 >= n0 + 3, `varlık sayısı ${n0} → ${n1}`);
  await A('undo'); expect(await stat() === n1 - 1, 'geri al'); await A('redo'); expect(await stat() === n1, 'ileri al');
  await A('tab-file');
  const dxf = await download(page, () => A('f-dxf'));
  expect(/SECTION/.test(dxf.text) && /ENTITIES/.test(dxf.text) && /EOF/.test(dxf.text), 'DXF yapısı');
  expect(/\nCIRCLE\r?\n/.test(dxf.text) && /\nLINE\r?\n/.test(dxf.text), 'DXF çizgi ve daire');
  expect(/\n100(\.0+)?\r?\n/.test(dxf.text) || /\n100\r?\n/.test(dxf.text), 'DXF 100 mm koordinat');
  // kapat-aç: çizim telefonda saklanır
  await A('close'); await page.waitForTimeout(400); await act(page, 'cad2d'); await page.waitForSelector('#cad');
  expect(await stat() === n1, 'yeniden açınca aynı çizim');
  // temizle, DXF'i geri aç
  await A('tab-file'); await A('f-clear'); await A('f-clear'); expect(await stat() === 0, 'temizlendi');
  await choose(page, () => A('f-open'), tmp('a.dxf', dxf.text));
  await page.waitForTimeout(600);
  const n2 = await stat();
  expect(n2 >= 2, 'DXF içe aktarıldı: ' + n2);
  // bozuk DXF: çökmeden reddedilir
  await choose(page, () => A('f-open'), tmp('bozuk.dxf', 'bu bir dxf değil\n\u0000\u0001'));
  await page.waitForTimeout(400);
  expect(await stat() >= 0, 'bozuk DXF sonrası uygulama çalışıyor');
});

await T('2B klavye (AutoCAD tarzı): REC 0,0 @100,50 · C merkez + çap / R · L @ ve @L<açı, boş Enter bitirir ve tekrarlar · fare yönünde mesafe · O 2,5 · Esc · Ctrl+Z / Y · F3 / F8 · yazı alanı ve 3B kısayolu karışmaz · 3B ile parça', 'A-2B', async ({ page }) => {
  await act(page, 'cad2d'); await page.waitForSelector('#cad');
  const A = async (a) => { await page.locator(`#cad [data-a="${a}"]`).first().click(); await page.waitForTimeout(60); };
  await A('tab-file'); await A('f-clear'); await A('f-clear');
  const ents = () => page.evaluate(() => window.__cad2d.doc.ents.map((e) => ({ t: e.t, a: e.a, b: e.b, c: e.c, r: e.r })));
  const st = () => page.evaluate(() => ({ tool: window.__cad2d.tool, pts: window.__cad2d.pts.length, cmd: window.__cad2d.cmd, osnap: window.__cad2d.osnap, ortho: window.__cad2d.ortho }));
  const cmd = async (...lines) => { for (const l of lines) { if (l) await page.keyboard.type(l); await page.keyboard.press('Enter'); await page.waitForTimeout(40); } };
  const near = (p, q) => p && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  // dikdörtgen: 4 çizgi, 100 × 50
  await cmd('REC', '0,0', '@100,50');
  let E = await ents();
  expect(E.length === 4 && E.every((e) => e.t === 'line'), 'REC 4 çizgi: ' + E.length);
  expect(E.some((e) => near(e.a, [100, 0]) || near(e.b, [100, 0])) && E.some((e) => near(e.a, [100, 50]) || near(e.b, [100, 50])), 'köşeler 100 × 50');
  // daire: çap ve R
  await cmd('C', '50,25', '20'); await cmd('C', '0,0', 'R5');
  E = await ents(); const cs = E.filter((e) => e.t === 'circle');
  expect(cs.length === 2 && cs.some((c) => near(c.c, [50, 25]) && Math.abs(c.r - 10) < 1e-9) && cs.some((c) => near(c.c, [0, 0]) && Math.abs(c.r - 5) < 1e-9), 'daireler: ' + JSON.stringify(cs));
  // çizgi zinciri: mutlak, göreli, kutupsal; boş Enter bitirir
  const n0 = (await ents()).length;
  await page.keyboard.type('l'); await page.keyboard.press(' ');   // boşluk = Enter
  await cmd('200,0', '@30,0', '@0,30', '@30<180', '');
  E = await ents(); const L = E.slice(n0);
  expect(L.length === 3 && near(L[0].a, [200, 0]) && near(L[0].b, [230, 0]) && near(L[1].b, [230, 30]) && near(L[2].b, [200, 30]), 'zincir: ' + JSON.stringify(L));
  expect((await st()).pts === 0, 'boş Enter komutu bitirdi');
  await cmd(''); expect((await st()).tool === 'line', 'boş Enter son komutu (L) tekrarladı');
  // Esc: başlamış komutu iptal eder
  await cmd('300,300'); expect((await st()).pts === 1, 'başlangıç noktası kondu');
  await page.keyboard.press('Escape'); expect((await st()).pts === 0, 'Esc iptal etti');
  // fare yönünde mesafe (masaüstü): L, nokta, imleci sağa götür, 40 yaz
  const box = await page.locator('#cad canvas').boundingBox();
  await cmd('L', '0,-40');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
  const n1 = (await ents()).length; await cmd('40', '');
  E = await ents(); const dl = E[n1];
  expect(E.length === n1 + 1 && near(dl.a, [0, -40]) && Math.abs(Math.hypot(dl.b[0] - dl.a[0], dl.b[1] - dl.a[1]) - 40) < 1e-6, 'imleç yönünde 40 mm: ' + JSON.stringify(dl));
  // ofset mesafesi: "2,5" sayı olarak
  await cmd('O', '2,5');
  expect((await st()).tool === 'offset' && await page.locator('#cad [data-k="off"]').inputValue() === '2.5', 'ofset 2,5 mm');
  // geri al / ileri al
  const n2 = (await ents()).length;
  await page.keyboard.press('Control+z'); expect((await ents()).length === n2 - 1, 'Ctrl+Z');
  await page.keyboard.press('Control+y'); expect((await ents()).length === n2, 'Ctrl+Y');
  // F3 / F8
  const s0 = await st(); await page.keyboard.press('F3'); await page.keyboard.press('F8');
  const s1 = await st(); expect(s1.osnap === !s0.osnap && s1.ortho === !s0.ortho, 'F3 yakalama, F8 dik çizim');
  await page.keyboard.press('F3'); await page.keyboard.press('F8');
  // bilinmeyen komut
  await cmd('QQQ'); expect(await page.locator('#cad-hint.err').count() === 1, 'bilinmeyen komut uyarısı');
  // yazı alanında harf komut sayılmaz
  await cmd('L'); await page.locator('#cad [data-k="x"]').fill('12');
  await page.locator('#cad [data-k="x"]').press('c'); expect((await st()).cmd === '' && (await st()).tool === 'line', 'yazı alanı komut satırına karışmadı');
  await page.locator('#cad [data-k="x"]').press('Escape');
  // 3B kısayolları 2B açıkken çalışmaz (C = silindir değil, daire)
  const p0 = await page.evaluate(() => window.__app.parts.length);
  await page.evaluate(() => document.getElementById('view') && document.getElementById('view').focus());
  await cmd('c'); await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.__app.parts.length) === p0 && (await st()).tool === 'circle', '2B açıkken 3B parça eklenmedi');
  // temiz şekil → 3B
  await A('tab-file'); await A('f-clear'); await A('f-clear');
  await cmd('REC', '0,0', '@40,20', '3B');
  await page.waitForTimeout(500);
  expect(await page.locator('#cad').count() === 0 && await page.evaluate(() => window.__app.parts.length) === p0 + 1, '3B komutu parça yaptı');
});

/* ---------- B. 3B CAD ---------- */
await T('3B: kutu + ölçü + yuvarlama + oyuk (delik), kaydet, sayfayı yenile, aç', 'B-3B', async ({ page }) => {
  const c0 = await chips(page);
  await act(page, 'add-box'); await page.waitForTimeout(400);
  expect(await chips(page) === c0 + 1, 'kutu eklendi');
  await tab(page, 'dims'); await setK(page, 'w', 120); await setK(page, 'h', 30); await setK(page, 'l', 80); await setK(page, 'r', 4);
  await act(page, 'hole-round'); await page.waitForTimeout(500);
  expect(await chips(page) === c0 + 2, 'delik (oyuk) eklendi');
  expect(/oyuk/.test(await page.locator('#chips').innerText()), 'oyuk çipi');
  await act(page, 'projects'); await page.locator('#pname').fill('e2e-proje'); await act(page, 'dlg-save'); await page.waitForTimeout(300);
  await page.reload(); await waitReady(page);
  await act(page, 'projects'); await page.locator('[data-open="e2e-proje"]').click(); await page.waitForTimeout(800);
  expect(await chips(page) === c0 + 2, 'açılan projede parça sayısı');
  await page.locator('#chips .chip').nth(c0).click(); await tab(page, 'dims');
  expect(+(await page.locator('#tabbody [data-k="w"]').inputValue()) === 120, 'ölçü korundu');
  expect(+(await page.locator('#tabbody [data-k="r"]').inputValue()) === 4, 'yuvarlama korundu');
});

await T('3B: uygulama boş çizim alanıyla açılır; eklenen son parça da silinir, geri alınır; boş model kalıcıdır', 'B-3B', async ({ page }) => {
  expect(await chips(page) === 0 && await page.evaluate(() => window.__app.parts.length === 0), 'ilk açılışta parça yok');
  expect(await page.evaluate(() => { const m = document.getElementById('msg'); return !m.textContent.trim() || getComputedStyle(m).display === 'none'; }), 'boş modelde hata / uyarı yazısı yok');
  await tab(page, 'dims'); expect(/Model boş|Seçili parça yok/.test(await body(page)), 'boş modelde panel açıklaması');
  await act(page, 'add-box'); await page.waitForTimeout(400);
  expect(await chips(page) === 1, 'kutu eklendi');
  await act(page, 'del'); await page.waitForTimeout(400);
  expect(await chips(page) === 0 && await page.evaluate(() => window.__app.parts.length === 0), 'son parça silindi');
  expect(!/silinemez/.test(await page.evaluate(() => document.body.innerText)), '"Son parça silinemez" uyarısı yok');
  await act(page, 'undo'); await page.waitForTimeout(400); expect(await chips(page) === 1, 'geri al: parça geri geldi');
  await act(page, 'redo'); await page.waitForTimeout(400); expect(await chips(page) === 0, 'ileri al: yeniden boş');
  // boşken parça isteyen işlemler sessizce bozulmaz
  await page.evaluate(() => { const A = window.__app; for (const v of ['genişlik 50', 'kopyala', 'aynala']) A.applyCommands(A.parseVoice(v), v); });
  await page.waitForTimeout(300); expect(await chips(page) === 0, 'boşken kopyala / aynala parça üretmez');
  await page.waitForTimeout(1500);   // otomatik kayıt
  await page.reload(); await waitReady(page);
  expect(await chips(page) === 0, 'yenileyince boş model geri yüklendi');
}, { empty: true });

await T('3B: boş alana dokunma seçimi ve paneli temizler; kamera döndürme temizlemez; parçaya dokununca seçilir', 'B-3B', async ({ page }) => {
  await act(page, 'fit'); await page.waitForTimeout(300);
  const b = await canvasBox(page), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  await page.mouse.click(cx, cy); await page.waitForTimeout(200);
  expect(await selChips(page) === 1, 'parçaya tıklayınca seçili');
  // sürükle (kamera döndür): seçim kalır
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy + 40, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
  expect(await selChips(page) === 1, 'döndürme seçimi kaldırmadı');
  await page.mouse.click(b.x + 8, b.y + 8); await page.waitForTimeout(200);
  expect(await selChips(page) === 0, 'boş alana dokununca seçim kalktı');
  expect(/Seçili parça yok/.test(await body(page)), 'bağlamsal panel temizlendi');
  await act(page, 'fit'); await page.waitForTimeout(300);
  await page.mouse.click(cx, cy); await page.waitForTimeout(200);
  expect(await selChips(page) === 1, 'yeniden seçildi');
  // panel düğmesine dokunmak seçimi kaldırmaz
  await tab(page, 'pos'); expect(await selChips(page) === 1, 'sekme değişimi seçimi korur');
});

/* ---------- C. OCCT ---------- */
await T('OCCT: motor yüklenir, model B-Rep doğrulanır, yuvarlama, STEP dışa → içe, IGES içe, bozuk STEP hatası', 'C-OCCT', async ({ page }) => {
  await tab(page, 'occt');
  const t0 = Date.now();
  await act(page, 'oc-model');
  await waitText(page, '#tabbody', /Geçerli katı|Sorunlu geometri|⚠/, 120000);
  perf.push(['OCCT ilk yükleme + model', Date.now() - t0, 'ms']);
  const tx = await body(page);
  expect(/OCCT yüklü/.test(tx) && /Geçerli katı/.test(tx), 'OCCT geçerli katı: ' + tx.slice(0, 200));
  expect(/düzlem/.test(tx), 'CAM yüz türleri');
  const c0 = await chips(page);
  await page.locator('#tabbody [data-oc="r"]').fill('2'); await page.locator('#tabbody [data-oc="r"]').dispatchEvent('change');
  await act(page, 'oc-fillet'); await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c0, { timeout: 60000 });
  const step = await download(page, () => act(page, 'oc-step-out'));
  expect(/^ISO-10303-21;/.test(step.text) && /ADVANCED_FACE/.test(step.text), 'STEP içeriği');
  const c1 = await chips(page);
  await choose(page, () => act(page, 'oc-step-in'), tmp('m.step', step.text));
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c1, { timeout: 60000 });
  const c2 = await chips(page);
  await choose(page, () => act(page, 'oc-iges-in'), path.join(ROOT, 'tests/fixtures/cube-10mm.igs'));
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c2, { timeout: 60000 });
  const c3 = await chips(page);
  await choose(page, () => act(page, 'oc-step-in'), tmp('bozuk.step', 'ISO-10303-21;\nBOZUK VERI\n'));
  await waitText(page, '#tabbody', /⚠/, 30000);
  expect(await chips(page) === c3, 'bozuk STEP parça eklemedi');
  // Three.js görünümü: OCCT modeli tekrar kurulur, tessellation sahnede açılıp kapatılır
  await act(page, 'oc-model'); await waitText(page, '#tabbody', /OCCT görüntüsü/, 120000);
  const on0 = /görüntüsü: açık/.test(await body(page));
  await act(page, 'oc-show'); await page.waitForTimeout(300);
  expect(/görüntüsü: açık/.test(await body(page)) !== on0, 'OCCT görüntüsü aç/kapat');
}, { allowErr: [/OCCT|STEP/] });

/* ---------- C-Kenar: her şekilde tek kenara gerçek yuvarlama / pah ---------- */
// dünya noktasının ekrandaki yeri (dokunmak için)
const scrOf = (page, v) => page.evaluate((v) => {
  const A = window.__app, q = new A.THREE.Vector3(...v).project(A.camera), r = document.querySelector('#view canvas, canvas').getBoundingClientRect();
  return [(q.x * 0.5 + 0.5) * r.width + r.left, (-q.y * 0.5 + 0.5) * r.height + r.top];
}, v);
await T('Kenar: kutunun tek kenarı (B-Rep) yuvarlanır, hacim kesin; silindirin dairesel kenarına pah; Geri al', 'C-Kenar', async ({ page }) => {
  await tab(page, 'edge');
  expect(/Herhangi bir parçanın kenarına dokun/.test(await body(page)), 'boş kenar paneli: ' + (await body(page)).slice(0, 120));
  // varsayılan kutu 80 × 40 × 60 (y: 0…40, z: ±30); üst yüzün ön kenarına yakın, yüzün üstüne dokun
  const [x, y] = await scrOf(page, [0, 39.6, 29.2]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => window.__app.edgeSel.n === 1, null, { timeout: 120000 });
  expect((await page.evaluate(() => window.__app.edgeSel.g)) === 12, 'kutunun 12 kenarı listelendi');
  expect(/1 kenar seçili/.test(await body(page)), 'seçim paneli');
  const c0 = await chips(page);
  await page.locator('#tabbody input[data-c="es"]').fill('5'); await page.locator('#tabbody input[data-c="es"]').dispatchEvent('change');
  await act(page, 'edge-fillet');
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c0, { timeout: 120000 });
  // hacim: 80·40·60 − (1 − π/4)·5²·80 = 191 570,8 mm³ → afterPart bildirimi cm³ yazar
  await page.waitForFunction(() => /191,57 cm³/.test(document.querySelector('#toast').textContent) || /Yuvarlandı/.test(document.querySelector('#toast').textContent), null, { timeout: 10000 });
  const st = await page.evaluate(() => window.__app.parts.map((q) => ({ type: q.type, hidden: !!q.hidden, name: q.name || '', bk: !!q.bk })));
  expect(st.length === 2 && st[0].hidden && st[1].type === 'mesh' && st[1].bk && / R5 mm/.test(st[1].name), 'sonuç parçası: ' + JSON.stringify(st));
  // B-Rep sekmesinde hacim doğrulaması
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  const tx = await body(page);
  expect(/Geçerli katı/.test(tx) && /191[.,]57/.test(tx.replace(/\s/g, '')), 'B-Rep hacim 191,57 cm³: ' + tx.slice(0, 300));
  // Geri al: eski kutu geri gelir
  await act(page, 'undo'); await page.waitForTimeout(400);
  const back = await page.evaluate(() => window.__app.parts.map((q) => ({ type: q.type, hidden: !!q.hidden })));
  expect(back.length === 1 && back[0].type === 'box' && !back[0].hidden, 'geri al: ' + JSON.stringify(back));
  // silindir: üst dairesel kenara pah
  await page.evaluate(() => { const A = window.__app, p = A.parts[0]; p.type = 'cylinder'; p.d = 50; p.h = 30; A.refreshAll(true); });
  await page.waitForTimeout(500);
  await tab(page, 'edge');
  const [x2, y2] = await scrOf(page, [0, 29.7, 24.6]);
  await page.mouse.click(x2, y2);
  await page.waitForFunction(() => window.__app.edgeSel.n === 1, null, { timeout: 120000 });
  const c1 = await chips(page);
  await page.locator('#tabbody input[data-c="es"]').fill('2'); await page.locator('#tabbody input[data-c="es"]').dispatchEvent('change');
  await act(page, 'edge-chamfer');
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c1, { timeout: 120000 });
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  // π·25²·30 − 2π·(25 − 2/3)·2 = 58 904,9 − 305,8 = 58 599,1 mm³
  const tx2 = (await body(page)).replace(/\s/g, '');
  expect(/Geçerlikatı/.test(tx2) && /58[.,]59/.test(tx2), 'silindir pah hacmi 58,599 cm³: ' + tx2.slice(0, 300));
}, { allowErr: [/OCCT/] });

/* ---------- C-KenarOlcu: gerçek seçilen kenar paftada ---------- */
await T('Teknik resim: OCCT kenarına dokun, paftaya ekle, boyutu güncelle ve topoloji değişince eski ölçüyü reddet','C-KenarOlcu',async({page})=>{
  await tab(page,'edge');
  const [x,y]=await scrOf(page,[0,39.6,29.2]);await page.mouse.click(x,y);
  await page.waitForFunction(()=>window.__app.edgeSel.n===1,null,{timeout:120000});
  await act(page,'edge-sheet-ref');await tab(page,'sheet');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  let info=await page.evaluate(()=>window.__app.sheetInfo.refs);
  expect(info.length===1&&info[0].drawn&&info[0].exact&&Math.abs(info[0].value-80)<1e-6,'gerçek kenar ölçüsü '+JSON.stringify(info));
  await page.locator('[data-sh="close"]').click();
  await tab(page,'dims');await setK(page,'w',120);await tab(page,'sheet');await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  info=await page.evaluate(()=>window.__app.sheetInfo.refs);expect(info[0].drawn&&info[0].exact&&Math.abs(info[0].value-120)<1e-6,'boyut güncellendi');
  await page.locator('[data-sh="close"]').click();
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.refs[0]?.kind==='edge'),'kenar kimliği kaydedildi');
  await page.evaluate(()=>{const A=window.__app;A.parts[0].r=2;A.refreshAll(true);});
  await tab(page,'sheet');await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  info=await page.evaluate(()=>window.__app.sheetInfo.refs);expect(info.length===1&&!info[0].drawn,'değişen topolojide eski ölçü çizilmez');
  await page.locator('[data-sh="close"]').click();await act(page,'dc-ref-del-0');
  expect(await page.evaluate(()=>window.__app.drawCfg.refs.length)===0,'kenar referansı silindi');
});

await T('Teknik resim: dairesel kenar ölçüsü çaptan yarıçapa çevrilir','C-KenarYaricap',async({page})=>{
  await page.evaluate(()=>{const A=window.__app,p=A.parts[0];Object.assign(p,{type:'cylinder',d:40,h:30,r:0,c:0});A.refreshAll(true);A.drawCfg.refs=[{id:p.id,type:'cylinder',kind:'edge',edge:0}];});
  await tab(page,'sheet');await act(page,'dc-ref-rad-0');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const info=await page.evaluate(()=>window.__app.sheetInfo.refs);
  expect(info.length===1&&info[0].drawn&&info[0].rad&&Math.abs(info[0].value-20)<1e-6&&info[0].label.startsWith('(R'),'yarıçap ölçüsü '+JSON.stringify(info));
});

/* ---------- C-Kanal: kanal / slot açma ---------- */
await T('Kanal / slot: üst yüze kör kanal (yuvarlak uç), uzun delik (M8, ISO 273), mile kama kanalı (DIN 6885-1, dokunulan yerde)', 'C-Kanal', async ({ page }) => {
  await tab(page, 'face');
  const dokun = async (w) => { const [x, y] = await scrOf(page, w); await page.mouse.click(x, y); await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 }); };
  const set = async (k, v) => { const i = page.locator(`#tabbody input[data-c="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(100); };
  const son = () => page.evaluate(() => { const q = window.__app.parts[window.__app.parts.length - 1]; return { type: q.type, op: q.op, w: q.w, l: q.l, h: q.h, rv: q.rv, x: q.x, y: q.y, z: q.z, rx: q.rx, ry: q.ry, rz: q.rz, kanal: q.kanal && q.kanal.tur, name: q.name }; });
  await dokun([10, 40, 5]);
  await act(page, 'fmode-kanal');
  await page.selectOption('#tabbody select[data-kn="tur"]', 'kanal'); await page.waitForTimeout(150);
  await set('knGen', 10); await set('knBoy', 40); await set('knDer', 5);
  expect(/Kanal 10 × 40, 5 derin/.test(await body(page)), 'özet');
  await act(page, 'kn-yon-x'); await act(page, 'face-kanal'); await page.waitForTimeout(500);
  let q = await son();
  expect(q.type === 'box' && q.op === 'sub' && q.w === 40 && q.l === 10 && q.h === 6 && q.rv === 5 && Math.abs(q.y - 35) < 1e-6 && q.kanal === 'kanal', 'kör kanal: ' + JSON.stringify(q));
  // uzun delik
  await dokun([-25, 40, -10]); await act(page, 'fmode-kanal');
  await page.selectOption('#tabbody select[data-kn="tur"]', 'uzun'); await page.waitForTimeout(150);
  await page.selectOption('#tabbody select[data-kn="vida"]', 'M8'); await page.waitForTimeout(150);
  await set('knAyar', 20);
  expect(/Uzun delik M8 · 9 × 29/.test(await body(page)), 'uzun delik özeti');
  await act(page, 'kn-yon-z'); await act(page, 'face-kanal'); await page.waitForTimeout(500);
  q = await son();
  // boydan boya: 40 mm kalınlık + karşı yüzden 1 mm öte + yüzün 1 mm üstü = 42 (eskiden modelin köşegeni kadar taşıyordu)
  expect(q.w === 29 && q.l === 9 && q.rv === 4.5 && Math.abs(q.h - 42) < 1e-6 && q.kanal === 'uzun', 'uzun delik: ' + JSON.stringify(q));
  // mile kama kanalı: üste Ø30 × 20 silindir (y 40 – 60), yan yüzüne dokun
  await act(page, 'add-cylinder'); await page.waitForTimeout(500);
  await tab(page, 'face');
  await dokun([15, 50, 0]); await act(page, 'fmode-kanal');
  await page.selectOption('#tabbody select[data-kn="tur"]', 'kama-mil'); await page.waitForTimeout(200);
  expect(/Kama kanalı DIN 6885-1 8 × 7 \(mil Ø30, t1 4/.test(await body(page)), 'kama özeti: ' + (await body(page)).slice(0, 400));
  await act(page, 'face-kanal'); await page.waitForTimeout(500);
  q = await son();
  expect(q.kanal === 'kama-mil' && q.w === 20 && q.l === 8 && q.rv === 4 && q.h === 5 && Math.abs(q.x - 11) < 0.05 && Math.abs(q.y - 50) < 0.05 && Math.abs(q.z) < 0.05, 'kama kanalı: ' + JSON.stringify(q));
});

/* ---------- Y-Yardim: Nasıl yaparım? ---------- */
await T('Nasıl yaparım?: kullanıcı cümlesi doğru konuyu bulur, adımlar açılır, "Beni oraya götür" ilgili sekmeyi açıp aracı başlatır (kama kanalı → Yüz sekmesi, şase → çizim ekranı)', 'Y-Yardim', async ({ page }) => {
  await act(page, 'yardim'); await page.waitForSelector('#yardim input');
  expect(/Nasıl yaparım\?/.test(await page.locator('#yardim').innerText()) && (await page.locator('#yardim .cip').count()) > 5, 'açılış ve öneri konular');
  await page.locator('#yardim input').fill('mile kama kanalı nasıl açarım'); await page.waitForTimeout(400);
  const bas = await page.locator('#yardim .kart h3').first().innerText();
  expect(/kama kanalı/i.test(bas), 'ilk sonuç: ' + bas);
  await page.locator('#yardim .kart').first().click(); await page.waitForTimeout(150);
  const tx = await page.locator('#yardim .kart.acik').innerText();
  expect(/DIN 6885/.test(tx) && /milin yan yüzüne/.test(tx) && /Beni oraya götür/.test(tx), 'adımlar: ' + tx.slice(0, 300));
  await page.locator('#yardim [data-y="git"]').click(); await page.waitForTimeout(500);
  expect(await page.locator('#yardim').count() === 0, 'yardım kapandı');
  const on = await page.evaluate(() => { const b = document.querySelector('#tabs .tab.on'); return b ? b.dataset.act : (window.__shell && window.__shell.tab ? window.__shell.tab() : ''); });
  expect(/face/.test(on) || /Yüze dokun|yüze dokun/.test(await body(page)), 'Yüz sekmesi açıldı: ' + on);
  // bulunamayan sorgu ve şekil ekleme konusu
  await act(page, 'yardim'); await page.waitForSelector('#yardim input');
  const pdf = await download(page, () => page.locator('#yardim [data-y="pdf"]').click());
  expect(/^%PDF/.test(pdf.text) && /kullanim-kilavuzu\.pdf$/.test(pdf.name) && pdf.text.length > 20000, 'kılavuz PDF: ' + pdf.name + ' ' + pdf.text.length);
  await page.locator('#yardim input').fill('zxqv'); await page.waitForTimeout(300);
  expect(/bulamadım/.test(await page.locator('#yardim').innerText()), 'bulunamadı mesajı');
  await page.locator('#yardim input').fill('şase çizmek istiyorum'); await page.waitForTimeout(300);
  await page.locator('#yardim .kart').first().click();
  await page.locator('#yardim [data-y="git"]').click(); await page.waitForSelector('#sase canvas', { timeout: 5000 });
  await page.locator('#sase [data-a="iptal"]').click();
});

/* ---------- C-DaireDesen: flanşta dairesel delik dizisi (PCD), yan düzlem kroki ---------- */
await T('Dairesel delik dizisi: flanş yüzüne dokun → merkez flanş ekseni (Ø120), 4 × M8 geçiş deliği PCD 80, 45° başlangıç; yan düzlem kroki X boyunca kalınlık alır', 'C-DaireDesen', async ({ page }) => {
  await act(page, 'guide'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-ex="flans"]').click()); await ornekAc(page);
  await page.waitForFunction(() => window.__app.parts.length >= 9, null, { timeout: 20000 });
  await page.evaluate(() => { const t = document.getElementById('tipcard'); if (t) t.style.display = 'none'; });
  await act(page, 'fit'); await page.waitForTimeout(400);
  await tab(page, 'face');
  const [x, y] = await scrOf(page, [0, 12, 54]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-hw');
  await page.selectOption('#tabbody select[data-hw="tur"]', 'duz');
  await page.selectOption('#tabbody select[data-hw="olcu"]', 'M8');
  await act(page, 'pat-circ');
  const set = async (k, v) => { const i = page.locator(`#tabbody input[data-c="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(80); };
  await set('pn', 4); await set('pd', 80); await set('pa', 45);
  const bt = await page.locator('#tabbody [data-act="pmerk-yuz"]').innerText();
  expect(/Flanş/.test(bt) && /Ø120/.test(bt), 'merkez flanş ekseni: ' + bt);
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'face-hw'); await page.waitForTimeout(500);
  const h = await page.evaluate((n) => window.__app.parts.slice(n).filter((q) => q.hole).map((q) => [Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]), n0);
  const r = 40 / Math.SQRT2;
  const bek = [[r, r], [-r, r], [-r, -r], [r, -r]];
  expect(h.length === 4 && bek.every(([bx, bz]) => h.some(([hx, hz]) => Math.abs(hx - bx) < 0.05 && Math.abs(hz - bz) < 0.05)), '4 delik PCD 80, 45°: ' + JSON.stringify(h));
  // yan düzlem kroki: 40 × 30 dikdörtgen, kalınlık 12 → X boyunca 12, Z boyunca 40
  const k = await page.evaluate(() => {
    const A = window.__app, P = A.parts;
    P.push({ id: 900, type: 'sketch', op: 'add', mode: 'extrude', plane: 'right', h: 12, x: 200, y: 0, z: 0, rx: 0, ry: 0, rz: 0, pts: [[-20, 0], [20, 0], [20, 30], [-20, 30]] });
    A.refreshAll(true);
    const T = A.THREE, b = new T.Box3();
    const g = A.lastClean; const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x > 150) b.expandByPoint(new T.Vector3(x, pos.getY(i), pos.getZ(i))); }
    return [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z].map((v) => Math.round(v * 100) / 100);
  });
  expect(Math.abs(k[1] - k[0] - 12) < 0.01 && Math.abs(k[3] - k[2] - 30) < 0.01 && Math.abs(k[5] - k[4] - 40) < 0.01 && Math.abs((k[0] + k[1]) / 2 - 200) < 0.01, 'yan kroki kutusu: ' + JSON.stringify(k));
});

/* ---------- C-Tiras: montajda çakışanı tıraşla ---------- */
await T('Çakışanı tıraşla: kutuya giren dikme bulunur (derinlik 20 mm), kutudan dikmenin hacmi kesilir (72 000 mm³), dikme değişmez', 'C-Tiras', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const A = window.__app, P = A.parts; P.splice(0);
    P.push({ id: 501, type: 'box', op: 'add', w: 100, h: 20, l: 40, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Plaka' });
    P.push({ id: 502, type: 'box', op: 'add', w: 20, h: 60, l: 20, x: 40, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Dikme' });
    P.push({ id: 503, type: 'box', op: 'add', w: 20, h: 20, l: 20, x: -100, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Uzak' });
    A.refreshAll(true);
  });
  await page.waitForTimeout(500);
  const chip = page.locator('#chips .chip').filter({ hasText: 'Plaka' }).first(); await chip.click();
  await tab(page, 'part');
  await act(page, 'tr-bul'); await page.waitForTimeout(800);
  const tx = await body(page);
  expect(/Dikme · giriş derinliği/.test(tx) && !/Uzak · giriş/.test(tx), 'liste: ' + tx.slice(0, 400));
  await act(page, 'tr-kes-0'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const A = window.__app, P = A.parts, q = P.find((x) => /Plaka \(tıraşlandı\)/.test(x.name || ''));
    const d = P.find((x) => x.name === 'Dikme'), u = P.find((x) => x.name === 'Uzak');
    d.hidden = true; u.hidden = true; A.refreshAll(true);
    const pos = A.lastClean.attributes.position; let v = 0;
    for (let i = 0; i < pos.count; i += 3) { const a = [pos.getX(i), pos.getY(i), pos.getZ(i)], b = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)], c = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
      v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
    return { n: P.length, type: q && q.type, h: q && q.h, y: q && q.y, v: Math.round(v), dikme: d.type + ' ' + d.h };
  });
  expect(r.n === 3 && r.type === 'mesh' && Math.abs(r.h - 20) < 0.01 && Math.abs(r.y) < 0.01 && Math.abs(r.v - 72000) < 50 && r.dikme === 'box 60', 'tıraşlandı: ' + JSON.stringify(r));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- V-Disli: helis, konik, sonsuz vida, kremayer, zincir dişlisi ---------- */
await T('Dişli türleri: düz dişliyi helis / konik / sonsuz vida / kremayer / zincire çevir, eşlerini ekle (doğru mesafe ve yön), model çizilir', 'V-Disli', async (a) => {
  const { page } = a;
  // araç çubuğundaki Dişli düğmesi (menü kapalı olabilir: doğrudan tıklanır)
  const yeniDisli = async () => { await page.evaluate(() => { const A = window.__app; A.parts.splice(0); A.refreshAll(true); document.querySelector('[data-act="add-gear"]').click(); }); await page.waitForTimeout(400); await tab(page, 'dims'); };
  await yeniDisli();
  const sec = () => page.evaluate(() => { const P = window.__app.parts; const q = P[P.length - 1]; return { n: P.length, gt: q.gt, name: q.name, x: q.x, y: q.y, z: q.z, rx: q.rx, rz: q.rz, h: q.h, gbeta: q.gbeta, gm: q.gm, gz: q.gz }; });
  const cizildi = () => page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 1000);
  // helis
  await act(page, 'gt-helis'); await page.waitForTimeout(400);
  let r = await sec();
  expect(r.gt === 'helis' && /Helis dişli mₙ2 z20 β15° sağ/.test(r.name) && await cizildi(), 'helis: ' + JSON.stringify(r));
  expect(/Alın modülü mₜ 2,07/.test(await body(page)), 'helis bilgisi');
  await act(page, 'mc-gearpair'); await page.waitForTimeout(500);
  r = await sec();
  const aH = (2 / Math.cos(15 * Math.PI / 180)) * (20 + 40) / 2;
  expect(r.gbeta === -15 && Math.abs(r.x - aH) < 0.01, 'eş helis ters el, a = ' + aH.toFixed(3) + ': ' + JSON.stringify(r));
  // konik (yeni dişli)
  await yeniDisli();
  await act(page, 'gt-konik'); await page.waitForTimeout(400);
  expect(/Bölüm konisi açısı δ 45/.test(await body(page)), 'konik δ 45°');
  const g = await sec();
  await act(page, 'mc-gearpair'); await page.waitForTimeout(500);
  r = await sec();
  const R = 40 / (2 * Math.sin(Math.PI / 4)), tepe = R * Math.cos(Math.PI / 4);
  expect(r.rz === 90 && Math.abs(r.y - (g.y + tepe)) < 0.01 && Math.abs(r.x - (g.x + tepe)) < 0.01, 'eş konik 90°, ortak tepe: ' + JSON.stringify([g, r]));
  // sonsuz vida + çark
  await yeniDisli();
  await act(page, 'gt-vida'); await page.waitForTimeout(400);
  const w = await sec();
  expect(/Sonsuz vida m2 · 1 ağız/.test(w.name) && /adım açısı γ 5,71°/.test(await body(page)), 'vida: ' + JSON.stringify(w));
  await act(page, 'mc-gearpair'); await page.waitForTimeout(500);
  r = await sec();
  expect(r.gt === 'helis' && r.gz === 40 && r.rx === 90 && Math.abs(r.x - (w.x + (20 + 80) / 2)) < 0.01 && Math.abs(r.gbeta - 5.7106) < 0.001, 'çark: ' + JSON.stringify(r));
  // kremayer ve zincir
  await yeniDisli();
  await act(page, 'gt-kremayer'); await page.waitForTimeout(400);
  r = await sec();
  expect(/Kremayer m2 · 20 diş/.test(r.name) && Math.abs(r.h - 10) < 1e-9, 'kremayer: ' + JSON.stringify(r));
  await yeniDisli();
  await act(page, 'gt-zincir'); await page.waitForTimeout(400);
  await act(page, 'zn-12B'); await page.waitForTimeout(400);
  r = await sec();
  expect(/Zincir dişlisi 12B z20/.test(r.name) && Math.abs(r.h - 0.95 * 11.68) < 1e-3 && /Bölüm dairesi Ø121,78/.test(await body(page)), 'zincir: ' + JSON.stringify(r));
  expect(await cizildi(), 'model çizildi');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- C-Kaburga: iki dik yüz arasına üçgen takviye ---------- */
await T('Kaburga: tabana ve duvara dokun → köşede 40×40×5 üçgen kaburga (x = −70 noktasında eğik yüz y = 30, kalınlık z ±2,5); 3 adet 30 aralıkla', 'C-Kaburga', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const A = window.__app, P = A.parts; P.splice(0);
    P.push({ id: 601, type: 'box', op: 'add', w: 200, h: 10, l: 100, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Taban' });
    P.push({ id: 602, type: 'box', op: 'add', w: 10, h: 80, l: 100, x: -95, y: 0, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Duvar' });
    A.refreshAll(true);
  });
  await act(page, 'view-iso').catch(() => {}); await act(page, 'fit'); await page.waitForTimeout(400);
  await tab(page, 'face');
  let [x, y] = await scrOf(page, [20, 10, 0]); await page.mouse.click(x, y);
  await page.waitForTimeout(300);
  await act(page, 'fmode-kaburga');
  expect(/Şimdi buna dik duvara/.test(await body(page)), 'taban seçildi');
  [x, y] = await scrOf(page, [-90, 45, 0]); await page.mouse.click(x, y);
  await page.waitForTimeout(300);
  expect(/Taban ve duvar seçildi/.test(await body(page)), 'duvar seçildi');
  await act(page, 'kb-ekle'); await page.waitForTimeout(600);
  // yukarıdan aşağı ışın: kaburga üstünde (eğik yüz) çarpma yüksekliği
  const kut = () => page.evaluate(() => {
    const A = window.__app, T = A.THREE, rc = new T.Raycaster(), y = (x, z) => { rc.set(new T.Vector3(x, 500, z), new T.Vector3(0, -1, 0)); const h = rc.intersectObject(A.modelMesh, false); return h.length ? Math.round(h[0].point.y * 100) / 100 : null; };
    return [y(-70, 0), y(-70, 2.4), y(-70, 2.6), y(-70, -2.4), y(-45, 0), y(-70, 32.4), y(-70, -32.4), y(-70, 20)];
  });
  let k = await kut();
  // x = −70'te eğik yüz y = 30 (köşe (−90, 10), uçlar 40 mm); kalınlık z ±2,5; kaburga dışında taban y = 10
  const ok1 = Math.abs(k[0] - 30) < 0.4 && Math.abs(k[1] - 30) < 0.4 && k[2] === 10 && Math.abs(k[3] - 30) < 0.4 && k[4] === 10;
  expect(ok1, 'kaburga yüksekliği: ' + JSON.stringify(k));
  // üç kaburga, 30 aralık: z −32,5 … 32,5
  await act(page, 'undo');
  await page.waitForTimeout(400);
  await act(page, 'kb-sifir'); await page.waitForTimeout(300);
  [x, y] = await scrOf(page, [20, 10, 0]); await page.mouse.click(x, y); await page.waitForTimeout(300);
  [x, y] = await scrOf(page, [-90, 45, 0]); await page.mouse.click(x, y); await page.waitForTimeout(300);
  for (const [kk, v] of [['n', 3], ['s', 30]]) { const i = page.locator(`#tabbody input[data-kb="${kk}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); }
  await act(page, 'kb-ekle'); await page.waitForTimeout(600);
  const n = await page.evaluate(() => window.__app.parts.filter((q) => /^Kaburga/.test(q.name || '')).length);
  k = await kut();
  expect(n === 3 && Math.abs(k[0] - 30) < 0.4 && Math.abs(k[5] - 30) < 0.4 && Math.abs(k[6] - 30) < 0.4 && k[7] === 10, '3 kaburga (z 0, ±30): ' + n + ' ' + JSON.stringify(k));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- C-Boru: boru hattı — standart boru, bükme tablosu (LRA) ---------- */
await T('Boru hattı: EN 10255 DN25 seçilir (Ø33,7 × 3,2), 200 + 150 L hattında R50 bükme tablosu: düz 150, büküm 90°, son 100, açınım 328,5; CSV iner', 'C-Boru', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const A = window.__app, P = A.parts; P.splice(0);
    P.push({ id: 701, type: 'sweep', op: 'add', prof: 'circle', path: 'poly', d: 20, di: 0, br: 50, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, pts: [[0, 0, 0], [200, 0, 0], [200, 150, 0]], name: 'Hidrolik hat' });
    A.refreshAll(true);
  });
  await page.locator('#chips .chip').filter({ hasText: 'Hidrolik hat' }).first().click();
  await tab(page, 'dims');
  await page.selectOption('#tabbody select[data-boru]', '33.7,3.2');
  await page.waitForTimeout(500);
  const q = await page.evaluate(() => { const P = window.__app.parts; const q = P[P.length - 1]; return [q.prof, q.d, q.di]; });
  expect(q[0] === 'tube' && q[1] === 33.7 && Math.abs(q[2] - 27.3) < 1e-9, 'boru: ' + JSON.stringify(q));
  const tx = await body(page);
  expect(/1\. düz 150 · dönüş 0° · büküm 90° \(yay 78,5\)/.test(tx) && /Son düz 100/.test(tx) && /Açınım \(kesim\) boyu: 328,5 mm/.test(tx), 'tablo: ' + tx.slice(tx.indexOf('Bükme tablosu'), tx.indexOf('Bükme tablosu') + 300));
  const csv = await download(page, () => act(page, 'boru-csv'));
  expect(/1;150,0;0,0;90,0;78,5/.test(csv.text) && /;328,5/.test(csv.text), 'csv: ' + csv.text);
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- C-Delik: delik sihirbazı (ISO tablolarından kılavuz / kademeli delik) ---------- */
await T('Delik sihirbazı: M8 kılavuz kör delik (Ø6,8, 118° uç, diş bilgisi), B-Rep hacmi kesin; sil (yardımcılarla), M6 kademeli boydan boya', 'C-Delik', async ({ page }) => {
  await tab(page, 'face');
  // varsayılan kutu 80 × 40 × 60: üst yüze (y = 40) dokun
  const [x, y] = await scrOf(page, [10, 40, 5]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-hw');
  await page.selectOption('#tabbody select[data-hw="tur"]', 'klavuz');
  await page.selectOption('#tabbody select[data-hw="olcu"]', 'M8');
  await page.locator('#tabbody input[data-c="hwDer"]').fill('20'); await page.locator('#tabbody input[data-c="hwDer"]').dispatchEvent('change');
  const sum = await page.locator('#tabbody [data-hwsum]').textContent();
  expect(/M8 kılavuz/.test(sum) && /Matkap Ø6,8/.test(sum) && /M8-6H ↧ 16,25/.test(sum), 'özet: ' + sum);
  await act(page, 'face-hw');
  await page.waitForTimeout(400);
  const st = await page.evaluate(() => window.__app.parts.map((q) => ({ id: q.id, type: q.type, op: q.op, d: q.d, d2: q.d2, h: q.h, aux: !!q.aux, parent: q.parent, name: q.name || '', th: q.hole && q.hole.thread })));
  const main = st.find((q) => q.th);
  expect(st.length === 3 && main && main.type === 'cylinder' && main.op === 'sub' && main.d === 6.8 && Math.abs(main.h - 21) < 1e-9 && /M8 kılavuz/.test(main.name), 'gövde: ' + JSON.stringify(st));
  expect(main.th.boy === 16.25 && main.th.olcu === 'M8' && main.th.adim === 1.25, 'diş bilgisi: ' + JSON.stringify(main.th));
  const tip = st.find((q) => q.aux);
  expect(tip && tip.type === 'cone' && tip.parent === main.id && tip.d === 6.8 && tip.d2 === 0, 'uç konisi: ' + JSON.stringify(tip));
  // B-Rep hacmi: 80·40·60 − π·3,4²·20 − π·3,4²·(3,4 / tan 59°) / 3 = 191 248,9 mm³
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  const tx = (await body(page)).replace(/\s/g, '');
  expect(/Geçerlikatı/.test(tx) && /191[.,]25/.test(tx), 'B-Rep hacim 191,25 cm³: ' + tx.slice(0, 300));
  // delik taşınınca uç konisi de gelir (Konum sekmesi, X + 7)
  await page.locator('#chips .chip', { hasText: 'M8 kılavuz' }).first().click();
  await tab(page, 'pos');
  const x0 = await page.evaluate(() => window.__app.parts.map((q) => q.x));
  await page.locator('#tabbody input[data-k="x"]').fill(String(x0[1] + 7)); await page.locator('#tabbody input[data-k="x"]').dispatchEvent('change');
  await page.waitForTimeout(300);
  const x1 = await page.evaluate(() => window.__app.parts.map((q) => q.x));
  expect(Math.abs(x1[1] - x0[1] - 7) < 1e-6 && Math.abs(x1[2] - x0[2] - 7) < 1e-6, 'uç konisi delikle taşındı: ' + JSON.stringify([x0, x1]));
  // delik seçiliyken sil: uç konisi de gider
  await act(page, 'del'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__app.parts.map((q) => q.type));
  expect(after.length === 1 && after[0] === 'box', 'silinince yardımcı parçalar da gitti: ' + JSON.stringify(after));
  // M6 kademeli boydan boya
  await tab(page, 'face');
  const [x2, y2] = await scrOf(page, [-15, 40, -10]);
  await page.mouse.click(x2, y2);
  await page.waitForFunction(() => /Delik sihirbazı/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await page.selectOption('#tabbody select[data-hw="tur"]', 'kademe');
  await page.selectOption('#tabbody select[data-hw="olcu"]', 'M6');
  await act(page, 'hw-thru');
  await act(page, 'face-hw'); await page.waitForTimeout(400);
  const st2 = await page.evaluate(() => window.__app.parts.map((q) => ({ type: q.type, d: q.d, aux: !!q.aux })));
  expect(st2.length === 3 && st2[1].d === 6.6 && st2[2].d === 11.25 && st2[2].aux, 'kademeli: ' + JSON.stringify(st2));
  const hBoy = await page.evaluate(() => window.__app.parts[1].h);
  expect(hBoy > 40 && hBoy < 44, 'boydan boya delik kalınlık kadar (40 mm + 1 mm pay), modelin dışına taşmaz: ' + hBoy);
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  // 192 000 − π·3,3²·40 − π·(5,625² − 3,3²)·6 = 190 240,4 mm³
  const tx2 = (await body(page)).replace(/\s/g, '');
  expect(/Geçerlikatı/.test(tx2) && /190[.,]24/.test(tx2), 'kademeli hacim 190,24 cm³: ' + tx2.slice(0, 300));
}, { allowErr: [/OCCT/] });

/* ---------- C-Resim: teknik resimde diş / geçme yazısı, genel tolerans, pürüzlülük, parça listesi ---------- */
await T('Teknik resim: kılavuz deliğin diş yazısı, Ø10 H7 geçme, ISO 2768-f, Ra 1,6, parça listesi ve delik tablosu; ayarlar projede kalır', 'C-Resim', async ({ page }) => {
  // 1) delik sihirbazı: M8 kılavuz (varsayılan derinlik 12)
  await tab(page, 'face');
  let [x, y] = await scrOf(page, [20, 40, 10]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-hw');
  await page.selectOption('#tabbody select[data-hw="tur"]', 'klavuz'); await page.selectOption('#tabbody select[data-hw="olcu"]', 'M8');
  await act(page, 'face-hw'); await page.waitForTimeout(300);
  // 2) basit Ø10 delik + Ölçü sekmesinde H7
  await tab(page, 'face');
  [x, y] = await scrOf(page, [-20, 40, -10]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-basic');
  await page.locator('#tabbody input[data-c="fd"]').fill('10'); await page.locator('#tabbody input[data-c="fd"]').dispatchEvent('input');
  await page.locator('#tabbody input[data-c="depth"]').fill('15'); await page.locator('#tabbody input[data-c="depth"]').dispatchEvent('input');
  await act(page, 'face-hole'); await page.waitForTimeout(300);
  await tab(page, 'dims');
  await page.selectOption('#tabbody select[data-pfit]', 'H7');
  await waitText(page, '#tabbody', /Ø10 H7: \+0,015 \/ 0 mm/, 5000);
  // 3) ikinci parça (adlı) — parça listesi iki satır
  await page.evaluate(() => { const A = window.__app; A.parts[0].name = 'Gövde'; A.parts.push({ id: 900, type: 'cylinder', op: 'add', d: 20, h: 30, x: 0, y: 40, z: 0, rx: 0, ry: 0, rz: 0, r: 0, c: 0, name: 'Pim', mat: 'paslanmaz' }); A.refreshAll(true); });
  await page.waitForTimeout(300);
  // 4) Resim ayarları ve resim
  await tab(page, 'sheet');
  await page.selectOption('#tabbody select[data-dc="tol"]', 'f');
  await page.selectOption('#tabbody select[data-dc="ra"]', '1.6');
  await act(page, 'sheet-make');
  await page.waitForFunction(() => window.__app.sheetInfo && document.querySelector('#sheetov canvas'), null, { timeout: 30000 });
  const si = await page.evaluate(() => window.__app.sheetInfo);
  expect(!si.err, 'resim notları hatasız: ' + si.err);
  expect(si.tol === 'f' && si.ra === 1.6, 'tolerans / pürüzlülük: ' + JSON.stringify([si.tol, si.ra]));
  const lines = si.holes.flatMap((h) => h.lines);
  expect(lines.includes('M8-6H ↧8,25') && lines.includes('Ø6,8 ↧12'), 'diş yazısı: ' + JSON.stringify(lines));
  expect(lines.includes('Ø10 H7 (+0,015 / 0)'), 'geçme yazısı: ' + JSON.stringify(lines));
  expect(!lines.some((t) => /^Ø6,8$/.test(t)), 'uç konisi ayrı yazılmaz');
  expect(si.bom.length === 2 && si.bom[0].ad === 'Gövde' && si.bom[1].ad === 'Pim' && /Paslanmaz/.test(si.bom[1].malzeme), 'parça listesi: ' + JSON.stringify(si.bom));
  expect(si.delik.length === 2 && si.tables.length === 2, 'delik tablosu ve iki tablo çizildi: ' + JSON.stringify(si.tables));
  await page.locator('[data-sh="close"]').click();
  // 5) ayarlar projeyle saklanır: yeniden yükle
  await page.waitForTimeout(1500);
  await page.reload(); await page.waitForTimeout(2500);
  const dc = await page.evaluate(() => window.__app.drawCfg);
  expect(dc.tol === 'f' && dc.ra === 1.6 && dc.bom === true, 'yeniden yüklemede resim ayarları: ' + JSON.stringify(dc));
  const fit = await page.evaluate(() => (window.__app.parts.find((q) => q.fit) || {}).fit);
  expect(fit === 'H7', 'geçme toleransı parçada kaldı');
});

/* ---------- C-Kagit: sayfa boyutu, yön, PDF fiziksel ölçüsü, eski proje ---------- */
await T('Teknik resim: A3 dikey, gerçek PDF sayfa boyutu ve ayarların saklanması','C-Kagit',async ({page})=>{
  await tab(page,'sheet');
  expect(await page.locator('select[data-dc="kagit"]').inputValue()==='A4','eski projede A4');
  expect(await page.locator('select[data-dc="yon"]').inputValue()==='yatay','eski projede yatay');
  await page.selectOption('select[data-dc="kagit"]','A3');
  await page.selectOption('select[data-dc="yon"]','dikey');
  await act(page,'sheet-make');
  await page.waitForSelector('#sheetov canvas');
  const dims=await page.locator('#sheetov canvas').evaluate(c=>[c.width,c.height]);
  expect(dims[0]===1782&&dims[1]===2520,'A3 dikey tuval: '+dims);
  const pdf=await download(page,()=>page.locator('#sheetov [data-sh="pdf"]').click());
  const m=pdf.text.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  expect(!!m&&Math.abs(+m[1]*25.4/72-297)<1e-5&&Math.abs(+m[2]*25.4/72-420)<1e-5,'A3 fiziksel PDF ölçüsü');
  await page.locator('[data-sh="close"]').click();
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  const cfg=await page.evaluate(()=>window.__app.drawCfg);
  expect(cfg.kagit==='A3'&&cfg.yon==='dikey','kâğıt ayarları kayıtta korundu');
},{view:PHONE});

/* ---------- C-Antet: düzenlenebilir kimlik anteti ---------- */
await T('Teknik resim: antet şablonu, kimlik alanları, gerçek PDF ve kayıt','C-Antet',async ({page})=>{
  await tab(page,'sheet');
  expect(await page.locator('select[data-dc="antet"]').inputValue()==='temel','eski proje temel antet');
  await page.selectOption('select[data-dc="antet"]','kimlik');
  for(const [k,v] of [['cizimNo','CA-0123'],['revizyon','B07'],['cizen','Deniz K']]){
    const el=page.locator('[data-antet="'+k+'"]');await el.fill(v);await el.press('Tab');
  }
  await page.selectOption('select[data-dc="yon"]','dikey');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const info=await page.evaluate(()=>window.__app.sheetInfo.antet);
  expect(info.mode==='kimlik'&&info.cells.length===3&&info.cells.map(c=>c.value).join('|')==='CA-0123|B07|Deniz K','çizilen kimlik hücreleri');
  const pdf=await download(page,()=>page.locator('[data-sh="vector"]').click());
  expect(/<43412D30313233> Tj ET/.test(pdf.text)&&/<423037> Tj ET/.test(pdf.text)&&/<44656E697A204B> Tj ET/.test(pdf.text),'üç alan PDF metni olarak çıktı');
  await page.locator('[data-sh="close"]').click();
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);await tab(page,'sheet');
  expect(await page.locator('[data-antet="cizimNo"]').inputValue()==='CA-0123','antet kayıtta kaldı');
  await page.selectOption('select[data-dc="antet"]','temel');await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  expect(await page.evaluate(()=>window.__app.sheetInfo.antet.cells.length)===0,'temel antet kimlik satırı çizmez');
  await page.locator('[data-sh="close"]').click();
},{view:PHONE});

/* ---------- C-Pafta: bağımsız proje paftaları ---------- */
await T('Teknik resim: pafta ekle, farklı ayarlar, tek çok sayfalı PDF, kaydet ve sil','C-Pafta',async ({page})=>{
  await tab(page,'sheet');
  await page.selectOption('select[data-dc="kagit"]','A3');
  await act(page,'sheet-add');
  await page.selectOption('select[data-dc="kagit"]','A4');
  await page.selectOption('select[data-dc="yon"]','dikey');
  await page.selectOption('select[data-dc="sheetMode"]','cut');
  await page.selectOption('select[data-dc="cutAxis"]','z');
  await act(page,'sheet-page-0');
  expect(await page.locator('select[data-dc="kagit"]').inputValue()==='A3','ilk pafta bağımsız');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const before=await page.evaluate(()=>JSON.stringify({book:window.__app.drawBook,section:window.__app.section,info:window.__app.sheetInfo}));
  const pdf=(await download(page,()=>page.locator('[data-sh="vector-all"]').click())).text;
  expect(/\/Count 2\b/.test(pdf)&&!(/\/Subtype\s*\/Image/.test(pdf)),'iki gerçek vektör sayfa');
  const media=[...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  expect(media.length===2&&Math.abs(+media[0][1]*25.4/72-420)<1e-5&&Math.abs(+media[1][1]*25.4/72-210)<1e-5&&Math.abs(+media[1][2]*25.4/72-297)<1e-5,'bağımsız fiziksel boyutlar');
  expect(await page.evaluate(()=>JSON.stringify({book:window.__app.drawBook,section:window.__app.section,info:window.__app.sheetInfo}))===before,'dışa aktarım etkin durumu korudu');
  await page.locator('[data-sh="close"]').click();
  await act(page,'sheet-page-1');
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);await tab(page,'sheet');
  expect(await page.locator('select[data-dc="yon"]').inputValue()==='dikey'&&await page.locator('select[data-dc="sheetMode"]').inputValue()==='cut','etkin pafta kaydedildi');
  await act(page,'sheet-delete');
  expect(await page.evaluate(()=>window.__app.drawBook.pages.length)===1&&await page.locator('select[data-dc="kagit"]').inputValue()==='A3','silme diğer paftayı korudu');
  // yeni projeye önceki projenin paftaları taşınmaz
  await act(page,'sheet-add');
  await page.evaluate(()=>document.querySelector('[data-act="projects"]').click());await page.locator('[data-act="dlg-new"]').click();   // yeni arayüzde düğme menüde olabilir
  expect(await page.evaluate(()=>window.__app.drawBook.pages.length===1&&window.__app.drawCfg.kagit==='A4'&&window.__app.drawCfg.refs.length===0),'yeni proje temiz paftayla açılır');
},{view:PHONE});

/* ---------- C-Ref: modele bağlı referans ölçüleri ---------- */
await T('Teknik resim: nominal referans ölçüsü ekle, model boyutu değişince güncelle, kaydet ve sil','C-Ref',async ({page})=>{
  await tab(page,'sheet');
  await act(page,'dc-ref-add-w');
  await act(page,'sheet-make');
  await page.waitForSelector('#sheetov canvas');
  let refs=await page.evaluate(()=>window.__app.sheetInfo.refs);
  expect(refs.length===1&&refs[0].drawn&&refs[0].value===80&&refs[0].label==='(80)','başlangıç referansı: '+JSON.stringify(refs));
  await page.locator('[data-sh="close"]').click();
  await tab(page,'dims');await setK(page,'w',120);
  await tab(page,'sheet');await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  refs=await page.evaluate(()=>window.__app.sheetInfo.refs);
  expect(refs[0].drawn&&refs[0].value===120&&refs[0].label==='(120)','modelle güncellendi: '+JSON.stringify(refs));
  await page.locator('[data-sh="close"]').click();
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.refs.length)===1,'referans kayıtta kaldı');
  await tab(page,'sheet');await act(page,'dc-ref-del-0');
  expect(await page.evaluate(()=>window.__app.drawCfg.refs.length)===0,'referans silindi');
},{view:PHONE});

/* ---------- C-Kesit: üç eksen, kesit konumu/yönü ve pafta ---------- */
await T('Teknik resim: X/Y/Z kesit, konum ve bakış yönü, çizilen pafta, 3B görünüm korunur','C-Kesit',async ({page})=>{
  const initial=await page.evaluate(()=>({section:{...window.__app.section},size:window.__app.lastClean.boundingBox.max.clone().sub(window.__app.lastClean.boundingBox.min).toArray(),min:window.__app.lastClean.boundingBox.min.toArray()}));
  await tab(page,'sheet');
  for(const [i,axis] of ['x','y','z'].entries()){
    await page.selectOption('select[data-dc="cutAxis"]',axis);
    await page.selectOption('select[data-dc="cutDir"]',i===1?'minus':'plus');
    const input=page.locator('[data-cutpct]');await input.fill('25');await input.press('Tab');
    await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
    if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
    await page.waitForSelector('#sheetov canvas');
    const info=await page.evaluate(()=>window.__app.sheetInfo.cut);
    expect(info&&info.axis===axis&&info.flip===(i===1),'kesit ekseni/yönü '+JSON.stringify(info));
    expect(Math.abs(info.pos-(initial.min[i]+initial.size[i]*.25))<1e-6,'kesit konumu');
    const [w,h]=i===0?[initial.size[2],initial.size[1]]:i===1?[initial.size[0],initial.size[2]]:[initial.size[0],initial.size[1]];
    expect(Math.abs(info.w-w)<1e-6&&Math.abs(info.h-h)<1e-6,'kesit gerçek ölçüleri');
    const png=await page.locator('#sheetov canvas').evaluate(c=>c.toDataURL('image/png').length);
    expect(png>10000,'pafta çizildi');
    expect(await page.evaluate(s=>JSON.stringify(window.__app.section)===JSON.stringify(s),initial.section),'3B kesit durumu geri yüklendi');
    await page.locator('[data-sh="close"]').click();
  }
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.cutAxis==='z'&&window.__app.drawCfg.cutPct===25&&window.__app.drawCfg.cutDir==='plus'),'kesit ayarları kayıtta kaldı');
},{view:PHONE});

/* ---------- C-Egik: düşey eğik kesit ---------- */
await T('Teknik resim: 45 derece eğik düşey kesit, düzlem yönü ve kayıt','C-Egik',async ({page})=>{
  const initial=await page.evaluate(()=>({section:{...window.__app.section},bb:window.__app.lastClean.boundingBox.min.toArray(),max:window.__app.lastClean.boundingBox.max.toArray()}));
  await tab(page,'sheet');
  await page.selectOption('select[data-dc="cutAxis"]','oblique');
  await page.selectOption('select[data-dc="cutDir"]','minus');
  const angle=page.locator('[data-cutangle]');await angle.fill('45');await angle.press('Tab');
  const input=page.locator('[data-cutpct]');await input.fill('35');await input.press('Tab');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
  await page.waitForSelector('#sheetov canvas');
  const p=await page.evaluate(()=>window.__app.sheetInfo.cut),n=Math.SQRT1_2;
  expect(p&&p.axis==='oblique'&&p.angle===45&&p.flip,'eğik kesit '+JSON.stringify(p));
  expect(Math.abs(p.plane.normal[0]-n)<1e-8&&Math.abs(p.plane.normal[2]-n)<1e-8,'kesit düzlemi normali');
  const expected=n*(initial.bb[0]+initial.bb[2])+0.35*n*(initial.max[0]-initial.bb[0]+initial.max[2]-initial.bb[2]);
  expect(Math.abs(p.pos-expected)<1e-6&&Math.abs(p.plane.constant+expected)<1e-6,'kesit konumu');
  expect(p.marker.view==='top'&&Math.abs(p.marker.a[0]-p.marker.b[0])>1&&Math.abs(p.marker.a[1]-p.marker.b[1])>1,'eğik kesit izi');
  expect(await page.locator('#sheetov canvas').evaluate(c=>c.toDataURL('image/png').length)>10000,'pafta çizildi');
  expect(await page.evaluate(s=>JSON.stringify(window.__app.section)===JSON.stringify(s),initial.section),'3B kesit durumu korundu');
  await page.locator('[data-sh="close"]').click();await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.cutAxis==='oblique'&&window.__app.drawCfg.cutAngle===45&&window.__app.drawCfg.cutPct===35&&window.__app.drawCfg.cutDir==='minus'),'ayarlar kayıtta kaldı');
},{view:PHONE});

/* ---------- C-Kademe: iki düzlemli kademeli kesit ---------- */
await T('Teknik resim: iki düzlemli kademeli kesit, ters bakış ve proje kaydı','C-Kademe',async ({page})=>{
  const initial=await page.evaluate(()=>({section:{...window.__app.section},min:window.__app.lastClean.boundingBox.min.toArray(),max:window.__app.lastClean.boundingBox.max.toArray()}));
  await tab(page,'sheet');await page.selectOption('select[data-dc="cutAxis"]','step');
  for(const [sel,value] of [['[data-cutpct]','25'],['[data-cutpct2]','75'],['[data-cutsplit]','35']]){
    const input=page.locator(sel);await input.fill(value);await input.press('Tab');
  }
  for(const dir of ['plus','minus']){
    await page.selectOption('select[data-dc="cutDir"]',dir);
    await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
    if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
    await page.waitForSelector('#sheetov canvas');
    const p=await page.evaluate(()=>window.__app.sheetInfo.cut),flip=dir==='minus';
    expect(p&&p.axis==='step'&&p.flip===flip&&p.strips.length===2,'kademeli kesit '+JSON.stringify(p));
    const z0=initial.min[2],dz=initial.max[2]-z0;
    expect(Math.abs(p.pos-(z0+.25*dz))<1e-6&&Math.abs(p.pos2-(z0+.75*dz))<1e-6,'iki düzlem konumu');
    expect(Math.abs(p.strips[0].to-(flip?.65:.35))<1e-6&&p.strips[0].pos===(flip?p.pos2:p.pos),'şerit sırası ve sınırı');
    expect(p.marker.points.length===4&&p.marker.points[1][0]===p.marker.points[2][0],'kademeli kesit izi');
    expect(await page.locator('#sheetov canvas').evaluate(c=>c.toDataURL('image/png').length)>10000,'pafta çizildi');
    expect(await page.evaluate(s=>JSON.stringify(window.__app.section)===JSON.stringify(s),initial.section),'3B kesit durumu korundu');
    await page.locator('[data-sh="close"]').click();
  }
  await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.cutAxis==='step'&&window.__app.drawCfg.cutPct===25&&window.__app.drawCfg.cutPct2===75&&window.__app.drawCfg.cutSplit===35&&window.__app.drawCfg.cutDir==='minus'),'kademe ayarları kayıtta kaldı');
},{view:PHONE});

/* ---------- C-Detay: geometrik detay görünüşü ---------- */
await T('Teknik resim: dairesel geometrik detay, gerçek ölçek, kenar kırpma ve kayıt','C-Detay',async ({page})=>{
  await tab(page,'sheet');
  await page.selectOption('select[data-dc="kagit"]','A3');
  await page.selectOption('select[data-dc="detailView"]','front');
  for(const [key,value] of [['detailX','5'],['detailY','50'],['detailR','15']]){
    const input=page.locator('[data-detailnum="'+key+'"]');await input.fill(value);await input.press('Tab');
  }
  await page.selectOption('select[data-dc="detailFactor"]','2');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const p=await page.evaluate(()=>window.__app.sheetInfo.detail);
  expect(p&&p.view==='front'&&p.factor===2&&p.drawn,'detay çizildi '+JSON.stringify(p));
  expect(Math.abs(p.target.r-2*p.source.r)<1e-7,'büyütülmüş yarıçap');
  expect(p.visibleCount>0&&p.sample.length>0,'modelin kenar çizgileri var');
  for(const l of p.sample)for(let i=0;i<4;i+=2)
    expect(Math.hypot(l[i]-p.target.x,l[i+1]-p.target.y)<=p.target.r+1e-7,'daire içinde kenar');
  expect(await page.locator('#sheetov canvas').evaluate(c=>c.toDataURL('image/png').length)>10000,'pafta çizildi');
  await page.locator('[data-sh="mode"]').click();await page.waitForSelector('#sheetov canvas');
  expect(await page.evaluate(()=>window.__app.sheetInfo.detail===null),'kesitte detay kapalı');
  await page.locator('[data-sh="mode"]').click();await page.waitForSelector('#sheetov canvas');
  expect(await page.evaluate(()=>window.__app.sheetInfo.detail?.drawn===true),'detay geri geldi');
  await page.locator('[data-sh="close"]').click();await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.detailView==='front'&&window.__app.drawCfg.detailX===5&&window.__app.drawCfg.detailFactor===2),'detay proje kaydı');
},{view:PHONE});

/* ---------- C-Yardimci: açılı ortografik görünüş ---------- */
await T('Teknik resim: yardımcı dik izdüşüm, açılar, geometrik kenarlar ve kayıt','C-Yardimci',async ({page})=>{
  await tab(page,'sheet');await page.selectOption('select[data-dc="kagit"]','A3');
  await page.selectOption('select[data-dc="auxOn"]','on');
  for(const [key,value] of [['auxAz','45'],['auxEl','30']]){
    const input=page.locator('[data-auxnum="'+key+'"]');await input.fill(value);await input.press('Tab');
  }
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const p=await page.evaluate(()=>window.__app.sheetInfo.aux);
  expect(p&&p.drawn&&p.az===45&&p.el===30&&p.visibleCount>0,'yardımcı görünüş '+JSON.stringify(p));
  expect(Math.abs(p.dir[1]-.5)<1e-7&&Math.abs(p.dir[0]-Math.sqrt(3/8))<1e-7,'bakış normali');
  for(const l of p.sample)for(let i=0;i<4;i+=2)
    expect(l[i]>=p.box.x-0.2&&l[i]<=p.box.x+p.box.w+0.2&&l[i+1]>=p.box.y-0.2&&l[i+1]<=p.box.y+p.box.h+0.2,'kenar kutuda');
  expect(await page.locator('#sheetov canvas').evaluate(c=>c.toDataURL('image/png').length)>10000,'pafta çizildi');
  await page.locator('[data-sh="mode"]').click();await page.waitForSelector('#sheetov canvas');
  expect(await page.evaluate(()=>window.__app.sheetInfo.aux===null),'kesit öncelikli');
  await page.locator('[data-sh="mode"]').click();await page.waitForSelector('#sheetov canvas');
  expect(await page.evaluate(()=>window.__app.sheetInfo.aux?.drawn===true),'yardımcı görünüş geri geldi');
  await page.locator('[data-sh="close"]').click();await page.waitForTimeout(1500);await page.reload();await waitReady(page);
  expect(await page.evaluate(()=>window.__app.drawCfg.auxOn===true&&window.__app.drawCfg.auxAz===45&&window.__app.drawCfg.auxEl===30),'proje kaydı');
},{view:PHONE});

/* ---------- C-Vektor: görüntüsüz, gerçek pafta PDF ---------- */
await T('Teknik resim: gerçek vektör PDF, ölçü, geometrik kenarlar, detay/yardımcı ve raster kesit sınırı','C-Vektor',async ({page})=>{
  await tab(page,'sheet');await page.selectOption('select[data-dc="kagit"]','A3');
  await act(page,'dc-ref-add-w');
  const verify=(pdf)=>{
    const s=pdf.text,m=s.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    expect(s.startsWith('%PDF-1.4\n%CAD-vector'),'vektör PDF başlığı');
    expect(!!m&&Math.abs(+m[1]*25.4/72-420)<1e-5&&Math.abs(+m[2]*25.4/72-297)<1e-5,'A3 yatay fiziksel boyut');
    expect(!/\/Subtype\s*\/Image|\/XObject|\/DCTDecode/.test(s),'JPEG veya resim yok');
    expect(/\bBT \/F[12] /.test(s)&&/\bTm <3830> Tj ET/.test(s),'gerçek PDF yazısı ve 80 mm ölçü');
    expect(/<28383029> Tj ET/.test(s),'model bağlı (80) ölçüsü');
    expect((s.match(/ l\n/g)||[]).length>25&&/\nS\n/.test(s),'geometrik çizgiler');
    const xref=s.match(/startxref\n(\d+)\n%%EOF/);
    expect(!!xref&&s.slice(+xref[1],+xref[1]+4)==='xref','xref');
    return s;
  };
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const state=await page.evaluate(()=>JSON.stringify(window.__app.section));
  const p=verify(await download(page,()=>page.locator('[data-sh="vector"]').click()));
  expect(p.includes('DD7A6F6D657472696B')||p.includes('7F7A6F6D657472696B'),'izometrik vektör etiketi');
  expect(await page.evaluate(()=>JSON.stringify(window.__app.section))===state,'3B kesit durumu korundu');
  await page.locator('[data-sh="mode"]').click();await page.waitForSelector('#sheetov canvas');
  expect(await page.locator('[data-sh="vector"]').count()===0,'raster kesit vektör olarak sunulmaz');
  const raster=await download(page,()=>page.locator('[data-sh="pdf"]').click());
  expect(/\/Subtype \/Image/.test(raster.text),'kesit raster PDF korunuyor');
  await page.locator('[data-sh="close"]').click();await tab(page,'sheet');
  await page.selectOption('select[data-dc="detailView"]','front');
  for(const [key,value] of [['detailX','5'],['detailY','50'],['detailR','15']]){
    const el=page.locator('[data-detailnum="'+key+'"]');await el.fill(value);await el.press('Tab');
  }
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const detail=verify(await download(page,()=>page.locator('[data-sh="vector"]').click()));
  expect(/\nW n\n/.test(detail)&&/ c\n/.test(detail),'dairesel vektör detay');
  await page.locator('[data-sh="close"]').click();
  await page.selectOption('select[data-dc="detailView"]','off');await page.selectOption('select[data-dc="auxOn"]','on');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  const aux=verify(await download(page,()=>page.locator('[data-sh="vector"]').click()));
  expect(aux.includes('4320B720'),'yardımcı görünüş C etiketi');
  await page.locator('[data-sh="close"]').click();
},{view:PHONE});

/* ---------- C-VektorKesit: gerçek düzlem-ağ kesişimi ve vektör taraması ---------- */
await T('Teknik resim: eksen/eğik/kademeli kesit vektör PDF, gerçek tarama, raster korunur','C-VektorKesit',async ({page})=>{
  const initial=await page.evaluate(()=>JSON.stringify(window.__app.section));
  await tab(page,'sheet');await page.selectOption('select[data-dc="kagit"]','A3');
  for(const axis of ['z','oblique']){
    await page.selectOption('select[data-dc="cutAxis"]',axis);
    await page.selectOption('select[data-dc="cutDir"]',axis==='z'?'plus':'minus');
    const pct=page.locator('[data-cutpct]');await pct.fill('35');await pct.press('Tab');
    if(axis==='oblique'){const angle=page.locator('[data-cutangle]');await angle.fill('30');await angle.press('Tab');}
    await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
    if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
    await page.waitForSelector('#sheetov [data-sh="vector-section"]');
    const pdf=await download(page,()=>page.locator('[data-sh="vector-section"]').click()),s=pdf.text;
    expect(s.startsWith('%PDF-1.4\n%CAD-vector')&&!/\/Subtype\s*\/Image|\/XObject|\/DCTDecode/.test(s),'kesit PDF tamamen vektör');
    const media=s.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    expect(!!media&&Math.abs(+media[1]*25.4/72-420)<1e-5&&Math.abs(+media[2]*25.4/72-297)<1e-5,'fiziksel A3');
    expect(s.includes('412D41206B657369742079FC7A657969'),'A-A kesit yüzeyi etiketi');
    const hatch=s.match(/0\.333333 0\.333333 0\.333333 RG 1\.1 w [^\n]+\n([\s\S]*?)\nS\n/);
    expect(!!hatch&&(hatch[1].match(/ l\n?/g)||[]).length>=4,'gerçek tarama çizgileri');
    expect(/\nh\nS\n/.test(s),'kapalı kontur');
    const full=(await download(page,()=>page.locator('[data-sh="vector-section-full"]').click())).text;
    expect(full.startsWith('%PDF-1.4\n%CAD-vector')&&!/\/Subtype\s*\/Image|\/XObject/.test(full),'kesit görünüşü gerçek vektör');
    expect(full.includes('412D41206B6573697469'),'A-A kesiti etiketi');
    if(axis==='z'){
      const multi=(await download(page,()=>page.locator('[data-sh="vector-pair"]').click())).text;
      expect(/\/Count 2\b/.test(multi)&&(multi.match(/\/Type \/Page \/Parent /g)||[]).length===2,'iki gerçek PDF paftası');
      expect((multi.match(/\/MediaBox \[0 0 /g)||[]).length===2&&!/\/Subtype\s*\/Image|\/XObject/.test(multi),'iki vektör pafta');
      const ordinary=multi.indexOf('7A6F6D657472696B'),sectionLabel=multi.indexOf('412D41206B6573697469');
      expect(ordinary>=0&&sectionLabel>ordinary,'önce genel görünüş sonra kesit');
      expect(await page.evaluate(()=>JSON.stringify(window.__app.section))===initial,'çoklu pafta 3B durumunu korudu');
    }
    expect(/0\.333333 0\.333333 0\.333333 RG 1\.1 w [^\n]+\n[\s\S]*? l\n[\s\S]*?\nS\n/.test(full),'kesit görünüşü taraması');

    expect(await page.evaluate(()=>JSON.stringify(window.__app.section))===initial,'3B kesit durumu korundu');
    await page.locator('[data-sh="close"]').click();
  }
  await page.selectOption('select[data-dc="cutAxis"]','step');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
  expect(await page.locator('[data-sh="vector-section"]').count()===0,'tek düzlemli yüzey seçeneği kademede yok');
  for(const dir of ['minus','plus']){
    if(dir==='plus'){
      await page.locator('[data-sh="close"]').click();await page.selectOption('select[data-dc="cutDir"]','plus');
      await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
      if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
    }
    const full=(await download(page,()=>page.locator('[data-sh="vector-section-full"]').click())).text;
    expect(full.startsWith('%PDF-1.4\n%CAD-vector')&&!/\/Subtype\s*\/Image|\/XObject/.test(full),'kademeli kesit vektör '+dir);
    expect(/0\.333333 0\.333333 0\.333333 RG 1\.1 w [^\n]+\n[\s\S]*? l\n[\s\S]*?\nS\n/.test(full),'kademeli tarama');
    expect(await page.evaluate(()=>JSON.stringify(window.__app.section))===initial,'3B durum korundu');
  }
  const raster=await download(page,()=>page.locator('[data-sh="pdf"]').click());
  expect(/\/Subtype \/Image/.test(raster.text),'kademeli raster PDF korunur');
  await page.locator('[data-sh="close"]').click();
  // Test modeline kesilen kutunun arkasında, ondan daha büyük ve ayrık plaka ekle.
  await page.evaluate(()=>{
    const a=window.__app,P=a.parts;
    const base={...P[0],type:'box',op:'add',w:80,h:40,l:60,x:0,y:0,z:0,rx:0,ry:0,rz:0,r:0,c:0};
    P.splice(0,P.length,base,{...base,id:9001,w:120,h:60,l:20,z:-70});a.rebuild();
  });
  await page.waitForFunction(()=>window.__app.lastClean?.boundingBox?.min.z< -60);
  await page.selectOption('select[data-dc="cutAxis"]','z');
  const pct=page.locator('[data-cutpct]');await pct.fill('70');await pct.press('Tab');
  await act(page,'sheet-make');await page.waitForSelector('#sheetov canvas');
  if(!(await page.evaluate(()=>window.__app.sheetInfo.cut)))await page.locator('[data-sh="mode"]').click();
  const behind=(await download(page,()=>page.locator('[data-sh="vector-section-full"]').click())).text;
  expect(/0\.133333 0\.133333 0\.133333 RG 1\.6 w [^\n]+\n[\s\S]*? l\n[\s\S]*?\nS\n/.test(behind),'ayrık arka plakanın görünür kenarı PDF içine çizildi');
  await page.locator('[data-sh="close"]').click();
},{view:PHONE});

/* ---------- C-Standart: standart parça kütüphanesi (vida deliğe oturur, somun B-Rep hacmi, parça listesi) ---------- */
await T('Standart parça: M8 kademeli deliğe ISO 4762 M8×30 (eksene ortalanır, baş kademede), lokmayla silinir; ISO 4032 somun hacmi kesin (köşe pahlı); parça listesi', 'C-Standart', async ({ page }) => {
  await tab(page, 'face');
  let [x, y] = await scrOf(page, [20, 40, 10]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Basit delik/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-hw');
  await page.selectOption('#tabbody select[data-hw="tur"]', 'kademe'); await page.selectOption('#tabbody select[data-hw="olcu"]', 'M8');
  await act(page, 'hw-thru'); await act(page, 'face-hw'); await page.waitForTimeout(300);
  // deliğin 9 mm yanına (kademenin dışı, üst yüz) dokun: vida deliğin eksenine ortalanmalı
  await tab(page, 'face');
  [x, y] = await scrOf(page, [20, 40, 19]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Standart parça/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await act(page, 'fmode-lib');
  await page.selectOption('#tabbody select[data-spk="tur"]', 'vida'); await page.selectOption('#tabbody select[data-spk="olcu"]', 'M8'); await page.selectOption('#tabbody select[data-spk="boy"]', '30');
  expect(/ISO 4762 M8×30/.test(await page.locator('#tabbody [data-spsum]').textContent()), 'özet');
  await act(page, 'face-std'); await page.waitForTimeout(300);
  const st = await page.evaluate(() => window.__app.parts.map((q) => ({ id: q.id, type: q.type, op: q.op, name: q.name || '', x: q.x, y: q.y, z: q.z, aux: !!q.aux, parent: q.parent, std: q.std })));
  const sc = st.find((q) => q.std), sk = st.find((q) => q.aux && q.parent === (sc && sc.id));
  expect(sc && sc.type === 'sketch' && Math.abs(sc.x - 20) < 1e-6 && Math.abs(sc.z - 10) < 1e-6 && Math.abs(sc.y - 2) < 1e-6, 'vida eksende, baş kademe tabanında (taban y = 40 − 8 − 30): ' + JSON.stringify(sc));
  expect(sk && sk.op === 'sub' && Math.abs(sk.y - 36) < 1e-6, 'lokma başta (y = 32 + 8 − 4): ' + JSON.stringify(sk));
  const vth = await page.evaluate((id) => window.__app.parts.find((q) => q.id === id).threads, sc.id);
  expect(vth && vth.length === 1 && vth[0].yan === 'dis' && vth[0].boy === 28 && vth[0].P === 1.25, 'vida dişi b = 2·8 + 12: ' + JSON.stringify(vth));
  expect(/(deliğin eksenine ortalandı)/.test(await page.evaluate(() => document.querySelector('#toast').textContent)), 'ortalama bildirildi');
  // vida silinince lokması da gider
  await page.locator('#chips .chip', { hasText: 'ISO 4762 M8×30' }).first().click();
  await act(page, 'del'); await page.waitForTimeout(300);
  expect(!(await page.evaluate(() => window.__app.parts.some((q) => /ISO 4762/.test(q.name || '')))), 'vida ve lokma silindi');
  // delikleri de sil, kutunun üstüne M8 somun: B-Rep hacmi = kutu + (altıgen − 48 kenarlı delik) · 6,8
  await page.evaluate(() => { const A = window.__app; A.parts.splice(1); A.refreshAll(true); });
  await page.waitForTimeout(300);
  await tab(page, 'face');
  [x, y] = await scrOf(page, [-20, 40, -10]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Standart parça/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await page.selectOption('#tabbody select[data-spk="tur"]', 'somun'); await page.selectOption('#tabbody select[data-spk="olcu"]', 'M8');
  await act(page, 'face-std'); await page.waitForTimeout(300);
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  // 192 000 + ((√3/2)·13² − 24·4²·sin 7,5°)·6,8 − köşe pahları (30°, Ø 0,95·s'den; üst 6,164, alt yüzden 0,02 mm içeride 5,646 mm³) = 192 642,6 mm³
  const tx = (await body(page)).replace(/\s/g, '');
  expect(/Geçerlikatı/.test(tx) && /192[.,]64/.test(tx), 'somunlu hacim 192,64 cm³: ' + tx.slice(0, 300));
  // rulman ve parça listesi
  await tab(page, 'face');
  [x, y] = await scrOf(page, [20, 40, 10]);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => /Standart parça/.test(document.querySelector('#tabbody').textContent), null, { timeout: 10000 });
  await page.selectOption('#tabbody select[data-spk="tur"]', 'rulman'); await page.selectOption('#tabbody select[data-spk="olcu"]', '6204');
  await act(page, 'face-std'); await page.waitForTimeout(300);
  await tab(page, 'sheet'); await act(page, 'sheet-make');
  await page.waitForFunction(() => window.__app.sheetInfo && document.querySelector('#sheetov canvas'), null, { timeout: 30000 });
  const bom = await page.evaluate(() => window.__app.sheetInfo.bom.map((r) => [r.ad, r.olcu]));
  expect(JSON.stringify(bom) === JSON.stringify([['', '80 × 60 × 40'], ['ISO 4032 M8', 'M8 (s 13, m 6,8)'], ['Rulman 6204', '20 × 47 × 14 (sadeleştirilmiş)']]), 'parça listesi: ' + JSON.stringify(bom));
  await page.locator('[data-sh="close"]').click();
}, { allowErr: [/OCCT/] });

/* ---------- C-Dis: kozmetik diş (borunun yarısı dış, yarısı iç diş), helis çizgisi, ISO 6410 resim, kayıt ---------- */
await T('Kozmetik diş: boruya yarısına kadar M20×1,5 dış, kalanına M16×1,5 iç diş; 3B helis, resimde ISO 6410 çizgileri ve yazıları; yeniden yüklemede kalır', 'C-Dis', async ({ page }) => {
  await page.evaluate(() => { const A = window.__app; const p = A.parts[0]; Object.assign(p, { type: 'tube', d: 20, di: 14, h: 60, rz: 90, name: 'Boru' }); A.refreshAll(true); });
  await page.waitForTimeout(400);
  await tab(page, 'dims');
  const add = async (yan, olcu, adim, bas, boy) => {
    await page.selectOption('#tabbody select[data-thk="yan"]', yan); await page.selectOption('#tabbody select[data-thk="olcu"]', olcu); await page.selectOption('#tabbody select[data-thk="adim"]', adim);
    for (const [k, v] of [['thBas', bas], ['thBoy', boy]]) { await page.locator('#tabbody input[data-c="' + k + '"]').fill(v); await page.locator('#tabbody input[data-c="' + k + '"]').dispatchEvent('input'); }
    await act(page, 'th-add'); await page.waitForTimeout(300);
  };
  await add('dis', 'M20', '1.5', '0', '30');
  await add('ic', 'M16', '1.5', '30', '30');
  const th = await page.evaluate(() => window.__app.parts[0].threads);
  expect(th.length === 2 && th[0].yan === 'dis' && th[0].d === 20 && th[1].yan === 'ic' && th[1].bas === 30, 'dişler: ' + JSON.stringify(th));
  expect(/Dış M20×1,5 · 0 – 30 mm/.test(await body(page)) && /İç M16×1,5 · 30 – 60 mm/.test(await body(page)), 'panel listesi');
  // taşan diş reddedilir
  await add('dis', 'M20', '1.5', '40', '30');
  expect((await page.evaluate(() => window.__app.parts[0].threads.length)) === 2 && /dışına taşıyor/.test(await page.evaluate(() => document.querySelector('#toast').textContent)), 'taşan diş eklenmedi');
  // 3B: helis çizgisi var (M20×1,5, 30 mm → 20 tur, M16 20 tur → 2·20·24 = 960 parça)
  const nseg = await page.evaluate(() => { let n = 0; window.__app.THREE && document; const g = window.__app.modelMesh.parent; g.children.forEach((c) => { if (c.isLineSegments) n += c.geometry.attributes.position.count / 2; }); return n; });
  expect(nseg === 960, 'helis parça sayısı: ' + nseg);
  // resim
  await tab(page, 'sheet'); await act(page, 'sheet-make');
  await page.waitForFunction(() => window.__app.sheetInfo && document.querySelector('#sheetov canvas'), null, { timeout: 30000 });
  const si = await page.evaluate(() => window.__app.sheetInfo);
  expect(!si.thErr, 'diş çizimi hatasız: ' + si.thErr);
  const k = (v, kind, yan) => si.threads.some((x) => x.view === v && x.kind === kind && (!yan || x.yan === yan));
  expect(k('front', 'yan', 'dis') && k('front', 'yan', 'ic') && k('side', 'uc', 'dis') && k('side', 'uc', 'ic'), 'ISO 6410 çizgileri: ' + JSON.stringify(si.threads));
  const yz = si.threads.filter((x) => x.kind === 'yazi').map((x) => x.ad).sort();
  expect(JSON.stringify(yz) === '["M16×1,5","M20×1,5"]', 'diş yazıları birer kez: ' + JSON.stringify(yz));
  await page.locator('[data-sh="close"]').click();
  // sil + kayıt
  await tab(page, 'dims');
  await act(page, 'th-del-1'); await page.waitForTimeout(300);
  expect((await page.evaluate(() => window.__app.parts[0].threads.length)) === 1, 'iç diş silindi');
  await page.waitForTimeout(1500); await page.reload(); await page.waitForTimeout(2500);
  const th2 = await page.evaluate(() => window.__app.parts[0].threads);
  expect(th2 && th2.length === 1 && th2[0].olcu === 'M20', 'yeniden yüklemede diş kaldı: ' + JSON.stringify(th2));
});

/* ---------- C2. Tarama / ağ içe aktarma → CAD ---------- */
// STL metni: boru (Y ekseni, 64 kenar) ve eğik çatılı takoz (temel şekle oturmaz)
function stlText(tris) {
  let s = 'solid t\n';
  for (let i = 0; i < tris.length; i += 9) s += 'facet normal 0 0 0\nouter loop\n' + [0, 1, 2].map((k) => `vertex ${tris[i + k * 3]} ${tris[i + k * 3 + 1]} ${tris[i + k * 3 + 2]}\n`).join('') + 'endloop\nendfacet\n';
  return s + 'endsolid t\n';
}
function tubeTris(d, di, h, n = 64) {
  const R = d / 2, r = di / 2, o = [], p = (rr, a, y) => [rr * Math.cos(a), y, rr * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
    o.push(...p(R, a, 0), ...p(R, a, h), ...p(R, b, h), ...p(R, a, 0), ...p(R, b, h), ...p(R, b, 0));
    o.push(...p(r, a, 0), ...p(r, b, h), ...p(r, a, h), ...p(r, a, 0), ...p(r, b, 0), ...p(r, b, h));
    o.push(...p(r, a, h), ...p(R, b, h), ...p(R, a, h), ...p(r, a, h), ...p(r, b, h), ...p(R, b, h));
    o.push(...p(r, a, 0), ...p(R, a, 0), ...p(R, b, 0), ...p(r, a, 0), ...p(R, b, 0), ...p(r, b, 0));
  }
  return o;
}
function pyramidTris() {
  const P = [[-30, 0, -30], [30, 0, -30], [30, 0, 30], [-30, 0, 30], [5, 45, 8]];
  const o = []; for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]]) o.push(...P[a], ...P[b], ...P[c]);
  return o;
}
function wedgeTris() {
  const P = [[0, 0, 0], [60, 0, 0], [60, 10, 0], [0, 40, 0], [0, 0, 30], [60, 0, 30], [60, 10, 30], [0, 40, 30]];
  const o = []; for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) for (const i of [a, b, c, a, c, d]) o.push(...P[i]);
  return o;
}
// Ölçüm kontrolü: taramadan çıkan CAD → gerçek OCCT işçisinde sapma haritası + kapsama → bağımsız ölçülerle Precision Gate V1
await T('Tarama ölçüm kontrolü: boru taraması → OCCT sapma haritası ve kapsama → kanıtsız tarayıcıda "ölçülmüş sayılmaz", kalibrasyon belgeli 3 ölçüde "kanıt yeterli", toleranssız ölçüde "reddedildi"; eklenen parça kaynağını ve kararı taşır', 'C-Tarama-olcum', async ({ page }) => {
  await choose(page, () => act(page, 'scan-import'), tmp('boru-olcum.stl', stlText(tubeTris(50, 40, 100, 256))));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  await page.locator('#sc [data-a="fit"]').click();
  await waitText(page, '#sc-res', /Tanındı: Boru Ø50 \/ Ø40 × 100 mm/, 30000);
  await page.locator('#sc [data-a="olcum"]').click();
  await page.locator('#sc [data-ok="sapma"]').click();
  await waitText(page, '#ok-sapma', /Sapma \(mutlak\)|hesaplanamadı/, 180000);
  const sap = await page.locator('#ok-sapma').innerText();
  expect(/kesin OCCT/.test(sap), 'kesin OCCT hesabı: ' + sap.slice(0, 300));
  const enCok = Number((/en çok ([\d,]+) mm/.exec(sap) || [])[1]?.replace(',', '.'));
  expect(enCok >= 0 && enCok < 0.01, '256 kenarlı boru taraması uydurulan silindire 0,01 mm içinde: ' + enCok);
  const kap = Number((/Kapsama: %([\d,]+)/.exec(sap) || [])[1]?.replace(',', '.'));
  expect(kap > 95, 'kapsama %95 üstü: ' + kap);
  expect(await page.locator('#ok-isi').count() === 1, 'ısı haritası çizildi');
  // tarayıcı doğruluğu yalnız üretici beyanı: uydurulan ölçüler TAHMİNİ
  expect(/Tahmini[\s\S]*Gövde · dış çap/.test(await page.locator('#ok-ayrim').innerText()), 'belgesiz tarayıcıda ölçüler tahmini');
  const k = (n) => page.locator(`#sc [data-k="${n}"]`);
  const olcu = async (id, deger, tol = '0.05') => {
    await k('kpar').selectOption(id); await k('kolc').fill(String(deger)); await k('ktol').fill(tol);
    await k('kalet').fill('Mitutoyo dijital kumpas'); await k('ku').fill('0.02'); await k('kbelge').fill('KAL-2026-118');
    if (!(await k('kbag').isChecked())) await k('kbag').check();
    await page.locator('#sc [data-ok="ekle"]').click();
  };
  await olcu('p0.d', 50.01); await olcu('p0.di', 39.99); await olcu('p0.h', 100.0);
  await k('tdog').fill('0.01'); await k('ytol').fill('0.1');
  await page.locator('#sc [data-ok="degerlendir"]').click();
  let kr = await page.locator('#ok-karar').innerText();
  expect(/Ölçülmüş sayılmaz/.test(kr) && /tahmini durumda/.test(kr), 'kanıtsız tarayıcı: ' + kr.slice(0, 300));
  // tarayıcı doğruluğu kalibrasyon belgeli → türetilmiş; 3 ölçü kabul → kanıt yeterli
  await k('tday').selectOption('calibration'); await k('tbelge').fill('TR-3D-0042');
  await page.locator('#sc [data-ok="degerlendir"]').click();
  kr = await page.locator('#ok-karar').innerText();
  expect(/Kanıt yeterli/.test(kr), 'belgeli tarayıcı + 3 bağımsız ölçü: ' + kr.slice(0, 400));
  expect(/Üretim onayı: yok/.test(kr), 'üretim onayı verilmez');
  expect((await page.locator('#ok-tbl').innerText()).match(/kabul/g)?.length === 3, '3 kontrol kabul');
  expect(/Ölçülen \/ türetilen[\s\S]*Gövde · dış çap/.test(await page.locator('#ok-ayrim').innerText()), 'ölçüler türetilmiş listesinde');
  // rapor indirilir
  const d = await download(page, () => page.locator('#sc [data-ok="indir"]').click());
  const j = JSON.parse(d.text);
  expect(/olcum-raporu\.json$/.test(d.name) && j.karar.status === 'EVIDENCE_PASS' && j.karar.productionAuthorized === false && j.girdi.deviation.method === 'mesh+occt-exact', 'rapor: ' + d.name);
  // toleransın dışında bir ölçü → reddedildi
  await olcu('p0.d', 50.3); 
  await page.locator('#sc [data-ok="degerlendir"]').click();
  kr = await page.locator('#ok-karar').innerText();
  expect(/Reddedildi/.test(kr), 'tolerans dışı ölçü: ' + kr.slice(0, 300));
  await page.locator('#sc [data-ok="sil"]').last().click();
  await page.locator('#sc [data-ok="degerlendir"]').click();
  expect(/Kanıt yeterli/.test(await page.locator('#ok-karar').innerText()), 'hatalı ölçü silinince yine yeterli');
  // projeye ekle: parça kaynağı ve özet kayıtta; Ölçü sekmesinde görünür
  const c0 = await chips(page);
  await page.locator('#sc [data-a="addcad"]').click();
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c0, { timeout: 30000 });
  const p = await page.evaluate(() => window.__app.parts[window.__app.parts.length - 1]);
  expect(p.type === 'tube' && p.kaynak === 'tarama' && p.olcum && p.olcum.durum === 'EVIDENCE_PASS' && p.olcum.uretimIzni === false && p.olcum.sapma.maxMm < 0.01, 'parça özeti: ' + JSON.stringify(p.olcum));
  await tab(page, 'dims');
  expect(/Taramadan uyduruldu[\s\S]*kanıt: kanıt yeterli/.test(await body(page)), 'Ölçü sekmesinde kaynak satırı');
  await setK(page, 'd', 52);
  await page.waitForTimeout(400);
  expect(/ölçüler sonradan değiştirildi/.test(await body(page)), 'ölçü değişince kontrol geçersiz uyarısı: ' + JSON.stringify(await page.evaluate(() => window.__app.parts[window.__app.parts.length - 1].d)) + ' ' + (await body(page)).slice(0, 300));
});

// Kamera kalibrasyonu (OpenCV WASM işçisi) → profil → Telefon cetveli fotoğraftan ölçüde lens düzeltmesi
function pngGri(w, h, data) {
  const zlib = require('node:zlib');
  const satir = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) { satir[y * (w + 1)] = 0; data.copy(satir, y * (w + 1) + 1, y * w, (y + 1) * w); }
  const parca = (tur, veri) => { const b = Buffer.alloc(12 + veri.length); b.writeUInt32BE(veri.length, 0); b.write(tur, 4, 'latin1'); veri.copy(b, 8); b.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(tur, 'latin1'), veri])) >>> 0, 8 + veri.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parca('IHDR', ihdr), parca('IDAT', zlib.deflateSync(satir)), parca('IEND', Buffer.alloc(0))]);
}
await T('Kamera kalibrasyonu: 16 tahta fotoğrafı OpenCV işçisinde bulunur, kalibrasyon Python sonucuyla aynı fx, profil kaydedilir; aynı boyuttaki fotoğrafta "fotoğraftan ölçü" lens düzeltmesi kullanır', 'C-Kalibrasyon', async ({ page }) => {
  const zlib = require('node:zlib');
  const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/kalibrasyon-altin.json'), 'utf8'));
  const [W, H] = A.imageSize;
  const dosyalar = A.render.imagesZlibB64.map((b, i) => tmp(`kal-${String(i).padStart(2, '0')}.png`, pngGri(W, H, zlib.inflateSync(Buffer.from(b, 'base64')))));
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'kamera-kalibrasyon'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); });
  await page.waitForSelector('#kal');
  await page.locator('#kal [data-k="kare"]').fill('20');
  await page.locator('#kal [data-k="foto"]').setInputFiles(dosyalar);
  await waitText(page, '#kal-durum', /tahta bulunan: 16/, 180000);
  expect((await page.locator('#kal-liste').innerText()).match(/24 köşe/g)?.length === 16, 'her fotoğrafta 24 köşe');
  await page.locator('#kal [data-a="kalibre"]').click();
  await waitText(page, '#kal-sonuc', /elemeden|yapılamadı/, 120000);
  const sonuc = await page.locator('#kal-sonuc').innerText();
  expect(/✓ Kalibrasyon elemeden geçti/.test(sonuc), 'kalibrasyon: ' + sonuc.slice(0, 300));
  const fx = Number((/fx \/ fy\s+([\d.,]+)/.exec(sonuc) || [])[1]?.replace(/\./g, '').replace(',', '.'));
  expect(Math.abs(fx - A.render.python.cameraMatrix[0][0]) < 0.5, 'fx Python ile aynı: ' + fx + ' / ' + A.render.python.cameraMatrix[0][0]);
  await page.locator('#kal [data-k="ad"]').fill('Deneme kamerası');
  await page.locator('#kal [data-a="kaydet"]').click();
  expect(/Deneme kamerası[\s\S]*1280 × 960 px[\s\S]*kullanılıyor/.test(await page.locator('#kal-profiller').innerText()), 'profil listede');
  const kay = await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:kamera-profilleri')));
  expect(kay.length === 1 && kay[0].profil.screeningPassed && kay[0].profil.imageSize.join() === '1280,960', 'profil cihazda saklandı');
  await page.locator('#kal [data-a="kapat"]').click();
  // fotoğraftan ölçü: aynı boyutta fotoğraf → lens düzeltmesi; farklı boyut → düzeltme yok (açıkça yazılır)
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'cetvel'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); });
  await page.waitForSelector('#ctv');
  await page.locator('#ctv [data-v="foto"]').first().click();
  await page.locator('#ctv [data-v="uzunluk"]').click();
  expect(await page.locator('#ctv [data-a="kalib"]').count() === 1, 'cetvelde kalibrasyon düğmesi');
  const olc = async (dosya) => {
    await page.locator('#ctv-dosya').setInputFiles(dosya);
    await page.waitForSelector('#ctv-foto');
    const bb = await page.locator('#ctv-foto').boundingBox();
    for (const [fx2, fy2] of [[0.2, 0.5], [0.8, 0.5], [0.3, 0.3], [0.7, 0.7]]) { await page.mouse.click(bb.x + bb.width * fx2, bb.y + bb.height * fy2); await page.waitForTimeout(80); }
    return page.locator('#ctv-foto-o').innerText();
  };
  expect(/Lens bozulması düzeltildi: Deneme kamerası/.test(await olc(dosyalar[0])), 'aynı boyut: lens düzeltmesi');
  const kucuk = tmp('kal-kucuk.png', pngGri(640, 480, Buffer.alloc(640 * 480, 200)));
  expect(/Lens bozulması düzeltilmedi/.test(await olc(kucuk)), 'farklı boyut: düzeltme yok');
});

// SurfaceCraft (WASM işçisi) + OCCT: serbest yüzey bölgeleme → NURBS → kalınlık → parça; ikinci taramanın hizalanıp birleşmesi
const sfG = (x, z, cx, cz, s2, a) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / s2);
const sfYuzey = (x, z) => 20 + 0.002 * x * x + 0.001 * z * z + 3 * Math.sin(x / 15) + sfG(x, z, 12, 8, 60, 6) + sfG(x, z, -2, -12, 30, 4) + sfG(x, z, 5, 15, 15, -3) + (0.03 * x * z) / 10;
function sfYaprak(nx, nz, x0, x1, z0, z1, hareket = null) {
  const P = (i, j) => { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, q = [x, sfYuzey(x, z), z]; return hareket ? hareket(q) : q; };
  const o = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) o.push(...P(i, j), ...P(i, j + 1), ...P(i + 1, j), ...P(i + 1, j), ...P(i, j + 1), ...P(i + 1, j + 1));
  return o;
}
await T('Serbest yüzey (SurfaceCraft + OCCT): tarama bölgelere ayrılır, bölgelere NURBS uydurulur, kırpılır, 2 mm kalınlıkla geçerli katı parça eklenir; STEP iner', 'C-Serbest', async ({ page }) => {
  await choose(page, () => act(page, 'scan-import'), tmp('serbest.stl', stlText(sfYaprak(80, 50, -50, 50, -30, 30))));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  await page.locator('#sc [data-a="serbest"]').click();
  await page.locator('#sc [data-sf="bolgele"]').click();
  await page.waitForSelector('#sf-liste', { timeout: 180000 });
  const n = await page.locator('#sf-liste input[type="checkbox"]').count();
  expect(n >= 1, 'bölge yok');
  for (let i = 0; i < n; i++) await page.locator('#sf-liste input[type="checkbox"]').nth(i).check();
  await page.locator('#sc [data-sfk="tol"]').fill('0.1');
  await page.locator('#sc [data-sfk="kal"]').fill('2');
  await page.locator('#sc [data-sf="uydur"]').click();
  await waitText(page, '#sf-sonuc', /Yüzey tolerans|uydurulamadı/, 240000);
  const r = await page.locator('#sf-sonuc').innerText();
  expect(/Yüzey tolerans içinde/.test(r), 'sonuç: ' + r.slice(0, 400));
  expect(/bölge sınırına kırpıldı/.test(r) && /geçerli katı/.test(r), 'kırpma / katı: ' + r.slice(0, 400));
  const d = await download(page, () => page.locator('#sc [data-sf="step"]').click());
  expect(/serbest-yuzey\.step$/.test(d.name) && /ISO-10303-21/.test(d.text) && /B_SPLINE_SURFACE/.test(d.text), 'STEP: ' + d.name);
  const c0 = await chips(page);
  await page.locator('#sc [data-sf="ekle"]').click();
  await page.waitForFunction((k) => document.querySelectorAll('#chips .chip').length > k, c0, { timeout: 30000 });
  const p = await page.evaluate(() => window.__app.parts[window.__app.parts.length - 1]);
  expect(p.type === 'mesh' && p.bk && p.kaynak === 'tarama' && p.serbest && p.serbest.kalinlikMm === 2 && p.serbest.sapma.maxMm <= 0.1, 'parça: ' + JSON.stringify({ type: p.type, bk: !!p.bk, serbest: p.serbest }));
});

await T('Çoklu tarama: örtüşen ikinci tarama (döndürülmüş + kaydırılmış) SurfaceCraft ile "tek ve güvenilir konum"a oturur, birleştirilir', 'C-Serbest', async ({ page }) => {
  await choose(page, () => act(page, 'scan-import'), tmp('tarama-a.stl', stlText(sfYaprak(60, 50, -40, 20, -25, 25))));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  const ucgen0 = Number((/([\d.]+) üçgen/.exec(await page.locator('#sc-info').innerText()) || [])[1]?.replace(/\./g, ''));
  const a = 0.12, c = Math.cos(a), s2 = Math.sin(a);
  const B = tmp('tarama-b.stl', stlText(sfYaprak(60, 50, -10, 40, -25, 25, ([x, y, z]) => [c * x - s2 * y + 6, s2 * x + c * y - 4, z + 3])));
  await page.locator('#sc [data-a2="ekle"]').setInputFiles(B);
  await waitText(page, '#sc-coklu', /Hizalama:|eklenemedi/, 180000);
  const h = await page.locator('#sc-coklu').innerText();
  expect(/Tek ve güvenilir konum bulundu/.test(h), 'hizalama: ' + h.slice(0, 300));
  await page.locator('#sc [data-a="birlestir"]').click();
  await waitText(page, '#sc-info', /hizalanıp birleştirildi/, 60000);
  const ucgen1 = Number((/([\d.]+) üçgen/.exec(await page.locator('#sc-info').innerText()) || [])[1]?.replace(/\./g, ''));
  expect(ucgen1 > ucgen0 * 1.8, 'birleşik üçgen ' + ucgen0 + ' → ' + ucgen1);
});

await T('Hazır makine önceki modelin yanına eklenir, önceki kaybolmaz; büyük proje kapanıp açılınca geri gelir (depo), art arda Geri / İleri tek kurulum', 'C-HazirMakine', async ({ page }) => {
  const ac = async (k, sec) => { await act(page, 'guide'); await page.locator(`[data-ex="${k}"]`).click(); await page.locator(`[data-os="${sec}"]`).click(); await page.waitForFunction(() => !document.getElementById('kuruluyor'), null, { timeout: 120000 }); };
  const kutu = await page.evaluate(() => JSON.stringify(window.__app.parts[0]));
  await ac('konveyor', 'ekle');
  const n1 = await page.evaluate(() => window.__app.parts.length);
  expect(n1 > 100 && await page.evaluate(() => JSON.stringify(window.__app.parts[0])) === kutu, 'kutu yerinde, konveyör eklendi: ' + n1);
  await ac('paketleme', 'ekle');
  const d = await page.evaluate((n1) => { const P = window.__app.parts, ids = new Set(P.map((q) => q.id)); const x = (l) => l.filter((q) => q.op !== 'sub').map((q) => q.x); return { n: P.length, tek: ids.size === P.length, bag: P.every((q) => q.parent == null || ids.has(q.parent)), sol: Math.max(...x(P.slice(0, n1))), sag: Math.min(...x(P.slice(n1))) }; }, n1);
  expect(d.n > n1 + 600 && d.tek && d.bag && d.sag > d.sol, 'iki makine yan yana, kimlikler ayrı: ' + JSON.stringify(d));
  const r = await page.evaluate(async () => { const A = window.__app, r0 = A.rebuildCount; for (const a of ['undo', 'undo', 'redo', 'redo']) { const b = document.querySelector(`[data-act="${a}"]`); b.disabled = false; b.click(); } await new Promise((r) => setTimeout(r, 1500)); return { k: A.rebuildCount - r0, n: A.parts.length }; });
  expect(r.n === d.n && r.k <= 2, 'art arda 4 işlem en çok 2 kurulum: ' + JSON.stringify(r));
  await page.waitForFunction(() => { const o = JSON.parse(localStorage.getItem('cizim:auto') || '{}'); return o.idb === 'oto'; }, null, { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.reload(); await waitReady(page);
  await page.waitForFunction((n) => window.__app.parts.length === n, d.n, { timeout: 60000 });
  expect(await page.evaluate(() => localStorage.getItem('cizim:auto').length) < 2000, 'localStorage şişmedi');
});

await T('Delik yeri seçilir: Delik → yüzeye dokun → o yüze dik, boydan boya; kenardan uzaklık yazılır; Tamam', 'C-DelikYer', async ({ page }) => {
  await act(page, 'hole-round');
  await page.waitForSelector('#delikyer');
  const bx = await canvasBox(page);
  await page.evaluate(() => { const A = window.__app; A.camera.position.set(0, 400, 0.01); A.camera.lookAt(0, 0, 0); A.controls.target.set(0, 0, 0); A.controls.update(); });
  await page.waitForTimeout(400);
  await page.mouse.click(bx.x + bx.width / 2 + 25, bx.y + bx.height / 2 + 12);
  await page.waitForSelector('#delikyer input[data-dy="0"]');
  await page.locator('#delikyer input[data-dy="0"]').fill('15');
  await page.locator('#delikyer input[data-dy="1"]').fill('20');
  const p = await page.evaluate(() => { const q = window.__app.parts[1]; return { x: q.x, y: q.y, z: q.z, h: q.h, op: q.op }; });
  // kutu 80 × 60, merkezde: X −40 + 15 = −25, Z −30 + 20 = −10; 40 mm kalınlığı deler
  expect(Math.abs(p.x + 25) < 0.01 && Math.abs(p.z + 10) < 0.01 && p.h >= 41 && p.y < 0.01, 'konum: ' + JSON.stringify(p));
  await page.locator('#delikyer [data-act="dy-bitti"]').click();
  expect(await page.locator('#delikyer').count() === 0, 'pencere kapandı');
});

await T('Ağır modelde sürükleme: taşırken model yeniden kurulmaz, bırakınca bir kez kurulur ve parça yeni yerindedir; yakın kesme düzlemi modeli kesmez', 'C-AgirSurukle', async ({ page }) => {
  await act(page, 'guide'); await page.locator('[data-ex="paketleme"]').click(); await ornekAc(page);
  await page.waitForFunction(() => !document.getElementById('kuruluyor') && window.__app.parts.length > 600, null, { timeout: 120000 });
  await page.evaluate(() => { document.getElementById('tipcard')?.remove(); window.__app.settings.move = true; window.__app.settings.drag = 'wall'; });
  await page.waitForTimeout(800);
  const bul = () => page.evaluate(() => {
    const A = window.__app, T = A.THREE, r = document.querySelector('#view canvas').getBoundingClientRect(), rc = new T.Raycaster();
    for (let i = 0; i < 400; i++) { const u = 0.3 + 0.4 * ((i * 0.618) % 1), v = 0.35 + 0.35 * ((i * 0.382) % 1); rc.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), A.camera); if (rc.intersectObject(A.modelMesh, false).length) return { x: r.left + u * r.width, y: r.top + v * r.height }; }
    return null;
  });
  // ilk seçim paneli açıp tuvali kaydırabilir: nokta yerleşim oturunca yeniden bulunur
  let nokta = null;
  for (let i = 0; i < 2; i++) { nokta = await bul(); expect(nokta, 'model ekranda'); await page.mouse.click(nokta.x, nokta.y); await page.waitForTimeout(700); }
  const o = await page.evaluate(() => { const A = window.__app, p = A.parts.find((q) => q.id === A.sel); return { id: p.id, x: p.x, y: p.y, z: p.z, r: A.rebuildCount }; });
  await page.mouse.move(nokta.x, nokta.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(nokta.x + i * 5, nokta.y - i * 3);
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => { const A = window.__app; return { onz: A.surukOnz, r: A.rebuildCount }; });
  await page.mouse.up(); await page.waitForTimeout(600);
  const s = await page.evaluate((id) => { const A = window.__app, p = A.parts.find((q) => q.id === id); return { onz: A.surukOnz, r: A.rebuildCount, x: p.x, y: p.y, z: p.z }; }, o.id);
  expect(m.onz && m.r - o.r <= 1, 'taşırken en çok bir kurulum: ' + JSON.stringify([o, m]));
  expect(!s.onz && s.r === m.r + 1 && Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z) > 10, 'bırakınca kuruldu ve taşındı: ' + JSON.stringify(s));
});

await T('Ekran kartı bağlamı kaybolursa çalışma kaydedilir, görüntü kendiliğinden döner', 'C-Baglam', async ({ page }) => {
  await page.evaluate(() => { window.__k = document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__k.loseContext(); });
  await waitText(page, '#msg', /Görüntü yenileniyor/, 5000);
  const r0 = await page.evaluate(() => { const r = window.__app.rebuildCount; window.__k.restoreContext(); return r; });
  await page.waitForFunction((r) => window.__app.rebuildCount > r && !document.getElementById('msg').textContent, r0, { timeout: 15000 });
}, { allowErr: /context|WebGL/i });

await T('Parça tarama + malzeme analizi: menüde; web\'de "yalnız Android"; eklenti benzetimiyle çekim sonucu paylaşılır; mıknatıs + yoğunluk → çelik / alüminyum', 'C-CanliTarama', async ({ page }) => {
  const tikla = (a) => page.evaluate((a) => { const b = document.createElement('button'); b.dataset.act = a; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, a);
  expect(await page.locator('[data-act="parca-tarama"]').count() >= 1 && await page.locator('[data-act="malzeme-analizi"]').count() >= 1 && await page.locator('[data-act="lumen-tarama"]').count() >= 1, 'menü düğmeleri');
  await tikla('lumen-tarama');
  await page.waitForSelector('#ct');
  expect(/yalnız Çizim Atölyesi Android uygulamasında/.test(await page.locator('#ct').innerText()), 'LUMEN web açıklaması');
  await page.locator('#ct button', { hasText: 'Kapat' }).click();
  await tikla('parca-tarama');
  await page.waitForSelector('#ct');
  expect(/yalnız Çizim Atölyesi Android uygulamasında/.test(await page.locator('#ct').innerText()), 'web açıklaması');
  await page.locator('#ct button', { hasText: 'Kapat' }).click();
  await page.evaluate(() => {
    window.__paylasilan = null;
    window.__mobil = {
      arTarama: {
        fotoTara: async (o) => ({ zip: 'file:///cache/parca-tarama-x.zip', ad: 'parca-tarama-x.zip', adet: 57, boyut: 83886080, kare: o.kareMm }),
        lumenTara: async () => ({ zip: 'file:///cache/lumen-x.zip', ad: 'lumen-x.zip', adet: 140, boyut: 31457280, ozet: '12 ışıklı ölçüm (kapalı → açık → kapalı), 3 reddedilen, 140 kare' }),
        manyetik: async (o) => (o.taban == null ? { buyukluk: 44.2, sapma: 0.4, ornek: 90 } : { buyukluk: 70, sapma: 3, enBuyukFark: 61.5, ornek: 240 }),
      },
      dosyaPaylas: async (u, a) => { window.__paylasilan = [u, a]; },
    };
  });
  await tikla('parca-tarama');
  await page.waitForSelector('#ct [data-k="kare"]');
  await page.locator('#ct [data-k="kare"]').fill('20.05');
  await page.locator('#ct button', { hasText: 'Kamerayı aç' }).click();
  await waitText(page, '#ct', /57.*fotoğraf/, 10000);
  expect(/80 MB/.test(await page.locator('#ct').innerText()), 'boyut');
  await page.locator('#ct button', { hasText: 'Paylaş' }).click();
  expect(JSON.stringify(await page.evaluate(() => window.__paylasilan)) === JSON.stringify(['file:///cache/parca-tarama-x.zip', 'parca-tarama-x.zip']), 'paket paylaşıldı');
  await tikla('lumen-tarama');
  await page.locator('#ct button', { hasText: 'Optik ZIP çek' }).click();
  await waitText(page, '#ct', /12 ışıklı ölçüm/, 10000);
  await page.locator('#ct button', { hasText: 'Paylaş' }).click();
  expect((await page.evaluate(() => window.__paylasilan))[1] === 'lumen-x.zip', 'LUMEN paketi paylaşıldı');
  await tikla('malzeme-analizi');
  await page.waitForSelector('#ct [data-a="taban"]');
  await page.locator('#ct [data-a="taban"]').click();
  await waitText(page, '#ct [data-k="mk"]', /Taban: 44,2|Taban: 44\.2/, 10000);
  await page.locator('#ct [data-a="parca"]').click();
  await waitText(page, '#ct [data-k="mk"]', /Belirgin manyetik/, 10000);
  await page.locator('#ct [data-k="g"]').fill('78.5');
  await page.locator('#ct [data-k="v"]').fill('10');
  await waitText(page, '#ct [data-k="sonuc"]', /1\. Çelik/, 10000);
  await page.locator('#ct button', { hasText: 'Kapat' }).click();
  await page.evaluate(() => { delete window.__mobil; });
});

await T('Canlı 3B tarama: web sitesinde "yalnız Android uygulaması" açıklaması + dosyadan içe aktarma; Android eklentisinin döndürdüğü ARCore füzyon ağı (Java çekirdeği, sentetik küre) tarama penceresinde DOĞRULANMADI notuyla açılır', 'C-CanliTarama', async ({ page }) => {
  const tikla = () => page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'canli-tarama'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); });
  expect(await page.locator('[data-act="canli-tarama"]').count() >= 1, 'menüde "Canlı 3B tarama" düğmesi var');
  await tikla();
  await page.waitForSelector('#ct');
  expect(/yalnız Çizim Atölyesi Android uygulamasında/.test(await page.locator('#ct').innerText()), 'web açıklaması');
  expect(await page.locator('#ct button', { hasText: 'Dosyadan içe aktar' }).count() === 1, 'içe aktar düğmesi');
  await page.locator('#ct button', { hasText: 'Kapat' }).click();
  // Android eklentisi yerine: Java çekirdeğinin ürettiği gerçek füzyon ağı (sentetik derinlik kareleri, küre R 100 mm)
  const { spawnSync } = require('node:child_process');
  const JK = [ROOT, path.resolve(ROOT, '..')].find((k) => fs.existsSync(path.join(k, 'mobil/yerel/tarama')) && fs.existsSync(path.join(k, 'tests/java')));
  if (!JK || spawnSync('javac', ['-version']).status !== 0) { console.log('      (javac ya da Java kaynağı yok: eklenti benzetimi atlandı)'); return; }
  const sinif = fs.mkdtempSync(path.join(OUT, 'tmp_java'));
  const kaynak = fs.readdirSync(path.join(JK, 'mobil/yerel/tarama')).map((f) => path.join(JK, 'mobil/yerel/tarama', f));
  expect(spawnSync('javac', ['-encoding', 'UTF-8', '-d', sinif, ...kaynak, ...fs.readdirSync(path.join(JK, 'tests/java')).filter((f) => f.endsWith('.java')).map((f) => path.join(JK, 'tests/java', f))]).status === 0, 'javac');
  const ply = path.join(sinif, 'kure.ply');
  expect(spawnSync('java', ['-cp', sinif, 'com.cizimatolyesi.app.TaramaCekirdekTest', ply], { timeout: 240000 }).status === 0, 'Java çekirdek testleri');
  const rapor = { sozlesme: 'canli-tarama/1', cihaz: 'Benzetim', voksel_mm: 4, sure_sn: 30, kare_kaynasan: 36, kapsama_yon: 30, kapsama_toplam: 36, takip_kaybi: 0, ana_kare: 0, dogruluk: 'DOĞRULANMADI' };
  await page.evaluate(([b64, r]) => {
    window.__mobil = { arTarama: { durum: async () => ({ destek: true, arcore: 'SUPPORTED_INSTALLED' }), baslat: async () => ({ ply: b64, rapor: JSON.stringify(r) }) } };
  }, [fs.readFileSync(ply).toString('base64'), rapor]);
  await tikla();
  await page.waitForSelector('#ct');
  await page.locator('#ct button', { hasText: 'Kamerayı aç' }).click();
  await waitText(page, '#sc-info', /Boyut:/, 60000);
  const bilgi = await page.locator('#sc-info').innerText();
  expect(/canli-tarama\.ply/.test(bilgi) && /36 derinlik karesi kaynaştı/.test(bilgi) && /DOĞRULANMADI/.test(bilgi), 'bilgi: ' + bilgi);
  const boy = (/Boyut:\s*([\d,]+) × ([\d,]+) × ([\d,]+)/.exec(bilgi) || []).slice(1).map((x) => Number(x.replace(',', '.')));
  expect(boy.length === 3 && boy.every((v) => Math.abs(v - 200) < 4), 'küre çapı ≈ 200 mm: ' + boy.join(' × '));
  await page.evaluate(() => { delete window.__mobil; });
  await page.locator('#sc [data-a="close"]').click();
  fs.rmSync(sinif, { recursive: true, force: true });
});

await T('Tarama içe aktarma: STL borudan düzenlenebilir CAD (Boru Ø50/Ø40), eğik takoz kesit krokisi, serbest şekil ağ olarak, bozuk dosya açık hata', 'C-Tarama', async ({ page }) => {
  const c0 = await chips(page);
  await choose(page, () => act(page, 'scan-import'), tmp('boru.stl', stlText(tubeTris(50, 40, 100))));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  expect(/kapalı/.test(await page.locator('#sc-info').innerText()), 'ağ kapalı görünür');
  await page.locator('#sc [data-a="fit"]').click();
  await waitText(page, '#sc-res', /Tanındı|ğ olarak/i, 30000);
  const res = await page.locator('#sc-res').innerText();
  expect(/Tanındı: Boru Ø50 \/ Ø40 × 100 mm/.test(res), 'boru tanındı: ' + res.slice(0, 160));
  await page.locator('#sc [data-a="addcad"]').click();
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c0, { timeout: 30000 });
  const last = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { type: p.type, d: p.d, di: p.di, h: p.h }; });
  expect(last.type === 'tube' && Math.abs(last.d - 50) < 0.3 && Math.abs(last.di - 40) < 0.3 && Math.abs(last.h - 100) < 0.2, 'boru parçası düzenlenebilir: ' + JSON.stringify(last));
  expect(!(await page.locator('#sc').count()), 'pencere kapandı');
  // eğik yüzlü takoz: kesit krokisi (düzenlenebilir) olarak eklenir
  const cw = await chips(page);
  await choose(page, () => act(page, 'scan-import'), tmp('takoz.stl', stlText(wedgeTris())));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  await page.locator('#sc [data-a="fit"]').click();
  await waitText(page, '#sc-res', /Tanındı|ğ olarak/i, 30000);
  expect(/Kesit krokisi \(4 köşe\)/.test(await page.locator('#sc-res').innerText()), 'takoz kesit krokisi: ' + (await page.locator('#sc-res').innerText()).slice(0, 160));
  await page.locator('#sc [data-a="addcad"]').click();
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, cw, { timeout: 30000 });
  expect(await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return p.type === 'sketch' && p.mode === 'extrude' && p.pts.length === 4; }), 'kroki parçası eklendi');
  // serbest şekil (piramit): CAD üretilmez, ağ olarak eklenir
  const c1 = await chips(page);
  await choose(page, () => act(page, 'scan-import'), tmp('piramit.stl', stlText(pyramidTris())));
  await waitText(page, '#sc-info', /Boyut/, 30000);
  await page.locator('#sc [data-a="fit"]').click();
  await waitText(page, '#sc-res', /ğ olarak/i, 30000);
  expect(!(await page.locator('#sc-add').isVisible()), 'tanınmayan şekilde CAD düğmesi yok');
  await page.locator('#sc [data-a="mesh"]').click();
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length > n, c1, { timeout: 30000 });
  expect(await page.evaluate(() => window.__app.parts[window.__app.parts.length - 1].type) === 'mesh', 'ağ parçası eklendi');
  // bozuk dosya
  const c2 = await chips(page);
  await choose(page, () => act(page, 'scan-import'), tmp('bozuk.stl', 'merhaba dünya'));
  await waitText(page, '#sc-info', /Desteklenmeyen|okunamadı/, 30000);
  await page.locator('#sc [data-a="close"]').click();
  expect(await chips(page) === c2, 'bozuk dosya parça eklemedi');
});

await T('Çoklu görünüş fotoğraflarından tahmini model: dört görünüş zorunlu; girişsiz sunucu isteği yok; girişte ölçülü tahmini parçalar eklenir', 'C-Foto', async (a) => {
  const { page } = a;
  const png = path.join(ROOT, 'tanitim/img/cad.jpg');
  let calls = 0, body = null;
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/foto-model-multiview', async (r) => {
    calls++; body = JSON.parse(r.request().postData() || '{}');
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, result: { kind: 'torna', confidence: 'medium', view: 'çoklu', notes: 'Delikli burç', parts: [{ type: 'cylinder', op: 'add', axis: 'y', d: 40, h: 60, x: 0, y: 0, z: 0 }, { type: 'cylinder', op: 'sub', axis: 'y', d: 20, h: 64, x: 0, y: -2, z: 0 }] } }) });
  });
  // Yeni çoklu görünüş ekranında her görünüş kendi dosya alanına yüklenir.
  await act(page, 'photo-model');
  await page.waitForSelector('#mv-slots [data-view="front"]');
  const views = ['front', 'top', 'side', 'perspective'];
  for (const view of views) await page.locator('#mv-slots [data-view="' + view + '"]').setInputFiles(png);
  await page.locator('#mv-known').fill('90');
  await page.locator('#mv-axis').selectOption('x');
  // Oturum yokken analiz giriş mesajı verir, sunucuya gitmez.
  await page.locator('#mv-result').evaluate(el => { el.style.display = 'none'; });
  await page.locator('#mv-slots [data-view="front"]').evaluate(el => el.dispatchEvent(new Event('change', { bubbles: true })));
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  await page.locator('#mv-slots [data-view="front"]').evaluate(el => el.dispatchEvent(new Event('change', { bubbles: true })));
  await page.locator('#sc [data-a="analyze"]').click();
  await waitText(page, '#mv-result', /önce Google ile giriş yap/i, 30000);
  expect(calls === 0, 'girişsiz istek gitmedi');
  // Sahte oturumla çoklu görünüş analizi.
  await page.evaluate(() => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })));
  await page.locator('#sc [data-a="analyze"]').click();
  await waitText(page, '#mv-result', /Çoklu görünüş analizi tamamlandı/i, 30000);
  expect(calls === 1 && Array.isArray(body.images) && body.images.length === 4 && body.images.every(x => /^data:image\/jpeg;base64,/.test(x.image)) && body.known.mm === 90 && body.known.axis === 'x', 'istek: dört küçültülmüş JPEG + bilinen X ölçüsü');
  expect(JSON.stringify(body.images.map((x) => x.view)) === JSON.stringify(views), 'görünüş etiketleri sırayla: ' + body.images.map((x) => x.view).join(','));
  const c0 = await chips(page);
  await page.locator('#sc [data-a="add"]').click();
  await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length >= n + 2, c0, { timeout: 30000 });
  const ps = await page.evaluate(() => window.__app.parts.slice(-2).map((p) => ({ type: p.type, op: p.op, d: p.d, h: p.h, name: p.name })));
  // Referans "X genişliği = 90 mm": sahte yanıttaki gövdenin X genişliği Ø40 → ölçek 90/40 = 2,25.
  // Ø40×60 gövde → Ø90×135; Ø20×64 delik → Ø45×144 (oranlar korunur, ölçek en uzun boya değil seçilen eksene göredir).
  expect(ps[0].type === 'cylinder' && ps[0].op === 'add' && Math.abs(ps[0].d - 90) < 0.1 && Math.abs(ps[0].h - 135) < 0.1, 'X referansına göre ölçeklenmiş tahmini katı parça: ' + JSON.stringify(ps));
  expect(ps[1].op === 'sub' && Math.abs(ps[1].d - 45) < 0.1 && Math.abs(ps[1].h - 144) < 0.1, 'delik aynı ölçekle büyüdü: ' + JSON.stringify(ps[1]));
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/foto-model-multiview')));
});

await T('Fotoğraftan parça tanıma: rulman 6204 tanınır (ad, standart, ne işe yarar, ölçülecekler, satın alınır), kütüphaneden gerçek rulman eklenir', 'C-FotoKimlik', async (a) => {
  const { page } = a;
  const png = path.join(ROOT, 'tanitim/img/cad.jpg');
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/foto-model-multiview', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, result: { kind: 'torna', confidence: 'medium', view: 'çoklu', notes: '', parts: [{ type: 'tube', op: 'add', axis: 'y', d: 47, di: 20, h: 14, x: 0, y: 0, z: 0 }],
      identity: { family: 'rulman_sabit', name: 'Sabit bilyalı rulman, iki tarafı kapaklı', designation: '6204-2RS', standard: 'ISO 15 / DIN 625', confidence: 'high', params: { d: 20, D: 47, B: 14 }, alternatives: ['rulman_egik'], why: 'İç ve dış bilezik, lastik kapak, üzerinde 6204 yazısı', buy: true } } }) });
  });
  await page.evaluate(() => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })));
  await act(page, 'photo-model');
  await page.waitForSelector('#mv-slots [data-view="front"]');
  for (const view of ['front', 'top', 'side', 'perspective']) await page.locator('#mv-slots [data-view="' + view + '"]').setInputFiles(png);
  await page.locator('#sc [data-a="analyze"]').click();
  await page.waitForSelector('#mv-kimlik', { timeout: 30000 });
  const k = await page.locator('#mv-kimlik').innerText();
  expect(/Sabit bilyalı rulman/.test(k) && /6204-2RS/.test(k) && /ISO 15/.test(k) && /güven: yüksek/.test(k) && /Kesin tanımak için ölç/.test(k) && /satın alınan standart parça/.test(k) && /Eğik bilyalı rulman/.test(k), 'kimlik kartı: ' + k);
  expect(/Kütüphaneden ekle: Rulman 6204 \(20 × 47 × 14\)/.test(k), 'kütüphane karşılığı: ' + k);
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await page.locator('#mv-kimlik [data-a="std"]').click();
  await page.waitForFunction((n) => window.__app.parts.length > n, n0, { timeout: 15000 });
  const p = await page.evaluate(() => { const q = window.__app.parts[window.__app.parts.length - 1]; return { type: q.type, d: q.d, di: q.di, h: q.h, std: q.std, y: q.y }; });
  expect(p.type === 'tube' && p.d === 47 && p.di === 20 && p.h === 14 && p.std && p.std.olcu === '6204' && p.y === 0, 'rulman eklendi: ' + JSON.stringify(p));
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/foto-model-multiview')));
});

await T('Kırık parça: "kırık" işareti sunucuya gider, kırık / tamamlama kartı çıkar; kumpas ölçüleri girilince dişli m2 standarda oturur, delik birebir, CAD\'e eklenen dişli modülü 2', 'C-FotoKirik', async (a) => {
  const { page } = a;
  const png = path.join(ROOT, 'tanitim/img/cad.jpg');
  let istek = null;
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/foto-model-multiview', async (r) => {
    istek = JSON.parse(r.request().postData() || '{}');
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, result: { kind: 'torna', confidence: 'medium', view: 'çoklu', notes: '',
      parts: [{ type: 'gear', op: 'add', axis: 'y', teeth: 30, d: 69.1, h: 21.6, x: 0, y: 0, z: 0 }, { type: 'cylinder', op: 'sub', axis: 'y', d: 21.6, h: 25.9, x: 0, y: -2.16, z: 0 }],
      repair: { damaged: true, damage: 'Üç diş kökünden kırık', completed: 'Sağlam dişlerin aralığından 30 dişin tamamı çizildi', symmetry: 'gear', count: 30, measure: [
        { part: 0, field: 'd', label: 'Dış çap: sağlam iki dişin tepesinden', est: 69.1 }, { part: 1, field: 'd', label: 'Göbek deliği çapı', est: 21.6 },
        { part: 0, field: 'h', label: 'Diş genişliği', est: 21.6 }, { part: 0, field: 'teeth', label: 'Diş sayısı', est: 30 }] } } }) });
  });
  await page.evaluate(() => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })));
  await act(page, 'photo-model');
  await page.waitForSelector('#mv-slots [data-view="front"]');
  for (const view of ['front', 'top', 'side', 'perspective']) await page.locator('#mv-slots [data-view="' + view + '"]').setInputFiles(png);
  await page.locator('#mv-kirik').check();
  await page.locator('#sc [data-a="analyze"]').click();
  await page.waitForSelector('#mv-onarim', { timeout: 30000 });
  expect(istek && istek.kirik === true, 'kırık işareti gitti');
  const k = await page.locator('#mv-onarim').innerText();
  expect(/Kırık \/ eksik parça tamamlandı/.test(k) && /Üç diş kökünden kırık/.test(k) && /30 dişin tamamı/.test(k) && /30 tekrar/.test(k) && /Göbek deliği çapı/.test(k), 'kart: ' + k);
  await page.fill('[data-olc="0"]', '63,7');
  await page.fill('[data-olc="1"]', '20');
  await page.fill('[data-olc="2"]', '20');
  await page.fill('[data-olc="3"]', '30');
  await page.locator('#mv-onarim [data-a="oturt"]').click();
  await waitText(page, '#mv-olc-sonuc', /Bütün kritik ölçüler kesin/, 10000);
  const s = await page.locator('#mv-olc-sonuc').innerText();
  expect(/modül 2, dış çap 64 mm/.test(s) && /ölçülen 63,7/.test(s) && /Yeni sınır: 64 × 20 × 64 mm/.test(s), 'oturtma sonucu: ' + s);
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await page.locator('#sc [data-a="add"]').click();
  await page.waitForFunction((n) => window.__app.parts.length > n, n0, { timeout: 15000 });
  const g = await page.evaluate((n) => { const yeni = window.__app.parts.slice(n); const d = yeni.find((q) => q.gear); const h = yeni.find((q) => q.op === 'sub'); return { gm: d && d.gm, gz: d && d.gz, hd: h && h.d }; }, n0);
  expect(g.gm === 2 && g.gz === 30 && g.hd === 20, 'CAD dişli m2 z30, delik Ø20: ' + JSON.stringify(g));
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/foto-model-multiview')));
});

await T('Sunum görünümü: açık zemin, yansıma, gölge, koyu kenar çizgisi; renksiz parça malzemesinin (alüminyum) metal görünüşü, renkli parça boyalı; kapatınca eski görünüm', 'V-Sunum', async (a) => {
  const { page } = a;
  if (!(await page.evaluate(() => window.__app.parts.length))) await act(page, 'add-box');
  await page.evaluate(() => { const p = window.__app.parts[0]; delete p.color; p.mat = 'aluminyum'; window.__app.rebuild(); });
  const once = await page.evaluate(() => window.__app.sunum);
  expect(!once.on && !once.shadow && !once.grid && !once.izgara && once.arka === 'acik' && once.bgTex && once.edge === '1f2933', 'başta çizim görünümü (açık arka plan, düz zemin, gölgesiz): ' + JSON.stringify(once));
  await act(page, 'tab-view'); await page.waitForTimeout(400);
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(800);
  const s = await page.evaluate(() => window.__app.sunum);
  expect(s.on && s.shadow && s.env && s.bgTex && !s.grid && s.zemin && s.cast && s.edge === '1f2933', 'sunum açık: ' + JSON.stringify(s));
  expect(s.mats[0] === 'MeshStandardMaterial:c8ced5:0.88', 'alüminyum metal: ' + s.mats[0]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:settings')).gorunum === 'sunum'), 'ayar kaydedildi');
  await page.evaluate(() => { window.__app.parts[0].color = '#ef4444'; window.__app.rebuild(); });
  { const mm = (await page.evaluate(() => window.__app.sunum)).mats; expect(mm[0] === 'MeshPhysicalMaterial:ef4444:0.25', 'renkli parça boyalı: ' + mm.join(',') + ' / ' + await page.evaluate(() => document.getElementById('msg').textContent + ' n=' + window.__app.parts.length)); }
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(600);
  const k = await page.evaluate(() => window.__app.sunum);
  expect(!k.on && !k.shadow && !k.env && k.bgTex && !k.grid && !k.zemin && k.edge === '1f2933', 'kapandı: ' + JSON.stringify(k));
  // arka plan: koyu seçilince eski koyu görünüm (düz renk, açık kenar çizgisi); ayar kaydedilir; yeniden açılışta korunur
  await page.locator('#tabbody [data-act="arka"]').click(); await page.waitForTimeout(500);
  const d = await page.evaluate(() => window.__app.sunum);
  expect(d.arka === 'koyu' && !d.bgTex && !d.grid && d.edge === 'f1f5f9' && !d.on, 'koyu arka plan: ' + JSON.stringify(d));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:settings')).arka === 'koyu'), 'arka plan ayarı kaydedildi');
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(600);
  expect((await page.evaluate(() => window.__app.sunum)).bgTex, 'sunumda arka plan her zaman açık');
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(500);
  await page.locator('#tabbody [data-act="arka"]').click(); await page.waitForTimeout(500);
  const f = await page.evaluate(() => window.__app.sunum);
  expect(f.arka === 'acik' && f.bgTex && f.edge === '1f2933', 'açık arka plana dönüş: ' + JSON.stringify(f));
  // düz zemin: ızgara kapalı; modelin altında temas gölgesi ve yansıma; düğmelerle ızgara açılır, yansıma kapanır; sunumda gerçek gölge var, temas gölgesi yok
  await page.waitForTimeout(500);
  const z0 = await page.evaluate(() => window.__app.sunum);
  expect(!z0.grid && z0.yans && z0.golge, 'düz zemin: ızgara yok, yansıma ve temas gölgesi var: ' + JSON.stringify(z0));
  await page.locator('#tabbody [data-act="izgara"]').click(); await page.waitForTimeout(300);
  await page.locator('#tabbody [data-act="yansima"]').click(); await page.waitForTimeout(400);
  const z1 = await page.evaluate(() => window.__app.sunum);
  expect(z1.grid && z1.izgara && !z1.yans && z1.golge, 'ızgara açıldı, yansıma kapandı: ' + JSON.stringify(z1));
  expect(await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('cizim:settings')); return o.izgara === true && o.yansima === false; }), 'zemin ayarları kaydedildi');
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(600);
  const z2 = await page.evaluate(() => window.__app.sunum);
  expect(!z2.grid && z2.zemin && !z2.golge, 'sunumda ızgara yok, gerçek gölge var, temas gölgesi yok: ' + JSON.stringify(z2));
  await page.locator('#tabbody [data-act="sunum"]').click(); await page.waitForTimeout(500);
  await page.locator('#tabbody [data-act="izgara"]').click(); await page.locator('#tabbody [data-act="yansima"]').click(); await page.waitForTimeout(400);
  const z3 = await page.evaluate(() => window.__app.sunum);
  expect(!z3.grid && z3.yans, 'düz zemine dönüş: ' + JSON.stringify(z3));
});

await T('Makine elemanları: kütüphaneden UCP205 ve IEC 80M B3 motor eklenir; ölçü kartı (H = 36,5, mil Ø19 × 40), alt parçalar ana parçaya sabit bağlı, ağ modeli çizilir, kayıttan geri gelir', 'V-Eleman', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'elemanlar');
  await page.waitForSelector('#elm');
  await page.locator('#elm [data-a="tur"][data-v="ucp"]').click();
  await page.selectOption('#elm-olcu', '205');
  expect(/Eksen yüksekliği H\s*36\.5/.test(await page.locator('#elm table').innerText()), 'UCP205 kartı');
  await page.locator('#elm [data-a="ekle"]').click();
  await page.waitForTimeout(800);
  await page.locator('#elm [data-a="tur"][data-v="motor"]').click();
  await page.selectOption('#elm-olcu', '80M');
  await page.selectOption('#elm-var', 'b3');
  expect(/Mil Ø D × E\s*19 × 40/.test(await page.locator('#elm table').innerText()), 'motor kartı');
  await page.locator('#elm [data-a="ekle"]').click();
  await page.waitForTimeout(1200);
  await page.locator('#elm [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, name: q.name, aux: !!q.aux, parent: q.parent, el: q.eleman && q.eleman.ad, h: q.h, y: q.y })), n0);
  expect(y.length === 4 && y.every((q) => q.type === 'mesh'), 'dört alt parça: ' + JSON.stringify(y));
  expect(y[0].el === 'UCP205' && y[1].aux && y[1].parent && y[2].el === 'IEC 80M B3 motor' && y[3].aux, 'ana / bağlı: ' + JSON.stringify(y));
  const mil = y[3];
  expect(Math.abs(mil.y - (80 - 9.5)) < 0.05, 'mil ekseni H = 80: ' + mil.y);
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 10000), 'model çizildi');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => q.eleman ? q.eleman.ad : q.name), n0);
  expect(g.length === 4 && g[0] === 'UCP205' && g[2] === 'IEC 80M B3 motor', 'kayıttan geri geldi: ' + JSON.stringify(g));
  expect(await page.evaluate(() => window.__app.lastClean.attributes.position.count > 10000), 'yeniden çizildi');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu: atölye diliyle arama ("m8 alyan 30", "DIN 933 M12", "grover m10", "mercimek m6"), standart ölçü kartı ve kaynak, çizime ekle (standart bilgisi, diş, doğru baş ölçüsü), favori ve son kullanılanlar kalıcı, kayıttan geri gelir', 'V-Katalog', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  // 1) "m8 alyan 30" → ISO 4762 M8×30
  await page.fill('#ktl-q', 'm8 alyan 30');
  await page.waitForFunction(() => /Alyan başlı/.test(document.querySelector('#ktl-ic .urun')?.innerText || ''));
  await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === 'M8' && (await page.inputValue('#ktl-boy')) === '30', 'M8 ve 30 seçili');
  let tbl = await page.locator('#ktl table').innerText();
  expect(/ISO 4762/.test(tbl) && /Baş çapı dk\s*13/.test(tbl) && /Alyan ağzı s\s*6/.test(tbl), 'ISO 4762 M8 kartı: ' + tbl);
  expect(/Kaynak:/.test(await page.locator('#ktl .kart').innerText()), 'kaynak yazıyor');
  await page.locator('#ktl [data-a="fav"]').click();
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  // 2) "DIN 933 M12" → ISO 4017, anahtar ağzı 18 (ISO), boy seç
  await page.locator('#ktl [data-a="geri"]').click();
  await page.fill('#ktl-q', 'DIN 933 M12'); await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  tbl = await page.locator('#ktl table').innerText();
  expect(/ISO 4017/.test(tbl) && /Anahtar ağzı s\s*18/.test(tbl) && /Baş yüksekliği k\s*7,5/.test(tbl), 'ISO 4017 M12: ' + tbl);
  await page.selectOption('#ktl-boy', '40');
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  // 3) yaylı pul ve mercimek başlı vida
  for (const [q, beklenen] of [['grover m10', /DIN 127 B/], ['mercimek m6', /ISO 7380-1/]]) {
    await page.locator('#ktl [data-a="geri"]').click();
    await page.fill('#ktl-q', q); await page.press('#ktl-q', 'Enter');
    await page.waitForSelector('#ktl [data-a="ekle"]');
    expect(beklenen.test(await page.locator('#ktl table').innerText()), q);
    await page.locator('#ktl [data-a="ekle"]').click();
    await page.waitForTimeout(600);
  }
  await page.locator('#ktl [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, mode: q.mode, aux: !!q.aux, std: q.std, th: q.threads ? q.threads.map((t) => [t.yan, t.olcu, t.boy]) : null, h: q.h, n: q.pts ? q.pts.length : 0 })), n0);
  const ana = y.filter((q) => !q.aux);
  expect(ana.length === 4, 'dört ürün: ' + JSON.stringify(ana.map((q) => q.std)));
  expect(ana[0].std.aile === 'iso4762' && ana[0].std.yazi === 'M8×30' && JSON.stringify(ana[0].th) === '[["dis","M8",28]]', 'alyan vida (diş boyu b = 2d + 12 = 28): ' + JSON.stringify(ana[0]));
  expect(ana[1].std.aile === 'iso4017' && ana[1].std.yazi === 'M12×40' && ana[1].th[0][2] === 40, 'altıgen cıvata tam dişli: ' + JSON.stringify(ana[1]));
  const bas = y[y.indexOf(ana[1]) + 1];
  expect(bas.aux && bas.mode === 'extrude' && Math.abs(bas.h - 7.5) < 1e-9, 'altıgen baş k = 7,5: ' + JSON.stringify(bas));
  expect(ana[2].std.aile === 'din127' && Math.abs(ana[2].h - 2.2) < 1e-9 && ana[2].n === 82, 'yarıklı yaylı pul: ' + JSON.stringify(ana[2]));
  expect(ana[3].std.aile === 'iso7380' && ana[3].mode === 'revolve', 'mercimek baş döndürme: ' + JSON.stringify(ana[3]));
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 1000), 'model çizildi');
  // parça listesi (teknik resim) standart yazısını kullanır
  // favori ve son kullanılanlar kalıcı
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).filter((q) => !q.aux).map((q) => q.std && q.std.yazi), n0);
  expect(JSON.stringify(g) === JSON.stringify(['M8×30', 'M12×40', 'Ø10,2 / Ø18,1 × 2,2', 'M6×' + g[3].split('×')[1]]), 'kayıttan geri geldi: ' + JSON.stringify(g));
  await act(page, 'katalog'); await page.waitForSelector('#ktl');
  await page.locator('#ktl [data-a="grup"][data-v="fav"]').click();
  expect(/Alyan başlı/.test(await page.locator('#ktl-ic').innerText()), 'favori kaldı');
  await page.locator('#ktl [data-a="grup"][data-v="son"]').click();
  const son = await page.locator('#ktl-ic').innerText();
  expect(/ISO 7380-1 M6/.test(son) && /ISO 4017 M12×40/.test(son) && son.indexOf('ISO 7380-1') < son.indexOf('ISO 4017'), 'son kullanılanlar (en yeni üstte): ' + son);
  // bulunamayan ürün: dürüst cümle
  await page.fill('#ktl-q', 'pompa motoru 5 kw');
  await page.waitForFunction(() => /bulunamadı/.test(document.querySelector('#ktl-ic').innerText));
  await page.locator('#ktl [data-a="kapat"]').click();
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu — Rulmanlar: bölüm listede, "6204 2rs" ve "rulman 25" araması, ISO 15 kartı ve kaynak, çizime ekle (dış bilezik ana parça, d / D / B tam), kayıttan geri gelir', 'V-Rulman', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  const liste = await page.locator('#ktl-ic').innerText();
  expect(/Rulmanlar/.test(liste) && /62 serisi/.test(liste), 'rulman bölümü listede: ' + liste.slice(0, 200));
  await page.fill('#ktl-q', '6204 2rs');
  await page.waitForFunction(() => /62 serisi/.test(document.querySelector('#ktl-ic .urun')?.innerText || ''));
  await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === '6204', '6204 seçili');
  let tbl = await page.locator('#ktl table').innerText();
  expect(/ISO 15/.test(tbl) && /İç çap d \(mil\)\s*20/.test(tbl) && /Dış çap D \(yuva\)\s*47/.test(tbl) && /Genişlik B\s*14/.test(tbl), '6204 kartı: ' + tbl);
  const kart = await page.locator('#ktl .kart').innerText();
  expect(/Kaynak:/.test(kart) && /Bilyalar çizilmez/.test(kart) && !/Dişler kozmetik/.test(kart), 'kaynak ve not: ' + kart);
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  // mil çapıyla: "rulman 25" → 6005; 63 serisine geç → 6305
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  await act(page, 'katalog'); await page.waitForSelector('#ktl');
  await page.fill('#ktl-q', 'rulman 25'); await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === '6005', 'mil 25 → 6005');
  await page.locator('#ktl [data-a="geri"]').click();
  await page.fill('#ktl-q', '');
  await page.locator('#ktl .urun', { hasText: '63 serisi' }).click();
  await page.locator('#ktl .olc button', { hasText: '6305' }).click();
  tbl = await page.locator('#ktl table').innerText();
  expect(/Dış çap D \(yuva\)\s*62/.test(tbl) && /Genişlik B\s*17/.test(tbl), '6305 kartı: ' + tbl);
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, aux: !!q.aux, std: q.std, d: q.d, di: q.di, h: q.h, y: q.y })), n0);
  const ana = y.filter((q) => !q.aux);
  expect(ana.length === 2 && y.length === 8, 'iki rulman, her biri 4 parça: ' + JSON.stringify(y));
  expect(ana[0].std.aile === 'r62' && ana[0].std.olcu === '6204' && ana[0].type === 'tube' && ana[0].d === 47 && ana[0].h === 14, '6204 dış bilezik: ' + JSON.stringify(ana[0]));
  const ic = y[y.indexOf(ana[0]) + 1];
  expect(ic.aux && ic.di === 20 && ic.h === 14, '6204 iç bilezik mil 20: ' + JSON.stringify(ic));
  expect(ana[1].std.aile === 'r63' && ana[1].std.yazi === '6305 (Ø25 / Ø62 × 17)', '6305: ' + JSON.stringify(ana[1]));
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 1000), 'model çizildi');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).filter((q) => !q.aux).map((q) => q.std && q.std.olcu), n0);
  expect(JSON.stringify(g) === '["6204","6305"]', 'kayıttan geri geldi: ' + JSON.stringify(g));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu — Pnömatik silindirler: "silindir 50x100" araması, ISO 15552 kartı (kaynak, hesap etiketli kuvvet), strok değiştir, çizime ekle (kare gövde L8 + strok, rot WH), mini silindir, kayıttan geri gelir', 'V-Pnomatik', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  expect(/Pnömatik silindir/.test(await page.locator('#ktl-ic').innerText()), 'pnömatik bölümü listede');
  await page.fill('#ktl-q', 'silindir 50x100');
  await page.waitForFunction(() => /ISO 15552/.test(document.querySelector('#ktl-ic .urun')?.innerText || ''));
  await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === '50' && (await page.inputValue('#ktl-boy')) === '100', 'Ø50 ve strok 100 seçili');
  let tbl = await page.locator('#ktl table').innerText();
  expect(/Rot çapı\s*20 mm/.test(tbl) && /M16×1,5 × 32/.test(tbl) && /Toplam boy[^\n]*\s*243 mm/.test(tbl) && /itme kuvveti, 6 bar \(hesap\)\s*1178 N/.test(tbl), 'Ø50 kartı: ' + tbl);
  const kart = await page.locator('#ktl .kart').innerText();
  expect(/Kaynak:/.test(kart) && /karşılaştırıldı/.test(kart) && /Boy = strok/.test(kart) && !/Dişler kozmetik/.test(kart), 'kaynak ve not: ' + kart);
  await page.fill('#ktl-boy', '200'); await page.dispatchEvent('#ktl-boy', 'change');
  await page.waitForFunction(() => /Toplam boy[^\n]*\s*343 mm/.test(document.querySelector('#ktl table')?.innerText || ''));
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  await act(page, 'katalog'); await page.waitForSelector('#ktl');
  await page.fill('#ktl-q', 'mini silindir 25x50'); await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  tbl = await page.locator('#ktl table').innerText();
  expect(/ISO 6432/.test(tbl) && /Burun dişi BE\s*M22×1,5/.test(tbl) && /XC \+ strok\s*154 mm/.test(tbl), 'mini Ø25 kartı: ' + tbl);
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, aux: !!q.aux, std: q.std, d: q.d, h: q.h, y: q.y, name: q.name })), n0);
  const ana = y.filter((q) => !q.aux);
  expect(ana.length === 2 && y.length === 8, 'iki silindir (4 + 4 parça; mini silindirde rot ile dişi aynı çapta, tek parça): ' + JSON.stringify(y));
  expect(ana[0].std.aile === 'iso15552' && ana[0].std.olcu === '50' && ana[0].std.boy === 200 && ana[0].type === 'sketch' && ana[0].h === 306, 'ISO 15552 gövde L8 + strok: ' + JSON.stringify(ana[0]));
  const rot = y.find((q) => /Ø50 × 200 · rot$/.test(q.name));
  expect(rot && rot.d === 20 && Math.abs(rot.y + rot.h - ana[0].y - 343) < 1e-6, 'rot omzu gövde tabanından 343 mm: ' + JSON.stringify(rot));
  expect(ana[1].std.aile === 'iso6432' && ana[1].std.yazi === 'Ø25 × 50' && ana[1].type === 'cylinder', 'mini silindir: ' + JSON.stringify(ana[1]));
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 1000), 'model çizildi');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).filter((q) => !q.aux).map((q) => q.std && q.std.aile + ' ' + q.std.olcu + '×' + q.std.boy), n0);
  expect(JSON.stringify(g) === '["iso15552 50×200","iso6432 25×50"]', 'kayıttan geri geldi: ' + JSON.stringify(g));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu — Valf ve rakor: "dirsek 1/2" araması, EN 10242 A1 kartı (a 28, Rp 1/2, kavrama 13), çizime ekle (yatay kol +x, dik kol, ağız yuvaları oyuk), ISO 5599-1 valf boyut 2 (adım 56), kayıttan geri gelir', 'V-Tesisat', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  expect(/Valf ve rakor/.test(await page.locator('#ktl-ic').innerText()), 'bölüm listede');
  await page.fill('#ktl-q', 'dirsek 1/2');
  await page.waitForFunction(() => /EN 10242 A1/.test(document.querySelector('#ktl-ic .urun')?.innerText || ''));
  await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === '1/2', '1/2 seçili');
  const tbl = await page.locator('#ktl table').innerText();
  expect(/Merkez → ağız a\s*28 mm/.test(tbl) && /Rp 1\/2 \(ISO 7-1\), 14 diş\/inç/.test(tbl) && /kavrama boyu\s*13 mm/.test(tbl) && /DN15/.test(tbl), 'A1 kartı: ' + tbl);
  expect(!(await page.locator('#ktl-boy').count()), 'rakorda boy yok');
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  await act(page, 'katalog'); await page.waitForSelector('#ktl');
  await page.fill('#ktl-q', 'valf boyut 2'); await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  const vt = await page.locator('#ktl table').innerText();
  expect(/ISO 5599-1/.test(vt) && /manifold adımı\s*56 mm/.test(vt) && /Bağlantı vidası\s*M6/.test(vt), 'valf kartı: ' + vt);
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(600);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, op: q.op, aux: !!q.aux, std: q.std, d: q.d, h: q.h, x: q.x, y: q.y, rz: q.rz, name: q.name })), n0);
  const ana = y.filter((q) => !q.aux);
  expect(ana.length === 2 && y.length === 7, 'dirsek 6 parça + valf 1: ' + JSON.stringify(y));
  const d = ana[0], dik = y.find((q) => /dik kol$/.test(q.name));
  expect(d.std.aile === 'a1' && d.std.yazi === '1/2"' && d.type === 'cylinder' && d.rz === -90, 'dirsek ana kolu yatay: ' + JSON.stringify(d));
  // yatay kol ekseni zeminden R yukarıda; sağ ağız x0 + a; dik kolun üst ağzı eksenden a yukarıda
  expect(dik && Math.abs(d.x + d.h - (dik.x + 28)) < 1e-6 && Math.abs(dik.y + dik.h - (d.y + 28)) < 1e-6 && Math.abs(d.y - d.d / 2) < 1e-6, 'ağızlar merkezden 28 mm: ' + JSON.stringify([d, dik]));
  expect(y.filter((q) => q.op === 'sub').length === 4, 'ağız yuvaları ve geçişler oyuk');
  expect(ana[1].std.aile === 'iso5599' && ana[1].type === 'sketch', 'valf: ' + JSON.stringify(ana[1]));
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 500), 'model çizildi');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).filter((q) => !q.aux).map((q) => q.std && q.std.aile + ' ' + q.std.olcu + ' ' + q.rz), n0);
  expect(JSON.stringify(g) === '["a1 1/2 -90","iso5599 2 0"]', 'kayıttan geri geldi: ' + JSON.stringify(g));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu — Demir profiller: "ipe 200 3000" araması, EN 10365 kartı ve ağırlık hesabı, boy değiştir, çizime ekle (köşe yarıçaplı kesit, boy kadar çekme), kayıttan geri gelir', 'V-Profil', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  expect(/Demir profiller/.test(await page.locator('#ktl-ic').innerText()), 'profil bölümü listede');
  await page.fill('#ktl-q', 'ipe 200 3000');
  await page.waitForFunction(() => /IPE profil/.test(document.querySelector('#ktl-ic .urun')?.innerText || ''));
  await page.press('#ktl-q', 'Enter');
  await page.waitForSelector('#ktl [data-a="ekle"]');
  expect((await page.locator('#ktl .olc button.on').innerText()) === '200' && (await page.inputValue('#ktl-boy')) === '3000', 'IPE 200 ve 3000 seçili');
  let tbl = await page.locator('#ktl table').innerText();
  expect(/EN 10365/.test(tbl) && /Yükseklik h\s*200/.test(tbl) && /Başlık kalınlığı tf\s*8,5/.test(tbl) && /Köşe yarıçapı r\s*12/.test(tbl) && /Ağırlık \(hesap\)\s*22,\d kg\/m/.test(tbl), 'IPE 200 kartı: ' + tbl);
  await page.fill('#ktl-boy', '1500'); await page.dispatchEvent('#ktl-boy', 'change');
  tbl = await page.locator('#ktl table').innerText();
  expect(/Bu boyda \(hesap\)\s*33,\d+ kg/.test(tbl), '1,5 m ≈ 33,5 kg: ' + tbl);
  await page.locator('#ktl [data-a="ekle"]').click();
  await page.waitForTimeout(800);
  if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, mode: q.mode, plane: q.plane, aux: !!q.aux, std: q.std, h: q.h, n: q.pts ? q.pts.length : 0 })), n0);
  expect(y.length === 1 && y[0].type === 'sketch' && y[0].mode === 'extrude' && y[0].h === 1500 && y[0].n > 40, 'tek parça, boy 1500, yaylı kesit: ' + JSON.stringify(y));
  expect(y[0].std.aile === 'ipe' && y[0].std.yazi === 'IPE 200 L=1500', 'standart yazısı: ' + JSON.stringify(y[0].std));
  const bb = await page.evaluate(() => { const g = window.__app.lastClean; g.computeBoundingBox(); const b = g.boundingBox; return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; });
  expect(Math.abs(bb[1] - 1500) < 1, 'profil dik, yükseklik = boy 1500: ' + JSON.stringify(bb));
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => q.std && q.std.yazi), n0);
  expect(JSON.stringify(g) === '["IPE 200 L=1500"]', 'kayıttan geri geldi: ' + JSON.stringify(g));
});

await T('Ters takılamaz kontrolü (poka-yoke): kulaklı braket + simetrik 4 delik → ters takılabilir, öneriler; kulak kaldırılınca simetrik; model değişince sonuç yenilenir', 'A-Pokayoke', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const P = window.__app.parts, B = { d: 50, d2: 0, di: 20, r: 0, c: 0, rx: 0, ry: 0, rz: 0 };
    P.splice(0, P.length,
      { ...B, id: 1, type: 'box', op: 'add', w: 100, l: 60, h: 10, x: 0, y: 0, z: 0, name: 'Braket' },
      { ...B, id: 2, type: 'box', op: 'add', w: 20, l: 20, h: 20, x: 40, y: 10, z: 20, name: 'Kulak', aux: true, parent: 1, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } },
      ...[[-40, -20], [40, -20], [-40, 20], [40, 20]].map(([x, z], i) => ({ ...B, id: 3 + i, type: 'cylinder', op: 'sub', w: 10, l: 10, h: 30, d: 8, di: 0, x, y: -10, z })));
    window.__app.refreshAll(true);
  });
  await page.waitForFunction(() => window.__app.lastClean && window.__app.lastClean.boundingBox && Math.round(window.__app.lastClean.boundingBox.max.y) === 30, null, { timeout: 30000 });
  await tab(page, 'asm');
  await act(page, 'as-py');
  await waitText(page, '#tabbody', /yanlış yönde takılabilir/, 15000);
  let b = await body(page);
  expect(/1 parça yanlış yönde takılabilir/.test(b) && /Braket/.test(b) && /yatayda 180° döndürülmüş/.test(b) && !/alt üst çevrilmiş/.test(b), 'braket riskli (yalnız yatay dönüş): ' + b.slice(0, 600));
  expect(/kaydır/.test(b) && /ISO 8734/.test(b) && /simetrik yap/.test(b), 'üç öneri');
  await act(page, 'as-py-o-1');
  expect(await page.evaluate(() => window.__app.sel) === 1, 'modelde gösterildi (seçildi)');
  // kulak kaldırılınca parça simetrik: sonuç sıfırlanır, yeniden kontrolde risk yok
  await page.evaluate(() => { const P = window.__app.parts; P.splice(P.findIndex((q) => q.id === 2), 1); window.__app.refreshAll(true); });
  await page.waitForFunction(() => Math.round(window.__app.lastClean.boundingBox.max.y) === 10, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  expect(!/yanlış yönde takılabilir/.test(await body(page)), 'model değişince eski sonuç kalktı');
  await act(page, 'as-py');
  await waitText(page, '#tabbody', /Yanlış yönde takılabilen parça yok/, 15000);
  expect(/Simetrik, yönü fark etmez/.test(await body(page)), 'simetrik');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Montaj kitapçığı: iki plaka 4 delikle → adım resimleri çekilir, PDF iner (kapak + adımlar), sonraki parçalar resimde gizlenip sonra geri gelir, alet / tork verisi', 'A-Kitap', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const P = window.__app.parts, B = { d: 50, d2: 0, di: 20, r: 0, c: 0, rx: 0, ry: 0, rz: 0 };
    P.splice(0, P.length,
      { ...B, id: 1, type: 'box', op: 'add', w: 200, l: 100, h: 10, x: 0, y: 0, z: 0, name: 'Alt plaka' },
      { ...B, id: 2, type: 'box', op: 'add', w: 100, l: 60, h: 10, x: 0, y: 10, z: 0, name: 'Üst plaka' },
      ...[[-40, -20], [40, -20], [-40, 20], [40, 20]].map(([x, z], i) => ({ ...B, id: 3 + i, type: 'cylinder', op: 'sub', w: 10, l: 10, h: 30, d: 9, di: 0, x, y: -10, z, name: 'Delik ' + (i + 1) })));
    window.__app.refreshAll(true);
  });
  await page.waitForFunction(() => window.__app.lastClean && window.__app.lastClean.boundingBox && Math.round(window.__app.lastClean.boundingBox.max.y) === 20, null, { timeout: 30000 });
  await tab(page, 'asm');
  await act(page, 'as-go');
  await waitText(page, '#tabbody', /Montaj sırası \(2 adım\)/, 20000);
  const pdf = await download(page, () => act(page, 'as-kitap'));
  expect(/^%PDF/.test(pdf.text) && /-montaj-kitapcigi\.pdf$/.test(pdf.name), 'PDF: ' + pdf.name);
  const sayfa = (pdf.text.match(/\/Type\s*\/Page[^s]/g) || []).length;
  expect(sayfa >= 2 && sayfa <= 4, 'kapak + adım sayfaları: ' + sayfa);
  expect(pdf.size > 60000, 'resimli sayfalar: ' + pdf.size);
  await waitText(page, '#toast', /Montaj kitapçığı indirildi \(\d+ sayfa, 2 adım\)/, 10000);
  expect(await page.evaluate(() => { const g = window.__app.asmGroup; return !g || g.children.every((n) => n.visible); }), 'gizlenen parçalar geri geldi');
  expect(/📘 Montaj kitapçığı/.test(await body(page)), 'düğme yeniden hazır');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Telefon ölçümü: 〰 Titreşim darbe testi (ivme sensörü olaylarıyla) doğal frekansı ve rezonansı bulur, çalışırken ölçüm devir katını tanır; 🎤 Tırlama (sahte mikrofon sesi) tırlamayı bulup kararlı devir önerir; sensör yoksa anlaşılır mesaj', 'V-Titresim', async (a) => {
  const { page } = a;
  await act(page, 'cetvel');
  await page.waitForSelector('#ctv');
  await page.click('#ctv [data-a="sekme"][data-v="titresim"]');
  await page.fill('#ti-devir', '490'); await page.dispatchEvent('#ti-devir', 'input');
  await page.selectOption('#ti-sure', '5');
  // sensörsüz: 2,5 sn içinde veri gelmezse anlaşılır mesaj
  await page.click('#ctv [data-a="ti-olc"]');
  await page.waitForFunction(() => /İvme sensörü okunamadı/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 8000 });
  // darbe testi: ~60 Hz sensör, 2. saniyede vuruş, 8 Hz %3 sönümlü titreşim
  const sensor = (tur) => page.evaluate((tur) => new Promise((bitti) => {
    // gerçek telefon gibi: sensör saniyede 60 örnek üretir, sayfaya topluca (gecikmeli) teslim edilebilir
    const t0 = performance.now(), w = 2 * Math.PI * 8, z = 0.03; let k = 0;
    const id = setInterval(() => {
      const gecen = (performance.now() - t0) / 1000;
      for (; k / 60 <= gecen; k++) {
        const t = k / 60; let a = 0;
        if (tur === 'elde') {   // elde tutulan telefon: yerçekimi yönü elin hareketiyle salınır, jiroskop dönme gösterir
          const th = (2.5 * Math.sin(2 * Math.PI * 0.3 * t) + 1.5 * Math.sin(2 * Math.PI * 1.3 * t)) * Math.PI / 180, dth = 2.5 * 0.6 * Math.PI * Math.cos(2 * Math.PI * 0.3 * t) + 1.5 * 2.6 * Math.PI * Math.cos(2 * Math.PI * 1.3 * t);
          window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 9.81 * Math.sin(th), y: 0.3, z: 9.81 * Math.cos(th) }, rotationRate: { alpha: 0, beta: dth, gamma: 0 }, interval: 16 }));
          continue;
        }
        if (tur === 'darbe') { const u = t - 2; a = u < 0 ? 0 : 6 * Math.exp(-z * w * u) * Math.sin(w * Math.sqrt(1 - z * z) * u); } else a = 0.5 * Math.sin(2 * Math.PI * (490 / 60) * t);
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0.2 * a, y: 0.1, z: 9.81 + a }, interval: 16 }));
      }
      if (gecen > 5.6) { clearInterval(id); bitti(); }
    }, 16);
  }), tur);
  await page.click('#ctv [data-a="ti-olc"]');
  await sensor('darbe');
  await page.waitForFunction(() => /Doğal frekans/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 8000 });
  let b = await page.locator('#ctv-ic').innerText();
  const sonuc = b.slice(b.indexOf('Doğal frekans'));
  const fn = +((sonuc.match(/(\d+,\d) Hz/) || [])[1] || '0').replace(',', '.');
  expect(Math.abs(fn - 8) < 0.4, 'doğal frekans ~8 Hz: ' + sonuc.slice(0, 400).replace(/\s+/g, ' '));
  expect(/REZONANS/.test(b) && /490 d\/dk/.test(b), 'rezonans uyarısı: ' + b.slice(0, 600));
  expect(await page.evaluate(() => { const c = document.querySelector('#ti-sp'); return !!c && c.width > 100; }), 'spektrum çizildi');
  // çalışırken: 490 d/dk 1× tepe
  await page.click('#ctv [data-a="ti-mod"][data-v="calisma"]');
  await page.click('#ctv [data-a="ti-olc"]');
  await sensor('calisma');
  await page.waitForFunction(() => /Titreşim spektrumu/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 8000 });
  b = await page.locator('#ctv-ic').innerText();
  expect(/490 d\/dk'nın 1× katı/.test(b) && /dengesizlik/.test(b), 'çalışırken 1×: ' + b.slice(0, 600));
  // elde tutulan telefon: sonuç üretilmez, nedeni yazılır (gerçek telefonda görülen hata, 11.12.2026)
  await page.click('#ctv [data-a="ti-olc"]');
  await sensor('elde');
  await page.waitForFunction(() => /hareket etti/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 8000 });
  b = await page.locator('#ctv-ic').innerText();
  expect(/elde tutarak ölçülmez/.test(b) && !/Titreşim spektrumu/.test(b), 'elde: ' + b.slice(0, 500));
  // tırlama: sahte mikrofon (400 / 800 Hz diş geçişi + 1730 Hz tırlama)
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new AudioContext(); await ac.resume();
      const hedef = ac.createMediaStreamDestination();
      for (const [f, g] of [[400, 0.2], [800, 0.1], [1730, 0.25]]) { const o = ac.createOscillator(), k = ac.createGain(); o.frequency.value = f; k.gain.value = g; o.connect(k).connect(hedef); o.start(); }
      return hedef.stream;
    };
  });
  await page.click('#ctv [data-a="sekme"][data-v="tirlama"]');
  for (const [id, v] of [['tr-n', 6000], ['tr-z', 4], ['tr-min', 1000], ['tr-max', 12000]]) { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'input'); }
  await page.click('#ctv [data-a="tr-dinle"]');
  await page.waitForFunction(() => /Tırlama var|Olası tırlama|Tırlama yok|⚠/.test(document.querySelector('#ctv-ic').innerText) && !/dinleniyor/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 15000 });
  b = await page.locator('#ctv-ic').innerText();
  expect(/Tırlama var/.test(b) && /173\d Hz/.test(b), 'tırlama bulundu: ' + b.slice(0, 500));
  // Bulunan tırlama frekansı ses kartının örnekleme hızına göre birkaç Hz oynar (CI 44,1 kHz, telefon 48 kHz);
  // kararlı devir n = 60·fc / (z·k) bulunan fc'den hesaplanmalı: z = 4 → k = 4 için 15·fc/4, k = 5 için 15·fc/5.
  const fcBul = +((b.match(/Tırlama var\s*(\d+(?:\.\d+)?) Hz/) || [])[1] || '0').replace('.', '');
  const devirler = [...b.matchAll(/([\d.]+) d\/dk/g)].map((m) => +m[1].replace(/\./g, ''));
  expect(Math.abs(fcBul - 1730) <= 6, 'tırlama frekansı 1730 ± 6 Hz: ' + fcBul + ' — ' + b.replace(/\s+/g, ' ').slice(0, 500));
  expect([4, 5].every((k) => devirler.some((n) => Math.abs(n - 15 * fcBul / k) <= 3)), 'kararlı devirler (fc = ' + fcBul + '): ' + devirler.join(', ') + ' — ' + b.replace(/\s+/g, ' ').slice(0, 700));
  // devir aralığı d/dk yerine binle yazılmış (5 – 6): dinlemeden uyarır
  for (const [id, v] of [['tr-min', 5], ['tr-max', 6]]) { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'input'); }
  await page.click('#ctv [data-a="tr-dinle"]');
  await page.waitForFunction(() => /devir aralığının \(5 – 6\) dışında/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 5000 });
  for (const id of ['tr-min', 'tr-max']) { await page.fill('#' + id, ''); await page.dispatchEvent('#' + id, 'input'); }
  // sessiz ortam (makine çalışmıyor): "tırlama yok" denmez, kesim sesi algılanmadı denir
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(); await ac.resume(); const hedef = ac.createMediaStreamDestination(); const o = ac.createOscillator(), k = ac.createGain(); o.frequency.value = 50; k.gain.value = 0.0005; o.connect(k).connect(hedef); o.start(); return hedef.stream; };
  });
  await page.click('#ctv [data-a="tr-dinle"]');
  await page.waitForFunction(() => /Kesim sesi algılanmadı|Tırlama yok|Tırlama var/.test(document.querySelector('#ctv-ic').innerText) && !/dinleniyor/.test(document.querySelector('#ctv-ic').innerText), null, { timeout: 15000 });
  b = await page.locator('#ctv-ic').innerText();
  expect(/Kesim sesi algılanmadı/.test(b) && !/Tırlama izi yok/.test(b), 'sessiz ortam: ' + b.replace(/\s+/g, ' ').slice(0, 500));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Ürün Kataloğu — UPN / kutu / köşebent ve pim, segman, kama, O-ring: arama, standart kartı, çizime ekle (kutu içi boş), kayıttan geri gelir', 'V-KatalogEk', async (a) => {
  const { page } = a;
  const n0 = await page.evaluate(() => window.__app.parts.length);
  const ekle = async (q, urun, kontrol) => {
    if (!(await page.locator('#ktl').count())) { await act(page, 'katalog'); await page.waitForSelector('#ktl'); }
    await page.fill('#ktl-q', q);
    await page.waitForFunction((u) => (document.querySelector('#ktl-ic .urun')?.innerText || '').includes(u), urun);
    await page.press('#ktl-q', 'Enter');
    await page.waitForSelector('#ktl [data-a="ekle"]');
    const tbl = await page.locator('#ktl table').innerText();
    expect(kontrol(tbl), q + ' kartı: ' + tbl.replace(/\s+/g, ' '));
    await page.locator('#ktl [data-a="ekle"]').click();
    await page.waitForTimeout(800);
    if (await page.locator('#ktl').count()) await page.locator('#ktl [data-a="kapat"]').click();
  };
  await act(page, 'katalog');
  await page.waitForSelector('#ktl');
  expect(/Pim, segman, kama, O-ring/.test(await page.locator('#ktl-ic').innerText()), 'yeni bölüm listede');
  await ekle('kutu 60x40x3 2000', 'Kutu profil', (tb) => /EN 10219/.test(tb) && /Dış ölçü\s*60 × 40 mm/.test(tb) && /Ağırlık \(EN 10219\)\s*4,25 kg\/m/.test(tb) && /Bu boyda\s*8,5 kg/.test(tb));
  await ekle('upn 100', 'UPN', (tb) => /EN 10279/.test(tb) && /Başlık genişliği b\s*50 mm/.test(tb) && /10,6 kg\/m/.test(tb));
  await ekle('köşebent 50x50x5', 'Köşebent', (tb) => /EN 10056-1/.test(tb) && /Kök yarıçapı r1\s*7 mm/.test(tb) && /3,77 kg\/m/.test(tb));
  await ekle('kama 8x7 40', 'Paralel kama', (tb) => /DIN 6885-1/.test(tb) && /22 mm üstü – 30 mm dahil/.test(tb) && /Mil kanalı derinliği t1\s*4 mm/.test(tb));
  await ekle('oring 112', 'O-ring', (tb) => /ISO 3601-1/.test(tb) && /İç çap d1\s*12,37 mm/.test(tb) && /Dış çap\s*17,61 mm/.test(tb));
  await ekle('mil segmanı 20', 'Segman (mil', (tb) => /DIN 471/.test(tb) && /Kanal çapı d2\s*19 mm/.test(tb) && /Kanal genişliği m\s*1,3 mm/.test(tb));
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, h: q.h, delik: (q.more || []).length, yazi: q.std && q.std.yazi })), n0);
  expect(y.length === 6, '6 parça: ' + JSON.stringify(y));
  expect(y[0].type === 'sketch' && y[0].h === 2000 && y[0].delik === 1, 'kutu 2 m, içi boş: ' + JSON.stringify(y[0]));
  expect(JSON.stringify(y.map((q) => q.yazi)) === JSON.stringify(['Kutu 60×40×3 L=2000', 'UPN 100 L=1000', 'L 50×50×5 L=1000', 'Kama DIN 6885 A 8×7 × 40', 'O-ring 112 (12,37 × 2,62)', 'Mil segmanı DIN 471 Ø20']), 'yazılar: ' + JSON.stringify(y.map((q) => q.yazi)));
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  const g = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => q.std && q.std.yazi), n0);
  expect(g.length === 6 && g[0] === 'Kutu 60×40×3 L=2000', 'kayıttan geri geldi: ' + JSON.stringify(g));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Telefon cetveli: su terazisi ve açı ölçer (eğim sensörü olaylarıyla), gönye kontrolü, sıfırla, kalibrasyon kalıcı; ekran cetveli kartla ayarlanır; fotoğraftan ölçü (kart referansı) ve ölçüyü seçili parçaya aktarma', 'V-Cetvel', async (a) => {
  const { page } = a;
  // eğim sensörü: n olay (süzgeç oturana kadar)
  // önce süzgeç otursun (60 olay), sonra 14 kare boyunca kare başı bir olay (gerçek sensör gibi; "sabit" için)
  const yon = (beta, gamma) => page.evaluate(async ([b, g]) => {
    const ol = () => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g, absolute: false }));
    for (let i = 0; i < 60; i++) ol();
    for (let i = 0; i < 14; i++) { ol(); await new Promise((r) => requestAnimationFrame(r)); }
    await new Promise((r) => requestAnimationFrame(r));
  }, [beta, gamma]);
  const yazi = () => page.locator('#ctv-aci').innerText();
  await act(page, 'cetvel');
  await page.waitForSelector('#ctv');
  await yon(0, 0);
  await page.waitForSelector('#ctv-aci');
  let t = await yazi();
  expect(/0,0°/.test(t) && /✓ Terazide/.test(t) && /sabit/.test(t), 'düz masada terazide: ' + t);
  await yon(0, 3);
  t = await yazi();
  expect(/3,0°/.test(t) && /Sağ taraf 3,0° aşağıda/.test(t) && !/Terazide/.test(t), 'sağa 3° eğik: ' + t);
  // kenar: portre dik → uzun kenar 90°; 45,3° → 45° gönyede; 47° → gönyede değil
  await yon(90, 0);
  t = await yazi();
  expect(/90,0°/.test(t) && /✓ Dik \(90°\)/.test(t), 'uzun kenar dik: ' + t);
  // ekranı düşey, portreden saat yönünün tersine θ dönmüş telefon: yerçekimi (gx, gy) = (-sin θ, -cos θ), gz = 0
  // → beta = asin(-gy), gamma = ±90° (gx'in işareti); cos(beta) = |gx| olduğundan gx doğru çıkar
  const kenar = async (th) => { const r = th * Math.PI / 180, gx = -Math.sin(r), gy = -Math.cos(r); await yon(Math.asin(-gy) * 180 / Math.PI, Math.abs(gx) < 1e-12 ? 0 : Math.sign(gx) * 90); };
  await kenar(45.3);
  t = await yazi();
  expect(/✓ 45° gönye/.test(t), '45° gönye: ' + t);
  await page.locator('#ctv [data-a="kenar"][data-v="kisa"]').click();
  await kenar(30);
  t = await yazi();
  expect(/30,0°/.test(t) && /Kısa kenar/.test(t), 'kısa kenar 30°: ' + t);
  // sıfırla: 30°'den 30+35°'e → 35°
  await page.locator('#ctv [data-a="sifir"]').click();
  await kenar(65);
  t = await yazi();
  expect(/35,0°/.test(t) && /Sıfırlanan yüzeye göre/.test(t), 'iki yüzey arası 35°: ' + t);
  await page.locator('#ctv [data-a="sifir"]').click();
  // kalibrasyon (düz): sensör 0,8° şaşı → gerçek 0: ilk okuma +0,8, masada 180° döndürünce yine +0,8 (sensör hatası)
  await yon(0, 0.8);
  await page.locator('#ctv [data-a="kal"]').click();
  await page.locator('#ctv [data-a="kal-oku"]').click();
  await yon(0, 0.8);
  await page.locator('#ctv [data-a="kal-oku"]').click();
  await yon(0, 0.8);
  t = await yazi();
  expect(/0,0°/.test(t) && /✓ Terazide/.test(t), 'kalibrasyonla şaşma düzeldi: ' + t);
  expect(await page.evaluate(() => Math.abs(JSON.parse(localStorage.getItem('cizim:cetvel')).kalDuz.x - 0.8) < 0.05), 'kalibrasyon kaydedildi');
  // dondur → açıyı parçaya aktar (Z ekseninde döndür); kalibrasyon farkı düşülür: 12 - 0,8 = 11,2°
  await yon(0, 12);
  await page.locator('#ctv [data-a="dondur"]').click();
  await page.locator('#ctv [data-a="aci-aktar"][data-v="z"]').click();
  expect(await page.evaluate(() => Math.abs(window.__app.parts.find((p) => p.id === window.__app.sel)?.rz - 11.2) < 0.15 || false), 'parça açıyla döndü');
  await page.locator('#ctv [data-a="dondur"]').click();

  // ekran cetveli: kartla ayarla (çerçeveyi 4 × 85,6 px'e getir), 40 mm işaretle
  await page.locator('#ctv [data-a="sekme"][data-v="cetvel"]').click();
  await page.waitForSelector('#ctv-kart');
  const g0 = (await page.locator('#ctv-kart').boundingBox()).width;
  const adim = Math.round((342.4 - g0) / 0.5);
  for (let i = 0; i < Math.abs(adim); i++) await page.locator(`#ctv [data-a="gen"][data-v="${adim > 0 ? '0.5' : '-0.5'}"]`).click();
  await page.locator('#ctv [data-a="cet-kaydet"]').click();
  const pm = await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:cetvel')).pxMm);
  expect(Math.abs(pm - 4) < 0.01, 'piksel / mm: ' + pm);
  const cb = await page.locator('#ctv-cet').boundingBox();
  await page.mouse.click(cb.x + 30, cb.y + 10 + 40 * pm);
  expect((await page.locator('#ctv-cet-o').innerText()) === '40,0 mm', 'cetvelde 40 mm: ' + await page.locator('#ctv-cet-o').innerText());

  // fotoğraftan ölçü: 1200×900 görüntü, kart (85,6 mm = 428 px → 5 px/mm), yanında 120 mm (600 px) çubuk
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d');
    x.fillStyle = '#d6d3d1'; x.fillRect(0, 0, 1200, 900);
    x.fillStyle = '#1d4ed8'; x.fillRect(150, 300, 428, 269.9);
    x.fillStyle = '#111'; x.fillRect(800, 150, 30, 600);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#ctv [data-a="sekme"][data-v="foto"]').click();
  await page.setInputFiles('#ctv-dosya', tmp('cetvel-foto.png', Buffer.from(b64, 'base64')));
  await page.waitForSelector('#ctv-foto');
  const fb = await page.locator('#ctv-foto').boundingBox();
  const s = await page.evaluate(() => +document.querySelector('#ctv-foto').dataset.olcek);
  const tik = (x, y) => page.mouse.click(fb.x + x * s, fb.y + y * s);
  for (const [x, y] of [[578, 569.9], [150, 300], [150, 569.9], [578, 300]]) await tik(x, y);   // köşeler karışık sırayla
  await tik(815, 150); await tik(815, 750);
  const o = await page.locator('#ctv-foto-o').innerText();
  const m = o.match(/≈ ([\d,]+) mm ± ([\d,]+) mm/);
  expect(m, 'sonuç yazısı: ' + o);
  const mm = +m[1].replace(',', '.'), pay = +m[2].replace(',', '.');
  expect(Math.abs(mm - 120) <= Math.max(pay, 1.5), '120 mm çubuk: ' + o);
  // seçili parçaya aktar (ilk ölçü alanı)
  const key = await page.locator('#ctv [data-a="mm-aktar"]').first().getAttribute('data-v');
  await page.locator('#ctv [data-a="mm-aktar"]').first().click();
  const v = await page.evaluate((k) => window.__app.parts.find((p) => p.id === window.__app.sel)?.[k], key);
  expect(Math.abs(v - Math.round(mm * 10) / 10) < 1e-9, key + ' alanına yazıldı: ' + v);
  // kapatıp açınca son fotoğraf ve noktalar durur
  await page.locator('#ctv [data-a="kapat"]').click();
  await act(page, 'cetvel'); await page.waitForSelector('#ctv-foto');
  expect(/≈ /.test(await page.locator('#ctv-foto-o').innerText()), 'ölçü korunuyor');
  await page.locator('#ctv [data-a="kapat"]').click();
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Bulut proje yedeği: Şimdi yedekle (sıkıştırılmış, yalnız kendi klasörüne), uygulamayı silip yükleme taklidi → açılışta "yedek var" kartı → önizleme → geri yükleme projeleri ve son çalışmayı getirir; yeni kurulumun ilk yedeği eski yedeği "önceki kurulum" olarak saklar', 'Y-Yedek', async (a) => {
  const { page } = a;
  const zlib = await import('node:zlib');
  const SB = 'https://anqfdlahimxdjovecsyk.supabase.co';
  const UID = '0b7c5a52-1d4e-4c1b-9f0e-6a2f9a6b1c3d';
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const JWT = b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: UID, role: 'authenticated' }) + '.imza';
  const depo = new Map(), log = [];
  const cev = (r, status, govde) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(govde) });
  await a.ctx.route(SB + '/storage/v1/**', async (r) => {
    const q = r.request(), u = new URL(q.url()), y = u.pathname.replace('/storage/v1/object', ''), m = q.method();
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (q.headers().authorization !== 'Bearer ' + JWT) return cev(r, 403, { message: 'yetkisiz' });
    log.push(m + ' ' + y);
    if (m === 'POST' && y === '/list/yedek') {
      const pre = JSON.parse(q.postData()).prefix;
      return cev(r, 200, [...depo.entries()].filter(([k]) => k.startsWith(pre + '/')).map(([k, v]) => ({ name: k.slice(pre.length + 1), updated_at: new Date(v.at).toISOString(), metadata: { size: v.b.length } })));
    }
    if (m === 'POST' && y === '/copy') {
      const b = JSON.parse(q.postData());
      if (!depo.has(b.sourceKey)) return cev(r, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
      depo.set(b.destinationKey, { ...depo.get(b.sourceKey) }); return cev(r, 200, { Key: 'yedek/' + b.destinationKey });
    }
    if (m === 'DELETE' && y === '/yedek') { for (const k of JSON.parse(q.postData()).prefixes) depo.delete(k); return cev(r, 200, []); }
    let k = /^\/yedek\/(.+)$/.exec(y);
    if (m === 'POST' && k) {
      expect(k[1].startsWith(UID + '/'), 'yalnız kendi klasörüne yükler: ' + k[1]);
      expect(q.headers()['x-upsert'] === 'true' && q.headers()['content-type'] === 'application/gzip', 'üzerine yazma + gzip');
      depo.set(k[1], { b: q.postDataBuffer(), at: Date.now() }); return cev(r, 200, { Key: 'yedek/' + k[1] });
    }
    k = /^\/authenticated\/yedek\/(.+)$/.exec(y);
    if (m === 'GET' && k) {
      if (!depo.has(k[1])) return cev(r, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
      return r.fulfill({ status: 200, contentType: 'application/gzip', headers: { 'access-control-allow-origin': '*' }, body: depo.get(k[1]).b });
    }
    return cev(r, 400, { message: 'beklenmeyen istek ' + m + ' ' + y });
  });
  const paket = (ad) => JSON.parse(zlib.gunzipSync(depo.get(UID + '/' + ad).b).toString('utf8'));

  // 1) Girişli kullanıcı, iki parçalı "Masa" projesini kaydeder
  if ((await page.evaluate(() => window.__app.parts.length)) < 2) await act(page, 'add-cylinder');
  await act(page, 'projects'); await page.fill('#pname', 'Masa'); await act(page, 'dlg-save'); await act(page, 'dlg-close');
  const parca = await page.evaluate(() => window.__app.parts.length);
  await page.evaluate((jwt) => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: jwt, refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })), JWT);
  await page.reload(); await waitReady(page);
  await page.waitForTimeout(3600);
  expect(!(await page.locator('#yd-kart').count()), 'telefonda proje varken "yedek var" kartı çıkmaz');

  // 2) Projeler → ☁ Bulut yedeği → Şimdi yedekle
  await act(page, 'projects'); await act(page, 'yedek-ac');
  await page.waitForSelector('#yd [data-y="yedekle"]');
  await waitText(page, '#yd', /Hesabında henüz yedek yok/, 15000);
  expect(/Bu telefonda: 1 makine projesi, son çalışma \(\d+ parça\)/.test(await page.locator('#yd').innerText()), 'telefondaki iş özetlenir');
  await page.locator('#yd [data-y="yedekle"]').click();
  await waitText(page, '#yd-durum', /Son yedek/, 20000);
  await waitText(page, '#yd-liste', /En son yedek/, 10000);
  expect(depo.has(UID + '/son.gz'), 'son.gz yüklendi');
  expect([...depo.keys()].some((k) => /\/gun-[0-6]\.gz$/.test(k)), 'günlük yedek de yüklendi');
  const p1 = paket('son.gz');
  expect(p1.tur === 'cizim-atolyesi-yedek' && JSON.parse(p1.ls['cizim:projects']).Masa, 'yedekte Masa projesi var');
  expect(!JSON.stringify(p1).includes(JWT) && !p1.ls['cizim:oturum'], 'oturum anahtarı yedeğe girmez');
  expect(depo.get(UID + '/son.gz').b.length < JSON.stringify(p1).length, 'sıkıştırılmış');
  const yuklemeSayisi = log.filter((x) => x.startsWith('POST /yedek/')).length;
  // değişiklik yokken otomatik yedek yeniden yüklemez
  await page.evaluate(async () => { const Y = await import('/yedek/yedek.js?v=20261210b'); window.__yd = await Y.yedekle(); });
  expect((await page.evaluate(() => window.__yd.durum)) === 'ayni', 'değişiklik yok: yükleme yapılmaz');
  expect(log.filter((x) => x.startsWith('POST /yedek/')).length === yuklemeSayisi, 'ek yükleme yok');
  await page.locator('#yd [data-y="kapat"]').click();

  // 3) Uygulama silinip yeniden yüklendi: telefon boş, oturum yeniden açıldı
  await page.evaluate(async (jwt) => {
    localStorage.clear();
    localStorage.setItem('cizim:guideSeen', '1'); localStorage.setItem('cizim:workspace', 'makine');
    localStorage.setItem('cizim:auto', JSON.stringify({ projName: '', snap: JSON.stringify({ parts: [], sel: -1, nextId: 1 }) }));
    localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: jwt, refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    for (const ad of ['cizim-tx', 'cizim-ayk']) await new Promise((r) => { const q = indexedDB.deleteDatabase(ad); q.onsuccess = q.onerror = q.onblocked = () => r(); });
  }, JWT);
  await page.reload(); await waitReady(page);
  expect((await page.evaluate(() => window.__app.parts.length)) === 0, 'yeni kurulum boş');
  await page.waitForSelector('#yd-kart', { timeout: 15000 });
  expect(/Hesabında proje yedeği var/.test(await page.locator('#yd-kart').innerText()), 'açılışta yedek kartı');
  expect(log.filter((x) => x.startsWith('POST /yedek/')).length === yuklemeSayisi, 'boş telefon hesaptaki yedeği ezmez');
  await page.locator('#yd-kart [data-k="evet"]').click();
  await waitText(page, '#yd-onizle', /Bu yedekte: 1 makine projesi, son çalışma/, 15000);
  expect(/silinmez/.test(await page.locator('#yd-onizle').innerText()), 'birleştirme açıklaması');
  await Promise.all([page.waitForNavigation({ timeout: 20000 }), page.locator('#yd-onizle [data-y="yukle"]').click()]);
  await waitReady(page);
  expect((await page.evaluate(() => window.__app.parts.length)) === parca, 'son çalışma geri geldi (' + parca + ' parça)');
  expect(await page.evaluate(() => !!JSON.parse(localStorage.getItem('cizim:projects')).Masa), 'Masa projesi geri geldi');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:yedek')).teklif) === 'yuklendi', 'kart bir daha sorulmaz');
  await page.waitForTimeout(3600);
  expect(!(await page.locator('#yd-kart').count()), 'geri yüklemeden sonra kart yok');

  // 4) Yeni kurulumun ilk yedeği: hesaptaki eski yedek önce "önceki kurulum" olarak saklanır
  await act(page, 'add-sphere');
  await page.waitForTimeout(700);
  await act(page, 'projects'); await act(page, 'yedek-ac');
  await page.locator('#yd [data-y="yedekle"]').click();
  await waitText(page, '#yd-liste', /Önceki kurulumdan kalan yedek/, 20000);
  expect(log.includes('POST /copy') && depo.has(UID + '/once.gz'), 'once.gz kopyalandı');
  expect(JSON.parse(paket('once.gz').ls['cizim:auto']).snap === JSON.parse(p1.ls['cizim:auto']).snap, 'önceki yedek değişmeden saklandı');
  expect(JSON.parse(JSON.parse(paket('son.gz').ls['cizim:auto']).snap).parts.length === parca + 1, 'son yedek yeni parçayı içerir');
  await page.locator('#yd [data-y="kapat"]').click();
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.startsWith(SB + '/storage/v1/')));
}, { view: { ...DESK, yedek: true }, allowErr: [/Failed to load resource: the server responded with a status of 400/] });

await T('Makine elemanları → üreticinin STEP modeli: dosya seçilir, parça modelin yanına ve zemine konur, Montaj sekmesi açılır', 'C-StepYanina', async (a) => {
  const { page } = a;
  await tab(page, 'occt');
  await act(page, 'oc-model');
  await waitText(page, '#tabbody', /Geçerli katı|Sorunlu geometri|⚠/, 120000);
  const step = await download(page, () => act(page, 'oc-step-out'));
  expect(/^ISO-10303-21;/.test(step.text), 'STEP');
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'elemanlar'); await page.waitForSelector('#elm');
  expect(/üreticinin STEP modeli/.test(await page.locator('#elm').innerText()), 'STEP bölümü');
  await choose(page, () => page.locator('#elm [data-a="step"]').click(), tmp('uretici.step', step.text));
  await page.waitForFunction((n) => window.__app.parts.length > n, n0, { timeout: 60000 });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const A = window.__app, P = A.parts, q = P[P.length - 1]; A.lastClean.computeBoundingBox();
    const others = P.slice(0, -1).filter((o) => !o.hidden); return { type: q.type, y: q.y, x: q.x, tip: document.getElementById('tipcard')?.innerText || '', mate: /Kalıcı eşleşme/.test(document.getElementById('tabbody')?.innerText || ''), n: others.length }; });
  expect(r.type === 'mesh' && Math.abs(r.y) < 1e-6 && r.x > 0, 'zemine, yanına: ' + JSON.stringify(r));
  expect(r.mate && /Yüzü yüze oturt/.test(r.tip), 'Montaj sekmesi ve ipucu: ' + JSON.stringify(r));
  expect(!(await page.locator('#elm').count()), 'pencere kapandı');
});

await T('Örnek plastik ekstrüder: hazır motorlar ve ayaklar yerinde, vida kovanın içinde, sunum görünümünde hatasız çizilir, usta gözünde kritik yok', 'V-Ekstruder', async (a) => {
  const { page } = a;
  await act(page, 'guide'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-ex="ekstruder"]').click()); await ornekAc(page);
  await page.waitForFunction(() => window.__app.parts.length > 150 && window.__app.lastClean, null, { timeout: 180000 });
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => {
    const P = window.__app.parts, bul = (re) => P.find((q) => re.test(q.name));
    const el = P.filter((q) => q.eleman).map((q) => q.eleman.ad);
    const m = bul(/^IEC 132M B5 motor$/), kovan = bul(/^Kovan \(nitrürlü\)/), vida = bul(/^Vida gövdesi/), kanat = bul(/^Vida kanadı/);
    return { el: [...new Set(el)], ayak: el.filter((x) => x === 'Ayarlı ayak M16').length, m: m && { x: m.x, y: m.y }, kovan: kovan && { di: kovan.di, y: kovan.y, z: kovan.z }, vida: vida && { d: vida.d, y: vida.y, z: vida.z }, kanat: kanat && { type: kanat.type, path: kanat.path, pitch: kanat.pitch, hr: kanat.hr }, sub: P.filter((q) => q.op === 'sub').length };
  });
  expect(r.el.includes('IEC 132M B5 motor') && r.el.includes('IEC 71M B14 motor') && r.ayak === 6, 'elemanlar: ' + JSON.stringify(r));
  // 132M B5 flanşı (P 300) redüktör fenerliğinde: motor ekseni y = 1180, gövde redüktörün arkasına (+X) uzanır
  expect(Math.abs(r.m.y - 1030) < 1 && r.m.x > 850, 'motor yeri: ' + JSON.stringify(r.m));
  // vida kovan ekseninde ve kovan deliğinden ince (Ø34 gövde, kanat dış çapı Ø44,6 < kovan Ø45)
  expect(r.kanat && r.kanat.type === 'sweep' && r.kanat.path === 'helix' && r.kanat.pitch === 45 && r.vida.d < r.kovan.di && r.vida.y === r.kovan.y && r.vida.z === r.kovan.z, 'vida: ' + JSON.stringify(r));
  await page.waitForTimeout(2500);
  const usta = await page.evaluate(() => { const c = document.getElementById('usta-chip'); return c && c.style.display !== 'none' ? c.textContent : ''; });
  expect(!/kritik/.test(usta), 'usta gözü: ' + usta);
  // sunum görünümü: boyalı yüzey dokusu ve gölgeyle çizilir, konsolda hata yok; oyuk hayaletleri (kırmızı) gösterilmez
  const hata = []; const dinle = (e) => hata.push(String(e.message || e)); page.on('pageerror', dinle);
  await tab(page, 'view'); await act(page, 'sunum'); await page.waitForTimeout(2500);
  const s = await page.evaluate(() => window.__app.settings.gorunum);
  page.off('pageerror', dinle);
  expect(s === 'sunum' && !hata.length, 'sunum: ' + s + ' ' + hata.join(' | '));
  // köşe gölgesi düğmesi ve yüksek kaliteli resim: ekrandan büyük, boş değil (piksellerde renk çeşitliliği var)
  expect(/Köşe gölgesi: açık/.test(await body(page)), 'köşe gölgesi düğmesi');
  const hq = await page.evaluate(() => {
    const c = window.__app.hqResimCanvas(), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, renk = new Set();
    for (let i = 0; i < d.length; i += 4 * 101) renk.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
    return { w: c.width, h: c.height, vw: document.getElementById('view').clientWidth, renk: renk.size };
  });
  expect(hq.w > hq.vw && hq.renk > 25, 'yüksek kaliteli resim: ' + JSON.stringify(hq));
  // kesit: kapak (parça renginde taralı kesit yüzü) kurulur ve açılır; kapatınca kapanır
  await act(page, 'sec-toggle'); await page.waitForTimeout(800);
  const k1 = await page.evaluate(() => window.__app.kapakDurum());
  const hk = []; page.on('pageerror', (e) => hk.push(String(e.message || e)));
  await page.waitForTimeout(800);
  await act(page, 'sec-toggle'); await page.waitForTimeout(500);
  const k2 = await page.evaluate(() => window.__app.kapakDurum());
  expect(k1.kurulu && k1.acik && !k2.acik && !hk.length, 'kesit kapağı: ' + JSON.stringify([k1, k2, hk]));
  const ms = await page.evaluate(() => { const A = window.__app; A.parts.forEach((q) => { q.__soguk = 1; }); const t = performance.now(); A.refreshAll(false); const d = performance.now() - t; A.parts.forEach((q) => { delete q.__soguk; }); return Math.round(d); });
  expect(ms < 20000, 'soğuk yeniden çizim ' + ms + ' ms');
  await act(page, 'sunum'); await page.waitForTimeout(500);
});

await T('Örnek yatay paketleme makinesi: yüklenir ve çizilir; motorlar, redüktörler, UCF yataklar ve ayaklar yerinde; dişliler ve makaralar var; usta gözünde kritik yok', 'V-Paketleme', async (a) => {
  const { page } = a;
  await act(page, 'guide'); await page.waitForTimeout(300);
  expect(await page.locator('[data-ex="paketleme"]').count() === 1, 'örnek listede');
  await page.evaluate(() => document.querySelector('[data-ex="paketleme"]').click()); await ornekAc(page);
  await page.waitForFunction(() => window.__app.parts.length > 300 && window.__app.lastClean, null, { timeout: 240000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const P = window.__app.parts, el = P.filter((q) => q.eleman).map((q) => q.eleman.ad);
    return { el: [...new Set(el)], ucf: el.filter((x) => /UCF/.test(x)).length, ayak: el.filter((x) => /Ayarlı ayak/.test(x)).length, disli: P.filter((q) => q.gear).length, makara: P.filter((q) => /makarası .*Ø79,8/.test(q.name || '')).length, cene: P.filter((q) => /kaynak çenesi/.test(q.name || '')).length, n: window.__app.lastClean.attributes.position.count };
  });
  expect(r.el.some((x) => /servo/i.test(x)) && r.el.some((x) => /Planet/i.test(x)) && r.el.some((x) => /kaplin/i.test(x)) && r.el.some((x) => /NMRV/.test(x)) && r.ucf === 12 && r.ayak === 10, 'elemanlar: ' + JSON.stringify(r));
  expect(r.disli === 13 && r.makara === 6 && r.cene === 4 && r.n > 50000, 'parçalar: ' + JSON.stringify(r));
  expect(await page.evaluate(() => window.__app.montajKipi()), 'çok parçalı örnek montaj kipinde (parçalar birleştirilmez)');
  await page.waitForTimeout(2500);
  const usta = await page.evaluate(() => { const c = document.getElementById('usta-chip'); return c && c.style.display !== 'none' ? c.textContent : ''; });
  expect(!/kritik/.test(usta), 'usta gözü: ' + usta);
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Hız: büyük makinede (paketleme, 644 parça) görünüş değişince parça geometrileri baştan kurulmaz; tek parça düzenlenince yalnız o kurulur; sunum ön hazırlığı görünüşü değiştirmez', 'V-Hiz', async ({ page }) => {
  await act(page, 'guide');
  await page.evaluate(() => document.querySelector('[data-ex="paketleme"]').click()); await ornekAc(page);
  await page.waitForFunction(() => window.__app.parts.length > 300 && window.__app.lastClean, null, { timeout: 240000 });
  await page.waitForTimeout(800);
  const ilk = await page.evaluate(() => ({ n: window.__app.fircaKurulan(), v: window.__app.lastClean.attributes.position.count }));
  // derinlik çözünürlüğü (telefonda 16 bit): kamera modelin dışındayken yakın kesme düzlemi modele yakın olmalı
  const yk = await page.evaluate(() => { const A = window.__app; return { near: A.camera.near, d: A.camera.position.distanceTo(A.controls.target) }; });
  expect(yk.near > yk.d / 40, 'yakın kesme düzlemi çok yakın (yansıma telefonda kırık çıkar): ' + JSON.stringify(yk));
  // modelin dışındaki bir nesne (ör. montaj, ölçü, CAM yolu) kameraya yakınsa kırpılmamalı
  const dis = await page.evaluate(async () => {
    const A = window.__app, T = A.THREE, cam = A.camera, sc = cam.parent || A.modelMesh.parent.parent;
    const yon = new T.Vector3(); cam.getWorldDirection(yon);
    const m = new T.Mesh(new T.BoxGeometry(10, 10, 10), new T.MeshBasicMaterial()); m.position.copy(cam.position).addScaledVector(yon, 300); m.updateMatrixWorld();
    let s = A.modelMesh; while (s.parent) s = s.parent; s.add(m);
    await new Promise((r) => setTimeout(r, 600)); await new Promise((r) => requestAnimationFrame(r));
    const near = cam.near; s.remove(m); return { near };
  });
  expect(dis.near < 290, 'model dışındaki yakın nesne kırpılır: ' + JSON.stringify(dis));
  // ön hazırlık (sunum gölgelendiricileri): çizim görünüşünün ayarları aynen kalır
  const on = await page.evaluate(() => window.__app.sunumIsit());
  expect(on.tm === 0 && on.sh === false && on.env === false && !on.g, 'ön hazırlık görünüşü değiştirdi: ' + JSON.stringify(on));
  await tab(page, 'view');
  await act(page, 'sunum');
  await page.waitForFunction(() => window.__app.sunum.on, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const sonra = await page.evaluate(() => ({ n: window.__app.fircaKurulan(), v: window.__app.lastClean.attributes.position.count }));
  expect(sonra.n === ilk.n, 'sunumda parçalar yeniden kuruldu: ' + (sonra.n - ilk.n));
  expect(sonra.v === ilk.v, 'model geometrisi değişti: ' + ilk.v + ' → ' + sonra.v);
  await act(page, 'sunum'); await page.waitForTimeout(1200);
  expect(await page.evaluate(() => !document.body.classList.contains('sunum')), 'çizim görünümüne döndü');
  expect(await page.evaluate(() => window.__app.fircaKurulan()) === ilk.n, 'geri dönüşte de kurulmadı');
  // bir parçayı (ilk kutu) büyüt: yalnız o parça kurulur, model değişir
  const once = await page.evaluate(() => window.__app.fircaKurulan());
  const v0 = await page.evaluate(() => window.__app.lastClean.attributes.position.count);
  await page.evaluate(() => { const p = window.__app.parts.find((q) => q.type === 'box' && !q.aux && !(q.op === 'sub')); p.w = (+p.w || 10) * 1.5; p.rx = 17; window.__app.rebuild(); });
  await page.waitForTimeout(800);
  const fark = (await page.evaluate(() => window.__app.fircaKurulan())) - once;
  expect(fark === 1, 'tek parça düzenlemesinde kurulan: ' + fark);
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 0), 'model çizildi (' + v0 + ')');
});

await T('Örnek bantlı konveyör: gerçek elemanlar yerinde (motor mili NMRV sonsuz vidası ekseninde, UCF yatak eksenleri tambur ekseninde), model çizilir', 'V-Konveyor', async (a) => {
  const { page } = a;
  await act(page, 'guide'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-ex="konveyor"]').click()); await ornekAc(page);
  await page.waitForFunction(() => window.__app.parts.length > 50 && window.__app.lastClean, null, { timeout: 120000 });
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => {
    const P = window.__app.parts, kutu = (q) => ({ x: q.x, y: q.y, z: q.z, h: q.h });
    return { n: P.length, el: P.filter((q) => q.eleman).map((q) => q.eleman.ad), mil: kutu(P.find((q) => /80M B14 motor · mil/.test(q.name))), ucf: P.filter((q) => /^UC205 rulman/.test(q.name)).map(kutu) };
  });
  expect(r.el.filter((x) => x === 'UCF205').length === 4 && r.el.includes('NMRV 063') && r.el.includes('IEC 80M B14 motor') && r.el.filter((x) => /Sigma/.test(x)).length === 8, 'elemanlar: ' + JSON.stringify(r.el));
  // motor mili dikey, NMRV063 sonsuz vida ekseni x = 900 + 63, z = 350
  expect(Math.abs(r.mil.x - 963) < 0.5 && Math.abs(r.mil.z - 350) < 3, 'motor mili eksende (z kutusunu kama 2 mm kaydırır): ' + JSON.stringify(r.mil));
  expect(r.ucf.length === 4 && r.ucf.every((u) => Math.abs(u.y + u.h / 2 - 745) < 0.5), 'yatak eksenleri tambur ekseninde: ' + JSON.stringify(r.ucf));
  // tahrik milinde DIN 6885 kama ve kanalı redüktör deliğinde; kılavuz tutucularda ayar için uzun delik; rulo millerinde imbus cıvata + pul
  const kk = await page.evaluate(() => { const P = window.__app.parts; return { kanal: P.filter((q) => /^Kama kanalı 8/.test(q.name)).length, kama: P.filter((q) => /^Kama DIN 6885-1 A 8×7×90/.test(q.name)).map((q) => [q.x, q.z, q.type]), slot: P.filter((q) => /^Kılavuz ayar deliği/.test(q.name) && q.rv > 0).length, civ: P.filter((q) => /^ISO 4762 M6×12 imbus cıvata/.test(q.name) && q.eleman && q.eleman.tur === 'imbus').length, pul: P.filter((q) => /^DIN 9021 M6 geniş pul/.test(q.name)).length }; });
  expect(kk.kanal === 1 && kk.kama.length === 1 && Math.abs(kk.kama[0][1] - 350) < 1 && Math.abs(kk.kama[0][0] - (900 - 12)) < 0.6 && kk.slot === 6 && kk.civ === 4 && kk.pul === 4, 'kama / uzun delik / cıvata: ' + JSON.stringify(kk));
  // hız: 61 parçalı model yeniden çizimi (önce ~80 sn idi, telefonu donduruyordu)
  const ms = await page.evaluate(() => { const s = performance.now(); window.__app.refreshAll(false); return performance.now() - s; });
  expect(ms < 10000, 'yeniden çizim ' + Math.round(ms) + ' ms');
  // hacim: parçaların toplamını (57,8 dm³) aşamaz; bozuk birleştirme eskiden 67–160 dm³ veriyordu (çakışık yüzler)
  const h = await page.evaluate(() => { const P = window.__app.lastClean.attributes.position.array; let v = 0; for (let i = 0; i + 8 < P.length; i += 9) v += P[i] * (P[i + 4] * P[i + 8] - P[i + 5] * P[i + 7]) - P[i + 1] * (P[i + 3] * P[i + 8] - P[i + 5] * P[i + 6]) + P[i + 2] * (P[i + 3] * P[i + 7] - P[i + 4] * P[i + 6]); return v / 6; });
  expect(h > 55e6 && h < 57.8e6, 'model hacmi ' + Math.round(h));
  // tek parça değişince yalnız onun girdiği işlemler yeniden yapılır; hepsi değişince (soğuk) de makul
  const t = await page.evaluate(() => {
    const A = window.__app, p = A.parts.find((q) => q.name === 'Kumanda panosu');
    p.x += 5; let s = performance.now(); A.refreshAll(false); const tek = performance.now() - s; p.x -= 5; A.refreshAll(false);
    A.parts.forEach((q) => { q.__soguk = 1; }); s = performance.now(); A.refreshAll(false); const soguk = performance.now() - s; A.parts.forEach((q) => { delete q.__soguk; });
    return { tek: Math.round(tek), soguk: Math.round(soguk) };
  });
  expect(t.tek < 2500 && t.soguk < 8000, 'süreler ' + JSON.stringify(t));   // derlenmiş kodlu CI koşucusunda tek parça 1,6 sn görüldü
  // Ağırlık sekmesi: eskiden 5 sn donuyordu (sacdan geçen millerde CSG; CI yazılım GL'de çizim payı: ~11 sn, yerelde ~6 sn); hacim parçaların toplamını aşamaz (eskiden 66,6 dm³)
  const tw = Date.now(); await tab(page, 'wgt'); const wms = Date.now() - tw;
  const hv = await page.evaluate(() => { const m = document.querySelector('#tabbody').innerText.match(/Malzeme hacmi\s*([\d.]+),?(\d*) cm³/); return m ? Number(m[1].replace(/\./g, '') + '.' + (m[2] || '0')) : null; });
  expect(wms < 20000 && hv > 50000 && hv < 57800, 'ağırlık sekmesi ' + wms + ' ms, hacim ' + hv + ' cm³');
  // Montaj planı: eskiden 13 sn donuyor, 32 sahte "çakışıyor" ve 78 soru çıkıyordu (mil geçiş delikleri, eleman içi parçalar,
  // iç içe kabuklu ağlarda ışın paritesi). Şimdi çakışma yok, elemanlar tek adımda, "Hepsi: kaynak" bütün soruları cevaplar
  await tab(page, 'asm');
  const ta = Date.now(); await act(page, 'as-go'); const asMs = Date.now() - ta;
  const asTxt = await body(page);
  expect(asMs < 30000 && /Çakışma, yön, erişim ya da sıra sorunu bulunmadı/.test(asTxt) && !/Parçalar çakışıyor/.test(asTxt), 'montaj ' + asMs + ' ms: ' + asTxt.slice(0, 3000));
  expect(/UCF205 gövde \(F205\) \+ UC205 rulman Ø25/.test(asTxt) && /IEC 80M B14 motor \+ IEC 80M B14 motor · mil Ø19/.test(asTxt) && /mil geçiş deliği/.test(asTxt), 'eleman tek adım, mil delikleri');
  await act(page, 'as-qa-0'); await page.waitForTimeout(300);
  expect(!/Bilgi gerekiyor/.test(await body(page)), 'hepsine tek cevap');
  // ağır kurulumdan sonra yazarken her tuşta değil, yazma durunca çizilir; son değer modele yansır
  // (4 düzenleme olayı: silme + 3 tuş; yavaş CI koşucusunda tuş arası gecikme bekleme süresini aşıp bir ara çizim olabilir)
  await page.evaluate(() => { const A = window.__app; A.parts.forEach((q) => { q.__soguk = 2; }); A.refreshAll(false); A.parts.forEach((q) => { delete q.__soguk; }); });
  await page.locator('#chips .chip', { hasText: 'Kumanda panosu' }).first().click(); await page.waitForTimeout(300);
  await tab(page, 'dims');
  const inp = page.locator('#tabbody input[data-k="w"]').first();
  const r0 = await page.evaluate(() => { const A = window.__app; A.parts.forEach((q) => { q.__soguk = 3; }); A.refreshAll(false); A.parts.forEach((q) => { delete q.__soguk; }); return A.rebuildCount; });
  await inp.click(); await inp.fill(''); await inp.pressSequentially('321', { delay: 40 });
  const ara = await page.evaluate(() => window.__app.rebuildCount);
  await page.waitForTimeout(800);
  const son = await page.evaluate(() => ({ n: window.__app.rebuildCount, w: window.__app.parts.find((q) => q.name === 'Kumanda panosu').w }));
  expect(son.w === 321 && son.n - r0 <= 3 && ara - r0 <= 2, 'yazarken çizim sayısı: ' + JSON.stringify({ r0, ara, son }));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('AI Mühendis: panel açılır; araçlar cihazda gerçek veriyle çalışır (ekran, proje, montaj, rehber); öneri onaysız uygulanmaz, Uygula / Geri al çalışır; kısayol düğmesi sekmeyi açar; zararlı metin çalışmaz; izin kapanınca proje okunmaz', 'AI-Muhendis', async (a) => {
  const { page } = a;
  const istekler = [];
  const yanitlar = [
    { icerik: [{ type: 'text', text: 'Bakıyorum.' }, { type: 'tool_use', id: 'toolu_e1', name: 'ekran_durumu', input: {} }, { type: 'tool_use', id: 'toolu_p1', name: 'proje_ozeti', input: {} }, { type: 'tool_use', id: 'toolu_m1', name: 'montaj_kontrol', input: {} }, { type: 'tool_use', id: 'toolu_r1', name: 'rehber_ara', input: { sorgu: 'kalıp çıkma açısı' } }], bitis: 'tool_use' },
    null,   // ikinci yanıt, ilk kutunun kimliğiyle aşağıda kurulur
    { icerik: [{ type: 'text', text: '### Sonuç\n**Genişliği** 120 yapmayı önerdim. <img src=x onerror="window.__xss=1">\n- Uygula\'ya basarsan uygulanır.' }], bitis: 'end_turn' },
    { icerik: [{ type: 'tool_use', id: 'toolu_p2', name: 'proje_ozeti', input: {} }], bitis: 'tool_use' },
    { icerik: [{ type: 'text', text: 'Proje bilgisine iznim yok.' }], bitis: 'end_turn' },
  ];
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    istekler.push(body);
    let y = yanitlar.shift();
    if (y === null) {
      const id = body.parcaKimlikleri[0];
      y = { icerik: [{ type: 'tool_use', id: 'toolu_o1', name: 'model_duzenleme_oner', input: { notes: 'Genişlik 120', ops: [{ action: 'set', id, set: { w: 120 } }] } }, { type: 'tool_use', id: 'toolu_a1', name: 'arac_ac', input: { sekme: 'kalip', etiket: 'Kalıp sekmesini aç' } }], bitis: 'tool_use' };
    }
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => { localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })); localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam'); localStorage.removeItem('cizim:ai-onay'); });
  if (!(await page.evaluate(() => window.__app.parts.length))) await act(page, 'add-box');
  const w0 = await page.evaluate(() => window.__app.parts[0].w);
  // KVKK: yapay zekâ bilgilendirmesi. "Vazgeç" → onay yazılmaz; ilk gerçek gönderimde pencere istekten ÖNCE çıkar
  const onayMod = new URL('../ai-onay.js?v=20261210b', await page.evaluate(() => [...document.scripts].find((x) => /app\.js\?v=/.test(x.src)).src)).href;
  const red = page.evaluate((m) => import(m).then((x) => x.aiOnay()), onayMod);
  await page.waitForSelector('#ai-onay');
  expect(/Anthropic/.test(await page.locator('#ai-onay').innerText()) && /ABD/.test(await page.locator('#ai-onay').innerText()), 'bilgilendirme sağlayıcıyı ve ülkeyi yazar');
  await page.click('#ai-onay [data-a="hayir"]');
  expect((await red) === false && !(await page.evaluate(() => localStorage.getItem('cizim:ai-onay'))) && !(await page.locator('#ai-onay').count()), 'Vazgeç: gönderilmez, onay kaydedilmez');
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  expect(/Merhaba/.test(await page.locator('#muh').innerText()) && /Projemi görür/.test(await page.locator('#muh').innerText()), 'karşılama ve izin anahtarı');
  await page.fill('#muh-k', 'Bu modeli kalıpla üretmek istiyorum, genişliği 120 yap');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForSelector('#ai-onay', { timeout: 10000 });
  expect(istekler.length === 0, 'onaydan önce yapay zekâya istek gitmez');
  expect(await page.locator('#ai-onay [data-a="evet"]').isDisabled(), 'açık rıza kutusu işaretlenmeden gönder kapalı');
  expect(/yeterlilik kararı/.test(await page.locator('#ai-onay').innerText()) && /9\/6-a/.test(await page.locator('#ai-onay').innerText()), 'riskler ve hukuki dayanak yazılı');
  // rıza sunucuya kaydedilemezse (bağlantı / sunucu hatası) hiçbir şey gönderilmez, pencere açık kalır
  let rizaHata = true;
  const rizalar = [];
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/rest/v1/rpc/ai_riza_kaydet', async (r) => {
    rizalar.push({ body: JSON.parse(r.request().postData() || '{}'), auth: r.request().headers().authorization });
    if (rizaHata) return r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: 'true' });
  });
  await page.check('#ai-onay [data-a="riza"]');
  await page.click('#ai-onay [data-a="evet"]');
  await page.waitForFunction(() => /kaydedilemedi/.test(document.querySelector('#ai-onay [data-a="mesaj"]')?.textContent || ''), null, { timeout: 10000 });
  expect(istekler.length === 0 && !(await page.evaluate(() => localStorage.getItem('cizim:ai-onay'))), 'rıza kaydedilemeyince yapay zekâya istek gitmez');
  rizaHata = false;
  a.errors.splice(0, a.errors.length, ...a.errors.filter((e) => !/status of 500/.test(e)));   // bilerek verilen sunucu hatası
  await page.click('#ai-onay [data-a="evet"]');
  await page.waitForSelector('#muh [data-a="uygula"]', { timeout: 20000 });
  expect(rizalar.length === 2 && rizalar[1].body.p_durum === 'verdi' && rizalar[1].body.p_surum === '2026-12-10' && rizalar[1].auth === 'Bearer test-oturum', 'rıza sunucuya sürüm + durumla, oturumla yazıldı: ' + JSON.stringify(rizalar.at(-1)));
  expect(!!(await page.evaluate(() => localStorage.getItem('cizim:ai-onay-tarih'))), 'rıza tarihi cihazda tutulur');
  await page.waitForFunction(() => /Genişliği/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  expect(istekler.length === 3, 'üç tur: ' + istekler.length);
  expect(await page.evaluate(() => localStorage.getItem('cizim:ai-onay')) === '2026-12-10', 'onay bu cihazda hatırlanır');
  // ikinci istekte araç sonuçları gerçek uygulama verisiyle gitti
  const sonuc = Object.fromEntries(istekler[1].mesajlar[2].content.map((b) => [b.tool_use_id, JSON.parse(b.content.replace(/…\(kısaltıldı\)$/, '') || '{}')]));
  expect(sonuc.toolu_e1.acik_sekme && Array.isArray(sonuc.toolu_e1.sekmeler) && sonuc.toolu_e1.sekmeler.some((x) => x.anahtar === 'kalip') && typeof sonuc.toolu_e1.ekran_duzeni === 'string' && sonuc.toolu_e1.ekran_duzeni.includes('Rehber'), 'ekran durumu: ' + JSON.stringify(sonuc.toolu_e1).slice(0, 200));
  expect(sonuc.toolu_p1.parca_sayisi >= 1 && sonuc.toolu_p1.parcalar[0].box && sonuc.toolu_p1.parcalar[0].w === w0, 'proje özeti gerçek ölçüyle: ' + JSON.stringify(sonuc.toolu_p1).slice(0, 200));
  expect(Array.isArray(sonuc.toolu_m1.sorunlar) && typeof sonuc.toolu_m1.adim_sayisi === 'number', 'montaj motoru çalıştı: ' + JSON.stringify(sonuc.toolu_m1).slice(0, 200));
  expect(sonuc.toolu_r1.sonuc.length > 0 && sonuc.toolu_r1.sonuc.some((k) => /Kalıp/.test(k.baslik)), 'rehber gerçek konuyu buldu: ' + JSON.stringify(sonuc.toolu_r1).slice(0, 200));
  const k3 = istekler[2].mesajlar[istekler[2].mesajlar.length - 1].content;
  expect(k3.every((b) => b.type === 'tool_result' && !b.is_error), 'öneri ve kısayol araçları hatasız: ' + JSON.stringify(k3).slice(0, 300));
  // öneri henüz uygulanmadı
  const tx = await page.locator('#muh').innerText();
  expect(await page.evaluate(() => window.__app.parts[0].w) === w0 && /genişlik 80 → 120|genişlik [\d,]+ → 120/.test(tx), 'onaysız değişiklik yok, kartta eski → yeni değer: ' + tx.slice(-400));
  expect(await page.evaluate(() => !window.__xss && !document.querySelector('#muh img[src="x"]')), 'yapay zekâ metnindeki HTML çalışmadı');
  await page.locator('#muh [data-a="uygula"]').click();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__app.parts[0].w) === 120 && /Uygulandı/.test(await page.locator('#muh').innerText()), 'Uygula sonrası genişlik 120');
  await page.locator('#muh [data-a="geri"]').click();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__app.parts[0].w) === w0, 'Geri al eski ölçü');
  // kısayol düğmesi: Kalıp sekmesi
  await page.locator('#muh [data-a="ac"]').click();
  await page.waitForTimeout(300);
  if (await page.locator('#muh').count()) await page.locator('#muh [data-a="kapat"]').click();
  expect(await page.evaluate(() => window.__app.tab) === 'kalip', 'Kalıp sekmesi açıldı');
  // yeniden açınca konuşma duruyor; izin kapatılınca proje okunmaz ve karar notu gider
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  expect(/Genişliği/.test(await page.locator('#muh').innerText()) && /Geri alındı/.test(await page.locator('#muh').innerText()), 'konuşma saklandı');
  await page.locator('#muh [data-a="izin"]').click();
  expect(/Projemi görmez/.test(await page.locator('#muh').innerText()), 'izin kapandı');
  await page.fill('#muh-k', 'Projem hakkında ne düşünüyorsun?');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /iznim yok/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  const sonIstek = istekler[istekler.length - 1].mesajlar, izinsiz = JSON.parse(sonIstek[sonIstek.length - 1].content[0].content);
  expect(izinsiz.izin === false, 'izin kapalıyken proje özeti verilmedi');
  const soru = istekler[3].mesajlar[istekler[3].mesajlar.length - 1].content.map((b) => b.text || '').join(' ');
  expect(/geri aldı/.test(soru), 'önceki karar (geri alma) yapay zekâya not olarak gitti: ' + soru);
  await page.locator('#muh [data-a="kapat"]').click();
  await page.evaluate(() => { localStorage.removeItem('cizim:oturum'); localStorage.removeItem('cizim:muhendis:baglam'); });
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis') && !u.includes('/rest/v1/rpc/ai_riza_kaydet')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});


await T('AI Mühendis şase: 3B profil ve kaynak düğümleri okur; düğüm taşıma / profil ekleme / silme önerisini önizler, uygular ve geri alır', 'AI-Muhendis-Sase', async (a) => {
  const { page } = a;
  const istekler = [];
  await page.evaluate(() => {
    const frame = {
      id: 99001, type: 'frame', op: 'add', name: 'Deneme Şase', fr: 'serbest', pf: 'k40',
      dg: [[-500, 0], [-500, 150], [500, 150], [500, 0], [-500, 350], [500, 350]],
      ck: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 2]],
      fd: 600, fb: 'kose', fj: 'butt', x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0,
    };
    window.__app.parts.push(frame);
    window.__app.refreshAll(true);
  });
  await page.locator('#chips [data-sel="99001"]').click();
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    istekler.push(body);
    const n = istekler.length;
    const y = n === 1
      ? { icerik: [{ type: 'tool_use', id: 'toolu_sase', name: 'sase_analiz', input: {} }], bitis: 'tool_use' }
      : n === 2
        ? { icerik: [{ type: 'tool_use', id: 'toolu_sase_oneri', name: 'model_duzenleme_oner', input: { notes: 'Şase düğümü taşındı; çapraz eklendi ve gereksiz çubuk kaldırıldı.', ops: [
          { action: 'frame_move_node', id: 99001, node_id: 1, x: -500, y: 200 },
          { action: 'frame_add_member', id: 99001, start_node: 0, end_node: 2 },
          { action: 'frame_delete_member', id: 99001, member_index: 5 },
        ] } }], bitis: 'tool_use' }
        : { icerik: [{ type: 'text', text: 'Şase önerisi hazır. Önizleyip onaylayabilirsin.' }], bitis: 'end_turn' };
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => {
    localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam');
  });
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  await page.fill('#muh-k', 'Alt profil diğer alt profile eşit değil, şaseyi incele.');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForSelector('#muh [data-a="onizle"]', { timeout: 30000 });
  expect(istekler.length === 3, 'şase analizi ve öneri iki araç turunda çalıştı: ' + istekler.length);
  const aracSonucu = istekler[1].mesajlar.flatMap((m) => m.content || []).find((b) => b.type === 'tool_result' && b.tool_use_id === 'toolu_sase');
  const veri = aracSonucu ? JSON.parse(aracSonucu.content) : {};
  expect(veri.uyeler?.length > 0 && veri.uyeler.some((m) => m.baslangic && m.bitis && m.profil) && veri.kaynak_dugumler?.length > 0 && veri.kaynak_cubuklar?.length > 0, 'AI gerçek 3B üyeleri ve kaynak çizim indekslerini aldı: ' + JSON.stringify(veri).slice(0, 350));
  const before = await page.evaluate(() => { const p = window.__app.parts.find((q) => q.id === 99001); return { y: p.dg[1][1], ck: p.ck.length }; });
  expect(before.y === 150 && before.ck === 6, 'öneri onaydan önce modeli değiştirmedi');
  expect(/Şase düğümü|Şase profili/.test(await page.locator('#muh').innerText()), 'öneri kartında şase işlemleri açıkça gösterildi');
  await page.locator('#muh [data-a="onizle"]').click();
  await page.waitForSelector('#muh-onz');
  expect(await page.evaluate(() => window.__app.muhOnizleme && window.__app.parts.find((q) => q.id === 99001).dg[1][1] === 200), '3B önizleme önerilen düğümü gösterdi');
  expect(/değişen/.test(await page.locator('#muh-onz').innerText()), 'önizleme değişen geometriyi işaretledi');
  await page.locator('#muh-onz [data-o="uygula"]').click();
  await page.waitForTimeout(500);
  const applied = await page.evaluate(() => { const p = window.__app.parts.find((q) => q.id === 99001); return { y: p.dg[1][1], ck: p.ck }; });
  expect(applied.y === 200 && applied.ck.length === 6 && applied.ck.some((q) => q[0] === 0 && q[1] === 2), 'Uygula düğüm / çubuk değişikliklerini çizime işledi: ' + JSON.stringify(applied));
  await page.locator('#muh [data-a="geri"]').click();
  await page.waitForTimeout(400);
  const undone = await page.evaluate(() => { const p = window.__app.parts.find((q) => q.id === 99001); return { y: p.dg[1][1], ck: p.ck }; });
  expect(undone.y === 150 && undone.ck.length === 6 && !undone.ck.some((q) => q[0] === 0 && q[1] === 2), 'Geri al şaseyi eski hâline döndürdü');
  await page.locator('#muh [data-a="kapat"]').click();
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('AI Mühendis ayak (kullanıcının gerçek şikâyeti): "şasenin ayakları yok, ayak ekle" — hazır masa iskeleti okunur, dikme altlarına tek kartta 4 ayarlı ayak; son araçtan sonra boş yanıt hata vermez', 'AI-Muhendis-Ayak', async (a) => {
  const { page } = a;
  const istekler = [];
  await page.evaluate(() => {
    window.__app.parts.push({ id: 99101, type: 'frame', op: 'add', name: 'Konstrüksiyon', fr: 'table', pf: 'k40', fw: 1200, fd: 1000, fh: 750, fs: 150, fn: 3, fj: 'butt', x: 0, y: 200, z: 0, rx: 0, ry: 0, rz: 0, w: 30, l: 30, h: 20, d: 30, d2: 0, di: 20, r: 0, c: 0 });
    window.__app.refreshAll(true);
  });
  let veri = null;
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    istekler.push(body);
    const n = istekler.length;
    let y;
    if (n === 1) y = { icerik: [{ type: 'tool_use', id: 'toolu_s1', name: 'sase_analiz', input: {} }], bitis: 'tool_use' };
    else if (n === 2) {
      const ts = body.mesajlar.flatMap((m) => m.content || []).find((b) => b.type === 'tool_result' && b.tool_use_id === 'toolu_s1');
      veri = ts ? JSON.parse(ts.content) : {};
      const dy = veri.ayak_yerlesimi ? veri.ayak_yerlesimi.profil_alti_yukseklik.M12 : 0;
      const konumlar = (veri.dikme_alt_uclari || []).map((u) => ({ x: u.x, y: u.y - dy, z: u.z }));
      y = { icerik: [{ type: 'text', text: 'Masa iskeletinin 4 dikmesinin altına M12 ayarlı ayak öneriyorum.' }, { type: 'tool_use', id: 'toolu_a1', name: 'hazir_eleman_oner', input: { tur: 'ayak', olcu: 'M12', konumlar } }, { type: 'tool_use', id: 'toolu_g1', name: 'parca_goster', input: { id: 99101 } }], bitis: 'tool_use' };
    } else y = { icerik: [], bitis: 'end_turn' };   // kullanıcının gördüğü hata: araçtan sonra boş yanıt
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => {
    localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam');
  });
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  await page.fill('#muh-k', 'bu çizdiğim şasenin ayakları yok onlara ayak ekle');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForSelector('#muh [data-a="hazir-ekle"]', { timeout: 30000 });
  await page.waitForFunction(() => !/Düşünüyor|inceliyor/.test(document.querySelector('#muh').innerText), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const txt = await page.locator('#muh').innerText();
  expect(istekler.length === 3 && !/boş yanıt/.test(txt), 'boş son yanıt hata göstermedi: ' + istekler.length + ' ' + txt.slice(-300));
  expect(veri && !veri.hata && veri.tip === 'table' && veri.dikme_alt_uclari.length === 4 && veri.dikme_alt_uclari.every((u) => Math.abs(u.y - 200) < 0.5) && veri.ayak_yerlesimi.profil_alti_yukseklik.M12 > 50, 'hazır masa iskeleti okundu, 4 dikme altı: ' + JSON.stringify(veri).slice(0, 500));
  const xs = veri.dikme_alt_uclari.map((u) => Math.abs(u.x)), zs = veri.dikme_alt_uclari.map((u) => Math.abs(u.z));
  expect(xs.every((v) => v > 500 && v < 600) && zs.every((v) => v > 400 && v < 500), 'dikmeler köşelerde: ' + JSON.stringify(veri.dikme_alt_uclari));
  expect(/× 4/.test(txt), 'tek kart, 4 adet');
  const once = await page.evaluate(() => window.__app.parts.length);
  await page.locator('#muh [data-a="hazir-ekle"]').click();
  await page.waitForTimeout(800);
  const ek = await page.evaluate(() => window.__app.parts.filter((q) => q.eleman && q.eleman.tur === 'ayak').map((q) => [q.x, q.y, q.z, q.h]));
  expect(ek.length === 4, 'dört ayak eklendi: ' + JSON.stringify(ek));
  // ayakların mili dikme ekseninde (x, z) ve üst somunu profilin altında
  const dk = veri.dikme_alt_uclari;
  expect(ek.every(([x, , z]) => dk.some((u) => Math.abs(u.x - x) < 1 && Math.abs(u.z - z) < 1)), 'ayaklar dikme eksenlerinde');
  await page.locator('#muh [data-a="geri"]').click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__app.parts.filter((q) => q.eleman && q.eleman.tur === 'ayak').length) === 0 && (await page.evaluate(() => window.__app.parts.length)) === once, 'tek Geri al dört ayağı birden kaldırdı');
  await page.locator('#muh [data-a="kapat"]').click();
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('AI Mühendis arka planda: çalışırken ✕ yapay zekâyı durdurmaz, panel küçülür (model izlenir), köşedeki çip durumu gösterir, dokununca cevapla geri açılır; boşken ✕ kapatır', 'AI-Muhendis-Arka', async (a) => {
  const { page } = a;
  const istekler = [];
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    istekler.push(1);
    const n = istekler.length;
    await new Promise((ok) => setTimeout(ok, 1500));
    const y = n === 1 ? { icerik: [{ type: 'tool_use', id: 'toolu_p1', name: 'proje_ozeti', input: {} }], bitis: 'tool_use' } : { icerik: [{ type: 'text', text: 'Projede 2 parça var, ikisi de düzgün.' }], bitis: 'end_turn' };
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => {
    localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam');
  });
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  await page.fill('#muh-k', 'projemi incele');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForTimeout(400);
  await page.locator('#muh [data-a="kapat"]').click();
  await page.waitForTimeout(300);
  const ara = await page.evaluate(() => ({ panel: !!document.getElementById('muh'), gorunur: !!document.getElementById('muh') && getComputedStyle(document.getElementById('muh')).display !== 'none', cip: document.getElementById('muh-cip') && document.getElementById('muh-cip').textContent }));
  expect(ara.panel && !ara.gorunur && /AI çalışıyor/.test(ara.cip || ''), 'çalışırken ✕: panel küçüldü, çip çalışıyor diyor: ' + JSON.stringify(ara));
  // bu sırada model kullanılabilir: çizim alanı görünür ve tıklanabilir
  expect(await page.evaluate(() => { const v = document.getElementById('view'); const r = v.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + 40); return !!e && (e === v || v.contains(e)); }), 'model ekranı açık');
  await page.waitForFunction(() => /cevap verdi/.test((document.getElementById('muh-cip') || {}).textContent || ''), null, { timeout: 15000 });
  expect(istekler.length === 2, 'yapay zekâ işi bitirdi (araç turu + cevap): ' + istekler.length);
  await page.locator('#muh-cip').click();
  await page.waitForTimeout(300);
  const son = await page.evaluate(() => ({ gorunur: getComputedStyle(document.getElementById('muh')).display !== 'none', cip: !!document.getElementById('muh-cip'), metin: document.getElementById('muh').innerText }));
  expect(son.gorunur && !son.cip && /Projede 2 parça var/.test(son.metin) && !/durdur/i.test(son.metin.replace('■ Durdur', '')), 'çipe dokununca cevapla açıldı: ' + JSON.stringify(son).slice(0, 300));
  await page.locator('#muh [data-a="kapat"]').click();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => !document.getElementById('muh') && !document.getElementById('muh-cip')), 'boşken ✕ paneli kapattı');
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('AI Mühendis şase (kullanıcının gerçek şikâyeti): "alt profil diğer alt profile eşit değil" — şase seçili değilken okunur, 350 / 150 mm farkı ölçüyle gelir; eşitleme önerisi uygulanınca bütün alt kuşaklar aynı yükseklikte, düğümler birleşir, geri al döner', 'AI-Muhendis-Sase', async (a) => {
  const { page } = a;
  const istekler = [];
  await page.evaluate(() => {
    window.__app.parts.push({ id: 99002, type: 'frame', op: 'add', name: 'Kullanıcı şasesi', fr: 'serbest', pf: 'k40', fd: 600, fb: 'kose', fj: 'butt',
      dg: [[-350, 50], [-350, 1050], [400, 1050], [400, 150], [400, 50], [-350, 350], [400, 350]],
      ck: [[0, 1], [1, 2], [2, 6], [6, 3], [3, 4], [5, 6]], x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 });
    window.__app.parts.splice(0, window.__app.parts.length, ...window.__app.parts.filter((q) => q.id === 99002));
    window.__app.refreshAll(true);
  });
  await page.keyboard.press('Escape');
  expect(!(await page.evaluate(() => window.__app.hasSel)), 'hiçbir parça seçili değil (kullanıcının ekranındaki gibi)');
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    istekler.push(body);
    const n = istekler.length;
    const y = n === 1
      ? { icerik: [{ type: 'tool_use', id: 'toolu_s1', name: 'sase_analiz', input: {} }], bitis: 'tool_use' }
      : n === 2
        ? { icerik: [{ type: 'text', text: 'Ön alt kuşak 350 mm, sağ yandaki derinlik bağlantısı 150 mm; sol yanda alt seviyede bağlantı yok. Hepsini 350 mm yapmayı öneriyorum.' },
          { type: 'tool_use', id: 'toolu_s2', name: 'model_duzenleme_oner', input: { notes: 'Alt kuşakları 350 mm\'de eşitle', ops: [
            { action: 'frame_move_node', id: 99002, node_id: 3, x: 400, y: 350 },
            { action: 'frame_delete_member', id: 99002, member_index: 0 },
            { action: 'frame_add_member', id: 99002, start_node: 0, end_node: 5 },
            { action: 'frame_add_member', id: 99002, start_node: 5, end_node: 1 },
          ] } }], bitis: 'tool_use' }
        : { icerik: [{ type: 'text', text: 'Önizleyip onaylayabilirsin.' }], bitis: 'end_turn' };
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => {
    localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam');
  });
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  await page.fill('#muh-k', 'çizdiğim şasenin alt profili diğer alt profile eşit değil');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForSelector('#muh [data-a="onizle"]', { timeout: 30000 });
  const sonuc = istekler[1].mesajlar.flatMap((m) => m.content || []).find((b) => b.type === 'tool_result' && b.tool_use_id === 'toolu_s1');
  const veri = sonuc ? JSON.parse(sonuc.content) : {};
  const alt = (veri.seviyeler || []).filter((s) => s.y_mm < 600);
  expect(veri.parca_id === 99002, 'seçim yokken projedeki tek şase okundu: ' + JSON.stringify(veri).slice(0, 200));
  expect(JSON.stringify(alt.map((s) => s.y_mm)) === '[150,350]' && alt[0].derinlik_baglantilari[0]?.taraf === 'sağ' && alt[1].on_yataylar.length === 1,
    'AI 150 ve 350 mm seviyelerini ve hangi tarafta olduğunu gördü: ' + JSON.stringify(alt));
  expect(veri.kaynak_dugumler.find((d) => d.dugum_index === 5)?.ortasina_degdigi_cubuk === 0, 'sol dikmenin ortasına değen bağlantısız düğüm işaretli');
  const lower = async () => page.evaluate(() => {
    const p = window.__app.parts.find((q) => q.id === 99002);
    return { dg: p.dg.length, y: window.__app.frameCalc(p).members.filter((m) => m.role !== 'Dikme' && Math.max(m.a[1], m.b[1]) < 600).map((m) => Math.round(m.a[1])) };
  });
  const once = await lower();
  expect(once.dg === 7 && JSON.stringify(once.y.sort((x, y) => x - y)) === '[100,300,300,300]', 'önce: alt kuşaklar farklı yükseklikte: ' + JSON.stringify(once));
  await page.locator('#muh [data-a="onizle"]').click();
  await page.waitForSelector('#muh-onz');
  await page.locator('#muh-onz [data-o="uygula"]').click();
  await page.waitForTimeout(500);
  const sonra = await lower();
  expect(sonra.dg === 6 && sonra.y.length === 4 && sonra.y.every((v) => v === 300), 'Uygula sonrası dört alt kuşak (ön, arka, sol, sağ) aynı yükseklikte, üst üste gelen düğüm birleşti: ' + JSON.stringify(sonra));
  await page.locator('#muh [data-a="geri"]').click();
  await page.waitForTimeout(400);
  const geri = await lower();
  expect(geri.dg === 7 && JSON.stringify(geri.y.sort((x, y) => x - y)) === '[100,300,300,300]', 'Geri al eski şaseyi döndürdü: ' + JSON.stringify(geri));
  await page.locator('#muh [data-a="kapat"]').click();
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('AI Mühendis internetsiz: internet yokken soru telefondaki hesaplarla cevaplanır ve bekler, internet gelince kendiliğinden gider; kredi bitince ve ücretli değilken de yerel cevap (montaj, rehber); başarısız soru konuşmaya girmez', 'AI-Muhendis-internetsiz', async (a) => {
  const { page, ctx } = a;
  const istekler = [];
  const yanitlar = [
    { status: 200, body: { ok: true, icerik: [{ type: 'text', text: 'Yapay zekâ cevabı: ağırlık kontrol edildi.' }], bitis: 'end_turn' } },
    { status: 502, body: { error: 'Yapay zekâ şu an kullanılamıyor (bakımda). Uygulamanın diğer bölümleri çalışıyor; biraz sonra tekrar dene.' } },
    { status: 403, body: { error: 'Yapay zekâ özellikleri ücretli paketlerde ve deneme süresinde kullanılabilir.', kod: 'ucretli' } },
  ];
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    istekler.push(JSON.parse(r.request().postData() || '{}'));
    const y = yanitlar.shift();
    await r.fulfill({ status: y.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(y.body) });
  });
  await page.evaluate(() => { localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })); localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:v1:bekleyen'); localStorage.removeItem('cizim:muhendis:baglam'); });
  if (!(await page.evaluate(() => window.__app.parts.length))) await act(page, 'add-box');
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  // 1) internet yok
  await ctx.setOffline(true);
  await page.fill('#muh-k', 'Modelin ağırlığı ne kadar?');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /Toplam: [\d.,]+ kg/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  let t = await page.locator('#muh').innerText();
  expect(/İnternet yok/.test(t) && /Soru bekliyor/.test(t), 'yerel cevap ve bekleme notu: ' + t.slice(-400));
  expect(istekler.length === 0, 'internet yokken istek gitmedi');
  expect(await page.evaluate(() => localStorage.getItem('cizim:muhendis:v1:bekleyen')) === 'Modelin ağırlığı ne kadar?', 'bekleyen soru saklandı');
  // 2) internet geldi: soru kendiliğinden gider
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => /Yapay zekâ cevabı/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  expect(istekler.length === 1, 'bir istek: ' + istekler.length);
  const son = istekler[0].mesajlar[istekler[0].mesajlar.length - 1];
  expect(son.role === 'user' && son.content.some((b) => b.type === 'text' && b.text === 'Modelin ağırlığı ne kadar?'), 'bekleyen soru gönderildi: ' + JSON.stringify(son).slice(0, 200));
  t = await page.locator('#muh').innerText();
  expect(!/Soru bekliyor/.test(t) && await page.evaluate(() => localStorage.getItem('cizim:muhendis:v1:bekleyen')) === null, 'bekleme bitti');
  // 3) kredi bitti (bakımda): montaj sorusu telefonda cevaplanır, soru konuşmaya girmez
  await page.fill('#muh-k', 'Bu modelde çakışan parça var mı?');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /Montaj ve çakışma/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  t = await page.locator('#muh').innerText();
  expect(/Yapay zekâ şu an kullanılamıyor/.test(t) && !/\(Bu soru yanıtlanamadı\.\)/.test(t), 'kredi yok yerel cevap: ' + t.slice(-300));
  // 4) ücretli değil: nasıl yapılır sorusu rehberden
  await page.fill('#muh-k', 'Sac açınımı nasıl alınır?');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /Rehberden/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  expect(/ücretli paketlerde/.test(await page.locator('#muh').innerText()), 'ücretli başlığı');
  expect(istekler.length === 3, 'üç istek: ' + istekler.length);
  // yerel cevaplanan sorular yapay zekâ konuşmasına girmez (sonraki soruda karışıklık olmaz)
  await page.locator('#muh [data-a="kapat"]').click();
  const kon = await page.evaluate(() => JSON.parse(localStorage.getItem('cizim:muhendis:v1')).konusma);
  const sorular = kon.filter((m) => m.role === 'user').flatMap((m) => m.content.filter((b) => b.type === 'text').map((b) => b.text));
  expect(JSON.stringify(sorular) === JSON.stringify(['Modelin ağırlığı ne kadar?']), 'konuşmada yalnız yapay zekânın cevapladığı soru: ' + JSON.stringify(sorular));
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
}, { allowErr: [/Failed to load resource: the server responded with a status of (502|403)/] });

await T('AI Mühendis 2: PDF ve video eki (video cihazda karelere ayrılır), yük testi gerçek çözücüyle, öneri önizlemesi (kaydedilmez, geçmişe girmez, düzenleme engelli), önizlemeden Uygula', 'AI-Muhendis2', async (a) => {
  const { page } = a;
  const istekler = [];
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    istekler.push(body);
    const n = istekler.length, id = (body.parcaKimlikleri || [])[0];
    const y = n === 1 ? { icerik: [{ type: 'text', text: 'Resmi ve videoyu gördüm, yük testi yapıyorum.' }, { type: 'tool_use', id: 'toolu_y1', name: 'yuk_testi', input: { sabit: [{ yuz: '-y' }], yukler: [{ kuvvet_N: 1000, yon: '-x', yuz: '+y' }], hassasiyet: 'hizli' } }], bitis: 'tool_use' }
      : n === 2 ? { icerik: [{ type: 'tool_use', id: 'toolu_o9', name: 'model_duzenleme_oner', input: { notes: 'Genişlik 150', ops: [{ action: 'set', id, set: { w: 150 } }] } }], bitis: 'tool_use' }
      : { icerik: [{ type: 'text', text: 'Önerdim; önizleyebilirsin.' }], bitis: 'end_turn' };
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...y }) });
  });
  await page.evaluate(() => { localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })); localStorage.removeItem('cizim:muhendis:v1'); localStorage.removeItem('cizim:muhendis:baglam'); });
  if (!(await page.evaluate(() => window.__app.parts.length))) await act(page, 'add-box');
  await page.waitForTimeout(300);
  const w0 = await page.evaluate(() => window.__app.parts[0].w), h0 = await page.evaluate(() => window.__app.histLen);
  await act(page, 'muhendis');
  await page.waitForSelector('#muh textarea');
  const fx = (f) => path.join(ROOT, 'tests', 'fixtures', f);
  await page.locator('#muh-dosya').setInputFiles([fx('muh-teknik-resim.pdf'), fx('muh-video.webm')]);
  await page.waitForFunction(() => /1 PDF, 1 video/.test(document.getElementById('muh-durum').textContent), null, { timeout: 30000 });
  expect(/muh-teknik-resim\.pdf · 2 sf/.test(await page.locator('#muh-fotolar').innerText()), 'PDF eki sayfa sayısıyla: ' + await page.locator('#muh-fotolar').innerText());
  await page.fill('#muh-k', 'Bu resimdeki parça 1000 N taşır mı?');
  await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /önizleyebilirsin/.test(document.querySelector('#muh').innerText), null, { timeout: 120000 });
  // 1) ekler: PDF belge bloğu ve video kareleri gitti, bölüm makine
  const ilk = istekler[0], son = ilk.mesajlar[ilk.mesajlar.length - 1].content;
  const belge = son.filter((b) => b.type === 'document'), kare = son.filter((b) => b.type === 'image'), vy = son.find((b) => b.type === 'text' && /^\[Ek video/.test(b.text));
  expect(ilk.bolum === 'makine', 'bölüm: ' + ilk.bolum);
  expect(belge.length === 1 && belge[0].source.data.startsWith('JVBER') && belge[0].title === 'muh-teknik-resim.pdf', 'PDF belge bloğu');
  expect(kare.length === 4 && vy && /4 kare/.test(vy.text) && /3 sn/.test(vy.text), 'video 3 sn → 4 kare: ' + kare.length + ' ' + (vy && vy.text));
  expect(kare.every((b) => b.source.media_type === 'image/jpeg' && b.source.data.length > 1000), 'kareler gerçek JPEG');
  // 2) yük testi gerçek çözücüyle çalıştı
  const yt = JSON.parse(istekler[1].mesajlar[istekler[1].mesajlar.length - 1].content[0].content.replace(/…\(kısaltıldı\)$/, ''));
  expect(yt.sonuc && yt.sonuc.en_buyuk_gerilme_MPa > 0 && yt.sonuc.guvenlik_katsayisi > 0 && yt.sonuc.en_buyuk_sehim_mm > 0 && yt.model.eleman > 500 && yt.sonuc.denge_hatasi_yuzde < 2, 'yük testi sonucu: ' + JSON.stringify(yt).slice(0, 400));
  expect(/Yük testi yaptı/.test(await page.locator('#muh').innerText()), 'araç çipi');
  // ikinci istekte ekler bütçe içinde yeniden gitti (takip sorusunda da görülebilsin)
  expect(istekler[1].mesajlar[0].content.some((b) => b.type === 'document'), 'PDF sonraki turda da gider');
  // 3) önizleme: model kopyası çizilir, kaydedilmez, geçmişe girmez; düzenleme engelli
  await page.locator('#muh [data-a="onizle"]').click();
  await page.waitForSelector('#muh-onz');
  expect(await page.evaluate(() => window.__app.muhOnizleme && window.__app.parts[0].w === 150 && document.getElementById('muh').classList.contains('gizli')), 'önizleme açık, model 150, panel gizli');
  expect(/değişen/.test(await page.locator('#muh-onz').innerText()) && /genişlik [\d,]+ → 150/.test(await page.locator('#muh-onz').innerText()), 'şerit: ' + await page.locator('#muh-onz').evaluate((e) => e.innerHTML));
  await page.evaluate(() => document.getElementById('b-undo').click());   // önizlemede araç çubuğu çalışmaz
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.__app.muhOnizleme && window.__app.parts[0].w === 150), 'önizleme sırasında Geri al engellendi');
  const kayit = await page.evaluate(() => localStorage.getItem('cizim:auto') || '');
  expect(!/"w":150/.test(kayit), 'önizleme otomatik kayda girmedi');
  await page.locator('#muh-onz [data-o="kapat"]').click();
  await page.waitForTimeout(300);
  expect(await page.evaluate((w) => !window.__app.muhOnizleme && window.__app.parts[0].w === w && !document.getElementById('muh-onz') && !document.getElementById('muh').classList.contains('gizli'), w0), 'Kapat: model eski hâline döndü');
  expect(await page.evaluate(() => window.__app.histLen) === h0, 'önizleme geçmişe girmedi');
  // 4) önizlemeden Uygula
  await page.locator('#muh [data-a="onizle"]').click();
  await page.waitForSelector('#muh-onz');
  await page.locator('#muh-onz [data-o="uygula"]').click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => !window.__app.muhOnizleme && window.__app.parts[0].w === 150 && !document.getElementById('muh-onz')), 'önizlemeden uygulandı');
  expect(/Uygulandı/.test(await page.locator('#muh').innerText()) && await page.evaluate(() => window.__app.histLen) === h0 + 1, 'tek geri alma adımı');
  await page.locator('#muh [data-a="geri"]').click();
  await page.waitForTimeout(400);
  expect(await page.evaluate((w) => window.__app.parts[0].w === w, w0), 'Geri al');
  // 5) saklanan konuşmada PDF / video verisi yok
  await page.locator('#muh [data-a="kapat"]').click();
  const sak = await page.evaluate(() => localStorage.getItem('cizim:muhendis:v1') || '');
  expect(!sak.includes('JVBER') && !/"type":"image"/.test(sak) && /PDF ekledi/.test(sak), 'saklamada ek verisi yok');
  await page.evaluate(() => { localStorage.removeItem('cizim:oturum'); localStorage.removeItem('cizim:muhendis:v1'); });
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Yazıyla düzenle: "köşelere M6 havşa delik, ortaya kılavuz" → standart delikler ISO ölçüleriyle (Ø6,6, havşa, M8 kılavuz Ø6,8), modelden gerçekten oyulur', 'C-AiDelik', async (a) => {
  const { page } = a;
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/model-duzenle', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, result: { notes: 'İki köşeye M6 havşa, ortaya M8 kılavuz', ops: [
      { action: 'add', part: { type: 'hole', op: 'sub', kind: 'havsa', std: 'M6', axis: 'y', dir: -1, x: -20, y: 20, z: 0, through: true } },
      { action: 'add', part: { type: 'hole', op: 'sub', kind: 'havsa', std: 'M6', axis: 'y', dir: -1, x: 20, y: 20, z: 0, through: true } },
      { action: 'add', part: { type: 'hole', op: 'sub', kind: 'klavuz', std: 'M8', axis: 'y', dir: -1, x: 0, y: 20, z: 0, depth: 12 } },
    ] } }) });
  });
  await page.evaluate(() => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })));
  if (!(await page.evaluate(() => window.__app.parts.length))) await act(page, 'add-box');
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await act(page, 'ai-duzenle');
  await page.waitForSelector('#aid textarea');
  await page.fill('#aid-k', 'Köşelere M6 havşa delik, ortaya M8 kılavuz');
  await page.locator('#aid [data-a="uygula"]').click();
  await waitText(page, '#aid-res', /parça eklendi/, 15000);
  const yeni = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ type: q.type, op: q.op, d: q.d, d2: q.d2, name: q.name, hole: q.hole ? { label: q.hole.label, thread: q.hole.thread && q.hole.thread.olcu } : null })), n0);
  const ana = yeni.filter((q) => q.hole);
  expect(ana.length === 3 && ana.filter((q) => q.d === 6.6).length === 2 && ana.some((q) => q.d === 6.8 && q.hole.thread === 'M8'), 'delikler: ' + JSON.stringify(ana));
  expect(yeni.filter((q) => /havşa$/.test(q.name)).length === 2 && yeni.every((q) => q.op === 'sub'), 'havşa konileri: ' + JSON.stringify(yeni.map((q) => q.name)));
  expect(yeni.some((q) => /matkap ucu$/.test(q.name) && q.type === 'cone'), 'kör kılavuz deliğinde matkap ucu');
  await page.locator('#aid [data-a="kapat"]').click();
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/model-duzenle')));
});

await T('Yazıyla düzenle: "üstüne kapak ekle" → modelin özeti sunucuya gider, kapak dünya koordinatında eklenir, ölçü değişir; geri al eski hâline döndürür', 'C-AiDuzen', async (a) => {
  const { page } = a;
  let istek = null;
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/model-duzenle', async (r) => {
    istek = JSON.parse(r.request().postData() || '{}');
    const ilk = istek.parcalar[0];
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, result: { notes: 'Üst ağza 3 mm kapak eklendi', ops: [
      { action: 'add', name: 'Kapak', part: { type: 'revolve', op: 'add', axis: 'y', prof: [[0, 0], [12, 0], [12, 6], [0, 6]], x: 0, y: 200, z: 0 } },
      { action: 'set', id: ilk.id, set: { h: 33 } },
    ] } }) });
  });
  await page.evaluate(() => localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })));
  const n0 = await page.evaluate(() => window.__app.parts.length);
  if (!n0) await act(page, 'add-box');
  const once = await page.evaluate(() => JSON.stringify(window.__app.parts));
  await act(page, 'ai-duzenle');
  await page.waitForSelector('#aid textarea');
  await page.locator('#aid [data-a="ornek"]').first().click();
  expect(await page.locator('#aid-k').inputValue() === 'Üstüne kapak ekle', 'örnek komut yazıldı');
  const n1 = await page.evaluate(() => window.__app.parts.length);
  await page.locator('#aid [data-a="uygula"]').click();
  await page.waitForFunction((n) => window.__app.parts.length > n, n1, { timeout: 15000 });
  await waitText(page, '#aid-res', /1 parça eklendi · 1 parça değişti/, 10000);
  expect(istek && istek.komut === 'Üstüne kapak ekle' && istek.parcalar.length >= 1 && Array.isArray(istek.parcalar[0].box), 'istek: komut ve sınır kutulu özet ' + JSON.stringify(istek).slice(0, 200));
  const k = await page.evaluate(() => { const q = window.__app.parts[window.__app.parts.length - 1]; return { type: q.type, mode: q.mode, y: q.y, x: q.x, name: q.name, h0: window.__app.parts[0].h }; });
  expect(k.type === 'sketch' && k.mode === 'revolve' && k.y === 200 && k.x === 0 && k.name === 'Kapak' && k.h0 === 33, 'kapak eklendi, ölçü değişti: ' + JSON.stringify(k));
  expect(/Üst ağza 3 mm kapak/.test(await page.locator('#aid-res').innerText()), 'yapay zekâ notu görünür');
  await page.locator('#aid-geri').click();
  await page.waitForFunction((s) => JSON.stringify(window.__app.parts) === s, once, { timeout: 10000 });
  await page.locator('#aid [data-a="kapat"]').click();
  expect(!(await page.$('#aid')), 'pencere kapandı');
  await page.evaluate(() => localStorage.removeItem('cizim:oturum'));
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/model-duzenle')));
});

await T('Mekatronik Mühendisliği: örnek dolum ünitesi uygun; uzun vida kritik devir hatası; rulman ve pnömatik kartı; PDF hesap raporu', 'M-Mekatronik', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('cizim:meka'));
  await tab(page, 'meka');
  await waitText(page, '#tabbody', /Mekatronik Mühendisliği/, 15000);
  expect(/✓ UYGUN/.test(await body(page)), 'örnek eksen uygun: ' + (await body(page)).slice(0, 300));
  // uzun vida + yüksek hız → kritik devir hatası
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mk="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await set('vida.L', 2500); await set('vida.v', 1);
  const b1 = await body(page);
  expect(/UYGUN DEĞİL/.test(b1) && /kritik devr/.test(b1), 'kritik devir hatası görünür');
  const pdf = await download(page, () => act(page, 'mk-pdf'));
  expect(/^%PDF/.test(pdf.text) && /\.pdf$/.test(pdf.name) && pdf.size > 1500, 'PDF hesap raporu: ' + pdf.name + ' ' + pdf.size);
  await act(page, 'mk-ornek'); expect(/✓ UYGUN/.test(await body(page)), 'örnek değerlere dönüldü');
  // rulman
  await act(page, 'mk-k-rulman'); await page.waitForTimeout(150);
  expect(/Rulman ömrü \(ISO 281\)/.test(await body(page)) && /L10h/.test(await body(page)), 'rulman kartı');
  // pnömatik: aşırı yük → öneri
  await act(page, 'mk-k-pnomatik'); await page.waitForTimeout(150);
  await set('pnomatik.yuk', 900);
  const b2 = await body(page);
  expect(/UYGUN DEĞİL/.test(b2) && /Uygun en küçük standart silindir: Ø63 \/ mil Ø20/.test(b2), 'pnömatik öneri: ' + b2.slice(0, 400));
});

await T('Mekatronik ürün ağacı: motor ekle → katalog değerleri → parçaya ve hesaba bağla → zayıf motor UYGUN DEĞİL; parça listesi (CSV); kütüphane; sayfa yenilenince proje ile geri gelir', 'M-Agac', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('cizim:meka'); localStorage.removeItem('cizim:meka-lib'); });
  await tab(page, 'meka');
  await act(page, 'mk-v-agac');
  await act(page, 'mk-add-motor');
  const fill = async (sel, v) => { const i = page.locator(`#tabbody [data-mki="${sel}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  const id = await page.evaluate(() => document.querySelector('#tabbody [data-mki$=".ad"]').dataset.mki.split('.')[0]);
  await fill(id + '.ad', 'Zayıf servo'); await fill(id + '.kod', 'ZS-100');
  await fill(id + '.deger.Jm', 0.00003); await fill(id + '.deger.Tn', 0.32); await fill(id + '.deger.Tmax', 0.95); await fill(id + '.deger.nmax', 3000);
  const pid = await page.evaluate(() => window.__app.parts[0].id);
  const ps = page.locator(`#tabbody [data-mki="${id}.partId"]`); await ps.selectOption(String(pid)); await ps.dispatchEvent('change'); await page.waitForTimeout(150);
  await act(page, 'mk-ed-0');
  const b0 = await body(page);
  expect(/Zayıf servo/.test(b0) && /🔗/.test(b0) && !/eksik:/.test(b0), 'motor kartı: ' + b0.slice(0, 300));
  await act(page, 'mk-lib-' + id);
  // hesaba bağla
  await act(page, 'mk-v-hesap');
  const sl = page.locator('#tabbody [data-mkb="vida.motor"]'); await sl.selectOption(id); await sl.dispatchEvent('change'); await page.waitForTimeout(200);
  const b1 = await body(page);
  expect(/UYGUN DEĞİL/.test(b1) && /Zayıf servo \(ZS-100\)/.test(b1), 'bağlı zayıf motor → uygun değil');
  // parça listesi
  await act(page, 'mk-v-liste');
  const b2 = await body(page);
  expect(/Zayıf servo/.test(b2) && /UYGUN DEĞİL/.test(b2), 'parça listesinde durum');
  const csv = await download(page, () => act(page, 'mk-csv'));
  expect(/ZS-100/.test(csv.text) && /UYGUN DEĞİL/.test(csv.text) && /\.csv$/.test(csv.name), 'CSV');
  const pdf = await download(page, () => act(page, 'mk-bompdf'));
  expect(/^%PDF/.test(pdf.text), 'parça listesi PDF');
  // proje kaydı: sayfa yenilenince ağaç ve bağ geri gelir; kütüphane cihazda
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-agac');
  const b3 = await body(page);
  expect(/Zayıf servo/.test(b3) && /Kütüphane \(1\)/.test(b3), 'yenileme sonrası ağaç + kütüphane: ' + b3.slice(0, 200));
  await act(page, 'mk-v-hesap');
  expect(/UYGUN DEĞİL/.test(await body(page)), 'bağ korunur');
});

await T('Mekatronik 3. aşama: kayışlı / kremayer / döner tabla / redüktör / mil kartları açılır ve sonuç verir; mil eğimi sınırı aşılınca UYGUN DEĞİL; redüktör ürün ağacından bağlanır', 'M-Asama3', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('cizim:meka'); });
  await tab(page, 'meka');
  for (const [k, re] of [['kayis', /Triger kayış/], ['kremayer', /Kremayer–pinyon/], ['tabla', /Döner tabla/], ['reduktor', /Redüktör seçimi/], ['mil', /Mil: eğilme/]]) {
    await act(page, 'mk-k-' + k); await page.waitForTimeout(150);
    const b = await body(page);
    expect(re.test(b) && /UYGUN/.test(b) && !/Eksik ya da geçersiz/.test(b), k + ' kartı: ' + b.slice(0, 200));
  }
  // mil: çapı küçült → eğim sınırı aşılır
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mk="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await set('mil.d', 18);
  const bm = await body(page);
  expect(/UYGUN DEĞİL/.test(bm) && /eğim/.test(bm), 'mil eğim hatası');
  // redüktör: ürün ağacından bağla
  await act(page, 'mk-v-agac'); await act(page, 'mk-add-reduktor');
  const id = await page.evaluate(() => document.querySelector('#tabbody [data-mki$=".ad"]').dataset.mki.split('.')[0]);
  for (const [f, v] of [['i', 10], ['eta', 0.95], ['Tmax', 30], ['T2N', 15], ['n1max', 4500]]) { const i = page.locator(`#tabbody [data-mki="${id}.deger.${f}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(80); }
  await act(page, 'mk-ed-0'); await act(page, 'mk-v-hesap'); await act(page, 'mk-k-reduktor');
  const sl = page.locator('#tabbody [data-mkb="reduktor.reduktor"]'); await sl.selectOption(id); await sl.dispatchEvent('change'); await page.waitForTimeout(200);
  const br = await body(page);
  expect(/UYGUN DEĞİL/.test(br) && /anma çıkış torku 15/.test(br), 'bağlı redüktör zayıf: ' + br.slice(0, 300));
  const pdf = await download(page, () => act(page, 'mk-pdf'));
  expect(/^%PDF/.test(pdf.text) && /reduktor\.pdf$/.test(pdf.name), 'redüktör raporu');
});

await T('Mekatronik 4. aşama elektrik: yük ekle → kesit / koruma / gerilim düşümü; uzun 24 V hatta ince kablo UYGUN DEĞİL; sürücü ürün ağacından gelir; tek hat şeması, kablo listesi, klemens planı, PDF; yenilemede korunur', 'M-Elektrik', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-elek');
  const ids = async () => page.evaluate(() => [...document.querySelectorAll('#tabbody [data-yuk]')].map((e) => e.dataset.yuk));
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mke="${k}"]`); if (await i.evaluate((e) => e.tagName) === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  const once = (await ids()).length;
  await act(page, 'mk-eadd-ac3'); await act(page, 'mk-eadd-dc');
  const [a3, dc] = (await ids()).slice(once);
  await set(`y.${a3}.ad`, 'Konveyör motoru'); await set(`y.${a3}.P`, 2200); await set(`y.${a3}.cos`, 0.82); await set(`y.${a3}.eta`, 0.85); await set(`y.${a3}.L`, 20);
  await set(`y.${dc}.ad`, 'Valf adası'); await set(`y.${dc}.P`, 48); await set(`y.${dc}.L`, 30);
  let b = await body(page);
  expect(/✓ UYGUN/.test(b) && /4G0,75/.test(b) && /2x2,5/.test(b), 'otomatik kesit: ' + b.slice(-900).replace(/\s+/g, ' '));
  expect(await page.locator('#tabbody svg line').count() > 10, 'tek hat şeması çizildi');
  await set(`y.${dc}.S`, 1.5);
  b = await body(page);
  expect(/UYGUN DEĞİL/.test(b) && /Gerilim düşümü %6,8/.test(b), 'ince kablo gerilim düşümü hatası');
  await set(`y.${dc}.S`, 0);
  // ürün ağacından sürücü: giriş akımı katalogdan bağlanır
  await act(page, 'mk-v-agac'); await act(page, 'mk-add-surucu');
  const sid = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mki$=".ad"]')].pop().dataset.mki.split('.')[0]);
  for (const [f, v] of [['U', 400], ['Ig', 3.2]]) { const i = page.locator(`#tabbody [data-mki="${sid}.deger.${f}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(80); }
  await act(page, 'mk-ed-0'); await act(page, 'mk-v-elek'); await act(page, 'mk-eagac');
  b = await body(page);
  expect(/🔗 3,2 A/.test(b), 'sürücü akımı ağaçtan bağlandı: ' + b.slice(0, 300));
  const kab = await download(page, () => act(page, 'mk-ekablo'));
  expect(/Konveyör motoru;4G0,75/.test(kab.text) && /kablo_listesi\.csv$/.test(kab.name), 'kablo listesi: ' + kab.text.slice(0, 200));
  const kle = await download(page, () => act(page, 'mk-eklemens'));
  expect(/-X2:1;\+24V/.test(kle.text) && /-X1:1;L1/.test(kle.text), 'klemens planı');
  const pdf = await download(page, () => act(page, 'mk-epdf'));
  expect(/^%PDF/.test(pdf.text) && /elektrik\.pdf$/.test(pdf.name), 'elektrik PDF');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-elek');
  b = await body(page);
  expect(/Konveyör motoru/.test(b) && /Valf adası/.test(b) && /🔗 3,2 A/.test(b), 'yenileme sonrası elektrik projesi');
});

await T('Mekatronik 5. aşama PLC: örnek dolum istasyonu → denetim temiz, adım şeması, ST ve PLCopen XML (iyi biçimli); bozuk koşul kodu durdurur; sinyal ekle / adım ekle / kilit; ürün ağacından G/Ç; yenilemede korunur', 'M-PLC', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-plc');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkp="${k}"]`); const tg = await i.evaluate((e) => e.tagName + (e.type || '')); if (tg.startsWith('SELECT')) await i.selectOption(String(v)); else if (tg === 'INPUTcheckbox') await i.setChecked(!!v); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  const hasOrnek = await page.locator('#tabbody [data-act="mk-pornek"]').count();
  expect(hasOrnek === 1, 'boş projede örnek düğmesi');
  await act(page, 'mk-pornek');
  await act(page, 'mk-palt-kod');
  let b = await body(page);
  expect(/UYGUN — kod üretilebilir/.test(b) && /END_CONFIGURATION/.test(b) && /Y1_Silindir_Ileri := \(Adim = 10\);/.test(b), 'örnek kod: ' + b.slice(0, 300));
  expect(await page.locator('#tabbody svg rect').count() >= 6, 'adım şeması');
  const st = await download(page, () => act(page, 'mk-pst'));
  expect(/PROGRAM Sira_Ana/.test(st.text) && /\.st$/.test(st.name), 'ST dosyası');
  const xml = await download(page, () => act(page, 'mk-pxml'));
  const iyi = await page.evaluate((t) => { const d = new DOMParser().parseFromString(t, 'application/xml'); return !d.querySelector('parsererror') && d.documentElement.namespaceURI === 'http://www.plcopen.org/xml/tc6_0201' && d.getElementsByTagName('variable').length; }, xml.text);
  expect(iyi > 10, 'PLCopen XML iyi biçimli: ' + iyi);
  // bozuk koşul → kod üretilmez
  await act(page, 'mk-palt-adim');
  const aid = await page.evaluate(() => document.querySelectorAll('#tabbody [data-adim]')[1].dataset.adim);
  await set(`a.${aid}.kosul`, 'B3_Silindir_Ileri AND');
  b = await body(page);
  expect(/eksik/.test(b), 'koşul hatası adımda görünür');
  await act(page, 'mk-palt-kod');
  b = await body(page);
  expect(/HATALAR VAR/.test(b) && (await page.locator('#tabbody [data-act="mk-pst"]').count()) === 0, 'hatalıyken ST düğmesi yok');
  await act(page, 'mk-palt-adim'); await set(`a.${aid}.kosul`, 'B3_Silindir_Ileri');
  // yeni sinyal ve adım, kilit
  await act(page, 'mk-palt-gc'); await act(page, 'mk-padd-DO');
  const sid = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-sinyal]')].pop().dataset.sinyal);
  await set(`s.${sid}.tag`, 'Y3_Kapak');
  await set(`s.${sid}.tag`, 'Kapak Aç');   // geçersiz ad
  expect(/Türkçe karakter olmaz/.test(await body(page)), 'geçersiz ad uyarısı');
  await set(`s.${sid}.tag`, 'Y3_Kapak_Ac');
  await act(page, 'mk-palt-adim'); await act(page, 'mk-pstep'); await page.waitForTimeout(150);
  const yeni = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-adim]')].pop().dataset.adim);
  await set(`a.${yeni}.kosul`, 'T>=500ms'); await set(`a.${yeni}.cik.${sid}`, true);
  await act(page, 'mk-palt-kod');
  b = await body(page);
  expect(/UYGUN — kod/.test(b) && /Y3_Kapak_Ac := \(Adim = 50\);/.test(b) && /T#500MS/.test(b), 'yeni adım kodda: ' + b.slice(0, 300));
  // kilit: Y3 ile Y1 birlikte açılamaz → aynı adıma koyunca hata
  await act(page, 'mk-palt-adim');
  const y1 = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mkp="k.a"] option')].find((o) => o.textContent === 'Y1_Silindir_Ileri').value);
  await set('k.a', y1); await set('k.b', sid); await act(page, 'mk-pkadd');
  expect(/Y1_Silindir_Ileri ⟂ Y3_Kapak_Ac/.test(await body(page)), 'kilit eklendi');
  await set(`a.${yeni}.cik.${y1}`, true);
  await act(page, 'mk-palt-kod');
  expect(/adım 50 ikisini birlikte açıyor/.test(await body(page)), 'kilit ihlali');
  await act(page, 'mk-palt-adim'); await set(`a.${yeni}.cik.${y1}`, false);
  // ürün ağacından sensör
  await act(page, 'mk-v-agac'); await act(page, 'mk-add-sensor'); await act(page, 'mk-ed-0');
  await act(page, 'mk-v-plc'); await act(page, 'mk-palt-gc'); await act(page, 'mk-pagac');
  expect(/value="Sensor/.test(await page.locator('#tabbody').innerHTML()), 'ağaçtan sensör girişi');
  await act(page, 'mk-palt-kod');
  const csv = await download(page, () => act(page, 'mk-pcsv'));
  expect(/Y3_Kapak_Ac;Dijital çıkış;%QX0\.3;BOOL/.test(csv.text), 'G/Ç CSV: ' + csv.text.slice(0, 300));
  const pdf = await download(page, () => act(page, 'mk-ppdf'));
  expect(/^%PDF/.test(pdf.text), 'PLC PDF');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-plc'); await act(page, 'mk-palt-kod');
  expect(/Y3_Kapak_Ac := \(Adim = 50\);/.test(await body(page)), 'yenileme sonrası PLC projesi');
});

await T('Mekatronik 6. aşama güvenlik: örnek risk kaydı → PLr risk grafiğinden; cihaz verisi boşken DOĞRULANMADI; üretici PL / PFHD girilince toplam PFHD ve PL; zayıf cihaz PLr altında kalır; IEC 60204-1 listesi; MTTFD yardımcı; rapor ve CSV; yenilemede korunur', 'M-Guvenlik', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-guv');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mky="${k}"]`); const tg = await i.evaluate((e) => e.tagName + (e.type || '')); if (tg.startsWith('SELECT')) await i.selectOption(String(v)); else if (tg === 'INPUTcheckbox') await i.setChecked(!!v); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  await act(page, 'mk-yornek');
  let b = await body(page);
  expect((await page.locator('#tabbody [data-tehlike]').count()) === 4 && /PLr d/.test(b), 'örnek risk kaydı');
  // risk grafiği: ilk tehlikeyi S1 F1 P1 yap → PLr a; geri al
  const tid = await page.evaluate(() => document.querySelector('#tabbody [data-tehlike]').dataset.tehlike);
  await set(`t.${tid}.S`, 'S1'); await set(`t.${tid}.F`, 'F1'); await set(`t.${tid}.P`, 'P1');
  expect(/PLr a/.test(await body(page)), 'S1F1P1 → a');
  await set(`t.${tid}.S`, 'S2'); await set(`t.${tid}.F`, 'F2'); await set(`t.${tid}.P`, 'P2');
  expect(/PLr e/.test(await body(page)), 'S2F2P2 → e');
  await set(`t.${tid}.dusuk`, true);
  expect(/gerekçe yazılmalı/.test(await body(page)), 'gerekçesiz indirim yok');
  await set(`t.${tid}.gerekce`, 'Tehlikeli olay yalnız arıza ile oluşur, kayıt yok');
  expect(/PLr d \(indirimli, grafik e\)/.test(await body(page)), 'gerekçeli indirim');
  // işlevler: veri yok → doğrulanmadı
  await act(page, 'mk-yalt-islev');
  b = await body(page);
  expect((b.match(/DOĞRULANMADI/g) || []).length === 2 && /PL ve PFHD değeri girilmedi/.test(b), 'veri yokken doğrulanmadı');
  const [fid, alts] = await page.evaluate(() => { const f = document.querySelector('#tabbody [data-islev]'); return [f.dataset.islev, [...f.querySelectorAll('[data-alt]')].map((a) => a.dataset.alt)]; });
  for (const a of alts) { await set(`a.${fid}.${a}.PL`, 'e'); await set(`a.${fid}.${a}.PFH`, '2,5e-8'); }
  b = await body(page);
  expect(/✓ DOĞRULANDI · PLr d · PL e/.test(b) && /7,50×10⁻⁸/.test(b), 'üç PL e cihaz: ' + b.slice(0, 300));
  await set(`a.${fid}.${alts[0]}.PL`, 'c'); await set(`a.${fid}.${alts[0]}.PFH`, '2e-6');
  b = await body(page);
  expect(/DOĞRULANMADI · PLr d · PL c/.test(b) && /Ulaşılan PL c ≥ gereken PLr d/.test(b), 'zayıf giriş cihazı');
  await set(`a.${fid}.${alts[0]}.PL`, 'e'); await set(`a.${fid}.${alts[0]}.PFH`, '5e-7');
  expect(/tutarsız/.test(await body(page)), 'tutarsız üretici verisi');
  // MTTFD yardımcı
  await set('y.B10d', 26400); await set('y.tcycle', 3600);
  expect(/150 yıl · yüksek/.test(await body(page)), 'MTTFD 150 yıl');
  // IEC 60204-1
  await act(page, 'mk-yalt-liste');
  await set('k.10.7.durum', 'degil');
  expect(/uygun değil 1/.test(await body(page)), 'kontrol listesi');
  await act(page, 'mk-yalt-rapor');
  b = await body(page);
  expect(/UYGUN DEĞİL/.test(b) && /IEC 60204-1 10\.7: uygun değil/.test(b), 'özet');
  const pdf = await download(page, () => act(page, 'mk-ypdf'));
  expect(/^%PDF/.test(pdf.text) && /guvenlik\.pdf$/.test(pdf.name), 'güvenlik PDF');
  const csv = await download(page, () => act(page, 'mk-ycsv'));
  expect(/^\ufeff?No;Tehlike türü/.test(csv.text) && /S2;F2;P2;e;evet/.test(csv.text), 'risk CSV: ' + csv.text.slice(0, 200));
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-guv'); await act(page, 'mk-yalt-rapor');
  expect(/IEC 60204-1 10\.7: uygun değil/.test(await body(page)), 'yenileme sonrası güvenlik projesi');
});

await T('Mekatronik 7. aşama benzetim: örnek çevrim 3,817 s, çizelge ve hız grafiği; kayışlı eksen kartından tahrik; kilit ihlali yakalanır; motor devir sınırı; CSV ve PDF; yenilemede korunur', 'M-Benzetim', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-sim');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mks="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  await act(page, 'mk-sornek');
  let b = await body(page);
  expect(/✓ UYGUN/.test(b) && /3,817 s/.test(b) && /943,2 adet/.test(b), 'örnek çevrim: ' + b.slice(0, 300));
  expect((await page.locator('#tabbody svg rect').count()) === 5 && (await page.locator('#tabbody svg line').count()) > 200, 'çizelge ve hız grafiği');
  // kilit ihlali: itici taşıma ile birlikte
  await act(page, 'mk-salt-hareket');
  const hs = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-hareket]')].map((e) => e.dataset.hareket));
  await set(`h.${hs[1]}.basla`, 'birlikte');
  await act(page, 'mk-salt-cevrim');
  b = await body(page);
  expect(/UYGUN DEĞİL/.test(b) && /birlikte çalışıyor/.test(b), 'kilit ihlali');
  await act(page, 'mk-salt-hareket'); await set(`h.${hs[1]}.basla`, 'sonra');
  // kayışlı eksen kartından tahrik al
  await act(page, 'mk-v-hesap'); await act(page, 'mk-k-kayis'); await act(page, 'mk-v-sim');
  await act(page, 'mk-salt-tahrik'); await act(page, 'mk-skart-kayis');
  b = await body(page);
  expect(/Kayışlı eksen kartı/.test(b), 'karttan tahrik: ' + b.slice(0, 200));
  // motor sınırı: örnek eksende en yüksek devri düşür
  const tid = await page.evaluate(() => document.querySelector('#tabbody [data-tahrik]').dataset.tahrik);
  await set(`t.${tid}.nmax`, 200);
  await act(page, 'mk-salt-cevrim');
  b = await body(page);
  expect(/UYGUN DEĞİL/.test(b) && /en yüksek motor devri 306 ≤ 200/.test(b), 'devir sınırı');
  await act(page, 'mk-salt-tahrik'); await set(`t.${tid}.nmax`, 3000); await act(page, 'mk-salt-cevrim');
  expect(/✓ UYGUN/.test(await body(page)), 'sınır geri alındı');
  const csv = await download(page, () => act(page, 'mk-scsv'));
  expect(/^\ufeff?Zaman \(s\);Kayışlı taşıma ekseni hız \(mm\/s\);İtici silindir hız \(mm\/s\)/.test(csv.text) && /benzetim\.csv$/.test(csv.name), 'CSV: ' + csv.text.slice(0, 150));
  const pdf = await download(page, () => act(page, 'mk-spdf'));
  expect(/^%PDF/.test(pdf.text), 'benzetim PDF');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-sim');
  expect(/3,817 s/.test(await body(page)), 'yenileme sonrası benzetim');
});

await T('Mekatronik eksantrik (kam): poşet çenesi şablonu uygun; disk çizimi ve grafikler; sivri disk alttan kesme hatası; zıplama uyarısı; DXF, G-kodu, PDF, CSV; yenilemede korunur', 'M-Eksantrik', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-kam');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkq="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  let b = await body(page);
  expect(/Eksantrik \(kam\) tasarımı/.test(b) && /Hareketi yaz, diskin şeklini uygulama çizsin/.test(b), 'açılış: ' + b.slice(0, 200));
  await act(page, 'mk-qornek');
  b = await body(page);
  expect(/✓ Uygun/.test(b) && /kol diskten kalkmaz/.test(b) && /30° sınırının altında/.test(b), 'şablon uygun: ' + b.slice(0, 400));
  expect((await page.locator('#tabbody svg path').count()) === 2 && (await page.locator('#tabbody svg polyline').count()) === 4, 'disk (profil + mil deliği) ve grafikler');
  // açı kaydırıcı: 160°'de kol 30 mm
  await set('aci', 160);
  expect(/Disk açısı: 160° · kol 30,0 mm/.test(await body(page)), 'açı');
  // sivri disk: temel daire küçük, makara büyük
  await set('delik', 6); await set('Rb', 15); await set('Dr', 40);
  b = await body(page);
  expect(/Düzeltilmeli/.test(b) && /alttan kesilir/.test(b), 'alttan kesme: ' + b.slice(0, 300));
  await set('Rb', 65); await set('delik', 25); await set('Dr', 32);
  // zıplama: ön yük sıfır, yüksek devir
  await set('F0', 0); await set('n', 200);
  b = await body(page);
  expect(/diskten KALKAR/.test(b), 'zıplama');
  await set('F0', 60); await set('n', 60);
  expect(/✓ Uygun/.test(await body(page)), 'geri alındı');
  const dxf = await download(page, () => act(page, 'mk-qdxf'));
  expect(/ENTITIES/.test(dxf.text) && /PROFIL/.test(dxf.text) && /eksantrik\.dxf$/.test(dxf.name), 'DXF');
  const nc = await download(page, () => act(page, 'mk-qnc'));
  expect(/^%\nO2001/.test(nc.text) && /TEK BLOK/.test(nc.text) && /M30/.test(nc.text) && /\.nc$/.test(nc.name), 'G-kodu: ' + nc.text.slice(0, 120));
  const pdf = await download(page, () => act(page, 'mk-qpdf'));
  expect(/^%PDF/.test(pdf.text), 'PDF');
  const csv = await download(page, () => act(page, 'mk-qcsv'));
  expect(/aci_derece;strok_mm/.test(csv.text), 'CSV');
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-kam');
  expect(/✓ Uygun/.test(await body(page)) && (await page.locator('#tabbody [data-mkq="p.4.1"]').inputValue()) === '0', 'yenileme sonrası');
});

await T('Mekatronik eksantrik 2: kanallı disk + sallanan kol şablonu uygun; tip değişince alanlar değişir; kol mili diske çarpınca hata; kanal G-kodu ve DXF', 'M-Eksantrik2', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-kam');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkq="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  await act(page, 'mk-qornek2');
  let b = await body(page);
  expect(/✓ Uygun/.test(b) && /Kanallı diskte kol diskten kalkmaz/.test(b) && /Kol mili diskin dışında/.test(b) && /Kol açısı/.test(b), 'şablon 2: ' + b.slice(0, 400));
  expect((await page.locator('#tabbody [data-mkq="C"]').count()) === 1 && (await page.locator('#tabbody [data-mkq="e"]').count()) === 0 && (await page.locator('#tabbody [data-mkq="kanalDerin"]').count()) === 1, 'sallanan kol / kanal alanları');
  await set('C', 130);
  expect(/Kol mili diske çarpar/.test(await body(page)), 'mil çarpması');
  await set('C', 150);
  const nc = await download(page, () => act(page, 'mk-qnc'));
  expect(/O2002 \(EKSANTRIK KANAL\)/.test(nc.text) && /M30/.test(nc.text), 'kanal G-kodu: ' + nc.text.slice(0, 120));
  const dxf = await download(page, () => act(page, 'mk-qdxf'));
  expect((dxf.text.match(/\r\nPOLYLINE\r\n/g) || []).length === 2 && /\r\nDIS\r\n/.test(dxf.text), 'kanal DXF');
  // düz giden kola ve dış profilli diske dön
  await set('izleyici', 'oteleme'); await set('kamTur', 'disk');
  expect((await page.locator('#tabbody [data-mkq="e"]').count()) === 1 && (await page.locator('#tabbody [data-mkq="kanalDerin"]').count()) === 0 && /Kol konumu/.test(await body(page)), 'tip değişimi');
});

await T('Hareketi anlat: cümleden hareket çözümlenir, mekanizmalar karşılaştırılır (eksantrik önerilir), düzeltme hesabı yeniler, 3B taslak çizilir, eksantrik hesabına aktarılır, PDF rapor', 'M-Hareket', async (a) => {
  const { page } = a;
  await page.evaluate(() => localStorage.removeItem('cizim:meka'));
  const n0 = await page.evaluate(() => window.__app.parts.length);
  await tab(page, 'meka');
  await act(page, 'mk-v-hareket');
  await page.fill('#tabbody [data-mkw="metin"]', '40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet');
  await act(page, 'mk-w-dusun');
  await waitText(page, '#tabbody', /Önerilen/, 10000);
  let b = await body(page);
  expect(/strok 40 mm/.test(b) && /dakikada 60/.test(b) && /İleride bekleme 0,5/.test(b), 'anladığım: ' + b.slice(0, 500));
  const ilk = await page.evaluate(() => document.querySelector('#tabbody .mk-card[style*="16a34a"] b').textContent);
  expect(/Eksantrik/.test(ilk), 'eksantrik önerilir: ' + ilk);
  expect(/Krank–biyel/.test(b) && /Pnömatik silindir/.test(b) && /Servo motor \+ bilyalı vida/.test(b), 'dört aday listelendi');
  // ayarlanabilir strok istenince servo öne geçer
  await page.check('#tabbody [data-mkw="s.esnek"]'); await page.dispatchEvent('#tabbody [data-mkw="s.esnek"]', 'change'); await page.waitForTimeout(200);
  const ilk2 = await page.evaluate(() => document.querySelector('#tabbody .mk-card[style*="16a34a"] b').textContent);
  expect(/Servo/.test(ilk2), 'ayarlanabilir → servo: ' + ilk2);
  await page.uncheck('#tabbody [data-mkw="s.esnek"]'); await page.dispatchEvent('#tabbody [data-mkw="s.esnek"]', 'change'); await page.waitForTimeout(200);
  // 3B taslak
  await act(page, 'mk-w-ciz-kam'); await page.waitForTimeout(800);
  const y = await page.evaluate((n) => window.__app.parts.slice(n).map((q) => ({ name: q.name, op: q.op, aux: !!q.aux, std: !!q.std })), n0);
  expect(y.length === 4 && !y[0].aux && y.slice(1).every((q) => q.aux) && y.some((q) => q.op === 'sub') && y.every((q) => !q.std), 'kam taslağı 4 parça: ' + JSON.stringify(y));
  expect(await page.evaluate(() => !!window.__app.lastClean && window.__app.lastClean.attributes.position.count > 1000), 'model çizildi');
  // PDF rapor
  const pdf = await download(page, () => act(page, 'mk-w-pdf'));
  expect(/^%PDF/.test(pdf.text) && pdf.size > 1000, 'PDF rapor: ' + pdf.size);
  // eksantrik hesabına aktar
  await act(page, 'mk-w-aktar-kam'); await page.waitForTimeout(300);
  b = await body(page);
  const planDeg = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mkq^="p."]')].map((i) => i.value).join(' '));
  expect(/Eksantrik/.test(b) && planDeg === '0 0 54 0 117 40 297 40 360 0', 'plan eksantrik ekranında: ' + planDeg);
  // döner bölüntü: Malta haçı
  await act(page, 'mk-v-hareket');
  await act(page, 'mk-w-ornek-2'); await page.waitForTimeout(300);
  b = await body(page);
  expect(/Malta haçı/.test(b) && /Yuva sayısı\s*4/.test(b), 'döner örnek: Malta 4 yuva');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Mekatronik eksantrik 3: çift disk (iki disk, iki G-kodu, kama kanalı) ve tambur (açınım, 4. eksen G-kodu, freze = makara denetimi); PDF', 'M-Eksantrik3', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-kam');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkq="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  await act(page, 'mk-qornek3');
  let b = await body(page);
  expect(/✓ Uygun/.test(b) && /2\. disk: en büyük basınç açısı/.test(b) && /Çift diskte kol diskten kalkmaz/.test(b) && /DIN 6885 \(8 mm genişlik/.test(b), 'çift disk: ' + b.slice(0, 400));
  const n1 = await download(page, () => act(page, 'mk-qnc')), n2 = await download(page, () => act(page, 'mk-qnc2'));
  expect(/O2001/.test(n1.text) && /O2003/.test(n2.text) && /_disk1\.nc$/.test(n1.name) && /_disk2\.nc$/.test(n2.name), 'iki G-kodu');
  const dxf = await download(page, () => act(page, 'mk-qdxf'));
  expect((dxf.text.match(/\r\nPOLYLINE\r\n8\r\nDELIK/g) || []).length === 2, 'iki diskte kama kanallı delik');
  const pdf = await download(page, () => act(page, 'mk-qpdf'));
  expect(/^%PDF/.test(pdf.text), 'çift disk PDF');
  await act(page, 'mk-qornek4');
  b = await body(page);
  expect(/✓ Uygun/.test(b) && /açınım/.test(b) && /kanal dibinde/.test(b) && (await page.locator('#tabbody [data-mkq="izleyici"]').count()) === 0, 'tambur: ' + b.slice(0, 300));
  const nc = await download(page, () => act(page, 'mk-qnc'));
  expect(/O2004/.test(nc.text) && / A\d/.test(nc.text), 'tambur G-kodu');
  await set('takim', 20); await act(page, 'mk-qnc');
  await page.waitForTimeout(300);
  expect(/makara çapına eşit olmalı/.test(await page.evaluate(() => document.body.innerText)), 'freze ≠ makara uyarısı');
  const pdf2 = await download(page, () => act(page, 'mk-qpdf'));
  expect(/^%PDF/.test(pdf2.text), 'tambur PDF');
});

await T('Mekatronik çevrim diyagramı: VFFS şablonu uygun; faz kaydırınca sıra hatası ve öneri; öneriyi uygula düzelir; eksantrikle iki yönlü bağlantı; PDF ve CSV', 'M-Cevrim', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-cevrim');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkt="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  let b = await body(page);
  expect(/Makine çevrim diyagramı/.test(b) && /İstasyon yok/.test(b), 'boş başlangıç');
  await act(page, 'mk-tornek');
  b = await body(page);
  expect(/✓ Kurallar sağlanıyor/.test(b) && (await page.locator('#tabbody svg polyline').count()) === 4, 'şablon: ' + b.slice(0, 200));
  await act(page, 'mk-tac-2'); await set('i.2.faz', 120);
  b = await body(page);
  expect(/✗ Çakışma var/.test(b) && /SIRA HATASI/.test(b) && (await page.locator('#tabbody svg rect').count()) >= 1, 'sıra hatası');
  const btn = page.locator('#tabbody [data-act^="mk-tap-1-"]').first(); await btn.click(); await page.waitForTimeout(200);
  expect(/✓ Kurallar sağlanıyor/.test(await body(page)), 'öneri uygulandı');
  const pdf = await download(page, () => act(page, 'mk-tpdf')); expect(/^%PDF/.test(pdf.text) && /_cevrim\.pdf$/.test(pdf.name), 'PDF');
  const csv = await download(page, () => act(page, 'mk-tcsv')); expect(/aci_derece;zaman_ms;Kaynak/.test(csv.text), 'CSV');
  // eksantriğe aktar: Eksantrik sekmesi açılır, plan aktarılır
  await act(page, 'mk-tac-1'); await act(page, 'mk-ttokam-1');
  expect((await page.locator('#tabbody [data-mkq="p.2.1"]').inputValue()) === '15', 'bıçak planı eksantrikte');
  // eksantrikten istasyon ekle
  await act(page, 'mk-v-cevrim'); await act(page, 'mk-tkam');
  expect(/5\. Eksantrik 5/.test(await body(page)), 'eksantrikten istasyon');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-cevrim');
  expect(/Eksantrik 5/.test(await body(page)) && /✓ Kurallar sağlanıyor/.test(await body(page)), 'yenileme sonrası korunur');
});

await T('Kırık dişliden ölç: 54 diş, dış çap 168 → modül 3, dişli çizilir; 1450 d/dk 5,5 kW → tork 36,2 N·m, eksen 108, kavrama oranı, diş dayanımı', 'M-DisliOlc', async ({ page }) => {
  await page.evaluate(() => { const A = window.__app; A.parts.length = 0; A.refreshAll(true); });
  await act(page, 'add-gear');
  await tab(page, 'dims');
  const fill = async (k, v) => { const i = page.locator(`#tabbody [data-dh="${k}"]`); await i.scrollIntoViewIfNeeded(); await i.fill(String(v)); await page.waitForTimeout(120); };
  await fill('z', 54); await fill('da', 168);
  let b = await page.locator('#dh-bul').innerText();
  expect(/= 3\b/.test(b) && /modül 3/.test(b) && /Ø162/.test(b), 'modül 3 bulunur: ' + b);
  await act(page, 'mc-dhkur');
  await page.waitForTimeout(400);
  const g = await page.evaluate(() => { const p = window.__app.parts.find((q) => q.gear); return { m: p.gm, z: p.gz, n: window.__app.parts.length }; });
  expect(g.m === 3 && g.z === 54 && g.n === 1, 'dişli m3 z54 çizildi (yeni parça eklenmeden): ' + JSON.stringify(g));
  // güç: pinyon 18 diş, eş 54
  await page.evaluate(() => { const p = window.__app.parts.find((q) => q.gear); p.gz = 18; p.h = 30; });
  await page.locator('#tabbody [data-k="gz"]').first().fill('18'); await page.locator('#tabbody [data-k="gz"]').first().dispatchEvent('change'); await page.waitForTimeout(500);
  const pz = page.locator('#tabbody [data-mc="pairz"]'); await pz.fill('54'); await page.waitForTimeout(150);
  await fill('n1', 1450); await fill('P', 5.5);
  b = await page.locator('#dh-guc').innerText();
  expect(/T₁ = 36,2\d? N·m/.test(b) && /108 mm/.test(b) && /483,3 d\/dk/.test(b) && /ε = 1,[5-7]\d/.test(b) && /MPa/.test(b) && /güvenlik/.test(b), 'güç ve dayanım: ' + b);
});
await T('Mekatronik mekanizmalar: Malta haçı şablonu uygun, açı kaydırıcısı, ince boynuz hatası, DXF / PDF / CSV; krank–biyel şablonu, stroktan krank yarıçapı, kısa biyel uyarısı, PDF / CSV; yenilemede korunur', 'M-Mekanizma', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await act(page, 'mk-mornek');
  let b = await body(page);
  expect(/Malta haçı \(Geneva\)/.test(b) && /✓ Uygun/.test(b) && /Adım 60,0°/.test(b), 'Malta şablonu: ' + b.slice(0, 200));
  await set('aci', 120);
  expect(/teker <b>kilitli bekliyor<\/b>|kilitli bekliyor/.test(await body(page)), 'beklemede kilitli');
  await set('malta.kilit', 0.3); await set('malta.dp', 30);
  expect(/boynuz çok ince/.test(await body(page)) && /Düzeltilmeli/.test(await body(page)), 'ince boynuz');
  await act(page, 'mk-mornek');
  const dxf = await download(page, () => act(page, 'mk-mdxf')); expect(/TEKER/.test(dxf.text) && /KILIT_DISKI/.test(dxf.text) && /_malta\.dxf$/.test(dxf.name), 'DXF');
  const pdf = await download(page, () => act(page, 'mk-mpdf')); expect(/^%PDF/.test(pdf.text), 'Malta PDF');
  const csv = await download(page, () => act(page, 'mk-mcsv')); expect(/krank_derece;teker_derece/.test(csv.text), 'Malta CSV');
  // krank–biyel
  await act(page, 'mk-mtur-krank'); await act(page, 'mk-mkornek');
  b = await body(page);
  expect(/Krank–biyel/.test(b) && /Strok 80,00 mm/.test(b) && /✓ Uygun/.test(b), 'krank şablonu: ' + b.slice(0, 200));
  await set('hedef', 100); await act(page, 'mk-mstrok');
  expect((await page.locator('#tabbody [data-mkm="krank.r"]').inputValue()) === '50' && /Strok 100,00 mm/.test(await body(page)) && /Biyel \/ krank oranı 3,40/.test(await body(page)), 'stroktan r');
  const kp = await download(page, () => act(page, 'mk-mkpdf')); expect(/^%PDF/.test(kp.text) && /_krank_biyel\.pdf$/.test(kp.name), 'krank PDF');
  const kc = await download(page, () => act(page, 'mk-mkcsv')); expect(/krank_derece;surgu_konumu_mm/.test(kc.text), 'krank CSV');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-mek');
  expect(/Strok 100,00 mm/.test(await body(page)), 'yenileme sonrası krank açık ve değerler korunur');
});

await T('Mekatronik dört çubuk: şablon krank–sarkaç ve uygun, salınım 60°; salınımdan krank ve biyel; tam dönmeyen krank hatası; PDF / CSV / DXF; yenilemede korunur', 'M-DortCubuk', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-dort'); await act(page, 'mk-mdornek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  let b = await body(page);
  expect(/Dört çubuk/.test(b) && /✓ Uygun/.test(b) && /Salınım 60,0°/.test(b) && /Tür: Krank–sarkaç/.test(b), 'şablon: ' + b.slice(0, 200));
  await set('hedefPsi', 45); await act(page, 'mk-mdtasar');
  expect(/Salınım 45,0°/.test(await body(page)) && /zaman oranı 1,000/.test(await body(page)), 'salınımdan tasarım');
  await set('dort.a', 100);
  expect(/tam dönebilmesi/.test(await body(page)), 'tam dönmeyen krank');
  await act(page, 'mk-mdornek');
  const pdf = await download(page, () => act(page, 'mk-mdpdf')); expect(/^%PDF/.test(pdf.text) && /_dort_cubuk\.pdf$/.test(pdf.name), 'PDF');
  const csv = await download(page, () => act(page, 'mk-mdcsv')); expect(/krank_derece;sarkac_derece/.test(csv.text), 'CSV');
  const dxf = await download(page, () => act(page, 'mk-mddxf')); expect(/NOKTA_YOLU/.test(dxf.text) && /EOF/.test(dxf.text), 'DXF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-mek');
  expect(/Salınım 60,0°/.test(await body(page)), 'yenileme sonrası dört çubuk açık');
});

await T('Mekatronik dişli mukavemeti: şablon uygun, emniyetler; güçten tork; aşırı yükte hata ve modül önerisi uygulanır; elle malzeme alanları; PDF; yenilemede korunur', 'M-Disli', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-disli'); await act(page, 'mk-mgornek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  let b = await body(page);
  expect(/Dişli mukavemeti/.test(b) && /✓ Uygun/.test(b) && /emniyet 1,29/.test(b) && /Güç 1,50 kW/.test(b), 'şablon: ' + b.slice(0, 200));
  await set('gucKW', 7.5);
  b = await body(page);
  expect((await page.locator('#tabbody [data-mkm="disli.T1"]').inputValue()) === '51.16' && /Düzeltilmeli/.test(b) && /Yüzey ezilmesine karşı emniyet/.test(b), 'güçten tork ve aşırı yük');
  await act(page, 'mk-mgmod');
  expect((await page.locator('#tabbody [data-mkm="disli.m"]').inputValue()) === '4' && /✓ Uygun/.test(await body(page)), 'önerilen modül uygulandı');
  await set('disli.mat1', 'ozel');
  expect(await page.locator('#tabbody [data-mkm="disli.H1"]').count() === 1, 'elle malzeme alanları');
  const pdf = await download(page, () => act(page, 'mk-mgpdf')); expect(/^%PDF/.test(pdf.text) && /_disli\.pdf$/.test(pdf.name), 'PDF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-mek');
  expect((await page.locator('#tabbody [data-mkm="disli.m"]').inputValue()) === '4', 'yenileme sonrası dişli açık, modül korunur');
});

await T('Mekatronik basma yayı: şablon uygun, yay sabiti ve kuvvetler; yay sabitinden sarım; blok boyunun altında hata; statikte yorulma alanları gizli; PDF; yenilemede korunur', 'M-Yay', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-yay'); await act(page, 'mk-myornek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  let b = await body(page);
  expect(/Basma yayı/.test(b) && /✓ Uygun/.test(b) && /Yay sabiti 6,22 N\/mm/.test(b) && /en kısa boyda 136,8 N/.test(b) && /Yorulma emniyeti 1,40/.test(b), 'şablon: ' + b.slice(0, 200));
  await set('hedefR', 5); await act(page, 'mk-mydn');
  expect((await page.locator('#tabbody [data-mkm="yay.n"]').inputValue()) === '10' && (await page.locator('#tabbody [data-mkm="yay.nt"]').inputValue()) === '12', 'yay sabitinden sarım');
  await set('yay.L2', 28);
  expect(/blok boyundan/.test(await body(page)) && /Düzeltilmeli/.test(await body(page)), 'blok boyu hatası');
  await set('yay.L2', 40); await set('yay.dinamik', 'hayir');
  expect(await page.locator('#tabbody [data-mkm="yay.f"]').count() === 0 && !/Yorulma emniyeti/.test(await body(page)), 'statikte yorulma yok');
  const pdf = await download(page, () => act(page, 'mk-mypdf')); expect(/^%PDF/.test(pdf.text) && /_yay\.pdf$/.test(pdf.name), 'PDF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-mek');
  expect((await page.locator('#tabbody [data-mkm="yay.n"]').inputValue()) === '10', 'yenileme sonrası yay açık, değerler korunur');
});

await T('Makine elemanları: kayış–kasnak (V şablonu, standart boydan eksen, triger diş yuvarlama), kama (DIN 6885 ölçüsü, aşırı torkta gereken boy uygulanır), cıvata (sıkma torku, M8 yetmez → M10 önerisi); PDF; yenilemede korunur', 'M-Elemanlar', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await act(page, 'mk-mtur-kasnak'); await act(page, 'mk-mnkornek');
  let b = await body(page);
  expect(/Kayış–kasnak/.test(b) && /✓ Uygun/.test(b) && /eksen 320,5 mm/.test(b) && /mile gelen yük 307 N/.test(b), 'kasnak şablonu: ' + b.slice(0, 200));
  await set('kasnak.tip', 'triger'); await set('kasnak.L', 603);
  expect(/121 diş/.test(await body(page)) && /hatvenin katına/.test(await body(page)), 'triger boyu');
  const kp = await download(page, () => act(page, 'mk-mnkpdf')); expect(/^%PDF/.test(kp.text) && /_kayis_kasnak\.pdf$/.test(kp.name), 'kasnak PDF');
  await act(page, 'mk-mtur-kama'); await act(page, 'mk-mnaornek');
  b = await body(page);
  expect(/Bu mil için kama: 8 × 7/.test(b) && /✓ Uygun/.test(b) && /DIN 6885 A 8 × 7 × 40/.test(b), 'kama şablonu');
  await set('kama.T', 150);
  expect(/Düzeltilmeli/.test(await body(page)), 'aşırı tork');
  await act(page, 'mk-mnaboy');
  expect((await page.locator('#tabbody [data-mkm="kama.L"]').inputValue()) === '43' && /✓ Uygun/.test(await body(page)), 'gereken kama boyu uygulandı');
  const ap = await download(page, () => act(page, 'mk-mnapdf')); expect(/^%PDF/.test(ap.text), 'kama PDF');
  await act(page, 'mk-mtur-civata'); await act(page, 'mk-mncornek');
  b = await body(page);
  expect(/Sıkma torku 53,9 N·m/.test(b) && /✓ Uygun/.test(b), 'cıvata şablonu: ' + b.slice(0, 200));
  await set('civata.boyut', 'M8');
  expect(/parçalar kayar/.test(await body(page)) && /Sıkma torku 27,3 N·m/.test(await body(page)), 'M8 yetmez');
  await act(page, 'mk-mncboy');
  expect((await page.locator('#tabbody [data-mkm="civata.boyut"]').inputValue()) === 'M10', 'M10 önerisi uygulandı');
  const cp = await download(page, () => act(page, 'mk-mncpdf')); expect(/^%PDF/.test(cp.text) && /_civata\.pdf$/.test(cp.name), 'cıvata PDF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-mek');
  expect(/Sıkma torku 53,9 N·m/.test(await body(page)), 'yenileme sonrası cıvata açık');
});

await T('Hesap zinciri: kayış–kasnaktan mile (yük, tork, devir), milden rulmana (yatak yükü) ve kamaya (çap, tork); dişliden mile; aktarım notu ve raporda görünür', 'M-Aktarim', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-kasnak'); await act(page, 'mk-mnkornek');
  await act(page, 'mk-mnkmil');
  let b = await body(page);
  expect(/Mil: eğilme, sehim/.test(b) && /kayış–kasnak hesabından aktarıldı/.test(b) && (await page.locator('#tabbody [data-mk="mil.F"]').inputValue()) === '307.3' && (await page.locator('#tabbody [data-mk="mil.T"]').inputValue()) === '20.46', 'kasnak → mil: ' + b.slice(0, 200));
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mk="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await set('mil.L', 200); await set('mil.a', 50); await set('mil.d', 25);
  expect(!/hesabından aktarıldı/.test(await body(page)), 'elle değişince not kalkar');
  const pdf = await download(page, () => act(page, 'mk-pdf')); expect(/^%PDF/.test(pdf.text), 'mil raporu');
  await act(page, 'mk-ak-rulman');
  b = await body(page);
  expect(/Rulman ömrü/.test(b) && /mil hesabındaki en çok yüklenen yataktan/.test(b) && (await page.locator('#tabbody [data-mk="rulman.Fr"]').inputValue()) === '230.5' && (await page.locator('#tabbody [data-mk="rulman.n"]').inputValue()) === '700', 'mil → rulman');
  await act(page, 'mk-k-mil'); await act(page, 'mk-ak-kama');
  b = await body(page);
  expect(/Kama/.test(b) && /mil hesabından aktarıldı/.test(b) && (await page.locator('#tabbody [data-mkm="kama.d"]').inputValue()) === '25' && /Bu mil için kama: 8 × 7/.test(b), 'mil → kama');
  await act(page, 'mk-mtur-disli'); await act(page, 'mk-mgornek'); await act(page, 'mk-mgmil');
  expect(/dişli hesabından aktarıldı/.test(await body(page)) && (await page.locator('#tabbody [data-mk="mil.T"]').inputValue()) === '32.13', 'dişli → mil');
});

await T('Sıcakta geçme: şablon (alüminyum göbek sıcakta gevşer), malzeme ve mil sınıfı değişince sonuç yenilenir, durum ekle / sil, PDF', 'M-Gecme', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await act(page, 'mk-mtur-gecme'); await act(page, 'mk-mngornek');
  let b = await body(page);
  expect(/Sıcakta geçme/.test(b) && /20 °C: sıkı geçme/.test(b) && /✗ Düzeltilmeli/.test(b) && /sıkılık tamamen kaybolur/.test(b) && /göbeği en az \d+ °C'ye ısıt/.test(b), 'şablon: ' + b.slice(0, 300));
  expect(await page.evaluate(() => document.querySelectorAll('#tabbody svg rect[rx]').length === 3), 'grafikte 3 çubuk');
  await set('gecme.mDelik', 'celik'); await set('gecme.mil', 's6');
  b = await body(page);
  expect(/✓ Uygun/.test(b) && /genleşme farkı yok/.test(b) && /%47/.test(b), 'çelik göbek + s6: ' + b.slice(0, 300));
  await act(page, 'mk-mngadd'); await set('gecme.d.2.Tm', 200);
  expect(await page.locator('#tabbody [data-mkm="gecme.d.2.ad"]').count() === 1, '3. durum var');
  await act(page, 'mk-mngdel-2');
  expect(await page.locator('#tabbody [data-mkm="gecme.d.2.ad"]').count() === 0, 'durum silindi');
  await set('gecme.D', 150);
  expect(/3–120 mm/.test(await body(page)), 'tablo dışı çap uyarısı');
  await set('gecme.mil', 'elle'); await set('gecme.es', 40); await set('gecme.ei', 15);
  expect(/geçiş geçme/.test(await body(page)), 'elle sapma ile hesap');
  const pdf = await download(page, () => act(page, 'mk-mngpdf'));
  expect(/^%PDF/.test(pdf.text) && /_sicakta_gecme\.pdf$/.test(pdf.name), 'PDF');
});

await T('Tolerans zinciri, kaynak ve pnömatik devre: şablonlar, halka ekle / yön / sil, gereken dikiş uygulanır, Hesaplar\'daki silindir eklenir, PDF\'ler', 'M-Elemanlar2', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-mek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkm="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  await act(page, 'mk-mtur-tol'); await act(page, 'mk-mntornek');
  let b = await body(page);
  expect(/Tolerans zinciri/.test(b) && /en kötü durum 1,250 … 2,030 mm/.test(b) && /0,540 mm küçültecek/.test(b) && /Dişli göbeği \(değişimin %81/.test(b), 'tolerans şablonu: ' + b.slice(0, 200));
  await set('tol.h.2.N', 20.5);
  expect(/her zaman olur/.test(await body(page)), 'nominal değişince en kötü durum da tutar');
  await act(page, 'mk-mntadd'); await set('tol.h.5.sinif', 'IT7'); await act(page, 'mk-mntyon-5');
  expect(/＋ büyütür/.test(await body(page)), 'yön değişti'); await act(page, 'mk-mntdel-5');
  const tp = await download(page, () => act(page, 'mk-mntpdf')); expect(/^%PDF/.test(tp.text), 'tolerans PDF');
  await act(page, 'mk-mtur-kaynak'); await act(page, 'mk-mnwornek');
  b = await body(page);
  expect(/Köşe kaynağı/.test(b) && /✓ Uygun/.test(b) && /bileşke gerilme 84,9 MPa/.test(b), 'kaynak şablonu');
  await set('kaynak.F', 15000); await set('kaynak.t1', 20); await set('kaynak.t2', 20);
  expect(/kopar/.test(await body(page)), 'aşırı yük'); await act(page, 'mk-mnwa');
  expect((await page.locator('#tabbody [data-mkm="kaynak.a"]').inputValue()) === '5' && /✓ Uygun/.test(await body(page)), 'gereken dikiş uygulandı');
  const kp = await download(page, () => act(page, 'mk-mnwpdf')); expect(/^%PDF/.test(kp.text) && /_kaynak\.pdf$/.test(kp.name), 'kaynak PDF');
  await act(page, 'mk-mtur-pno'); await act(page, 'mk-mnpornek');
  b = await body(page);
  expect(/Pnömatik devre/.test(b) && /Kompresör en az 255 NL\/dk/.test(b) && /Ürün itici \(Ø32\): hortumda hava hızı 32 m\/s/.test(b), 'pnömatik şablonu');
  await set('pno.s.2.hD', 8);
  expect(!/hortum dar/.test(await body(page)), 'hortum büyüyünce uyarı kalkar');
  await act(page, 'mk-mnphes');
  expect((await page.locator('#tabbody [data-mkm="pno.s.4.ad"]').inputValue()).startsWith('Hesaplar: Ø'), 'Hesaplar\'daki silindir eklendi');
  const pp = await download(page, () => act(page, 'mk-mnppdf')); expect(/^%PDF/.test(pp.text) && /_pnomatik_devre\.pdf$/.test(pp.name), 'pnömatik PDF');
});

await T('Teklif: şablonda fiyatlar boş → eksik uyarısı; fiyat girince tam; ürün ağacından ekleme; imalat Maliyet sekmesinden; KDV\'li toplam; PDF; yenilemede korunur', 'M-Teklif', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-teklif'); await act(page, 'mk-f-ornek');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkf="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  let b = await body(page);
  expect(/Teklif/.test(b) && /⚠ Eksik/.test(b) && /Servo motor \+ sürücü: birim fiyat/.test(b), 'şablon eksik: ' + b.slice(0, 200));
  const fiyat = [40000, 25000, 15000, 3000, 1200, 20000, 6000];
  for (let i = 0; i < fiyat.length; i++) await set(`k.${i}.birim`, fiyat[i]);
  await set('imalat', 60000); await set('saatUcret', 500);
  b = await body(page);
  // doğrudan = 40000+25000+15000+12000+7200+20000+6000 + 60000 + 48×500 = 209200; ×1,15 ×1,20 = 288696; KDV %20
  expect(/✓ Tam/.test(b) && /Birim satış \(KDV hariç\) 288\.696,00 TL/.test(b) && /= 346\.435,20 TL/.test(b), 'tam teklif: ' + b.slice(b.indexOf('Teklif</b>'), b.indexOf('Teklif</b>') + 300));
  await set('imalatKaynak', 'model');
  expect(/Maliyet sekmesi/.test(await body(page)), 'imalat Maliyet sekmesinden');
  await set('imalatKaynak', 'elle');
  await act(page, 'mk-v-agac'); await act(page, 'mk-add-motor'); await act(page, 'mk-v-teklif');
  await act(page, 'mk-f-agac');
  expect((await page.locator('#tabbody [data-mkf="k.7.ad"]').count()) === 1, 'ürün ağacından eklendi');
  await act(page, 'mk-f-agac'); expect((await page.locator('#tabbody [data-mkf="k.8.ad"]').count()) === 0, 'ikinci kez eklenmez');
  const pdf = await download(page, () => act(page, 'mk-f-pdf')); expect(/^%PDF/.test(pdf.text) && /_teklif\.pdf$/.test(pdf.name), 'teklif PDF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-teklif');
  expect((await page.locator('#tabbody [data-mkf="k.0.birim"]').inputValue()) === '40000', 'yenileme sonrası fiyatlar korunur');
});

await T('Montaj kolaylığı (DFA): şablonda 4 kural (birleştirme adayı, 16 bağlantı hareketi, yanlış takılma, 2 yön), üç soru düğmesi adayı gerekliye çevirir, iyileştirme tablosu, modelden alma, PDF; yenilemede korunur', 'M-DFA', async ({ page }) => {
  await tab(page, 'meka');
  await act(page, 'mk-v-dfa'); await act(page, 'mk-d-ornek');
  let b = await body(page);
  expect(/Montaj kolaylığı \(DFA\)/.test(b) && /21 parça \(en az 3 olabilir\)/.test(b) && /16 bağlantı elemanı = 16 ayrı montaj hareketi/.test(b) && /2 parça birleştirme adayı: Ara plaka, Kart tutucu braket/.test(b) && /2 farklı montaj yönü/.test(b), 'şablon: ' + b.slice(0, 200));
  expect(/Dört kural uygulanırsa/.test(b) && /Montaj süresi193 s15 s|193 s/.test(b), 'iyileştirme tablosu');
  await act(page, 'mk-d-q-3-malzeme');
  b = await body(page);
  expect(/1 parça birleştirme adayı: Kart tutucu braket/.test(b) && /en az 4 olabilir/.test(b), 'soru düğmesi');
  for (const i of [1, 2]) { await act(page, 'mk-d-ac-' + i); const y = page.locator(`#tabbody [data-mkd="s.${i}.yon"]`); await y.selectOption('ust'); await y.dispatchEvent('change'); await page.waitForTimeout(150); }
  expect(/Montaj tek yönden yapılıyor/.test(await body(page)), 'tek yön');
  const pdf = await download(page, () => act(page, 'mk-d-pdf')); expect(/^%PDF/.test(pdf.text) && /_montaj_kolayligi\.pdf$/.test(pdf.name), 'DFA PDF');
  await page.waitForTimeout(1500); await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-dfa');
  expect(/en az 4 olabilir/.test(await body(page)), 'yenileme sonrası korunur');
  await act(page, 'mk-d-model');
  const n = await page.locator('#tabbody [data-mkd$=".ad"]').count();
  expect(n >= 1 || /parça yok/.test(await page.evaluate(() => document.body.innerText)), 'modelden alma: ' + n);
});

await T('Mil yorulması (çentik, gereken çap düğmesi), elektriğe aktarım (servo, valf bobinleri), bileşen fiyatı ↔ teklif, tek dosyada proje raporu (seçim, PDF)', 'M-Rapor', async ({ page }) => {
  await tab(page, 'meka');
  const set = async (attr, v) => { const i = page.locator(`#tabbody [${attr}]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  // 1) mil yorulması
  await act(page, 'mk-k-mil');
  let b = await body(page);
  expect(/Yorulma güvenliği/.test(b) && /dönen mil kırılmaz/.test(b), 'mil yorulma: ' + b.slice(0, 200));
  await set('data-mk="mil.tIzin"', 0); await set('data-mk="mil.centik"', 'segman'); await set('data-mk="mil.d"', 18);
  b = await body(page); expect(/çatlayıp kırılır/.test(b) && /UYGUN DEĞİL/.test(b), 'segman kanalı + ince mil');
  await act(page, 'mk-ak-milcap');
  const d = Number(await page.locator('#tabbody [data-mk="mil.d"]').inputValue()); b = await body(page);
  expect(d > 18 && /dönen mil kırılmaz/.test(b), 'gereken çap uygulandı: ' + d);
  // 2) elektriğe aktarım
  await act(page, 'mk-k-vida'); await act(page, 'mk-ak-elek');
  const yukAd = () => page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mke$=".ad"]')].map((e) => e.value).join('|'));
  expect(/Servo: Vidalı eksen/.test(await yukAd()), 'servo elektrik yükü');
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-pno'); await act(page, 'mk-mnpornek'); await act(page, 'mk-mnpelek');
  await act(page, 'mk-v-elek'); const ya = await yukAd(); expect(/Valf bobini: Kaynak çenesi/.test(ya) && /Valf bobini: Film tutucu/.test(ya), 'valf bobinleri');
  // 3) fiyat
  await act(page, 'mk-v-agac'); await act(page, 'mk-add-motor');
  const id = await page.evaluate(() => document.querySelector('#tabbody [data-mki$=".fiyat"]').dataset.mki.split('.')[0]);
  await set(`data-mki="${id}.fiyat"`, 12500); await act(page, 'mk-ed-0');
  expect(/12\.500 TL/.test(await body(page)), 'fiyat ürün ağacında');
  await act(page, 'mk-v-teklif'); await act(page, 'mk-f-agac');
  const k = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mkf$=".birim"]')].map((e) => e.value));
  expect(k.includes('12500'), 'fiyat teklife geldi: ' + k);
  const i = k.indexOf('12500'); await set(`data-mkf="k.${i}.birim"`, 13000);
  await act(page, 'mk-v-agac'); expect(/13\.000 TL/.test(await body(page)), 'teklif fiyatı bileşene yazıldı');
  // 4) proje raporu
  await act(page, 'mk-v-rapor'); b = await body(page);
  expect(/Proje raporu/.test(b) && /Mil/.test(b) && /Malta haçı/.test(b) && /Elektrik/.test(b), 'rapor listesi');
  await act(page, 'mk-r-hepsi');
  const n = Number((/📄 (\d+) hesaptan rapor/.exec(await body(page)) || [])[1]); expect(n >= 20, 'seçilen hesap sayısı: ' + n);
  const pdf = await download(page, () => act(page, 'mk-r-pdf'));
  const sayfa = (pdf.text.match(/\/Type\s*\/Page[^s]/g) || []).length;
  expect(/^%PDF/.test(pdf.text) && /_mekatronik_rapor\.pdf$/.test(pdf.name) && sayfa > n, 'rapor PDF: ' + sayfa + ' sayfa');
  await act(page, 'mk-r-temizle'); expect(/📄 0 hesaptan/.test(await body(page)), 'temizle');
});

await T('Konveyör (şablon, tambur miline aktarım), bakım planı (projeden kalemler, aralık değiştir, kalem çıkar, PDF), proje raporunda teknik resim, CE teknik dosyası (kontrol listesi, PDF)', 'M-CE', async ({ page }) => {
  await tab(page, 'meka');
  // konveyör
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-konv'); await act(page, 'mk-mnvornek');
  let b = await body(page);
  expect(/Bant konveyör/.test(b) && /✓ Uygun/.test(b) && /Motor en az 65 W/.test(b) && /redüktör oranı ≈ 19,5/.test(b), 'konveyör şablonu: ' + b.slice(0, 200));
  const kp = await download(page, () => act(page, 'mk-mnvpdf')); expect(/^%PDF/.test(kp.text) && /_konveyor\.pdf$/.test(kp.name), 'konveyör PDF');
  await act(page, 'mk-mnvmil');
  expect(/konveyör hesabından aktarıldı/.test(await body(page)) && /tamburun mil üzerindeki yerini/.test(await body(page)), 'tambur miline aktarım');
  // bakım planı
  await act(page, 'mk-v-bakim'); b = await body(page);
  expect(/Bakım planı/.test(b) && /Konveyör bant gerginliği/.test(b) && /Genel temizlik/.test(b), 'bakım: konveyör kalemi projeden: ' + b.slice(0, 300));
  await act(page, 'mk-h-var-rulman'); b = await body(page);
  expect(/Rulman değişimi/.test(b) && /\[hesap\]/.test(b) && /Rulman gres yağlaması/.test(b) && /kılavuzundan girilmeli/.test(b), 'rulman kalemleri');
  await act(page, 'mk-h-ac-konv-bant');
  const ar = page.locator('#tabbody [data-mkh="d.konv-bant.aralik"]'); await ar.fill('2'); await ar.dispatchEvent('change'); await page.waitForTimeout(150);
  expect(/2 hafta/.test(await body(page)) && /senin değerin/.test(await body(page)), 'aralık değişti');
  await act(page, 'mk-h-ac-genel'); await act(page, 'mk-h-kapat-genel');
  expect(!/Genel temizlik/.test(await body(page)) && /Çıkarılan kalemler: 1/.test(await body(page)), 'kalem çıkarıldı');
  const bp = await download(page, () => act(page, 'mk-h-pdf')); expect(/^%PDF/.test(bp.text) && /_bakim_plani\.pdf$/.test(bp.name), 'bakım PDF');
  // proje raporu: teknik resim + CE
  await act(page, 'mk-v-rapor'); b = await body(page);
  expect(/Teknik resim \(Resim sekmesi\)/.test(b) && /Bakım planı/.test(b) && /CE teknik dosyası/.test(b) && /Makine Direktifi 2006\/42\/AT/.test(b), 'rapor ve CE kartı: ' + b.slice(0, 200));
  await act(page, 'mk-r-t-resim'); await act(page, 'mk-r-t-m-konv');
  const rp = await download(page, () => act(page, 'mk-r-pdf'));
  expect(/^%PDF/.test(rp.text) && /Subtype\s*\/Image/.test(rp.text), 'rapora teknik resim gömüldü');
  expect(/✗ Makinenin genel tanımı/.test(await body(page)), 'tanım eksik');
  for (const [f, v] of [['ad', 'Poşet makinesi'], ['islev', 'Dikey poşetleme'], ['imalatci', 'Deneme Makine Ltd.']]) { const i = page.locator(`#tabbody [data-mkc="${f}"]`); await i.fill(v); await i.dispatchEvent('change'); await page.waitForTimeout(100); }
  b = await body(page); expect(/✓ Makinenin genel tanımı/.test(b) && /✓ Genel montaj resmi/.test(b) && /✎ Uygunluk beyanı/.test(b), 'kontrol listesi güncellendi');
  const cp = await download(page, () => act(page, 'mk-c-pdf'));
  expect(/^%PDF/.test(cp.text) && /_teknik_dosya\.pdf$/.test(cp.name) && /Subtype\s*\/Image/.test(cp.text), 'CE teknik dosyası PDF');
});

await T('Vida ve kızak ömrü, step motor, kütüphanedeki motorları eksende deneme ve bağlama, çekme yayı, satın alma listesi (hammadde + hazır parça, CSV / PDF)', 'M-Satin', async ({ page }) => {
  await act(page, 'add-box'); await page.waitForTimeout(400);
  await tab(page, 'meka');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mk="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(150); };
  // vidalı eksen: örnek + vida / kızak ömrü
  await act(page, 'mk-k-vida'); await act(page, 'mk-ornek');
  await set('vida.Ca', 7600); await set('vida.Ck', 0);
  let b = await body(page);
  expect(/Vida ömrü \(F_m = /.test(b) && /saat · /.test(b), 'vida ömrü satırı: ' + b.slice(0, 300));
  // step motor: devre göre tork
  await set('vida.motorTip', 'step'); await set('vida.Tv', 0.3);
  b = await body(page);
  expect(/Step: bu devirdeki çekme torku/.test(b) && /Step motor: gereken tork × güvenlik/.test(b), 'step motor kontrolü');
  await set('vida.motorTip', 'servo');
  // ürün ağacına iki motor: biri küçük, biri yeterli
  await act(page, 'mk-v-agac');
  const motor = async (ad, d) => {
    await act(page, 'mk-add-motor');
    const id = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-mki$=".ad"]')].pop().dataset.mki.split('.')[0]);
    const f = async (k, v) => { const i = page.locator(`#tabbody [data-mki="${id}.${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(80); };
    await f('ad', ad); for (const [k, v] of Object.entries(d)) await f('deger.' + k, v);
    await act(page, 'mk-ed-0');
  };
  await motor('Küçük servo', { Jm: 0.00001, Tn: 0.16, Tmax: 0.48, nmax: 3000 });
  await motor('Büyük servo', { Jm: 0.00012, Tn: 1.27, Tmax: 3.8, nmax: 3000 });
  await act(page, 'mk-v-hesap'); await act(page, 'mk-k-vida');
  await act(page, 'mk-x-dene'); b = await body(page);
  expect(/1 \/ 2 motor uygun/.test(b) && /Büyük servo/.test(b) && /Küçük servo/.test(b), 'motor deneme listesi: ' + (b.match(/Motor seçimi[\s\S]{0,400}/) || [''])[0]);
  const bag = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-act^="mk-x-bag-"]')].map((e) => e.dataset.act));
  expect(bag.length === 1, 'yalnız uygun motor bağlanabilir: ' + bag.join(','));
  await act(page, bag[0]);
  expect(/🔗 bu eksene bağlı/.test(await body(page)), 'motor bağlandı');
  // çekme yayı
  await act(page, 'mk-v-mek'); await act(page, 'mk-mtur-cyay'); await act(page, 'mk-mcyornek');
  b = await body(page);
  expect(/Çekme yayı/.test(b) && /Yay sabiti 1,463 N\/mm/.test(b) && /serbest boy 52,5 mm/.test(b) && /✓ Uygun/.test(b), 'çekme yayı şablonu: ' + b.slice(0, 300));
  const yp = await download(page, () => act(page, 'mk-mcypdf')); expect(/^%PDF/.test(yp.text) && /_cekme_yayi\.pdf$/.test(yp.name), 'çekme yayı PDF');
  // satın alma listesi
  await act(page, 'mk-v-satin'); b = await body(page);
  expect(/Satın alma listesi/.test(b) && /BLOK \/ PLAKA PAR/.test(b) && /Çelik \(S235\) — 86 × 66 × 46 mm: 1 adet/.test(b) && /Küçük servo/.test(b) && /Büyük servo/.test(b), 'satın alma: ' + b.slice(b.indexOf('Satın alma listesi'), b.indexOf('Satın alma listesi') + 900).replace(/\n/g, ' | '));
  const ad = page.locator('#tabbody [data-mkg="adet"]'); await ad.fill('3'); await ad.dispatchEvent('change'); await page.waitForTimeout(200);
  expect(/3 ×<\/b> Büyük servo|3 × Büyük servo/.test(await body(page)), '3 makine için adet');
  const sc = await download(page, () => act(page, 'mk-g-csv')); expect(/_satin_alma\.csv$/.test(sc.name) && /HAZIR PARÇALAR/.test(sc.text), 'satın alma CSV');
  const sp = await download(page, () => act(page, 'mk-g-pdf')); expect(/^%PDF/.test(sp.text) && /_satin_alma\.pdf$/.test(sp.name), 'satın alma PDF');
});

await T('Mekatronik 8. aşama izlenebilirlik: gereksinimler benzetim ve kart sonucundan değerlendirilir; revizyon dört göz ile onaylanır; yenileme sonrası parmak izi aynı, değişiklik algılanır; matris CSV, PDF; STEP AP242 (gerçek OCCT, geri okuma)', 'M-Izlenebilirlik', async ({ page }) => {
  await act(page, 'add-box'); await page.waitForTimeout(400);
  await tab(page, 'meka');
  await act(page, 'mk-v-sim'); await act(page, 'mk-sornek');
  await act(page, 'mk-v-iz');
  const set = async (k, v) => { const i = page.locator(`#tabbody [data-mkz="${k}"]`); const tg = await i.evaluate((e) => e.tagName); if (tg === 'SELECT') await i.selectOption(String(v)); else await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(120); };
  const gid = async () => page.evaluate(() => [...document.querySelectorAll('#tabbody [data-gereksinim]')].pop().dataset.gereksinim);
  await act(page, 'mk-zadd'); let g = await gid();
  await set(`g.${g}.metin`, 'Çevrim süresi en çok 4 s'); await set(`g.${g}.olcut`, 'cevrim'); await set(`g.${g}.hedef`, 4);
  await act(page, 'mk-zadd'); const g2 = await gid();
  await set(`g.${g2}.metin`, 'Vidalı eksen motoru yeterli'); await set(`g.${g2}.olcut`, 'kart'); await set(`g.${g2}.ref`, 'vida');
  let b = await body(page);
  expect((b.match(/Karşılandı/g) || []).length >= 2 && /çevrim 3.817 s, hedef ≤ 4 s/.test(b), 'gereksinimler: ' + b.slice(0, 300));
  await set(`g.${g}.hedef`, 3.5);
  expect(/Karşılanmadı/.test(await body(page)), 'hedef sıkılaşınca karşılanmadı');
  await set(`g.${g}.hedef`, 4);
  // revizyon
  await act(page, 'mk-zalt-rev');
  await set('y.aciklama', 'İlk yayın'); await set('y.hazirlayan', 'Deniz');
  await act(page, 'mk-zrev');
  await set('o.kontrol', 'Ali'); await set('o.onay', 'deniz'); await act(page, 'mk-zonay');
  expect(/Taslak/.test(await body(page)), 'aynı kişi onaylayamaz (taslak kaldı)');
  await set('o.kontrol', 'Ali'); await set('o.onay', 'Ayşe'); await act(page, 'mk-zonay');
  b = await body(page);
  expect(/Onaylı/.test(b) && /onaylı Rev A ile aynı/.test(b), 'onaylandı: ' + b.slice(0, 300));
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  await tab(page, 'meka'); await act(page, 'mk-v-iz'); await act(page, 'mk-zalt-rev');
  expect(/onaylı Rev A ile aynı/.test(await body(page)), 'yenileme sonrası parmak izi aynı');
  // değişiklik: benzetimde vardiya süresi
  await act(page, 'mk-v-sim');
  const v = page.locator('#tabbody [data-mks="a.vardiya"]'); await v.fill('9'); await v.dispatchEvent('change'); await page.waitForTimeout(150);
  await act(page, 'mk-v-iz'); await act(page, 'mk-zalt-rev');
  expect(/onaylandıktan sonra proje değişti/.test(await body(page)), 'değişiklik algılandı');
  await act(page, 'mk-zalt-ozet');
  const csv = await download(page, () => act(page, 'mk-zcsv'));
  expect(/^﻿?Kod;Gereksinim/.test(csv.text) && /GR-\d+;Çevrim süresi en çok 4 s;Müşteri;Zorunlu;Benzetim: çevrim süresi ≤ hedef \(s\);4;Karşılandı/.test(csv.text), 'matris CSV: ' + csv.text.slice(0, 300));
  const pdf = await download(page, () => act(page, 'mk-zpdf'));
  expect(/^%PDF/.test(pdf.text), 'izlenebilirlik PDF');
  const st = await download(page, () => act(page, 'mk-zstep'), 180000);
  expect(/^ISO-10303-21;/.test(st.text) && /AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF/.test(st.text) && /FILE_DESCRIPTION\(\('Rev A onayl\\X2\\0131\\X0\\ /.test(st.text) && /MANIFOLD_SOLID_BREP/.test(st.text) && /_revA_AP242\.step$/.test(st.name), 'STEP AP242: ' + st.name + ' ' + st.text.slice(0, 600));
  expect(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(st.text), 'STEP yalnız ASCII');
  await waitText(page, '#toast', /geri okuma hacmi aynı/, 30000);
});

await T('Sac açınımına delik: U kanalın tabanındaki Ø8 delik ve yan kanattaki Ø6 delik DXF\'te CIRCLE (doğru yerde), büküme yakın delik uyarısı', 'E-SacDelik', async (a) => {
  const { page } = a;
  await act(page, 'guide'); await page.locator('[data-ex="sac"]').click(); await ornekAc(page); await page.waitForTimeout(800);
  // iki silindir oyuk: tabanda dik (Y ekseni) ve sol kanatta yatay (X ekseni, büküme yakın)
  await page.evaluate(() => { const A = window.__app; for (let i = 0; i < 3; i++) document.querySelector('[data-act="add-cylinder"]').click();
    const [h1, h2, h3] = A.parts.slice(-3);
    Object.assign(h1, { op: 'sub', d: 8, h: 10, x: 0, y: -4, z: 0, rx: 0, rz: 0, name: 'Taban deliği' });
    Object.assign(h2, { op: 'sub', d: 6, h: 10, x: -45, y: 20, z: 30, rx: 0, rz: -90, name: 'Kanat deliği' });
    Object.assign(h3, { op: 'sub', d: 6, h: 10, x: -45, y: 8, z: -30, rx: 0, rz: -90, name: 'Yakın delik' });
    A.refreshAll(false); });
  await page.locator('#chips .chip', { hasText: 'U kanal' }).first().click(); await page.waitForTimeout(300);
  await tab(page, 'type');
  const tx = await body(page);
  expect(/✓ 3 delik \/ kesik açınıma aktarılır/.test(tx), 'panel: ' + tx.slice(0, 500));
  expect(/Yakın delik büküme çok yakın/.test(tx) && !/Kanat deliği büküme/.test(tx), 'büküm yakınlığı uyarısı yalnız yakın delikte');
  const dxf = await download(page, () => act(page, 'sh-dxf'));
  const L = dxf.text.split(/\r?\n/).map((x) => x.trim()), C = [];
  for (let i = 0; i < L.length; i++) if (L[i] === 'CIRCLE') { const g = {}; for (let k = i + 1; k < i + 14; k += 2) g[L[k]] = +L[k + 1]; C.push(g); }
  const flatL = 2 * 26 + 72 + Math.PI * (2 + 0.88);   // 26 + BA + 72 + BA + 26
  const taban = C.find((c) => Math.abs(c['40'] - 4) < 1e-6);
  expect(C.length === 3 && taban && Math.abs(taban['10'] - flatL / 2) < 0.01 && Math.abs(taban['20'] - 60) < 0.01, 'taban deliği açınım ortasında: ' + JSON.stringify(C) + ' L=' + flatL);
  // sol kanat: üst serbest uçtan 10 mm aşağıda → açınımda başından 10 mm; z 30 → y 90 (W = 120, z −60..60)
  const kanat = C.find((c) => Math.abs(c['20'] - 90) < 0.01);
  expect(kanat && Math.abs(kanat['10'] - 10) < 0.01 && Math.abs(kanat['40'] - 3) < 1e-6, 'kanat deliği: ' + JSON.stringify(C));
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Abkant: U kanalda V16 otomatik (8 × T), iç yarıçap ~2,5, büküm kuvveti ton; V8 seçilince yarıçap uyarısı; Rm elle', 'E-Abkant', async (a) => {
  const { page } = a;
  await act(page, 'guide'); await page.locator('[data-ex="sac"]').click(); await ornekAc(page); await page.waitForTimeout(800);
  await tab(page, 'type');
  let tx = await body(page);
  const ton = 1.42 * 510 * 4 * 120 / (1000 * 16) / 9.807;
  expect(/V16 · oluşan iç yarıçap ≈ 2,5 mm · en kısa kanat ≈ 11,2 mm · en büyük kuvvet 2,22 ton \(Rm 510 MPa\)/.test(tx) && Math.abs(ton - 2.215) < 0.01, 'abkant özeti: ' + tx.slice(tx.indexOf('Abkant'), tx.indexOf('Abkant') + 300));
  await page.locator('#tabbody select[data-abv]').selectOption('8'); await page.waitForTimeout(300);
  tx = await body(page);
  expect(/V8 havada bükümde ~1,3 mm/.test(tx), 'V8 yarıçap uyarısı');
  const rm = page.locator('#tabbody input[data-abrm]'); await rm.fill('400'); await rm.press('Enter'); await page.waitForTimeout(300);
  tx = await body(page);
  expect(/Rm 400 MPa/.test(tx), 'elle Rm');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Kalıp: cepli kutu → çıkma açısı yetersiz, ters açı yok, izdüşüm 24 cm², erkek + dişi kalıp tutarlı; yan delikte ters açı → kalıp ayrılmaz', 'E-Kalip', async (a) => {
  const { page } = a;
  await page.evaluate(() => {
    const A = window.__app, P = A.parts;
    P.splice(0, P.length,
      { id: 901, type: 'box', op: 'add', w: 60, l: 40, h: 20, d: 30, d2: 0, di: 20, r: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, c: 0 },
      { id: 902, type: 'box', op: 'sub', w: 50, l: 30, h: 16, d: 30, d2: 0, di: 20, r: 0, x: 0, y: -1, z: 0, rx: 0, ry: 0, rz: 0, c: 0 });
    A.refreshAll(true);
  });
  await page.waitForTimeout(600);
  await tab(page, 'kalip'); await page.waitForTimeout(400);
  let tx = await body(page);
  expect(/Kalıp tasarımı/.test(tx) && /Çıkma açısı yetersiz yüzler var/.test(tx), 'durum: çıkma açısı yetersiz — ' + tx.slice(0, 200));
  expect(/Tersaçı\(kırmızı\)%0·/.test(tx.replace(/\s+/g, '')), 'ters açı yok: ' + (tx.match(/Ters açı \(kırmızı\)[^\n]*\n?[^\n]*/) || [''])[0]);
  expect(/İzdüşüm alanı \(çekme yönünde\)\s*24 cm²/.test(tx), 'izdüşüm 60 × 40 = 24 cm²: ' + (tx.match(/İzdüşüm[^\n]*\n?[^\n]*/) || [''])[0]);
  expect(/Parça hacmi\s*25,5 cm³/.test(tx), 'hacim 60·40·20 − 50·30·15 = 25,5 cm³');
  const renk = await page.evaluate(() => { const g = window.__app.kalipGroup; return { vis: g.visible, ad: g.children.map((c) => c.name) }; });
  expect(renk.vis && renk.ad.includes('kalip-renk') && renk.ad.includes('kalip-duzlem'), '3B renk katmanı ve ayırma düzlemi: ' + JSON.stringify(renk));
  await act(page, 'kl-ayir'); await page.waitForFunction(() => document.querySelector('[data-act="kl-stl-disi"]'), null, { timeout: 30000 });
  tx = await body(page);
  expect(/Denetim: erkek \+ dişi \+ boşluk = blok\s*✓ tutuyor/.test(tx), 'kalıp yarıları tutarlı: ' + (tx.match(/Denetim[^\n]*/) || [''])[0]);
  const y = await page.evaluate(() => { const g = window.__app.kalipGroup; const e = g.getObjectByName('kalip-erkek'), d = g.getObjectByName('kalip-disi'); return e && d ? { e: e.geometry.attributes.position.count, d: d.geometry.attributes.position.count, ey: e.position.y, dy: d.position.y } : null; });
  expect(y && y.e > 36 && y.d > 36 && y.ey < 0 && y.dy > 0, 'erkek altta, dişi üstte, açık gösterim: ' + JSON.stringify(y));
  expect(await page.locator('#tabbody [data-act="kl-stl-erkek"]').count() === 1 && await page.locator('#tabbody [data-act="kl-stl-disi"]').count() === 1, 'STL düğmeleri');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), act(page, 'kl-stl-disi')]);
  expect(/disi kalip\.stl$/.test(dl.suggestedFilename()), 'dişi kalıp STL indirildi: ' + dl.suggestedFilename());
  // çekme yönü −Y: tavan bu kez dişi tarafta; yine ters açı yok
  await act(page, 'kl-e-y'); await page.waitForTimeout(300);
  tx = await body(page);
  expect(/Çıkma açısı yetersiz/.test(tx) && !/Ters açı var/.test(tx), '−Y yönünde de ters açı yok');
  // yan delik (X ekseninde silindir): ters açı → kalıp ayrılmaz
  await page.evaluate(() => {
    const A = window.__app;
    A.parts.push({ id: 903, type: 'cylinder', op: 'sub', w: 30, l: 30, h: 80, d: 6, d2: 0, di: 20, r: 0, x: 0, y: 10, z: 0, rx: 0, ry: 0, rz: 90, c: 0 });
    A.refreshAll(true);
  });
  await page.waitForTimeout(800);
  await act(page, 'kl-e+y'); await page.waitForTimeout(300);
  tx = await body(page);
  expect(/Ters açı var: düz çekmeyle kalıptan çıkmaz/.test(tx) && await page.locator('#tabbody [data-act="kl-ayir"]').count() === 0 && /Ters açı giderilmeden kalıp yarıları oluşturulmaz/.test(tx), 'yan delik ters açı, ayırma kapalı');
  await tab(page, 'view'); await page.waitForTimeout(200);
  expect(await page.evaluate(() => !window.__app.kalipGroup.visible), 'başka sekmede kalıp katmanı gizli');
  // gerçek örnek: flanşa oturan göbek (değen gövdeler, 6 cıvata deliği): temas yüzü ters açı sayılmaz, kalıp tutarlı ayrılır
  await act(page, 'guide'); await page.locator('[data-ex="flans"]').click(); await ornekAc(page); await page.waitForTimeout(1200);
  await tab(page, 'kalip'); await page.waitForTimeout(400);
  tx = await body(page);
  expect(!/Ters açı var/.test(tx) && /Tersaçı\(kırmızı\)%0·/.test(tx.replace(/\s+/g, '')), 'flanş: ters açı yok');
  await act(page, 'kl-ayir'); await page.waitForFunction(() => document.querySelector('[data-act="kl-stl-disi"]') || /Kalıp ayrılamadı/.test(document.body.innerText), null, { timeout: 90000 });
  tx = await body(page);
  expect(/Denetim: erkek \+ dişi \+ boşluk = blok\s*✓ tutuyor/.test(tx), 'flanş kalıbı tutarlı: ' + (tx.match(/Denetim[^\n]*\n?[^\n]*/) || [''])[0]);
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- D. Montaj ---------- */
await T('Montaj: örnek "Mil ve burç" eşleşmeli montaj, montaj sırası planı, kaydet / aç', 'D-Montaj', async ({ page }) => {
  await act(page, 'guide'); await page.locator('[data-ex="mil"]').click(); await ornekAc(page); await page.waitForTimeout(800);
  expect(await chips(page) >= 2, 'montaj parçaları');
  await tab(page, 'mate'); const m = await body(page); expect(/eş merkez|Eş merkez|eksen|Eşleşme|eşleşme/i.test(m), 'eşleşme paneli');
  await tab(page, 'asm'); await page.waitForTimeout(300);
  const b0 = await body(page);
  if (/as-go/.test(await page.locator('#tabbody').innerHTML())) await act(page, 'as-go');
  await page.waitForTimeout(1500);
  const b1 = await body(page);
  expect(/adım|Adım|sıra|Sıra/.test(b0 + b1), 'montaj sırası');
  // montaj videosu: baştan sona oynatılır, bitince WebM iner, düğme eski hâline döner
  // (başsız Chromium Türkçe harfli dosya adını "download" diye bildirir: adı bağlantının download özelliğinden okunur)
  await page.evaluate(() => { const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__sonIndirme = this.download; return c.call(this); }; });
  const v = await download(page, () => act(page, 'as-rec'));
  const vAd = await page.evaluate(() => window.__sonIndirme);
  expect(/^Mil ve burç-montaj\.(webm|mp4)$/.test(vAd) && v.size > 2000, 'montaj videosu: ' + vAd + ' ' + v.size);
  expect(/⏺ Video/.test(await body(page)) && !/Kayıtta/.test(await body(page)), 'kayıt bitti');
  // iş emri PDF (montaj sırası dahil): adet 2
  await tab(page, 'calc');
  await act(page, 'is-emri'); await page.waitForSelector('#ie');
  expect(/montaj sırası, kontrol/.test(await page.locator('#ie').innerText()), 'montaj sırası girecek');
  await page.fill('#ie-adet', '2');
  const ie = await download(page, () => page.locator('#ie [data-ie="olustur"]').click());
  const ieAd = await page.evaluate(() => window.__sonIndirme);
  expect(/^Mil ve burç-is-emri\.pdf$/.test(ieAd) && ie.text.startsWith('%PDF') && /\/Count [1-9]/.test(ie.text) && ie.size > 20000, 'iş emri PDF: ' + ieAd + ' ' + ie.size);
  expect(!(await page.locator('#ie').count()), 'pencere kapandı');
  await tab(page, 'asm');
  await act(page, 'projects'); await page.locator('#pname').fill('e2e-montaj'); await act(page, 'dlg-save'); await page.waitForTimeout(200);
  const n = await chips(page);
  await page.reload(); await waitReady(page); await act(page, 'projects'); await page.locator('[data-open="e2e-montaj"]').click(); await page.waitForTimeout(800);
  expect(await chips(page) === n, 'montaj açıldı');
});

/* ---------- E. Sac metal ---------- */
await T('Sac: U kanal örneği, açınım boyu panelde, açınım DXF boyu açınım boyuna eşit', 'E-Sac', async ({ page }) => {
  await act(page, 'guide'); await page.locator('[data-ex="sac"]').click(); await ornekAc(page); await page.waitForTimeout(800);
  await tab(page, 'dims');
  const tx = await body(page), m = tx.match(/Açınım boyu: ([\d.,]+) mm × ([\d.,]+) mm/);
  expect(m, 'açınım boyu yazısı: ' + tx.slice(0, 300));
  const num = (t) => parseFloat(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t), flatL = num(m[1]), W = num(m[2]);
  await tab(page, 'type');
  const dxf = await download(page, () => act(page, 'sh-dxf'));
  expect(/LINE/.test(dxf.text), 'DXF çizgi');
  // DXF X kapsamı = açınım boyu
  const xs = [], ys = []; const L = dxf.text.split(/\r?\n/).map((s) => s.trim());
  for (let i = 0; i < L.length - 1; i++) { if (L[i] === '10' || L[i] === '11') xs.push(+L[i + 1]); if (L[i] === '20' || L[i] === '21') ys.push(+L[i + 1]); }
  const ex = Math.max(...xs) - Math.min(...xs), ey = Math.max(...ys) - Math.min(...ys);
  expect(Math.abs(Math.max(ex, ey) - Math.max(flatL, W)) < 0.6 && Math.abs(Math.min(ex, ey) - Math.min(flatL, W)) < 0.6, `DXF kapsamı ${ex.toFixed(2)}×${ey.toFixed(2)} ≠ ${flatL}×${W}`);
});

/* ---------- K-Kısıt: kroki nokta kısıtları (çizgi üzerinde, orijinden konum, yatay mesafe), konum alanları ---------- */
await T('Kroki kısıtları: beşgende köşe çizgi üzerinde, orijinden konum (canlı değişir), iki köşe arası yatay mesafe; dikdörtgen ve daire konum alanları; parçaya kısıtlarıyla geçer', 'K-Kısıt', async ({ page }) => {
  await act(page, 'sketch-new'); await page.waitForSelector('#sk canvas'); await page.waitForTimeout(400);
  const sk = (sel) => page.locator('#sk [data-a="' + sel + '"]').click();
  const tapW = async (u, v) => { const [x, y] = await page.evaluate(([u, v]) => window.__sk.scr(u, v), [u, v]); await page.mouse.click(x, y); await page.waitForTimeout(120); };
  const pts = () => page.evaluate(() => window.__sk.shape.pts.map((q) => q.map((v) => Math.round(v * 1000) / 1000)));
  const clearSel = async () => { const b = await page.locator('#sk canvas').boundingBox(); await page.mouse.click(b.x + 15, b.y + b.height - 15); await page.waitForTimeout(120); };
  const fill = async (id, v) => { const i = page.locator('#sk [data-f="' + id + '"]'); await i.fill(String(v)); await page.waitForTimeout(200); };
  for (const [u, v] of [[0, 0], [40, 0], [40, 30], [20, 50], [0, 30], [0, 0]]) await tapW(u, v);
  expect(await page.evaluate(() => window.__sk.shape.closed && window.__sk.shape.pts.length === 5), 'beşgen kapandı');
  await sk('tool-cons');
  // köşe 4 (20, 50) + kenar 2 (40,0 – 40,30) → çizgi üzerinde
  await tapW(20, 50); await tapW(40, 15);
  await sk('c-on'); await page.waitForTimeout(200);
  let p = await pts();
  expect(Math.abs(p[3][0] - p[1][0]) < 1e-3 && Math.abs(p[1][0] - p[2][0]) < 1e-3, 'köşe 4 kenar 2 doğrusunda: ' + JSON.stringify(p));
  // seçimi boşalt, köşe 1 → orijinden yatay 5, sonra canlı 8
  await clearSel();
  await tapW(p[0][0], p[0][1]);
  await fill('cox', 5); await sk('c-ox'); await page.waitForTimeout(200);
  p = await pts(); expect(Math.abs(p[0][0] - 5) < 1e-3, 'köşe 1 x = 5: ' + JSON.stringify(p[0]));
  await fill('cox', 8); p = await pts(); expect(Math.abs(p[0][0] - 8) < 1e-3, 'canlı değişti: ' + JSON.stringify(p[0]));
  // köşe 1 ve 2 → yatay mesafe 60
  await clearSel();
  p = await pts(); await tapW(p[0][0], p[0][1]); await tapW(p[1][0], p[1][1]);
  await fill('cdx', 60); await sk('c-dx'); await page.waitForTimeout(200);
  p = await pts(); expect(Math.abs(Math.abs(p[1][0] - p[0][0]) - 60) < 1e-3 && Math.abs(p[0][0] - 8) < 1e-3, 'yatay mesafe 60, köşe 1 yerinde: ' + JSON.stringify(p));
  expect(Math.abs(p[3][0] - p[1][0]) < 1e-3, 'önceki kısıt korunuyor');
  const cons = await page.evaluate(() => window.__sk.shape.cons.map((c) => c.t).sort().join(','));
  expect(/dx/.test(cons) && /on/.test(cons) && /ox/.test(cons), 'kısıtlar: ' + cons);
  // daire konum alanları (ayrı şekil)
  await sk('tool-circle');
  const [cx, cy] = await page.evaluate(() => window.__sk.scr(30, 15)), [ex, ey] = await page.evaluate(() => window.__sk.scr(35, 15));
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(ex, ey, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200);
  await fill('ccx', 33); await fill('ccy', 12); await fill('cd', 6);
  const ci = await page.evaluate(() => { const s = window.__sk.shape; return s.kind + ' ' + s.c.join(',') + ' ' + s.r; });
  expect(ci === 'circle 33,12 3', 'daire: ' + ci);
  // dikdörtgen konum alanları
  await sk('tool-rect');
  const [ax, ay] = await page.evaluate(() => window.__sk.scr(12, 20)), [bx, by] = await page.evaluate(() => window.__sk.scr(20, 26));
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200);
  await fill('rw', 6); await fill('rh', 4); await fill('rx', 15); await fill('ry', 5);
  const re = await page.evaluate(() => { const s = window.__sk.shape; return s.kind + ' ' + [Math.min(s.a[0], s.b[0]), Math.min(s.a[1], s.b[1]), Math.abs(s.b[0] - s.a[0]), Math.abs(s.b[1] - s.a[1])].join(','); });
  expect(re === 'rect 15,5,6,4', 'dikdörtgen: ' + re);
  await shot(page, 'kroki-kisit');
  await sk('done'); await page.waitForTimeout(800);
  const part = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { type: p.type, cons: (p.cons || [])[0] || [], more: (p.more || []).length }; });
  expect(part.type === 'sketch' && part.more === 2 && part.cons.some((c) => c.t === 'on') && part.cons.some((c) => c.t === 'dx' && c.L === 60), 'parça: ' + JSON.stringify(part));
});

/* ---------- K-Eğri: kroki serbest eğrisi ---------- */
await T('Kroki eğrisi: Eğri aracıyla 4 noktalı kapalı eğri → parça eğrinin noktalarıyla oluşur; yeniden açınca 4 kontrol noktası gelir, bir noktayı sivri yapınca parça değişir', 'K-Eğri', async ({ page }) => {
  await act(page, 'sketch-new'); await page.waitForSelector('#sk canvas'); await page.waitForTimeout(400);
  const sk = (sel) => page.locator('#sk [data-a="' + sel + '"]').click();
  const tapW = async (u, v) => { const [x, y] = await page.evaluate(([u, v]) => window.__sk.scr(u, v), [u, v]); await page.mouse.click(x, y); await page.waitForTimeout(120); };
  await sk('tool-curve');
  for (const [u, v] of [[0, 0], [40, 0], [40, 30], [0, 30], [0, 0]]) await tapW(u, v);
  let sh = await page.evaluate(() => { const s = window.__sk.shape; return { n: s.pts.length, sm: s.sm, closed: s.closed, cons: s.cons.length }; });
  expect(sh.closed && sh.n === 4 && sh.sm.join() === '0,1,2,3' && sh.cons === 0, 'eğri şekli: ' + JSON.stringify(sh));
  await sk('done'); await page.waitForTimeout(900);
  // parçanın kendi çizim noktalarının kapsamı (sahnede başka parça da var)
  const geo = () => page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1], u = p.pts.map((q) => q[0]), v = p.pts.map((q) => q[1]); return [Math.max(...u) - Math.min(...u), p.h, Math.max(...v) - Math.min(...v)].map((x) => Math.round(x * 100) / 100); });
  let part = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { type: p.type, n: p.pts.length, eg: p.egri && p.egri[0] }; });
  expect(part.type === 'sketch' && part.n > 30 && part.eg && part.eg.cp.length === 4 && part.eg.sm.length === 4, 'parça: ' + JSON.stringify({ ...part, eg: part.eg && { cp: part.eg.cp.length, sm: part.eg.sm } }));
  let g = await geo();
  expect(g[0] > 40 && g[0] < 52 && g[2] > 30 && g[2] < 42 && g[1] > 0, 'eğri kontrol noktalarından geçip biraz dışarı taşar: ' + JSON.stringify(g));
  // yeniden aç: kontrol noktaları gelir; 3. noktayı sivri yap
  await act(page, 'sketch-edit'); await page.waitForSelector('#sk canvas'); await page.waitForTimeout(400);
  sh = await page.evaluate(() => { const s = window.__sk.shape; return { n: s.pts.length, sm: s.sm }; });
  expect(sh.n === 4 && sh.sm.join() === '0,1,2,3', 'yeniden açınca kontrol noktaları: ' + JSON.stringify(sh));
  await sk('tool-cons');
  const p2 = await page.evaluate(() => window.__sk.shape.pts[2]);
  await tapW(p2[0], p2[1]);
  await sk('c-sm'); await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.__sk.shape.sm.join()) === '0,1,3', 'nokta sivri yapıldı');
  await sk('done'); await page.waitForTimeout(900);
  part = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { n: p.pts.length, sm: p.egri && p.egri[0] && p.egri[0].sm }; });
  expect(part.sm && part.sm.join() === '0,1,3', 'güncellendi: ' + JSON.stringify(part));
  // hepsini sivri yapınca eğri bilgisi kalkar, parça 4 köşeli olur
  await act(page, 'sketch-edit'); await page.waitForSelector('#sk canvas'); await page.waitForTimeout(400);
  await sk('tool-cons');
  for (const i of [0, 1, 3]) { const q = await page.evaluate((i) => window.__sk.shape.pts[i], i); await tapW(q[0], q[1]); await sk('c-sm'); await page.waitForTimeout(100); await tapW(q[0], q[1]); }
  await sk('done'); await page.waitForTimeout(900);
  part = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { n: p.pts.length, eg: p.egri === undefined }; });
  expect(part.n === 4 && part.eg, 'eğrisiz: ' + JSON.stringify(part));
  g = await geo(); expect(g[0] === 40 && g[2] === 30, 'dikdörtgen: ' + JSON.stringify(g));
});

/* ---------- P-Değişken: global değişkenler, denklemler, bağlı ölçüler, geri sarma ---------- */
await T('Değişkenler: L = 120, D = L/4; kutunun genişliği L/2, Z konumu D → L değişince parça güncellenir; bağlı alan kilitli görünür; döngü ve hatalı ifade Türkçe uyarı verir; geri al, kayıt, geri sarma', 'P-Değişken', async ({ page }) => {
  const pv = (i, f) => page.locator(`#tabbody [data-pv="${i},${f}"]`);
  const pe = (k) => page.locator(`#tabbody [data-pe="${k}"]`);
  const P = () => page.evaluate(() => { const A = window.__app, p = A.parts[0]; return { w: p.w, z: p.z, eq: p.eq || null, ...A.param, n: A.parts.length }; });
  const bboxX = () => page.evaluate(() => { const g = window.__app.lastClean; g.computeBoundingBox(); return Math.round((g.boundingBox.max.x - g.boundingBox.min.x) * 100) / 100; });
  const bbox = () => page.evaluate(() => { const g = window.__app.lastClean; g.computeBoundingBox(); const b = g.boundingBox; return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => Math.round(v * 10) / 10).join(','); });
  await tab(page, 'param');
  expect(/Henüz değişken yok/.test(await body(page)), 'boş liste ipucu');
  await act(page, 'pv-add'); await page.waitForTimeout(200);
  await pv(0, 'ifade').fill('120'); await page.waitForTimeout(200);
  await act(page, 'pv-add'); await page.waitForTimeout(200);
  await pv(1, 'ad').fill('D'); await pv(1, 'ifade').fill('L/4'); await page.waitForTimeout(250);
  let s = await P();
  expect(s.vars.map((v) => v.ad + '=' + v.ifade).join(',') === 'L=120,D=L/4' && s.deger.L === 120 && s.deger.D === 30, 'değişkenler: ' + JSON.stringify(s.vars) + JSON.stringify(s.deger));
  expect(await page.locator('#pv-info-1').innerText() === '= 30', 'D değeri gösterilir: ' + await page.locator('#pv-info-1').innerText());
  // bağla: genişlik = L/2, Z = D
  await pe('w').fill('L/2'); await pe('z').fill('D'); await page.waitForTimeout(400);
  s = await P();
  expect(s.w === 60 && s.z === 30 && s.eq.w === 'L/2' && s.eq.z === 'D', 'bağlandı: ' + JSON.stringify(s));
  expect(await bboxX() === 60, 'model genişliği 60: ' + await bboxX());
  // L = 200 → genişlik 100, Z 50
  await pv(0, 'ifade').fill('200'); await page.waitForTimeout(400);
  s = await P(); expect(s.w === 100 && s.z === 50, 'L değişince güncellendi: ' + JSON.stringify({ w: s.w, z: s.z }));
  expect(await bboxX() === 100, 'model genişliği 100');
  // ondalık virgül ve fonksiyon
  await pv(0, 'ifade').fill('max(150; 2,5*40)'); await page.waitForTimeout(300);
  s = await P(); expect(s.deger.L === 150 && s.w === 75, 'virgül ve max: ' + JSON.stringify(s.deger));
  // Ölçü sekmesinde kilitli ve ƒ işaretli
  await tab(page, 'dims');
  const ro = await page.evaluate(() => { const i = document.querySelector('#tabbody [data-k="w"]'); return { ro: i.readOnly, lbl: i.closest('label').innerText, h: document.querySelector('#tabbody [data-k="h"]').readOnly }; });
  expect(ro.ro && /ƒ = L\/2/.test(ro.lbl) && !ro.h, 'bağlı alan kilitli: ' + JSON.stringify(ro));
  await tab(page, 'param');
  // hatalı ifade: parça son geçerli değerde kalır, uyarı Türkçe
  await pv(1, 'ifade').fill('L/'); await page.waitForTimeout(300);
  s = await P(); expect(s.w === 75 && /yarım/.test(s.satir[1]) && s.err['1.z'], 'hatalı ifade: ' + JSON.stringify({ w: s.w, z: s.z, sat: s.satir, err: s.err }));
  expect(/⚠/.test(await page.locator('#pv-info-1').innerText()), 'uyarı görünür');
  // döngü
  await pv(1, 'ifade').fill('L+1'); await pv(0, 'ifade').fill('D*2'); await page.waitForTimeout(300);
  s = await P(); expect(/Döngü/.test(s.satir[0]) && /Döngü/.test(s.satir[1]), 'döngü: ' + JSON.stringify(s.satir));
  await pv(0, 'ifade').fill('120'); await pv(1, 'ifade').fill('L/4'); await page.waitForTimeout(300);
  s = await P(); expect(s.w === 60 && s.z === 30 && !s.satir[0] && !s.satir[1], 'düzeldi: ' + JSON.stringify({ w: s.w, z: s.z }));
  // bağı kaldır: alan boşaltılınca eq silinir, değer kalır
  await pe('z').fill(''); await page.waitForTimeout(300);
  s = await P(); expect(s.z === 30 && s.eq && !('z' in s.eq) && s.eq.w === 'L/2', 'bağ kaldırıldı: ' + JSON.stringify(s.eq));
  // geri al: bağ geri gelir
  await act(page, 'undo'); await page.waitForTimeout(400);
  s = await P(); expect(s.eq && s.eq.z === 'D', 'geri al bağı geri getirdi: ' + JSON.stringify(s.eq));
  // geri sarma: 2. parça ekle, kaydırıcıyla 1. adıma dön
  await page.evaluate(() => { const A = window.__app; A.applyCommands(A.parseVoice('silindir ekle'), 'silindir ekle'); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[0].click(); });
  await tab(page, 'param'); await page.waitForTimeout(200);
  expect((await P()).n === 2, 'iki parça');
  const full = await bbox();
  await page.evaluate(() => { const r = document.querySelector('#tabbody [data-roll]'); r.value = '1'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(500);
  const one = await bbox();
  s = await P(); expect(s.rollTo === 1 && await bboxX() === 60 && one !== full, 'geri sarıldı: ' + JSON.stringify({ r: s.rollTo, one, full }));
  expect(/Geri sarıldı: ilk 1 \/ 2/.test(await page.evaluate(() => document.body.innerText)), 'geri sarma uyarısı');
  await act(page, 'roll-end'); await page.waitForTimeout(500);
  s = await P(); expect(s.rollTo === null && await bbox() === full, 'tüm adımlar: ' + await bbox());
  await shot(page, 'degisken');
  await pv(0, 'ad').scrollIntoViewIfNeeded(); await shot(page, 'degisken-ust');
  // kayıt: sayfa yenilenince değişkenler ve bağlar korunur
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  s = await P();
  expect(s.vars.length === 2 && s.deger.D === 30 && s.eq && s.eq.w === 'L/2' && s.w === 60, 'yenilemeden sonra: ' + JSON.stringify({ v: s.vars, eq: s.eq, w: s.w }));
});

/* ---------- P-Varyant: varyantlar (konfigürasyon) ve tasarım tablosu ---------- */
await T('Varyantlar: L değişkeni, Kısa / Uzun varyant; etkin varyant ölçüyü değiştirir, boş hücre Ana değeri kullanır; varyanta özel gizli parça; CSV indir ve geri yükle; sil; kayıt', 'P-Varyant', async ({ page }) => {
  const P = () => page.evaluate(() => { const A = window.__app; return { w: A.parts[0].w, hid: A.parts.map((q) => !!q.hidden), ...JSON.parse(JSON.stringify(A.param)) }; });
  // hazırlık: L = 120, D = 30; kutu genişliği L/2, derinliği D; ikinci parça silindir
  await page.evaluate(() => { const A = window.__app; A.applyCommands(A.parseVoice('silindir ekle'), 'silindir ekle'); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[0].click(); });
  await tab(page, 'param');
  await act(page, 'pv-add'); await page.locator('#tabbody [data-pv="0,ifade"]').fill('120');
  await act(page, 'pv-add'); await page.locator('#tabbody [data-pv="1,ad"]').fill('D'); await page.locator('#tabbody [data-pv="1,ifade"]').fill('30');
  await page.locator('#tabbody [data-pe="w"]').fill('L/2'); await page.locator('#tabbody [data-pe="l"]').fill('D'); await page.waitForTimeout(300);
  expect((await P()).w === 60, 'Ana: genişlik 60');
  // Varyant 1 → adı Kısa, L = 80
  await act(page, 'vr-add'); await page.waitForTimeout(300);
  let s = await P(); expect(s.cfg.list.length === 1 && s.cfg.aktif === 0 && s.cfg.list[0].ad === 'Varyant 1', 'varyant eklendi: ' + JSON.stringify(s.cfg));
  await page.locator('#tabbody [data-vr="0"]').fill('Kısa');
  await page.locator('#tabbody [data-vc="0,L"]').fill('80'); await page.waitForTimeout(300);
  s = await P(); expect(s.w === 40 && s.deger.L === 80 && s.deger.D === 30 && s.cfg.list[0].ad === 'Kısa', 'Kısa: genişlik 40, D Ana değeri: ' + JSON.stringify({ w: s.w, d: s.deger, c: s.cfg.list }));
  expect(await page.locator('#vr-aktif').innerText() === 'Kısa', 'etkin adı');
  // Kısa varyantında silindiri gizle
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[1].click(); });
  await tab(page, 'param'); await act(page, 'hide'); await page.waitForTimeout(300);
  expect((await P()).hid.join() === 'false,true', 'silindir Kısa varyantta gizli');
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[0].click(); });
  await tab(page, 'param');
  // Uzun: L = 200, D = L/5 (silindir görünür, çünkü Kısa'dan kopyalanır ama sonra gösteririz)
  await act(page, 'vr-add'); await page.waitForTimeout(300);
  s = await P(); expect(s.cfg.aktif === 1 && s.hid.join() === 'false,true' && s.w === 40, 'yeni varyant şimdiki durumdan başlar: ' + JSON.stringify({ a: s.cfg.aktif, h: s.hid, w: s.w }));
  await page.locator('#tabbody [data-vr="1"]').fill('Uzun');
  await page.locator('#tabbody [data-vc="1,L"]').fill('200'); await page.locator('#tabbody [data-vc="1,D"]').fill('L/5'); await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[1].click(); });
  await tab(page, 'param'); await act(page, 'hide'); await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelectorAll('#chips .chip')[0].click(); });
  await tab(page, 'param');
  s = await P(); expect(s.w === 100 && s.deger.D === 40 && s.hid.join() === 'false,false', 'Uzun: ' + JSON.stringify({ w: s.w, d: s.deger, h: s.hid }));
  // geçişler: Ana ↔ Kısa ↔ Uzun
  await act(page, 'vr-on--1'); await page.waitForTimeout(300);
  s = await P(); expect(s.w === 60 && s.deger.D === 30 && s.hid.join() === 'false,false' && s.cfg.aktif === -1, 'Ana: ' + JSON.stringify({ w: s.w, h: s.hid }));
  await act(page, 'vr-on-0'); await page.waitForTimeout(300);
  s = await P(); expect(s.w === 40 && s.hid.join() === 'false,true', 'Kısa geri: ' + JSON.stringify({ w: s.w, h: s.hid }));
  // geri al: Ana'ya döner
  await act(page, 'undo'); await page.waitForTimeout(400);
  s = await P(); expect(s.cfg.aktif === -1 && s.w === 60, 'geri al: ' + JSON.stringify({ a: s.cfg.aktif, w: s.w }));
  await act(page, 'redo'); await page.waitForTimeout(400);
  // CSV indir
  await tab(page, 'param');
  const dl = await download(page, () => act(page, 'vr-csv'));
  expect(/tasarim-tablosu\.csv$/.test(dl.name) && dl.text.replace(/^﻿/, '').split('\r\n')[0] === 'Varyant;L;D' && dl.text.includes('Ana;120;30') && dl.text.includes('Kısa;80;') && dl.text.includes('Uzun;200;L/5'), 'CSV: ' + JSON.stringify(dl.text));
  // Excel'de düzenlenmiş tablo yükle: Uzun L=250, yeni varyant Orta, yeni değişken T
  const csv = '﻿Varyant;L;D;T\r\nAna;120;30;3\r\nKısa;80;;\r\nUzun;250;L/5;\r\nOrta;150;;2\r\n';
  const f = path.join(OUT, 'tasarim-tablosu-test.csv'); fs.writeFileSync(f, csv);
  await choose(page, () => act(page, 'vr-csv-in'), f); await page.waitForTimeout(600);
  s = await P();
  expect(s.cfg.list.map((v) => v.ad).join() === 'Kısa,Uzun,Orta' && s.vars.map((v) => v.ad + '=' + v.ifade).join() === 'L=120,D=30,T=3' && s.cfg.list[0].gizli.length === 1, 'yüklendi: ' + JSON.stringify({ l: s.cfg.list, v: s.vars }));
  expect(s.cfg.list[s.cfg.aktif].ad === 'Kısa' && s.w === 40 && s.hid.join() === 'false,true', 'etkin varyant korundu: ' + JSON.stringify({ a: s.cfg.aktif, w: s.w, h: s.hid }));
  await act(page, 'vr-on-1'); await page.waitForTimeout(300);
  expect((await P()).w === 125, 'Uzun L=250');
  // hatalı tablo: değişmez
  fs.writeFileSync(f, 'Varyant;2x\r\nA;1\r\n');
  await choose(page, () => act(page, 'vr-csv-in'), f); await page.waitForTimeout(500);
  expect((await P()).cfg.list.length === 3, 'hatalı tablo yüklenmedi');
  // Uzun'u sil (etkin) → Ana
  await act(page, 'vr-del-1'); await page.waitForTimeout(300);
  s = await P(); expect(s.cfg.list.map((v) => v.ad).join() === 'Kısa,Orta' && s.cfg.aktif === -1 && s.w === 60, 'silindi: ' + JSON.stringify({ l: s.cfg.list.map((v) => v.ad), a: s.cfg.aktif, w: s.w }));
  await act(page, 'vr-on-1'); await page.waitForTimeout(300);
  await shot(page, 'varyant');
  // kayıt
  await page.waitForTimeout(1500);
  await page.reload(); await waitReady(page);
  s = await P();
  expect(s.cfg.list.length === 2 && s.cfg.aktif === 1 && s.w === 75 && s.cfg.list[0].gizli.length === 1, 'yenileyince: ' + JSON.stringify({ c: s.cfg, w: s.w }));
});

/* ---------- E-Tava: flanşlı sac (kenar flanşı, köşe kapatma, açınım) ---------- */
await T('Sac tava: 4 kenar flanşı, açınım = ölçüler − büküm düşümü; flanş kaldırma, kapalı köşe, 90° dışı uyarı, düz açınım, DXF ve kayıt', 'E-Tava', async ({ page }) => {
  await page.evaluate(() => { const A = window.__app, p = A.parts[0]; Object.assign(p, { type: 'sheet', st: 2, sr: 2, sw: 50, sk: 0.44, flat: false, sh: 'L', sa0: 0, seg: [{ L: 40 }, { a: 90, L: 40 }], name: 'Tava' }); A.refreshAll(true); });
  await tab(page, 'type'); await act(page, 'shp-tava'); await page.waitForTimeout(400);
  await tab(page, 'dims');
  const info = () => page.evaluate(() => (document.getElementById('tava-info') || {}).textContent || '');
  const geo = () => page.evaluate(() => {
    const g = window.__app.lastClean; g.computeBoundingBox(); const s = g.boundingBox.getSize(new window.__app.THREE.Vector3());
    const pa = g.attributes.position.array, ix = g.index ? g.index.array : null, n = ix ? ix.length : pa.length / 3; let V = 0;
    const P = (k) => { const j = (ix ? ix[k] : k) * 3; return [pa[j], pa[j + 1], pa[j + 2]]; };
    for (let k = 0; k < n; k += 3) { const a = P(k), b = P(k + 1), c = P(k + 2); V += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
    return { s: [s.x, s.y, s.z].map((v) => Math.round(v * 100) / 100), V: Math.round(V) };
  });
  // BA = π/2·(2 + 0,44·2) = 4,524; BD = 2·4 − 4,524 = 3,476 → 120 + 60 − 6,952 = 173,05; 80 + 60 − 6,952 = 133,05
  expect(/Açınım boyu: 173[.,]05 mm × 133[.,]05 mm · 4 büküm/.test(await info()) && /BD 3[.,]48 mm/.test(await info()), 'açınım bilgisi: ' + await info());
  let g = await geo();
  expect(JSON.stringify(g.s) === '[120,30,80]', 'dış ölçü ' + JSON.stringify(g.s));
  expect(Math.abs(g.V - 38731) <= 3, 'hacim ' + g.V + ' (beklenen ≈ 38 731 mm³)');
  // sol flanşı kaldır: X açınımı 120 + 30 − 3,476 = 146,52
  const fl = async (k, v) => { const i = page.locator(`#tabbody [data-fl="${k}"]`); await i.fill(String(v)); await page.waitForTimeout(300); };
  await fl('sol', 0);
  expect(/Açınım boyu: 146[.,]52 mm × 133[.,]05 mm · 3 büküm/.test(await info()), 'sol flanşsız: ' + await info());
  await fl('sol', 30);
  // kapalı köşe: ön/arka 4 mm, sol/sağ 1,6 mm uzar → hacim + 4·2·26·4 + 4·2·26·1,6 = + 1165
  await act(page, 'kk-kapali'); await page.waitForTimeout(400);
  expect(/köşeler kapalı \(aralık 0[.,]4 mm\)/.test(await info()), 'kapalı köşe bilgisi: ' + await info());
  const g2 = await geo();
  expect(Math.abs(g2.V - g.V - 1165) <= 3, 'kapalı köşe hacim farkı ' + (g2.V - g.V));
  await setK(page, 'tq', 60); await page.waitForTimeout(300);
  expect(/Kapalı köşe yalnızca 90° flanşta/.test(await info()), '60° uyarısı: ' + await info());
  await setK(page, 'tq', 90); await page.waitForTimeout(300);
  // düz açınım
  await tab(page, 'type'); await act(page, 'sh-flat'); await page.waitForTimeout(500);
  g = await geo();
  expect(JSON.stringify(g.s) === '[173.05,2,133.05]', 'açınım ölçüsü ' + JSON.stringify(g.s));
  const dxf = await download(page, () => act(page, 'sh-dxf'));
  const L = dxf.text.split(/\r?\n/).map((x) => x.trim()), xs = [], ys = [];
  for (let i = 0; i < L.length - 1; i++) { if (L[i] === '10' || L[i] === '11') xs.push(+L[i + 1]); if (L[i] === '20' || L[i] === '21') ys.push(+L[i + 1]); }
  const ex = Math.max(...xs) - Math.min(...xs), ey = Math.max(...ys) - Math.min(...ys);
  expect(Math.abs(ex - 173.05) < 0.01 && Math.abs(ey - 133.05) < 0.01, `DXF kapsamı ${ex}×${ey}`);
  expect(/BUKUM/.test(dxf.text), 'büküm katmanı');
  await act(page, 'sh-flat'); await page.waitForTimeout(300);
  // kayıt
  await act(page, 'projects'); await page.locator('#pname').fill('e2e-tava'); await act(page, 'dlg-save'); await page.waitForTimeout(200);
  await page.reload(); await waitReady(page); await act(page, 'projects'); await page.locator('[data-open="e2e-tava"]').click(); await page.waitForTimeout(800);
  const p0 = await page.evaluate(() => { const p = window.__app.parts[0]; return { sm: p.sm, kk: p.kk, fl: p.fl }; });
  expect(p0.sm === 'tava' && p0.kk === 'kapali' && p0.fl.sol === 30, 'kayıttan geri geldi: ' + JSON.stringify(p0));
});

/* ---------- F. Üretim ---------- */
await T('Üretim: 100 mm çelik küp ağırlığı ρV = 7,85 kg; masa iskeleti kesim listesi, kesim optimizasyonu, kaynak ve maliyet panelleri', 'F-Üretim', async ({ page }) => {
  const c = await chips(page);
  for (let i = c - 1; i > 0; i--) { await page.locator('#chips .chip').nth(i).click(); await act(page, 'del'); }
  await page.locator('#chips .chip').first().click();
  await tab(page, 'type'); await act(page, 'type-box'); await tab(page, 'dims');
  await setK(page, 'w', 100); await setK(page, 'h', 100); await setK(page, 'l', 100); await setK(page, 'r', 0); await setK(page, 'c', 0); await setK(page, 'tp', 0);
  await page.waitForTimeout(500);
  await tab(page, 'wgt'); await page.waitForTimeout(800);
  const w = await body(page), kg = w.match(/([\d]+,\d+) kg/);
  expect(kg, 'kg yazısı: ' + w.slice(0, 200));
  const v = parseFloat(kg[1].replace(',', '.'));
  expect(Math.abs(v - 7.85) / 7.85 < 0.01, 'ağırlık ' + v + ' kg (beklenen 7,85)');
  await act(page, 'guide'); await page.locator('[data-ex="masa"]').click(); await ornekAc(page); await page.waitForTimeout(1000);
  await tab(page, 'type');
  const csv = await download(page, () => act(page, 'fr-csv'));
  expect(csv.text.split('\n').length > 3, 'kesim listesi CSV');
  await act(page, 'cut-opt'); await page.waitForTimeout(800);
  const ov = await page.locator('body').innerText();
  expect(/boy|Boy|fire|Fire/.test(ov), 'kesim optimizasyonu ekranı');
  await page.evaluate(() => { for (const id of ['cut', 'cutopt']) document.getElementById(id)?.remove(); });
  await page.reload(); await waitReady(page);
  await tab(page, 'weld'); await act(page, 'wd-detect');
  await waitText(page, '#tabbody', /birleşim|Birleşim/, 60000);
  await page.waitForFunction(() => !/aranıyor/.test(document.querySelector('#tabbody').innerText), null, { timeout: 60000 });
  const wtx = await body(page);
  // masa iskeleti: 4 dikme, 8 kuşak (40×40 kutu) → 16 uç birleşimi, her biri çepeçevre 4 × 40 = 160 mm
  expect(/16 olası kaynak birleşimi/.test(wtx), 'kaynak birleşimi sayısı 16: ' + wtx.slice(0, 300).replace(/\n/g, ' / '));
  expect((wtx.match(/Çepeçevre · 160 mm/g) || []).length === 16, 'her birleşim çepeçevre 160 mm');
  await act(page, 'wd-all'); await page.waitForTimeout(500);
  expect(/Toplam bağlantı uzunluğu\s*2[.,]?560 mm/.test(await body(page)), 'onaylı toplam 16 × 160 = 2560 mm: ' + (await body(page)).match(/Toplam bağlantı uzunluğu[^\n]*\n[^\n]*/)?.[0])
  await tab(page, 'cost'); await page.waitForTimeout(800);
  const ctx = await body(page);
  expect(/₺|TL/.test(ctx) && /\d/.test(ctx), 'maliyet paneli sayı ve para birimi: ' + ctx.slice(0, 200));
});

/* ---------- G. 3 eksen CAM ---------- */
await T('3 eksen CAM: takım yolu, simülasyon, Fanuc G-kodu', 'G-CAM3', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 60); await setK(page, 'h', 20); await setK(page, 'l', 40);
  await tab(page, 'cam');
  await act(page, 'c5-mode-3').catch(() => {});
  const t0 = Date.now(); await act(page, 'cn-go');
  await waitText(page, '#tabbody', /G-kodunu indir|⛔|hata/i, 120000);
  perf.push(['3 eksen CAM hesap (60×40×20 kutu)', Date.now() - t0, 'ms']);
  const g = await download(page, () => act(page, 'cn-dl'));
  expect(/^%/.test(g.text) && /G21/.test(g.text) && /M30/.test(g.text), 'G-kodu başı / sonu');
  expect(/G43 Z/.test(g.text) && /\nG1 /.test(g.text), 'takım boyu telafisi ve kesme hareketi');
  await act(page, 'cn-sim'); await page.waitForTimeout(1500);
});

await T('3 eksen kumanda ayarları: Heidenhain eski TNC (M140 yok) ve MB sayı; Mazak dosya adı program numarası (425.eia), % işaretsiz', 'G-CAM3', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 60); await setK(page, 'h', 20); await setK(page, 'l', 40);
  await tab(page, 'cam'); await act(page, 'c5-mode-3').catch(() => {});
  const sel = async (k, v) => { await page.locator(`#tabbody [data-cs="${k}"]`).selectOption(v); await page.waitForTimeout(200); };
  const fill = async (k, v) => { const i = page.locator(`#tabbody [data-cq="${k}"]`); await i.fill(String(v)); await i.dispatchEvent('change'); await page.waitForTimeout(200); };
  await sel('post', 'heidenhain');
  await act(page, 'cn-go'); await waitText(page, '#tabbody', /G-kodunu indir|⛔/i, 120000);
  let g = await download(page, () => act(page, 'cn-dl'));
  expect(/M140 MB MAX/.test(g.text) && /\.h$/.test(g.name), 'varsayılan MB MAX');
  await sel('hhRet', 'deger'); await fill('hhMB', 40);
  g = await download(page, () => act(page, 'cn-dl'));
  expect(/ M140 MB 40\r\n/.test(g.text) && !/MB MAX/.test(g.text), 'MB sayı');
  await sel('hhRet', 'eski');
  expect(/Eski TNC: M140 ve CYCL DEF 200 kullanılmaz/.test(await body(page)), 'eski TNC açıklaması');
  g = await download(page, () => act(page, 'cn-dl'));
  expect(!g.text.split('\r\n').some((l) => !/^\d+ ;/.test(l) && /M140|CYCL DEF/.test(l)) && /ESKI TNC MODU/.test(g.text), 'eski TNC programı');
  await sel('hhRet', 'max');
  await sel('post', 'mazak'); await fill('progNo', 425); await sel('mzName', 'no'); await sel('mzPct', '0');
  expect(/Fusion 640/.test(await body(page)), 'Mazak açıklaması');
  g = await download(page, () => act(page, 'cn-dl'));
  expect(g.name === '425.eia' && /^O0425 /.test(g.text) && !/^%/m.test(g.text), 'Mazak: ' + g.name + ' ' + g.text.slice(0, 30));
  const dry = await download(page, () => act(page, 'cn-dry'));
  expect(dry.name === '426.eia' && /O0426/.test(dry.text) && /KURU CALISTIRMA/.test(dry.text), 'Mazak kuru çalıştırma: ' + dry.name);
  await sel('mzName', 'ad'); await sel('mzPct', '1'); await sel('post', 'fanuc');
});

/* ---------- H. CNC torna ---------- */
await T('CNC torna: örnek kademeli mil (9 operasyon), hatasız denetim, 3B simülasyon oynat / durdur / operasyon geçişi, G-kodu ekranda + .nc indir, simülasyon ↔ G-kodu tutarlılığı, OCCT doğrulaması; hatalı parametre uyarısı; freze modu korunur', 'H-Torna', async ({ page }) => {
  await tab(page, 'cam'); await act(page, 'lz-on');
  await page.waitForSelector('#tabbody [data-act="lz-go"]'); await act(page, 'lz-ex');
  let b = await body(page);
  for (const s of ['Makine', 'Ham malzeme ve bağlama', 'Parça geometrisi', 'Takım kütüphanesi', 'Operasyonlar ve işleme parametreleri']) expect(b.includes(s), 'bölüm: ' + s);
  expect(/Bu sürümde yok:.*C ekseni.*Y ekseni.*Canlı/.test(b), 'olmayan yetenekler açıkça yazılı');
  expect(await page.locator('#lz-svg path').count() >= 1, '2B X-Z profil çizimi');
  const t0 = Date.now(); await act(page, 'lz-go');
  await page.waitForSelector('#lz-sum', { timeout: 120000 }); perf.push(['Torna örnek parça: hesap + simülasyon', Date.now() - t0, 'ms']);
  b = await body(page);
  expect(/✅ Hata yok/.test(b) && !/uyarı/.test(await page.locator('#lz-sum').innerText()), 'denetim: ' + (await page.locator('#lz-sum').innerText()));
  expect(/Fazla kesim \(parçaya girme\)\s*yok/.test(b) && /Kalan malzeme\s*yok/.test(b), 'fazla kesim / kalan yok');
  expect(/✅ G-kodu geri okundu: \d+ hareket simülasyonla aynı/.test(b), 'simülasyon ↔ G-kodu');
  const code = await page.locator('#lz-code').innerText();
  expect(/^%\nO2001/.test(code) && /T0101/.test(code) && /G96 S200 M03/.test(code), 'G-kodu ekranda');
  // 3B: dönen ham, takım, yol
  expect(await page.evaluate(() => window.__app.lathe.state().meshes) >= 1, '3B sahne');
  await act(page, 'lz-play'); await page.waitForFunction(() => window.__app.lathe.state().playI > 30, null, { timeout: 30000 });
  await act(page, 'lz-play'); const i1 = await page.evaluate(() => window.__app.lathe.state().playI); await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__app.lathe.state().playI) === i1, 'durdur');
  await act(page, 'lz-opn'); const i2 = await page.evaluate(() => window.__app.lathe.state().playI); expect(i2 > i1, `sonraki operasyon ${i1} → ${i2}`);
  expect(/\d+ \/ \d+/.test(await page.locator('#lz-ro').innerText()), 'konum göstergesi');
  await page.locator('#tabbody [data-lz="speed"]').selectOption('40'); await act(page, 'lz-play');
  await page.waitForFunction(() => { const s = window.__app.lathe.state(); return !s.playing && s.playI === s.moves; }, null, { timeout: 60000 });
  await act(page, 'lz-v-final'); await act(page, 'lz-v-path');
  const dl = await download(page, () => act(page, 'lz-dl-nc'));
  expect(/_torna\.nc$/.test(dl.name) && /\r\nM30\r\n%/.test(dl.text) && /G76 /.test(dl.text), 'indirilen .nc: ' + dl.name);
  // OCCT doğrulaması (gerçek WASM, işçide)
  await act(page, 'lz-occt'); await page.waitForSelector('#lz-occt-ok, [data-lz-issue]', { timeout: 120000 });
  b = await body(page); expect(/Katılar geçerli: evet/.test(b), 'OCCT: ' + b.slice(b.indexOf('OCCT'), b.indexOf('OCCT') + 300));
  // hatalı parametre: ilerleme negatif → hata, indirme engelli
  await page.locator('#tabbody [data-lz="op.2.f"]').fill('-1'); await page.locator('#tabbody [data-lz="op.2.f"]').dispatchEvent('change');
  await act(page, 'lz-go'); await page.waitForSelector('#lz-sum', { timeout: 60000 });
  expect(/⛔/.test(await page.locator('#lz-sum').innerText()) && /İlerleme \(mm\/dev\) pozitif olmalı/.test(await body(page)), 'hatalı ilerleme uyarısı');
  // freze moduna dönüş: 3 eksen paneli çalışır
  await act(page, 'c5-mode-3'); expect(await page.locator('#tabbody [data-act="cn-go"]').count() === 1 && !(await page.locator('#tabbody [data-act="lz-go"]').count()), 'freze moduna dönüldü');
}, { view: PHONE });

await T('CNC torna Güvenli Kesim: risk haritası (ilk yaklaşmalar sarı), kuru çalıştırma programı (Z ileri, soğutma kapalı), değerli parça modu: ilk geçiş %50, kontrol listesi işaretlenmeden indirme yok', 'H-TornaGuvenli', async ({ page }) => {
  await tab(page, 'cam'); await act(page, 'lz-on');
  await page.waitForSelector('#tabbody [data-act="lz-go"]'); await act(page, 'lz-ex');
  await act(page, 'lz-go'); await page.waitForSelector('#lz-sum', { timeout: 120000 });
  let b = await body(page);
  expect(/🛡 Güvenli Kesim/.test(b) && /Kırmızı \(hata, düzeltilmeden kesme\)\s*0 satır/.test(b) && /Sarı \(dikkat\)\s*9 satır/.test(b), 'risk haritası: ' + b.slice(b.indexOf('Güvenli Kesim'), b.indexOf('Güvenli Kesim') + 300));
  expect(/ofsetini/.test(await page.locator('#lz-risk').innerText()), 'sarı satır sebebi');
  const dry = await download(page, () => act(page, 'lz-dry'));
  expect(/_torna_KURU\.nc$/.test(dry.name) && /KURU CALISTIRMA/.test(dry.text) && !/M08/.test(dry.text) && /O1002/.test(dry.text), 'kuru çalıştırma: ' + dry.name);
  // değerli parça modu
  await act(page, 'lz-val'); await act(page, 'lz-go'); await page.waitForSelector('#lz-sum', { timeout: 120000 });
  b = await body(page);
  expect(/Değerli parça modu açık/.test(b) && /kontrol listesini işaretle \(4 eksik\)/.test(b), 'değerli parça engeli');
  expect(/DEGERLI PARCA MODU/.test(await page.locator('#lz-code').innerText()), 'G-kodu başlığı');
  await act(page, 'lz-dl-nc'); await page.waitForTimeout(300);
  for (const k of ['zero', 'tool', 'clamp', 'dry']) await act(page, 'lz-chk-' + k);
  expect(!/kontrol listesini işaretle/.test(await body(page)), 'liste tamam');
  const dl = await download(page, () => act(page, 'lz-dl-nc'));
  expect(/DEGERLI PARCA MODU/.test(dl.text) && /\r\nM30\r\n/.test(dl.text), 'değerli parça G-kodu indirildi');
  await act(page, 'lz-val');
}, { view: PHONE });

/* ---------- I. 4 / 5 eksen ---------- */
await T('4 eksen: divizör indeksli işlem, çarpışma kontrolü, simülasyon, G-kodu (Fanuc 4. eksen)', 'I-4/5', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 60); await setK(page, 'h', 20); await setK(page, 'l', 20);
  await tab(page, 'cam'); await act(page, 'c5-mode-4');
  const t0 = Date.now(); await act(page, 'c5-run');
  await waitText(page, '#tabbody', /Çarpışma ve limit|⚠ /, 120000);
  perf.push(['4 eksen indeksli hesap + çarpışma + simülasyon', Date.now() - t0, 'ms']);
  const tx = await body(page);
  expect(/geçiş/.test(tx) && /Simülasyon/.test(tx), '4 eksen sonuç: ' + tx.slice(0, 300));
  if (/bulunmadı/.test(tx)) { const g = await download(page, () => act(page, 'c5-gcode')); expect(/\bA90\.0\b/.test(g.text) && /G43 H1/.test(g.text), 'A ekseni ve takım boyu'); }
  else throw new Error('varsayılan 4 eksen işinde çarpışma: ' + tx.match(/⛔[^\n]*/));
  await act(page, 'c5-v-machine'); await act(page, 'c5-play'); await page.waitForTimeout(800); await act(page, 'c5-play');
});
await T('5 eksen: 3+2 ve eş zamanlı yüzey işleme, TCP G-kodu (Fanuc G43.4), TCP\'siz kontrolcü reddi', 'I-4/5', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 50); await setK(page, 'h', 15); await setK(page, 'l', 40); await setK(page, 'r', 5);
  await tab(page, 'cam'); await act(page, 'c5-mode-5');
  const t0 = Date.now(); await act(page, 'c5-run');
  await waitText(page, '#tabbody', /Çarpışma ve limit/, 180000);
  perf.push(['5 eksen 3+2 + eş zamanlı hesap', Date.now() - t0, 'ms']);
  const tx = await body(page);
  expect(/eş zamanlı döner eksen hareketi/.test(tx), 'eş zamanlı hareket sayısı');
  const sim = +(tx.match(/([\d.]+) eş zamanlı döner eksen/) || [])[1]?.replace(/\./g, '');
  expect(sim > 0, 'eş zamanlı hareket > 0');
  if (!/bulunmadı/.test(tx)) throw new Error('varsayılan 5 eksen işinde çarpışma / limit: ' + (tx.match(/⛔[^\n]*/) || [''])[0]);
  const g = await download(page, () => act(page, 'c5-gcode'));
  expect(/G43\.4 H/.test(g.text) && /\bC-?\d/.test(g.text) && /\bA-?\d/.test(g.text), 'TCP ve döner eksenler');
  await page.locator('#tabbody [data-c5="post"]').selectOption('mach3'); await page.waitForTimeout(300);
  expect(/desteklenmiyor|uygun değil/.test(await body(page)), 'Mach3 5 eksen reddi');
});

await T('5 eksen Güvenli Kesim: risk haritası (ilk yaklaşma sarı), satırlar renkli önizleme, kuru çalıştırma programı (takım ekseni boyunca geri çekme), değerli parça kontrol listesi', 'I-4/5', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 50); await setK(page, 'h', 15); await setK(page, 'l', 40); await setK(page, 'r', 5);
  await tab(page, 'cam'); await act(page, 'c5-mode-5');
  await act(page, 'c5-run'); await waitText(page, '#tabbody', /Çarpışma ve limit/, 180000);
  let b = await body(page);
  expect(/🛡 Güvenli Kesim/.test(b) && /Kırmızı \(hata\): 0 nokta/.test(b) && /Sarı \(dikkat\): [1-9]/.test(b), 'risk: ' + b.slice(b.indexOf('Güvenli Kesim'), b.indexOf('Güvenli Kesim') + 200));
  expect(/boy ofsetini/.test(await page.locator('#c5-risk').innerText()), 'sarı sebep');
  await act(page, 'c5-peek'); await page.waitForSelector('#c5-code', { timeout: 60000 });
  expect(await page.locator('#c5-code span').count() >= 1, 'önizlemede renkli satır');
  const dry = await download(page, () => act(page, 'c5-dry'), 120000);
  expect(/_KURU\.nc$/.test(dry.name) && /KURU CALISTIRMA/.test(dry.text) && /GERI CEKILDI/.test(dry.text) && !/\nM8\n/.test(dry.text), 'kuru çalıştırma: ' + dry.name);
  await act(page, 'c5-val'); await act(page, 'c5-run'); await waitText(page, '#tabbody', /Çarpışma ve limit/, 180000);
  expect(/kontrol listesini işaretle \(4 eksik\)/.test(await body(page)), 'değerli parça engeli');
  for (const k of ['zero', 'tool', 'clamp', 'dry']) await act(page, 'c5-chk-' + k);
  const g = await download(page, () => act(page, 'c5-gcode'), 120000);
  expect(/DEGERLI PARCA MODU/.test(g.text), 'değerli parça G-kodu');
  await act(page, 'c5-val');
});

/* ---------- J. Mühendislik analizi ---------- */
await T('Analiz: ankastre kiriş statik (FL³/3EI ±3%), ısı enerji dengesi, eski sonuç işareti', 'J-Analiz', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 200); await setK(page, 'h', 20); await setK(page, 'l', 20); await setK(page, 'r', 0);
  await tab(page, 'fem');
  await act(page, 'fm-type-static'); await act(page, 'fm-add-ms'); await page.locator('#tabbody [data-fm="ms.0.sel"]').selectOption('-x');
  await act(page, 'fm-add-mf'); await page.locator('#tabbody [data-fm="ml.0.sel"]').selectOption('+x');
  const t0 = Date.now(); await act(page, 'fm-solve');
  await waitText(page, '#tabbody', /En büyük yer değiştirme|⛔/, 180000);
  perf.push(['Statik analiz (orta ağ, ~10 000 eleman)', Date.now() - t0, 'ms']);
  const tx = await body(page), m = tx.match(/En büyük yer değiştirme: ([\d,]+) mm/);
  expect(m, 'sonuç: ' + tx.slice(0, 300));
  const u = parseFloat(m[1].replace(',', '.')), ex = 1000 * 200 ** 3 / (3 * 210000 * (20 * 20 ** 3 / 12));
  expect(Math.abs(u - ex) / ex < 0.03, `sehim ${u} ≠ ${ex.toFixed(4)} (±%3)`);
  expect(/Emniyet katsayısı/.test(tx), 'emniyet katsayısı');
  await act(page, 'fm-type-thermal'); await act(page, 'fm-add-tf'); await page.locator('#tabbody [data-fm="tf.0.sel"]').selectOption('-x');
  await act(page, 'fm-add-tc'); await page.locator('#tabbody [data-fm="tc.0.sel"]').selectOption('+x');
  await act(page, 'fm-solve'); await waitText(page, '#tabbody', /enerji dengesi/, 60000);
  await page.locator('#tabbody [data-fm="ml.0.F"]').count();
  await act(page, 'fm-type-static'); await page.locator('#tabbody [data-fm="ml.0.F"]').fill('2000'); await page.locator('#tabbody [data-fm="ml.0.F"]').dispatchEvent('change'); await page.waitForTimeout(300);
  expect(/ESKİ/.test(await body(page)), 'yük değişince eski sonuç işaretlendi');
});

await T('Analiz: basınç yükü eklenir (panel çökmez), değeri değiştirilir; ankastre kirişte yayılı yük sehimi (wL⁴/8EI ±6%)', 'J-Analiz', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 200); await setK(page, 'h', 20); await setK(page, 'l', 20); await setK(page, 'r', 0);
  await tab(page, 'fem');
  await act(page, 'fm-type-static'); await act(page, 'fm-add-ms'); await page.locator('#tabbody [data-fm="ms.0.sel"]').selectOption('-x');
  await act(page, 'fm-add-mp'); await page.waitForTimeout(300);
  const pv = page.locator('#tabbody [data-fm="ml.0.pv"]');
  expect(await pv.count() === 1 && /Basınç/.test(await body(page)), 'basınç yükü panelde görünür');
  expect(+(await pv.inputValue()) === 1, 'varsayılan basınç 1');
  await page.locator('#tabbody [data-fm="ml.0.sel"]').selectOption('+y'); await page.waitForTimeout(200);
  await pv.fill('0.5'); await pv.dispatchEvent('change'); await page.waitForTimeout(300);
  await page.locator('#tabbody [data-fm="ml.0.sel"]').selectOption('+y'); await page.waitForTimeout(200);
  expect(+(await page.locator('#tabbody [data-fm="ml.0.pv"]').inputValue()) === 0.5, 'yer değişince basınç değeri korunur');
  await act(page, 'fm-solve');
  await waitText(page, '#tabbody', /En büyük yer değiştirme|⛔/, 180000);
  const tx = await body(page), m = tx.match(/En büyük yer değiştirme: ([\d,]+) mm/);
  expect(m, 'sonuç: ' + tx.slice(0, 300));
  // üst yüzde 0,5 MPa → yayılı yük w = 0,5 × 20 = 10 N/mm; δ = wL⁴ / 8EI (kayma şekil değişimi küçük katkı)
  const u = parseFloat(m[1].replace(',', '.')), ex = 10 * 200 ** 4 / (8 * 210000 * (20 * 20 ** 3 / 12));
  expect(Math.abs(u - ex) / ex < 0.06, `sehim ${u} ≠ ${ex.toFixed(4)} (±%6)`);
});

await T('Ağırlık: yatık silindir (zemine çizgi boyunca değer) — panel çökmez, "kendi başına durmaz" der', 'F-Üretim', async ({ page }) => {
  await page.locator('#chips .chip').first().click(); await act(page, 'del'); await page.waitForTimeout(300);
  await act(page, 'add-cylinder'); await page.waitForTimeout(400);
  await tab(page, 'rot'); await setK(page, 'rz', 90); await page.waitForTimeout(400);
  await tab(page, 'wgt'); await page.waitForTimeout(500);
  const tx = await body(page);
  expect(/Denge analizi/.test(tx) && /kendi başına dengede durmaz/.test(tx), 'denge: ' + tx.slice(0, 300));
});

await T('Ağırlık merkezi işareti: son parça silinince, parçalar gizlenince, oyuk parçayı yok edince ekranda kalmaz', 'F-Üretim', async ({ page }) => {
  const marks = () => page.evaluate(() => window.__app.weightMarkerCount);
  const on = async (msg) => { await page.waitForFunction(() => window.__app.weightMarkerCount > 0, null, { timeout: 8000 }).catch(() => {}); expect(await marks() > 0, msg); };
  const off = async (msg) => { await page.waitForTimeout(500); expect(await marks() === 0, msg + ' (kalan: ' + await marks() + ')'); };
  // Testin başlangıç koşulunu açıkça kur: 3B ağırlık merkezi kullanıcı ayarı varsayılan olarak kapalıdır.
  // Görünürlük açılmadan marker beklemek uygulama hatası değil, hatalı test beklentisidir.
  await page.evaluate(() => { window.__app.settings.cogShow = true; window.__app.rebuild(); });
  await tab(page, 'wgt'); await on('ağırlık sekmesinde işaret çizildi');
  // 1) son parçayı sil
  // (düğmeler iki arayüzde farklı yerde: doğrudan basılır; sınanan şey çizim katmanı)
  const press = (a) => page.evaluate((a) => document.querySelector(`[data-act="${a}"]`).click(), a);
  await press('del'); await off('son parça silinince işaret kalktı');
  await press('undo'); await on('geri alınca işaret geri geldi');
  // 2) bütün parçaları gizle (Tasarım sekmesinde "ağırlık merkezini göster" açıkken — kullanıcının ekranındaki durum)
  await page.evaluate(() => { window.__app.settings.cogShow = true; });
  await tab(page, 'dims'); await page.evaluate(() => window.__app.rebuild()); await on('ayar açıkken başka sekmede de işaret var');
  await page.evaluate(() => { for (const p of window.__app.parts) p.hidden = true; window.__app.rebuild(); }); await off('hepsi gizlenince işaret kalktı');
  await page.evaluate(() => { for (const p of window.__app.parts) p.hidden = false; window.__app.rebuild(); }); await on('görünür yapınca geri geldi');
  // 3) oyuk parça bütün modeli yok etsin
  await page.evaluate(() => { const P = window.__app.parts; P.push({ ...P[0], id: 999, op: 'sub', w: P[0].w + 20, l: P[0].l + 20, h: P[0].h + 20 }); window.__app.rebuild(); });
  await off('oyuk modeli yok edince işaret kalktı');
  await page.evaluate(() => { window.__app.settings.cogShow = false; });
});

/* ---------- Usta gözü: CNC'de pahalıya patlayan çizim hataları ---------- */
await T('Usta gözü rozeti telefonda parça düğmelerinin üstüne binmez', 'U-UstaTel', async ({ page }) => {
  await page.evaluate(() => { const P = window.__app.parts; P.push({ ...P[0], id: 902, name: 'Cep', op: 'sub', w: 12, l: 12, h: 13, y: (+P[0].y || 0) + (+P[0].h) - 12, r: 0, rv: 0, c: 0, tp: 0 }); window.__app.refreshAll(true); });
  await page.waitForFunction(() => { const c = document.getElementById('usta-chip'); return c && c.style.display !== 'none'; }, null, { timeout: 15000 });
  const r = await page.evaluate(() => { const u = document.getElementById('usta-chip').getBoundingClientRect(); const cs = [...document.querySelectorAll('#chips .chip')].map((e) => e.getBoundingClientRect()); return { n: cs.length, ust: cs.filter((q) => q.width && u.left < q.right && u.right > q.left && u.top < q.bottom && u.bottom > q.top).length }; });
  expect(r.n >= 2 && r.ust === 0, 'Usta rozeti parça düğmesinin üstüne biniyor: ' + JSON.stringify(r));
}, { view: PHONE });
await T('Usta gözü: cep köşesi keskin → köşede rozet, Üretim sekmesinde kritik uyarı ve maliyet etkisi, tek tuşla köşe yarıçapı (yalnız dik kenarlar), sonra rozet kalkar; genel tolerans f uyarısı', 'U-Usta', async ({ page }) => {
  await page.evaluate(() => { const P = window.__app.parts; P.push({ ...P[0], id: 901, name: 'Cep', op: 'sub', w: 12, l: 12, h: 13, y: (+P[0].y || 0) + (+P[0].h) - 12, r: 0, rv: 0, c: 0, tp: 0 }); window.__app.rebuild(); });
  await page.waitForTimeout(1500);
  const chip = () => page.evaluate(() => { const c = document.getElementById('usta-chip'); return c && c.style.display !== 'none' ? c.textContent : ''; });
  let c = await chip();
  expect(/🧐 Usta: 1 kritik/.test(c), 'rozet: ' + c);
  await page.locator('#usta-chip').click();
  await page.waitForFunction(() => /ÜRETİLEBİLİRLİK ANALİZİ/.test(document.getElementById('tabbody').innerText), null, { timeout: 30000 });
  let b = await body(page);
  expect(/Keskin iç köşe \(R = 0\): 4 köşe frezeyle çıkmaz/.test(b) && /erozyon/.test(b) && /Köşelere R[\d,]+ mm yarıçap ver/.test(b) && /🧐 Usta gözü: 1 kritik/.test(b), 'usta uyarısı: ' + b.slice(0, 1500).replace(/\n/g, ' | '));
  const Rbek = Number(b.match(/Köşelere R([\d,]+) mm/)[1].replace(',', '.'));
  const fix = await page.evaluate(() => [...document.querySelectorAll('#tabbody [data-act^="mfg-fix-"]')].map((e) => e.dataset.act));
  expect(fix.length === 1, 'tek düzeltme düğmesi: ' + fix.join(','));
  await act(page, fix[0]);
  await page.waitForTimeout(1500);
  const q = await page.evaluate(() => { const p = window.__app.parts.find((x) => x.id === 901); return { rv: p.rv, r: p.r }; });
  expect(q.rv === Rbek && Rbek >= 4 && !(q.r > 0), 'köşe yarıçapı yalnız dik kenarlara: ' + JSON.stringify(q) + ' beklenen ' + Rbek);
  await page.waitForFunction(() => !/Keskin iç köşe/.test(document.getElementById('tabbody').innerText), null, { timeout: 30000 });
  expect(await chip() === '', 'düzeltince rozet kalktı');
  // genel tolerans f → uyarı
  await page.evaluate(() => { window.__app.drawCfg.tol = 'f'; window.__app.rebuild(); });
  // usta gözü gecikmeli çalışır (yavaş makinede 1,5 sn yetmeyebiliyor): rozet gelene kadar bekle
  for (let i = 0; i < 30 && !/1 uyarı/.test(await chip()); i++) await page.waitForTimeout(500);
  expect(/1 uyarı/.test(await chip()), 'tolerans f rozeti: ' + await chip());
  await page.evaluate(() => { window.__app.drawCfg.tol = 'm'; window.__app.rebuild(); });
});

await T('Açık profil şase: çizerek kurulan masada IPE 100 seçilir (model katı, kesim listesi IPE 100, ağırlık 8,1 kg/m), hazır masa iskeletinde açık profiller kapalı', 'S-AcikProfil', async (a) => {
  const { page } = a;
  await act(page, 'add-sase'); await page.waitForSelector('#sase canvas');
  await page.locator('#sase select[data-a="hazir"]').selectOption('masa'); await page.waitForTimeout(200);
  await page.locator('#sase [data-a="tamam"]').click(); await page.waitForTimeout(800);
  await tab(page, 'type');
  await page.locator('#tabbody select[data-pf]').selectOption('ipe100'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => { const A = window.__app, p = A.parts.find((q) => q.type === 'frame'); return { pf: p.pf, tri: A.lastClean ? A.lastClean.attributes.position.count / 3 : 0 }; });
  expect(r.pf === 'ipe100' && r.tri > 100, 'IPE şase çizildi: ' + JSON.stringify(r));
  const tx = await body(page);
  expect(/IPE 100/.test(tx) && /Açık profil/.test(tx), 'kesim listesi / not: ' + tx.slice(0, 400));
  await page.locator('#tabbody [data-act="frt-table"]').click(); await page.waitForTimeout(500);
  const dis = await page.evaluate(() => [...document.querySelectorAll('#tabbody select[data-pf] option')].filter((o) => o.disabled).map((o) => o.value));
  expect(dis.includes('ipe100') && dis.includes('l40') && !dis.includes('k40'), 'hazır iskelette açık profiller kapalı: ' + dis.join(','));
  expect(await page.evaluate(() => window.__app.parts.find((q) => q.type === 'frame').pf) === 'k40', 'hazır iskelete geçince kutu profile döner');
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

/* ---------- Şase çiz: çizgi → profil ---------- */
await T('Şase çiz: hazır masa şekli profile döner (kesim listesi, dış ölçü), parmakla çizilen çizgiler yataya / dikeye oturur ve uçlar yapışır, derinlik bağlantısı seçimi, gönye', 'S-Sase', async ({ page }) => {
  await act(page, 'add-sase'); await page.waitForSelector('#sase canvas');
  // hazır şekil: masa
  await page.locator('#sase select[data-a="hazir"]').selectOption('masa'); await page.waitForTimeout(200);
  await page.locator('#sase [data-a="tamam"]').click(); await page.waitForTimeout(800);
  let b = await body(page);
  expect(/Kesim listesi · Kutu 40×40×2/.test(b) && /Dikme/.test(b) && /Derinlik bağlantısı/.test(b) && /1\.?160 × 660 × 750|1160 × 660 × 750/.test(b.replace(/ mm/g, '')), 'masa kesim listesi: ' + b.slice(0, 700).replace(/\n/g, ' | '));
  let fr = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { fr: p.fr, n: p.ck.length, fd: p.fd }; });
  expect(fr.fr === 'serbest' && fr.n === 3 && fr.fd === 620, 'parça verisi: ' + JSON.stringify(fr));
  await act(page, 'frb-hepsi');
  expect((await body(page)).match(/Derinlik bağlantısı/g).length >= 1, 'bağlantı seçimi');
  // yeniden aç, temizle, parmakla L çiz (biraz yamuk): dikey + yatay
  await act(page, 'fr-sase'); await page.waitForSelector('#sase canvas');
  await page.locator('#sase [data-a="temizle"]').click();
  const box = await page.locator('#sase canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const surukle = async (x0, y0, x1, y1) => { await page.mouse.move(x0, y0); await page.mouse.down(); for (let k = 1; k <= 6; k++) await page.mouse.move(x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6); await page.mouse.up(); await page.waitForTimeout(80); };
  await surukle(cx - 80, cy + 100, cx - 84, cy - 100);   // neredeyse dikey
  await surukle(cx - 84, cy - 100, cx + 90, cy - 104);   // üst uçtan neredeyse yatay
  const st = await page.evaluate(() => { const c = document.querySelector('#sase'); return c ? 1 : 0; });
  expect(st === 1, 'düzenleyici açık');
  await page.locator('#sase [data-a="tamam"]').click(); await page.waitForTimeout(800);
  const q = await page.evaluate(() => { const p = window.__app.parts[window.__app.parts.length - 1]; return { dg: p.dg, ck: p.ck }; });
  const [a0, a1] = q.ck[0].map((i) => q.dg[i]), [b0, b1] = q.ck[1].map((i) => q.dg[i]);
  const ortak = q.ck[0].some((i) => q.ck[1].includes(i));
  expect(q.ck.length === 2 && a0[0] === a1[0] && b0[1] === b1[1] && ortak, 'çizgiler düzeldi ve uç yapıştı: ' + JSON.stringify(q));
  b = await body(page);
  expect(/Dikme/.test(b) && /Yatay/.test(b), 'L şase kesim listesi');
  await act(page, 'frj-miter'); b = await body(page);
  expect(/45°\/düz|düz\/45°/.test(b), 'gönye köşe: ' + (b.match(/Kesim listesi[\s\S]{0,300}/) || [''])[0].replace(/\n/g, ' | '));
});

/* ---------- L. Komut sistemi (klavye, komut satırı, arama paleti) ---------- */
await T('Komutlar: MOVE / TAŞI 2,5 / ROTATE, ƒx bağlı konum korunur, HOLE çap sınırı ve oyuk kuralı; B / Delete / Ctrl+Z kısayolu, basılı tutunca tek parça; Ctrl+K tek palet, paletten MOVE', 'L-Komut', async ({ page }) => {
  const P = () => page.evaluate(() => window.__app.parts.map((p) => ({ id: p.id, type: p.type, op: p.op, x: p.x, y: p.y, z: p.z, rz: p.rz, d: p.d, h: p.h, parent: p.parent })));
  const line = (l) => page.evaluate((l) => window.__commandSystem.runLine(l).then((r) => r.result).catch((e) => 'HATA:' + e.code), l);
  let ps = await P();
  expect(ps.length === 1 && ps[0].type === 'box', 'başlangıç kutusu: ' + JSON.stringify(ps));
  // taşı / döndür (Türkçe ondalık virgül dahil)
  await line('MOVE 10 0 -5'); await line('TAŞI 2,5 0 0');
  ps = await P(); expect(Math.abs(ps[0].x - 12.5) < 1e-9 && Math.abs(ps[0].z + 5) < 1e-9, 'taşıma: ' + JSON.stringify(ps[0]));
  await line('ROTATE Z 90'); ps = await P(); expect(Math.abs(ps[0].rz - 90) < 1e-9, 'döndürme: ' + ps[0].rz);
  await page.evaluate(() => window.__commandSystem.run('edit.undo')); ps = await P(); expect(Math.abs(ps[0].rz) < 1e-9 && Math.abs(ps[0].x - 12.5) < 1e-9, 'geri al yalnız dönmeyi geri aldı: ' + JSON.stringify(ps[0]));
  expect(String(await line('MOVE abc')).startsWith('HATA:INVALID_NUMBER'), 'geçersiz sayı reddedildi');
  // değişkene bağlı konum: komut değiştirmez
  await page.evaluate(() => { window.__app.parts[0].eq = { x: '12.5' }; });
  expect(await line('MOVE 5 0 0') === false, 'bağlı konumda MOVE yapılmadı');
  ps = await P(); expect(Math.abs(ps[0].x - 12.5) < 1e-9, 'bağlı konum aynı kaldı: ' + ps[0].x);
  await page.evaluate(() => { delete window.__app.parts[0].eq; });
  // delik: kutu 80 × 60 → Ø60 ve üstü reddedilir; Ø10 boydan boya, kutunun ortasında
  expect(await line('HOLE 60') === false && (await P()).length === 1, 'kutudan büyük delik açılmadı');
  expect(await line('DELİK AÇ 10') === true, 'delik açıldı (çok kelimeli Türkçe ad)');
  ps = await P(); const cut = ps[1];
  expect(ps.length === 2 && cut.op === 'sub' && cut.type === 'cylinder' && cut.d === 10 && cut.h === 42 && cut.parent === ps[0].id, 'kesici: ' + JSON.stringify(cut));
  expect(Math.abs(cut.x - 12.5) < 1e-6 && Math.abs(cut.z + 5) < 1e-6 && Math.abs(cut.y + 1) < 1e-6, 'kesici ortada ve boydan boya: ' + JSON.stringify(cut));
  expect(await line('HOLE 5') === false && (await P()).length === 2, 'oyuk parçaya delik açılmadı');
  // kısayollar: çizim alanı odaktayken
  const focusView = () => page.evaluate(() => document.getElementById('view').focus());
  await focusView(); await page.keyboard.press('b'); await page.waitForTimeout(200);
  ps = await P(); expect(ps.length === 3 && ps[2].type === 'box', 'B kutu ekledi: ' + ps.length);
  await focusView(); await page.keyboard.press('Delete'); await page.waitForTimeout(200);
  expect((await P()).length === 2, 'Delete seçili parçayı sildi');
  await focusView(); await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  expect((await P()).length === 3, 'Ctrl+Z silmeyi geri aldı');
  await focusView(); await page.keyboard.down('c'); await page.keyboard.down('c'); await page.keyboard.down('c'); await page.keyboard.up('c'); await page.waitForTimeout(200);
  ps = await P(); expect(ps.length === 4 && ps.filter((p) => p.type === 'cylinder' && p.op === 'add').length === 1, 'C basılı tutulunca tek silindir: ' + ps.length);
  // bir yazı alanındayken harf komut değildir
  const inp = page.locator('#tabbody input[type="number"]').first();
  if (await inp.count()) { await inp.focus(); await page.keyboard.press('b'); await page.waitForTimeout(150); expect((await P()).length === 4, 'yazı alanında B parça eklemedi'); }
  // Ctrl+K: tek palet; paletten komut satırı
  await line('BOX 20 20 20'); ps = await P(); const last = ps[ps.length - 1];
  expect(last.type === 'box' && ps.length === 5, 'BOX 20 20 20 eklendi');
  const yeni = await page.evaluate(() => !!window.__shell);
  await focusView(); await page.keyboard.press('Control+k'); await page.waitForTimeout(300);
  const appPal = await page.evaluate(() => { const s = document.querySelector('section[aria-label="Komut paleti"]'); return !!s && !s.hidden; });
  if (yeni) {
    const shellPal = await page.evaluate(() => document.getElementById('app').classList.contains('pal-open'));
    expect(shellPal && !appPal, 'yeni arayüzde yalnız kabuğun paleti açıldı (uygulama paleti: ' + appPal + ')');
    await page.locator('#pal-q').fill('MOVE 0 0 3'); await page.waitForTimeout(200);
    const first = await page.locator('#pal-list .pal-it').first().innerText();
    expect(/MOVE 0 0 3/.test(first) && /Komut/.test(first), 'komut satırı en üstte: ' + first);
    await page.keyboard.press('Enter');
  } else {
    expect(appPal, 'eski arayüzde komut paleti açıldı');
    await page.locator('section[aria-label="Komut paleti"] input').fill('MOVE 0 0 3'); await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(300);
  ps = await P(); const moved = ps.find((p) => p.id === last.id);
  expect(Math.abs((moved.z || 0) - ((last.z || 0) + 3)) < 1e-9, 'paletten MOVE: ' + JSON.stringify(moved));
});

await T('Komutlar 2: BORU / DİŞLİ / SAC / KONSTRÜKSİYON / SÜPÜRME / LOFT, KABUK 2, Ctrl+D, AYNA X, DİZİ, DAİRESEL DİZİ, H gizle, OYUK / BİRLEŞTİR, GİT ve PageDown sekme, 1–4 görünüm, KESİT X, M ölçüm, Esc, BİRİM', 'L-Komut', async ({ page }) => {
  const n = () => page.evaluate(() => window.__app.parts.length);
  const last = () => page.evaluate(() => { const P = window.__app.parts; const p = P[P.length - 1]; return { type: p.type, op: p.op, hidden: !!p.hidden, gear: !!p.gear }; });
  const line = (l) => page.evaluate((l) => window.__commandSystem.runLine(l).then((r) => r.result).catch((e) => 'HATA:' + e.code), l);
  const focusView = () => page.evaluate(() => document.getElementById('view').focus());
  const key = async (k) => { await focusView(); await page.keyboard.press(k); await page.waitForTimeout(200); };
  let c = await n();
  for (const [cmd, type] of [['BORU', 'tube'], ['SAC', 'sheet'], ['KONSTRÜKSİYON', 'frame'], ['SÜPÜRME', 'sweep'], ['LOFT', 'loft']]) {
    await line(cmd); expect(await n() === c + 1 && (await last()).type === type, cmd + ' → ' + type + ': ' + JSON.stringify(await last())); c++;
  }
  await line('DİŞLİ'); expect(await n() === c + 1 && (await last()).gear, 'DİŞLİ'); c++;
  // kabuk: dolu kutuda iç boşluk parçası
  await line('KUTU 50 50 50'); c++;
  await line('KABUK 2'); expect(await n() === c + 1 && (await last()).op === 'sub', 'KABUK 2 iç boşluk ekledi'); c++;
  await line('KUTU 20 20 20'); c++;
  await key('Control+d'); expect(await n() === c + 1, 'Ctrl+D çoğalttı'); c++;
  expect(String(await line('AYNA Q')) === 'false' && await n() === c, 'yanlış ayna ekseni reddedildi');
  await line('AYNA X'); expect(await n() === c + 1, 'AYNA X'); c++;
  await line('DİZİ 3 60 0 0'); expect(await n() === c + 3, 'DİZİ 3 → 3 kopya'); c += 3;
  await line('DAİRESEL DİZİ 4'); expect(await n() === c + 3, 'DAİRESEL DİZİ 4 → 3 kopya'); c += 3;
  // gizle / göster, oyuk / birleştir (seçili = son parça)
  const cnt = (f) => page.evaluate((f) => window.__app.parts.filter((p) => (f === 'hidden' ? p.hidden : p.op === 'sub')).length, f);
  const h0 = await cnt('hidden'), s0 = await cnt('sub');
  await key('h'); expect(await cnt('hidden') === h0 + 1, 'H gizledi'); await key('h'); expect(await cnt('hidden') === h0, 'H geri getirdi');
  await line('OYUK'); expect(await cnt('sub') === s0 + 1, 'OYUK'); await line('BİRLEŞTİR'); expect(await cnt('sub') === s0, 'BİRLEŞTİR');
  // sekmeler
  await line('GİT KAYNAK'); expect(await page.evaluate(() => window.__app.tab) === 'weld', 'GİT KAYNAK');
  await line('GİT CNC'); expect(await page.evaluate(() => window.__app.tab) === 'cam', 'GİT CNC (eş anlamlı)');
  await key('PageDown'); expect(await page.evaluate(() => window.__app.tab) === 'occt', 'PageDown sonraki sekme');
  await key('PageUp'); expect(await page.evaluate(() => window.__app.tab) === 'cam', 'PageUp önceki sekme');
  expect(String(await line('GİT YOKBÖYLE')) === 'false', 'olmayan sekme reddedildi');
  await line('GİT ÖLÇÜ');
  // görünümler: kamera yönü
  const dir = () => page.evaluate(() => { const A = window.__app, c = A.camera; const t = new A.THREE.Vector3(); c.getWorldDirection(t); return [t.x, t.y, t.z].map((v) => Math.round(v * 100) / 100); });
  await key('1'); let d = await dir(); expect(Math.abs(d[2]) > 0.98, 'önden: ' + d);
  await key('2'); d = await dir(); expect(Math.abs(d[1]) > 0.98, 'üstten: ' + d);
  await key('3'); d = await dir(); expect(Math.abs(d[0]) > 0.98, 'yandan: ' + d);
  await key('4'); d = await dir(); expect(Math.abs(d[0]) > 0.3 && Math.abs(d[1]) > 0.3 && Math.abs(d[2]) > 0.3, 'izometrik: ' + d);
  await line('GÖRÜNÜM ÜST'); d = await dir(); expect(Math.abs(d[1]) > 0.98, 'GÖRÜNÜM ÜST: ' + d);
  // kesit, ölçüm, Esc
  await line('KESİT X'); expect(await page.evaluate(() => window.__app.section.on && window.__app.section.axis === 'x'), 'KESİT X');
  await line('KESİT'); expect(await page.evaluate(() => !window.__app.section.on), 'KESİT kapattı');
  await key('m'); expect(await page.evaluate(() => window.__app.measure.on), 'M ölçüm açtı');
  await key('Escape'); expect(await page.evaluate(() => !window.__app.measure.on), 'Esc ölçümü kapattı');
  expect(await page.evaluate(() => window.__app.hasSel), 'seçim var');
  await key('Escape'); expect(await page.evaluate(() => !window.__app.hasSel), 'Esc seçimi bıraktı');
  // birim
  await line('BİRİM CM'); expect(await page.evaluate(() => window.__app.settings.unit) === 'cm', 'BİRİM CM');
  await line('BİRİM MM'); expect(await page.evaluate(() => window.__app.settings.unit) === 'mm', 'BİRİM MM');
});

await T('Komutlar 3: TEKNİK RESİM (Z, Esc), Ctrl+P PDF, STL, PARÇA LİSTESİ, AĞIRLIK RAPORU, TAKIM YOLU + Ctrl+G G-kodu, F9 sekmede çalıştır, ÜRETİLEBİLİRLİK', 'L-Komut', async ({ page }) => {
  const line = (l) => page.evaluate((l) => window.__commandSystem.runLine(l).then((r) => r.result).catch((e) => 'HATA:' + e.code), l);
  const focusView = () => page.evaluate(() => document.getElementById('view').focus());
  // teknik resim ekranı ve tuşları
  await line('TEKNİK RESİM'); await page.waitForSelector('#sheetov');
  const zb = page.locator('#sheetov [data-sh="zoom"]'); const z0 = await zb.innerText();
  await page.keyboard.press('z'); expect(await zb.innerText() !== z0, 'Z büyüttü');
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); expect(await page.locator('#sheetov').count() === 0, 'Esc teknik resmi kapattı');
  const p0 = await page.evaluate(() => window.__app.parts.length);
  await focusView();
  const pdf = await download(page, () => page.keyboard.press('Control+p'));
  expect(/\.pdf$/.test(pdf.name) && /^%PDF/.test(pdf.text), 'Ctrl+P teknik resim PDF: ' + pdf.name);
  await page.keyboard.press('b'); expect(await page.evaluate(() => window.__app.parts.length) === p0, 'teknik resim açıkken B parça eklemedi');
  await page.keyboard.press('Escape');
  // dışa aktarma
  const stl = await download(page, () => line('STL')); expect(/\.stl$/i.test(stl.name) && stl.size > 84, 'STL: ' + stl.name);
  const bom = await download(page, () => line('PARÇA LİSTESİ')); expect(/\.csv$/i.test(bom.name), 'parça listesi CSV: ' + bom.name);
  const wg = await download(page, () => line('AĞIRLIK RAPORU')); expect(/\.pdf$/i.test(wg.name), 'ağırlık raporu: ' + wg.name);
  expect(await page.evaluate(() => window.__app.tab) === 'wgt', 'ağırlık sekmesine geçti');
  // CNC: 3 eksen takım yolu ve G-kodu
  await line('GİT CNC'); await act(page, 'c5-mode-3').catch(() => {});
  await line('TAKIM YOLU'); await waitText(page, '#tabbody', /G-kodunu indir|⛔|hata/i, 120000);
  await focusView();
  const g = await download(page, () => page.keyboard.press('Control+g'));
  expect(/G21/.test(g.text) && /M30/.test(g.text), 'Ctrl+G G-kodu: ' + g.name);
  // F9: bulunulan sekmede çalıştır; çalıştırılacak işi olmayan sekmede uyarı
  await line('GİT ÖLÇÜ'); await focusView(); await page.keyboard.press('F9'); await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__app.tab) === 'dims', 'F9 ölçü sekmesinde bir şey çalıştırmadı');
  await line('ÜRETİLEBİLİRLİK'); expect(await page.evaluate(() => window.__app.tab) === 'mfg', 'ÜRETİLEBİLİRLİK üretim sekmesini açtı');
  await waitText(page, '#tabbody', /Yeniden analiz et|ÜRETİMİ ANALİZ ET/, 60000);
});

await T('Yeni araçların tuşları: U katalog, E makine elemanları, T cetvel, R titreşim, D tırlama, I iş emri, P ters takılamaz, Shift+K montaj kitapçığı (sıra yoksa önce çıkarır), V montaj videosu, A hareketi anlat, G sıcakta geçme; yazılı komutlar ve yeni arayüzde arama', 'L-Yeni', async (a) => {
  const { page } = a;
  const line = (l) => page.evaluate((l) => window.__commandSystem.runLine(l).then((r) => r.result).catch((e) => 'HATA:' + e.code), l);
  const focusView = () => page.evaluate(() => document.getElementById('view').focus());
  const bas = async (k) => { await focusView(); await page.keyboard.press(k); await page.waitForTimeout(250); };
  await page.evaluate(() => {
    const P = window.__app.parts, B = { d: 50, d2: 0, di: 20, r: 0, c: 0, rx: 0, ry: 0, rz: 0 };
    P.splice(0, P.length,
      { ...B, id: 1, type: 'box', op: 'add', w: 200, l: 100, h: 10, x: 0, y: 0, z: 0, name: 'Alt plaka' },
      { ...B, id: 2, type: 'box', op: 'add', w: 100, l: 60, h: 10, x: 0, y: 10, z: 0, name: 'Üst plaka' },
      ...[[-40, -20], [40, -20], [-40, 20], [40, 20]].map(([x, z], i) => ({ ...B, id: 3 + i, type: 'cylinder', op: 'sub', w: 10, l: 10, h: 30, d: 9, di: 0, x, y: -10, z, name: 'Delik ' + (i + 1) })));
    window.__app.refreshAll(true);
  });
  await page.waitForFunction(() => window.__app.lastClean && window.__app.lastClean.boundingBox && Math.round(window.__app.lastClean.boundingBox.max.y) === 20, null, { timeout: 30000 });
  // açılan pencereler
  await bas('u'); await page.waitForSelector('#ktl'); await page.locator('#ktl [data-a="kapat"]').click(); await page.waitForTimeout(150);
  expect(await page.locator('#ktl').count() === 0, 'U katalog açıp kapandı');
  await bas('e'); await page.waitForSelector('#elm'); await page.evaluate(() => document.getElementById('elm').remove());
  const cetvelSekme = async (k, v) => {
    await bas(k); await page.waitForSelector('#ctv');
    const on = await page.locator('#ctv .sk button.on').getAttribute('data-v');
    expect(on === v, k + ' cetveli ' + v + ' sekmesinde açtı: ' + on);
    await page.locator('#ctv [data-a="kapat"]').click(); await page.waitForTimeout(150);
  };
  await cetvelSekme('r', 'titresim');
  await cetvelSekme('d', 'tirlama');
  await cetvelSekme('t', 'tirlama');   // T son kullanılan sekmede açar
  await bas('i'); await page.waitForSelector('#ie'); await page.locator('#ie [data-ie="kapat"]').click();
  // montaj planı
  await bas('p');
  await waitText(page, '#tabbody', /Ters takılabilir|Yalnız doğru yönde|Simetrik|Bağlantı deliği yok/, 30000);
  expect(await page.evaluate(() => window.__app.tab) === 'asm', 'P montaj planı sekmesini açtı');
  expect(!/Montaj sırası \(\d+ adım\)/.test(await body(page)), 'henüz montaj sırası yok');
  const pdf = await download(page, () => bas('Shift+K'));
  expect(/^%PDF/.test(pdf.text) && /-montaj-kitapcigi\.pdf$/.test(pdf.name), 'Shift+K önce montaj sırasını çıkarıp kitapçığı indirdi: ' + pdf.name);
  await waitText(page, '#tabbody', /📘 Montaj kitapçığı/, 20000);
  await page.evaluate(() => { const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__sonIndirme = this.download; return c.call(this); }; });
  const v = await download(page, () => bas('v'));
  expect(/-montaj\.(webm|mp4)$/.test(await page.evaluate(() => window.__sonIndirme)) && v.size > 2000, 'V montaj videosu: ' + v.size);
  // mekatronik
  await bas('a');
  await waitText(page, '#tabbody', /Hareketi anlat, makineyi uygulama düşünsün/, 10000);
  expect(await page.evaluate(() => window.__app.tab) === 'meka', 'A mekatronik sekmesi');
  await bas('g');
  await waitText(page, '#tabbody', /🌡 Sıcakta geçme/, 10000);
  // yazılı komutlar
  await line('GİT ÖLÇÜ');
  expect(await line('TIRLAMA') !== 'HATA:UNKNOWN_COMMAND', 'TIRLAMA komutu var');
  await page.waitForSelector('#ctv'); expect(await page.locator('#ctv .sk button.on').getAttribute('data-v') === 'tirlama', 'TIRLAMA komutu');
  await page.locator('#ctv [data-a="kapat"]').click();
  await line('HAREKETİ ANLAT'); await waitText(page, '#tabbody', /Hareketi anlat, makineyi/, 10000);
  await line('KATALOG'); await page.waitForSelector('#ktl'); await page.locator('#ktl [data-a="kapat"]').click();
  // yazı alanında harfler komut çalıştırmaz
  const inp = page.locator('#tabbody input[type="text"], #tabbody textarea').first();
  if (await inp.count()) { await inp.focus(); await page.keyboard.press('u'); await page.waitForTimeout(150); expect(await page.locator('#ktl').count() === 0, 'yazı alanında U katalog açmadı'); }
  // ? ekranında yeni tuşlar
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('?'); await page.waitForSelector('#kbh');
  const ls = await page.locator('#kbh .ls').innerText();
  expect(['Ürün Kataloğu', 'Titreşim ölçümü', 'Tırlama dinleyici', 'Montaj kitapçığı (PDF)', 'Ters takılamaz kontrolü', 'Hareketi anlat', 'Sıcakta geçme'].every((x) => ls.includes(x)), 'yardım listesinde yeni araçlar');
  await page.keyboard.press('Escape');
  // yeni arayüz: arama
  if (await page.evaluate(() => !!window.__shell)) {
    for (const [q, re] of [['tırlama', /Tırlama dinleyici/], ['titreşim', /Titreşim ölçümü/], ['kitapçık', /Montaj kitapçığı/], ['poka', /Ters takılamaz/], ['sıcakta', /Sıcakta geçme/]]) {
      await focusView(); await page.keyboard.press('Control+k'); await page.waitForTimeout(200);
      await page.locator('#pal-q').fill(q); await page.waitForTimeout(200);
      const t = await page.locator('#pal-list').innerText();
      expect(re.test(t), 'arama "' + q + '": ' + t.slice(0, 120));
      await page.keyboard.press('Escape');
    }
  }
  expect(!a.errors.length, 'hata yok: ' + a.errors.join(' | '));
});

await T('Kısayol yardımı: ? açar, arama süzer, liste yalnız okunur (değiştirme yok), açıkken alttaki ekran tuş almaz, Esc kapatır; KISAYOLLAR komutu; 2B ekranında 2B bölümü önce', 'L-Komut', async ({ page }) => {
  const n = () => page.evaluate(() => window.__app.parts.length);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('?'); await page.waitForSelector('#kbh');
  // başlıklar ekranda büyük harfle gösterilir (CSS); denetim yazının kendisiyle (textContent) yapılır
  expect(/3B tuşları/.test(await page.locator('#kbh').textContent()), 'yardım açıldı, 3B bölümü var');
  expect(await page.locator('#kbh [data-h="edit"], #kbh [data-h="reset"]').count() === 0, 'değiştir / varsayılana dön düğmesi yok');
  expect(/Kutu oluştur/.test(await page.locator('#kbh .ls').innerText()), 'B Kutu oluştur listede');
  await page.locator('#kbh input').fill('geri al'); await page.waitForTimeout(100);
  expect(/Geri al/.test(await page.locator('#kbh .ls').innerText()) && !/Kutu oluştur/.test(await page.locator('#kbh .ls').innerText()), 'arama süzdü');
  const c0 = await n();
  await page.locator('#kbh input').press('b'); await page.waitForTimeout(150);
  expect(await n() === c0, 'yardım açıkken B parça eklemedi');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); expect(await page.locator('#kbh').count() === 0, 'Esc yardımı kapattı');
  // tuşlar sabit: eski sürümden kalan kullanıcı tuşu kaydı yok sayılır
  await page.evaluate(() => localStorage.setItem('cizim:kisayol', JSON.stringify({ 'makine:B': 'Q' })));
  await page.reload(); await waitReady(page);
  expect(await page.evaluate(() => localStorage.getItem('cizim:kisayol')) === null, 'eski kısayol kaydı temizlendi');
  const c1 = await n();
  await page.evaluate(() => document.getElementById('view').focus()); await page.keyboard.press('b'); await page.waitForTimeout(200);
  expect(await n() === c1 + 1, 'B kutu ekliyor (sabit tuş)');
  await page.evaluate(() => window.__commandSystem.runLine('KISAYOLLAR')); await page.waitForSelector('#kbh');
  await page.keyboard.press('Escape');
  // 2B ekranında ? → 2B bölümleri önce
  await act(page, 'cad2d'); await page.waitForSelector('#cad');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('?'); await page.waitForSelector('#kbh');
  expect(/^2B çizim/.test(await page.locator('#kbh h3').first().textContent()), '2B bölümü önce: ' + await page.locator('#kbh h3').first().textContent());
  await page.keyboard.press('l'); expect(await page.evaluate(() => window.__cad2d.cmd) === '', 'yardım açıkken 2B komut satırına yazılmadı');
  await page.keyboard.press('Escape'); expect(await page.locator('#kbh').count() === 0 && await page.locator('#cad').count() === 1, 'Esc yalnız yardımı kapattı');
});

/* ---------- K. Proje bütünlüğü ---------- */
await T('Proje bütünlüğü: parça + malzeme + OCCT parçası + 5 eksen ayarları + analiz sonucu kaydedilip açılır', 'K-Proje', async ({ page }) => {
  await tab(page, 'dims'); await setK(page, 'w', 80); await setK(page, 'h', 20); await setK(page, 'l', 40);
  await tab(page, 'occt'); await act(page, 'oc-fillet'); await page.waitForFunction(() => document.querySelectorAll('#chips .chip').length >= 2, null, { timeout: 120000 });
  await tab(page, 'cam'); await act(page, 'c5-mode-5'); await page.locator('#tabbody [data-c5="post"]').count();
  await tab(page, 'fem'); await act(page, 'fm-add-ms'); await act(page, 'fm-add-mf'); await page.locator('#tabbody [data-fm="ml.0.sel"]').selectOption('+y');
  await act(page, 'fm-solve'); await waitText(page, '#tabbody', /En büyük yer değiştirme|⛔/, 180000);
  const before = { chips: await page.locator('#chips').innerText(), fem: (await body(page)).match(/En büyük yer değiştirme: [^·]+/)?.[0] };
  await act(page, 'projects'); await page.locator('#pname').fill('e2e-butun'); await act(page, 'dlg-save'); await page.waitForTimeout(300);
  await page.reload(); await waitReady(page);
  await act(page, 'projects'); await page.locator('[data-open="e2e-butun"]').click(); await page.waitForTimeout(1000);
  expect(await page.locator('#chips').innerText() === before.chips, 'parçalar aynı');
  await tab(page, 'cam'); expect(await page.locator('#tabbody [data-act="c5-mode-5"].on').count() === 1, '5 eksen modu korundu');
  await tab(page, 'fem'); const f = await body(page);
  expect(/Yapısal statik · .* · geçerli/.test(f), 'analiz sonucu geçerli olarak açıldı');
  // OCCT parçası B-Rep verisiyle geri geldi: modeli OCCT kurabilir
  await tab(page, 'occt'); await act(page, 'oc-model'); await waitText(page, '#tabbody', /Geçerli katı|Sorunlu/, 120000);
  expect(/Geçerli katı/.test(await body(page)), 'açılan projedeki OCCT parçası geçerli katı');
});

/* ---------- L. Ekran boyutları (EMÜLASYON) ---------- */
for (const [nm, view] of [['telefon 390×844 dokunmatik', PHONE], ['tablet 820×1180 dokunmatik', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, dpr: 2 }], ['masaüstü 1440×900', { viewport: { width: 1440, height: 900 } }]]) {
  await T(`Ekran (${nm}, emülasyon): açılış süresi, sekmelere erişim, dokunarak seçim, panel kaydırma`, 'L-Ekran', async ({ page }) => {
    const t0 = Date.now(); await page.reload(); await waitReady(page); perf.push(['Açılış (' + nm + ')', Date.now() - t0, 'ms']);
    for (const k of ['dims', 'view', 'calc', 'cam', 'fem']) { await tab(page, k); expect((await body(page)).length > 20, k + ' paneli boş'); }
    await act(page, 'fit'); await page.waitForTimeout(300);
    const b = await canvasBox(page);
    if (view.hasTouch) { await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); expect(await selChips(page) === 1, 'dokunarak seçim'); await page.touchscreen.tap(b.x + 6, b.y + 6); await page.waitForTimeout(200); expect(await selChips(page) === 0, 'dokunarak seçimi kaldırma'); }
    const sc = await page.evaluate(() => { const e = document.getElementById('panel') || document.querySelector('#tabbody').parentElement; return e.scrollHeight >= e.clientHeight; });
    expect(sc, 'panel kaydırılabilir');
    const mem = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null));
    if (mem) perf.push(['JS yığın belleği (' + nm + ')', mem, 'MB']);
  }, { view });
}

/* ---------- sağlamlık ---------- */
await T('Sağlamlık: bozuk otomatik kayıt ve bozuk proje kaydı uygulamayı çökertmez', 'S-Sağlamlık', async ({ page }) => {
  await page.evaluate(() => { localStorage.setItem('cizim:auto', '{bozuk json'); const p = JSON.parse(localStorage.getItem('cizim:projects') || '{}'); p['bozuk'] = { data: '{"parts":"x"}', at: 1 }; p['bozuk2'] = { data: 'null', at: 2 }; localStorage.setItem('cizim:projects', JSON.stringify(p)); });
  await page.reload(); await waitReady(page);
  expect(await chips(page) === 0 && await page.evaluate(() => Array.isArray(window.__app.parts)), 'bozuk otomatik kayıtla açıldı (varsayılan: boş model)');
  await act(page, 'add-box'); await page.waitForTimeout(400);
  const before = await page.locator('#chips').innerText();
  await act(page, 'projects');
  const has = await page.locator('[data-open="bozuk"]').count();
  if (has) { await page.locator('[data-open="bozuk"]').click(); await page.waitForTimeout(500); }
  expect(await chips(page) >= 1 && (await page.locator('#chips').innerText()).length > 0, 'bozuk proje açılınca model kaybolmadı');
  if (has) expect(/bozuk, açılamadı/.test(await page.evaluate(() => document.body.innerText)), 'kullanıcıya söylenir');
  void before;
}, { allowErr: [/bozuk|JSON|Unexpected/i] });   // bozuk proje artık açılmadan reddedilir: sayfa hatası beklenmez

await T('Ani kapanma: son değişiklik otomatik kayıtta; uygulama arka plana atılınca bekleyen kayıt hemen yazılır; yeniden açılınca model aynen gelir', 'S-AniKapanma', async ({ page }) => {
  await act(page, 'add-box'); await page.waitForTimeout(900);
  const n1 = await page.evaluate(() => window.__app.parts.length);
  expect(JSON.parse(JSON.parse(await page.evaluate(() => localStorage.getItem('cizim:auto'))).snap).parts.length === n1, 'yarım saniye sonra otomatik kayıtta');
  // değişiklikten hemen sonra (500 ms dolmadan) arka plana atılma: kayıt beklemeden yazılmalı
  const r = await page.evaluate(() => {
    document.querySelector('[data-act="add-cylinder"]').click();
    const n = window.__app.parts.length;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const k = JSON.parse(JSON.parse(localStorage.getItem('cizim:auto')).snap).parts.length;
    delete document.visibilityState;
    return { n, k };
  });
  expect(r.k === r.n && r.n === n1 + 1, 'arka plana atılınca hemen kaydedildi: ' + JSON.stringify(r));
  // çökme: sayfa uyarısız kapanır; aynı cihazda yeniden açılınca son model gelir
  const p2 = await page.context().newPage();
  await p2.goto(page.url()); await waitReady(p2);
  const n2 = await p2.evaluate(() => window.__app.parts.length);
  await p2.close();
  expect(n2 === r.n, 'yeniden açılınca model aynen geldi: ' + n2 + ' / ' + r.n);
});

/* ---------- performans: büyük model ---------- */
await T('Performans: 40 parçalı model yeniden kurma süresi', 'P-Performans', async ({ page }) => {
  const t0 = Date.now(), each = [];
  for (let i = 0; i < 40; i++) { const t1 = Date.now(); await page.locator('[data-act="add-cylinder"]').first().click(); await page.waitForFunction((n) => document.querySelectorAll('#chips .chip').length >= n, i + 2); each.push(Date.now() - t1); }
  perf.push(['40 silindir ekleme, toplam', Date.now() - t0, 'ms']);
  perf.push(['  ilk 5 ekleme ortalaması', Math.round(each.slice(0, 5).reduce((a, b) => a + b) / 5), 'ms']);
  perf.push(['  son 5 ekleme ortalaması (40 parçalı modelde)', Math.round(each.slice(-5).reduce((a, b) => a + b) / 5), 'ms']);
  expect(await chips(page) >= 41, 'parçalar');
});

/* ---------- W. Açılış ekranı: Makine / Tekstil seçimi ---------- */
await (async () => { if (only.length && !only.some((o) => 'W-Alan'.toLowerCase().startsWith(o.toLowerCase()))) return; if (SKIP_YENI.includes('w-alan')) return; await R.test('Açılış ekranı: ilk açılışta seçim; Makine → yeni arayüz, Tekstil → tekstil; son seçim hatırlanır; bölümler birbirine ve eski arayüze bağlanmaz; "Ana ekran" seçime döner', async () => {
  const a = await openApp(browser, url, { ...PHONE, path: 'index.html', init: () => { try { localStorage.setItem('cizim:guideSeen', '1'); } catch (e) { /* */ } } });
  const page = a.page;
  const stage = () => page.evaluate(() => document.getElementById('app') && document.getElementById('app').dataset.stage);
  // açılış sayfasının güvenlik politikası metinden kod çalıştırmaya izin vermez (unsafe-eval yok): waitForFunction yerine yoklama
  const waitStage = async (want, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await stage().catch(() => null) === want) return; await page.waitForTimeout(100); } throw new Error('açılış ekranı "' + want + '" aşamasına gelmedi (şu an: ' + await stage().catch(() => '?') + ')'); };
  // bölüm içinden öbür bölüme, eski arayüze ya da eski ?ws bağlantısına giden bağlantı yok
  const crossLinks = (re) => page.evaluate((src) => [...document.querySelectorAll('a[href]')].map((x) => x.getAttribute('href')).filter((h) => new RegExp(src).test(h)), re.source);
  try {
    // 1) ilk açılış: çizim animasyonu, sonra üç seçenek (kendiliğinden bir yere gitmez)
    expect(await stage() === 'splash', 'açılış animasyonu');
    await waitStage('pick');
    expect(await page.locator('.door').count() === 3 && await page.locator('.door.makine').isVisible() && await page.locator('.door.tekstil').isVisible() && await page.locator('.door.ayakkabi').isVisible(), 'üç seçenek (Makine, Tekstil, Ayakkabı)');
    await page.waitForTimeout(2600); expect(/\/$|\/index\.html$/.test(new URL(page.url()).pathname) && await stage() === 'pick', 'seçim beklerken başka sayfaya geçmez');
    // 2) Makine → yeni arayüz
    await page.locator('.door.makine').click(); await page.waitForURL(/\/yeni\//); await waitReady(page);
    expect(await page.evaluate(() => localStorage.getItem('cizim:workspace')) === 'makine', 'seçim kaydedildi');
    expect(!(await crossLinks(/tekstil|klasik|index\.html\?ws|\?ws=/)).length, 'makinede tekstile / eski arayüze bağlantı yok: ' + await crossLinks(/tekstil|klasik|\?ws=/));
    expect(await page.locator('#nav [data-mode]').count() === 4, 'alt gezinme: Tasarım, Analiz, Üretim, Mekatronik');
    expect((await page.locator('#m-home').getAttribute('href')) === '../?sec=1', 'menüde Ana ekran');
    // 3) yeniden açılınca hatırlanan bölüme gider
    await page.goto(url); expect(/Makine ve Mühendislik açılıyor/.test(await page.locator('#going').innerText()), 'açılışta hatırlanan bölüm yazar');
    await page.waitForURL(/\/yeni\//, { timeout: 8000 }); await waitReady(page);
    // 4) Ana ekran → seçim (kendiliğinden yönlenmez), son kullanılan işaretli
    await page.goto(url + '?sec=1'); expect(await stage() === 'pick', 'Ana ekran doğrudan seçimi açar');
    expect(await page.locator('.door.makine .last').isVisible() && !(await page.locator('.door.tekstil .last').isVisible()), '"Son kullandığın" işareti');
    await page.waitForTimeout(2600); expect(await stage() === 'pick' && !/yeni|tekstil/.test(page.url()), 'Ana ekranda bekler');
    // 5) Tekstil → tekstil sayfası; makineye / eski arayüze bağlantı yok; Ana ekran düğmesi
    await page.locator('.door.tekstil').click(); await page.waitForURL(/tekstil\.html/); await page.waitForSelector('[data-a="create"]');
    expect(await page.evaluate(() => localStorage.getItem('cizim:workspace')) === 'tekstil', 'tekstil kaydedildi');
    expect(!(await crossLinks(/yeni\/|klasik|(?<!kilavuz\/)index\.html|\?ws=/)).length, 'tekstilde makineye / eski arayüze bağlantı yok: ' + await crossLinks(/yeni\/|klasik|(?<!kilavuz\/)index\.html|\?ws=/));   // komut kılavuzu (kilavuz/) bölüm değil, serbest
    // 6) yeniden açılınca tekstile gider; "Başka bölüm seç" yönlendirmeyi durdurur
    await page.goto(url); await page.waitForURL(/tekstil\.html/, { timeout: 8000 }); await page.waitForSelector('[data-a="create"]');
    await page.goto(url); await page.locator('#other').click();
    expect(await stage() === 'pick', '"Başka bölüm seç" seçimi açar'); await page.waitForTimeout(2800);
    expect(!/tekstil|yeni/.test(page.url()), 'seçimdeyken yönlenmez');
    // 7) tekstildeki Ana ekran düğmesi
    await page.goto(url + 'tekstil.html'); await page.waitForSelector('[data-a="create"]');
    await page.locator('#to-home').click(); await page.waitForURL(/\?sec=1/); await waitStage('pick');
    // 8) eski bağlantılar (index.html?ws=makine) yeni arayüze gider
    await page.goto(url + 'index.html?ws=makine'); await page.waitForURL(/\/yeni\//, { timeout: 8000 });
    expect(!a.errors.length, 'sayfa hataları: ' + a.errors.join(' | '));
    expect(!a.net.external.length, 'dış istek: ' + a.net.external.join(', '));
  } catch (e) { e.shot = await shot(a.page, 'W_alan'); throw e; } finally { await close(a); }
}, { area: 'W-Alan' }); })();

/* ---------- T. Tekstil ve Moda (Aşama 1) ---------- */
async function txApp(view = PHONE) {
  const a = await openApp(browser, url, { ...view, path: 'tekstil.html' });
  await a.page.waitForSelector('[data-a="create"]', { timeout: 30000 });
  return a;
}
const TX = (title, fn, view) => { if (only.length && !only.some((o) => 'T-Tekstil'.toLowerCase().startsWith(o.toLowerCase()))) return; if (SKIP_YENI.includes('t-tekstil')) return; return R.test(title, async () => {
  const a = await txApp(view);
  try { await fn(a); expect(!a.errors.length, 'Sayfa hataları: ' + a.errors.slice(0, 3).join(' | ')); expect(!a.net.external.length, 'Dış siteye istek: ' + a.net.external.slice(0, 3).join(', ')); }
  catch (e) { e.shot = await shot(a.page, 'T_' + title.slice(0, 40)); throw e; } finally { await close(a); }
}, { area: 'T-Tekstil' }); };
const A = (page, a, extra = '') => page.locator(`[data-a="${a}"]${extra}`).first().click();
const txBody = (page) => page.locator('#main').innerText();

// AI Mühendis tekstil ve ayakkabıda: düğme, bölüm adı sunucuya gider, araçlar o sayfanın gerçek verisini okur, sekme kısayolu çalışır
async function aiBolumSahte(page, istekler, cevap) {
  await page.route('https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}'); istekler.push(body);
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ...cevap(istekler.length, body) }) });
  });
  await page.evaluate(() => { localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'test-oturum', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })); localStorage.removeItem('cizim:muhendis:baglam'); localStorage.setItem('cizim:ai-onay', '2026-12-10'); });   // KVKK bilgilendirmesi makine senaryosunda sınanır
}
const aiAraclar = (b) => ({ icerik: [{ type: 'tool_use', id: 'toolu_e', name: 'ekran_durumu', input: {} }, { type: 'tool_use', id: 'toolu_p', name: 'proje_ozeti', input: {} }, { type: 'tool_use', id: 'toolu_r', name: 'rehber_ara', input: { sorgu: b.q } }, { type: 'tool_use', id: 'toolu_a', name: 'arac_ac', input: { sekme: b.sekme, etiket: b.etiket } }, { type: 'tool_use', id: 'toolu_x', name: 'model_duzenleme_oner', input: { notes: 'x', ops: [] } }], bitis: 'tool_use' });
await TX('Tekstil: AI Mühendis — bölüm adı gider, ekran / proje / rehber gerçek veriyle, Bedenler sekmesi kısayolu açılır, makine aracı çalışmaz', async (a) => {
  const { page } = a;
  const istekler = [];
  await aiBolumSahte(page, istekler, (n) => (n === 1 ? aiAraclar({ q: 'beden tablosu', sekme: 'sizes', etiket: 'Bedenler sekmesini aç' }) : { icerik: [{ type: 'text', text: 'Bedenler sekmesinden girersin.' }], bitis: 'end_turn' }));
  await A(page, 'type', '[data-v="woven"]'); await page.fill('#np-name', 'AI Gömlek'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  expect(await page.locator('#b-muhendis').count() === 1, 'AI düğmesi var');
  await page.locator('#b-muhendis').click(); await page.waitForSelector('#muh textarea');
  expect(/Tekstil/.test(await page.locator('#muh .hd').innerText()) && /Beden tablosu/.test(await page.locator('#muh').innerText()), 'tekstil başlığı ve örnekleri');
  await page.fill('#muh-k', 'Beden tablosunu nereye gireceğim?'); await page.locator('#muh [data-a="gonder"]').click();
  await page.waitForFunction(() => /Bedenler sekmesinden/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
  expect(istekler.every((b) => b.bolum === 'tekstil'), 'bölüm tekstil');
  const S = Object.fromEntries(istekler[1].mesajlar[istekler[1].mesajlar.length - 1].content.map((b) => [b.tool_use_id, JSON.parse(b.content.replace(/…\(kısaltıldı\)$/, ''))]));
  expect(S.toolu_e.proje_adi === 'AI Gömlek' && S.toolu_e.gidilebilir_sekmeler.some((x) => x.anahtar === 'sizes') && S.toolu_e.ekranda_gorunen_metin.length > 20, 'ekran: ' + JSON.stringify(S.toolu_e).slice(0, 300));
  expect(S.toolu_p.proje && S.toolu_p.proje.name === 'AI Gömlek', 'proje özeti: ' + JSON.stringify(S.toolu_p).slice(0, 200));
  expect(S.toolu_r.sonuc.length > 0, 'rehber tekstil konusu: ' + JSON.stringify(S.toolu_r).slice(0, 200));
  expect(/bu bölümde yok/.test(S.toolu_x.hata), 'model önerisi tekstilde çalışmaz');
  await page.locator('#muh [data-a="ac"]').click(); await page.waitForTimeout(300);
  expect(await page.locator('[data-a="tab"][data-v="sizes"].on').count() === 1, 'Bedenler sekmesi açıldı');
  await page.evaluate(() => { localStorage.removeItem('cizim:oturum'); });
  a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
});
if (!only.length || only.some((o) => 'T-Tekstil'.toLowerCase().startsWith(o.toLowerCase()))) if (!SKIP_YENI.includes('t-tekstil')) await R.test('Ayakkabı: AI Mühendis — bölüm adı gider, sayfa listesi ve proje okunur, Numara ve Kesim kısayolu açılır', async () => {
  const a = await openApp(browser, url, { ...PHONE, path: 'ayakkabi.html' });
  try {
    const { page } = a;
    await page.waitForSelector('#nav button', { timeout: 30000 });
    const istekler = [];
    await aiBolumSahte(page, istekler, (n) => (n === 1 ? aiAraclar({ q: 'numaralandırma', sekme: 'numara', etiket: 'Numara ve Kesim' }) : { icerik: [{ type: 'text', text: 'Numara ve Kesim sayfasındasın.' }], bitis: 'end_turn' }));
    await page.locator('#b-muhendis').click(); await page.waitForSelector('#muh textarea');
    expect(/Ayakkabı/.test(await page.locator('#muh .hd').innerText()), 'ayakkabı başlığı');
    await page.fill('#muh-k', 'Numaralandırma nasıl yapılır?'); await page.locator('#muh [data-a="gonder"]').click();
    await page.waitForFunction(() => /Numara ve Kesim sayfasındasın/.test(document.querySelector('#muh').innerText), null, { timeout: 20000 });
    expect(istekler.every((b) => b.bolum === 'ayakkabi'), 'bölüm ayakkabı');
    const S = Object.fromEntries(istekler[1].mesajlar[istekler[1].mesajlar.length - 1].content.map((b) => [b.tool_use_id, JSON.parse(b.content.replace(/…\(kısaltıldı\)$/, ''))]));
    expect(S.toolu_e.gidilebilir_sekmeler.some((x) => x.anahtar === 'numara' && /Numara/.test(x.ad)) && /Ayakkabı/.test(S.toolu_e.bolum), 'ekran: ' + JSON.stringify(S.toolu_e).slice(0, 300));
    expect(S.toolu_r.sonuc.length > 0 && !S.toolu_a.hata, 'rehber ve kısayol: ' + JSON.stringify([S.toolu_r, S.toolu_a]).slice(0, 300));
    await page.locator('#muh [data-a="ac"]').click(); await page.waitForTimeout(300);
    expect(await page.locator('#nav [data-page="numara"].on').count() === 1, 'Numara ve Kesim açıldı');
    a.net.external.splice(0, a.net.external.length, ...a.net.external.filter((u) => !u.includes('/functions/v1/ai-muhendis')));
    expect(!a.errors.length, 'Sayfa hataları: ' + a.errors.slice(0, 3).join(' | ')); expect(!a.net.external.length, 'Dış siteye istek: ' + a.net.external.slice(0, 3).join(', '));
  } catch (e) { e.shot = await shot(a.page, 'T_ayk_ai'); throw e; } finally { await close(a); }
}, { area: 'T-Tekstil' });

await TX('Tekstil: Nasıl yaparım? — proje yokken uyarır; proje açınca "Beni oraya götür" Kalıp sekmesini açar; makine konusu Makine bölümüne yönlendirir', async ({ page }) => {
  await page.locator('#b-yardim').click(); await page.waitForSelector('#yardim input');
  await page.locator('#yardim input').fill('kalıp çıkarmak pens'); await page.waitForTimeout(300);
  expect(/Kalıp çıkar/.test(await page.locator('#yardim .kart h3').first().innerText()), 'tekstil kalıp konusu önde');
  await page.locator('#yardim .kart').first().click(); await page.locator('#yardim [data-y="git"]').click(); await page.waitForTimeout(300);
  expect(/Önce bir proje aç/.test(await page.locator('#toast').innerText()), 'proje yok uyarısı');
  await A(page, 'type', '[data-v="woven"]'); await page.fill('#np-name', 'Yardım'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.locator('#b-yardim').click(); await page.locator('#yardim input').fill('kalıp çıkarmak pens'); await page.waitForTimeout(300);
  await page.locator('#yardim .kart').first().click(); await page.locator('#yardim [data-y="git"]').click(); await page.waitForTimeout(300);
  expect(await page.locator('[data-a="tab"][data-v="pat"].on').count() === 1, 'Kalıp sekmesi açıldı');
  await page.locator('#b-yardim').click(); await page.locator('#yardim input').fill('mile kama kanalı'); await page.waitForTimeout(300);
  await page.locator('#yardim .kart').first().click();
  expect(/Makine ve Mühendislik bölümünde aç/.test(await page.locator('#yardim .kart.acik').innerText()), 'başka bölüm düğmesi');
  await page.locator('#yardim [data-y="sayfa"]').click(); await page.waitForURL(/\/yeni\//, { timeout: 15000 });
  await page.waitForSelector('#yardim .kart.acik', { timeout: 20000 });
  expect(/kama kanalı/i.test(await page.locator('#yardim .kart.acik h3').innerText()) && !/yardim=/.test(page.url()), 'makinede konu açık geldi');
});

await TX('Tekstil: karma koleksiyon — gömlek (dokuma) + kazak (triko), renk, örnek beden tablosu, kumaş / iplik / aksesuar, dal kuralı, föy, revizyon, yenile, aç', async ({ page }) => {
  await A(page, 'type', '[data-v="mixed"]'); await page.waitForSelector('[data-a="type"][data-v="mixed"].on');
  await page.fill('#np-name', 'E2E Kış'); await page.fill('#np-season', 'KŞ27'); await A(page, 'create');
  await page.waitForSelector('[data-a="add-prod"]');
  // renk
  await A(page, 'tab', '[data-v="colors"]'); await page.fill('#nc-name', 'Lacivert'); await page.fill('#nc-code', 'LCV'); await A(page, 'add-color');
  // beden
  await A(page, 'tab', '[data-v="sizes"]'); await A(page, 'add-size-ex');
  expect(/standart değildir/.test(await page.locator('[data-f="sizeTables.0.source"]').inputValue()), 'örnek tablo kaynağı');
  const g = page.locator('[data-f="sizeTables.0.measures.G%C3%B6%C4%9F%C3%BCs%20%C3%A7evresi.M"]');
  expect(await g.inputValue() === '96', 'M göğüs 96 cm (mm saklanır)');
  await g.fill('98,5'); await g.dispatchEvent('change');
  // malzemeler
  await A(page, 'tab', '[data-v="mats"]');
  for (const [k, n] of [['fabric', 'Poplin'], ['yarn', 'Merinos 2/28'], ['trim', 'Düğme 11 mm']]) { await page.selectOption('#nm-kind', k); await page.fill('#nm-name', n); await A(page, 'add-mat'); }
  await page.fill('[data-f="library.materials.0.props.width"]', '150'); await page.locator('[data-f="library.materials.0.props.width"]').dispatchEvent('change');
  await page.fill('[data-f="library.materials.0.price"]', '120'); await page.locator('[data-f="library.materials.0.price"]').dispatchEvent('change');
  await page.fill('[data-f="library.materials.0.props.gsm"]', 'yüz'); await page.locator('[data-f="library.materials.0.props.gsm"]').dispatchEvent('change');
  expect(/Sayı değil/.test(await page.locator('#toast').innerText()), 'geçersiz sayı uyarısı');
  // ürünler
  await A(page, 'tab', '[data-v="col"]');
  await page.selectOption('#ap-branch', 'woven'); await page.selectOption('#ap-type', 'gomlek'); await page.fill('#ap-code', 'GM-1'); await A(page, 'add-prod');
  await page.selectOption('#ap-branch', 'knit'); await page.selectOption('#ap-type', 'kazak'); await page.fill('#ap-code', 'KZ-1'); await A(page, 'add-prod');
  // gömlek: renk, tablo, beden, kumaş
  await A(page, 'tog-color', '[data-i="0"]');
  await page.selectOption('[data-f="collection.products.0.sizeTable"]', { index: 1 });
  for (const s of ['S', 'M', 'L']) await A(page, 'tog-size', `[data-i="0"][data-v="${s}"]`);
  const opts = await page.locator('#lk-mat-0 option').allInnerTexts();
  expect(opts.some((o) => /Poplin/.test(o)) && !opts.some((o) => /Merinos/.test(o)), 'gömleğe iplik önerilmez: ' + opts);
  await page.selectOption('#lk-mat-0', { label: 'Poplin (Kumaş)' }); await A(page, 'link', '[data-i="0"]');
  await page.fill('[data-f="collection.products.0.materials.0.qty"]', '1,6'); await page.locator('[data-f="collection.products.0.materials.0.qty"]').dispatchEvent('change');
  const kopts = await page.locator('#lk-mat-1 option').allInnerTexts();
  expect(kopts.some((o) => /Merinos/.test(o)) && !kopts.some((o) => /Poplin/.test(o)), 'kazağa kumaş önerilmez: ' + kopts);
  expect(/3 varyant/.test(await txBody(page)), 'gömlek 1 renk × 3 beden');
  // föy
  await A(page, 'tab', '[data-v="tp"]');
  const tp = await txBody(page);
  expect(/Teknik föy · Gömlek/.test(tp) && /GM-1/.test(tp) && /98,5/.test(tp) && /1,6 m/.test(tp), 'föy içeriği');
  expect(/Malzeme maliyeti: 192/.test(tp), 'maliyet 1,6 × 120 = 192');
  // doğrulama: kazakta renk / beden / ana iplik uyarıları, hata yok (gsm geçersiz girişi null'a döndü)
  await A(page, 'tab', '[data-v="val"]');
  const v = await txBody(page);
  expect(await page.locator('.issue.hata').count() === 0 && /Ana iplik seçilmemiş/.test(v), 'doğrulama: ' + v.slice(v.indexOf('Dal araçları'), 900).replace(/\n/g, ' / '));
  // revizyon
  await page.fill('#rev-note', 'ilk koleksiyon'); await A(page, 'commit');
  await page.waitForFunction(() => /rev 1/.test(document.querySelector('#main').innerText));
  await page.reload(); await page.waitForSelector('[data-a="open"]');
  expect(/E2E Kış/.test(await txBody(page)) && /Karma Koleksiyon/.test(await txBody(page)), 'proje listede');
  await A(page, 'open'); await page.waitForSelector('[data-a="add-prod"]');
  const b2 = await txBody(page);
  expect(/GM-1/.test(await page.locator('[data-f="collection.products.0.modelCode"]').inputValue()) && /KZ-1/.test(await page.locator('[data-f="collection.products.1.modelCode"]').inputValue()), 'ürünler korundu');
  expect(/3 varyant/.test(b2), 'varyantlar korundu');
  await A(page, 'tab', '[data-v="revs"]'); await page.waitForFunction(() => /ilk koleksiyon/.test(document.querySelector('#main').innerText));
});

await TX('Tekstil: triko projesi yalnız triko araçlarını gösterir; dal araçları "henüz yok" diye işaretli; JSON dışa aktar → içe aktar yeni proje olarak gelir; bozuk JSON reddedilir', async ({ page }) => {
  await A(page, 'type', '[data-v="knit"]'); await page.waitForSelector('[data-a="type"][data-v="knit"].on'); await page.fill('#np-name', 'Triko 1'); await A(page, 'create');
  await page.waitForSelector('[data-a="add-prod"]');
  expect(await page.locator('#ap-branch').count() === 0, 'tek dal: dal seçimi yok');
  const types = await page.locator('#ap-type option').allInnerTexts();
  expect(types.includes('Kazak') && !types.includes('Gömlek'), 'triko türleri: ' + types);
  await A(page, 'tab', '[data-v="mats"]');
  const kinds = await page.locator('#nm-kind option').allInnerTexts();
  expect(kinds.includes('İplik') && !kinds.includes('Kumaş'), 'triko malzemeleri: ' + kinds);
  await A(page, 'tab', '[data-v="tools"]');
  const tl = await txBody(page);
  expect(!/Dokuma kalıbı/.test(tl) && !/Henüz yok/.test(tl) && /Örgü deseni, numune ve ilmek hesabı/.test(tl) && /Üretim föyü/.test(tl), 'dal araçları: ' + tl.slice(0, 300));
  await A(page, 'tab', '[data-v="col"]'); await A(page, 'add-prod');
  const d = await download(page, () => A(page, 'export'));
  const j = JSON.parse(d.text); expect(j.kind === 'cizim.textile' && j.type === 'knit' && j.collection.products.length === 1, 'JSON içeriği');
  await A(page, 'home'); await page.waitForSelector('[data-a="import"]');
  await choose(page, () => A(page, 'import'), tmp('t.json', d.text));
  await page.waitForFunction(() => /içe aktarıldı/.test(document.querySelector('#main').innerText));
  expect((await page.locator('[data-a="open"]').count()) === 2, 'iki proje');
  await choose(page, () => A(page, 'import'), tmp('bozuk.json', '{"parts":[]}'));
  await page.waitForFunction(() => /tekstil projesi değil/.test(document.querySelector('#toast').innerText));
  expect((await page.locator('[data-a="open"]').count()) === 2, 'bozuk dosya proje eklemedi');
  // silme iki dokunuş ister
  await A(page, 'del'); expect((await page.locator('[data-a="open"]').count()) === 2, 'tek dokunuş silmez');
  await A(page, 'del'); await page.waitForFunction(() => document.querySelectorAll('[data-a="open"]').length === 1);
});

await TX('Tekstil teknik çizim: gömlek şablonu, simetrik çizgi, eğri, ölçü, yazı, detay, seçim / taşıma, geri al, katman, PNG / SVG / PDF, kaydet ve yeniden aç', async ({ page }) => {
  await page.fill('#np-name', 'Çizim E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await page.fill('#ap-code', 'GM-9'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="draw"]'); await A(page, 'add-sketch');
  await page.waitForSelector('#skx canvas');
  const K = (k, v) => page.locator(`#skx [data-k="${k}"]${v ? `[data-v="${v}"]` : ''}`).first().click();
  expect(await page.locator('#skx-tpl').inputValue() === 'gomlek', 'ürün türüne uygun şablon seçili');
  await page.fill('#skx [data-tp="chestW"]', '55'); await K('apply-tpl');
  await page.waitForFunction(() => /Göğüs/.test(document.querySelector('#skx .pane').innerText));
  expect(/Göğüs genişliği.*\n?.*55/.test(await page.locator('#skx .pane').innerText()), 'ölçü tablosunda 55 cm');
  const box = await page.locator('#skx canvas').boundingBox();
  const tap = (fx, fy) => page.touchscreen.tap(box.x + box.width * fx, box.y + box.height * fy);
  // simetrik çizgi (sayıyla iki nokta)
  await K('tog', 'sym'); await K('tool', 'line');
  for (const [x, y] of [['5', '30'], ['20', '30']]) { await page.fill('#skx-x', x); await page.fill('#skx-y', y); await K('add-pt'); }
  await K('finish'); await K('tool', 'sel');
  expect(/Uzunluk: 15 cm \(her yarı\)/.test(await page.locator('#skx .pane').innerText()), 'çizgi seçili, uzunluk 15 cm');
  await K('tog', 'sym');
  // eğri (dokunarak)
  await K('tool', 'curve'); for (const [x, y] of [[0.3, 0.75], [0.5, 0.8], [0.7, 0.75]]) await tap(x, y); await K('finish');
  // ölçü, yazı, detay
  await K('tool', 'dim'); await tap(0.25, 0.85); await tap(0.75, 0.85);
  await K('tool', 'text'); await page.fill('#skx-text', 'Çift dikiş 6 mm'); await page.locator('#skx-text').dispatchEvent('change'); await tap(0.6, 0.2);
  await K('tool', 'detail'); await K('pick-detail', 'cep-yama'); await tap(0.35, 0.5);
  // seç ve sayıyla kaydır, geri al / ileri al
  await K('tool', 'sel');
  expect(/1 seçili/.test(await page.locator('#skx .st').innerText()), 'yeni detay seçili');
  await page.fill('#skx-dx', '2'); await K('move');
  const undoOn = await page.locator('#skx [data-k="undo"]').isEnabled(); expect(undoOn, 'geri al etkin');
  await K('undo'); await K('redo');
  // boş alana dokun: seçim kalkar, şablon / katman / çıktı paneli görünür
  await tap(0.97, 0.03); await page.waitForSelector('#skx [data-k="lay-add"]');
  await K('lay-add'); expect((await page.locator('#skx [data-k="lay-act"]').count()) === 3, 'üç katman (şablon, çizim, yeni)');
  // çıktılar
  const svg = await download(page, () => K('svg'));
  expect(/width="[\d.]+mm"/.test(svg.text) && /Çift dikiş 6 mm/.test(svg.text) && /Göğüs 55,0 cm/.test(svg.text), 'SVG');
  const pdf = await download(page, () => K('pdf'));
  expect(/^%PDF-1\.4/.test(pdf.text) && /\(\\326l\\347ek 1:10\)/.test(pdf.text) && /%%EOF/.test(pdf.text), 'PDF ölçek 1:10');
  const png = await download(page, () => K('png'));
  expect(png.size > 5000 && png.text.slice(1, 4) === 'PNG', 'PNG ' + png.size);
  // arka görünüşe geç; kapat; yenile; aç
  await K('view', 'back'); await K('close');
  await page.waitForFunction(() => /Ön \d+ · Arka \d+/.test(document.querySelector('#main').innerText));
  const c1 = (await txBody(page)).match(/Ön (\d+) · Arka (\d+)/);
  await page.waitForTimeout(600); await page.reload(); await A(page, 'open'); await A(page, 'tab', '[data-v="draw"]');
  const c2 = (await txBody(page)).match(/Ön (\d+) · Arka (\d+)/);
  expect(c1 && c2 && c1[0] === c2[0] && +c1[1] >= 18, 'çizim kaydedildi: ' + (c1 && c1[0]) + ' / ' + (c2 && c2[0]));
  await A(page, 'open-sketch'); await page.waitForSelector('#skx canvas');
  expect(await page.locator('#skx [data-k="apply-tpl"]').innerText() === 'Şablonu yeniden uygula', 'şablon bilgisi korundu');
  // şablonu yeniden uygulamak kullanıcının çizdiklerini silmez (onlar "Çizim" katmanında)
  await page.fill('#skx [data-tp="length"]', '80'); await K('apply-tpl'); await K('close');
  await page.waitForFunction(() => /Ön \d+ · Arka \d+/.test(document.querySelector('#main').innerText));
  const c3 = (await txBody(page)).match(/Ön (\d+) · Arka (\d+)/);
  expect(c3[0] === c2[0], 'yeniden uygulamada öğe kaybı yok: ' + c3[0] + ' / ' + c2[0]);
});

await TX('Tekstil klavye: 1–9 ve PageDown / PageUp sekme, Ctrl+S kaydet; teknik çizimde L / V / N araç, Enter bitir, 1–9 görünüş, Esc → Seç → Kapat; yazı alanı karışmaz', async ({ page }) => {
  await page.fill('#np-name', 'Klavye E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await page.fill('#ap-code', 'GM-K'); await A(page, 'add-prod');
  await page.locator('#ap-code').press('Escape');
  const on = (v) => page.locator(`[data-a="tab"][data-v="${v}"].on`).count();
  await page.keyboard.press('2'); await page.waitForTimeout(150); expect(await on('draw') === 1, '2 → Teknik çizim sekmesi');
  await page.keyboard.press('PageDown'); await page.waitForTimeout(150); expect(await on('pat') === 1, 'PageDown → Kalıp');
  await page.keyboard.press('PageUp'); await page.waitForTimeout(150); expect(await on('draw') === 1, 'PageUp → Teknik çizim');
  await page.keyboard.press('Control+s'); await page.waitForFunction(() => /Kaydedildi/.test(document.getElementById('toast').textContent), null, { timeout: 4000 });
  await A(page, 'add-sketch'); await page.waitForSelector('#skx canvas');
  const toolOn = (v) => page.locator(`#skx [data-k="tool"][data-v="${v}"].on`).count();
  await page.keyboard.press('l'); expect(await toolOn('line') === 1, 'L → çizgi aracı');
  for (const [x, y] of [['5', '30'], ['20', '30']]) { await page.fill('#skx-x', x); await page.fill('#skx-y', y); await page.locator('#skx [data-k="add-pt"]').click(); }
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.press('v'); expect(await toolOn('sel') === 1, 'V → seç aracı');
  await page.keyboard.press('n'); expect(await toolOn('point') === 1, 'N → nokta aracı');
  // yazı alanında harf araç değiştirmez
  const fld = page.locator('#skx input:visible').first();
  if (await fld.count()) { await fld.focus(); await page.keyboard.press('l'); expect(await toolOn('point') === 1, 'yazı alanında L araç değiştirmedi'); await page.keyboard.press('Escape'); }
  const views = page.locator('#skx [data-k="view"]');
  if (await views.count() > 1) { await page.keyboard.press('2'); await page.waitForTimeout(100); expect(await page.locator('#skx [data-k="view"]').nth(1).evaluate((b) => b.classList.contains('on')), '2 → ikinci görünüş'); await page.keyboard.press('1'); }
  await page.keyboard.press('Escape'); expect(await toolOn('sel') === 1, 'Esc → seç aracı');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); expect(await page.locator('#skx').count() === 0, 'Esc → teknik çizim kapandı');
  expect(await on('draw') === 1, 'proje sayfasına dönüldü');
});

await TX('Tekstil kalıp: beden tablosundan gömlek bloğu, 7 dikiş eşleşmesi tutar, kenar payı / çıt, sayıyla yeni parça, 1:1 PDF ve SVG, kaydet ve yeniden aç', async ({ page }) => {
  await page.fill('#np-name', 'Kalıp E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="sizes"]'); await A(page, 'add-size-ex');
  await A(page, 'tab', '[data-v="pat"]'); await page.selectOption('#pt-table', { index: 1 }); await page.waitForSelector('#pt-size');
  await page.selectOption('#pt-size', 'L');
  expect(await page.locator('[data-pt="chest"]').inputValue() === '100', 'göğüs çevresi tablodan (L = 100 cm)');
  await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas');
  const K = (k, v) => page.locator(`#pkx [data-k="${k}"]${v != null ? `[data-v="${v}"]` : ''}`).first().click();
  const pane = () => page.locator('#pkx .pane').innerText();
  expect(((await pane()).match(/✅/g) || []).length === 7 && !/⛔/.test(await pane()), 'yedi eşleşme tutuyor');
  // ön bedeni seç (kenar listesinden), yan dikiş payını 2 cm yap, ortasına çıt
  const box = await page.locator('#pkx canvas').boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.17, box.y + box.height * 0.5);
  await page.waitForFunction(() => /Kesim adedi/.test(document.querySelector('#pkx .pane').innerText));
  expect(await page.locator('#pkx [data-p="name"]').inputValue() === 'Ön beden', 'ön beden seçili');
  const before = (await pane()).match(/kesim alanı ([\d,]+) dm²/)[1];
  await K('edge', 3); await page.fill('#pkx [data-e="allow"]', '2'); await page.locator('#pkx [data-e="allow"]').dispatchEvent('change');
  await K('notch-mid'); expect(await page.locator('#pkx [data-n]').count() === 1, 'çıt eklendi');
  await K('unedge'); const after = (await pane()).match(/kesim alanı ([\d,]+) dm²/)[1];
  expect(parseFloat(after.replace(',', '.')) > parseFloat(before.replace(',', '.')), `pay artınca kesim alanı arttı ${before} → ${after}`);
  // yeni parça: sayıyla 4 köşe (roba benzeri dikdörtgen 40 × 12 cm)
  await K('tool', 'new');
  for (const [x, y] of [['0', '-30'], ['40', '-30'], ['40', '-18'], ['0', '-18']]) { await page.fill('#pk-x', x); await page.fill('#pk-y', y); await K('new-pt'); }
  await page.fill('#pk-name', 'Roba'); await K('new-finish');
  await page.waitForFunction(() => /Kesim adedi/.test(document.querySelector('#pkx .pane').innerText));
  expect(/Dikiş alanı 4,80 dm²/.test(await pane()) && /Kontur kapalı/.test(await pane()), 'yeni parça 40 × 12 = 4,80 dm², geçerli');
  // geri al / ileri al
  await K('undo'); await K('redo');
  // çıktılar (seçimi kaldır → grup paneli)
  await page.touchscreen.tap(box.x + box.width * 0.98, box.y + box.height * 0.02);
  await page.waitForSelector('#pkx [data-k="pdf"]');
  const pdf = await download(page, () => K('pdf'));
  expect(/^%PDF-1\.4/.test(pdf.text) && /%%EOF/.test(pdf.text) && /10 × 10 cm kontrol karesi/.test(pdf.text.replace(/\\327/g, '×')), 'PDF');
  expect(/\d+ sayfa/.test(await page.locator('#toast').innerText()), 'sayfa sayısı bildirildi');
  const svg = await download(page, () => K('svg')); expect(/width="[\d.]+mm"/.test(svg.text) && /Roba/.test(svg.text), 'SVG');
  await K('close');
  await page.waitForFunction(() => /8 parça/.test(document.querySelector('#main').innerText));
  expect(/✅ parçalar geçerli/.test(await txBody(page)) && /✅ 7 dikiş eşleşmesi tutuyor/.test(await txBody(page)), 'grup özeti');
  await page.waitForTimeout(600); await page.reload(); await A(page, 'open'); await A(page, 'tab', '[data-v="pat"]');
  expect(/8 parça/.test(await txBody(page)) && /Beden L/.test(await txBody(page)), 'kalıp kaydedildi');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulamada hata yok');
});

await TX('Tekstil kalıp araçları (dokunarak): etek bloğuna pens ekle → bel eşleşmesi bozulur, geri al; kemeri böl ve geri birleştir (alan korunur); dikiş eşle', async ({ page }) => {
  await page.fill('#np-name', 'Etek E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'etek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="pat"]'); await page.selectOption('#pt-set', 'etek'); await page.waitForSelector('[data-pt="waist"]');
  await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas');
  const K = (k, v) => page.locator(`#pkx [data-k="${k}"]${v != null ? `[data-v="${v}"]` : ''}`).first().click();
  const pane = () => page.locator('#pkx .pane').innerText();
  const tapW = async (p) => { const q = await page.evaluate((w) => document.getElementById('pkx').api.toScreen(w), p); await page.touchscreen.tap(q[0], q[1]); };
  const pieces = () => page.evaluate(() => document.getElementById('pkx').api.pieces().map((pc) => ({ name: pc.name, darts: pc.darts.length, edges: pc.edges.map((e) => [e.segs[0].a, e.segs.at(-1).b, e.name]) })));
  expect(((await pane()).match(/✅/g) || []).length === 2, 'iki eşleşme tutuyor');
  // ön bel çizgisi y = 60, x 60 … 60 + 205; pens ağzı 30–45 mm, ucu 80 mm aşağıda
  await K('tool', 'dart'); await tapW([90, 60]); await tapW([105, 60]); await tapW([97.5, 140]);
  expect((await pieces()).find((p) => p.name === 'Etek ön').darts === 2, 'ikinci pens eklendi');
  await K('tool', 'sel'); { const bx = await page.locator('#pkx canvas').boundingBox(); await page.touchscreen.tap(bx.x + bx.width - 4, bx.y + 4); }
  await page.waitForSelector('#pkx [data-k="pdf"]');
  expect(/⛔/.test(await pane()) && /sapma -?3,00 cm/.test(await pane()), 'pens ağzı 2 × 1,5 cm bel eşleşmesini bozdu: ' + (await pane()).match(/sapma [^\n]*/g));
  await K('undo'); expect(!/⛔/.test(await pane()), 'geri alınınca tutuyor');
  // kemer: (60, 780) – (810, 860); x = 435'ten böl
  await tapW([435, 800]); await page.waitForFunction(() => /Kemer/.test(document.querySelector('#pkx [data-p="name"]')?.value || ''));
  const area0 = (await pane()).match(/Dikiş alanı ([\d,]+) dm²/)[1];
  await K('tool', 'split'); await tapW([435, 740]); await tapW([435, 900]);
  let ps = await pieces(); expect(ps.length === 4 && ps.filter((p) => /Kemer/.test(p.name)).length === 2, 'kemer ikiye bölündü');
  // birleştir: bölme kenarına iki kez dokun (önce bir parçanın, sonra diğerinin kenarı)
  await K('tool', 'merge'); await tapW([435, 820]); await tapW([435, 820]);
  ps = await pieces(); expect(ps.length === 3, 'yeniden tek kemer: ' + ps.map((p) => p.name).join(', '));
  await K('tool', 'sel'); await tapW([200, 820]);
  await page.waitForFunction(() => /Kemer/.test(document.querySelector('#pkx [data-p="name"]')?.value || ''));
  expect((await pane()).match(/Dikiş alanı ([\d,]+) dm²/)[1] === area0, 'alan korundu ' + area0);
  // dikiş eşle: etek ön yan dikiş ↔ etek arka yan dikiş (yeni eşleşme)
  const ed = (await pieces()); const fr = ed.find((p) => p.name === 'Etek ön').edges[1], bk = ed.find((p) => p.name === 'Etek arka').edges[1];
  const mid = (e) => [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2 + 150];
  await K('tool', 'seam'); await tapW(mid(fr)); await K('side', 'b'); await tapW(mid(bk));
  await page.fill('#pk-sname', 'Yan dikiş (elle)'); await K('seam-save');
  await page.waitForFunction(() => /Yan dikiş \(elle\)/.test(document.querySelector('#pkx .pane').innerText));
  expect(((await pane()).match(/✅/g) || []).length === 2 && /Yan dikiş \(elle\)/.test(await pane()), 'elle eşleşme eklendi (kemer bölünüp birleşince eski bel eşleşmesi kaldırıldı)');
  await K('close');
});

await TX('Tekstil grading: M bedeni gömlek bloğu 6 bedene yayılır, sonuç ve karşılaştırma tablosu, beden yuvası, doğrulama temiz', async ({ page }) => {
  await page.fill('#np-name', 'Grading E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="sizes"]'); await A(page, 'add-size-ex');
  await A(page, 'tab', '[data-v="pat"]'); await page.selectOption('#pt-table', { index: 1 }); await page.waitForSelector('#pt-size');
  await page.selectOption('#pt-size', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas');
  await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'grade-open'); await page.waitForSelector('[data-a="grade-run"]');
  expect((await page.locator('[data-a="gr-size"].on').count()) === 5, 'beş hedef beden seçili');
  await A(page, 'grade-run');
  await page.waitForFunction(() => /Bütün bedenlerde parçalar geçerli/.test(document.querySelector('#main').innerText));
  const b = await txBody(page);
  const wr = await page.evaluate(() => [...document.querySelectorAll('#main tr')].map((r) => [...r.cells].map((c) => c.innerText)).find((c) => c[0] === 'Arka beden' && c[1] === 'Genişlik'));
  expect(wr && wr.slice(2).join(' ') === '27 25 26 28 29 30', 'arka genişlik M, XS, S, L, XL, XXL (cm): ' + wr);
  const cards = (b.match(/Beden (XS|S|M|L|XL|XXL)\b/g) || []).length;
  expect(cards >= 6, 'altı beden grubu: ' + cards);
  expect(/blok ölçüsünden \(eğriler yeniden çizildi\)/.test(b), 'yöntem yazılı');
  // L grubunu aç, beden yuvası
  await page.locator('[data-a="open-pattern"]').nth(3).click(); await page.waitForSelector('#pkx canvas');
  await page.locator('#pkx [data-k="nest"]').click();
  expect(await page.locator('#pkx [data-k="nest"].on').count() === 1, 'beden yuvası açık');
  expect(((await page.locator('#pkx .pane').innerText()).match(/✅/g) || []).length === 7, 'L bedeninde 7 eşleşme tutuyor');
  await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulama temiz');
});

await TX('Tekstil triko: numune, desen editöründe dokunarak boyama / saç örgüsü / jakar rengi, kontrol uyarıları, PDF / talimat / CSV, ilmek hesabı ve bedenler, kaydet ve aç', async ({ page }) => {
  await A(page, 'type', '[data-v="knit"]'); await page.waitForSelector('[data-a="type"][data-v="knit"].on');
  await page.fill('#np-name', 'Triko E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="sizes"]'); await A(page, 'add-size-ex');
  await A(page, 'tab', '[data-v="knit"]');
  await page.fill('#ns-name', 'Merinos'); await page.fill('#ns-st', '28'); await page.fill('#ns-row', '38'); await A(page, 'add-swatch');
  await A(page, 'sw-wash');
  await page.selectOption('#nk-tpl', 'duz'); await page.fill('#nk-name', 'Deneme'); await A(page, 'add-chart'); await page.waitForSelector('#kcx canvas');
  const K = (k, v) => page.locator(`#kcx [data-k="${k}"]${v != null ? `[data-v="${v}"]` : ''}`).first().click();
  const cell = async (x, y) => { const q = await page.evaluate(([a, b]) => document.getElementById('kcx').api.cell(a, b), [x, y]); await page.touchscreen.tap(q[0], q[1]); };
  const pane = () => page.locator('#kcx .pane').innerText();
  // ters ilmek boya, saç örgüsü koy, delik ekle (dengesiz) → uyarı, sonra eksiltme ile dengele
  await K('stitch', 'p'); await cell(0, 0); await cell(11, 0);
  await K('stitch', 'c4R'); await cell(4, 5);
  expect(/Saç örgüleri tam/.test(await pane()), 'saç örgüsü geçerli');
  await K('stitch', 'yo'); await cell(2, 2);
  expect(/Sıra 3: ilmek sayısı \+1/.test(await pane()), 'delik uyarısı');
  await K('stitch', 'k2t'); await cell(3, 2);
  expect(!/Sıra 3: ilmek sayısı/.test(await pane()), 'eksiltme ile dengelendi');
  // jakar rengi: uzun atlama uyarısı
  await K('add-color'); await cell(0, 8); await cell(11, 8);
  expect(/rengi 10 ilmek atlıyor/.test(await pane()), 'uzun atlama uyarısı: ' + (await pane()).slice(0, 300));
  await K('undo'); expect(!/ilmek atlıyor/.test(await pane()), 'geri al');
  // tekrar alanı ve boyut
  await K('tool', 'repeat'); await cell(0, 0); await cell(5, 5);
  expect(/Tekrar: 6 ilmek × 6 sıra/.test(await pane()), 'tekrar alanı');
  const pdf = await download(page, () => K('pdf')); expect(/^%PDF-1\.4/.test(pdf.text) && /%%EOF/.test(pdf.text), 'şema PDF');
  const txt = await download(page, () => K('txt')); expect(/^1\. sıra \(ön yüz, sağdan sola\): 1 ters( \(Ana renk\))?, 10 düz( \(Ana renk\))?, 1 ters/.test(txt.text), 'talimat: ' + txt.text.split('\n')[0]);
  const csv = await download(page, () => K('csv')); expect(csv.text.split('\n')[1].startsWith('12;'), 'CSV');
  await K('close');
  // parça: 2×2 ribanalı beden, desen tekrarı 6 → ilmek sayısı 12'nin katı + 2
  await page.selectOption('#kp-ch', { index: 1 }); await page.selectOption('#kp-rib', 'rib22'); await page.fill('#kp-size', 'M'); await A(page, 'add-kpiece');
  await page.waitForFunction(() => /Başlangıç: \d+ ilmek/.test(document.querySelector('#main').innerText));
  const b = await txBody(page), n = +b.match(/Başlangıç: (\d+) ilmek/)[1];
  expect((n - 2) % 12 === 0 && Math.abs(n - 145.6) <= 6, 'ilmek sayısı tekrara uydu: ' + n);
  expect(/Bedenlere göre/.test(b) && /Başlangıç ilmeği/.test(b), 'beden tablosu');
  await page.waitForTimeout(600); await page.reload(); await A(page, 'open'); await A(page, 'tab', '[data-v="knit"]');
  expect(new RegExp(`Başlangıç: ${n} ilmek`).test(await txBody(page)) && /12 ilmek × 12 sıra · tekrar 6×6/.test(await txBody(page)), 'kaydedildi');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulamada hata yok');
});

await TX('Tekstil malzeme / tüketim: hazır kart (poplin, merinos), numara dönüşümü, kalıptan kumaş metresi, trikodan iplik gramı, bedene göre maliyet föyde', async ({ page }) => {
  await A(page, 'type', '[data-v="mixed"]'); await page.waitForSelector('[data-a="type"][data-v="mixed"].on');
  await page.fill('#np-name', 'Tüketim E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-branch', 'woven'); await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await page.selectOption('#ap-branch', 'knit'); await page.selectOption('#ap-type', 'kazak'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="mats"]');
  await page.selectOption('#nm-preset', 'fabric:0'); await A(page, 'add-preset');
  await page.selectOption('#nm-preset', 'yarn:0'); await A(page, 'add-preset');
  expect(/71,4 tex · 714 dtex · 643 den · Nm 14 · Ne 8,27/.test(await txBody(page)), 'Nm 2/28 dönüşümü');
  for (const [i, v] of [[0, '120'], [1, '900']]) { await page.fill(`[data-f="library.materials.${i}.price"]`, v); await page.locator(`[data-f="library.materials.${i}.price"]`).dispatchEvent('change'); }
  await A(page, 'tab', '[data-v="col"]');
  await A(page, 'link', '[data-i="0"]'); await A(page, 'link', '[data-i="1"]');
  await A(page, 'tab', '[data-v="pat"]'); await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'tab', '[data-v="knit"]'); await page.fill('#ns-name', 'N'); await page.fill('#ns-st', '28'); await page.fill('#ns-row', '38'); await A(page, 'add-swatch');
  await page.fill('#kp-size', 'M'); await A(page, 'add-kpiece');
  await A(page, 'tab', '[data-v="tp"]');
  let b = await txBody(page);
  const m = b.match(/([\d,]+) m kumaş/); expect(m && +m[1].replace(',', '.') > 1 && +m[1].replace(',', '.') < 2.5, 'gömlek kumaş metresi: ' + (m && m[1]));
  expect(/tahmini/.test(b) && /yerleşim verimi %80 varsayıldı/.test(b), 'varsayımlar yazılı');
  await page.selectOption('#fp-sel', { index: 1 }); await page.waitForFunction(() => /Teknik föy · Kazak/.test(document.querySelector('#main').innerText));
  b = await txBody(page);
  expect(/\d+ g \(\d+ m iplik, \d+ ilmek\)/.test(b) && /sıkılık faktörü/.test(b), 'iplik gramı ve uyumsuz numune uyarısı');
});

await TX('Tekstil kesim planı: gömlek kalıbı + poplin, otomatik yerleşim, elle sürükleyince çakışma hatası, geri yerleştirme, kaydet, föyde plan boyundan tüketim, PDF', async ({ page }) => {
  await A(page, 'type', '[data-v="woven"]'); await page.waitForSelector('[data-a="type"][data-v="woven"].on');
  await page.fill('#np-name', 'Kesim E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="mats"]'); await page.selectOption('#nm-preset', 'fabric:0'); await A(page, 'add-preset');
  await page.fill('[data-f="library.materials.0.price"]', '100'); await page.locator('[data-f="library.materials.0.price"]').dispatchEvent('change');
  await A(page, 'tab', '[data-v="col"]'); await A(page, 'link', '[data-i="0"]');
  await A(page, 'tab', '[data-v="pat"]'); await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'marker-open'); await page.waitForSelector('#mkx canvas');
  const K = (k) => page.locator(`#mkx [data-k="${k}"]`).first().click();
  const ev = () => page.evaluate(() => { const e = document.getElementById('mkx').api.evaluate(); return e && { L: e.length, eff: e.efficiency, err: e.issues.filter((x) => x.level === 'hata').map((x) => x.msg), n: e.pieceCount }; });
  await K('auto'); await page.waitForFunction(() => document.getElementById('mkx').api.marker());
  let e = await ev();
  expect(e.err.length === 0 && e.eff > 0.6 && e.L > 1000 && e.L < 1600, `otomatik: boy ${e.L} verim ${e.eff} hata ${e.err}`);
  const pane = await page.locator('#mkx .pane').innerText();
  expect(/Kısıtlar/.test(pane) && /kullanılabilir/.test(pane) && /operatör kontrol/.test(pane), 'kısıtlar ve operatör kontrolü yazılı');
  // ilk parçayı ikinci parçanın üstüne sürükle → çakışma hatası
  const pos = await page.evaluate(() => {
    const api = document.getElementById('mkx').api, e = api.evaluate();
    const bb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { w: Math.max(...xs) - Math.min(...xs), c: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] }; };
    const big = e.polys.map(bb).sort((a, b) => b.w - a.w);
    return [api.toScreen(big[0].c), api.toScreen(big[1].c)];
  });
  await page.mouse.move(pos[0][0], pos[0][1]); await page.mouse.down(); await page.mouse.move((pos[0][0] + pos[1][0]) / 2, (pos[0][1] + pos[1][1]) / 2, { steps: 4 }); await page.mouse.move(pos[1][0], pos[1][1], { steps: 4 }); await page.mouse.up();
  e = await ev(); expect(e.err.some((m) => /üst üste/.test(m)), 'elle sürükleme çakışma hatası: ' + e.err);
  expect(/⛔/.test(await page.locator('#mkx .st').innerText()), 'durum çubuğunda hata');
  await K('auto'); await page.waitForFunction(() => document.getElementById('mkx').api.evaluate().issues.every((x) => x.level !== 'hata'));
  e = await ev(); const L = e.L;
  const dl = await download(page, () => K('pdf'));
  expect(/^kesim-plani-Gomlek-M\.pdf$/.test(dl.name) && dl.text.startsWith('%PDF-') && /1:\d+/.test(dl.text), 'PDF indirildi: ' + dl.name + ' ' + dl.size + ' B');
  await K('save'); await K('close');
  let b = await txBody(page); expect(/✂ Kesim planı: boy [\d,]+ cm · verim %[\d,]+ · açık en/.test(b), 'kalıp kartında plan özeti');
  await A(page, 'tab', '[data-v="tp"]'); b = await txBody(page);
  expect(/kesim planından \(verim %/.test(b), 'föy: tüketim kesim planından');
  const want = ((L / 0.97 + 40) / 1000).toFixed(2).replace('.', ',');
  expect(b.includes(want + ' m kumaş'), `plan boyu + boy çekmesi + pastal başı = ${want} m: ` + (b.match(/[\d,]+ m kumaş/) || [])[0]);
  expect(/en çekmesi %2 planda yok/.test(b), 'en çekmesi uyarısı');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulama temiz');
  // kaydet, sayfayı yenile, aç: plan duruyor
  await page.fill('#rev-note', 'plan'); await A(page, 'commit'); await page.waitForFunction(() => /rev 1/.test(document.querySelector('#main').innerText));
  await page.reload(); await page.waitForSelector('[data-a="open"]'); await A(page, 'open'); await page.waitForSelector('[data-a="add-prod"]');
  await A(page, 'tab', '[data-v="pat"]'); expect(/✂ Kesim planı: boy/.test(await txBody(page)), 'yenileme sonrası plan kayıtlı');
});

await TX('Tekstil triko makinesi: ev tipi şablon doğrulanmamış uyarısı, uyumluluk, operatör programı, delikli kart, V yatak knitout + yapısal benzetim, doğrulama ve değer değişince düşmesi', async ({ page }) => {
  await A(page, 'type', '[data-v="knit"]'); await page.waitForSelector('[data-a="type"][data-v="knit"].on');
  await page.fill('#np-name', 'Makine E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="knit"]');
  await page.fill('#ns-name', 'N'); await page.fill('#ns-st', '28'); await page.fill('#ns-row', '38'); await A(page, 'add-swatch');
  await page.selectOption('#kp-kind', 'kol'); await page.waitForSelector('[data-kp="cuffW"]'); await page.fill('#kp-size', 'M'); await A(page, 'add-kpiece');
  await page.selectOption('#nk-tpl', 'baklava'); await page.fill('#nk-name', 'Baklava'); await A(page, 'add-chart'); await page.waitForSelector('#kcx canvas'); await page.locator('#kcx [data-k="close"]').click();
  await page.selectOption('#nm-mtpl', 'hand-std'); await A(page, 'add-machine');
  let b = await txBody(page); expect(/DOĞRULANMAMIŞ PROFİL/.test(b) && /tahmini değerler/.test(b), 'şablon doğrulanmamış');
  await page.selectOption('#mo-pc', { index: 1 }); await A(page, 'mo-check'); b = await txBody(page);
  expect(/ribana plakası/.test(b), 'tek plaka ribana uyarısı');
  const prog = await download(page, () => A(page, 'mo-prog'));
  expect(/\*\*\* DOĞRULANMAMIŞ/.test(prog.text) && (prog.text.match(/her iki yanda 1 iğne artır/g) || []).length > 5 && /RC \d{3}/.test(prog.text), 'operatör programı');
  await page.selectOption('#mo-ch', { label: 'Baklava' }); await page.selectOption('#mo-pc', ''); const card = await download(page, () => A(page, 'mo-card'));
  expect(/<svg/.test(card.text) && (card.text.match(/<circle/g) || []).length > 20 && /DOĞRULANMAMIŞ/.test(card.text), 'delikli kart');
  expect(/Jakar \/ fair isle/.test(await txBody(page)), 'kart modu yazılı');
  // V yatak: knitout
  await page.selectOption('#nm-mtpl', 'vbed-e7'); await A(page, 'add-machine');
  await page.selectOption('#mo-mc', { index: 1 }); await page.selectOption('#mo-ch', { label: 'Baklava' }); await page.fill('#mo-w', '24'); await page.fill('#mo-h', '24');
  const k = await download(page, () => A(page, 'mo-knitout'));
  expect(k.text.startsWith(';!knitout-2') && /knit [+-] f\d+ 2/.test(k.text), 'knitout iki besleyici');
  b = await txBody(page); expect(/✅ Yapısal benzetim: 24 iğne × 24 sıra/.test(b) && /Makinede denenmeden üretime alma/.test(b), 'benzetim sonucu: ' + (b.match(/Yapısal benzetim[^\n]*/) || [])[0]);
  // ev tipinde knitout yok
  await page.selectOption('#mo-mc', { index: 0 }); await A(page, 'mo-knitout'); await page.waitForFunction(() => /yalnız V yataklı/.test(document.getElementById('toast').innerText));
  // doğrula → hazır; değer değişince düşer
  await page.fill('[data-f="knit.machines.0.brand"]', 'Marka'); await page.fill('[data-f="knit.machines.0.model"]', 'KH-1'); await A(page, 'tab', '[data-v="knit"]');
  await page.fill('#mv-note-0', '28/38 düz numune örüldü, ölçü tuttu'); await A(page, 'mc-verify', '[data-i="0"]');
  b = await txBody(page); expect(/Kullanıcı doğrulaması: \d{4}-\d\d-\d\d · 28\/38/.test(b), 'doğrulandı: ' + (await page.locator('#toast').innerText()) + ' | ' + (b.match(/.*PROFİL.*/g) || []).join(' / '));
  await page.fill('[data-f="knit.machines.0.needles"]', '180'); await A(page, 'tab', '[data-v="knit"]');
  expect(/doğrulamasından sonra makine değerleri değişti/.test(await txBody(page)), 'değer değişince doğrulama düştü');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulamada hata yok');
});

await TX('Tekstil 3B: gömlek kalıbından 3B önizleme (bolluk tablosu, ÖNİZLEME etiketi, WebGL sahne), kazak 3B; kumaş dökümlülük benzetimi DOĞRULANMAMIŞ → ölçüme kalibre → ikinci ölçümle uyumlu', async ({ page }) => {
  await A(page, 'type', '[data-v="mixed"]'); await page.waitForSelector('[data-a="type"][data-v="mixed"].on');
  await page.fill('#np-name', '3B E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-branch', 'woven'); await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="sizes"]'); await A(page, 'add-size-ex');
  await A(page, 'tab', '[data-v="pat"]'); await page.selectOption('#pt-table', { index: 1 }); await page.waitForSelector('#pt-size'); await page.selectOption('#pt-size', 'M');
  await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'fit3d'); await page.waitForSelector('#v3x');
  await page.waitForFunction(() => { const a = document.getElementById('v3x').api; return a.ready || a.error; });
  const api = await page.evaluate(() => { const a = document.getElementById('v3x').api; return { ready: a.ready, meshes: a.meshes, rep: a.report.map((r) => [r.label, Math.round(r.garment), r.bodyM, r.level]) }; });
  expect(api.ready && api.meshes === 2, '3B sahne (vücut + giysi kabuğu): ' + JSON.stringify(api));
  const pane = await page.locator('#v3x .pane').innerText();
  expect(/ÖNİZLEME/.test(await page.locator('#v3x .tag').innerText()) && /önizlemedir/.test(pane) && /kaynak:/.test(pane), 'önizleme etiketi ve ölçü kaynağı');
  const ch = api.rep.find((r) => r[0] === 'Göğüs'); expect(ch && ch[2] > 0 && ch[1] > ch[2] && ch[3] === 'ok', 'göğüs bolluğu uygun: ' + JSON.stringify(ch));
  await page.locator('#v3x [data-k="close"]').click();
  // triko 3B
  await A(page, 'tab', '[data-v="col"]'); await page.selectOption('#ap-branch', 'knit'); await page.selectOption('#ap-type', 'kazak'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="knit"]'); await page.fill('#ns-name', 'N'); await page.fill('#ns-st', '28'); await page.fill('#ns-row', '38'); await A(page, 'add-swatch');
  await page.selectOption('#kp-prod', { index: 0 }); await page.fill('#kp-size', 'M'); await A(page, 'add-kpiece');
  await A(page, 'kfit3d'); await page.waitForSelector('#v3x'); await page.waitForFunction(() => { const a = document.getElementById('v3x').api; return a.ready || a.error; });
  expect(/Göğüs/.test(await page.locator('#v3x .pane').innerText()) && await page.evaluate(() => document.getElementById('v3x').api.ready), 'triko 3B');
  await page.locator('#v3x [data-k="close"]').click();
  // dökümlülük
  await A(page, 'tab', '[data-v="mats"]'); await page.selectOption('#nm-preset', 'fabric:0'); await A(page, 'add-preset');
  await A(page, 'drape-run', '[data-i="0"]'); await page.waitForFunction(() => /Katsayı \d/.test(document.querySelector('#main').innerText), null, { timeout: 90000 });
  let b = await txBody(page); expect(/DOĞRULANMAMIŞ — ölçülmüş dökümlülük/.test(b), 'ölçümsüz: doğrulanmamış');
  await page.fill('[data-f="library.materials.0.props.drapeRef"]', '0,55'); await page.locator('[data-f="library.materials.0.props.drapeRef"]').dispatchEvent('change');
  await page.waitForSelector('[data-a="drape-cal"]:not([disabled])'); await A(page, 'drape-cal', '[data-i="0"]');
  await page.waitForFunction(() => /\(kalibre\)/.test(document.querySelector('#main').innerText), null, { timeout: 240000 });
  b = await txBody(page); expect(/Kalibre edildi: eğilme rijitliği bu ölçümden uyduruldu/.test(b), 'aynı ölçüme kalibre: bağımsız değil');
  const dc = +(b.match(/Katsayı ([\d,]+)/)[1].replace(',', '.')); expect(Math.abs(dc - 0.55) <= 0.03, 'kalibre katsayı ' + dc);
  await page.fill('[data-f="library.materials.0.props.drapeRef2"]', '0,57'); await page.locator('[data-f="library.materials.0.props.drapeRef2"]').dispatchEvent('change');
  await page.waitForFunction(() => /Referans numuneyle uyumlu/.test(document.querySelector('#main').innerText));
  await A(page, 'drape-view', '[data-i="0"]'); await page.waitForSelector('#v3x'); await page.waitForFunction(() => { const a = document.getElementById('v3x').api; return a.ready || a.error; });
  expect(await page.evaluate(() => document.getElementById('v3x').api.ready), 'dökümlü numune 3B');
  await page.locator('#v3x [data-k="close"]').click();
});

await TX('Tekstil üretim föyü: gömlek şablon operasyonları (tahmini), süre düzeltilince tahmini kalkar, eksik girdi uyarısı, maliyet kartı elle hesapla aynı, sipariş ve malzeme ihtiyacı, üretim föyü PDF', async ({ page }) => {
  await A(page, 'type', '[data-v="woven"]'); await page.waitForSelector('[data-a="type"][data-v="woven"].on');
  await page.fill('#np-name', 'Föy E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="mats"]'); await page.selectOption('#nm-preset', 'fabric:0'); await A(page, 'add-preset');
  await page.fill('[data-f="library.materials.0.price"]', '100'); await page.locator('[data-f="library.materials.0.price"]').dispatchEvent('change');
  await A(page, 'tab', '[data-v="col"]'); await A(page, 'link', '[data-i="0"]');
  await A(page, 'tab', '[data-v="pat"]'); await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); await page.locator('#pkx [data-k="close"]').click();
  await A(page, 'tab', '[data-v="tp"]'); await A(page, 'op-tpl');
  let b = await txBody(page); expect((b.match(/tahmini/g) || []).length >= 16 && /Toplam [\d,]+ dk/.test(b), 'şablon 16 operasyon tahmini');
  expect(/Hesaplanmayan kalemler var — eksik: .*dakika ücreti/.test(b), 'eksik girdi uyarısı');
  // ilk operasyon süresini düzelt → tahmini kalkar
  await page.fill('[data-f="collection.products.0.techpack.ops.0.smv"]', '2'); await page.locator('[data-f="collection.products.0.techpack.ops.0.smv"]').dispatchEvent('change');
  await page.waitForFunction(() => !document.querySelector('[data-f="collection.products.0.techpack.ops.0.smv"]').parentElement.innerText.includes('tahmini'));
  const total = +(await txBody(page)).match(/Toplam ([\d,]+) dk/)[1].replace(',', '.');
  for (const [k, v] of [['minuteRate', '3'], ['efficiency', '75'], ['overheadPct', '20'], ['marginPct', '50']]) { await page.fill(`[data-f="collection.products.0.costing.${k}"]`, v); await page.locator(`[data-f="collection.products.0.costing.${k}"]`).dispatchEvent('change'); }
  await page.waitForFunction(() => !/Hesaplanmayan kalemler/.test(document.querySelector('#main').innerText));
  const cells = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#main tr')].filter((r) => r.cells.length === 2).map((r) => [r.cells[0].innerText.split('\n')[0], r.cells[1].innerText])));
  const nv = (s) => +String(s).replace(/\./g, '').replace(',', '.');
  const labour = total * 3 / 0.75; expect(Math.abs(nv(cells['İşçilik']) - labour) < 0.02, `işçilik ${cells['İşçilik']} ≈ ${labour}`);
  const cost = (nv(cells['Malzeme']) + labour) * 1.2; expect(Math.abs(nv(cells['Birim maliyet']) - cost) < 0.05 && Math.abs(nv(cells['Satış fiyatı (KDV hariç)']) - cost * 1.5) < 0.05, 'maliyet zinciri: ' + JSON.stringify(cells));
  // sipariş
  await page.fill('[data-f="collection.products.0.order.M"]', '200'); await page.locator('[data-f="collection.products.0.order.M"]').dispatchEvent('change');
  await page.fill('[data-f="collection.products.0.costing.wastePct"]', '3'); await page.locator('[data-f="collection.products.0.costing.wastePct"]').dispatchEvent('change');
  await page.waitForFunction(() => /200 adet · toplam malzeme/.test(document.querySelector('#main').innerText));
  const pdf = await download(page, () => A(page, 'prod-pdf'));
  expect(pdf.text.startsWith('%PDF-') && /Operasyon listesi/.test(pdf.text) && /tahmini/.test(pdf.text), 'üretim föyü PDF ' + pdf.size + ' B');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0 && /Operasyon süreleri şablondan/.test(await txBody(page)), 'doğrulama: tahmini süre uyarısı, hata yok');
});

await TX('Tekstil DXF (AAMA): gömlek kalıbı DXF dışa → yeni ürüne içe aktar; 7 parça, alanlar aynı, ölçü / pay korunur; bozuk DXF açık hata', async ({ page }) => {
  await A(page, 'type', '[data-v="woven"]'); await page.waitForSelector('[data-a="type"][data-v="woven"].on');
  await page.fill('#np-name', 'DXF E2E'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod'); await page.fill('#ap-name', 'Kopya'); await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
  await A(page, 'tab', '[data-v="pat"]'); await page.selectOption('#pt-prod', { index: 0 }); await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); await page.locator('#pkx [data-k="close"]').click();
  const dxf = await download(page, () => A(page, 'dxf-out'));
  expect(/AC1009/.test(dxf.text) && (dxf.text.match(/\n0\nBLOCK\n/g) || []).length === 7 && /\.dxf$/.test(dxf.name), 'DXF indirildi: ' + dxf.name);
  const fsx = await import('node:fs'), pth = '/tmp/e2e-kalip.dxf'; fsx.writeFileSync(pth, dxf.text);
  await page.selectOption('#pt-prod', { index: 1 }); await page.fill('#pt-size-free', 'L');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), A(page, 'dxf-in')]); await fc.setFiles(pth);
  await page.waitForFunction(() => /7 parça \(mm\)/.test(document.getElementById('toast').innerText));
  const b = await txBody(page); expect((b.match(/Beden L/g) || []).length >= 1, 'içe aktarılan grup (L)');
  await A(page, 'tab', '[data-v="val"]'); expect(await page.locator('.issue.hata').count() === 0, 'doğrulama temiz');
  fsx.writeFileSync('/tmp/e2e-bozuk.dxf', 'bozuk\ndosya\n');
  await A(page, 'tab', '[data-v="pat"]'); const [fc2] = await Promise.all([page.waitForEvent('filechooser'), A(page, 'dxf-in')]); await fc2.setFiles('/tmp/e2e-bozuk.dxf');
  await page.waitForFunction(() => /⚠ DXF bozuk/.test(document.getElementById('toast').innerText));
});

for (const [dev, view] of [['telefon', null], ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, dpr: 2 }], ['masaüstü', { viewport: { width: 1366, height: 900 } }]]) {
  await TX(`Tekstil temel akış (${dev}): karma proje, her sekme taşmasız açılır, çizim / kalıp / desen editörleri açılıp kapanır, föy PDF iner`, async ({ page }) => {
    await A(page, 'type', '[data-v="mixed"]'); await page.waitForSelector('[data-a="type"][data-v="mixed"].on');
    await page.fill('#np-name', 'Cihaz ' + dev); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
    await page.selectOption('#ap-branch', 'woven'); await page.selectOption('#ap-type', 'gomlek'); await A(page, 'add-prod');
    const over = () => page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
    for (const tab of ['col', 'draw', 'pat', 'knit', 'colors', 'sizes', 'mats', 'tp', 'val', 'revs', 'tools']) { await A(page, 'tab', `[data-v="${tab}"]`); await page.waitForSelector(`[data-a="tab"][data-v="${tab}"].on`); const o = await over(); expect(o <= 1, `${tab} sekmesi yatay taşma ${o} px`); }
    await A(page, 'tab', '[data-v="draw"]'); await A(page, 'add-sketch'); await page.waitForSelector('#skx canvas, #sk canvas, canvas'); await page.locator('[data-k="close"]').first().click();
    await A(page, 'tab', '[data-v="pat"]'); await page.fill('#pt-size-free', 'M'); await A(page, 'add-pattern'); await page.waitForSelector('#pkx canvas'); expect((await over()) <= 1, 'kalıp editörü taşmasız'); await page.locator('#pkx [data-k="close"]').click();
    await A(page, 'tab', '[data-v="knit"]'); await page.selectOption('#nk-tpl', 'sac22'); await A(page, 'add-chart'); await page.waitForSelector('#kcx canvas'); await page.locator('#kcx [data-k="close"]').click();
    await A(page, 'tab', '[data-v="tp"]'); const pdf = await download(page, () => A(page, 'prod-pdf')); expect(pdf.text.startsWith('%PDF-'), 'föy PDF');
  }, view || undefined);
}

await TX('Tekstil ↔ Makine ayrılığı: tekstil kaydı makine projelerine yazmaz; makine projeleri tekstil listesinde görünmez', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('cizim:projects', JSON.stringify({ mak: { data: '{}', at: 1 } })));
  await A(page, 'type', '[data-v="woven"]'); await page.waitForSelector('[data-a="type"][data-v="woven"].on'); await page.fill('#np-name', 'Ayrı'); await A(page, 'create'); await page.waitForSelector('[data-a="add-prod"]');
  await A(page, 'add-prod'); await page.fill('#rev-note', 'x'); await A(page, 'commit'); await A(page, 'home');
  const st = await page.evaluate(() => ({ p: localStorage.getItem('cizim:projects'), keys: Object.keys(localStorage) }));
  expect(st.p === JSON.stringify({ mak: { data: '{}', at: 1 } }), 'makine projeleri değişmedi');
  expect(!st.keys.some((k) => /tx|tekstil/i.test(k) && k !== 'cizim:workspace'), 'tekstil localStorage kullanmıyor: ' + st.keys);
  expect(!/mak\b/.test(await txBody(page)), 'makine projesi listede yok');
}, { viewport: { width: 1366, height: 900 } });

await browser.close(); srv.close();
const sum = R.summary();
sum.perf = perf; sum.env = { node: process.version, chromium: 'Playwright Chromium / Chrome', webgl: 'SwiftShader (yazılımsal)', devices: 'emülasyon (gerçek cihaz değil)', libs: process.env.E2E_LIBS ? 'yerel kopya (E2E_LIBS)' : 'unpkg (internet)', at: new Date().toISOString() };
sum.ui = UI_PATH ? 'yeni' : 'eski';
fs.writeFileSync(path.join(OUT, UI_PATH ? 'e2e-yeni.json' : 'e2e.json'), JSON.stringify(sum, null, 1));
for (const f of fs.readdirSync(OUT)) if (f.startsWith('tmp_')) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
console.log('\nÖzet:', JSON.stringify(sum.counts));
for (const [n, v, u] of perf) console.log('  ⏱ ' + n + ': ' + v + ' ' + u);
process.exit(sum.counts['başarısız'] ? 1 : 0);
