# OpenCV Android entegrasyonu
- Resmi paket: org.opencv:opencv:4.14.0 (Maven Central, sürüm sabit).
- Kaynak: https://github.com/opencv/opencv — Apache-2.0.
- Resmi Android yönergesi: https://docs.opencv.org/4.13.0/d5/df8/tutorial_dev_with_OCV_on_Android.html
- Kullanım: fotoğraf destekli 3B modunda ML Kit maskesi içindeki Laplacian varyansı, gri seviye uçları ve ORB özellik sayısı. Çok büyük oranda siyah/beyaz ve düşük netlikli kareler atılır. Doku yokluğu tek başına red değildir.
- Native yükleme başarısızsa mevcut siluet yolu korunur, rapor kalite kontrolünün kullanılamadığını belirtir.
- Özellik eşleştirme, üçgenleme veya fotogrametri poz çözümü henüz bu yamanın parçası değildir.
- APK/AAB boyutu, ABI, 16 KB sayfa uyumu, OpenCV ve beraberindeki üçüncü taraf lisans bildirimleri yayın öncesi kontrol edilmelidir. Bu belge dağıtım lisans bildiriminin yerini tutmaz.
- POCO X7 Pro testi: düzgün ışıkta mat cisim, aşırı pozlanmış/bulanık kare, düşük dokulu cisim ve OpenCV yüklenememe durumu. Kalite eşikleri fiziksel cihazda doğrulanmadı.
