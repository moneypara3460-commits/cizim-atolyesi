# MOTION LINK Wear OS V0.1 (taslak)

Galaxy Watch4 Classic için ayrı Android uygulama prototipi. Mevcut CELLY BLE koduna dokunmaz. Kotlin ve Android Views kullanır; Compose daha sonraki aşamaya bırakılmıştır.

## Durum
Bu aşama saat ekranı, sensör varlığı sorgusu, Wear OS düğüm sorgusu, ön planda açıkça izin verilen ping/mesaj/titreşim alıcısı ve ACK ile sınırlıdır. Telefon Capacitor köprüsü, canlı sensör akışı ve CAD kontrolü henüz yoktur. Derleme ve gerçek cihaz testi doğrulanmamıştır.

Paket kimliği mevcut telefon uygulamasıyla aynıdır. Data Layer iki cihazda aynı paket ve imza ister. Debug APK, Play imzalı telefon uygulamasıyla haberleşemez; Play App Signing uyumu veya iki ayrı test cihazında aynı test imzası gerekir. Mevcut telefon uygulamasını kaldırmayın. Bu taslak hiçbir APK'yi Play'e yüklemez.

JDK 17, Gradle 8.9 ve Android SDK 35 ile bu dizinde gradle :app:assembleDebug çalıştırılır. Gerçek cihazda uygulama açıkken telefon kontrolü izni verilmelidir. Saat kapatıldığında izin ve dinleyici kaldırılır. Firmware servisine erişim, CNC komutu, AI API veya bulut veri aktarımı uygulama kodunda yoktur.

## Test planı
- Derleme: debug APK üretildi mi? 
- Saatte açılış, yuvarlak ekran, sensör varlığı, izin varsayılan kapalı.
- Telefon köprüsü yazılıp imza uyumu sağlandıktan sonra: ping ACK, Türkçe mesaj, tek kısa titreşim, geçersiz komut reddi, tekrar komut ve titreşim hız sınırı, ekran kapanınca komut engeli.
- CELLY regresyon testleri, mevcut Android derleme testleri.
- Gerçek cihaz doğrulaması olmadan hazır olarak işaretleme.

Kaynak: https://developer.android.com/training/wearables/data/overview
