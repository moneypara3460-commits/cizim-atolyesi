# OpenCV WASM — kalibrasyon derlemesi (Claude, 17 Aralık 2026)

`tools/kalibrasyon-v0/DENETIM.md` 3. bölümündeki planın uygulaması. Ayrı dal: `opencv-wasm-v0` (taban `entegrasyon-olcum-v1` + `kalibrasyon-v0-denetim`).
Uygulamada: "Kamera kalibrasyonu" penceresi (`scan/kalibrasyon-ui.js`) bu derlemeyi işçide kullanır; kaydedilen profil "Telefon cetveli → Fotoğraftan ölçü"de lens düzeltmesi yapar (`scan/kamera-profil.js`).

Etiketler: **[D]** bu ortamda çalıştırılarak doğrulandı · **[R]** dokümantasyonda · **[T]** tahmin · **[X]** test edilmedi.

## Sonuç özeti

| Konu | Sonuç |
| --- | --- |
| Derleme | OpenCV **4.14.0**, Emscripten **7.0.5**, daraltılmış beyaz liste (core, imgproc, calib3d, objdetect-aruco) **[D]** |
| Boyut | `opencv_js.wasm` 2,74 MB (gzip 1,0 MB) + `opencv.js` 159 kB. Hazır npm paketi (`@techstark/opencv-js` 5.0.0) açılmış hâliyle 14,7 MB **[D]** |
| Python ile eşleşme | 6 altın vaka: K, D, σ, rms, görünüm rms'leri ve eleme kararı Python (OpenCV 5.0.0) ile aynı **[D]** |
| Tespit eşleşmesi | Python'un çizdiği 16 görüntüde `detectBoard` köşeleri Python ile **birebir** aynı (fark 0 px) **[D]** |
| CSP | `script-src 'self' 'wasm-unsafe-eval'` altında işçide yüklenir ve çalışır, ihlal yok. Karşı deneme: `'wasm-unsafe-eval'` kaldırılınca derleme engelleniyor **[D]** (Chromium) |
| Bellek | 12 MP RGBA kare kare 20 tespit: WASM yığını 128 MB'ta kaldı, büyümedi; kare başına ≈ 0,3 sn (masaüstü Chromium, 2 çekirdek) **[D]** |
| Sızıntı | 100 kalibrasyon sonrası boş blok aynı adreste; bilerek eklenen sızıntıyı test yakalıyor **[D]** |
| Telefon | Gerçek cihazda yükleme süresi, bellek tavanı ve odak kilidi **[X]** |

## Bulgular

**1. SIMD derlemesi yanlış sonuç veriyor [D].** `--simd` (`-msimd128`) ile derlenen sürümde `solvePnP` ve `calibrateCameraExtended` NaN döndü (24 noktalı düzlemsel set). 4 noktalı basit `solvePnP`, `Rodrigues`, `projectPoints` doğruydu. Aynı kaynak SIMD'siz derlenince bütün altın testler geçti.
- Hatanın yeri (hangi SIMD yolu) bulunmadı **[X]**. Doğrusal cebir (SVD / ayrıştırma) yollarının f64 SIMD kodu olduğu tahmin ediliyor **[T]**.
- Karar: SIMD kapalı. `derle.sh` içinde `SIMD=1` seçeneği bilerek bırakıldı; açılırsa `tests/kalibrasyon.test.mjs` NaN'ı yakalar.
- Hız etkisi ölçülmedi; kalibrasyon bir kerelik iş, tespit kare başına ≈ 0,3 sn.

**2. Bir işçi sayfanın `<meta>` politikasını devralmaz [D].** Chromium'da denendi: sayfada `<meta>` CSP varken başlıksız sunulan işçide `new Function` çalışıyor. İşçiye kendi yanıtının `Content-Security-Policy` başlığı uygulanır. Ortak test sunucusu (`tests/e2e/lib.mjs`) başlık göndermiyor; bu yüzden `tests/e2e/csp.mjs` içindeki OCCT işçi denemesi işçiyi politikasız koşturuyor.
- Yeni test (`tests/e2e/kalibrasyon-csp.mjs`) politikayı hem sayfaya hem işçiye HTTP başlığıyla veriyor.
- İşçide `new Function`'ın gerçekten engellendiği ayrıca sınanıyor.
- Öneri: `csp.mjs` sunucusu da başlık göndermeli. Yayındaki sunucunun ve Android WebView'in işçiye hangi politikayı uyguladığı **[X]**.

**3. OpenCV 4.14 + Emscripten 7 derleme düzeltmesi [D].**
- `calib3d/src/stereo_geom.cpp`'de `#include <iterator>` eksik (yeni libc++). Yama: `opencv-4.14.0-emscripten7.patch`.
- Emscripten ≥ 4.0.20 Embind için C++17 istiyor: `-DCMAKE_CXX_STANDARD=17`.

**4. `matchImagePoints` JS'te kullanışsız [D].** Bağlama `InputArrayOfArrays` olduğu için `MatVector` istiyor. ChArUco için her Mat tek nokta sayılıyor. JS modülü tahta köşe konumlarını kimlikten kendisi hesaplıyor:
- x = (id mod (X−1) + 1)·kare, y = (⌊id/(X−1)⌋ + 1)·kare.
- Python'un `getChessboardCorners` / `matchImagePoints` çıktısıyla aynı (OpenCV 5.0'da doğrulandı).
- Eski desen (`setLegacyPattern`) desteklenmiyor.

**5. `warpPerspective` sürümler arası farklı [D].** `INTER_AREA` çıktısı 4.14 WASM ile 5.0 Python arasında ±4 gri düzeyi farklı. Bu, köşelerde ≈ 0,1 px fark yapıyor.
- Tespit karşılaştırması bu yüzden Python'un çizdiği görüntülerin kendisiyle yapılıyor (fixture'da zlib ile ≈ 5 kB/görüntü).
- JS içinde çizilen görüntülerle uçtan uca test ayrıca var; gerçek K'yı %2 / 10 px içinde buluyor.

**6. Emscripten 7 `HEAPU8`'i dışa vermiyor [D].** Yığın boyutu `Mat.data.buffer` üzerinden okunuyor (`yiginBoyutu`).

## Dosyalar

| Dosya | Ne |
| --- | --- |
| `vendor/opencv/opencv.js`, `opencv_js.wasm` | derleme çıktısı (değiştirilmedi) |
| `tools/opencv-wasm/derle.sh` | yeniden üretim betiği (emsdk kurulumu dahil) |
| `tools/opencv-wasm/opencv_js.kalibrasyon.config.py` | daraltılmış beyaz liste |
| `tools/opencv-wasm/opencv-4.14.0-emscripten7.patch` | derleme düzeltmesi |
| `tools/opencv-wasm/altin_uret.py` | Python prototipinden altın sonuç üretir → `tests/fixtures/kalibrasyon-altin.json` |
| `scan/kalibrasyon.js` | `calibrate.py`'nin JS karşılığı (aynı eşikler, hata metinleri, çıktı alanları) |
| `scan/kalibrasyon-worker.js` | klasik işçi: `importScripts` ile opencv.js, kare kare tespit |
| `tests/kalibrasyon.test.mjs` | 14 test, gerçek WASM (`--only-wasm` grubunda) |
| `tests/e2e/kalibrasyon-csp.mjs` | 4 tarayıcı testi, CSP başlıkla uygulanırken; CI'ya adım olarak eklendi |

Yeniden üretim: `tools/opencv-wasm/derle.sh` → `vendor/opencv/` üzerine yazar, sha256 yazdırır. Bu ortamdaki çıktı:
- `opencv.js` d8352d01e9ee8c0b210d59c42ac9d06c407028d1d88df6071de7b74962a6bbff
- `opencv_js.wasm` 9e639207133d2ee3289f9a6dea34a2071e945deba66bc0c3182ec6695e102a02

Bayt bayt aynı çıktı (yeniden üretilebilirlik) denenmedi **[X]**.

## Henüz yapılmayanlar (sonraki aşama)

1. **Gerçek cihaz** (Poco X7 Pro, Android WebView): yükleme süresi, 12 MP tepe bellek, işçi CSP'si.
2. **Odak kilidi:** kilitli ve kilitsiz iki kalibrasyon, fx farkı. Gerçek baskı tahtasıyla çekim.
3. **`scan/kalibrasyon-ui.js`:** çekim rehberi (kapsama ve eğim göstergesi). Tam çözünürlük kipi: `photo-multiview` 1600 px küçültmesi kalibrasyon kipinde kapalı, EXIF yönü düzeltmesi.
4. **olcum/1 bağlantısı:** kalibrasyon sonucu bir `sources` kaydı olur, `intrinsicsStd` → belirsizlik bütçesinde `basis: 'calibration'`. Sözleşme modülüne dokunulmadı; ChatGPT ile ortak karar gerektiriyor.
5. DENETIM.md 2. bölümdeki öneriler (≥ 20 görüntü, rms eşiği yerine σ + ayrılmış görüntü hatası) JS'e de aynen taşındı. Eşik değişirse iki taraf birlikte değişmeli; altın testler farkı yakalar.
