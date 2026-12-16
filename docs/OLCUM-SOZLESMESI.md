# Ortak ölçüm sözleşmesi — `olcum/1`

Çizim Atölyesi'nin tarama / tersine mühendislik zinciri ile ChatGPT'nin geliştirdiği **precision-gate V1** arasındaki ortak dil.
Kod: `scan/olcum-sozlesmesi.js` (kurallar ve doğrulayıcılar), `scan/sapma.js` (ağ tabanlı sapma motoru),
`scan/sapma-occt.js` (OCCT kesin katmanı). Testler: `tests/olcum-sozlesmesi.test.mjs`, `tests/sapma.test.mjs`, `tests/sapma-occt.test.mjs`.

Durum: **geliştirme dalında, karşılıklı denetim bekliyor.** Mevcut uygulama koduna bağlanmadı; hiçbir mevcut dosya değişmedi.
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
| Sayısal karşılaştırma | Kabul kararı **tamsayı nanometrede** verilir (`nm(mm) = round(mm·10⁶)`); kayan nokta sınır hatası yok. 6 ondalıktan ince girdi nanometreye yuvarlanır. |
| Belirsizlik | Bileşenler `{name, uMm, type:'A'|'B'}`; ilişkisiz varsayımıyla `u_c = √Σu²`, `U = k·u_c` (`assumption: "uncorrelated"` kaydedilir). Yardımcılar: dikdörtgen `a/√3`, çözünürlük `r/√12`, tekrar `s/√n`. Sıfır belirsizlik reddedilir. |
| Karar kuralı | `accept`: `e−U ≥ lower` ve `e+U ≤ upper` · `reject`: `e+U < lower` ya da `e−U > upper` · `indeterminate`: arası · `insufficient`: `2U ≥ upper−lower` (bu yöntemle hiçbir değer kabul edilemez) · `invalid`: girdi bozuk. |
| Veri kaynağı | `reference` (izlenebilir bağımsız alet), `scan`, `fit` (taramadan hesap), `design` (nominal), `estimate` (yapay zekâ / fotoğraf kestirimi / varsayım), `declared` (kullanıcı beyanı). Başka değer = `estimate`. |
| Kontrol ölçüsü | `source: "reference"`, `independent: true` (ölçeklemede / uydurmada kullanılmamış), `traceability: {instrument, certificate}` dolu, belirsizlik > 0. Biri eksikse kontrol geçersizdir ve hata yolu hangi kontrolün hangi alanı olduğunu söyler (`checks[1].independent`). |

## 2. Ölçülen ve tahmin edilen geometrinin ayrılması

Durum **beyandan değil, kaynaktan ve kanıttan türetilir** (`status` alanı gelse bile yok sayılır):

| Kaynak | Şart | Durum |
| --- | --- | --- |
| `reference` | belirsizlik + izlenebilirlik | `measured` (yoksa `estimated`) |
| `scan` | belirsizlik | `measured` (yoksa `estimated`) |
| `fit` | belirsizlik + `derivedFrom` (dayandığı tarama kimlikleri) | `derived` (yoksa `estimated`) |
| `design` | — | `nominal` (ölçüm değil, güç katmaz) |
| `estimate`, `declared`, bilinmeyen | — | `estimated` |

Türetilmiş değer **en zayıf girdisi kadar güçlüdür** (`measured > derived > estimated`). Bir geometri öğesinin durumu parametrelerinin en zayıfıdır;
`ayir(features)` her parametreyi `öğe.parametre` adıyla dört listeye ayırır. Üretim kilidi ve arayüz bu listeyi kullanır: `estimated` listesinde kritik ölçü varsa üretim yok.

```js
// geometri öğesi
{ id: 'delik1', type: 'cylinder', derivedFrom: ['tarama-1'],
  params: { d:     { value: 10.02, unit: 'mm', source: 'fit', uncertainty: { expandedMm: 0.03, k: 2 } },
            depth: { value: 20,    unit: 'mm', source: 'estimate' } } }   // → öğe 'estimated'; d 'derived', depth 'estimated'
```

## 3. Veri yapıları (paylaşılan JSON; alan adları İngilizce)

```js
// Kontrol ölçüsü (kapının temel kanıtı)
Check = { id, feature?, quantity: 'length'|'diameter'|'radius'|'position'|'distance'|'angle'|'flatness'|'surface',
          nominalMm?, measuredMm, modelMm, unit: 'mm',
          tolerance: { lowerMm, upperMm },
          uncertainty: { expandedMm, k, components?: [{ name, uMm, type }] },
          independent: true, source: 'reference',
          traceability: { instrument, certificate, calibratedAt? } }

// Sapma raporu (scan/sapma.js → sapmaRaporu(); raporJSON() nokta dizilerini çıkarır)
DeviationReport = { contract: 'olcum/1', unit: 'mm', signConvention, method: 'mesh'|'mesh+occt-exact',
          n, unmatched, maxDistanceMm, ambiguousSign,
          reference: { kind: 'brep-tessellation', meshToleranceMm, triangles, areaMm2, quality: { closed, openEdges, nonManifold, degenerate } },
          stats: { n, signed: { min, max, mean, std }, abs: { mean, rms, p50, p95, p99, max } },
          perFace: [{ face, n, signed, abs, coverage }],          // face = OCCT B-Rep yüz numarası
          coverage: { ratio, radiusMm, spacingMm, samples },
          uncertaintyContributions: [{ name, uMm|null, type, note }] }

// precision-gate V1 girdisi
GateInputV1 = { contract: 'olcum/1', unit: 'mm', checks: [Check...],
          deviation: DeviationReport|null, surfaceTolerance?: { lowerMm, upperMm },
          coverage: { ratio, minRequired },
          scale:    { verified, source, errorPpm? },
          topology: { valid, source },
          features: [Feature...] }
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
3. Yüzey için `deviation.stats.abs.p99` ve `max` + ağ belirsizliği (`uncertaintyContributions`) `surfaceTolerance` ile aynı kurala girer.
   `uMm: null` (bilinmeyen ağ toleransı) → yüzey kararı verilmez. `ambiguousSign > 0` ve tolerans tek yönlüyse → `indeterminate`.
4. `ayir(features).estimated` boş değilse kritik geometri doğrulanmamış sayılır.
5. Kontrol çeşitliliği (V0 denetiminde bulunan eksik): en az 3 kontrol **ve** en az 2 farklı `quantity` **ve** en az 2 farklı `feature` önerilir.
6. Geçiş dönemi için `v0Girdisi(v1)` dönüştürücüsü var; asimetrik ya da kontrol başına farklı tolerans V0'a aktarılamaz → `input: null` + neden.

## 5. Sapma haritası motoru mimarisi

```
tarama noktaları ──► sapma.js (telefon / Worker, saf JS)
                      referansHazirla(OCCT mesh): köşe kaynaştırma → yüz/kenar/köşe sözde normalleri → BVH
                      sapmaHesapla: en yakın üçgen (BVH) → işaretli uzaklık (sözde normal) → B-Rep yüz no
                      kapsamaHesapla: referans yüzey alan ağırlıklı belirlenimci örnekleme + ızgara
                      sapmaRaporu → DeviationReport (method 'mesh', ağ kiriş sapması belirsizlik bileşeni)
                           │ kesin değer gerekiyorsa (kritik yüzler / sınırdaki noktalar)
                           ▼
                     sapma-occt.js (OCCT Worker): BRepExtrema_DistShapeShape(köşe, katı) → kesin |d|
                      işaret ağdan; |d| ≤ ağ toleransı ya da ağ/kesin uyuşmazlığı → ambiguousSign
                      sapmaRaporu(..., { exact }) → method 'mesh+occt-exact'
```

- Ağ katmanı düzlem yüzlerde kesin, eğri yüzlerde hata ≤ OCCT kiriş sapması (`meshToleranceMm`); bu değer belirsizliğe `a/√3` olarak yazılır.
- OCCT derlemesinde katı içi/dışı sınıflandırıcı (`BRepClass3d_SolidClassifier`) ve `BRepExtrema_SupportType` bağlı değil; işaret bu yüzden ağdan gelir.
- Worker'a bağlama (sonraki adım, ayrı PR): `occt-ops.js`'e `deviation-exact` işlemi eklenecek; bu dalda mevcut dosyaya dokunulmadı.
- Open3D: yedek teknoloji (sunucu tarafı ICP / çok büyük bulut). Bu motor ona bağımlı değil.

## 6. Ölçülen sonuçlar (bu dalda, Node 22.23.5, çalışma ortamı — telefonda ayrıca ölçülmeli)

| Ölçüm | Sonuç |
| --- | --- |
| Testler | olcum-sozlesmesi 36, sapma 22, sapma-occt 8: hepsi geçti; mevcut tarama testleri (scan, scan-occt, olcu-oturt, photo-*) değişmeden geçti |
| Ağ katmanı, gerçek OCCT delikli kutu (tolerans 0,05 mm), 1467 nokta | en büyük hata 0,024 mm; işaret hatası 0 (|d| > tolerans olanlarda); düzlem yüzlerde < 1e-4 mm |
| OCCT kesin katman, aynı noktalar | en büyük hata 3·10⁻¹⁵ mm; ~0,15 ms/nokta |
| Hata enjeksiyonu (bir yüz +0,1 mm, diğerleri σ 0,01 gürültü) | ilgili yüz ortalaması 0,1 ± 0,002 bulundu; diğer yüzler etkilenmedi; std 0,01 ± 0,002 |
| Hız, ağ katmanı | 20 000 nokta / 11 000 üçgen: ~70 ms |
| Mutasyon testi (36 bilinçli bozma) | 33 yakalandı; 3 yaşadı: BVH budamanın gevşetilmesi (yalnız hız — eşdeğer), NaN nokta kontrolü (başka yerde yakalanıyor — eşdeğer), **köşe sözde normali yerine yüz normali (test boşluğu — açık)** |

## 7. Bilinen sınırlar ve açık konular

1. Köşe sözde normali için ayrı test yok (yukarıda); eyer köşeli (iç-dış karışık) bir test parçası eklenmeli.
2. İşaret, nokta yüzeye ağ toleransından yakınsa belirsiz kalır (raporlanır, gizlenmez).
3. Kapsama oranı referans ağ üzerinde örneklemeyle bulunur; örnek aralığı ve yarıçap raporda yazılıdır. Yarıçap seçimi kullanıcının tarama yoğunluğuna göre yapılmalı.
4. Belirsizlik birleştirmesi ilişkisiz bileşen varsayar; ilişkili bileşen (aynı aletle ölçek + kontrol) varsa bu fonksiyon kullanılmamalı.
5. İzlenebilirlik yalnız alanların varlığıyla denetlenir; belge içeriği doğrulanamaz.
6. Fiziksel referans parça testi yok. Bu sözleşme ve motor, ölçümün **nasıl değerlendirileceğini** tanımlar; taramanın doğruluğunu kanıtlamaz.
