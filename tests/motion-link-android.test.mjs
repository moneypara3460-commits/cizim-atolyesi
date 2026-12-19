// Çalıştır: node tests/motion-link-android.test.mjs
// MOTION LINK — Android katmanı. (1) Web tarafı (tasima-android.js) ile yerel eklentinin (mobil/yerel/SaatBaglanti.java)
// sözleşmesi: yöntem ve olay adları, UUID'ler, firmware servisine yazma yolu olmaması, Play uyumluluğu için izin / donanım
// bildirimleri. (2) Sahte Capacitor eklentisiyle bağlantı yöneticisi: saate base64 ile giden baytlar, kopma, yeniden bağlanma.
// Gerçek telefon ve gerçek saat DEĞİLDİR; Java derlemesi GitHub Actions'taki Android işinde yapılır.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AndroidTasima, androidEklentisi } from '../motion-link/tasima-android.js';
import { SaatBaglantisi } from '../motion-link/baglanti.js';
import { NUS, BATARYA, FIRMWARE_SERVISI } from '../motion-link/suruculer.js';
import { base64ten, hexe } from '../motion-link/protokol.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
// Yayın derlemesinde (dist) mobil/ klasörü yoktur: orada Java / manifest sözleşme testleri atlanır, JS testleri çalışır.
const JAVA_YOL = new URL('../mobil/yerel/SaatBaglanti.java', import.meta.url);
const MOBIL = fs.existsSync(JAVA_YOL);
const JAVA = MOBIL ? fs.readFileSync(JAVA_YOL, 'utf8') : '';
const JS = fs.readFileSync(new URL('../motion-link/tasima-android.js', import.meta.url), 'utf8');
const HAZIRLA = MOBIL ? fs.readFileSync(new URL('../mobil/hazirla.mjs', import.meta.url), 'utf8') : '';
const tm = (n, f) => { if (MOBIL) t(n, f); else console.log('atlandı (mobil/ bu ağaçta yok): ' + n); };

tm('Yöntem ve olay adları iki tarafta aynı', () => {
  const yontemler = [...JAVA.matchAll(/@PluginMethod\s+public void (\w+)\(PluginCall/g)].map((m) => m[1]).sort();
  assert.deepEqual(yontemler, ['baglan', 'bataryaOku', 'durum', 'izinIste', 'kes', 'taraBaslat', 'taraDurdur', 'yaz']);
  const kullanilan = [...new Set([...JS.matchAll(/this\.E\.(\w+)\(/g)].map((m) => m[1]))].filter((x) => x !== 'addListener').sort();
  for (const y of kullanilan) assert.ok(yontemler.includes(y), 'Java\'da yok: ' + y);
  const olaylar = [...new Set([...JAVA.matchAll(/notifyListeners\("(\w+)"/g)].map((m) => m[1]))].sort();
  assert.deepEqual(olaylar, ['baglanti', 'batarya', 'cihaz', 'taramaBitti', 'veri']);
  for (const o of [...JS.matchAll(/addListener\('(\w+)'/g)].map((m) => m[1])) assert.ok(olaylar.includes(o), 'Java bu olayı yaymıyor: ' + o);
  assert.match(JAVA, /@CapacitorPlugin\(\s*name = "SaatBaglanti"/);
});
tm('UUID\'ler sürücüyle aynı; yazma hedefi sabit; firmware servisine yazma yolu yok', () => {
  const uuid = (ad) => (JAVA.match(new RegExp(ad + ' = UUID\\.fromString\\("([^"]+)"\\)')) || [])[1];
  assert.equal(uuid('NUS_SERVIS'), NUS.servis); assert.equal(uuid('NUS_YAZ'), NUS.yaz); assert.equal(uuid('NUS_DINLE'), NUS.dinle);
  assert.equal(uuid('BATARYA_SERVIS'), BATARYA.servis); assert.equal(uuid('BATARYA_SEVIYE'), BATARYA.ozellik);
  assert.equal(uuid('FIRMWARE_SERVIS'), FIRMWARE_SERVISI);
  // yazilabilir(): firmware → false, yalnız NUS + yazma özelliği → true
  const y = JAVA.slice(JAVA.indexOf('static boolean yazilabilir'), JAVA.indexOf('private BluetoothAdapter adaptor'));
  assert.match(y, /FIRMWARE_SERVIS\.equals\(servis\)\) return false/);
  assert.match(y, /return NUS_SERVIS\.equals\(servis\) && NUS_YAZ\.equals\(ozellik\)/);
  // özelliğe yazma yalnız yazGatt içinde; yazGatt yalnız yaz() içinde, yazilabilir() denetimiyle çağrılır
  assert.equal((JAVA.match(/\.writeCharacteristic\(/g) || []).length, 2, 'writeCharacteristic yalnız yazGatt içinde (yeni + eski API)');
  assert.equal((JAVA.match(/yazGatt\(/g) || []).length, 2, 'tanım + tek çağrı');
  const yaz = JAVA.slice(JAVA.indexOf('public void yaz(PluginCall call)'), JAVA.indexOf('private static boolean yazGatt'));
  assert.match(yaz, /!yazilabilir\(rx\.getService\(\)\.getUuid\(\), rx\.getUuid\(\)\)/);
  assert.match(yaz, /!yazilabilir\(hedef\.getService\(\)\.getUuid\(\), hedef\.getUuid\(\)\)\) return false/);
  assert.match(yaz, /veri\.length > mtu - 3/, 'MTU sınırı');
  assert.ok(!/call\.getString\("(servis|ozellik|uuid)"/.test(JAVA), 'web kodu hedef servis / özellik veremez');
  // tanımlayıcı yazımı (bildirim açma) firmware servisinde yapılmaz
  assert.match(JAVA, /if \(FIRMWARE_SERVIS\.equals\(s\)\) return false;/);
  assert.equal((JAVA.match(/\.writeDescriptor\(/g) || []).length, 2);
});
tm('İzinler: Android 12+ yakın cihaz (konum için değil), Android 11- konum yalnız eski sürümlerde; donanım zorunlu değil', () => {
  assert.match(JAVA, /alias = "ble", strings = \{ Manifest\.permission\.BLUETOOTH_SCAN, Manifest\.permission\.BLUETOOTH_CONNECT \}/);
  assert.match(JAVA, /alias = "konum", strings = \{ Manifest\.permission\.ACCESS_FINE_LOCATION \}/);
  assert.match(JAVA, /Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.S \? "ble" : "konum"/);
  assert.match(HAZIRLA, /BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation"/);
  assert.match(HAZIRLA, /ACCESS_FINE_LOCATION" android:maxSdkVersion="30"/);
  for (const f of ['bluetooth', 'bluetooth_le', 'location', 'location.gps', 'location.network'])
    assert.match(HAZIRLA, new RegExp(`android\\.hardware\\.${f.replace('.', '\\.')}" android:required="false"`), f + ' zorunlu olmamalı');
  assert.match(HAZIRLA, /\+ '\\n' \+ BLE_IZINLERI\);/, 'izinler manifeste ekleniyor');
});

/* ---------- sahte Capacitor eklentisi ---------- */
function sahteEklenti() {
  const D = new Map(), cagri = [];
  const E = {
    cagri, yazilan: [],
    addListener: async (ad, fn) => { if (!D.has(ad)) D.set(ad, new Set()); D.get(ad).add(fn); return { remove: () => D.get(ad).delete(fn) }; },
    yay: (ad, d) => { for (const f of D.get(ad) || []) f(d); },
    durum: async () => ({ ble: true, acik: true, izin: true }),
    izinIste: async () => ({ verildi: true }),
    taraBaslat: async (o) => { cagri.push(['taraBaslat', o]); setTimeout(() => { E.yay('cihaz', { adres: 'AC:82:51:00:04:43', ad: 'T-BEAT', rssi: -60, servisler: [] }); E.yay('taramaBitti', {}); }, 1); },
    taraDurdur: async () => { cagri.push(['taraDurdur']); },
    baglan: async (o) => { cagri.push(['baglan', o]); if (E.reddet) throw new Error('GATT 133'); return { mtu: 247, ozellikler: { [NUS.servis]: [NUS.yaz, NUS.dinle], [FIRMWARE_SERVISI]: ['5833ff02-9b8b-5191-6142-22a4536ef123'] } }; },
    yaz: async (o) => { E.yazilan.push(base64ten(o.veri)); },
    bataryaOku: async () => ({}),
    kes: async () => { cagri.push(['kes']); },
  };
  return E;
}
t('Eklenti yalnız Android uygulamasında seçilir', () => {
  assert.equal(androidEklentisi(null), null);
  assert.equal(androidEklentisi({ Capacitor: { isNativePlatform: () => false, Plugins: { SaatBaglanti: {} } } }), null);
  assert.equal(androidEklentisi({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { SaatBaglanti: {} } } }), null);
  const p = {}; assert.equal(androidEklentisi({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { SaatBaglanti: p } } }), p);
});
t('Tarama → bağlanma (MTU anlaşması yok: 23) → doğrulanmış paketler 20 baytlık parçalarla base64 ile gider', async () => {
  const E = sahteEklenti(), A = new AndroidTasima(E), B = new SaatBaglantisi({ tasima: A, zaman: { setTimeout: (f) => setImmediate(f), clearTimeout: () => {} }, simdi: () => new Date(2026, 11, 19, 20, 5, 7).getTime() });
  const bulunan = await new Promise((r) => { const l = []; B.tara((c) => l.push(c), { sure: 5000, bitti: () => r(l) }); });
  assert.equal(bulunan.length, 1); assert.equal(bulunan[0].uygun, true); assert.equal(bulunan[0].kimlik, 'AC:82:51:00:04:43');
  assert.deepEqual(E.cagri[0], ['taraBaslat', { sure: 5000 }]);
  assert.equal(await B.baglan(bulunan[0], { kullanici: true }), true);
  assert.deepEqual(E.cagri.find((c) => c[0] === 'baglan')[1], { adres: 'AC:82:51:00:04:43', mtu: 23 });
  assert.equal(B.uyum.firmwareServisi, true, 'firmware servisi görülür ama kullanılmaz');
  assert.equal(B.mesajKapasitesi, 100);
  await B.titret({ durdurMs: 0 }); await B.mesaj('MERHABA');
  // Önce FitPro başlatma sırası (Gadgetbridge; dil hariç), sonra kullanıcının komutları
  assert.deepEqual(E.yazilan.map((p) => hexe(p)), ['CD000612010A000102', 'CD000912010100046B274147', 'CD00051A010A0000', 'CD00051A010C0000', 'CD00061201FF000101',
    'CD00051A01010000', 'CD00051A010F0000', 'CD00051A01100000', 'CD00052001020000', 'CD000612010B000101', 'CD000F120112000A0800004D455248414241']);
  assert.ok(B.gunluk.some((k) => /Başlatma sırası gönderildi/.test(k.metin)));
  // Saatin gönderdiği günlük adım özeti (gerçek saatin günlüğünden) DC ile onaylanır; tuşlar onaylanmaz
  E.yazilan.length = 0;
  E.yay('veri', { veri: Buffer.from('CD001115010C000C000000000E3100000D60003B', 'hex').toString('base64') });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(E.yazilan.map((p) => hexe(p)), ['DC00051501001401']);
  E.yazilan.length = 0;
  const tuslar = []; B.on('tus', (x) => tuslar.push(x.tus));
  for (const h of ['CD00061C010C000101', 'CD00061C010A000101', 'CD00061C010B000101', 'CD00061C0102000101', 'CD00061C0101000101'])
    E.yay('veri', { veri: Buffer.from(h, 'hex').toString('base64') });
  assert.deepEqual(tuslar, ['ileri', 'geri', 'oynat', 'kamera', 'telefonuBul']);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(E.yazilan.length, 0, 'tuş olayları onaylanmaz');
  const gelen = []; B.on('cerceve', (c) => gelen.push(c.cozum.komut));
  E.yay('veri', { veri: Buffer.from('CD0006120107000101', 'hex').toString('base64') });
  assert.deepEqual(gelen, [0x07]);
});
t('Eklentiden kopma olayı → yeniden bağlanma; batarya servisi yoksa batarya gösterilmez', async () => {
  const E = sahteEklenti(), A = new AndroidTasima(E);
  let zaman = null; const B = new SaatBaglantisi({ tasima: A, zaman: { setTimeout: (f) => { zaman = f; return 1; }, clearTimeout: () => {} } });
  await B.baglan({ kimlik: 'AC:82:51:00:04:43', ad: 'T-BEAT' }, { kullanici: true });
  assert.equal(B.batarya, null); assert.equal(B.uyum.batarya, false);
  E.yay('baglanti', { durum: 'koptu', kod: 8, neden: 'Saat menzil dışına çıktı' });
  assert.equal(B.durum, 'yeniden');
  zaman(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(B.durum, 'bagli');
  assert.equal(E.cagri.filter((c) => c[0] === 'baglan').length, 2);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
