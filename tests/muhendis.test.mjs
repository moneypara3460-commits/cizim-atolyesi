// Çalıştır: node tests/muhendis.test.mjs — AI Mühendis: sunucu temizleyicileri, araç izin listesi, güvenli metin, araç döngüsü
import assert from 'node:assert/strict';
import { ARACLAR, ARAC_TURU, SISTEM, SINIR, mesajlarTemizle, yanitTemizle } from '../supabase/functions/_shared/muhendis.ts';
import { bicimle, esc, istekMesajlari, saklanacak, soruCalistir, konusmaKapat, oneriSatirlari, modelIzi, sonucMetni } from '../muhendis/sohbet.js';
import { aracKatmani } from '../muhendis/araclar.js';

const tests = []; const t = (n, f) => tests.push([n, f]);
const U = (text) => ({ role: 'user', content: [{ type: 'text', text }] });

t('araç izin listesi: sunucu tarifleri ile cihazdaki araçlar birebir aynı, adlar API kuralına uyuyor', () => {
  const sunucu = ARACLAR.map((a) => a.name).sort(), tur = Object.keys(ARAC_TURU).sort();
  const cihaz = aracKatmani({}).adlar.slice().sort();
  assert.deepEqual(sunucu, tur); assert.deepEqual(sunucu, cihaz);
  for (const a of ARACLAR) { assert.match(a.name, /^[a-zA-Z0-9_-]{1,64}$/); assert.equal(a.input_schema.type, 'object'); assert.ok(a.description.length > 20); }
  assert.ok(/uydurma/.test(SISTEM) && /model_duzenleme_oner/.test(SISTEM) && /Türkçe/.test(SISTEM));
});
t('konuşma temizleyici: kullanıcıyla başlar, ardışık aynı roller birleşir, son mesaj kullanıcı', () => {
  const r = mesajlarTemizle([U('a'), U('b'), { role: 'assistant', content: 'cevap' }, U('c')]);
  assert.equal(r.mesajlar.length, 3); assert.equal(r.mesajlar[0].content.length, 2);
  assert.ok(mesajlarTemizle([{ role: 'assistant', content: 'x' }, U('a')]).mesajlar[0].role === 'user');
  assert.ok(mesajlarTemizle([U('a'), { role: 'assistant', content: 'x' }]).hata);
  assert.ok(mesajlarTemizle([]).hata); assert.ok(mesajlarTemizle('x').hata); assert.ok(mesajlarTemizle([{ role: 'system', content: 'x' }]).hata);
});
t('konuşma temizleyici: araç çağrısının sonucu zorunlu; bilinmeyen araç ve sahte blok atılır', () => {
  const tu = { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'proje_ozeti', input: {} }] };
  assert.equal(mesajlarTemizle([U('a'), tu, U('b')]).hata, 'Araç sonucu eksik');
  const ok = mesajlarTemizle([U('a'), tu, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '{}' }] }]);
  assert.ok(ok.mesajlar);
  const kotu = mesajlarTemizle([U('a'), { role: 'assistant', content: [{ type: 'text', text: 'x' }, { type: 'tool_use', id: 'toolu_2', name: 'dosya_sil', input: {} }] }, U('b')]);
  assert.ok(kotu.mesajlar && kotu.mesajlar[1].content.every((b) => b.type === 'text'), 'izin listesinde olmayan araç atılır');
  const sahte = mesajlarTemizle([{ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'tool_use', id: 'x', name: 'proje_ozeti' }, { type: 'document', source: {} }] }]);
  assert.equal(sahte.mesajlar[0].content.length, 1, 'kullanıcı tool_use / bilinmeyen blok gönderemez');
  // kırpılmış konuşmanın başında eşsiz araç sonucu kalırsa atılır
  const bas = mesajlarTemizle([{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_9', content: '{}' }, { type: 'text', text: 'devam' }] }]);
  assert.equal(bas.mesajlar[0].content.length, 1);
});
t('fotoğraf: yalnız kullanıcıda, izinli türler, boyut ve adet sınırı', () => {
  const img = (mt, n = 100) => ({ type: 'image', source: { type: 'base64', media_type: mt, data: 'A'.repeat(n) } });
  const r = mesajlarTemizle([{ role: 'user', content: [img('image/jpeg'), img('image/gif'), img('image/png', SINIR.RESIM_B64 + 10), { type: 'text', text: 'bak' }] }]);
  assert.equal(r.mesajlar[0].content.filter((b) => b.type === 'image').length, 1);
  const cok = mesajlarTemizle([{ role: 'user', content: [...Array(SINIR.RESIM + 5)].map(() => img('image/jpeg')).concat([{ type: 'text', text: 'x' }]) }]);
  assert.equal(cok.mesajlar[0].content.filter((b) => b.type === 'image').length, SINIR.RESIM);
  const asis = mesajlarTemizle([U('a'), { role: 'assistant', content: [img('image/jpeg'), { type: 'text', text: 'x' }] }, U('b')]);
  assert.ok(asis.mesajlar[1].content.every((b) => b.type !== 'image'));
});
t('yapay zekâ yanıtı: öneri işlemleri temizlenir (bilinmeyen parça, sınır dışı sayı), bilinmeyen araç atılır', () => {
  const y = yanitTemizle([
    { type: 'text', text: 'Öneri:' },
    { type: 'tool_use', id: 'toolu_a', name: 'model_duzenleme_oner', input: { notes: 'x', ops: [{ action: 'move', id: 3, dx: 15 }, { action: 'delete', id: 99 }, { action: 'set', id: 3, set: { w: 1e9, x: 5 } }, { action: 'boz' }] } },
    { type: 'tool_use', id: 'toolu_b', name: 'kabuk_calistir', input: {} },
  ], [3, 4]);
  assert.equal(y.length, 2);
  const ops = y[1].input.ops;
  assert.deepEqual(ops[0], { action: 'move', id: 3, dx: 15, dy: 0, dz: 0 });
  assert.equal(ops.length, 2, 'bilinmeyen parça (99) ve bilinmeyen işlem atıldı');
  assert.equal(ops[1].set.w, 5000); assert.equal(ops[1].set.x, 5);
});
t('güvenli metin: HTML / betik kaçırılır, kalın, madde, adım ve başlık biçimlenir', () => {
  const h = bicimle('### Sonuç\n**Kalın** <img src=x onerror=alert(1)>\n- bir\n- iki\n1. adım\n2. adım\n<script>x</script>');
  assert.ok(!/<img|<script/.test(h)); assert.ok(h.includes('&lt;img')); assert.ok(h.includes('<b>Kalın</b>'));
  assert.ok(/<ul><li>bir<\/li><li>iki<\/li><\/ul>/.test(h) && /<ol><li>adım<\/li><li>adım<\/li><\/ol>/.test(h) && h.includes('<div class="mh">Sonuç</div>'));
  assert.equal(esc('"\'<>&'), '&quot;&#39;&lt;&gt;&amp;');
  assert.ok(!/<b>/.test(bicimle('**"><img src=x>**').replace('<b>&quot;&gt;&lt;img src=x&gt;</b>', '')));
});
t('istek mesajları: fotoğraflar bütçe içinde sonraki sorularda da gider (bütçe aşılınca eskiler düşer); saklarken fotoğraf verisi tutulmaz', () => {
  const img = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } };
  const k = [{ role: 'user', content: [img, { type: 'text', text: 'ilk' }] }, { role: 'assistant', content: [{ type: 'text', text: 'c' }] }, { role: 'user', content: [img, { type: 'text', text: 'ikinci' }] }];
  const m = istekMesajlari(k);
  assert.equal(m[0].content[0].type, 'image'); assert.equal(m[2].content[0].type, 'image');
  const m1 = istekMesajlari(k, { resim: 1, belge: 0, bayt: 1e9 });
  assert.equal(m1[0].content[0].type, 'text'); assert.equal(m1[2].content[0].type, 'image');
  const s = saklanacak(k);
  assert.ok(s.every((x) => x.content.every((b) => b.type !== 'image')));
});
t('araç döngüsü: araç çağrısı cihazda çalışır, sonuç geri gider, son yanıtla biter; hata sonucu işaretlenir', async () => {
  const k = [U('çakışma var mı?')];
  const istekler = [];
  const cevaplar = [
    { icerik: [{ type: 'tool_use', id: 'toolu_1', name: 'montaj_kontrol', input: {} }, { type: 'tool_use', id: 'toolu_2', name: 'parca_bilgisi', input: { id: 5 } }], bitis: 'tool_use' },
    { icerik: [{ type: 'text', text: 'Çakışma yok.' }], bitis: 'end_turn' },
  ];
  const r = await soruCalistir(k, {
    gonder: async (m) => { istekler.push(m); return cevaplar.shift(); },
    aracCalistir: async (ad) => { if (ad === 'parca_bilgisi') throw new Error('yok'); return { sorunlar: [] }; },
  });
  assert.equal(r.durum, 'bitti'); assert.equal(istekler.length, 2);
  const sonuc = istekler[1][2].content;
  assert.equal(sonuc.length, 2); assert.equal(sonuc[0].tool_use_id, 'toolu_1'); assert.ok(!sonuc[0].is_error); assert.ok(sonuc[1].is_error);
  assert.ok(mesajlarTemizle(istekler[1]).mesajlar, 'gönderilen konuşma sunucu kurallarına uyar');
});
t('iptal ve yarıda kalma: yanıtsız araç çağrısı kapatılır, konuşma bir sonraki soruda geçerli kalır', async () => {
  const k = [U('x')];
  const iptal = { var: false };
  await soruCalistir(k, { iptal, gonder: async () => { iptal.var = true; return { icerik: [{ type: 'tool_use', id: 'toolu_9', name: 'proje_ozeti', input: {} }], bitis: 'tool_use' }; }, aracCalistir: async () => ({}) });
  konusmaKapat(k); k.push(U('yeni soru'));
  assert.ok(mesajlarTemizle(istekMesajlari(k)).mesajlar);
  const k2 = [U('a')]; konusmaKapat(k2); k2.push(U('b'));
  assert.ok(mesajlarTemizle(istekMesajlari(k2)).mesajlar, 'cevapsız kalan soru sonrası da geçerli');
});
t('araç katmanı: izin kapalıysa proje okunmaz; düğme / öneri girdileri doğrulanır', async () => {
  const dugmeler = [];
  const api = { baglamIzni: () => false, parcalar: () => [{ id: 1, name: 'Kutu' }], parcaAdi: (p) => p.name, sekmeVar: (k) => k === 'kalip', komutVar: () => false, dugme: (...a) => dugmeler.push(a), ekran: () => ({ acik_sekme: 'dims' }), rehber: () => [], komutlar: () => [] };
  const A = aracKatmani(api);
  for (const ad of ['proje_ozeti', 'parca_bilgisi', 'montaj_kontrol', 'agirlik_hesapla', 'uretilebilirlik', 'kalip_analizi', 'model_duzenleme_oner', 'parca_goster', 'sase_analiz', 'hazir_eleman_katalog', 'hazir_eleman_oner']) assert.equal((await A.calistir(ad, { id: 1, ops: [{}] }, 'k')).izin, false, ad);
  assert.equal((await A.calistir('ekran_durumu', {})).acik_sekme, 'dims', 'ekran bilgisi izinsiz de okunur (proje verisi içermez)');
  assert.ok((await A.calistir('arac_ac', { sekme: 'yok', etiket: 'x' }, 'k1')).hata);
  assert.ok(!(await A.calistir('arac_ac', { sekme: 'kalip', etiket: 'Kalıp' }, 'k2')).hata);
  assert.equal(dugmeler.length, 1); assert.equal(dugmeler[0][2], 'k2');
  assert.ok((await A.calistir('bilinmeyen', {})).hata);
  api.baglamIzni = () => true;
  api.saseBilgisi = (g) => ({ baslangic: g.baslangic || 0, uyeler: [] });
  assert.deepEqual(await A.calistir('sase_analiz', { baslangic: 80 }, 'k4'), { baslangic: 80, uyeler: [] });
  const katalog = await A.calistir('hazir_eleman_katalog', { sorgu: 'motor' });
  assert.ok(katalog.sonuc.some((x) => x.tur === 'motor' && x.olculer.includes('90S')));
  assert.ok((await A.calistir('hazir_eleman_oner', { tur: 'motor', olcu: '90S', varyant: 'b14' }, 'k5')).durum.includes('onay'));
  assert.equal(dugmeler.at(-1)[0], 'hazir');
  const zincir = await A.calistir('hazir_eleman_oner', { tur: 'zincir', olcu: '08B', dis: 23, delik: 31.5 }, 'k-zincir');
  assert.deepEqual(zincir.parca, { tur: 'zincir', olcu: '08B', dis: 23, delik: 31.5 });
  assert.deepEqual(dugmeler.at(-1)[1].o, { tur: 'zincir', olcu: '08B', dis: 23, delik: 31.5 });
  assert.ok((await A.calistir('hazir_eleman_oner', { tur: 'motor', olcu: '999' }, 'k6')).hata, 'katalog dışı varyant reddedilir');
  // komple hazır makine: atölye cümlesiyle bulunur, onay kartıyla eklenir (CAD-004)
  for (const q of ['hazır yatay paketleme makinesini bul ekle', 'paketleme makinası', 'paketleme']) assert.equal((await A.calistir('hazir_eleman_katalog', { sorgu: q })).sonuc[0].olculer[0], 'paketleme', q);
  assert.equal((await A.calistir('hazir_eleman_katalog', { sorgu: 'konveyör' })).sonuc[0].tur, 'makine');
  assert.equal((await A.calistir('hazir_eleman_katalog', { sorgu: 'helikopter' })).sonuc.length, 0);
  assert.ok((await A.calistir('hazir_eleman_oner', { tur: 'makine', olcu: 'paketleme' }, 'k-mak')).durum.includes('onay'));
  assert.ok((await A.calistir('hazir_eleman_oner', { tur: 'makine', olcu: 'yok' }, 'k-mak2')).hata);
  assert.ok((await A.calistir('model_duzenleme_oner', { notes: 'x', ops: [] }, 'k3')).hata, 'boş öneri reddedilir');
  assert.ok((await A.calistir('parca_bilgisi', { id: 42 })).hata, 'olmayan parça');
});
t('öneri kartı: eski değerler gösterilir, model değişince parmak izi değişir', () => {
  const parts = [{ id: 1, name: 'Plaka', type: 'box', w: 100, x: 0 }];
  const s = oneriSatirlari({ ops: [{ action: 'set', id: 1, set: { w: 120 } }, { action: 'move', id: 1, dx: 15, dy: 0, dz: 0 }, { action: 'add', name: 'Delik', part: { type: 'cylinder', op: 'sub', d: 8, h: 10 } }, { action: 'delete', id: 7 }] }, parts, (p) => p.name);
  assert.equal(s[0], '✎ Plaka: genişlik 100 → 120'); assert.equal(s[1], '↔ Taşı: Plaka (X +15 mm)'); assert.ok(s[2].startsWith('➖ Oyuk / delik ekle: Delik')); assert.ok(s[3].startsWith('⚠'));
  const a = modelIzi(parts); parts[0].w = 101; assert.notEqual(a, modelIzi(parts));
  const frame = [{ id: 8, type: 'frame', fr: 'serbest', dg: [[0, 0], [100, 0]], ck: [[0, 1]], fd: 0 }];
  const f0 = modelIzi(frame); frame[0].dg[1][0] = 110; assert.notEqual(f0, modelIzi(frame), 'şase düğümü değişince öneri izi değişir');
  assert.ok(sonucMetni({ s: 'x'.repeat(50000) }).length <= 30020);
});


t('usta dili: istenen atölye ifadeleri ve şase analiz akışı sistem talimatında bulunur', () => {
  for (const phrase of ['alt profil diğer alt profile eşit değil', 'bu ayak kısa kalmış', 'masa sallanıyor', 'şunu ortala', 'delik kaymış', 'bu yamuk olmuş', 'üst kuşakları aynı yap', 'bu dayanır mı', 'ayakları 50 uzat', 'bir çapraz koy']) {
    assert.ok(SISTEM.includes(phrase), 'eksik ifade: ' + phrase);
  }
  assert.ok(ARACLAR.some((a) => a.name === 'sase_analiz'));
  assert.ok(ARACLAR.some((a) => a.name === 'hazir_eleman_katalog'));
  assert.ok(ARACLAR.some((a) => a.name === 'hazir_eleman_oner'));
  assert.ok(SISTEM.includes('motoru kutu') && SISTEM.includes('hazir_eleman_katalog'));
  assert.ok(ARAC_TURU.sase_analiz === 'okuma');
});

t('araç döngüsü: araç sonucundan sonra boş yanıt soruyu bitirir, konuşma geçerli kalır (eskiden "boş yanıt verdi" hatası)', async () => {
  const k = [U('ayak ekle')];
  let n = 0;
  const r = await soruCalistir(k, {
    gonder: async () => (++n === 1 ? { icerik: [{ type: 'text', text: 'Motor sacı burada.' }, { type: 'tool_use', id: 'toolu_g1', name: 'parca_goster', input: { id: 6 } }], bitis: 'tool_use' } : { icerik: [], bitis: 'end_turn' }),
    aracCalistir: async () => ({ durum: 'düğme gösterildi' }),
  });
  assert.equal(r.durum, 'bitti'); assert.equal(n, 2);
  const son = k.at(-1);
  assert.equal(son.role, 'assistant'); assert.ok(son.meta && son.meta.gizli, 'boş yanıt görünmez kayıt olarak kapanır');
  k.push(U('teşekkürler'));
  const m2 = mesajlarTemizle(istekMesajlari(k));
  // eski uygulama sürümü boş yanıtı boş mesaj olarak saklar: sunucu onu atlar, konuşma bozulmaz
  const eski = [U('a'), { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_e1', name: 'parca_goster', input: { id: 6 } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_e1', content: '{}' }] }, { role: 'assistant', content: [] }, U('b')];
  const me = mesajlarTemizle(eski);
  assert.ok(me.mesajlar && me.mesajlar.length === 3 && me.mesajlar[2].content.some((b) => b.type === 'tool_result') && me.mesajlar[2].content.some((b) => b.type === 'text'), 'eski boş yanıt atlanır: ' + JSON.stringify(me).slice(0, 300));
  assert.ok(m2.mesajlar, "sonraki soru sunucu temizleyicisinden geçer: " + m2.hata + JSON.stringify(k).slice(0, 600));
});
t('hazır eleman: konumlar listesiyle aynı eleman tek kartta birkaç yere (şasenin dört ayağı); bozuk konumlar reddedilir', async () => {
  const dugmeler = [];
  const A = aracKatmani({ baglamIzni: () => true, dugme: (...a) => dugmeler.push(a) });
  const konumlar = [{ x: -580, y: -100.8, z: -480 }, { x: 580, y: -100.8, z: -480 }, { x: -580, y: -100.8, z: 480 }, { x: 580, y: -100.8, z: 480 }];
  const r = await A.calistir('hazir_eleman_oner', { tur: 'ayak', olcu: 'M12', konumlar }, 'k-ayak');
  assert.equal(r.adet, 4); assert.ok(/tek kart/.test(r.durum));
  const v = dugmeler.at(-1)[1];
  assert.equal(v.yerler.length, 4); assert.deepEqual(v.yerler[1], { x: 580, y: -100.8, z: -480 }); assert.match(v.ad, /× 4/);
  assert.ok((await A.calistir('hazir_eleman_oner', { tur: 'ayak', olcu: 'M12', konumlar: [{ a: 1 }] }, 'k-bos')).hata);
  assert.ok(ARACLAR.find((a) => a.name === 'hazir_eleman_oner').input_schema.properties.konumlar, 'sunucu tarifinde konumlar var');
  assert.ok(/AYARLI MAKİNE AYAĞI/.test(SISTEM) && /"no"/.test(SISTEM), 'sistem: ayak = ayarlı ayak, parçalar çip numarasıyla');
});

let ok = 0;
for (const [n, f] of tests) { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { console.log('HATA ' + n + '\n     ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } }
console.log(ok + '/' + tests.length + ' geçti');
