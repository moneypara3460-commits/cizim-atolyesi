// Çalıştır: node tests/kvkk.test.mjs
// KVKK / veri aktarımı korumaları: yapay zekâ bilgilendirme onayı (ai-onay.js), her yapay zekâ isteğinden önce onay
// çağrısı, hesap silmede kimlik loglanmaması, depoya kişisel veri (e-posta) yazılmaması, gizlilik metni ile kodun tutarlılığı.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const oku = (f) => readFileSync(path.join(ROOT, f), 'utf8');
// Kaynak metni okuyan denetimler yalnız kaynak ağaçta (derlenmiş kopyada dist/ kod küçültülmüş, tools/ yok)
const KAYNAK = existsSync(path.join(ROOT, 'tools', 'build.mjs'));
const tests = [];
const t = (name, fn) => tests.push([name, fn]);

// sahte localStorage
const depo = new Map();
globalThis.localStorage = { getItem: (k) => (depo.has(k) ? depo.get(k) : null), setItem: (k, v) => depo.set(k, String(v)), removeItem: (k) => depo.delete(k) };
const O = await import('../ai-onay.js');

t('ai-onay: onay yokken onaylı sayılmaz; doğru sürüm yazılınca sayılır; eski sürüm yeniden sorulur', () => {
  assert.equal(O.onayliMi(), false);
  localStorage.setItem(O.ONAY_ANAHTARI, '2000-01-01');
  assert.equal(O.onayliMi(), false);
  localStorage.setItem(O.ONAY_ANAHTARI, O.SURUM);
  assert.equal(O.onayliMi(), true);
  localStorage.removeItem(O.ONAY_ANAHTARI);
});
t('ai-onay: tarayıcı dışında (belge yok) engellemez', async () => {
  assert.equal(await O.aiOnay(), true);
});

t('ai-riza: giriş yoksa sunucuya yazılmaz ("oturum-yok"); oturum varsa RPC\'ye sürüm + durum gider; sunucu hatası fırlatır', async () => {
  const gercekFetch = globalThis.fetch, istekler = [];
  let durum = 200;
  globalThis.fetch = async (u, o = {}) => { istekler.push({ u: String(u), o }); return { ok: durum < 300, status: durum, json: async () => ({}) }; };
  try {
    depo.delete('cizim:oturum');
    assert.equal(await O.rizaKaydet('verdi'), 'oturum-yok');
    assert.equal(istekler.length, 0, 'oturum yokken istek gitmez');
    depo.set('cizim:oturum', JSON.stringify({ access_token: 'tok', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
    assert.equal(await O.rizaKaydet('verdi'), 'tamam');
    assert.equal(istekler.length, 1);
    assert.ok(istekler[0].u.endsWith(O.RPC), 'RPC adresi: ' + istekler[0].u);
    assert.equal(istekler[0].o.method, 'POST');
    assert.equal(istekler[0].o.headers.authorization, 'Bearer tok');
    assert.deepEqual(JSON.parse(istekler[0].o.body), { p_surum: O.SURUM, p_durum: 'verdi' });
    durum = 500;
    await assert.rejects(() => O.rizaKaydet('verdi'));
    durum = 401;
    assert.equal(await O.rizaKaydet('verdi'), 'oturum-yok');
    // geri alma: cihazdaki kayıt hemen silinir, sunucuya "geri_aldi" yazılır
    durum = 200;
    localStorage.setItem(O.ONAY_ANAHTARI, O.SURUM); localStorage.setItem(O.TARIH_ANAHTARI, '2026-12-10T10:00:00.000Z');
    assert.equal(O.onayTarihi(), '2026-12-10T10:00:00.000Z');
    assert.equal(await O.aiRizaGeriAl(), true);
    assert.equal(O.onayliMi(), false);
    assert.equal(localStorage.getItem(O.TARIH_ANAHTARI), null);
    assert.equal(JSON.parse(istekler.at(-1).o.body).p_durum, 'geri_aldi');
    // bağlantı yokken geri alma yine cihazda geçerli
    localStorage.setItem(O.ONAY_ANAHTARI, O.SURUM);
    globalThis.fetch = async () => { throw new TypeError('ağ yok'); };
    assert.equal(await O.aiRizaGeriAl(), false);
    assert.equal(O.onayliMi(), false);
  } finally { globalThis.fetch = gercekFetch; depo.delete('cizim:oturum'); }
});
t('ai-riza: pencere açık rıza ister (KVKK m. 9/6-a): riskler yazılı, kutu işaretlenmeden gönder kapalı', () => {
  if (!KAYNAK) return;   // derlenmiş kopyada metin küçültülmüş; kaynak ağaçta denetlenir
  const s = oku('ai-onay.js');
  for (const ifade of ['Anthropic PBC', 'ABD', 'yeterlilik kararı', 'standart sözleşmesini imzalamıyor', 'm. 9/6-a', 'açık rıza veriyorum', 'Hesabım', 'geri alabilirsin']) assert.ok(s.includes(ifade), 'eksik: ' + ifade);
  assert.match(s, /<input type="checkbox" data-a="riza"(?![^>]*checked)/, 'rıza kutusu önceden işaretli olmamalı');
  assert.match(s, /data-a="evet" disabled/, 'gönder düğmesi başta kapalı');
  assert.match(s, /if \(r === 'tamam'\) yaz\(\)/, 'cihazda yalnız sunucuya yazılınca hatırlanır');
  const h = oku('tanitim/gizlilik.html');
  for (const ifade of ['m. 9/6-a', 'yeterlilik kararı', 'Yapay zekâ aktarım rızası']) assert.ok(h.includes(ifade), 'gizlilik politikasında eksik: ' + ifade);
  assert.ok(oku('tanitim/hesap-silme.html').includes('aktarım rızası'), 'hesap silme sayfası rıza kayıtlarını yazar');
  assert.match(oku('hesap/hesap.js'), /aiRizaGeriAl\(\)/, 'Hesabım sayfasında geri alma');
  assert.match(oku('supabase/migrations/20261210160000_ai_riza.sql'), /references auth\.users \(id\) on delete cascade/, 'hesap silinince rıza kaydı silinir');
});

// Yapay zekâ uç noktasına giden her fetch'ten önce aynı fonksiyonda aiOnayZorunlu() çağrılmalı
const AI_DOSYALAR = ['ayk/ai.js', 'muhendis/ui.js', 'scan/ai-duzenle-ui.js', 'scan/photo-multiview-ui.js', 'scan/scan-ui.js'];
t('her yapay zekâ isteğinden önce bilgilendirme onayı istenir', () => {
  if (!KAYNAK) return;   // derlenmiş kopyada metin küçültülmüş; kaynak ağaçta denetlenir
  for (const f of AI_DOSYALAR) {
    const s = oku(f);
    assert.match(s, /import \{ aiOnayZorunlu \} from '\.\.\/ai-onay\.js\?v=/, f + ': içe aktarma');
    const re = /fetch\((AI_URL|PARTS_URL|PHOTO_URL|ENDPOINT)\b/g;
    let m, say = 0;
    while ((m = re.exec(s))) {
      say++;
      const once = s.slice(Math.max(0, m.index - 400), m.index);
      assert.ok(once.includes('await aiOnayZorunlu()'), f + ': ' + m[1] + ' isteğinden önce onay yok');
    }
    assert.ok(say > 0, f + ': yapay zekâ isteği bulunamadı');
  }
});
t('istemcide yapay zekâ fonksiyonlarına giden başka çağrı yok (yeni özellik eklenirse bu listeye ve onaya bağlanmalı)', () => {
  if (!KAYNAK) return;   // derlenmiş kopyada metin küçültülmüş; kaynak ağaçta denetlenir
  const bul = (d, acc = []) => {
    for (const e of readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const r = path.join(d, e.name);
      if (e.isDirectory()) { if (!/^(\.|node_modules|vendor|tests|supabase|dist|reports)/.test(e.name)) bul(r, acc); }
      else if (r.endsWith('.js')) acc.push(r);
    }
    return acc;
  };
  const AI = /functions\/v1\/(ai-muhendis|ayk-model-oku|ayk-parca-cikar|foto-model|foto-model-multiview|model-duzenle)\b/;
  const kullanan = bul('.').filter((f) => AI.test(oku(f))).map((f) => f.replace(/^\.\//, '')).sort();
  const beklenen = ['ayk/ai.js', 'muhendis/sohbet.js', 'scan/ai-duzenle-ui.js', 'scan/photo-multiview-ui.js', 'scan/scan-ui.js'];
  assert.deepEqual(kullanan, beklenen);
});
t('hesap silme: silinen kullanıcının kimliği loglanmaz; cihazdaki sohbet ve onay kaydı temizlenir', () => {
  if (!KAYNAK) return;   // derlenmiş kopyada metin küçültülmüş; kaynak ağaçta denetlenir
  const s = oku('supabase/functions/hesap-sil/index.ts');
  assert.doesNotMatch(s, /console\.log\([^)]*uid/);
  const h = oku('hesap/hesap.js');
  assert.match(h, /startsWith\('cizim:muhendis'\)/);
  assert.match(h, /'cizim:ai-onay'/);
});
t('depoda kişisel e-posta yok (migration ve fonksiyonlar): yalnız işletme adresleri ve örnek alan adları', () => {
  const izinli = /^(cizimatolyesi\.destek@gmail\.com|cizimatolyesi\.inceleme\+play@gmail\.com|bakplanla\.destek@gmail\.com|[^@]+@ornek\.com|noreply@anthropic\.com|onboarding@resend\.dev)$/i;
  for (const d of ['supabase/migrations', 'supabase/functions']) {
    const gez = (x) => readdirSync(path.join(ROOT, x), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? gez(path.join(x, e.name)) : [path.join(x, e.name)]);
    for (const f of gez(d)) {
      for (const m of oku(f).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) assert.match(m[0], izinli, f + ': ' + m[0]);
    }
  }
});
t('gizlilik politikası koddaki bütün yapay zekâ akışlarını ve saklama sürelerini anlatıyor', () => {
  const g = oku('tanitim/gizlilik.html');
  for (const k of ['AI Mühendis', 'Yazıyla düzenle', '4–8 açıdan', 'Ayakkabı', 'Anthropic PBC', '90 gün', '30 gün', 'en çok 2 yıl', 'KVKK m. 5/2-c', 'Frankfurt']) assert.ok(g.includes(k), 'eksik: ' + k);
  assert.ok(!g.includes('özetten e-posta geri çıkarılamaz'), 'yanıltıcı özet ifadesi kalmış');
  const s = oku('supabase/migrations/20261209000000_kvkk_saklama.sql');
  assert.match(s, /current_date - 90/); assert.match(s, /interval '2 years'/); assert.match(s, /interval '30 days'/);
});

let ok = 0;
for (const [name, fn] of tests) {
  try { await fn(); ok++; console.log('ok    ' + name); }
  catch (e) { console.log('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1; }
}
if (!process.exitCode) console.log('Hepsi geçti (' + ok + ')');
