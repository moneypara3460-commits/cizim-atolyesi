// Çalıştır: node tests/seo.test.mjs
// Tanıtım sitesi arama motoru bilgileri: başlık, açıklama, kanonik adres, site haritası.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const oku = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const KOK = 'https://moneypara3460-commits.github.io/cizim-atolyesi/tanitim/';

t('tanıtım: anlamlı başlık, 70–160 karakter açıklama, kanonik adres, Open Graph, geçerli JSON-LD', () => {
  const h = oku('tanitim/index.html');
  const title = /<title>([^<]+)<\/title>/.exec(h)[1];
  assert.ok(/Çizim Atölyesi/.test(title) && /CAD/.test(title) && title.length <= 80, title);
  const d = /<meta name="description" content="([^"]+)">/.exec(h)[1];
  assert.ok(d.length >= 70 && d.length <= 160, d.length + ' karakter');
  assert.ok(h.includes(`<link rel="canonical" href="${KOK}">`));
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'og:locale']) assert.ok(h.includes(`property="${k}"`), k);
  const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1]);
  assert.equal(ld['@type'], 'SoftwareApplication');
  assert.ok(!('aggregateRating' in ld) && !('offers' in ld), 'uydurma puan / fiyat yok');
  const img = ld.image.replace(KOK, 'tanitim/');
  assert.ok(fs.existsSync(new URL('../' + img, import.meta.url)), 'görsel var: ' + img);
});
t('gizlilik ve hesap silme: açıklama ve kanonik adres', () => {
  for (const f of ['gizlilik.html', 'hesap-silme.html']) {
    const h = oku('tanitim/' + f);
    assert.ok(/<meta name="description" content="[^"]{40,}">/.test(h), f);
    assert.ok(h.includes(`<link rel="canonical" href="${KOK}${f}">`), f);
  }
});
t('site haritası: geçerli, tüm adresler var olan sayfalar, yayın akışı kök adrese kopyalar', () => {
  const x = oku('tanitim/sitemap.xml');
  assert.ok(x.startsWith('<?xml') && x.includes('http://www.sitemaps.org/schemas/sitemap/0.9'));
  const locs = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 3);
  for (const l of locs) {
    assert.ok(l.startsWith(KOK), l);
    const f = 'tanitim/' + (l.slice(KOK.length) || 'index.html');
    assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), f);
  }
  // yayın derlemesinde (dist) .github klasörü yok; kaynakta denetlenir
  if (fs.existsSync(new URL('../.github/workflows/site.yml', import.meta.url))) assert.ok(/cp tanitim\/sitemap\.xml _site\/sitemap\.xml/.test(oku('.github/workflows/site.yml')));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); }
}
process.exit(fail ? 1 : 0);
