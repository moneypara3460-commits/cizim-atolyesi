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

## Optik tanı (aşama 4)
Hazırlık komutuna `--optik` ekle. Tam üçlülerde pozlama ve hizalama kontrol edilir, ilk flaşsız kare SfM girdisine eklenir. `optik/*.renk.png` renkli tanı haritasıdır (yeşil: güvenilir fark, beyaz: doygun, turuncu: parlama adayı, kırmızı: hareket, gri: bilinmiyor). Bu karelerin nesne maskeleri de elle kontrol edilmelidir. Pozlama metadata eksikse yalnız kayıtlı pozlama kilidi kullanılabilir ve raporda tahmini işaretlenir. Hesap sonrasında `hesap/lumen-optik-noktalar.ply` varsa, aynı model koordinatındaki seyrek tanı noktalarını gösterir; iki tutarlı gözlem olmadan sınıf kesinleştirilmez. Mesh geometrisi değişmez, yüzey normali/derinlik hesabı değildir. Telefon entegrasyonu yoktur.

## OpenMVG v2.1 alternatif motor (deneysel)
Kaynak: https://github.com/openMVG/openMVG/tree/v2.1 (MPL-2.0). Kurulum/derleme: https://github.com/openMVG/openMVG/blob/v2.1/BUILD.md. Ayrı kurulu masaüstü araçları gerekir; Android kütüphanesi henüz paketlenmez. Aynı hazırlanmış fotoğraflar ve kontrol edilmiş maskelerle:

```sh
python3 -I tools/lumen/fotogrametri.py isle CALISMA --sabit-onay --maske-onay --motor openmvg --openmvg-bin /path/to/bin
```

Varsayılan COLMAP motoru korunur; OpenMVG çıktıları `hesap-openmvg/` içinde ayrı tutulur. Başlangıç odak değeri tahmindir, `--odak-px` ile değiştirilebilir. Aynı boyut/yön ve sabit nesne gerekir. SIFT, eşleştirme, geometrik filtreleme, artımlı SfM, COLMAP biçimine dönüştürme ve iz bağlantıları düzeltmesi. OpenMVG dışa aktarıcısının sıfır hata alanı ölçüm sayılmaz: PyCOLMAP yeniden izdüşüm hatasını yeniden hesaplar. Aynı kalite eşiği, siluet ağı ve optik tanı kullanılır. Başarısızlıkta otomatik başka motora geçilmez; ayrı rapor ve adım günlükleri saklanır. Gerçek motor testi/Android NDK entegrasyonu henüz doğrulanmadı. MPL ve üçüncü taraf bildirimleri dağıtımdan önce incelenmelidir.
