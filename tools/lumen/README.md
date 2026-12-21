# LUMEN SCAN: fotogrametri bağlantısı (aşama 3, deneysel)
Bu araç Android'de değil, bilgisayarda çalışır. Mevcut COLMAP/SIFT ve siluet motorunu tekrar kullanır. Paket telefondan manuel alınır; hiçbir bulut yüklemesi yoktur.

```sh
pip install pillow numpy pycolmap opencv-contrib-python-headless scikit-image
python3 -I tools/lumen/fotogrametri.py hazirla LUMEN.zip CALISMA
# İsteğe bağlı otomatik maske başlangıcı:
pip install 'rembg[cpu]'
python3 -I tools/fotogrametri/maskele.py CALISMA/resim CALISMA/maske --ten-yok
# Her maskeyi kontrol et; yanlış olanları düzelt veya sil.
python3 -I tools/lumen/fotogrametri.py isle CALISMA --sabit-onay --maske-onay --uzunluk-mm 68
```
Son örnekte 68 mm yalnız örnek ölçüdür; gerçekten ölçülmüş en uzun kenarı gir, yoksa parametreyi kaldır. Ölçeksiz PLY mühendislik ölçüsü olarak kullanılmamalı. Nesne masada sabit, zemin desenli, kamera nesnenin çevresinde hareket etmeli; elde döndürülen nesne bu hat için uygun değil. En az 12 farklı kullanılabilir kare ve maskeleri gerekir. Otomatik maskeler hedef seçimini garanti etmez. Flaşlı kareler kamera eşleştirmeye katılmaz. Işık farkı analizi henüz modele bağlanmadı.

Başarıda CALISMA/hesap/parca-siluet.ply ve lumen-rapor.json; başarısızlıkta hata raporu. Yeniden denemede yeni çalışma klasörü kullan. Siluet ağı içbükey bölgeleri ve delikleri gerçek olarak çözmez; yoğun stereo ve telefon entegrasyonu sonraki aşamadır.
