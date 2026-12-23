import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Üretici (tools/) ve kaynak belgeler (docs/) yalnız kaynak ağaçta var; derlenmiş kopyada (dist/) bu testler atlanır.
const URETICI = new URL('../tools/kilavuz.mjs', import.meta.url);
const kaynakAgac = fs.existsSync(URETICI);
const { uret, uretEn, mdHtml, kimlik } = kaynakAgac ? await import(URETICI.href) : {};
const t = kaynakAgac ? test : test.skip;

t('kilavuz/index.html, docs kaynaklarından üretilenle aynı (güncel)', () => {
  const dosya = fs.readFileSync(new URL('../kilavuz/index.html', import.meta.url), 'utf8');
  assert.equal(dosya, uret(), 'docs/KISAYOLLAR.md ya da docs/KILAVUZ-GIRIS.md değişmiş: node tools/kilavuz.mjs');
});

t('kilavuz/en.html güncel; Türkçe kılavuzla aynı bölümler, yalnız sesli komut örnekleri Türkçe', () => {
  assert.equal(fs.readFileSync(new URL('../kilavuz/en.html', import.meta.url), 'utf8'), uretEn(), 'node tools/kilavuz.mjs');
  const say = (h) => (h.match(/<h2 /g) || []).length; assert.equal(say(uretEn()), say(uret()));
  const metin = uretEn().replace(/<!--[\s\S]*?-->/g, '').replace(/&quot;[^&]*&quot;/g, '').replace(/Çizim Atölyesi/g, ''); assert.ok(!/[ğışĞİŞçöüÇÖÜ]/.test(metin), metin.match(/.{30}[ğışĞİŞçöüÇÖÜ].{30}/)?.[0]);
});

t('kılavuz bölümleri ve menü bağlantılarının hedefleri var', () => {
  const html = uret();
  for (const id of ['telefonda-nasil-komut-verilir', 'sesli-komut-makine-bolumu', '4-tekstil-ve-moda', '5-ayakkabi-modelhanesi']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.equal(kimlik('5. Ayakkabı Modelhanesi'), '5-ayakkabi-modelhanesi');
  for (const f of ['tekstil.html', 'ayakkabi.html']) {
    const s = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    const m = /href="\.\/kilavuz\/index\.html#([^"]+)"/.exec(s);
    assert.ok(m && html.includes(`id="${m[1]}"`), f + ' kılavuz bağlantısı');
  }
});

t('markdown çevirici HTML kaçışı yapar, tablo ve kod üretir', () => {
  const h = mdHtml('| A | B |\n|---|---|\n| `x<y` | **k** \\| t |\n\n<script>x</script>');
  assert.ok(h.includes('<code>x&lt;y</code>'));
  assert.ok(h.includes('<b>k</b> | t'));
  assert.ok(!h.includes('<script>'));
});
