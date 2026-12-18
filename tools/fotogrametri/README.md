# Parça tarama işleme hattı (deneme aşaması)

Telefondaki **📸 Parça tarama** (mobil/yerel/FotoTaramaActivity.java) bir `parca-tarama/1` ZIP'i üretir:
`foto/kNNN.jpg` (tam çözünürlük, EXIF yönlü), `maske/kNNN.png` (ML Kit nesne ayırma, dokunulan parça, dik yön, %2 genişletilmiş),
`bilgi.json` (cihaz, kareler, ölçek tahtası: ChArUco 7×5, DICT_4X4_50, kare kenarı kumpasla ölçülmüş).

Hesap telefonda yapılmaz. Deneme aşamasında paket bu araçla işlenir:

```
pip install pycolmap opencv-contrib-python-headless pillow
python3 -I isle.py PAKET.zip CIKTI/            # rapor.json + parca-seyrek.ply (mm)
python3 -I sentetik.py deneme.zip              # bilinen cisimli sentetik paket
```

## Sentetik doğrulama (17 Aralık 2026, CPU, 36 fotoğraf 1600×1200)

Bilinen cisim: 70 × 45 × 30 mm desenli kutu, yanında maskelenmesi gereken ikinci nesne, ChArUco tahtası (kare 30 mm).

| | sonuç |
|---|---|
| Kayıtlı fotoğraf | 36 / 36, yeniden izdüşüm 0,30 px |
| Ölçek (tahta köşe çiftleri) | saçılım %0,24, p95 sapma %0,27 |
| Parça noktası (maske + tahta üstü) | 1225; ikinci nesne ve tahta dışarıda |
| Yükseklik | 29,9 mm (gerçek 30) |
| Taban ölçüleri | 66,5 × 44,5 mm (gerçek 70 × 45): seyrek noktalar kenarlara ulaşmaz |
| Süre | ~7 dk (2 çekirdek CPU) |

Dersler: (1) parça yüzeyinde kararlı desen yoksa seyrek nokta çıkmaz (ilk sentetik denemede kutu dokusu çok inceydi:
2 nokta) — gerçek parlak metal için bu en büyük risk; (2) seyrek noktalarla taban ölçüsü eksik kalır, yoğun yüzey
(çok görüntülü stereo) adımı gerekir. Bunlar SENTETİK sonuçlardır: gerçek kamera, ışık, yansıma yoktur; fiziksel
hassasiyet gerçek paketlerle ölçülecek.
