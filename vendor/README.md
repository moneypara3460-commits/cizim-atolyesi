# Üçüncü taraf kütüphaneler (değiştirilmeden dağıtılır)

## vendor/occt — Open CASCADE Technology (OCCT), WebAssembly
- Dosyalar: `replicad_single.js`, `replicad_single.wasm` (değiştirilmedi)
- Kaynak: replicad-opencascadejs paketi, https://github.com/sgenoud/replicad (packages/replicad-opencascadejs/dist), sürüm 1.2.1 deposu
- İçerik: OCCT 7.x'in Emscripten ile derlenmiş hali (opencascade.js derleme sistemi): B-Rep, Boolean (BRepAlgoAPI), yuvarlama / pah (BRepFilletAPI), STEP okuma / yazma, BRepCheck, ShapeFix, üçgenleme
- Lisans: GNU LGPL 2.1 (`LICENSE`). OCCT'nin kendisi LGPL 2.1 + Open CASCADE istisnası.
  Kütüphane uygulamadan ayrı dosya olarak, değiştirilmeden yüklenir; kullanıcı kendi derlemesini aynı adla koyarak değiştirebilir.
  Kaynak kodu: https://github.com/Open-Cascade-SAS/OCCT , https://github.com/donalffons/opencascade.js , https://github.com/sgenoud/replicad
- Bu derlemede IGES yazıcısı (IGESControl_Writer) YOK.

## vendor/occt-import — occt-import-js (IGES / STEP / BREP okuyucu)
- Dosyalar: `occt-import-js.js`, `occt-import-js.wasm` (değiştirilmedi)
- Kaynak: https://github.com/kovacsv/occt-import-js (dist)
- Lisans: LGPL 2.1 (`license.occt-import-js.txt`, `license.occt.txt`)
- Uygulamada yalnız IGES içe aktarma için kullanılır.

## tests/fixtures/cube-10mm.igs
- occt-import-js deposunun test dosyası (test/testfiles/cube-10x10mm), IGES içe aktarma testi için.

## vendor/@mediapipe/tasks-vision@0.10.33 — MediaPipe Tasks Vision (el algılama, WebAssembly)
- Dosyalar: `vision_bundle.mjs`, `wasm/vision_wasm_internal.js`, `wasm/vision_wasm_internal.wasm` (değiştirilmedi; yalnız SIMD'li derleme)
- Kaynak: npm `@mediapipe/tasks-vision` 0.10.33, https://github.com/google-ai-edge/mediapipe
- Lisans: Apache 2.0 (paketin `package.json` dosyasındaki lisans; https://www.apache.org/licenses/LICENSE-2.0)
- Uygulamada yalnız "Parmakla kontrol" açıldığında yüklenir (`hand/tracker.js`). Kamera görüntüsü cihazda işlenir.
- Bütünlük: CI'daki "Üçüncü taraf kütüphane bütünlüğü" işi npm paketiyle bayt bayt karşılaştırır (`tools/vendor-check.mjs`).

## vendor/mediapipe-models/hand_landmarker.task — MediaPipe Hand Landmarker modeli (21 el noktası)
- Kaynak: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task (değiştirilmedi)
- sha256: `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` (CI her çalışmada yeniden indirip karşılaştırır)
- Lisans: Apache 2.0 (model kartı: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)

## vendor/opencv — OpenCV.js (WebAssembly), kamera kalibrasyonu için daraltılmış özel derleme
- Dosyalar: `opencv.js`, `opencv_js.wasm` (derleme çıktısı, değiştirilmedi)
- Kaynak: https://github.com/opencv/opencv etiket 4.14.0 + `tools/opencv-wasm/opencv-4.14.0-emscripten7.patch` (yalnız `#include <iterator>`)
- Derleme: Emscripten 7.0.5, `tools/opencv-wasm/derle.sh` (beyaz liste `tools/opencv-wasm/opencv_js.kalibrasyon.config.py`;
  modüller core, imgproc, calib3d, features2d/flann (bağımlılık), objdetect-aruco; SIMD kapalı; `-sDYNAMIC_EXECUTION=0`)
- sha256: opencv.js `d8352d01e9ee8c0b210d59c42ac9d06c407028d1d88df6071de7b74962a6bbff`, opencv_js.wasm `9e639207133d2ee3289f9a6dea34a2071e945deba66bc0c3182ec6695e102a02`
- Lisans: Apache 2.0 (`vendor/opencv/LICENSE`, OpenCV 4.14.0 deposundan). Emscripten çalışma zamanı: MIT / University of Illinois NCSA.
- Yalnız "Kamera kalibrasyonu" penceresi açılınca `scan/kalibrasyon-worker.js` işçisinde yüklenir (fotoğraflar cihazda işlenir). Ayrıntı: `tools/opencv-wasm/README.md`.

## vendor/surfacecraft — SurfaceCraft geom / fit / align (WebAssembly)
- Dosyalar: `surfacecraft.js` (wasm-bindgen 0.2.130 yapıştırıcısı), `surfacecraft_bg.wasm`
- Kaynak: https://github.com/d0pawlus/SurfaceCraft sürüm 0.4.0; yalnız `crates/geom`, `crates/fit`, `crates/align` (değiştirilmeden
  `tools/surfacecraft-wasm/surfacecraft/` altında) + sarmalayıcı `tools/surfacecraft-wasm/src/lib.rs`. B-rep çekirdeği (solidcore),
  arayüz, MCP, yapay zekâ alınmadı; NURBS yüzey / katı / STEP uygulamanın OCCT çekirdeğinde yapılır.
- Derleme: Rust 1.99.1, `cargo build --release --target wasm32-unknown-unknown` + `wasm-bindgen --target web` (bkz. tools/surfacecraft-wasm/README.md)
- Lisans: MIT OR Apache-2.0 (`tools/surfacecraft-wasm/surfacecraft/LICENSE-MIT`, `LICENSE-APACHE`, `NOTICE`); bağımlılıklar (nalgebra, rayon,
  serde, schemars, thiserror, wasm-bindgen ve alt bağımlılıkları) MIT / Apache-2.0 / BSD / Zlib türü serbest lisanslar.
