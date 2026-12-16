# Sapma haritası — OCCT entegrasyonu

Sözleşme: `olcum/1` r2 (`docs/OLCUM-SOZLESMESI.md`). Dal: `olcum-occt-entegrasyon` (r2 dalı `olcum-sozlesmesi-v1` üzerine).
**Durum:** geliştirme dalında, bağımsız denetim bekliyor. Ana dala birleştirilmedi. Arayüze (ekran) henüz bağlanmadı.

Etiketler: **[D]** bu ortamda çalıştırılarak doğrulandı · **[R]** dokümantasyonda · **[T]** tahmin · **[X]** test edilmedi.

## 1. Ne eklendi

| Dosya | Değişiklik |
| --- | --- |
| `scan/sapma-is.js` (yeni) | Tek giriş noktası `sapmaIsi(K, args)`: katı → OCCT ağı → **ağ hatası ölçümü** → ağ katmanı → **aday yüz kesin katmanı** → sözleşmeye uygun rapor |
| `occt-ops.js` | +1 import, +1 işlem: `case 'deviation'` (mevcut işlemler değişmedi) |
| `occt-worker.js` | `perPoint` dizilerinin aktarımı (kopyasız) + `occt-ops.js` sürüm damgası |
| `scan/sapma.js` | Ekleme: `enYakinUcgen` ve `kutuUz2` dışa açıldı; `sapmaRaporu`'na isteğe bağlı `meshResult` (ağ katmanı iki kez koşmasın). Davranış değişmedi |
| `scan/sapma-occt.js` | Ekleme: tek nokta için `occtUzaklik(oc, şekil, x, y, z)` (katı ya da tek yüz) |
| `tests/sapma-occt-entegrasyon.test.mjs` (yeni) | 21 bütünleşik test, gerçek OCCT, işçinin çağırdığı `runOp` ile |
| `tests/sapma-perf.mjs` (yeni) | Performans ve bellek ölçümü (ağır; run-all'a girmez) |
| `tests/run-all.mjs` | İki OCCT sapma testi WASM listesine eklendi (CI'da OCCT işinde koşsunlar) |

Arayüz önbellek damgası (`occt-ui.js` V) bilerek değiştirilmedi: yeni işlemi henüz hiçbir ekran çağırmıyor; ekran bağlanırken damga zinciri (app.js → occt-ui.js → işçi) birlikte yenilenecek.

## 2. İşçi arayüzü

```js
const r = await occt.call('deviation', {
  descs,                     // ya da brep: 'BREP metni'
  points,                    // Float32Array | Float64Array, mm, x,y,z…
  exact: 'auto',             // 'none' | 'auto' | 'all'
  meshToleranceMm: 0.01, budgetMs: 30000, coverageRadiusMm: 1, maxDistanceMm: Infinity, deviationSamples: 3000,
}, [points.buffer]);
// r.report        → olcum/1 DeviationReport (sapmaRaporuDogrula'dan geçer) + reference.meshDeviation
// r.perPoint      → { d: Float32Array (işaretli mm), face: Int32Array (B-Rep yüz no), ambiguous: Uint8Array }
// r.exactSelection, r.faces, r.mesh, r.timing
```

## 3. İki mühendislik bulgusu ve çözümü

**3.1 OCCT'nin ağ toleransı gerçek hatanın üst sınırı değil [D].** 0,01 mm istenen ağlarda ölçülen en büyük ağ–yüzey farkı: radyuslu blok 0,0075 · flanş 0,0178 · **küre 0,0206 mm** (ekvatordaki 1,46 mm'lik kenar: L²/8R = 0,0205, yoğun analitik örneklemeyle doğrulandı). Bu yüzden r2'deki "ağ toleransı = belirsizlik sınırı" varsayımı bu parçalarda belirsizliği yarı yarıya düşük gösterirdi.
Çözüm: `agSapmasiOlc` her işte ağ hatasını OCCT ile ölçer. Örnek noktalar eğri yüz üçgenlerinin çevrel merkezi (üçgen içindeyse), ağırlık merkezi ve kenar ortalarıdır. Üçgenler tahmini kiriş hatasına göre sıralanır: `e ≈ |(n_a − n_b)·(b − a)| / 8`, burada n OCCT'nin köşe normalleri (çemberde tam R·θ²/8).
- İlk iki denemem yanlıştı ve testle yakalandı: alana ve L·θ'ya göre sıralama küreyi kaçırıp 0,0086 ölçüyordu.
- Kullanılan sınır B = max(istenen, ölçülen) × 1,2. Rapora `reference.meshDeviation` olarak yazılır: istenen, ölçülen, örnek sayısı, B, kesin hesapta görülen en büyük fark, sınır aşım sayısı.

**3.2 "Her şeyi OCCT ile" çok yavaş, "düzlem üçgenler kesin" kuralı işe yaramıyor [D].** İlk `auto` kuralı, eğri yüze köşe değen üçgenleri kesin hesaba gönderiyordu. OCCT düzlem yüzü yalnız kenar köşeleriyle üçgenlediği için her üçgen bir delik kenarına değiyordu; sonuç %100 OCCT çıktı.
Çözüm, **aday yüz yöntemi**:
- Nokta çevresinde |d_ağ| + 3B yarıçapında üçgeni olan B-Rep yüzleri bulunur. Gerçek en yakın yüz bu kümededir, çünkü her yüzde ağ ile gerçek yüzey arasındaki fark ≤ B.
- Adayların hepsi düzlemse ağ sonucu kesindir.
- Değilse yalnız aday yüzlere OCCT sorgusu yapılır; tek yüze sorgu, bütün katıya sorgudan çok ucuzdur. 8'den fazla aday varsa bütün katıya tek sorgu yapılır.
- Ağ yüz numaralarının OCCT yüz sırasıyla aynı olduğu doğrulandı: 509/509 kontrol. İşlem ayrıca sayıları karşılaştırır, uyuşmazsa hata verir.

## 4. Doğruluk (bütünleşik test, `tests/sapma-occt-entegrasyon.test.mjs`) [D]

Parçalar:
- radyuslu blok + Ø20 delik + 2 radyuslu cep (45 yüz)
- pahlı flanş + 6 delik + radyuslu göbek (16 yüz)
- dönel mil: silindir + koni + küre (4 yüz)
- 100 delikli plaka 200×200 (110 yüz)

Tarama benzetimi: ince OCCT ağı (0,002 mm) üzerinde alan orantılı noktalar, normal yönünde ±0,3 mm.

| Ölçüt | Sonuç |
| --- | --- |
| `auto` = `all` (her nokta bütün katıya OCCT) | 4 parçada en büyük fark **0** (≤ 1e-6 istendi) |
| `auto` sonucu ağ inceliğinden bağımsız (0,01 / 0,05 / 0,2 mm) | fark ≤ 1e-6; ayrıca 50 000 noktada RMS / P99 / max birebir aynı |
| `none` (yalnız ağ) hatası ≤ ölçülen sınır B | 4 parçada sağlandı; kesin hesapta sınır aşımı 0 |
| İşaret | Belirsiz işaretlenmemiş hiçbir noktada hata yok. Kontrol bağımsız ışın paritesiyle yapıldı (ince ağ, Möller–Trumbore), hem üretim yönüyle uyuşmayan her noktada hem 200 rastgele noktada. |
| BREP metni girdisi | parça tanımıyla aynı sonuç (≤ 1e-6) |
| Süre bütçesi aşımı | atlanan noktalar sayılır; yüzey kararı kabul vermez |
| Hatalı girdi | anlaşılır hata (işçi mesaja çevirir) |
| Aktarım | `perPoint` dizileri ayrı ArrayBuffer, `structuredClone(..., {transfer})` ile denendi |

İşaret testinde bulunan ve **motor hatası olmayan** durumlar şeffaflık için:
- **Flanş (teğet kama):** Göbeğin taban radyusu flanş yüzeyine teğet biniyor. Benzetimin "dışarı" kaydırdığı bazı noktalar bu mikron kalınlığındaki kamayı geçip göbek malzemesine giriyor. Motor bunlara doğru biçimde "−" diyor; ışın paritesi de aynı sonucu veriyor.
- **Ağ sınırının altındaki noktalar:** Kesin uzaklığı ≤ B olan noktalarda ağ ile gerçek yüzey noktanın iki yanında olabiliyor. Bu noktalar `ambiguous` işaretli ve sözleşmenin yüzey kararı onları iki yöne de sayıyor.

## 5. Performans ve bellek (`node --expose-gc tests/sapma-perf.mjs`) [D]

Ortam: Intel Xeon 2,1 GHz, 2 çekirdek, Node 22.23.5, tek iş parçacığı. **Telefonda ölçülmedi [X]**; tahminim 2–5 kat yavaş [T].
Ayrıntılı ve son ölçüm: `reports/sapma-perf.json` (denetim paketinde).

| Parça | Nokta | Kip | Üçgen | Toplam (sn) | Katı + ağ (ms) | Ağ katmanı (ms) | Kesin katman (ms) | OCCT'ye giden nokta | RSS tepe (MB) | WASM (MB) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plaka 100 delik 200×200 | 10.000 | auto | 25.932 | 2.52 | 551 | 114 | 238 | 2.162 | 356.7 | 120 |
| plaka 100 delik 200×200 | 100.000 | auto | 25.932 | 5.63 | 688 | 772 | 2.186 | 21.650 | 405.5 | 120 |
| plaka 100 delik 200×200 | 1.000.000 | auto | 25.932 | 30.2 | 662 | 5.859 | 19.835 | 216.524 | 523.9 | 120 |
| plaka 100 delik 200×200 | 10.000 | none | 25.932 | 2.5 | 651 | 100 | 0 | 0 | 480.2 | 120 |
| plaka 100 delik 200×200 | 100.000 | none | 25.932 | 3.33 | 570 | 777 | 0 | 0 | 495.4 | 120 |
| plaka 100 delik 200×200 | 1.000.000 | none | 25.932 | 10.04 | 639 | 5.756 | 0 | 0 | 588 | 120 |
| plaka 400 delik 300×300 (büyük) | 100.000 | auto | 102.780 | 31.98 | 7.575 | 1.575 | 4.268 | 31.629 | 1269.6 | 1133.2 |
| dönel mil (silindir + koni + küre) | 100.000 | auto | 13.322 | 9.37 | 184 | 187 | 8.380 | 86.444 | 1262.1 | 1133.2 |
| radyuslu blok + cepler | 100.000 | auto | 5.480 | 3.12 | 76 | 351 | 2.243 | 36.743 | 1262 | 1133.2 |
| plaka 400 delik 300×300 (büyük) (ağ 0.002) | 100.000 | auto | 197.612 | 43.47 | 17.946 | 1.603 | 3.557 | 31.265 | 1560.4 | 1389.3 |
| plaka 400 delik 300×300 (büyük) | 10.000 | all | 102.780 | 66.51 | 7.304 | 191 | 38.230 | 10.000 | 1501.1 | 1389.3 |
| plaka 400 delik 300×300 (büyük) | 10.000 | auto | 102.780 | 27.48 | 7.527 | 186 | 527 | 3.172 | 1543.8 | 1389.3 |

Okuma notları:
- "Katı + ağ" sütunu OCCT ağı ve hazırlıktır; katıyı kurma süresi (`K.model`) toplamda vardır, ayrı sütunda yoktur. Büyük plakada bu ~20 sn'dir ve uygulamanın mevcut boolean kodundan gelir.
- **`auto` / `all` (büyük plaka, 10 000 nokta):** kesin katman 0,56 sn'ye karşı 39,8 sn (≈ 70 kat). Sonuçlar aynıdır (bölüm 4).
- **1 milyon nokta, 100 delikli plaka:** `auto` 30,2 sn, `none` 10,0 sn. `sapmaRaporu`'na `meshResult` eklenmeden önce 35,3 ve 17,1 sn'ydi; ağ katmanı iki kez koşuyordu.
- **WASM sütunu süreç boyunca birikimlidir** (WASM belleği küçülmez). 1133 / 1389 MB'ye çıkış, büyük plakanın `K.model` + `K.mesh` adımlarından gelir; aşamalı ölçüm bölüm 5'te.

**Bellek:**
- **Sızıntı yok:** aynı iş 8 kez koşturuldu; 2.–8. koşu arasında JS heap +0,1 MB, WASM 0 MB.
- **Sapma işinin kendisi WASM belleğini büyütmüyor.**
- **Büyük plakadaki bellek, uygulamanın mevcut koduna ait:** 400 delikli 300×300 plakada WASM 100 → **743 MB** (`K.model`, 400 sıralı boolean, ~20 sn) → **1133 MB** (`K.mesh`, ~7 sn). Bu değerler ağ toleransından bağımsız. Telefonda bu boyutta bir parça uygulamanın kendisinde de kurulamayabilir [T]. **Bu, sapma motorundan ayrı bir uygulama bulgusudur** (öneri: çok delikli parçalarda delikleri tek bir birleşik gövdeyle çıkarmak; ayrı iş).
- 1 milyon nokta: RSS tepe 0,52 GB (auto) / 0,59 GB (none). Girdi Float32 12 MB; üstüne işaretli uzaklık, yüz numarası ve en yakın nokta dizileri. Telefonda 1 milyon noktayı parça parça işlemek gerekecek [T].

## 6. Bilinen sınırlar

1. Ağ hatası sınırı B örneklemeyle bulunur (en riskli üçgenlerden 3000 nokta) ve kesin bir garanti değildir. Kesin hesap sırasında B'yi aşan fark görülürse `boundExceeded` sayılır; testlerde 0. **[D]**
2. İşaret ağdan gelir. Bu OCCT derlemesinde katı sınıflandırıcı yok (`BRepClass3d_SolidClassifier`, `BRepClass_FaceClassifier` bağlı değil). Kesin uzaklığı ≤ B olan noktalar `ambiguous` sayılır. **[D]**
3. Çok kenarlı düzlem yüze OCCT sorgusu pahalı (408 kenarlı üst yüz 2,9 ms, delik yüzü 0,02 ms). Aday yöntemi bu sorguyu yalnız gerektiğinde yapar. **[D]**
4. Bütün katıya sorgu (`all`) karmaşık parçada nokta başı ~4 ms; yalnız referans içindir. **[D]**
5. Fiziksel tarama verisiyle test yok; bütün doğruluk ölçütleri benzetimle. **[X]**
6. Telefonda hız ve bellek ölçülmedi. **[X]**
