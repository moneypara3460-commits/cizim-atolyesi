// Android paketini hazırlar. GitHub Actions'taki "Android" iş akışı çalıştırır (bilgisayar gerekmez).
//   node mobil/hazirla.mjs web      → dist/ (karıştırılmış yayın kopyası) → mobil/www, her sayfaya kopru.js eklenir
//   node mobil/hazirla.mjs android  → "npx cap add android" sonrası Android projesine kamera izni, giriş dönüş
//                                     adresi, sürüm numarası, simgeler ve açılış rengi işlenir
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MOBIL = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(MOBIL, '..');
const WWW = path.join(MOBIL, 'www');
const AND = path.join(MOBIL, 'android');
const SCHEME = 'com.cizimatolyesi.app';
const BG = '#0a1120';

function kopyala(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) kopyala(s, d); else fs.copyFileSync(s, d);
  }
}
function htmller(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) htmller(p, out); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
function degistir(file, eski, yeni) {
  const s = fs.readFileSync(file, 'utf8');
  if (!s.includes(eski)) throw new Error(`${path.relative(MOBIL, file)}: "${eski.slice(0, 60)}" bulunamadı`);
  fs.writeFileSync(file, s.replace(eski, yeni));
}

function web() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('Önce yayın derlemesi: node tools/build.mjs --obfuscate');
  fs.rmSync(WWW, { recursive: true, force: true });
  kopyala(dist, WWW);
  for (const d of ['tests', 'supabase', 'reports']) fs.rmSync(path.join(WWW, d), { recursive: true, force: true });
  fs.copyFileSync(path.join(MOBIL, 'kopru.js'), path.join(WWW, 'kopru.js'));
  kopyala(path.join(MOBIL, 'sayfalar'), WWW);   // yalnız uygulamada olan sayfalar (giriş ekranı)
  let n = 0;
  for (const f of htmller(WWW)) {
    const s = fs.readFileSync(f, 'utf8');
    if (!/<head>/i.test(s)) continue;
    // Uygulamanın kendi kodundan ÖNCE çalışmalı (indirme ve girişi yakalar); CSP script-src 'self' buna izin verir
    let t = s.replace(/<head>/i, '<head>\n<script src="/kopru.js"></script>');
    // Makine (yeni arayüz) üst çubuğu güvenli alanı hesaba katmıyor: uygulamada içerik durum çubuğunun altına girmesin
    if (path.relative(WWW, f) === path.join('yeni', 'index.html')) t = t.replace(', viewport-fit=cover', '');
    fs.writeFileSync(f, t);
    n++;
  }
  console.log(`www hazır: ${n} sayfaya köprü eklendi`);
}

// Motion Link (mobil/yerel/SaatBaglanti.java): akıllı saate Bluetooth Low Energy bağlantısı.
// Android 12+ (API 31): BLUETOOTH_SCAN (konum için kullanılmaz: neverForLocation) + BLUETOOTH_CONNECT.
// Android 11 ve öncesi: BLE taraması işletim sistemi kuralı gereği konum izni ister (yalnız bu sürümlerde, maxSdkVersion 30).
// Konum hiçbir yerde okunmaz / saklanmaz. Bluetooth ve konum donanımı ZORUNLU DEĞİL (required=false): Bluetooth'suz
// cihazlar ve tabletler Play'de düşmez (android.yml "Cihaz uyumluluğu" adımı bunu denetler).
export const BLE_IZINLERI = [
  '<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
  '<uses-feature android:name="android.hardware.bluetooth" android:required="false" />',
  '<uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />',
  '<uses-feature android:name="android.hardware.location" android:required="false" />',
  '<uses-feature android:name="android.hardware.location.gps" android:required="false" />',
  '<uses-feature android:name="android.hardware.location.network" android:required="false" />',
].map((s) => '    ' + s).join('\n');

function android() {
  const man = path.join(AND, 'app/src/main/AndroidManifest.xml');
  // Kamera (el ile kontrol, tarama, fotoğraftan model) ve mikrofon (tırlama dinleyici)
  degistir(man, '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />'
    // Tırlama dinleyici: WebView getUserMedia({ audio }) → Capacitor çalışma anında RECORD_AUDIO ister (ses cihazda işlenir)
    + '\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />'
    + '\n    <uses-permission android:name="android.permission.VIBRATE" />'
    + '\n' + BLE_IZINLERI);
  // Google girişinden dönüş: com.cizimatolyesi.app://giris
  const s = fs.readFileSync(man, 'utf8');
  const i = s.indexOf('</intent-filter>');
  if (i < 0) throw new Error('AndroidManifest: intent-filter yok');
  const ek = `</intent-filter>
            <intent-filter android:autoVerify="false">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${SCHEME}" android:host="giris" />
            </intent-filter>`;
  fs.writeFileSync(man, s.slice(0, i) + ek + s.slice(i + '</intent-filter>'.length));

  // Sesli komut: yerel ses tanıma eklentisi (WebView'da SpeechRecognition yok). Ses tanıma ekranını açabilmek için
  // Android 11+ paket görünürlüğü bildirimi; mikrofonu ses tanıma uygulaması kullanır, bizim izin istememiz gerekmez.
  const ms = fs.readFileSync(man, 'utf8');
  if (!ms.includes('</application>')) throw new Error('AndroidManifest: </application> yok');
  // Canlı 3B tarama: ARCore isteğe bağlı (AR desteklemeyen telefonlara da kurulur), tarama ekranı dikey
  const arEk = '    <meta-data android:name="com.google.ar.core" android:value="optional" />\n'
    + '        <activity android:name=".ArTaramaActivity" android:exported="false" android:screenOrientation="portrait"'
    + ' android:configChanges="orientation|screenSize|keyboardHidden" android:theme="@style/AppTheme.NoActionBar" />\n'
    // Parça tarama (fotoğraf): CameraX + ML Kit nesne ayırma (model Google Play hizmetlerinden kurulumda iner)
    + '        <meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="subject_segment" />\n'
    + '        <activity android:name=".FotoTaramaActivity" android:exported="false" android:screenOrientation="portrait"'
    + ' android:configChanges="orientation|screenSize|keyboardHidden" android:theme="@style/AppTheme.NoActionBar" />\n'
    // LUMEN SCAN v0: flaş (torch) kontrollü optik veri toplama
    + '        <activity android:name=".LumenTaramaActivity" android:exported="false" android:screenOrientation="portrait"'
    + ' android:configChanges="orientation|screenSize|keyboardHidden" android:theme="@style/AppTheme.NoActionBar" />\n    </application>';
  fs.writeFileSync(man, ms.replace('</application>', arEk).replace('<uses-feature android:name="android.hardware.camera" android:required="false" />',
    '<uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.camera.ar" android:required="false" />'
    // tarama ekranları dikey açılır; bu "dikey ekran zorunlu" sayılmasın (yatay TV / araba ekranı / bazı tabletler Play'de düşmesin)
    + '\n    <uses-feature android:name="android.hardware.screen.portrait" android:required="false" />')
    .replace('    </application>',
    '</application>\n    <queries>\n        <intent>\n            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />\n        </intent>\n    </queries>'));
  const pkt = path.join(AND, 'app/src/main/java/com/cizimatolyesi/app');
  // Yerel kod: mobil/yerel/*.java (eklentiler + canlı tarama ekranı) ve mobil/yerel/tarama/*.java (Android'siz saf Java
  // tarama çekirdeği) kopyalanır; MainActivity'de yalnız @CapacitorPlugin sınıfları kaydedilir.
  const kaynaklar = [];
  for (const alt of ['yerel', 'yerel/tarama']) {
    for (const f of fs.readdirSync(path.join(MOBIL, alt)).filter((f) => f.endsWith('.java')).sort()) {
      if (kaynaklar.some((k) => k.f === f)) throw new Error('Aynı adlı Java dosyası: ' + f);
      kaynaklar.push({ f, yol: path.join(MOBIL, alt, f) });
    }
  }
  for (const k of kaynaklar) fs.copyFileSync(k.yol, path.join(pkt, k.f));
  const eklentiler = kaynaklar.filter((k) => /@CapacitorPlugin\s*\(/.test(fs.readFileSync(k.yol, 'utf8'))).map((k) => k.f);
  const kayitlar = eklentiler.map((f) => `        registerPlugin(${f.replace(/\.java$/, '')}.class);`).join('\n');
  const ma = path.join(pkt, 'MainActivity.java');
  const mk = fs.readFileSync(ma, 'utf8');
  const kalip = /public class MainActivity extends BridgeActivity\s*\{\s*\}/;
  if (!kalip.test(mk)) throw new Error('MainActivity beklenen biçimde değil');
  fs.writeFileSync(ma, mk.replace('import com.getcapacitor.BridgeActivity;', 'import android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;')
    .replace(kalip, `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // yerel eklentiler super.onCreate'ten önce kaydedilir
${kayitlar}
        super.onCreate(savedInstanceState);
    }
}`));

  // Sürüm: versionCode = GitHub çalıştırma numarası (her paket bir öncekinden büyük olmalı)
  const gradle = path.join(AND, 'app/build.gradle');
  const kod = Number(process.env.SURUM_KODU || 1), ad = process.env.SURUM_ADI || '1.0.0';
  let g = fs.readFileSync(gradle, 'utf8');
  g = g.replace(/versionCode\s+\d+/, `versionCode ${kod}`).replace(/versionName\s+"[^"]*"/, `versionName "${ad}"`);
  // Google Play abonelikleri (mobil/yerel/Odeme.java): Play Billing Library 8 (Google Play 2026 kuralı: en az 8. sürüm)
  if (!/^dependencies\s*\{/m.test(g)) throw new Error('build.gradle: dependencies bloğu yok');
  // Uygulama içi güncelleme (mobil/yerel/Guncelleme.java): Google Play In-App Updates
  g = g.replace(/^dependencies\s*\{/m, 'dependencies {\n    implementation "com.android.billingclient:billing:8.3.0"\n    implementation "com.google.android.play:app-update:2.1.0"\n    implementation "com.google.ar:core:1.50.0"\n    implementation "androidx.camera:camera-core:1.4.2"\n    implementation "androidx.camera:camera-camera2:1.4.2"\n    implementation "androidx.camera:camera-lifecycle:1.4.2"\n    implementation "androidx.camera:camera-view:1.4.2"\n    implementation "com.google.android.gms:play-services-mlkit-subject-segmentation:16.0.0-beta1"\n    implementation "org.opencv:opencv:4.14.0"\n    implementation "com.microsoft.onnxruntime:onnxruntime-android:1.23.1"');
  // Google Play "çökme çözümleme" uyarıları:
  //  - R8: kullanılmayan kütüphane kodu atılır, eşleme dosyası (mapping) AAB'nin içine kendiliğinden girer.
  //    Adıyla ya da JNI ile çağrılan sınıflar mobil/proguard-kurallari.pro ile korunur.
  //  - Yerel kitaplık simgeleri: SYMBOL_TABLE. Kendi C/C++ kodumuz yok; hazır kitaplıkların (OpenCV, ONNX, ARCore) kalan simgeleri eklenir.
  if (!/minifyEnabled false/.test(g)) throw new Error('build.gradle: minifyEnabled satırı yok');
  g = g.replace('minifyEnabled false', "minifyEnabled true\n            ndk { debugSymbolLevel 'SYMBOL_TABLE' }");
  // NDK (simge çıkarma aracı): Gradle eklentisinin varsayılan sürümü kurulu değilse makinedeki en yeni sürüm kullanılır
  const ndk = process.env.ANDROID_HOME && path.join(process.env.ANDROID_HOME, 'ndk');
  const surumler = ndk && fs.existsSync(ndk) ? fs.readdirSync(ndk).filter((x) => /^\d+\.\d+\.\d+$/.test(x)).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })) : [];
  if (surumler.length) g = g.replace(/^android\s*\{/m, (m) => m + `\n    ndkVersion "${surumler.at(-1)}"`);
  fs.writeFileSync(gradle, g);
  fs.copyFileSync(path.join(MOBIL, 'proguard-kurallari.pro'), path.join(AND, 'app/proguard-rules.pro'));

  // Simgeler (mobil/ikon → res) ve açılış ekranı rengi (Capacitor logosu yerine düz uygulama rengi)
  const res = path.join(AND, 'app/src/main/res');
  kopyala(path.join(MOBIL, 'ikon'), res);
  fs.writeFileSync(path.join(res, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n    <color name="cizim_acilis">${BG}</color>\n</resources>\n`);
  const st = path.join(res, 'values/styles.xml');
  const sx = fs.readFileSync(st, 'utf8');
  fs.writeFileSync(st, sx.replace(/@drawable\/splash/g, '@color/cizim_acilis'));
  console.log(`android hazır: sürüm ${ad} (${kod})`);
}

const is = process.argv[2];
if (is === 'web') web();
else if (is === 'android') android();
else { console.error('kullanım: node mobil/hazirla.mjs web|android'); process.exit(1); }
