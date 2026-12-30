# ChatGPT devir raporu — Aşama 1 (kısmi)
30.12.2026. Başlangıç main: f087cc4db2327aece5f2e8d6787b5c0097f121d0.
Dal: `chatgpt/sw-eksikleri-1`. PR #262 açık ve taslak; main ve canlı hizmetler değişmedi.
## Başlangıç
README.md, TESTLER.md, SECURITY.md, docs/CAD-EKSIKLER.md ve docs/KALITE-RAPORU.md depodan alındı. Mevcut CI Testler 51395755349, Android 51395755639, CodeQL 51395755427 ve Site 51395755308 başarılı. Bu sonuçlar yeni çalıştırma değildir. Yerel git ls-remote DNS hatası verdi; tam repo ve bağımlılıklar yerel çalışma alanında yok, npm run test:unit/e2e henüz yerelde çalıştırılmadı.
## Bu değişiklik
A0–A4 ve iki yön için fiziksel boyut, kayda bağlı ayar, eski kayıt A4 yatay, raster PDF MediaBox fiziksel ölçüsü ve büyük tuval sınırı; yeni birim testi ve iki arayüz için telefon boyutlu C-Kagit E2E senaryosu. Mevcut 1:1 görünüş DXF zaten app.js içinde var; tam ölçülü pafta DXF değildir.
## Kararlar ve sınırlar
A serisi boyutları Cambridge ve RoyMech tablolarıyla karşılaştırıldı. ISO 5457 antet uyumluluğu iddia edilmiyor; dikey yerleşimde mevcut antete not satırı ayrıldı. PDF raster kalıyor. Büyük pafta en uzun kenar 3500 px ile sınırlı. Mevcut logic.js eski dış çağrılar için korunuyor.
İlk değişiklik CI Testler 52729126768: 10/11 iş başarılı; CodeQL 52729126757 başarılı. C-Kagit iki arayüzde derlenmiş kodda da geçti. Tek kırmızı iş yayın derlemesi 2/4: Motion Link PHONE MODE locator.waitFor 30000 ms zaman aşımı; kök neden kanıtlanmadı. Test değiştirilmedi. Gerçek telefonda A0 ve A4 dikey, çok parçalı model, PDF indirme ve yazdırma, çevrimdışı açılış denenmeli. Sürüm referansları bilinen doğrudan girişlerde güncellendi; tam depo taraması mümkün olmadığından diğer referansların kontrolü gerekli.
## Kalan
Aşama 1: serbest/model bağlı ölçüler, kesit/detail/yardımcı görünüşler, çok sayfa/antet şablonları, poz balonları/GD&T/tekil tolerans ve pürüzlülük, vektör PDF ve ölçülü DXF. Aşamalar 2–6 başlamadı. Yeni CI yeşil olmadan aşama tamam değildir.

## 30.12.2026 ikinci adım — nominal referans ölçüsü
Kutu genişlik/derinlik/yükseklik; silindir ve boru dış çap/yarıçap/yükseklik; küre çap/yarıçap. Referans parça kimliği, tür ve ölçü anahtarına bağlı; çizimde güncel parametre ve yerel-dünya dönüşüyle tekrar hesaplanır. Tam ölçekli ortografik görünüş yoksa veya parça yok/gizli/türü değişmişse atlanır ve uyarılır. Parantezli nominal ölçü, imalat B-Rep kenarı değildir. Konumlandırma otomatik, çakışma denetimi sınırlı. Açı, zincir, serbest kenar/yüz seçimi, gerçek B-Rep bağlı ölçüler ve toleranslar açık. Yeni tests/resim-ref.test.mjs ve telefon emülasyonlu C-Ref yazıldı; yeni CI henüz doğrulanmadı. Gerçek telefonda çizim üzerinde etiket ve ok yerleşimi ayrıca incelenmeli. Ana dal, canlı hizmetler, ödeme ve yayın değişmedi.
