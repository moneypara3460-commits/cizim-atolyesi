// OpenCV WASM kalibrasyon işçisi, güvenlik politikası (CSP) GERÇEKTEN uygulanırken: node tests/e2e/kalibrasyon-csp.mjs
//
// Neden ayrı sunucu: bir işçi (Worker) betiği sayfanın <meta> politikasını DEVRALMAZ; işçiye kendi yanıtının
// Content-Security-Policy başlığı uygulanır. Ortak test sunucusu başlık göndermediği için işçi orada politikasız
// çalışır ve CSP sınanmış olmaz. Bu test hem sayfaya hem işçi betiğine hem opencv.js'e uygulamanın politikasını
// (script-src 'self' 'wasm-unsafe-eval', 'unsafe-eval' yok) HTTP başlığıyla verir.
//
// Sınanan:
//  1. Politika gerçekten uygulanıyor: işçi içinde new Function engelli.
//  2. opencv.js + .wasm işçide yüklenir (importScripts + WebAssembly derleme), ihlal yok.
//  3. Altın gözlemlerle kalibrasyon Python sonucuyla aynı karar ve K'yı verir.
//  4. Tam çözünürlüklü (1280×960) tahta görüntüsünde tespit çalışır.
//  5. Karşı deneme: 'wasm-unsafe-eval' kaldırılınca yükleme başarısız olur (testin CSP'yi gerçekten uyguladığının kanıtı).
//  6. Bellek: 12 MP (4000×3000) RGBA kare kare 20 tespit sonrası WASM yığını üst sınırı ölçülür.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { launch, createRunner, expect, ROOT } from './lib.mjs';

const POL = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'";
const POL_WASMSIZ = "default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'";
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm' };

const SAYFA = `<!doctype html><meta charset="utf-8"><title>kalibrasyon csp</title><script src="/__kal.js"></script>`;
// Sayfa betiği: işçiyi kurar, mesajlaşma yardımcısını window'a koyar, ihlalleri toplar.
const BETIK = `window.__cspv = [];
document.addEventListener('securitypolicyviolation', (e) => window.__cspv.push(e.violatedDirective + ' ' + (e.blockedURI || '')));
const w = new Worker('/scan/kalibrasyon-worker.js'); let n = 0; const bek = new Map();
w.onmessage = (e) => { const f = bek.get(e.data.id); if (f) { bek.delete(e.data.id); f(e.data); } };
w.onerror = (e) => { for (const f of bek.values()) f({ ok: false, err: 'işçi hatası: ' + (e.message || '') }); bek.clear(); };
window.__kal = (op, args, tr) => new Promise((res) => { const id = ++n; bek.set(id, res); w.postMessage({ id, op, args }, tr || []); });
window.__evalIsci = () => new Promise((res) => { const d = new Worker('/__eval_isci.js'); d.onmessage = (e) => res(e.data); d.onerror = () => res('hata'); });`;
const EVAL_ISCI = "try { postMessage(new Function('return 7')() === 7 ? 'izinli' : '?'); } catch (e) { postMessage('engelli'); }";

function sunucu(pol) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const h = { 'Cache-Control': 'no-store', 'Content-Security-Policy': pol };
    if (u.pathname === '/favicon.ico') { res.writeHead(204, h); return res.end(); }
    if (u.pathname === '/') { res.writeHead(200, { ...h, 'Content-Type': MIME['.html'] }); return res.end(SAYFA); }
    if (u.pathname === '/__kal.js') { res.writeHead(200, { ...h, 'Content-Type': MIME['.js'] }); return res.end(BETIK); }
    if (u.pathname === '/__eval_isci.js') { res.writeHead(200, { ...h, 'Content-Type': MIME['.js'] }); return res.end(EVAL_ISCI); }
    const p = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('yok'); }
    res.writeHead(200, { ...h, 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, url: 'http://127.0.0.1:' + srv.address().port + '/' })));
}

const R = createRunner('e2e-kalibrasyon-csp');
const HAS = fs.existsSync(path.join(ROOT, 'vendor/opencv/opencv_js.wasm'));
const browser = HAS ? await launch() : null;
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/kalibrasyon-altin.json'), 'utf8'));
const META = { device: 'synthetic', lens: 'main', focus: 'fixed' };
const obsOf = (c) => c.observations.map((o) => ({ corners: o.corners.flat(), ids: o.ids }));

// Python'un çizdiği 1. perspektif görüntü (fixture: 8 bit gri, zlib, base64)
async function goruntu0() {
  const zlib = await import('node:zlib');
  return { b64: zlib.inflateSync(Buffer.from(A.render.imagesZlibB64[0], 'base64')).toString('base64'), w: A.imageSize[0], h: A.imageSize[1] };
}

async function sayfaAc(pol) {
  const { srv, url } = await sunucu(pol);
  const ctx = await browser.newContext({ bypassCSP: false });   // lib.mjs varsayılanı bypassCSP: true; burada kapalı
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(url);
  return { page, errors, kapat: async () => { await ctx.close(); srv.close(); } };
}

const skip = HAS ? undefined : 'vendor/opencv yok (tools/opencv-wasm/README.md ile derleyin)';

await R.test('CSP (başlıkla) işçide uygulanıyor: new Function engelli', async () => {
  const s = await sayfaAc(POL);
  try { const v = await s.page.evaluate(() => window.__evalIsci()); expect(v === 'engelli', 'işçide eval: ' + v); } finally { await s.kapat(); }
}, { area: 'CSP', skip });

await R.test("CSP altında opencv.js + wasm işçide yüklenir, altın gözlemlerle kalibrasyon Python ile aynı, görüntüde tespit çalışır, ihlal yok", async () => {
  const s = await sayfaAc(POL);
  try {
    const h = await s.page.evaluate(() => window.__kal('hazir'));
    expect(h.ok && h.res.build === '4.14.0', 'yükleme: ' + JSON.stringify(h));
    for (const name of ['gurultu_0_3_20', 'kotu_kosullu_11_1']) {
      const c = A.cases.find((x) => x.name === name);
      const r = await s.page.evaluate((a) => window.__kal('kalibre', a), { board: A.board, observations: obsOf(c), size: A.imageSize, meta: META });
      expect(r.ok, name + ': ' + r.err);
      expect(r.res.screeningPassed === c.python.screeningPassed, name + ' eleme');
      expect(JSON.stringify(r.res.screeningReasons) === JSON.stringify(c.python.screeningReasons), name + ' gerekçe');
      expect(Math.abs(r.res.cameraMatrix[0][0] - c.python.cameraMatrix[0][0]) < Math.max(0.05 * c.python.intrinsicsStd.fx, 1e-3), name + ' fx ' + r.res.cameraMatrix[0][0]);
    }
    // Tam çözünürlüklü görüntüde tespit: Python'un çizdiği 1. perspektif görüntü işçiye gönderilir;
    // köşe kimlikleri ve konumları Python'un bulduğuyla aynı olmalı.
    const g = await goruntu0();
    const d = await s.page.evaluate(async ([b64, w, h, board]) => {
      const bin = atob(b64), data = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
      return window.__kal('tespit', { board, img: { data, width: w, height: h, channels: 1 } }, [data.buffer]);
    }, [g.b64, g.w, g.h, A.board]);
    expect(d.ok && d.res, 'tespit: ' + JSON.stringify(d).slice(0, 200));
    const py = A.render.detections[0];
    expect(JSON.stringify(d.res.ids) === JSON.stringify(py.ids), 'kimlikler');
    const maxD = Math.max(...py.ids.map((_, k) => Math.hypot(d.res.corners[2 * k] - py.corners[k][0], d.res.corners[2 * k + 1] - py.corners[k][1])));
    expect(maxD <= 1e-3, 'köşe farkı ' + maxD);
    const bos = await s.page.evaluate((board) => { const w = 1280, h = 960, data = new Uint8Array(w * h).fill(255); return window.__kal('tespit', { board, img: { data, width: w, height: h, channels: 1 } }); }, A.board);
    expect(bos.ok && bos.res === null, 'boş görüntü: ' + JSON.stringify(bos).slice(0, 200));
    const v = await s.page.evaluate(() => window.__cspv);
    expect(!v.length, 'politika ihlali: ' + v.join(' | '));
    expect(!s.errors.length, 'sayfa hatası: ' + s.errors.slice(0, 3).join(' | '));
  } finally { await s.kapat(); }
}, { area: 'CSP', skip });

await R.test("karşı deneme: 'wasm-unsafe-eval' yokken WASM derlenemez (politika gerçekten uygulanıyor)", async () => {
  const s = await sayfaAc(POL_WASMSIZ);
  try {
    const h = await Promise.race([s.page.evaluate(() => window.__kal('hazir')), new Promise((r) => setTimeout(() => r({ ok: false, err: 'zaman aşımı (yüklenemedi)' }), 20000))]);
    expect(!h.ok, 'wasm-unsafe-eval olmadan yüklenmemeliydi: ' + JSON.stringify(h));
    expect(/WebAssembly|wasm|Content Security|CompileError|zaman aşımı/i.test(h.err || ''), 'hata CSP kaynaklı olmalı: ' + h.err);
    console.log('      beklenen hata: ' + String(h.err).slice(0, 160));
  } finally { await s.kapat(); }
}, { area: 'CSP', skip });

await R.test('bellek: 12 MP (4000×3000) RGBA kare kare 20 tespit — WASM yığını tepe değeri', async () => {
  const s = await sayfaAc(POL);
  try {
    // Gerçekçi iş yükü: Python'un 1. görüntüsü (1280×960 gri) en yakın komşu ile 4000×3000 RGBA'ya büyütülür;
    // her kare yeni tampondur ve işçiye devredilir (kopya yok). Kalibrasyon kipinde küçültme yapılmaz.
    const g = await goruntu0();
    const r = await s.page.evaluate(async ([b64, gw, gh, b]) => {
      const bin = atob(b64), g = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) g[i] = bin.charCodeAt(i);
      const W = 4000, H = 3000, xs = new Int32Array(W); for (let x = 0; x < W; x++) xs[x] = Math.min(gw - 1, Math.floor(x * gw / W));
      const h0 = (await window.__kal('hazir')).res.heap; let tepe = h0, bulunan = 0; const t0 = performance.now();
      for (let i = 0; i < 20; i++) {
        const d = new Uint8Array(W * H * 4);
        for (let y = 0; y < H; y++) { const sy = Math.min(gh - 1, Math.floor(y * gh / H)) * gw, o = y * W * 4; for (let x = 0; x < W; x++) { const v = g[sy + xs[x]]; d[o + 4 * x] = d[o + 4 * x + 1] = d[o + 4 * x + 2] = v; d[o + 4 * x + 3] = 255; } }
        const r = await window.__kal('tespit', { board: b, img: { data: d, width: W, height: H, channels: 4 } }, [d.buffer]);
        if (!r.ok) return { err: r.err };
        if (r.res && r.res.ids.length >= 12) bulunan++;
        tepe = Math.max(tepe, (await window.__kal('bellek')).res.heap);
      }
      return { h0, tepe, bulunan, msKare: (performance.now() - t0) / 20 };
    }, [g.b64, g.w, g.h, A.board]);
    expect(!r.err, r.err);
    console.log(`      ${r.bulunan}/20 karede tahta; yığın: başlangıç ${(r.h0 / 2 ** 20).toFixed(0)} MB, tepe ${(r.tepe / 2 ** 20).toFixed(0)} MB; kare başına ${r.msKare.toFixed(0)} ms`);
    expect(r.bulunan === 20, '12 MP karede tahta bulunamadı: ' + r.bulunan);
    expect(r.tepe <= 256 * 2 ** 20, 'tepe yığın 256 MB üstünde: ' + r.tepe);
  } finally { await s.kapat(); }
}, { area: 'Bellek', skip });

if (browser) await browser.close();
const sum = R.summary();
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', 'e2e-kalibrasyon-csp.json'), JSON.stringify(sum, null, 2));
console.log('\nÖzet:', JSON.stringify(sum.counts));
process.exit(sum.counts['başarısız'] ? 1 : 0);
