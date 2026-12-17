# Kalibrasyon V0 — bağımsız denetim (Claude, 17 Aralık 2026)

Prototip: ChatGPT'nin `calibrate.py` + `test_calibrate.py`. İlk commit **değiştirilmemiş** orijinaldir, ikinci commit düzeltme ve testlerdir.
Klasör `tools/` altında durur. Yayın derlemesi (`tools/build.mjs`) `tools/` klasörünü atlar; Python kodu mobil uygulamaya girmez.

Etiketler: **[D]** bu ortamda çalıştırılarak doğrulandı · **[R]** dokümantasyonda · **[T]** tahmin · **[X]** test edilmedi.

## 1. Testler

| Ne | Sonuç |
| --- | --- |
| ChatGPT'nin 7 testi, **OpenCV 5.0.0** + numpy 2.5.3 (ChatGPT 4.13 ile koşmuş) | 7/7 **[D]** — API iki ana sürümde de uyumlu |
| Bağımsız testler (`test_denetim.py`, 5 test), düzeltilmiş kodla | 5/5 **[D]** |
| Aynı 5 test **orijinal** koda karşı | 1 FAIL (kötü koşullu set geçiyor), 2 ERROR (belirsizlik ve tahta alanları yok) **[D]** |
| Toplam (düzeltilmiş kod) | **12/12** **[D]** |

Çalıştırmak için `tools/kalibrasyon-v0` içinde `python -m unittest -v` komutunu kullan.

## 2. Bulgular

**Kritik: kötü koşullu çekim seti elemeden geçiyordu [D].** 11 eğimsiz ve 1 eğik görüntüden oluşan sette (0,3 px gürültü):
- Kalibrasyon sonucu: rms 0,38 px, `screeningPassed: True`.
- Gerçekte fx **%10** yanlış, cx −22 px, cy +25 px.
- Sebep: eğim kuralı yalnız "görüntü çiftleri arasındaki en büyük açı ≥ 15°" diye bakıyor; tek bir eğik görüntü bunu sağlıyor.

**Düzeltme:**
- `calibrateCameraExtended` ile parametre standart sapmaları hesaplanıyor (`intrinsicsStd`) ve elemeye giriyor: σf/f ≤ %2, σc ≤ görüntü boyutunun %1,5'i.
- Bu ölçüt iki seti açıkça ayırıyor: σfx/fx kötü sette %5,4, iyi sette %0,9. Kötü set artık `FOCAL_UNCERTAINTY_ABOVE_2_PERCENT` ile eleniyor.
- Eşikler deneysel; fiziksel doğruluk kanıtı değil.
- `calibrateCameraExtended` opencv.js beyaz listesinde de var; WASM geçişi aynı fonksiyonla yapılır.

**Önemli: sonuç hangi tahtayla alındığını taşımıyordu.** Kare ve işaret boyutu, ızgara ve sözlük çıktıda yoktu; bu yüzden sonuç sonradan doğrulanamaz ve ölçek kanıtına bağlanamazdı. Düzeltme: çıktıya `board` alanı eklendi.

**Ölçümler [D] (sentetik, k1…k3 + p1, p2 bozulmalı kamera):**

| Durum | fx hatası | cx hatası | rms | Eleme |
| --- | --- | --- | --- | --- |
| 20 görüntü, 0,1 px gürültü | %0,07 | −1,4 px | 0,13 | geçti |
| 20 görüntü, 0,3 px gürültü | %0,17 | −3,3 px | 0,39 | geçti |
| 20 görüntü, 0,5 px gürültü | %0,21 | −4,1 px | 0,65 | **kaldı** (rms > 0,5): sonuç iyi ama eşik gürültü düzeyine bakıyor |
| 12 eğik görüntü, 0,3 px | **%2,3** | — | 0,37 | geçti (σfx %1,1) |
| 11 eğimsiz + 1 eğik, 0,3 px | **%10** | −22 px | 0,38 | orijinalde **geçti**, düzeltmede **kaldı** |
| 15 ile kalibre, ayrılmış 5 görüntü | ayrılmış rms en çok 0,47 px (eğitim 0,40) | | | |
| Görüntüden uçtan uca: perspektifle çizilmiş 16 görüntü → `detect` → `calibrate` | fx 893 (beklenen 900), cx 642, cy 484 | | 0,28 | geçti |

**Öneriler (düzeltilmedi, ChatGPT kararı):**
1. **Asgari 12 görüntü ölçüm için az.** 12 eğik görüntüyle fx %2,3 yanlış çıktı. ≥ 20 görüntü ve σ tabanlı eleme önerilir.
2. **Rms eşiği gürültü düzeyini ölçüyor, kalibrasyon kalitesini değil.** 0,5 px gürültüde sonuç iyi ama eleme kalıyor. Asıl ölçüt σ ve ayrılmış görüntü hatası olmalı.
3. **Ayrılmış görüntü doğrulaması** (çapraz doğrulama) sonuca eklenmeli; eğitim rms'i iyimser.
4. **olcum/1 bağlantısı:** kalibrasyon profili bir `sources` kaydı olarak girmeli. `intrinsicsStd` belirsizlik bütçesinde `basis: 'calibration'` bileşeni olur; `board` + görüntü özetleri (sha256) izlenebilirliği sağlar.
5. **Telefon kamerasında otomatik odak** odak uzaklığını değiştirir. Kalibrasyon ve tarama aynı kilitli odakla yapılmalı; `focus` alanı serbest metin değil, ölçülen bir değer olmalı.

## 3. OpenCV WASM entegrasyonu için teknik altyapı

**Fonksiyon kapsamı [R]:** OpenCV 4.x `platforms/js/opencv_js.config.py` beyaz listesi prototipteki her adımı içeriyor:
- `aruco_CharucoBoard` (`getChessboardCorners`, `matchImagePoints`, `generateImage`)
- `aruco_CharucoDetector.detectBoard`, `getPredefinedDictionary`
- calib3d: `calibrateCameraExtended`, `projectPoints`, `Rodrigues`, `solvePnP`, `undistort`, `initUndistortRectifyMap`
- imgproc: `cvtColor`

Eski `calibrateCameraCharuco` listede yok, ama gerekmiyor. `cornerSubPix` da yok; `CharucoDetector` köşeleri kendisi iyileştiriyor.

**Bu ortamda doğrulanamayanlar [X]:** opencv.js ve Emscripten yok, ağ kapalı. Aşağıdakiler ilk iş olarak denenmeli:

| Konu | Neden önemli | Nasıl doğrulanır |
| --- | --- | --- |
| **CSP uyumu** | Uygulama `script-src 'self' 'wasm-unsafe-eval'` kullanıyor, `unsafe-eval` yok. Emscripten embind bazı yollarda `new Function` kullanıyor. OCCT derlemesinde de var, ama `tests/e2e/csp.mjs` OCCT'nin bu politika altında çalıştığını gösteriyor. opencv.js için aynısı **varsayılamaz**. | `tests/e2e/csp.mjs` kalıbıyla, işçide `CharucoDetector.detectBoard` + `calibrateCameraExtended` çağrısı. Başarısızsa `-sDYNAMIC_EXECUTION=0` ile özel derleme. |
| **Hazır derleme mi, özel derleme mi** | Hazır `opencv.js` tek dosya (wasm base64 gömülü) ve bütün modülleri içerir, büyük olabilir [T]. Özel derleme yalnız gereken modülleri alır, `.wasm` ayrı dosya olur (OCCT gibi `vendor/opencv/`). | `build_js.py --build_wasm --simd` + daraltılmış yapılandırma (core, imgproc, calib3d, objdetect-aruco). Boyut ve yükleme süresi ölçülür. |
| **Lisans** | OpenCV ≥ 4.5 Apache-2.0 [R]; uygulama ile uyumlu. `vendor/README.md`'ye kaynak, sürüm ve lisans girdisi. | — |
| **Bellek** | 12 MP RGBA bir kare ≈ 48 MB. 20 kareyi birlikte tutmak telefonda imkânsız. | İşçide kare kare: gri tonlama → `detectBoard` → yalnız köşe ve kimlikler saklanır, `Mat`'ler hemen `delete()`. Tepe bellek ölçülür. |
| **Tam çözünürlük** | `photo-multiview` görüntüleri 1600 px'e küçültüyor. Kalibrasyon ve ölçüm kipinde küçültme olmamalı; kalibrasyon hangi çözünürlükteyse tarama da o. | Kalibrasyon kipinde küçültmeyi kapatan ayrı yol + EXIF yönü düzeltmesi. |
| **Odak kilidi** | Tarayıcıda `getUserMedia` odak kilidi cihaza bağlı (`focusMode` / `focusDistance` kısıtları) [T]. Android uygulamasında yerel kamera eklentisiyle (Camera2) daha güvenilir. | Gerçek cihazda: kilitli ve kilitsiz odakla iki kalibrasyon, fx farkı. |
| **Doğruluk eşleşmesi** | JS sürümü Python referansıyla aynı sonucu vermeli. | Python prototipi "altın sonuç" üretici olur: aynı sentetik gözlemler JSON olarak kaydedilir, JS testi K, D ve σ'yı karşılaştırır. |

**Önerilen dosya yapısı (ayrı dal, mevcut koda dokunmadan):**
- `vendor/opencv/`: derleme ve lisans
- `scan/kalibrasyon.js`: işçi tarafı, `calibrate.py` mantığının JS karşılığı
- `scan/kalibrasyon-ui.js`: çekim rehberi (kapsama ve eğim göstergesi)
- `tests/kalibrasyon.test.mjs`: altın sonuçlarla karşılaştırma
- `tests/e2e/kalibrasyon-csp.mjs`: CSP altında işçi denemesi

Bağlantı noktası `scan/photo-multiview.js`: tam çözünürlük kipi ve kalibrasyon profilinin `olcum/1` `sources` kaydına dönüşmesi.

## 4. Uygulama sonucu (opencv-wasm-v0 dalı)

3. bölümdeki plan uygulandı; ayrıntı ve ölçümler `tools/opencv-wasm/README.md`. Kısaca:
- Özel derleme (OpenCV 4.14.0, Emscripten 7.0.5): `.wasm` 2,74 MB (gzip 1,0 MB) **[D]**.
- JS sonucu 6 altın vakada Python ile aynı; tespit köşeleri birebir aynı **[D]**.
- CSP altında işçide çalışıyor **[D]**. 12 MP kare kare tespitte yığın 128 MB'ta kalıyor **[D]**.
- **SIMD derlemesi NaN üretiyor**; SIMD kapalı **[D]**.
- İşçi `<meta>` politikasını devralmıyor; mevcut `csp.mjs` OCCT işçisini politikasız sınıyor **[D]**.
