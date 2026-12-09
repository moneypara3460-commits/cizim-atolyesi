// Çalıştır: node tests/yedek.test.mjs
// Bulut proje yedeği (yedek/cekirdek.js): paket toplama, içerik sayımı, sıkıştırma ve açma, doğrulama, değişiklik özeti
// ve geri yüklemede birleştirme (telefondaki hiçbir iş silinmez ya da üstüne yazılmaz).
import assert from 'node:assert/strict';
import * as C from '../yedek/cekirdek.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);

const lsYap = (o = {}) => { const m = new Map(Object.entries(o)); return { m, get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => m.set(k, String(v)) }; };
const idbYap = (o = []) => { const m = new Map(o.map(([k, v]) => [k, JSON.parse(JSON.stringify(v))])); return { m, entries: async () => [...m.entries()].map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]), set: async (k, v) => { m.set(k, JSON.parse(JSON.stringify(v))); } }; };
const snap = (n) => JSON.stringify({ parts: Array.from({ length: n }, (_, i) => ({ id: i + 1, type: 'box' })), sel: 0, nextId: n + 1 });
const proje = (n, at = 1) => ({ data: snap(n), at });
const tx = (id, name, mod = 1) => ({ id, name, type: 'tisort', rev: 1, modified: mod });
const ZAMAN = Date.UTC(2026, 11, 9, 20, 0);

function telefon() {
  return {
    ls: lsYap({
      'cizim:projects': JSON.stringify({ Masa: proje(3), Raf: proje(2) }),
      'cizim:auto': JSON.stringify({ snap: snap(3), projName: 'Masa' }),
      'cizim:2d': JSON.stringify({ ents: [{ t: 'line' }], layers: [{}] }),
      'cizim:settings': '{"grid":10}',
      'cizim:oturum': '{"access_token":"GIZLI"}', 'cizim:erisim': '{}', 'cizim:cetvel': '{"pxMm":6}', 'cizim:muhendis:v1': '[]',
    }),
    idb: {
      'cizim-tx': idbYap([['p:a1', tx('a1', 'Tişört')], ['r:a1', [{ rev: 1, at: 1, data: tx('a1', 'Tişört') }]]]),
      'cizim-ayk': idbYap([['p:b1', { id: 'b1', name: 'Derby', pieces: [], modified: 1 }], ['lib:materials', [{ id: 'm1', name: 'Deri' }]]]),
    },
  };
}

t('Toplama: bütün bölümler pakete girer; oturum, erişim, cetvel kalibrasyonu ve AI sohbeti GİRMEZ', async () => {
  const T = telefon();
  const p = await C.topla({ ls: T.ls, idb: T.idb, now: ZAMAN, cihaz: 'c1' });
  assert.equal(p.tur, C.TUR); assert.equal(p.v, C.SURUM); assert.equal(p.at, ZAMAN); assert.equal(p.cihaz, 'c1');
  assert.deepEqual(Object.keys(p.ls).sort(), ['cizim:2d', 'cizim:auto', 'cizim:projects', 'cizim:settings']);
  const metin = JSON.stringify(p);
  for (const yasak of ['GIZLI', 'cizim:oturum', 'cizim:erisim', 'cizim:cetvel', 'cizim:muhendis']) assert.ok(!metin.includes(yasak), yasak + ' yedeğe girmemeli');
  assert.equal(p.idb['cizim-tx'].length, 2); assert.equal(p.idb['cizim-ayk'].length, 2);
  const c = C.icerik(p);
  assert.deepEqual({ ...c }, { makine: 2, sonCalisma: 3, ikiBoyut: true, tekstil: 1, ayakkabi: 1, toplam: 6 });
  assert.equal(C.icerikYazi(c), '2 makine projesi, 1 tekstil projesi, 1 ayakkabı projesi, son çalışma (3 parça), 2B çizim');
});

t('Boş telefon: içerik 0 (boş yedek hesaptakini ezmesin diye yüklenmez); boş 2B ve parçasız son çalışma sayılmaz', async () => {
  const p = await C.topla({ ls: lsYap({ 'cizim:auto': JSON.stringify({ snap: snap(0) }), 'cizim:2d': '{"ents":[],"layers":[]}', 'cizim:settings': '{}' }), idb: { 'cizim-tx': idbYap() } });
  assert.equal(C.icerik(p).toplam, 0); assert.equal(C.icerikYazi(C.icerik(p)), 'proje yok');
  assert.ok(!p.idb['cizim-tx'], 'boş veritabanı pakete eklenmez');
});

t('Sıkıştır / aç: gzip ile küçülür, aynen geri gelir; sıkıştırılmamış JSON da açılır; başka dosya ve bozuk veri reddedilir', async () => {
  const T = telefon();
  const p = await C.topla({ ls: T.ls, idb: T.idb, now: ZAMAN });
  p.ls['cizim:projects'] = JSON.stringify({ Büyük: { data: snap(400), at: 1 } });
  const b = await C.paketle(p);
  assert.equal(b[0], 0x1f); assert.equal(b[1], 0x8b);
  assert.ok(b.length < JSON.stringify(p).length / 5, 'tekrarlı veri en az 5 kat küçülür: ' + b.length);
  assert.deepEqual(await C.paketAc(b), p);
  assert.deepEqual(await C.paketAc(new TextEncoder().encode(JSON.stringify(p))), p, 'düz JSON');
  await assert.rejects(C.paketAc(new TextEncoder().encode('{"a":1}')), /Çizim Atölyesi yedeği değil/);
  await assert.rejects(C.paketAc(new TextEncoder().encode('bozuk')), /bozuk/);
  await assert.rejects(C.paketAc(new TextEncoder().encode(JSON.stringify({ ...p, v: 99 }))), /daha yeni bir sürümüyle/);
  await assert.rejects(C.paketAc(new TextEncoder().encode(JSON.stringify({ ...p, ls: { 'cizim:oturum': 'x' } }))), /bozuk/, 'izinsiz anahtar yazılamaz');
  await assert.rejects(C.paketAc(new TextEncoder().encode(JSON.stringify({ ...p, idb: { 'baska-db': [] } }))), /bozuk/);
});

t('Değişiklik özeti: zaman ve cihaz değişince aynı, proje değişince farklı', async () => {
  const T = telefon();
  const a = await C.topla({ ls: T.ls, idb: T.idb, now: 1, cihaz: 'x' });
  const b = await C.topla({ ls: T.ls, idb: T.idb, now: 2, cihaz: 'y' });
  assert.equal(await C.parmakIzi(a), await C.parmakIzi(b));
  T.ls.set('cizim:projects', JSON.stringify({ Masa: proje(4) }));
  const c = await C.topla({ ls: T.ls, idb: T.idb, now: 3 });
  assert.notEqual(await C.parmakIzi(a), await C.parmakIzi(c));
  assert.match(await C.parmakIzi(a), /^[0-9a-f]{64}$/);
});

t('Geri yükleme, yeni kurulum (boş telefon): her şey aynen geri gelir', async () => {
  const T = telefon();
  const p = await C.topla({ ls: T.ls, idb: T.idb, now: ZAMAN });
  const ls = lsYap(), idb = { 'cizim-tx': idbYap(), 'cizim-ayk': idbYap() };
  const r = await C.birlestir(p, { ls, idb });
  assert.deepEqual(r.makine, { eklendi: 2, kopya: 0, ayni: 0 });
  assert.equal(r.sonCalisma, 'yerine'); assert.equal(r.ikiBoyut, 'yerine');
  assert.deepEqual(r.tekstil, { eklendi: 1, kopya: 0, ayni: 0 }); assert.deepEqual(r.ayakkabi, { eklendi: 1, kopya: 0, ayni: 0 });
  assert.equal(ls.get('cizim:projects'), T.ls.get('cizim:projects'));
  assert.equal(ls.get('cizim:auto'), T.ls.get('cizim:auto'));
  assert.equal(ls.get('cizim:settings'), '{"grid":10}');
  assert.deepEqual(idb['cizim-tx'].m.get('r:a1'), T.idb['cizim-tx'].m.get('r:a1'), 'revizyonlar da gelir');
  assert.deepEqual(idb['cizim-ayk'].m.get('lib:materials'), [{ id: 'm1', name: 'Deri' }]);
  assert.equal(ls.get('cizim:oturum'), null);
  assert.equal(C.icerik(await C.topla({ ls, idb })).toplam, 6);
  assert.match(C.sonucYazi(r), /2 makine projesi eklendi; 1 tekstil projesi eklendi; 1 ayakkabı projesi eklendi; son çalışma geri geldi; 2B çizim geri geldi/);
});

t('Geri yükleme, dolu telefon: hiçbir şey silinmez / ezilmez; farklı olanlar "(yedek gg.aa)" ekiyle ayrıca eklenir', async () => {
  const T = telefon();
  const p = await C.topla({ ls: T.ls, idb: T.idb, now: ZAMAN });
  const ls = lsYap({
    'cizim:projects': JSON.stringify({ Masa: proje(9), Yeni: proje(1), Kopya: proje(2) }),   // Masa farklı, Raf yok ama "Kopya" adıyla aynısı var
    'cizim:auto': JSON.stringify({ snap: snap(7) }),
    'cizim:2d': JSON.stringify({ ents: [{ t: 'circle' }], layers: [{}] }),
    'cizim:settings': '{"grid":5}',
  });
  const idb = { 'cizim-tx': idbYap([['p:a1', tx('a1', 'Tişört', 99)]]), 'cizim-ayk': idbYap([['p:b1', { id: 'b1', name: 'Derby', pieces: [], modified: 1 }], ['lib:materials', [{ id: 'm2', name: 'Süet' }]]]) };
  const r = await C.birlestir(p, { ls, idb });
  const pr = JSON.parse(ls.get('cizim:projects'));
  assert.equal(pr.Masa.data, snap(9), 'telefondaki Masa korunur');
  assert.equal(pr['Masa (yedek 09.12)'].data, snap(3), 'yedekteki Masa ayrıca eklenir');
  assert.ok(!pr.Raf, 'aynı içerik başka adla zaten var: tekrar eklenmez');
  assert.equal(pr.Yeni.data, snap(1));
  assert.deepEqual(r.makine, { eklendi: 0, kopya: 1, ayni: 1 });
  assert.equal(JSON.parse(ls.get('cizim:auto')).snap, snap(7), 'telefondaki son çalışma korunur');
  assert.equal(r.sonCalisma, 'ayni', 'yedekteki son çalışma "Masa (yedek)" olarak zaten eklendi');
  assert.equal(r.ikiBoyut, 'korundu'); assert.match(ls.get('cizim:2d'), /circle/);
  assert.equal(ls.get('cizim:settings'), '{"grid":5}', 'ayar ezilmez');
  assert.equal(idb['cizim-tx'].m.get('p:a1').modified, 99, 'telefondaki tekstil projesi korunur');
  const kop = [...idb['cizim-tx'].m.keys()].find((k) => k.startsWith('p:a1-y'));
  assert.ok(kop, 'farklı tekstil projesi yeni kimlikle eklenir');
  const kp = idb['cizim-tx'].m.get(kop);
  assert.equal(kp.id, kop.slice(2)); assert.equal(kp.name, 'Tişört (yedek 09.12)');
  assert.equal(idb['cizim-tx'].m.get('r:' + kp.id)[0].data.id, kp.id, 'revizyon kopyası da yeni kimliği taşır (eski revizyona dönüş asıl projeyi ezmez)');
  assert.deepEqual(r.ayakkabi, { eklendi: 0, kopya: 0, ayni: 1 });
  assert.deepEqual(idb['cizim-ayk'].m.get('lib:materials').map((m) => m.id), ['m2', 'm1'], 'eksik malzeme eklenir, var olan korunur');
  // ikinci kez geri yüklemek yeni kopya üretmez
  const r2 = await C.birlestir(p, { ls, idb });
  assert.deepEqual(r2.makine, { eklendi: 0, kopya: 0, ayni: 2 }); assert.deepEqual(r2.tekstil, { eklendi: 0, kopya: 0, ayni: 1 });
  assert.equal(Object.keys(JSON.parse(ls.get('cizim:projects'))).length, 4);
});

t('Geri yükleme: telefondaki son çalışma farklıysa yedekteki "Son çalışma (yedek)" projesi olur', async () => {
  const p = await C.topla({ ls: lsYap({ 'cizim:auto': JSON.stringify({ snap: snap(5) }) }), now: ZAMAN });
  const ls = lsYap({ 'cizim:auto': JSON.stringify({ snap: snap(2) }) });
  const r = await C.birlestir(p, { ls });
  assert.equal(r.sonCalisma, 'proje');
  assert.equal(JSON.parse(ls.get('cizim:projects'))['Son çalışma (yedek 09.12)'].data, snap(5));
  assert.equal(JSON.parse(ls.get('cizim:auto')).snap, snap(2));
  assert.match(C.sonucYazi(r), /Son çalışma \(yedek\)/);
  assert.equal(C.sonucYazi(await C.birlestir(p, { ls })), 'Yedekteki her şey telefonda zaten var, değişiklik yapılmadı.');
});

t('Büyük paket: revizyon geçmişi çıkarılır, projeler kalır', async () => {
  const T = telefon();
  const p = await C.topla({ ls: T.ls, idb: T.idb });
  const q = C.revizyonsuz(p);
  assert.equal(q.revizyonsuz, true);
  assert.deepEqual(q.idb['cizim-tx'].map(([k]) => k), ['p:a1']);
  assert.equal(C.icerik(q).tekstil, 1);
  assert.equal(p.idb['cizim-tx'].length, 2, 'asıl paket değişmez');
});

t('Sunucu dosya adları: yalnız son / once / gun-0..6; adlar Türkçe', () => {
  for (const ok of ['son.gz', 'once.gz', 'gun-0.gz', 'gun-6.gz']) assert.ok(C.YUVA_DESENI.test(ok), ok);
  for (const no of ['gun-7.gz', 'son.json', '../son.gz', 'x/son.gz', 'son.gz.gz']) assert.ok(!C.YUVA_DESENI.test(no), no);
  assert.equal(C.gunYuvasi(Date.UTC(2026, 11, 9, 12)), 'gun-3');
  assert.equal(C.yuvaAdi('gun-3.gz'), 'Çarşamba günü yedeği'); assert.equal(C.yuvaAdi('son'), 'En son yedek'); assert.equal(C.yuvaAdi('once'), 'Önceki kurulumdan kalan yedek');
  assert.equal(C.boyutYazi(500), '500 B'); assert.equal(C.boyutYazi(2048), '2 KB'); assert.equal(C.boyutYazi(1572864), '1,5 MB');
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + '\n     ' + (e && e.stack || e)); } }
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
if (fail) process.exit(1);
