// Çalıştır: node tests/saldiri-dosya.test.mjs
// Kontrollü saldırı senaryoları — zararlı dosyalar, ZIP / gzip bombası, ZIP yol aşımı, prototype pollution.
// Gerçek kullanıcı verisine ve ağa dokunmaz; her zararlı ağ dosyası ayrı süreçte, 256 MB bellek ve süre sınırıyla denenir
// (çökme, bellek taşması ya da donma = açık). Her senaryo, düzeltilen bir açığın geri gelmemesi için regresyon testidir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GIRDILER } from './saldiri/dosya-girdileri.mjs';
import * as Y from '../yedek/cekirdek.js';
import { migrate as txMigrate } from '../tx/model.js';
import { migrate as aykMigrate, createProject as aykYeni } from '../ayk/model.js';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
// tools/ derlenmiş kopyaya (dist/) girmez: Python yardımcısı depo kökünden aranır
const KOK = [path.resolve(BURASI, '..'), path.resolve(BURASI, '../..')].find((k) => fs.existsSync(path.join(k, 'tools', 'guvenli_zip.py')));

let n = 0;
const sonuc = [];
const t = async (ad, f) => {
  try { await f(); n++; console.log('ok    ' + ad); }
  catch (e) { console.log('FAIL  ' + ad + '\n      ' + e.message); process.exitCode = 1; }
};
const bekle = (k, ne) => { if (!k) throw new Error(ne); };

// ---------- 1) zararlı ağ dosyaları (STL / PLY / OBJ / GLB) ----------
function kos(ad) {
  const r = spawnSync(process.execPath, ['--max-old-space-size=256', path.join(BURASI, 'saldiri', 'dosya-girdileri.mjs'), ad], { encoding: 'utf8', timeout: 20000 });
  const satir = (r.stdout || '').split('\n').find((l) => l.startsWith('SONUC ')) || '';
  return { r, satir, durum: r.error && r.error.code === 'ETIMEDOUT' ? 'donma' : r.status !== 0 ? 'çökme (çıkış ' + r.status + ', ' + ((r.stderr || '').match(/heap out of memory|FATAL[^\n]*/) || ['?'])[0] + ')' : satir };
}
const REDDEDILMELI = Object.keys(GIRDILER).filter((k) => !k.startsWith('saglam_') && k !== 'stl_nan_sonsuz');
for (const ad of REDDEDILMELI) {
  await t('zararlı dosya reddedilir, uygulama çökmez / donmaz: ' + ad, () => {
    const { durum, satir } = kos(ad);
    bekle(satir.startsWith('SONUC ' + ad + ' red acik'), 'beklenen: açık bir hata ile red; olan: ' + durum);
  });
}
await t('zararlı dosya: NaN / sonsuz sayılı üçgenler atılır, sağlamları açılır', () => {
  const { durum } = kos('stl_nan_sonsuz');
  bekle(/^SONUC stl_nan_sonsuz kabul 1$/.test(durum), durum);
});
for (const [ad, beklenen] of [['saglam_ply', 3], ['saglam_obj', 2], ['saglam_glb', 1]]) {
  await t('önlemler sağlam dosyayı reddetmez: ' + ad, () => {
    const { durum } = kos(ad);
    bekle(durum === `SONUC ${ad} kabul ${beklenen}`, durum);
  });
}

// ---------- 2) gzip bombası (bulut yedeği) ----------
await t('gzip bombası: açılmış boyut sınırı aşılınca yedek reddedilir (bellek tükenmez)', async () => {
  const bomba = zlib.gzipSync(Buffer.alloc(64 * 1024 * 1024), { level: 9 });   // 64 MB sıfır → ~64 KB
  bekle(bomba.length < 200 * 1024, 'bomba küçük olmalı');
  let hata = null;
  try { await Y.paketAc(new Uint8Array(bomba), { enCok: 8 * 1024 * 1024 }); } catch (e) { hata = e; }
  bekle(hata && /çok büyük/.test(hata.message), 'reddedilmedi: ' + (hata && hata.message));
});
await t('gzip bombası: varsayılan sınır makul (≤ 400 MB) ve gerçek yedek açılır', async () => {
  bekle(Y.EN_BUYUK_ACIK <= 400 * 1024 * 1024, 'sınır');
  const p = await Y.topla({ ls: { get: (k) => (k === Y.LS_PROJELER ? JSON.stringify({ a: { data: '{"parts":[]}', at: 1 } }) : null) } });
  const ac = await Y.paketAc(await Y.paketle(p));
  bekle(ac.tur === Y.TUR && ac.ls[Y.LS_PROJELER], 'gerçek yedek');
});
await t('gzip: sınırdan büyük sıkıştırılmış dosya açılmadan reddedilir', async () => {
  let hata = null;
  try { await Y.paketAc(new Uint8Array(Y.EN_BUYUK + 1)); } catch (e) { hata = e; }
  bekle(hata && /çok büyük/.test(hata.message), String(hata && hata.message));
});

// ---------- 3) prototype pollution ----------
const kirliMi = () => ({}).kirli !== undefined || Object.prototype.kirli !== undefined || ({}).constructor !== Object;
const ZEHIR = ['{"__proto__":{"kirli":1}}', '{"constructor":{"prototype":{"kirli":1}}}'];
await t('prototype pollution: tekstil projesi içe aktarma zehirli anahtarı reddeder', () => {
  for (const z of ZEHIR) {
    const p = JSON.parse(z); p.kind = 'cizim-atolyesi/tekstil'; p.schema = 1;
    let red = false; try { txMigrate(JSON.stringify(p)); } catch (e) { red = /geçersiz alan|tekstil projesi/.test(e.message); }
    bekle(red && !kirliMi(), 'tekstil: ' + z);
  }
});
await t('prototype pollution: ayakkabı projesi içe aktarma zehirli anahtarı reddeder (iç içe de)', () => {
  const temel = aykYeni({ name: 'deneme' }, 1);
  for (const yol of [(p) => { p.__proto__zehir = 1; }, (p) => { p.layers = JSON.parse('{"__proto__":{"kirli":1}}'); }, (p) => { p.future = JSON.parse('{"constructor":{"prototype":{"kirli":1}}}'); }]) {
    const p = JSON.parse(JSON.stringify(temel)); yol(p);
    const metin = JSON.stringify(p).replace('"__proto__zehir":1', '"__proto__":{"kirli":1}');
    let red = false; try { aykMigrate(metin); } catch (e) { red = /geçersiz alan/.test(e.message); }
    bekle(red && !kirliMi(), 'ayakkabı: ' + metin.slice(0, 80));
  }
  bekle(aykMigrate(JSON.stringify(temel)).name === 'deneme', 'temiz proje açılır');
});
await t('prototype pollution: bulut yedeği birleştirme genel nesneleri kirletmez', async () => {
  const depo = new Map();
  const ls = { get: (k) => (depo.has(k) ? depo.get(k) : null), set: (k, v) => depo.set(k, v) };
  const paket = { tur: Y.TUR, v: 1, at: 1, ls: { [Y.LS_PROJELER]: '{"__proto__":{"data":"x","kirli":1},"constructor":{"prototype":{"kirli":1},"data":"y"}}', 'cizim:settings': '{"__proto__":{"kirli":1}}' }, idb: {} };
  await Y.birlestir(paket, { ls });
  bekle(!kirliMi(), 'kirlendi');
});

// ---------- 4) ZIP yol aşımı ve ZIP bombası (telefondan gelen tarama paketi, tools/guvenli_zip.py) ----------
const py = spawnSync('python3', ['-c', 'import zipfile'], { encoding: 'utf8' });
if (py.status !== 0 || !KOK) console.log('atlandı: python3 ya da tools/ yok (ZIP senaryoları)');
else {
  const pyKos = (kod) => spawnSync('python3', ['-B', '-I', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KOK, 'tools'))})\n` + kod], { encoding: 'utf8', timeout: 60000 });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saldiri-zip-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
  await t('ZIP yol aşımı: ../, mutlak yol, sürücü harfi ve ters bölülü adlar reddedilir; dışarı dosya yazılmaz', () => {
    const r = pyKos(`
import os, zipfile, guvenli_zip as G
tmp = ${JSON.stringify(tmp)}
for i, ad in enumerate(['../kacak.txt', '/tmp/kacak-mutlak.txt', 'C:/kacak.txt', '..\\\\kacak.txt', 'a/../../kacak.txt']):
    p = os.path.join(tmp, 'z%d.zip' % i)
    with zipfile.ZipFile(p, 'w') as z:
        z.writestr('bilgi.json', '{}'); z.writestr(ad, 'zararli')
    try:
        G.cikar(p, os.path.join(tmp, 'cik%d' % i)); print('ACIK', ad)
    except G.GuvensizPaket:
        pass
print('KACAK', os.path.exists(os.path.join(tmp, 'kacak.txt')) or os.path.exists('/tmp/kacak-mutlak.txt'))
print('TAMAM')`);
    bekle(r.status === 0 && /TAMAM/.test(r.stdout) && !/ACIK/.test(r.stdout) && /KACAK False/.test(r.stdout), r.stdout + r.stderr);
  });
  await t('ZIP bombası: aşırı sıkıştırılmış üye açılmadan reddedilir', () => {
    const r = pyKos(`
import os, zipfile, guvenli_zip as G
p = os.path.join(${JSON.stringify(tmp)}, 'bomba.zip')
with zipfile.ZipFile(p, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('bilgi.json', '{}')
    with z.open('kare.jpg', 'w', force_zip64=True) as f:
        b = bytes(1 << 20)
        for _ in range(300): f.write(b)
print('boyut', os.path.getsize(p))
try:
    G.cikar(p, os.path.join(${JSON.stringify(tmp)}, 'bomba')); print('ACIK')
except G.GuvensizPaket as e:
    print('RED', e)
try:
    G.ac(p)('kare.jpg'); print('ACIK2')
except G.GuvensizPaket as e:
    print('RED2')`);
    bekle(r.status === 0 && /RED /.test(r.stdout) && /RED2/.test(r.stdout) && !/ACIK/.test(r.stdout), r.stdout + r.stderr);
  });
  await t('klasör paketi: bilgi.json\'daki ad klasör dışını (../, mutlak, bağlantı) okuyamaz; normal ad okunur', () => {
    const r = pyKos(`
import os, guvenli_zip as G
k = os.path.join(${JSON.stringify(tmp)}, 'paket'); os.makedirs(os.path.join(k, 'kare'), exist_ok=True)
open(os.path.join(k, 'kare', 'a.jpg'), 'w').write('x')
os.symlink('/etc', os.path.join(k, 'bag'))
for ad in ['../../etc/passwd', '/etc/passwd', 'bag/passwd', 'kare/../../x']:
    try:
        G.yol(k, ad); print('ACIK', ad)
    except G.GuvensizPaket:
        pass
print('NORMAL', os.path.exists(G.yol(k, 'kare/a.jpg')))`);
    bekle(r.status === 0 && !/ACIK/.test(r.stdout) && /NORMAL True/.test(r.stdout), r.stdout + r.stderr);
  });
  await t('tarama araçları güvenli okuyucuyu kullanır (extractall / os.path.join(kök, ad) doğrudan yok)', () => {
    for (const f of ['tools/fotogrametri/isle.py', 'tools/lumen/analiz.py']) {
      const s = fs.readFileSync(path.join(KOK, f), 'utf8');
      bekle(/guvenli_zip/.test(s) && !/\.extractall\(/.test(s) && !/os\.path\.join\(k(ok|aynak), (n|k\[)/.test(s), f);
    }
  });
}

console.log(process.exitCode ? 'Başarısız var' : `${n}/${n} geçti`);
