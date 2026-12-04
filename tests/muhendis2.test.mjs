// Çalıştır: node tests/muhendis2.test.mjs — AI Mühendis 2. aşama: PDF / video ekleri, ek bütçesi, bölümler (tekstil / ayakkabı),
// yük testi (sonlu elemanlar, analitik konsol kirişle karşılaştırma)
import assert from 'node:assert/strict';
import { ARACLAR, SINIR, mesajlarTemizle, yanitTemizle, araclarFor, sistemFor, bolumOku, aracIzinli } from '../supabase/functions/_shared/muhendis.ts';
import { istekMesajlari, saklanacak, EK_BUTCE } from '../muhendis/sohbet.js';
import { aracKatmani, sayfaAraclari, veriOzeti } from '../muhendis/araclar.js';
import { kareZamanlari, pdfMi, pdfSayfaSay, base64, ekBloklari, ekTuru, ekEtiketi } from '../muhendis/ekler.js';
import { sinirKosullari, yukTesti } from '../muhendis/yuk.js';
import { solveStatic } from '../fea.js?v=20261112u';
import { MATERIALS } from '../logic.js';

const tests = []; const t = (n, f) => tests.push([n, f]);
const U = (text) => ({ role: 'user', content: [{ type: 'text', text } ] });
const PDF = (n = 100) => 'JVBERi0' + 'A'.repeat(n);
const doc = (data, title) => ({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data }, ...(title ? { title } : {}) });
const img = (n = 100) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'A'.repeat(n) } });

t('PDF: yalnız kullanıcıda, PDF imzası, boyut ve adet sınırı; başlık temizlenir', () => {
  const r = mesajlarTemizle([{ role: 'user', content: [doc(PDF(), 'resim\u0007.pdf'), doc('AAAA' + 'A'.repeat(50)), doc(PDF(SINIR.BELGE_B64)), { type: 'document', source: { type: 'base64', media_type: 'text/plain', data: PDF() } }, { type: 'text', text: 'oku' }] }]);
  const d = r.mesajlar[0].content.filter((b) => b.type === 'document');
  assert.equal(d.length, 1, 'imzasız, büyük ve PDF olmayan atıldı'); assert.equal(d[0].title, 'resim .pdf');
  const cok = mesajlarTemizle([{ role: 'user', content: [...Array(6)].map(() => doc(PDF())).concat([{ type: 'text', text: 'x' }]) }]);
  assert.equal(cok.mesajlar[0].content.filter((b) => b.type === 'document').length, SINIR.BELGE);
  const asis = mesajlarTemizle([U('a'), { role: 'assistant', content: [doc(PDF()), { type: 'text', text: 'x' }] }, U('b')]);
  assert.ok(asis.mesajlar[1].content.every((b) => b.type !== 'document'), 'yapay zekâ rolünde belge olmaz');
  assert.ok(SINIR.RESIM >= EK_BUTCE.resim && SINIR.BELGE >= EK_BUTCE.belge && SINIR.TOPLAM > EK_BUTCE.bayt + 1e6, 'istemci bütçesi sunucu sınırının altında');
});
t('bölümler: tekstil / ayakkabıda yalnız okuma araçları; makine araçları ve model önerisi geçmez', () => {
  assert.equal(bolumOku('tekstil'), 'tekstil'); assert.equal(bolumOku('x'), 'makine'); assert.equal(bolumOku(undefined), 'makine');
  const tx = araclarFor('tekstil').map((a) => a.name).sort();
  assert.deepEqual(tx, ['arac_ac', 'ekran_durumu', 'proje_ozeti', 'rehber_ara']);
  assert.ok(araclarFor('makine').some((a) => a.name === 'yuk_testi'));
  assert.ok(!aracIzinli('model_duzenleme_oner', 'ayakkabi') && aracIzinli('model_duzenleme_oner', 'makine'));
  assert.ok(/Tekstil ve Moda bölümünde/.test(sistemFor('tekstil')) && !/BU OTURUM/.test(sistemFor('makine')));
  const y = yanitTemizle([{ type: 'text', text: 'x' }, { type: 'tool_use', id: 'toolu_1', name: 'model_duzenleme_oner', input: { ops: [] } }, { type: 'tool_use', id: 'toolu_2', name: 'rehber_ara', input: { sorgu: 'beden' } }], [], 'tekstil');
  assert.deepEqual(y.map((b) => b.name || b.type), ['text', 'rehber_ara']);
  const m = mesajlarTemizle([U('a'), { role: 'assistant', content: [{ type: 'text', text: 'x' }, { type: 'tool_use', id: 'toolu_3', name: 'yuk_testi', input: {} }] }, U('b')], 'ayakkabi');
  assert.ok(m.mesajlar[1].content.every((b) => b.type === 'text'), 'bölümde olmayan araç çağrısı geçmişten de atılır');
  // cihazdaki sayfa araçları sunucudaki tariflerle birebir
  assert.deepEqual(sayfaAraclari({}).adlar.slice().sort(), tx);
  assert.deepEqual(aracKatmani({}).adlar.slice().sort(), ARACLAR.map((a) => a.name).sort());
  for (const a of [...araclarFor('tekstil'), ...ARACLAR]) { assert.match(a.name, /^[a-zA-Z0-9_-]{1,64}$/); assert.equal(a.input_schema.type, 'object'); }
});
t('ek bütçesi: en yeni ekler korunur, eskiler yer tutucuya iner; bir mesajın ekleri birlikte kalır', () => {
  const k = [];
  for (let i = 0; i < 5; i++) { k.push({ role: 'user', content: [img(10), img(10), img(10), img(10), img(10), { type: 'text', text: 'soru ' + i }] }); k.push({ role: 'assistant', content: [{ type: 'text', text: 'c' }] }); }
  k.push({ role: 'user', content: [doc(PDF(), 'r.pdf'), { type: 'text', text: 'son' }] });
  const r = istekMesajlari(k, { resim: 12, belge: 3, bayt: 1e9 });
  const say = (m) => m.content.filter((b) => b.type === 'image').length;
  assert.equal(r[r.length - 1].content[0].type, 'document', 'son PDF gider');
  assert.deepEqual(r.filter((m) => m.role === 'user').map(say), [0, 0, 0, 5, 5, 0], 'en yeni iki mesajın 10 resmi; üçüncüsü bütçeyi aşar, yarım gitmez');
  assert.ok(r[0].content.some((b) => b.type === 'text' && /Daha önce eklenen resim/.test(b.text)));
  assert.ok(mesajlarTemizle(r).mesajlar, 'sunucu temizleyicisinden geçer');
  // bayt bütçesi
  const b = istekMesajlari([{ role: 'user', content: [doc(PDF(500), 'a.pdf'), { type: 'text', text: 'x' }] }, { role: 'assistant', content: [{ type: 'text', text: 'c' }] }, { role: 'user', content: [doc(PDF(500), 'b.pdf'), { type: 'text', text: 'y' }] }], { resim: 20, belge: 3, bayt: 800 });
  assert.equal(b[0].content[0].text, '[Daha önce eklenen PDF: a.pdf]'); assert.equal(b[2].content[0].type, 'document');
});
t('saklama: PDF ve video verisi cihazda saklanmaz, yer tutucu kalır', () => {
  const k = [{ role: 'user', content: [doc(PDF(), 'resim.pdf'), { type: 'text', text: 'oku' }] }, { role: 'assistant', content: [{ type: 'text', text: 'c' }] },
    { role: 'user', content: [{ type: 'text', text: '[Ek video: v.mp4, 4 sn. Videodan 6 kare alındı…]' }, img(), img(), { type: 'text', text: 'bak' }], meta: { video: true } }];
  const s = saklanacak(k), js = JSON.stringify(s);
  assert.ok(!js.includes('JVBER') && !js.includes('AAAAAAAAAA'), 'veri yok');
  assert.equal(s[0].content[0].text, '[Kullanıcı bir PDF ekledi: resim.pdf]');
  assert.deepEqual(s[2].content.map((b) => b.type), ['text', 'text'], 'video kareleri tek açıklamaya iner');
});
t('video kare zamanları ve ek blokları; PDF imzası ve sayfa sayımı', () => {
  assert.deepEqual(kareZamanlari(0), [0]); assert.deepEqual(kareZamanlari(NaN), [0]);
  const z2 = kareZamanlari(2); assert.equal(z2.length, 4); assert.ok(z2[0] >= 0 && z2[3] <= 2 && z2.every((v, i) => !i || v > z2[i - 1]));
  assert.equal(kareZamanlari(8).length, 6); assert.equal(kareZamanlari(20).length, 10); const z = kareZamanlari(600); assert.equal(z.length, 12); assert.ok(z[11] < 600 && z[0] > 0);
  const enc = (s) => new TextEncoder().encode(s);
  assert.ok(pdfMi(enc('%PDF-1.7 x'))); assert.ok(!pdfMi(enc('<html>')));
  assert.equal(pdfSayfaSay(enc('%PDF /Type /Pages /Kids [] /Type /Page /Type/Page /Type /Page')), 3);
  assert.equal(pdfSayfaSay(enc('%PDF sıkıştırılmış')), null);
  assert.equal(base64(enc('%PDF')), 'JVBERg==');
  const b = ekBloklari([{ tur: 'foto', data: 'AA' }, { tur: 'pdf', ad: 'r.pdf', data: 'JVBER', sayfa: 2 }, { tur: 'video', ad: 'v.mp4', sure: 4.25, kareler: [{ t: 0.15, data: 'B' }, { t: 2, data: 'C' }] }]);
  assert.deepEqual(b.map((x) => x.type), ['image', 'document', 'text', 'text', 'image', 'image']);
  assert.ok(/2 kare.*0,2 \/ 2/.test(b[3].text), b[3].text);
  assert.equal(ekTuru({ type: 'application/pdf', name: 'a' }), 'pdf'); assert.equal(ekTuru({ type: '', name: 'X.MP4' }), 'video'); assert.equal(ekTuru({ type: 'image/png', name: 'a' }), 'foto'); assert.equal(ekTuru({ type: 'text/plain', name: 'a.txt' }), null);
  assert.ok(ekEtiketi({ tur: 'pdf', ad: 'r.pdf', sayfa: 3 }).includes('3 sf'));
});
t('yük testi girdisi: mesnet ve kuvvet zorunlu, geçersiz yön / yüz / sayı reddedilir', () => {
  assert.ok(sinirKosullari({}).hata);
  assert.ok(sinirKosullari({ sabit: [{ yuz: '-x' }], yukler: [{ kuvvet_N: -5, yon: '-y', yuz: '+x' }] }).hata);
  assert.ok(sinirKosullari({ sabit: [{ yuz: '-q' }], yukler: [] }).hata);
  assert.ok(sinirKosullari({ sabit: [{ yuz: '-x' }], yukler: [{ kuvvet_N: 5, yon: 'asagi', yuz: '+x' }] }).hata);
  assert.ok(sinirKosullari({ sabit: [{ nokta: [1, 2] }], yukler: [] }).hata);
  assert.ok(sinirKosullari({ sabit: [{ yuz: '-x' }], yukler: [], oz_agirlik: false }).hata, 'yük de öz ağırlık da yok');
  const k = sinirKosullari({ sabit: [{ yuz: '-x' }, { nokta: [0, 5, 5], yaricap: 3 }], yukler: [{ kuvvet_N: 1000, yon: '-y', yuz: '+x' }], hassasiyet: 'hizli' });
  assert.equal(k.bc.supports.length, 2); assert.deepEqual(k.bc.loads[0].dir, [0, -1, 0]); assert.equal(k.hedef, 5000); assert.equal(k.bc.gravity, true);
});
function boxTris(min, max) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]];
  return Float32Array.from(f.flatMap((q) => q.flatMap((i) => v[i])));
}
t('yük testi: çelik konsol kiriş (200×20×20, uçta 1000 N) analitik sehim ve gerilmeye yakın; denge sağlanır', async () => {
  const items = [{ id: 1, name: 'Kiriş', tris: boxTris([0, 0, 0], [200, 20, 20]), matId: 'celik' }];
  const R = await yukTesti(items, MATERIALS, { sabit: [{ yuz: '-x' }], yukler: [{ kuvvet_N: 1000, yon: '-y', yuz: '+x' }], oz_agirlik: false, hassasiyet: 'normal' }, async (fe, mats, bc) => solveStatic(fe, mats, bc));
  assert.ok(!R.hata, R.hata);
  const I = 20 * 20 ** 3 / 12, d = 1000 * 200 ** 3 / (3 * 210000 * I), s = 1000 * 200 * 10 / I;   // 0,952 mm · 150 MPa
  const S = R.sonuc;
  assert.ok(Math.abs(S.en_buyuk_sehim_mm - d) / d < 0.12, 'sehim ' + S.en_buyuk_sehim_mm + ' ~ ' + d.toFixed(3));
  assert.ok(S.en_buyuk_gerilme_MPa > 0.75 * s && S.en_buyuk_gerilme_MPa < 1.15 * s, 'gerilme ' + S.en_buyuk_gerilme_MPa + ' ~ ' + s);
  assert.ok(Math.abs(S.guvenlik_katsayisi - 235 / S.kritik_bolge.gerilme_MPa) < 0.02);
  assert.ok(S.kritik_bolge.konum_mm[0] < 40, 'kritik bölge ankastre uca yakın: ' + S.kritik_bolge.konum_mm);
  assert.ok(S.denge_hatasi_yuzde < 1, 'denge ' + S.denge_hatasi_yuzde);
  assert.ok(Math.abs(S.mesnet_tepkisi_N[1] - 1000) < 5, 'tepki ' + S.mesnet_tepkisi_N);
  assert.equal(R.model.malzemeler[0].E_GPa, 210); assert.ok(R.model.kutle_kg > 0.6 && R.model.kutle_kg < 0.66, 'kütle ' + R.model.kutle_kg);
  assert.equal(R.sinir_kosullari.sabit[0], 'Sol yüz');
  // yüzeye denk gelmeyen nokta açık hata verir
  const Y = await yukTesti(items, MATERIALS, { sabit: [{ nokta: [500, 500, 500], yaricap: 1 }], yukler: [{ kuvvet_N: 10, yon: '-y', yuz: '+x' }] }, async () => ({}));
  assert.ok(/yüzeyine denk gelmiyor/.test(Y.hata), Y.hata);
  // izin kapalıysa araç çalışmaz
  const A = aracKatmani({ baglamIzni: () => false, yukTesti: () => ({}) });
  assert.equal((await A.calistir('yuk_testi', {})).izin, false);
});
t('sayfa araçları (tekstil / ayakkabı): izin, sekme doğrulama, proje özeti kısaltılır', async () => {
  const dugmeler = []; let izin = false;
  const A = sayfaAraclari({ baglamIzni: () => izin, rehber: (q) => [{ baslik: q }], ekran: () => ({ sayfa: 'x' }), proje: () => ({ name: 'Gömlek', img: 'data:image/png;base64,AAAA', noktalar: [...Array(500)].map((_, i) => i), parcalar: [...Array(50)].map((_, i) => ({ ad: 'p' + i })), _gizli: 1 }), sekmeler: () => [{ anahtar: 'sizes', ad: 'Bedenler' }], dugme: (...a) => dugmeler.push(a) });
  assert.equal((await A.calistir('proje_ozeti', {})).izin, false);
  izin = true;
  const p = (await A.calistir('proje_ozeti', {})).proje;
  assert.equal(p.name, 'Gömlek'); assert.equal(p.img, '[resim]'); assert.equal(p.noktalar, '[500 sayı]'); assert.equal(p.parcalar.length, 31); assert.ok(!('_gizli' in p));
  assert.ok((await A.calistir('arac_ac', { sekme: 'yok', etiket: 'x' }, 'k')).hata);
  assert.ok(!(await A.calistir('arac_ac', { sekme: 'sizes', etiket: 'Bedenler' }, 'k2')).hata); assert.equal(dugmeler[0][1].sekme, 'sizes');
  assert.ok((await A.calistir('yuk_testi', {})).hata, 'makine aracı bu bölümde yok');
  assert.equal((await A.calistir('rehber_ara', { sorgu: 'beden' })).sonuc[0].baslik, 'beden');
  // döngüsel / çok büyük nesne güvenli
  const d = { a: 1 }; d.d = d; assert.ok(JSON.stringify(veriOzeti(d)).length < 2000);
});

let ok = 0;
for (const [n, f] of tests) { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { console.log('HATA ' + n + '\n     ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } }
console.log(ok + '/' + tests.length + ' geçti');
