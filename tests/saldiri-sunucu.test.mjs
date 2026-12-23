// Çalıştır: node tests/saldiri-sunucu.test.mjs
// Kontrollü saldırı senaryoları — sunucu fonksiyonları (supabase/functions), kaynak denetimi:
//   kimliksiz çağrı, sınırsız gövde (bellek tüketimi), bütçeyi atlayan yapay zekâ çağrısı, istemciye sızan sunucu anahtarı.
// Fonksiyonlar Deno'da çalışır; burada kuralları kaynak üzerinde sabitler (yeni fonksiyon eklenince de geçerli).
// Veritabanı tarafı: tests/vt-saldiri.test.mjs (gerçek yerel PostgreSQL'de yarış ve yetki denemeleri).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsonOku } from '../supabase/functions/_shared/istek.ts';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = [path.resolve(BURASI, '..'), path.resolve(BURASI, '../..')].find((k) => fs.existsSync(path.join(k, 'supabase', 'functions')) && fs.existsSync(path.join(k, 'hesap')));
const FN = path.join(ROOT, 'supabase', 'functions');
const fonks = fs.readdirSync(FN).filter((f) => fs.existsSync(path.join(FN, f, 'index.ts')));
const oku = (f) => fs.readFileSync(path.join(FN, f, 'index.ts'), 'utf8');

const tests = [];
const t = (ad, f) => tests.push([ad, f]);

t('her sunucu fonksiyonu çağıranı doğrular (oturum ya da gizli anahtar); istisna yalnız nöbetçi (eşik dışında bir şey yapamaz)', () => {
  assert.ok(fonks.length >= 10, fonks.join(','));
  for (const f of fonks) {
    const s = oku(f);
    const oturum = /kullanici\(\s*req\s*,\s*admin\s*\)|auth\.getUser\(tok\)/.test(s), sir = /sameText\(|esitMi\(/.test(s);
    if (f === 'guvenlik-nobetci') { assert.match(s, /esitMi\(/, 'deneme e-postası anahtarla'); continue; }
    assert.ok(oturum || sir, f + ': çağıran doğrulanmıyor');
    if (oturum) assert.match(s, /return\s+json\(\s*401/, f + ': oturum yoksa 401');
  }
});

t('bellek tüketimi: hiçbir fonksiyon gövdeyi sınırsız okumaz (req.json / text / arrayBuffer yok; jsonOku sınırlı)', () => {
  for (const f of fonks) {
    const s = oku(f);
    assert.doesNotMatch(s, /\breq\.(json|text|arrayBuffer|formData|blob)\(/, f + ': sınırsız gövde okuması');
    const sinirlar = [...s.matchAll(/jsonOku\(\s*req\s*,\s*([\w_.]+)\s*\)/g)].map((m) => (/^[\d_]+$/.test(m[1]) ? Number(m[1].replace(/_/g, '')) : m[1]));
    assert.ok(sinirlar.length >= 1, f + ': gövde jsonOku ile okunmalı');
    for (const n of sinirlar) assert.ok(typeof n === 'string' || (n > 0 && n <= 30_000_000), f + ': sınır ' + n);   // ad: ortak sabit (ör. SINIR.TOPLAM)
  }
});

t('bellek tüketimi: jsonOku sınırı aşan gövdeyi okumayı keser (Content-Length yalan söylese de)', async () => {
  let okunan = 0;
  const akis = new ReadableStream({ pull(c) { okunan += 65536; c.enqueue(new Uint8Array(65536)); if (okunan > 50e6) c.close(); } });
  const r = await jsonOku(new Request('http://x/', { method: 'POST', body: akis, duplex: 'half', headers: { 'content-length': '10' } }), 100_000);
  assert.equal(r.status, 413);
  assert.ok(okunan < 1_000_000, 'okuma erken kesilmeli: ' + okunan);
});

t('API bütçesi: yapay zekâ çağrısından önce dolar bütçesinden yer ayrılır, çağrı olmazsa bırakılır, sonra gerçek maliyet yazılır', () => {
  const ai = fonks.filter((f) => /api\.anthropic\.com/.test(oku(f)));
  assert.ok(ai.length >= 6, ai.join(','));
  for (const f of ai) {
    const s = oku(f), api = s.indexOf('api.anthropic.com');
    const ayir = Math.max(s.search(/aiKapisi\(admin, uid, '[a-z_]+'\)/), s.search(/butceAyir\(admin, uid, '[a-z_]+'/));
    assert.ok(ayir > 0 && ayir < api, f + ': bütçe ayırma çağrıdan önce');
    assert.ok(s.lastIndexOf('aiSonrasi(') > api, f + ': maliyet kapanışı çağrıdan sonra');
    assert.match(s, /butceBirak\(admin, (kapi|butce)\.id\)/, f + ': başarısızlıkta yer bırakılır');
    assert.match(s, /max_tokens:\s*\d+/, f + ': yanıt boyu sınırlı');
  }
  const o = fs.readFileSync(path.join(FN, '_shared', 'ai-ortak.ts'), 'utf8');
  assert.match(o, /rpc\('ai_butce_ayir'/); assert.match(o, /rpc\('ai_butce_kapat'/);
});

t('istemciye sunucu anahtarı sızmaz: uygulama dosyalarında yalnız yayınlanabilir anahtar var', () => {
  const sizan = [];
  const gez = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'vendor', 'dist', 'tests', 'supabase', 'reports', '.git', 'tools', '.e2e-libs', 'docs'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) gez(p);
      else if (/\.(js|mjs|html|json)$/.test(e.name)) {
        const s = fs.readFileSync(p, 'utf8');
        if (/sb_secret_|SUPABASE_SERVICE_ROLE|service_role_key|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6[^.]+\.[^"']*cm9sZSI6InNlcnZpY2Vfcm9sZS/.test(s)) sizan.push(path.relative(ROOT, p));
        if (/ANTHROPIC_API_KEY\s*[:=]\s*['"]sk-ant/.test(s) || /['"]sk-ant-[A-Za-z0-9_-]{20,}/.test(s)) sizan.push(path.relative(ROOT, p) + ' (AI anahtarı)');
      }
    }
  };
  gez(ROOT);
  assert.deepEqual(sizan, []);
  assert.match(fs.readFileSync(path.join(ROOT, 'hesap', 'config.js'), 'utf8'), /SUPABASE_KEY = 'sb_publishable_/);
});

t('tek hesap ortak yapay zekâ bütçesini bitiremez: kişi sınırı günlük toplamın yarısını geçmez', async () => {
  const { butceAyir } = await import('../supabase/functions/_shared/ai-ortak.ts'); const eski = globalThis.Deno; let p;
  const admin = { rpc: async (ad, x) => { p = x; return { data: { durum: 'tamam', id: 1 } }; } };
  try {
    for (const [ort, kisi, top] of [[{ AI_GUNLUK_USD: '1' }, 0.5, 1], [{ AI_GUNLUK_USD: '1', AI_KISI_GUNLUK_USD: '0.2' }, 0.2, 1], [{}, 1.5, 10]]) {
      globalThis.Deno = { env: { get: (k) => ort[k] } }; await butceAyir(admin, 'u', 'muhendis', false); assert.deepEqual([p.p_kisi_usd, p.p_toplam_usd], [kisi, top]);
    }
  } finally { globalThis.Deno = eski; }
});
t('hesap silmede ilk kayıt e-postası da denemesi kullanıldı diye yazılır; süre aşımında ayrılan bütçe geri verilmez', () => {
  assert.match(oku('hesap-sil'), /pr\?\.email[\s\S]*identities/); assert.match(oku('ai-muhendis'), /TimeoutError'\) await butceBirak/);
});

let fail = 0;
for (const [ad, f] of tests) {
  try { await f(); console.log('ok    ' + ad); } catch (e) { fail++; console.log('FAIL  ' + ad + '\n      ' + e.message); }
}
console.log(fail ? `${fail} başarısız` : `${tests.length}/${tests.length} geçti`);
if (fail) process.exitCode = 1;
