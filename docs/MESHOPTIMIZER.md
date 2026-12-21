# Meshoptimizer v0.25 — ortak platform
Upstream: https://github.com/zeux/meshoptimizer/tree/v0.25
`vendor/meshoptimizer/meshopt_simplifier.mjs` resmi JS modülünün değiştirilmemiş kopyası (dosya uzantısı ESM için .mjs); gömülü WASM içerir. MIT bildirimi yanında. Mevcut build.mjs vendor dizinini olduğu gibi kopyalar, CDN veya platforma özel native bağımlılık yok.

İlk entegrasyon yalnız tarama penceresinde Ağ olarak ekle, mevcut 60.000 üçgen kayıt sınırı aşılırsa çalışır. Aynı arayüz Android telefon/tablet, web ve masaüstü web kabuğu için ortak; iOS/masaüstü native dağıtım veya cihaz uyumluluğu ayrıca test edilmelidir. Worker ile hesap yapılır, kaynak mesh transfer edilmez. Float64 kaynak konumları korunur; çıktı sadeleştirilmiş kopyadır. Daha önce var olan FIT_MAX tanıma ön işlemi değişmedi; orijinal tarama dosyasının tam hassasiyeti veya CAD ölçüm doğruluğu iddia edilmez.

LockBorder, ErrorAbsolute, en çok min(0.10 mm, boyutun %0.1'i) algoritmik hata bütçesi; kenar sayısı, manifold, kapalı/açık, sınır kutusu, alan ve kapalı hacim kontrolleri. Bunlar Hausdorff, yerel delik çapı veya topolojik eşdeğerlik garantisi değildir. Hedef sağlanmazsa eski agresif ızgara sadeleştirmesi yerine ekleme durdurulur; kaynak korunur. Üçgen sayısı düşebilir; gerçek RAM/FPS kazanımı cihazda ölçülmelidir.

Test: node tests/meshoptimizer.test.mjs (gerçek WASM düzlem, kaynak koruma, olumsuz durumlar). POCO X7 Pro, tablet ve masaüstü üzerinde Worker/WASM/CSP, iptal, tekrarlı tıklama, proje kaydetme ve CAD ölçüm akışı doğrulanmalı.
