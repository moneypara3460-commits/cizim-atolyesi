// Çalıştır: node tests/muhendis-maliyet.test.mjs
// AI Mühendis maliyet düşürme: soruya göre model, önbellek işaretleri, eski içeriğin kısaltılması, dolar hesabı.
import assert from 'node:assert/strict';
import { seviyeSec, eskiyiKisalt, onbellekli, maliyet, soruBaslangici, MODEL, FIYAT } from '../supabase/functions/_shared/muhendis.ts';
import { aiHataMesaji } from '../supabase/functions/_shared/istek.ts';

const soru = (t, ek = []) => ({ role: 'user', content: [{ type: 'text', text: t }, ...ek] });
const arac = (id, ad = 'proje_ozeti') => ({ role: 'assistant', content: [{ type: 'tool_use', id, name: ad, input: {} }] });
const sonuc = (id, c) => ({ role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: c }] });
const cevap = (t) => ({ role: 'assistant', content: [{ type: 'text', text: t }] });
const resim = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } };
const pdf = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0' } };

const tests = [];
const t = (n, f) => tests.push([n, f]);

t('model seçimi: kısa "nasıl yapılır" hızlı; kendi modeline dair soru normal; PDF / video / yük testi güçlü', () => {
  const s = (x, b = 'makine', ek) => seviyeSec([soru(x, ek)], b);
  assert.equal(s('Sac açınım nasıl yapılır?'), 'hizli');
  assert.equal(s('DXF nasıl dışa aktarırım'), 'hizli');
  assert.equal(s('Kalıp sekmesi nerede'), 'hizli');
  for (const x of ['alt profil diğer alt profile eşit değil', 'bu ayak kısa kalmış', 'masa sallanıyor', 'şunu ortala', 'delik kaymış',
    'bu yamuk olmuş', 'üst kuşakları aynı yap', 'bu dayanır mı', 'ayakları 50 uzat', 'bir çapraz koy', 'şu parça nasıl kalınlaşır']) assert.equal(s(x), 'normal', x);
  assert.equal(s('yük testi yap, 50 kg üstten'), 'guclu');
  assert.equal(s('bunu oku', 'makine', [pdf]), 'guclu');
  assert.equal(s('videoya bak', 'makine', [resim, resim, resim, resim]), 'guclu', 'video kareleri');
  assert.equal(s('bu parça ne', 'makine', [resim]), 'normal', 'tek fotoğraf');
  assert.equal(s('x'.repeat(900)), 'guclu', 'uzun soru');
  assert.equal(s('beden serisi nasıl yapılır', 'tekstil'), 'hizli');
  assert.equal(s('yük testi', 'ayakkabi'), 'normal', 'tekstil / ayakkabıda güçlü model yok');
  assert.deepEqual(Object.values(MODEL).sort(), Object.keys(FIYAT).sort(), 'her modelin fiyatı var');
});

t('model seçimi araç turları boyunca şimdiki sorudan çıkar (önbellek aynı modelde kalır)', () => {
  const m = [soru('PDF\'i oku', [pdf]), arac('a1'), sonuc('a1', '{}'), cevap('tamam'), soru('Sac açınım nasıl yapılır?'), arac('a2', 'rehber_ara'), sonuc('a2', '[]')];
  assert.equal(soruBaslangici(m), 4);
  assert.equal(seviyeSec(m, 'makine'), 'hizli');
  assert.equal(seviyeSec(m.slice(0, 3), 'makine'), 'guclu');
});

t('eski sorular kısalır: araç sonucu 1500 karaktere iner, son iki sorudan eski ek yerine not kalır; şimdiki soru dokunulmaz', () => {
  const uzun = 'x'.repeat(5000);
  const m = [soru('ilk', [resim, pdf]), arac('a1'), sonuc('a1', uzun), cevap('c'), soru('ikinci', [resim]), cevap('c'),
    soru('üçüncü', [pdf]), arac('a3'), sonuc('a3', uzun)];
  const once = JSON.stringify(m);
  const k = eskiyiKisalt(m);
  assert.equal(JSON.stringify(m), once, 'girdi değişmez');
  assert.ok(k[2].content[0].content.length < 1700 && /kısaltıldı/.test(k[2].content[0].content));
  assert.deepEqual(k[0].content.map((b) => b.type), ['text', 'text', 'text'], 'ilk sorunun fotoğraf ve PDF\'i nota döndü');
  assert.equal(k[4].content[1].type, 'image', 'sondan ikinci sorunun eki kalır');
  assert.equal(k[6].content[1].type, 'document', 'şimdiki sorunun eki kalır');
  assert.equal(k[8].content[0].content.length, 5000, 'şimdiki sorunun araç sonucu tam');
});

t('önbellek: sistem talimatı ve konuşmanın son bloğu işaretlenir; başka blok işaretlenmez; girdi değişmez', () => {
  const m = [soru('a'), arac('a1'), sonuc('a1', '{}')];
  const once = JSON.stringify(m);
  const o = onbellekli('SİSTEM', m);
  assert.deepEqual(o.system, [{ type: 'text', text: 'SİSTEM', cache_control: { type: 'ephemeral' } }]);
  assert.deepEqual(o.messages[2].content[0].cache_control, { type: 'ephemeral' });
  assert.equal(JSON.stringify(m), once);
  const say = JSON.stringify(o).split('cache_control').length - 1;
  assert.equal(say, 2, 'en çok 4 işaret kuralının çok altında');
});

t('dolar hesabı: giriş, önbellek yazma / okuma, çıkış ayrı fiyatlanır; Haiku 100 bin token üstü; bilinmeyen model Opus fiyatı', () => {
  const s = maliyet('claude-sonnet-5-5', { input_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 20000, output_tokens: 500 });
  assert.deepEqual(s, { giris: 1000, yazma: 2000, okuma: 20000, cikis: 500, usd: (1000 * 2 + 2000 * 2.5 + 20000 * 0.1 + 500 * 10) / 1e6 });
  assert.equal(maliyet('claude-haiku-5-5', { input_tokens: 1e6 }).usd, 0.5, '100 bin üstü');
  assert.equal(maliyet('claude-haiku-5-5', { input_tokens: 1e5 }).usd, 0.01);
  assert.equal(maliyet('bilinmeyen', { output_tokens: 1e6 }).usd, 20);
  assert.equal(maliyet('claude-opus-5-5', { input_tokens: -5, output_tokens: 'x' }).usd, 0, 'bozuk sayı sayılmaz');
  // önbellekle aynı istek: 30 bin tokenlık geçmiş okunursa Opus'ta 0,12 $ yerine 0,006 $
  assert.equal(maliyet('claude-opus-5-5', { input_tokens: 30000 }).usd, 0.12);
  assert.equal(maliyet('claude-opus-5-5', { cache_read_input_tokens: 30000 }).usd, 0.006);
});

t('bakiye bittiğinde kullanıcı "bakımda" mesajı görür, iç ayrıntı görmez', () => {
  const m = aiHataMesaji(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } });
  assert.match(m, /şu an kullanılamıyor/);
  assert.doesNotMatch(m, /bakiye|kredi|Anthropic/i);
});

let ok = 0;
for (const [n, f] of tests) { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { console.log('HATA ' + n + '\n     ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n     ')); process.exitCode = 1; } }
console.log(ok + '/' + tests.length + ' geçti');
