// Kontrollü saldırı senaryoları (tarayıcıda, güvenlik politikası UYGULANIRKEN): node tests/e2e/saldiri.mjs
// XSS: proje adı, parça adları, kayıtlı proje listesi, 2B katman / yazı, arama kutuları, tekstil ve ayakkabı JSON içe aktarma
// zararlı HTML ile doldurulur; bütün sekmeler açılır. Zararlı biçimlendirme DOM'a eleman / öznitelik olarak girerse
// ([data-xss]) ya da satır içi betik denemesi politikaya takılırsa açık sayılır.
// Prototype pollution: proje dosyasındaki "__proto__" / "constructor.prototype" anahtarları genel nesneleri kirletmemeli.
// Gerçek kullanıcı verisi yok: her şey boş, geçici tarayıcı bağlamında.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer, launch, createRunner, expect, ROOT } from './lib.mjs';
import { createProject as txYeni } from '../../tx/model.js';
import { createProject as aykYeni } from '../../ayk/model.js';

const R = createRunner('e2e-saldiri');
const { srv, url } = await startServer();
const browser = await launch();
// öznitelikten kaçış, etiket ekleme, svg ve satır içi olay — hepsi işaretli: [data-xss]
const P = `Zarar"' data-xss="oz" x="<img data-xss="img" src="x" onerror="window.__xss=1"><svg data-xss="svg" onload="window.__xss=2"></svg>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saldiri-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));

async function sayfa(file) {
  const ctx = await browser.newContext({ bypassCSP: false, viewport: { width: 1280, height: 860 } });
  await ctx.route('https://unpkg.com/**', (r) => r.abort());
  await ctx.addInitScript(() => {
    try { localStorage.setItem('cizim:guideSeen', '1'); if (!localStorage.getItem('cizim:workspace')) localStorage.setItem('cizim:workspace', 'makine'); } catch (e) { /* */ }
    window.__ihlal = [];
    document.addEventListener('securitypolicyviolation', (e) => { if (/script-src/.test(e.violatedDirective)) window.__ihlal.push(e.violatedDirective + ' ' + (e.sample || '')); });
  });
  const page = await ctx.newPage();
  page.on('dialog', (d) => { page.__dialog = d.message(); d.dismiss().catch(() => {}); });
  await page.goto(url + file);
  return { ctx, page };
}
// açık: zararlı biçimlendirme eleman/öznitelik olarak işlendi, satır içi betik denendi, betik çalıştı ya da nesneler kirlendi
async function denetle(page, yer) {
  const r = await page.evaluate(() => ({
    eleman: [...document.querySelectorAll('[data-xss]')].map((e) => e.tagName + '@' + (e.closest('[id]') || {}).id).slice(0, 5),
    ihlal: (window.__ihlal || []).slice(0, 3), calisti: window.__xss || 0,
    kirli: ({}).kirli !== undefined || Object.prototype.kirli !== undefined || Array.prototype.kirli !== undefined,
  }));
  expect(!r.eleman.length && !r.ihlal.length && !r.calisti && !r.kirli && !page.__dialog, `${yer}: ${JSON.stringify(r)} ${page.__dialog || ''}`);
}
const bekle = async (page, fn, ms = 60000) => { const t0 = Date.now(); for (;;) { if (await page.evaluate(fn).catch(() => false)) return; if (Date.now() - t0 > ms) throw new Error('zaman aşımı'); await page.waitForTimeout(200); } };

await R.test('dedektör çalışıyor: zararlı metin HTML olarak eklenince açık yakalanır', async () => {
  const { ctx, page } = await sayfa('kilavuz/index.html');
  try {
    await page.evaluate((P) => document.body.insertAdjacentHTML('beforeend', '<p>' + P + '</p>'), P);
    await page.waitForTimeout(200);
    let yakalandi = false; try { await denetle(page, 'deneme'); } catch (e) { yakalandi = /data-xss|script-src/.test(e.message); }
    expect(yakalandi, 'dedektör açığı yakalamadı');
  } finally { await ctx.close(); }
});

for (const file of ['yeni/index.html', 'klasik.html']) {
  await R.test(`[${file}] XSS + prototype pollution: zararlı adlı proje bütün sekmelerde, proje listesinde ve aramalarda güvenli`, async () => {
    const { ctx, page } = await sayfa(file);
    try {
      await bekle(page, () => !!(window.__app && document.querySelector('#view canvas')));
      // gerçek bir örnek projeyi yükle, sonra kaydındaki bütün adları zararlı metinle değiştir, "__proto__" anahtarları ekle
      await page.evaluate(() => document.querySelector('[data-act="guide"]').click());
      await page.waitForSelector('[data-ex="kutu"]', { state: 'attached' });
      await page.evaluate(() => document.querySelector('[data-ex="kutu"]').click());
      await page.evaluate(() => { const b = document.querySelector('[data-os="ac"]'); if (b) b.click(); });
      await bekle(page, () => { try { return JSON.parse(JSON.parse(localStorage.getItem('cizim:auto')).snap).parts.length >= 2; } catch (e) { return false; } });
      await page.evaluate((P) => {
        const a = JSON.parse(localStorage.getItem('cizim:auto')), s = JSON.parse(a.snap);
        s.parts.forEach((q, i) => { q.name = P + i; });
        let snap = JSON.stringify(s);
        snap = snap.replace('{"parts":[{', '{"__proto__":{"kirli":1},"constructor":{"prototype":{"kirli":1}},"parts":[{"__proto__":{"kirli":1},');
        localStorage.setItem('cizim:auto', JSON.stringify({ snap, projName: P }));
        localStorage.setItem('cizim:projects', JSON.stringify({ [P]: { data: JSON.stringify({ parts: [{ id: 1, type: 'box', name: P, w: 10, h: 10, d: 10 }], sel: 1, nextId: 2 }), at: 1 } }));
        localStorage.setItem('cizim:2d', JSON.stringify({ ents: [{ t: 'line', a: [0, 0], b: [50, 0], layer: P }, { t: 'text', p: [0, 10], h: 5, s: P }], layers: [{ name: P, aci: 7, lt: 'CONTINUOUS' }, { name: '0', aci: 7, lt: 'CONTINUOUS' }], cur: P }));
      }, P);
      await page.reload();
      await bekle(page, () => !!(window.__app && document.querySelector('#view canvas')) && document.querySelectorAll('#parts .chip, #chips .chip').length >= 2);
      await denetle(page, 'açılış');
      // olumlu kontrol: zararlı adlar ekranda düz yazı olarak görünüyor (test boşa geçmiyor)
      expect(await page.evaluate(() => document.body.innerText.includes('Zarar"\' data-xss=')), 'zararlı ad ekranda yazı olarak görünmeli');
      const sekmeler = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-act^="tab-"]')].map((b) => b.dataset.act))]);
      expect(sekmeler.length >= 20, 'sekme sayısı ' + sekmeler.length);
      for (const s of sekmeler) {
        if (s === 'tab-meka') continue;   // Mekatronik kendi büyük modülünü yükler; parça adı göstermez
        await page.evaluate((s) => { const b = document.querySelector(`[data-act="${s}"]`); if (b) b.click(); }, s);
        await page.waitForTimeout(250);
        await denetle(page, s);
      }
      await page.evaluate(() => document.querySelector('[data-act="projects"]').click());
      await page.waitForTimeout(400); await denetle(page, 'proje listesi');
      await page.keyboard.press('Escape');
      if (file.startsWith('yeni')) {
        await page.evaluate(() => window.__shell.openPalette());
        await page.fill('#pal-q', P); await page.waitForTimeout(300); await denetle(page, 'komut arama');
        await page.keyboard.press('Escape');
      }
      await page.evaluate(() => document.querySelector('[data-act="yardim"]').click());
      await page.waitForSelector('#yardim input'); await page.fill('#yardim input', P); await page.waitForTimeout(300);
      await denetle(page, 'nasıl yaparım araması');
      await page.evaluate(() => document.getElementById('yardim').remove());
      await page.evaluate(() => document.querySelector('[data-act="cad2d"]').click());
      await page.waitForTimeout(800);
      await page.evaluate(() => { const b = document.querySelector('[data-a="tab-layer"]'); if (b) b.click(); });
      await page.waitForTimeout(300); await denetle(page, '2B çizim katmanları');
    } finally { await ctx.close(); }
  });
}

await R.test('[tekstil.html] XSS: zararlı adlı tekstil projesi içe aktarılınca listede ve projede güvenli; "__proto__" reddedilir', async () => {
  const p = txYeni({ name: P, type: 'woven', season: P, brand: P });
  const f1 = path.join(dir, 'tekstil.json'); fs.writeFileSync(f1, JSON.stringify(p));
  const f2 = path.join(dir, 'tekstil-zehir.json'); fs.writeFileSync(f2, JSON.stringify(p).replace('{"kind"', '{"__proto__":{"kirli":1},"kind"'));
  const { ctx, page } = await sayfa('tekstil.html');
  try {
    await page.waitForSelector('[data-a="import"]');
    for (const f of [f1, f2]) {
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a="import"]')]);
      await fc.setFiles(f); await page.waitForTimeout(800);
      await denetle(page, 'tekstil liste ' + path.basename(f));
      if (f === f2) expect(await page.evaluate(() => document.body.innerText.includes('geçersiz alan adı')), 'zehirli dosya reddedildiğini söylemeli');
    }
    expect(await page.evaluate(() => document.body.innerText.includes('Zarar"\' data-xss=')), 'zararlı ad listede yazı olarak görünmeli');
    const ac = await page.$('[data-open], [data-a="open"]');
    if (ac) { await ac.click(); await page.waitForTimeout(800); await denetle(page, 'tekstil proje'); }
  } finally { await ctx.close(); }
});

await R.test('[ayakkabi.html] XSS: zararlı adlı ayakkabı projesi içe aktarılınca güvenli; "__proto__" reddedilir', async () => {
  const p = aykYeni({ name: P, brand: P, modelCode: P, customer: P }, 1);
  const f1 = path.join(dir, 'ayk.json'); fs.writeFileSync(f1, JSON.stringify(p));
  const f2 = path.join(dir, 'ayk-zehir.json'); fs.writeFileSync(f2, JSON.stringify(p).replace('{"kind"', '{"__proto__":{"kirli":1},"kind"'));
  const { ctx, page } = await sayfa('ayakkabi.html?liste=1');
  try {
    await page.waitForSelector('[data-file="import"]', { state: 'attached' });
    await page.setInputFiles('[data-file="import"]', f2); await page.waitForTimeout(800);
    await denetle(page, 'ayakkabı zehirli dosya');
    expect(await page.evaluate(() => document.body.innerText.includes('geçersiz alan adı')), 'zehirli dosya reddedildiğini söylemeli');
    await page.setInputFiles('[data-file="import"]', f1); await page.waitForTimeout(1200);
    await denetle(page, 'ayakkabı proje');
    await page.goto(url + 'ayakkabi.html?liste=1'); await page.waitForTimeout(1000);
    await denetle(page, 'ayakkabı liste');
  } finally { await ctx.close(); }
});

await browser.close(); srv.close();
const sum = R.summary();
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', 'e2e-saldiri.json'), JSON.stringify(sum, null, 2));
console.log('\nÖzet:', JSON.stringify(sum.counts));
process.exit(sum.counts['başarısız'] ? 1 : 0);
