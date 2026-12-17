# SurfaceCraft → Çizim Atölyesi (WebAssembly)

Kaynak: https://github.com/d0pawlus/SurfaceCraft 0.4.0 (MIT OR Apache-2.0). Alınan: `geom`, `fit`, `align` (saf Rust,
nalgebra + rayon; tarayıcıda tek iş parçacığında sıralı çalışır). Alınmayan: `kernel` (solidcore B-rep), `engine`, `deviation`
(kernel'e bağlı), `doc`, `io`, `sketch`, `ui-egui`, `mcp`, `ai`, `apps/*`. NURBS yüzey, kırpma, kalınlık, sapma ve STEP
uygulamanın OCCT çekirdeğinde (`scan/serbest-occt.js`, `scan/bspline-ls.js`).

| İşlev (src/lib.rs) | SurfaceCraft | Uygulamada |
| --- | --- | --- |
| `bolgele` | `fit::segment` + `fit_auto` | Tarama → 🧩 Serbest yüzey → Bölgelere ayır |
| `izgara` | `fit::resample::height_grid` + `fit::outline` | NURBS için düzenli ızgara ve kırpma sınırı |
| `parcala` | `fit::charts::split_charts` | kıvrılan bölgeyi parçalara bölme |
| `hizala` | `align::pair_coarse` (tanımlayıcı arama + ICP) | Tarama → ＋ Tarama ekle (hizala) |
| `gurultu` | `fit::noise::noise_estimate` | tarayıcı gürültüsü |

Derleme (Rust 1.99.1, `rust-toolchain.toml`):

```sh
cd tools/surfacecraft-wasm
cargo build --release --target wasm32-unknown-unknown
wasm-bindgen --target web --no-typescript --out-dir ../../vendor/surfacecraft --out-name surfacecraft \
  target/wasm32-unknown-unknown/release/cizim_surfacecraft.wasm
```

Kaynak testleri (geom + fit + align, `--profile ci`, 17 Aralık 2026, bu ortam): **615 geçti, 0 başarısız, 9 yok sayıldı**
(yok sayılanlar SurfaceCraft'ın kendi işaretlediği uzun performans ölçümleri).

Uygulama testleri: `tests/surfacecraft.test.mjs` (WASM + OCCT, sentetik), e2e `C-Serbest`.
Sentetik test sonuçları algoritmanın doğruluğudur; **fiziksel tarama hassasiyeti değildir**.

Bilinen sınırlar:
- Bölgeleme en çok 30.000 üçgende (üstü sadeleştirilir); masaüstünde ~4 sn / 21 bin üçgen, telefonda birkaç kat yavaş.
- NURBS sapması, ızgaraya örnekleme (MLS) hatasıyla sınırlı: dar / keskin tümseklerde daha sık ızgara (100) gerekir.
- `hizala` örtüşen yüzeyde belirgin özellik yoksa dürüstçe "belirsiz" der; birleştirme o zaman kullanıcı onayıyla.
- OCCT `GeomAPI_PointsToBSplineSurface` gürültülü veride dakikalarca sürebildiğinden kullanılmadı; yerine sınırlı süreli
  en küçük kareler B-spline (SurfaceCraft'ın "toleransa uyan en küçük kontrol ağı" yaklaşımı).
