// Çalıştır: node tests/istek.test.mjs
// Sunucu fonksiyonlarının ortak istek yardımcıları (supabase/functions/_shared/istek.ts) ve güvenlik sıralaması.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsonOku, kullanici, esitMi, aiHataMesaji } from '../supabase/functions/_shared/istek.ts';
import { aiHata } from '../ai-hata.js';
import { kimlikTemizle, KIMLIK_ISTEGI } from '../supabase/functions/_shared/parca-kimlik.ts';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const req = (body, headers = {}) => new Request('http://x/', { method: 'POST', body, headers });
// Content-Length başlığı olmadan parça parça gelen gövde
const akis = (parcalar) => new Request('http://x/', {
  method: 'POST', duplex: 'half',
  body: new ReadableStream({ start(c) { for (const p of parcalar) c.enqueue(new TextEncoder().encode(p)); c.close(); } }),
});

t('aiHataMesaji: bakiye, yoğunluk, anahtar ve fotoğraf hataları Türkçe sebepli; ham kod yalnız sonda', () => {
  assert.match(aiHataMesaji(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }), /şu an kullanılamıyor.*\(kod 400\)$/);
  assert.match(aiHataMesaji(529, { error: { type: 'overloaded_error' } }), /çok yoğun/);
  assert.match(aiHataMesaji(429, {}), /çok yoğun/);
  assert.match(aiHataMesaji(401, { error: { type: 'authentication_error' } }), /sunucu anahtarı/);
  assert.match(aiHataMesaji(400, { error: { type: 'invalid_request_error', message: 'image exceeds 5 MB maximum' } }), /Fotoğraf yapay zekâya gönderilemedi/);
  assert.match(aiHataMesaji(500, {}), /geçici bir sorun/);
  assert.match(aiHataMesaji(400, {}), /kabul etmedi/);
});
t('aiHata (uygulama): eski sunucunun ham kodu açıklanır, sunucunun Türkçe mesajı aynen kalır, kodsuz durum açıklanır', () => {
  assert.match(aiHata(502, { error: 'Yapay zekâ servisi yanıt vermedi (400)' }), /bakiyesi bitmiş olabilir.*\(kod 400\)$/);
  assert.match(aiHata(502, { error: 'Yapay zekâ servisi yanıt vermedi (529)' }), /çok yoğun/);
  assert.equal(aiHata(429, { error: 'Bugünkü fotoğraftan model sınırına ulaşıldı, yarın tekrar dene.' }), 'Bugünkü fotoğraftan model sınırına ulaşıldı, yarın tekrar dene.');
  assert.match(aiHata(404, {}), /henüz yüklenmemiş/);
  assert.match(aiHata(546, {}), /zaman aşımı/);
  assert.match(aiHata(0, null), /Beklenmeyen/);
});
t('fotoğraftan model fonksiyonları: istekte tarif edilen her şekil türü temizleyicide de kabul edilir (revolve dahil)', () => {
  for (const f of ['foto-model', 'foto-model-multiview']) {
    const src = readFileSync(new URL('../supabase/functions/' + f + '/index.ts', import.meta.url), 'utf8');
    const types = JSON.parse(/const TYPES = (\[[^\]]*\])/.exec(src)[1].replace(/'/g, '"'));
    for (const t of ['box', 'cylinder', 'cone', 'tube', 'sphere', 'sketch', 'revolve', 'sweep', 'gear']) {
      assert.ok(types.includes(t), f + ': ' + t + ' yok');
      assert.ok(new RegExp('type:\\s*\\\\?"' + t + '|"type":"' + t).test(src) || src.includes('- ' + t + ':'), f + ': istekte ' + t + ' tarifi yok');
    }
  }
});
t('kimlikTemizle: bilinmeyen aile "diger" olur, ölçüler sayı ve sınırlı, alternatifler katalogdan, metinler kısaltılır', () => {
  const k = kimlikTemizle({ family: 'rulman_sabit', name: 'Rulman <x>', designation: '6204', confidence: 'high', params: { d: 20, D: '47', 'kötü anahtar!': 5, B: 14 }, alternatives: ['rulman_egik', 'yok_boyle', 'rulman_sabit'], why: 'a'.repeat(500), buy: true });
  assert.equal(k.family, 'rulman_sabit'); assert.equal(k.name, 'Rulman x');
  assert.deepEqual(k.params, { d: 20, B: 14 }); assert.deepEqual(k.alternatives, ['rulman_egik']);
  assert.equal(k.why.length, 220); assert.equal(k.buy, true);
  assert.equal(kimlikTemizle({ family: 'uydurma' }).family, 'diger');
  assert.equal(kimlikTemizle(null), null);
  assert.ok(KIMLIK_ISTEGI.includes('segman_dis: Dış segman'));
});
t('jsonOku: geçerli gövde okunur', async () => {
  const r = await jsonOku(req(JSON.stringify({ a: 1 })), 100);
  assert.deepEqual(r.body, { a: 1 });
});
t('jsonOku: bildirilen boyut sınırı aşıyorsa okumadan 413', async () => {
  const r = await jsonOku(req('{}', { 'content-length': '5000000' }), 1000);
  assert.equal(r.status, 413);
});
t('jsonOku: başlıksız akışta sınır aşılınca okuma kesilir (413)', async () => {
  const r = await jsonOku(akis(['{"a":"', 'x'.repeat(600), 'x'.repeat(600), '"}']), 1000);
  assert.equal(r.status, 413);
  const ok = await jsonOku(akis(['{"a":', '2}']), 1000);
  assert.deepEqual(ok.body, { a: 2 });
});
t('jsonOku: bozuk JSON ve boş gövde 400', async () => {
  assert.equal((await jsonOku(req('{bozuk'), 100)).status, 400);
  assert.equal((await jsonOku(new Request('http://x/', { method: 'POST' }), 100)).status, 400);
});
t('kullanici: başlık yoksa Supabase hiç sorulmaz; geçersiz oturum null; geçerli oturum kimlik', async () => {
  let sor = 0;
  const admin = { auth: { getUser: async (tok) => { sor++; return tok === 'iyi' ? { data: { user: { id: 'u1' } }, error: null } : { data: null, error: { message: 'x' } }; } } };
  assert.equal(await kullanici(req('{}'), admin), null); assert.equal(sor, 0);
  assert.equal(await kullanici(req('{}', { authorization: 'Bearer kotu' }), admin), null);
  assert.equal(await kullanici(req('{}', { authorization: 'Bearer iyi' }), admin), 'u1');
});
t('esitMi: aynı / farklı / farklı uzunluk', () => {
  assert.ok(esitMi('gizli-anahtar', 'gizli-anahtar'));
  assert.ok(!esitMi('gizli-anahtar', 'gizli-anahtaR'));
  assert.ok(!esitMi('gizli', 'gizli-anahtar'));
  assert.ok(!esitMi('', 'x'));
});

// Kaynak sıralaması: güvenlik denetimleri işten ÖNCE gelmeli (sunucu kodu burada çalıştırılamadığı için metinden denetlenir)
const src = (f) => readFileSync(new URL('../supabase/functions/' + f + '/index.ts', import.meta.url), 'utf8');
t('yapay zekâ fonksiyonları: oturum denetimi gövde okumadan önce, sınır denetimi Anthropic çağrısından önce', () => {
  for (const f of ['ayk-model-oku', 'foto-model', 'ayk-parca-cikar']) {
    const s = src(f), a = s.indexOf('kullanici(req'), b = s.indexOf('jsonOku(req'), c = s.indexOf("rpc('ai_take_user'"), d = s.indexOf('api.anthropic.com');
    assert.ok(a > 0 && b > a && c > b && d > c, f + ' sıralama ' + [a, b, c, d]);
    assert.ok(!s.includes('req.json()'), f + ': sınırsız gövde okuma kalmamalı');
  }
});
t('play-verify: oturum → boyut sınırlı gövde → günlük sınır → Google; kayıt yalnız aynı kullanıcıya güncellenir', () => {
  const s = src('play-verify');
  const i = (k) => s.indexOf(k);
  assert.ok(i('kullanici(req') > 0 && i('jsonOku(req') > i('kullanici(req') && i("rpc('istek_al'") > i('jsonOku(req') && i('getSubscription(token)') > i("rpc('istek_al'"));
  assert.ok(!s.includes('upsert('), 'koşulsuz upsert kalmamalı');
  assert.ok(/\.update\(\{ \.\.\.row, user_id: userId \}\)\s*\.eq\('purchase_token', token\)\.eq\('user_id', userId\)/.test(s), 'güncelleme kullanıcıya bağlı');
  assert.ok(i('linkedPurchaseToken) {') > i(".insert({ ...row"), 'eski jeton ancak kayıt başarılıysa geçersiz sayılır');
});
t('güvenlik nöbetçisi: deneme e-postası anahtar ister', () => {
  const s = src('guvenlik-nobetci');
  assert.ok(/if \(test\) \{[\s\S]*NOBETCI_ANAHTAR[\s\S]*esitMi\(req\.headers\.get\('x-nobetci-anahtar'\)[\s\S]*403/.test(s));
  assert.ok(s.indexOf("rpc('guvenlik_rapor'") > s.indexOf('NOBETCI_ANAHTAR'), 'anahtar denetimi rapordan önce');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message || e).split('\n').slice(0, 3).join(' / ')); }
}
if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Hepsi geçti');
