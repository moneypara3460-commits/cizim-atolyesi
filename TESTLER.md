# Testler

Kalite raporu (özellik durumu, doğrulama toleransları, performans, hatalar): [docs/KALITE-RAPORU.md](docs/KALITE-RAPORU.md)

## Tek komut

| Komut | Ne yapar | Süre (geliştirme sunucusu) |
|---|---|---|
| `npm test` | Bütün Node birim / entegrasyon testleri (gerçek OCCT WASM hariç) | ~2 dk |
| `npm run test:wasm` | Gerçek Open CASCADE WebAssembly çekirdeğiyle B-Rep testleri | ~5 sn |
| `npm run test:unit` | İkisi birlikte | ~2 dk |
| `npm run test:coverage` | Birlikte + satır kapsaması (`reports/coverage.json`); kapsama ölçümü testleri 3–6 kat yavaşlatır | ~5 dk |
| `npm run test:e2e` | Gerçek uygulamayı Chromium'da açıp kullanıcı gibi kullanan uçtan uca senaryolar | ~7 dk |
| `npm run test:e2e:hand` | Parmakla kontrol: sahte kamera + yapay el ile uçtan uca (iki arayüz, telefon ölçüsü, tekstil) ve depodaki gerçek MediaPipe kopyasının yüklenmesi | ~4 dk |
| `npm run test:e2e:ayakkabi` | Ayakkabı Modelhanesi: uçtan uca 21 senaryo; indirilen PDF / SVG / DXF'in gerçek ölçüsü dışarıda doğrulanır (`pdftoppm`, `rsvg-convert`, Python PIL gerekir) | ~1 dk |
| `npm run test:perf` | Ağır hesapların süre / bellek ölçümü (eşik yok, bilgi amaçlı) | ~30 sn |
| `npm run test:all` | Birim + E2E | ~9 dk |

`npm` yoksa aynı komutlar doğrudan: `node tests/run-all.mjs`, `node tests/e2e/run.mjs`, `node --expose-gc tests/perf.mjs`.
Tek dosya: `node tests/cam5.test.mjs`. Filtre: `node tests/run-all.mjs fea cam` · `node tests/e2e/run.mjs B C` (senaryo harfi).
Yeni arayüz (`yeni/index.html`): `E2E_UI=yeni node tests/e2e/run.mjs` aynı makine senaryolarını yeni sayfada koşar (tekstil ve eski açılış seçimi hariç); sekmelere alttaki / üstteki bölüm düğmesiyle gidilir. Sonuç `reports/e2e-yeni.json`. CI'da e2e işinin ikinci adımıdır.

Çıkış kodu: herhangi bir test başarısızsa **1**. Atlanan / blokeli testler başarı sayılmaz, raporda ayrı sayılır.

## Gereken

- Node 20 veya üstü (testler Node 22 ile çalıştırıldı).
- E2E için: Playwright + Chromium ve uygulamanın kullandığı üç 3B kütüphanenin yerel kopyası:

```bash
mkdir -p .e2e-libs && cd .e2e-libs && echo '{"name":"e2e-libs","private":true}' > package.json
npm install --legacy-peer-deps three@0.160.0 three-mesh-bvh@0.6.0 three-bvh-csg@0.0.7 playwright
npx playwright install chromium
cd .. && E2E_LIBS=$PWD/.e2e-libs/node_modules PLAYWRIGHT_MODULE=$PWD/.e2e-libs/node_modules/playwright node tests/e2e/run.mjs
```

Sayfalar 3B kütüphanelerini depodaki `vendor/` kopyalarından yükler (12.11.2026'dan beri dış siteden kod yüklenmez); `E2E_LIBS` artık gerekmez, yalnız eski bir sürümü test ederken unpkg isteklerini yerel kopyaya yönlendirmek için kullanılır. E2E her senaryoda dış siteye istek atılmadığını denetler. `vendor/` kopyalarının npm paketleriyle aynı olduğu CI'daki "Üçüncü taraf kütüphane bütünlüğü" işinde (`tools/vendor-check.mjs`) sınanır.

## Katmanlar

| Katman | Dosyalar | Ne sınanır |
|---|---|---|
| Birim | `tests/*.test.mjs` | Saf hesap modülleri: 2B geometri, DXF, sac açınım, ağırlık, kesim optimizasyonu, kaynak, maliyet, montaj, CAM (3 / 4 / 5 eksen, torna), kinematik, son işlemciler, FEM |
| Entegrasyon | `occt.test.mjs` (gerçek WASM), `selection.test.mjs` (uygulama kodundan çıkarılan gerçek işleyiciler), `cam5.test.mjs` (plan → çarpışma → simülasyon → G-kodu → geri ayrıştırma), `lathe.test.mjs` (torna: takım yolu → simülasyon → G-kodu → geri okuma, analitik hacim / çap karşılaştırması), `fea2.test.mjs` (ağ → çözücü → sonuç) | Modüllerin birlikte çalışması |
| Uçtan uca | `tests/e2e/run.mjs` (+ `lib.mjs`) | Gerçek sayfa: dokunma / tıklama, dosya indirme, dosya seçici, yenileme, kayıt / açma |
| Regresyon | `robust.test.mjs` ve diğer dosyalardaki "Hata (düzeltildi)" testleri | Daha önce bulunan hataların geri gelmemesi |
| Performans | `tests/perf.mjs`, E2E'deki ⏱ ölçümleri | Süre ve bellek (eşik yok) |
| Sağlamlık | `robust.test.mjs`, E2E "Sağlamlık", bozuk DXF / STEP senaryoları | Bozuk dosya, NaN / Infinity, aşırı büyük girdi, bozuk kayıt |

## Kurallar

- Testler kullanıcı projelerine dokunmaz: E2E her senaryoda **boş, yeni bir tarayıcı profili** açar (telefondaki / tarayıcıdaki kayıtlar okunmaz, yazılmaz). Node testleri dosya sistemine yalnızca `reports/` klasörüne yazar.
- Örnek veriler deterministiktir (sabit ölçüler, rastgele sayı yok). Aynı girdi aynı sonucu verir; bu ayrıca test edilir.
- Uygulanmamış özellik için sahte başarılı test yazılmaz: **blokeli** olarak raporlanır. (CNC torna 12.11.2026'da uygulandı; blokeli senaryonun yerini gerçek E2E senaryosu "H-Torna" aldı.)
- E2E'deki telefon / tablet / masaüstü ölçüleri **emülasyondur** (Chromium cihaz öykünmesi, yazılımsal WebGL). Gerçek telefon testi değildir; gerçek cihaz davranışı (GPU, bellek sınırı, dokunma hassasiyeti, Safari) ayrıca denenmelidir.
- CNC son işlemci varsayımları `docs/cnc5-ornekler/` ve README'deki "4 / 5 eksen CNC" bölümündedir; G-kodu testleri bu varsayımlara göre yazılmıştır, gerçek tezgâhta kuru çalıştırma (havada) yerine geçmez.

## Parmakla kontrol testleri: neyi sınar, neyi sınamaz

- `tests/hand.test.mjs` (birim): hareket motoru. Girdi **yapay** 21 noktalı eldir (`tests/hand-fixture.mjs`).
- `tests/e2e/hand.mjs`: Chromium **sahte kamera** ile açılır (`--use-fake-device-for-media-stream`: tarayıcının ürettiği deneme görüntüsü). Algılayıcı yerine yapay el verilerek kamera açma / kapama, izin reddi, imleç, birleştirerek çizme (3B sahne, kroki, 2B çizim), dokunma, açık avuç, iki parmak, hassasiyet, kalibrasyon, imleç noktası ve hızlandırma ayarları (otomatik ölçüm, elle işlemci) ve mevcut fare davranışı sınanır. Birim testte, birleştirirken parmak ucu belirgin bükülse de sabit imleç noktasının kaymadığı (uç ayarında kaydığı) ölçülür.
- "Gerçek MediaPipe" senaryosu: `vendor/` içindeki kütüphane ve modelin sayfanın güvenlik politikası altında yüklendiğini, kamera karelerini işlediğini, kapatınca serbest bırakıldığını sınar. Deneme görüntüsünde el yoktur.
- **Sınanmayan:** gerçek kamera, gerçek el, 21 noktanın gerçek elde doğruluğu, birleştirme eşiklerinin gerçek elde uygunluğu, gerçek telefon / tablet / Windows cihazları, Safari ve Firefox. Bunlar cihazda elle denenmelidir.

## Motion Link (akıllı saat) testleri: neyi sınar, neyi sınamaz

- `tests/motion-link-protokol.test.mjs` (birim): gerçek CELLY T-BEAT saatinde doğrulanan üç paketin (titreşim, bildirim ayarı, MERHABA) **bayt bayt** üretilmesi; çerçeve çözme ve bölünmüş bildirimlerin birleştirilmesi; Türkçe → ASCII; MTU / tek yazma kapasitesi; yazma koruması (firmware servisi, başka özellik, doğrulanmamış komut / değer / uygulama türü, MTU aşımı reddedilir).
- `tests/motion-link-baglanti.test.mjs` (entegrasyon, **simülasyon taşıması**): kullanıcı izni olmadan bağlanmama, uyumluluk, sıralı yazma, gelen çerçeveler, geri çekilmeli yeniden bağlanma, elle kesince durma, açılışta bağlanma kuralları; mühendislik olayı → haptik motor → saate giden baytlar; tekrar önleme, öncelik, dakika sınırı.
- `tests/motion-link-kurallar.test.mjs` (birim + gerçek motor): dişli eşleşme uyumu; üretilebilirlik, mekanizma çarpışması, CAM, gerçek `tolHesap` tolerans zinciri ve mekatronik kart sonuçlarından olay üretimi.
- `tests/motion-link-hareket.test.mjs` (birim): kalibrasyon, ölü bölge, One Euro süzgeci, hız sınırı, jestler, zaman aşımı; doğrulanmamış saat sensörü verisinin reddi; kontrol hakemi; sensör araştırma kaydı analizi.
- `tests/motion-link-android.test.mjs`: Java eklentisi ile web tarafının sözleşmesi (yöntem / olay / UUID), firmware servisine yazma yolu olmaması, Play uyumluluğu (izinler, donanım zorunlu değil); sahte Capacitor eklentisiyle bağlantı yöneticisi.
- `tests/e2e/motion-link.mjs`: Chromium + **sahte Web Bluetooth** ile gerçek arayüz: bağlanma, tarayıcıdan firmware servisinin istenmemesi, saate giden baytlar, uygulamanın gerçek "Kaydet"inden saate uyarı, kopma / yeniden bağlanma, simülasyon ayrımı, bilek hakemi, telefon görünümü.
- **Sınanmayan:** gerçek saat, gerçek telefon Bluetooth yığını, Java eklentisinin cihazda çalışması (derlemesi Android işinde yapılır), saatin ekranında yazının görünmesi. Bunlar `docs/MOTION-LINK.md` → "Gerçek cihaz test prosedürü" ile elle denenir.

## Çıktılar

`reports/` (git'e girmez): `unit.json`, `coverage.json`, `e2e.json`, `e2e-hand.json` (her senaryo: durum, süre, hata, ekran görüntüsü yolu, ⏱ ölçümler, ortam), `perf.json`, `shots/*.png` (başarısız E2E senaryolarının ekran görüntüsü).

## Sürekli entegrasyon

`.github/workflows/ci.yml` — her push ve PR'da üç ayrı iş:

1. **Birim ve entegrasyon (Node, WASM hariç) + kapsama**
2. **Gerçek OCCT WebAssembly entegrasyonu** (ayrı iş; ayrıca performans ölçümü)
3. **Tarayıcı uçtan uca** (Chromium, emülasyon)

Hiçbir adımda `continue-on-error` yoktur; bir test başarısızsa iş kırmızı olur. Raporlar, günlükler ve ekran görüntüleri başarısız olsa da yüklenir (Actions → çalıştırma → Artifacts).
