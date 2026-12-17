# Ortak ölçüm sözleşmesi — `olcum/1`

Çizim Atölyesi'nin tarama / tersine mühendislik zinciri ile ChatGPT'nin geliştirdiği **precision-gate V1** arasındaki ortak dil.
Kod: `scan/olcum-sozlesmesi.js` (kurallar, kararlar ve doğrulayıcılar), `scan/sapma.js` (ağ tabanlı sapma motoru),
`scan/sapma-occt.js` (OCCT kesin katmanı). Testler: `tests/olcum-sozlesmesi.test.mjs`, `tests/sapma.test.mjs`, `tests/sapma-occt.test.mjs`,
`tests/olcum-regresyon.test.mjs` (ChatGPT denetimi bulgularının regresyonları; `OLCUM_SCAN_DIR` ile eski sürüme karşı koşturulabilir).

**Sürüm geçmişi:** v1-r1 ilk sürüm · **v1-r2** ChatGPT bağımsız denetimi (17 Aralık 2026) sonrası: 8 bulgu + 6 ek inceleme düzeltildi (bölüm 8).

Durum: **uygulamaya bağlandı (tarama-entegrasyon dalı).** Tarama / STL içe aktar penceresinde "📏 Ölçüm kontrolü": sapma haritası (OCCT işçisi), kapsama, ölçülen / tahmini ayrımı ve Precision Gate V1 kararı (`scan/olcum-kontrol.js`, `scan/olcum-kontrol-ui.js`). Ana dala birleştirme kullanıcı onayına bağlı.
Bu sözleşme bir metroloji standardına uygunluk iddiası taşımaz.

## 1. Kesin kurallar

| Konu | Kural |
| --- | --- |
| Uzunluk birimi | Her yerde `mm`. Her kontrol ve rapor `unit: "mm"` taşır; başka değer (eksik dahil) reddedilir. Dönüştürme girişte, sözleşme dışında yapılır. |
| Açı birimi | `rad` |
| Koordinat | Sağ el kuralı, **+Y yukarı** (uygulama sahnesi), parça çerçevesi, mm. |
| Kontrol hatası | `errorMm = modelMm − measuredMm` (model büyükse +). |
| Yüzey sapması | `+` = tarama noktası modelin dışında (fazla malzeme / model küçük), `−` = içeride. |
| Tolerans | İki sınırlı, işaretli: `{ lowerMm, upperMm }`, `lowerMm < upperMm`. Simetrik ±t → `{-t, +t}`; tek yönlü +0,1/0 → `{0, 0.1}`. Her kontrolün kendi toleransı vardır. |
| İşaretli ölçüler | `position` ve `distance` eksi olabilir; `length`, `diameter`, `radius`, `flatness` olamaz. |
| Sayısal karşılaştırma | Kararlar **kesin ondalık aritmetikle** (BigInt) verilir: her sayı JavaScript'in en kısa ondalık gösterimiyle (= yazılan ondalık) tamsayı mantis + ölçeğe çevrilir; **yuvarlama yoktur**. (r1'deki nanometre yuvarlaması 0,0300004 + 0,0200004 için yanlış kabul veriyordu.) |
| Ham doğrulama | Her değer dönüştürmeden önce doğrulanır: `expandedMm` sonlu ve **> 0** (0 ve eksi reddedilir), `k > 0`. Dışa açık fonksiyonlar `null` dahil hiçbir girdide istisna fırlatmaz. |
| Belirsizlik bütçesi | `uncertainty = { expandedMm, k, components: [{ name, uMm, type:'A'|'B', basis }], correlations?: [{ a, b, r }] }`. `basis` ∈ certificate, calibration, reference-standard, repeatability, resolution, temperature, mesh, algorithm, estimate. `u_c² = Σu² + 2Σ r·u_a·u_b`, `U = k·u_c`; `expandedMm` bütçeyle tutarlı olmalı (göreli 1e-9). Bütçesiz ya da `estimate` dayanaklı belirsizlik **ölçüm kanıtı sayılmaz**. Kontrol ölçüsünde `estimate` bileşen yasak. Yardımcılar: dikdörtgen `a/√3`, çözünürlük `r/√12`, tekrar `s/√n`. |
| Karar kuralı | `accept`: `e−U ≥ lower` ve `e+U ≤ upper` · `reject`: `e+U < lower` ya da `e−U > upper` · `indeterminate`: arası · `insufficient`: `2U ≥ upper−lower` · `invalid`: girdi bozuk. Aralık (yüzey) için aynı kural alt uç ve üst uçla: uçlardan biri belirsizlik dahil dışarıdaysa red. |
| Veri kaynağı | `reference` (izlenebilir bağımsız alet), `scan`, `fit` (taramadan hesap), `design` (nominal), `estimate` (yapay zekâ / fotoğraf kestirimi / varsayım), `declared` (kullanıcı beyanı). Başka değer = `estimate`. |
| Kontrol ölçüsü | `source: "reference"`, `independent: true` (ölçeklemede / uydurmada kullanılmamış), `traceability: {instrument, certificate}` dolu, belirsizlik > 0. Biri eksikse kontrol geçersizdir ve hata yolu hangi kontrolün hangi alanı olduğunu söyler (`checks[1].independent`). |

## 2. Ölçülen ve tahmin edilen geometrinin ayrılması

Durum **beyandan değil, kaynaktan ve kanıttan türetilir** (`status` alanı gelse bile yok sayılır):

| Kaynak | Şart | Durum |
| --- | --- | --- |
| `reference` | bütçeli belirsizlik + izlenebilirlik | `measured` (yoksa `estimated`) |
| `scan` | bütçeli belirsizlik (dayanak `estimate` değil) | `measured` (yoksa `estimated`) |
| `fit` | bütçeli belirsizlik + `derivedFrom` boş değil + **her kimlik kayıtta var** (`sources` ya da `features`) + her kaynak `measured`/`derived` (zincir özyinelemeli, döngü = `CYCLE`) | `derived` (yoksa `estimated` + `problems`: `UNKNOWN_SOURCE`, `WEAK_SOURCE`, `CYCLE`, `NO_DERIVATION`) |
| `design` | — | `nominal` (ölçüm değil, güç katmaz) |
| `estimate`, `declared`, bilinmeyen | — | `estimated` |

Türetilmiş değer **en zayıf girdisi kadar güçlüdür** (`measured > derived > estimated`); nominal (tasarım) kaynak güç katmaz. Bir geometri öğesinin durumu parametrelerinin en zayıfıdır;
`ogeDurumu(f, { sources, features })` ve `ayir(features, { sources })` kaynak kaydı ister; `ayir` her parametreyi `öğe.parametre` adıyla dört listeye ayırır. Üretim kilidi ve arayüz bu listeyi kullanır: `estimated` listesinde kritik ölçü varsa üretim yok.

```js
// geometri öğesi
{ id: 'delik1', type: 'cylinder', derivedFrom: ['tarama-1'],
  params: { d:     { value: 10.02, unit: 'mm', source: 'fit', uncertainty: { expandedMm: 0.03, k: 2 } },
            depth: { value: 20,    unit: 'mm', source: 'estimate' } } }   // sources: [{ id:'tarama-1', source:'scan', uncertainty:{...bütçe} }] verilirse
                                                                        // → öğe 'estimated'; d 'derived', depth 'estimated'
```

## 3. Veri yapıları (paylaşılan JSON; alan adları İngilizce)

```js
// Kontrol ölçüsü (kapının temel kanıtı)
Check = { id, feature?, quantity: 'length'|'diameter'|'radius'|'position'|'distance'|'angle'|'flatness'|'surface',
          nominalMm?, measuredMm, modelMm, unit: 'mm',
          tolerance: { lowerMm, upperMm },
          uncertainty: { expandedMm, k, components: [{ name, uMm, type, basis }], correlations? },   // bütçe zorunlu
          independent: true, source: 'reference',
          traceability: { instrument, certificate, calibratedAt? } }

// Sapma raporu (scan/sapma.js → sapmaRaporu(); raporJSON() nokta dizilerini çıkarır)
DeviationReport = { contract: 'olcum/1', unit: 'mm', signConvention, method: 'mesh'|'mesh+occt-exact',
          points, n, unmatched, exactFailed, exactSkipped,   // points = n + unmatched + exactFailed + exactSkipped ; n = stats.n = Σ perFace.n
          maxDistanceMm, ambiguousSign, ambiguousAbsMaxMm,
          reference: { kind: 'brep-tessellation', meshToleranceMm, triangles, areaMm2,
                       quality: { closed, openEdges, nonManifold, degenerate, inconsistentEdges,
                                  orientation: 'outward'|'inward'|'inconsistent'|'open'|'degenerate', signedVolumeMm3, signReliable, corrected } },
          stats: { n, signed: { min, max, mean, std, p1, p99 }, abs: { mean, rms, p50, p95, p99, max } },   // doğrulayıcı: ≥0, sıra, sayım
          perFace: [{ face, n, signed, abs, coverage }],          // face = OCCT B-Rep yüz numarası
          coverage: { ratio, radiusMm, spacingMm, samples, normalAngleDeg },
          uncertaintyContributions: [{ name, uMm|null, type, basis, note }] }

// precision-gate V1 girdisi
GateInputV1 = { contract: 'olcum/1', unit: 'mm', checks: [Check...],
          deviation: DeviationReport|null, surfaceTolerance?: { lowerMm, upperMm },
          coverage: { ratio, minRequired },
          scale:    { verified, source, errorPpm? },
          topology: { valid, source },
          sources:  [{ id, source: 'scan', uncertainty, ... }],   // tarama kayıtları (derivedFrom bunlara bağlanır)
          features: [Feature...] }                                 // sources ∪ features kimlikleri benzersiz olmalı
```

Yüzdelikler **en yakın sıra** yöntemiyle: `P_p = sıralı[ceil(p/100·n) − 1]` (ara değerleme yok; her yüzdelik gerçek bir noktadır).

## 4. precision-gate V1 için önerilen arayüz (ChatGPT tarafı)

```js
evaluatePrecisionV1(input: GateInputV1) → {
  contract: 'olcum/1',
  status: 'EVIDENCE_PASS' | 'REJECTED' | 'INDETERMINATE' | 'NOT_MEASURED',
  productionAuthorized: false,                    // her zaman (V0 ile aynı)
  reasons: [{ code, path?, checkId?, message }],  // kod listesi: scan/olcum-sozlesmesi.js CODE + kapı kodları
  results: [{ id, errorMm, decision: 'accept'|'reject'|'indeterminate'|'insufficient', lowerGuardMm, upperGuardMm }],
  surface?: { decision, p99Mm, maxMm, coverage },  // deviation verildiyse
}
```

Öneriler:
1. Girdiyi önce `kapiGirdisiDogrula()` ile doğrula; geçersizse `REJECTED` + hataları aynen `reasons`'a aktar (çökme yok, `null` dahil).
2. Her kontrolü `toleransKarari()` ile değerlendir (aynı fonksiyon: iki tarafın kararı birebir aynı olur). `insufficient` → kapı `NOT_MEASURED`.
3. Yüzey için `yuzeyKarari({ report, tolerance, scanUncertainty, statistic: 'max'|'p99' })` kullan. **İşaretli uçlar** (signed.min/max ya da p1/p99) kullanılır, mutlak değer değil;
   işareti belirsiz noktalar iki yöne de sayılır; `U = k·√(u_tarama² + Σ ağ katkısı²)` (`scanUncertainty` bütçeli zorunlu); ağ katkısı `null` → `invalid`;
   değerlendirilmeyen nokta (eşleşmeyen / kesin hesapta başarısız / atlanan) varsa kabul verilmez (`indeterminate` + `POINTS_NOT_EVALUATED`);
   işaret güvenilmezse (`signReliable: false`) asimetrik tolerans `indeterminate`, simetrikte mutlak uçlar.
4. `ayir(features, { sources }).estimated` boş değilse kritik geometri doğrulanmamış sayılır.
5. Kontrol çeşitliliği (V0 denetiminde bulunan eksik): en az 3 kontrol **ve** en az 2 farklı `quantity` **ve** en az 2 farklı `feature` önerilir.
6. Geçiş dönemi için `v0Girdisi(v1)` dönüştürücüsü var; asimetrik ya da kontrol başına farklı tolerans V0'a aktarılamaz → `input: null` + neden.

## 5. Sapma haritası motoru mimarisi

```
tarama noktaları ──► sapma.js (telefon / Worker, saf JS)
                      referansHazirla(OCCT mesh): köşe kaynaştırma → yön denetimi (yönlü kenarlar + işaretli hacim;
                        içe dönük → işaret çevrilir, tutarsız/açık → signReliable false) → yüz/kenar/köşe sözde normalleri → BVH
                      sapmaHesapla: en yakın üçgen (BVH) → işaretli uzaklık (sözde normal) → B-Rep yüz no
                      kapsamaHesapla: alan orantılı belirlenimci örnekleme (örnek sayısı ≤ maxSamples, garanti) + ızgara
                        + normal uyumu (≤ 60°): ince duvarın arkası / dik komşu yüz kapsanmış sayılmaz
                      sapmaRaporu → DeviationReport (method 'mesh', ağ kiriş sapması belirsizlik bileşeni)
                           │ kesin değer gerekiyorsa (kritik yüzler / sınırdaki noktalar)
                           ▼
                     sapma-occt.js (OCCT Worker): BRepExtrema_DistShapeShape(köşe, katı) → kesin |d|
                      nokta başı status: 0 hesaplandı / 1 başarısız / 2 atlandı (süre bütçesi); geçersiz şekil → hepsi 1
                      işaret ağdan; |d| ≤ ağ toleransı ya da ağ/kesin uyuşmazlığı → ambiguousSign
                      sapmaRaporu(..., { exact }) → method 'mesh+occt-exact'
```

- Ağ katmanı düzlem yüzlerde kesin, eğri yüzlerde hata ≤ OCCT kiriş sapması (`meshToleranceMm`); bu değer belirsizliğe `a/√3` olarak yazılır.
- OCCT derlemesinde katı içi/dışı sınıflandırıcı (`BRepClass3d_SolidClassifier`) ve `BRepExtrema_SupportType` bağlı değil; işaret bu yüzden ağdan gelir.
- Worker'a bağlama (sonraki adım, ayrı PR): `occt-ops.js`'e `deviation-exact` işlemi eklenecek; bu dalda mevcut dosyaya dokunulmadı.
- Open3D: yedek teknoloji (sunucu tarafı ICP / çok büyük bulut). Bu motor ona bağımlı değil.

## 6. Ölçülen sonuçlar (v1-r2, bu dalda, Node 22.23.5, çalışma ortamı — telefonda ayrıca ölçülmeli)

Ayrıntılı çıktı denetim paketindeki `sonuclar/` klasöründe.

| Ölçüm | Sonuç |
| --- | --- |
| Testler | olcum-sozlesmesi, sapma, sapma-occt, olcum-regresyon: hepsi geçti; mevcut tarama testleri (scan, scan-occt, olcu-oturt, photo-*) değişmeden geçti |
| Regresyon testleri eski koda (r1, commit 284dadd) karşı | bulguları yeniden üreten 23 test kırmızı; kontrol amaçlı 4 test iki sürümde de yeşil |
| Kesin karar özellik testi | 3000 rastgele 1e-9 mm adımlı girdi, sınır çevresine yoğun: BigInt referansıyla birebir aynı |
| Ağ katmanı, gerçek OCCT delikli kutu (tolerans 0,05 mm), 1467 nokta | en büyük hata 0,024 mm; işaret hatası 0; düzlem yüzlerde < 1e-4 mm |
| OCCT kesin katman, aynı noktalar | en büyük hata 3·10⁻¹⁵ mm; ~0,15 ms/nokta |
| Köşe sözde normali, bağımsız kaba kuvvet | L bloğu 12 köşe × 200 nokta ve iğne uçlu dört yüzlü 3000 nokta: işaret ve uzaklık hatası 0 |
| Hız, ağ katmanı | 20 000 nokta / 11 000 üçgen: ~50–70 ms |
| Mutasyon testi (58 bilinçli bozma) | 56 yakalandı; 2 yaşadı — ikisi de eşdeğer: OCCT katmanında geçersiz şekil ve NaN ön kontrolleri kaldırılınca hata yine nokta başı yakalanıp `status 1` olarak sayılıyor (test bunu doğruluyor) |

## 7. Bilinen sınırlar ve açık konular

1. İşaret, kesin katmanda nokta yüzeye ağ toleransından yakınsa belirsiz kalır; raporlanır ve karar iki yönü de hesaba katar.
2. Kapsama: yarıçap ve normal açısı kullanıcı / kapı tarafından seçilir; raporda yazılıdır. Tam kenar üstündeki nokta iki yüze eşit uzaklıktadır; hangisine sayılacağı tanımsızdır.
3. İzlenebilirlik yalnız alanların varlığıyla denetlenir; belge içeriği doğrulanamaz.
4. Kesin ondalık karar, girilen sayının en kısa ondalık gösterimine göre verilir (`0.1 + 0.2` gibi bir hesap sonucu `0.30000000000000004` olarak değerlendirilir); hesaplanan değerler kapıya ham sayı olarak verilmelidir, yuvarlanarak değil.
5. Fiziksel referans parça testi yok. Bu sözleşme ve motor, ölçümün **nasıl değerlendirileceğini** tanımlar; taramanın doğruluğunu kanıtlamaz.

## 8. ChatGPT bağımsız denetimi (17 Aralık 2026) — yapılanlar

| # | Bulgu | Düzeltme | Regresyon testi |
| --- | --- | --- | --- |
| 1 | En yakın nanometreye yuvarlama yanlış kabul | BigInt kesin ondalık karar, yuvarlama yok | `#1` (3 test, 3000 durumluk özellik testi dahil) |
| 2 | −0,0000001 belirsizlik kabul | ham değer dönüştürmeden önce > 0 denetlenir | `#2` |
| 3 | 0 belirsizlik kabul | `expandedMm ≤ 0` → invalid | `#3` |
| 4 | `toleransKarari(null)` TypeError | dışa açık fonksiyonlar null güvenli | `#4` |
| 5 | Var olmayan `derivedFrom` → derived | kaynak kaydı, zincir, güç seviyesi, döngü denetimi | `#5` (7 test) |
| 6 | Negatif / sırasız istatistik kabul | ≥0, sıra, sayım tutarlılığı | `#6`, `M2` |
| 7 | `n=2, stats.n=1` | `points / n / unmatched / exactFailed / exactSkipped` ayrı; değerlendirilmeyen nokta kabulü engeller | `#7` (4 test) |
| 8 | `maxSamples` aşılıyor | alan orantılı sistematik örnekleme, sınır garanti | `#8` (2 test) |
| E1 | Yanlış yönlü kapalı ağ | yönlü kenar + işaretli hacim; içe dönük düzeltilir, tutarsız/açık → `signReliable:false` | `E1` (4 test) |
| E2 | Köşe sözde normali bağımsız test | L bloğu + iğne ucu kaba kuvvet | `E2`, `M3` |
| E3 | Yakın komşu yüzey yanlış kapsama | normal uyumu (≤ 60°) | `E3` (2 test), `M4` |
| E4 | Asimetrik yüzey toleransında mutlak değer | `yuzeyKarari`: işaretli uçlar, belirsiz işaret iki yönde | `E4` (4 test), `M1` |
| E5 | Korelasyon ve kaynak doğrulaması | korelasyonlu birleştirme, `basis` zorunlu, bütçe tutarlılığı | `E5` (5 test) |
| E6 | OCCT başarısız noktalar | nokta başı `status`, geçersiz şekil güvenli, raporda ayrı sayım | `sapma-occt.test.mjs` (3 test) |

Mevcut testler korundu; yeni kurallar (bütçe zorunluluğu, kaynak kaydı, yeni rapor alanları, kapsama normal uyumu) yüzünden 11 testin fikstürü ya da beklentisi güncellendi (olcum-sozlesmesi 9, sapma 2), hiçbir test silinmedi.
