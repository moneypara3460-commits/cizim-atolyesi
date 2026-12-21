# RTAB-Map ortam ağı — ilk masaüstü bağlantısı
Upstream: https://github.com/introlab/rtabmap (0.22.1 CLI hedefi). BSD koşulları OpenCV nonfree devre dışı bırakıldığında geçerlidir; bağımlılık lisansları yayın öncesi kontrol edilir. Native motor bu PR'da gömülmez ve otomatik indirilmez. Windows/Linux/macOS üzerinde uygun kurulu CLI ile kullanım hedeflenir; gerçek derleme ve çalıştırma doğrulanmadı.

Önce kendi RTAB-Map haritanı kapat ve yerel DB dosyanı al. Yalnız güvendiğin kendi kayıtlarını kullan; native DB ayrıştırıcısı sandbox değildir. Kullanıcı dosyaları veya fotoğraflar ağa gönderilmez.
```sh
python -m pip install numpy==2.2.6
python tools/rtabmap/rtabmap_bridge.py kaynak.db ORTAM --exe /path/to/rtabmap-export --up z --trusted-local-db --voxel .02 --max-faces 60000
```
Kaynak yukarı eksenini gerçekten doğrula (z veya y). Kaynak metre kabul edilir; koordinatlar mm ve Y-up olarak yazılır; orijin yerelleştirilir, fark raporda. Sonuç ORTAM/ortam-mm.ply + rapor.json + log. Çizim Atölyesi'nin telefon, tablet ve bilgisayardaki ortak Tarama/ağ içe aktar ekranından PLY'yi aç, birim mm seç. Etiket tek başına doğrulama değildir. 60 bin üçgen varsayılanı mevcut kayıt sınırına uygun; daha büyük profiller (180 bin üst sınır) sonraki CAD sadeleştirmesine tabi. Delikler doldurulmaz, doku/renk aktarılmaz. Model gerçek ölçek doğruluğu veya düzenlenebilir katı değildir; bilinen ölçüyle kontrol et. Ağ yüzleri yoksa, bozuksa, bütçeyi aşarsa açık hata.

Bu aşama mevcut bir RTAB-Map DB'sinden ortak CAD dosyasına köprüdür; Android/iOS yerleşik kamera/SLAM, ARCore akışı, loop closure kontrolü, PC canlı kamera, LUMEN optik entegrasyonu veya cihaz testi değildir. Küçük parça tarama motoruna bağımlılık eklenmedi. CLI'nin gerçek bir DB ile uçtan uca testi ve cihaz içe aktarma testi yayın öncesi gerekli. Sentetik Python ve ortak JS içe aktarma testi ayrı CI'da.

PLY okuyucusu PCL üçgen ağ şemasıyla sınırlı, yerel kod ve NumPy kullanır; ek GPL ayrıştırıcı bağımlılığı eklenmez.
