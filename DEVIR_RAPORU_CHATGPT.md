# ChatGPT Devir Raporu — Çizim Atölyesi
Tarih: 2026-12-06 (UTC)
Depo: moneypara3460-commits/cizim-atolyesi
Kaynak: GitHub PR/commit ve main dosyaları, Actions logları, Supabase Edge Function/migration/tablo/log kayıtları. Doğrulanmayanlar açıkça işaretlidir.

## 1. Özet (5 satır)
- Görev A (AI şaseyi 3B görsün ve düzeltsin): **Yarım**. 3B özet, sayfalama ve düzenleme işlemleri eklendi; 350/150 mm kabul ölçütü doğrulanmadı.
- Görev B (AI usta dilini anlasın): **Yarım**. Atölye dili isteme eklendi; 10 örnek test yalnızca istem metninde ifade arıyor, gerçek model davranışını ölçmüyor.
- Görev A/B PR #164 ile 2026-12-06'da main'e birleşti.
- Hazır makine elemanı kataloğu ve zincir dişlisi ön modeli PR #167 ile 2026-12-06'da main'e birleşti.
- Android 117 internal yüklemesi başarılı; Supabase işlevleri v2 ve yeni kodla yeniden dağıtılmadı.

## 2. Git durumu
İlgili dallar: `main`, `ai-sase-usta-dili`, `ai-hazir-makine-elemanlari`, `release/ai-hazir-elemanlar-main`, `devir-chatgpt`. Depoda ayrıca `ai-duzenle`, `ai-hata-mesaji`, `ai-muhendis`, `ayk-ai-sablon`, `feature/ai-multiview-photo-to-cad`, `guvenlik-izin-ai-sinir` gibi dallar var.

Commit / PR:
- PR #164 main merge SHA: `a48e2dca5ec86332bd747b5d1a5af1d774543fe5`; mesaj: `AI Mühendis: 3B şase analizi ve usta dili (#164)`. Head SHA: `11adb2ac022c569b9f21e87eb81496ce7a246737`. 15 dosya.
- PR #165 merge SHA (base `ai-sase-usta-dili`): `6366c4063dcbc2011569c3b66cc57446694663c8`; mesaj: `AI Mühendis: hazır makine elemanları (#165)`. Head SHA: `1d155f795a77e6eea5d691b5b89f076535eb6f53`. 9 dosya. Bu tek başına main'e merge değildi.
- PR #166: kapalı, merged=false; eski çakışmalı aktarım PR'ı.
- PR #167: main'e merged. Head branch `release/ai-hazir-elemanlar-main`, head SHA `d3a07618649e7cd3357afe0764aa5b728a9f4df0`, merge SHA `d4c9845908be33a534c9cc8c4c0a0fa99d147fee`; mesaj: `AI Mühendis: hazır 3B makine elemanları (#167)`. 9 dosya.
Main'e #164 ve #167 birleşti. Yerel çalışma ağacı GitHub üzerinden görülemediği için yerel commit edilmemiş değişiklik olmadığı doğrulanamaz. Uzak depoda push edilmemiş commit saptanmadı; yerel push kuyruğu doğrulanamadı. Bu rapor `devir-chatgpt` dalına commit ediliyor.

## 3. Değişen dosyalar
### PR #164
- `app.js`: `saseAIozeti` import'u ve seçili serbest şase için `saseBilgisi` callback'i; `frameCalc(p)` verisi AI araçlarına bağlandı.
- `klasik.html`: uygulama cache sürümü güncellendi.
- `muhendis/araclar.js`: salt-okunur `sase_analiz` aracı eklendi.
- `muhendis/sase-ozet.js`: yeni 3B düğüm/üye/profil özeti, kaynak çizim indeksleri ve sayfalama.
- `muhendis/sohbet.js`: şase öneri satırları ve şase geometrisini kapsayan model parmak izi.
- `muhendis/ui.js`: şase analiz aracı adı ve import cache güncellemesi.
- `scan/ai-duzenle.js`: `frame_move_node`, `frame_add_member`, `frame_delete_member` uygulaması ve indeks/tür doğrulaması.
- `supabase/functions/_shared/duzen.ts`: şase düzenleme işlemleri ve indeks kuralları sistem talimatına eklendi.
- `supabase/functions/_shared/muhendis.ts`: şase analiz araç şeması, izin listesi ve atölye dili istemi.
- `tests/ai-duzenle.test.mjs`: şase düzenleme uygulama/güvenlik testleri.
- `tests/e2e/run.mjs`: şase AI E2E senaryosu.
- `tests/muhendis.test.mjs`: şase aracı/izin/usta dili testleri.
- `tests/sase-ai.test.mjs`: yeni şase AI testi.
- `tests/sase-ozet.test.mjs`: 3B özet/sayfalama testleri.
- `yeni/index.html`: app cache sürümü.

### PR #167
- `app.js`: hazır eleman ekleme callback'i, zincir parametrelerinin korunması ve APP_VER.
- `elemanlar.js`: IEC motor, NMRV, UCP/UCF, sigma, kama, ISO 4762 imbus, ayarlı ayak, teker ve ISO 606 B zincir dişlisi geometri/ölçü desteği.
- `klasik.html`: app cache sürümü.
- `muhendis/araclar.js`: `hazir_eleman_katalog` ve kullanıcı onaylı `hazir_eleman_oner`; zincir `dis` / `delik` parametre aktarımı.
- `muhendis/ui.js`: hazır eleman Ekle/Vazgeç kartı, model izi kontrolü ve geri alma.
- `supabase/functions/_shared/muhendis.ts`: hazır eleman araç şemaları, izin listesi ve geometri doğruluk uyarıları.
- `tests/elemanlar.test.mjs`: ISO 606 zincir dişlisi 3B dış çevre/kalınlık/hacim testi.
- `tests/muhendis.test.mjs`: katalog, izin, diş sayısı ve delik aktarımı testleri.
- `yeni/index.html`: app cache sürümü.

Cache:
- `app.js`: `APP_VER = '20261206e'`.
- Importlar: `muhendis/sase-ozet.js?v=20261206b`; `muhendis/ui.js?v=20261206e`; `muhendis/araclar.js?v=20261206e`; `muhendis/sohbet.js?v=20261206a`; `scan/ai-duzenle.js?v=20261206a`; `elemanlar.js?v=20261206e`.
- `klasik.html` ve `yeni/index.html`: `app.js?v=20261206e`.
- #164 ara cache etiketleri AI modüllerinde `20261206a`, şase özetinde `20261206b`; #167 ile UI/araclar/elemanlar `20261206e`.

## 4. Görev A ayrıntısı
### Kök neden
Önceki AI bağlamı şaseyi genel parça özeti/sınır kutusu düzeyinde görüyordu; gerçek üye uç koordinatları ve derinlik açık biçimde verilmediğinden 3B geometriyi ayırt edemiyordu. Yeni kaynak `frameCalc(p).members`: her üyenin `a`/`b` 3B uçları, `L`/`Lc` uzunluğu ve profil `pr` ölçüleri. Kaynak serbest çizimi ayrıca `p.dg`, `p.ck`, ortak derinlik `p.fd` ile özetlenir.

### AI'ya gönderilen biçim ve örnek
JSON: `birim`, koordinat yönü, sınırlar, üye/düğüm sayıları, `dugumler`, `uyeler`, `kaynak_dugumler`, `kaynak_cubuklar`, sayfalama alanları ve uyarılar. Üye ve kaynak çizim listeleri ayrı ayrı 80 öğelik sayfalanır; kaynak indeksleri sıfır tabanlıdır.
Aşağıdaki değerler test fixture'ından gelir, gerçek müşteri modeli değildir:
```json
{
  "birim": "mm",
  "koordinat": "X sağ-sol, Y yukarı, Z ön-arka",
  "sinirlar": {"genislik_mm":1000,"derinlik_mm":600,"yukseklik_mm":800},
  "toplam_uye_sayisi": 2,
  "uyeler": [
    {"id":1,"ad":"ön alt kuşak","baslangic":{"x":-500,"y":150,"z":300},"bitis":{"x":500,"y":150,"z":300},"boy_mm":1000,"profil":{"ad":"Kutu 40×40×2","tur":"rect","genislik_mm":40,"yukseklik_mm":40,"et_mm":2}},
    {"id":2,"ad":"sağ alt kuşak (derinlik yönü)","baslangic":{"x":500,"y":350,"z":-300},"bitis":{"x":500,"y":350,"z":300},"boy_mm":600,"yon":"yatay-derinlik"}
  ]
}
```

### Öneri / önizleme / uygula / geri al
- Okuma aracı: `sase_analiz`, seçili serbest şaseyi `saseBilgisi` üzerinden okur.
- Düzenleme işlemleri: `frame_move_node` (X/Y düğümü taşı), `frame_add_member` (mevcut iki düğüm arasına çubuk ekle), `frame_delete_member` (kaynak çubuğu sil).
- Var olan öneri önizleme/uygula/geri al akışı kullanılır. Şase çizim alanları `modelIzi` parmak izine eklendi; model değişmişse eski öneri uygulanmaz.
- İstemci düğüm/çubuk dizilerini kopyalar; şase türü, indeks, düğüm ve yinelenen bağlantı kontrolleri yapar.

350 mm ve 150 mm kuşakları eşitleme kabul ölçütü: **DOĞRULANMADI**. `tests/sase-ozet.test.mjs` üç test içerir: 3B koordinat/yön/profil/adlandırma; 80 öğelik sayfalama; sınırlandırma ve eksik geometri. 350/150 mm kabul senaryosu yoktur.

## 5. Görev B ayrıntısı
Sistem istemine Türkçe atölye dili örnekleri, önce `sase_analiz` ile inceleme, eksik geometriyi uydurmama, mevcut düğüm indekslerini kullanma, ortak Z derinliği `fd` kuralı ve uygun şase düzenleme işlemini seçme eklendi. Hazır motor/redüktör/yatak için kutu/silindir uydurmak yerine katalog/öneri araçlarını kullanma ve üreticiye özgü geometriyi varmış gibi anlatmama kuralı eklendi.

Seçenek kartı: AI `hazir_eleman_oner` ile izinli tip/ölçü önerir. UI Ekle/Vazgeç kartı gösterir. Ekle mevcut `elemanEkle` akışını çağırır; model izi değişmişse eski kart engellenir; geri alma mevcut undo mekanizmasına bağlıdır. Gerçek cihaz tıklama testi yapılmadı.

10 ifade için testin gerçek kapsamı: `tests/muhendis.test.mjs` her ifade için `SISTEM.includes(phrase)` kontrol eder. Bu, sadece metnin sistem isteminde olduğunu kanıtlar; AI'nın cümleyi doğru yorumladığını değil.
1. “alt profil diğer alt profile eşit değil” — prompt varlık kontrolü geçti.
2. “bu ayak kısa kalmış” — prompt varlık kontrolü geçti.
3. “masa sallanıyor” — prompt varlık kontrolü geçti.
4. “şunu ortala” — prompt varlık kontrolü geçti.
5. “delik kaymış” — prompt varlık kontrolü geçti.
6. “bu yamuk olmuş” — prompt varlık kontrolü geçti.
7. “üst kuşakları aynı yap” — prompt varlık kontrolü geçti.
8. “bu dayanır mı” — prompt varlık kontrolü geçti.
9. “ayakları 50 uzat” — prompt varlık kontrolü geçti.
10. “bir çapraz koy” — prompt varlık kontrolü geçti.

## 6. Sunucu (Supabase)
Proje ref: `anqfdlahimxdjovecsyk`.
- `ai-muhendis`: ACTIVE v2, `verify_jwt=false`; dağıtılmış dosyalar: `source/index.ts`, `_shared/istek.ts`, `_shared/muhendis.ts`, `_shared/duzen.ts`, `_shared/ozellik.ts`.
- `model-duzenle`: ACTIVE v2, `verify_jwt=false`; dağıtılmış dosyalar: `source/index.ts`, `_shared/istek.ts`, `_shared/duzen.ts`, `_shared/ozellik.ts`.
- PR #164/#167 sonrasında yeniden dağıtım yok; yeni `sase_analiz`, `hazir_eleman_katalog`, `hazir_eleman_oner` sunucu tanımları canlıya aktarılmadı.
- Migration listesi 2026-12-05 `testci_deneme_uzatma` ile bitiyor; bu iki PR için migration yok. Görünen public tablolar: profiles, subscriptions, ai_usage, deneme_kullanildi, guvenlik_olaylari, guvenlik_bildirim, promosyon_kodlari, promosyon_kullanimlari, deneme_uzatma; RLS etkin.
- 2026-12-05 20:00Z–2026-12-06 20:00Z Edge log sorgusunda `ai-muhendis` için 27 HTTP 200; `model-duzenle` için eşleşen kayıt yok. Bu sorguda 4xx/5xx görülmedi. Deno console/error loglarının tamamı ayrıca taranmadı.

## 7. Test sonuçları
Tarih 2026-12-06, main merge SHA `d4c9845908be33a534c9cc8c4c0a0fa99d147fee`:
- Node birim/entegrasyon (coverage) logu: 120 test dosyası, 1072 geçti, 2 başarısız. İki başarısızlık `tests/elemanlar.test.mjs`: genel eleman ağı testi ve ISO 606 zincir dişlisi testi. İkisinde `ReferenceError: r3 is not defined`; job başarısız.
- Yayın/obfuscation derlemesi tamamlandı, derlenmiş kod testinde aynı `r3 is not defined` hatasıyla başarısız oldu; sonraki artifact/E2E adımları atlandı.
- Tarayıcı E2E job'u kontrol anında çalışıyordu; `npm run test:e2e` sayısal sonucu doğrulanmadı.
- Gerçek OCCT WebAssembly job'u başarılı.
- Üçüncü taraf kütüphane bütünlüğü job'u başarılı.
- CodeQL #363 başarılı.
- Android #117 başarılı.
- `tests/sase-ozet.test.mjs`: 3/3 geçti.
- `tests/muhendis.test.mjs`: 12/12 geçti.
- `tests/elemanlar.test.mjs`: 6 geçti, 2 başarısız.
- `tests/ai-duzenle.test.mjs`, `tests/sase-ai.test.mjs` ve E2E senaryoları eklendi; ayrı ayrı tamamlanmış test sayıları doğrulanmadı.

## 8. Yayın
- Talimatta sorulan sürüm 115 bu main dağıtımı değildir.
- Android workflow #117, main SHA `d4c9845908be33a534c9cc8c4c0a0fa99d147fee` üzerinde başarılı.
- Log satırı: `tamam: sürüm 117 → internal kanalı`. İmzalı AAB/APK üretildi; Google Play dahili test kanalına AAB yükleme adımı başarılı.
- Bu, gerçek telefona kurulum veya bütün özelliklerin cihazda denenmesi kanıtı değildir.
- PR #164/#167 dosyalarında tanıtım sitesi dosyası yok; tanıtım sitesinin bu görevlerde güncellendiği doğrulanmadı.
- Rapor bu `devir-chatgpt` dalına commit edilir, main'e değil.

## 9. Bilinen hatalar ve riskler
1. **Bloker:** `elemanlar.js` içinde zincir dişlisi bilgi satırlarında `r3(o.da)` çağrılıyor fakat dosyada `r3` tanımı yok. İki test bu nedenle patlıyor. Önce yardımcı tanımlanmalı veya çağrı mevcut yuvarlama fonksiyonuna çevrilmeli.
2. 350/150 mm kuşak eşitleme kabul ölçütü doğrulanmadı.
3. 10 atölye cümlesi testleri yalnız prompt metninde varlığı ölçüyor; semantik cevap/gerçek geometri testi yok.
4. AI şase düzenleme ve hazır parça kartı gerçek Android cihazda denenmedi.
5. Supabase Edge Function'lar v2; yeni araç şemaları canlıya dağıtılmadı.
6. Motor/NMRV bazı dış gövde ayrıntıları temsilî/tipik. ISO 606 zincir dişlisi standart diş çevresi, kalınlık ve merkez deliği içeren ön model; kama kanalı, göbek ve üreticiye özgü bağlantı geometrisi yok.
7. E2E ve Node job'ları rapor anında tamamen sonuçlanmamıştı; E2E sayıları yok.
8. 3B örnek test fixture'ından, gerçek saha şasesinden değil.

## 10. Yarım kalan işler ve sıradaki adımlar
1. `elemanlar.js`: `r3` hatasını düzelt; `tests/elemanlar.test.mjs` genel ağ ve ISO 606 testleri geçmeli.
2. Main'e düzeltme PR'ı aç; `tests/elemanlar.test.mjs`, `tests/muhendis.test.mjs`, `tests/sase-ozet.test.mjs` ve tam Node job'unu yeniden çalıştır.
3. Obfuscation/build testini tekrar çalıştır; derlenmiş kod testleri yeşil olmadan yayınlama.
4. E2E job'unu bitir; Chromium, yeni UI, el kontrolü, CSP, ayakkabı, tanıtım sitesi, hesap/abonelik sonuçlarını kaydet.
5. 350/150 mm kuşak eşitleme senaryosunu gerçek şase geometri hesabıyla test et; AI önerisini uygula ve iki boyun eşit olduğunu doğrula.
6. 10 atölye cümlesi için model çıktısı ve `ops` listesini doğrulayan semantik testler ekle; belirsiz isteklerde soru sormayı da sınat.
7. Testler yeşil olunca `ai-muhendis` ve `model-duzenle` Edge Function'larını main dosyalarıyla yeniden dağıt; mevcut `verify_jwt=false` ayarını koru (işlev içinde auth kontrolü var). Sonra ACTIVE/version doğrula.
8. Dağıtım sonrası giriş yapmış test hesabıyla şase analiz, şase önerisi, hazır katalog ve zincir dişlisi eklemeyi uçtan uca dene; hata loglarını kontrol et.
9. Yeni main commit'inden Android AAB'yi internal'a yükle; gerçek cihazda kurulum, açılış, CAD ekleme/undo ve AI araç çağrısını dene.
10. Tanıtım sitesi ve kullanım/devir notu gerekiyorsa güncelle, ayrı commit ve URL kaydet.

## 11. Kullanıcıya söylenenler
- Kullanıcıya #164/#167'nin main'e girdiği, #166'nın çakışmalı olduğu için kapatıldığı, temiz #167 PR'ının açılıp birleştirildiği söylendi.
- Kullanıcıya testler yeşil olmadan Supabase dağıtımı yapılmayacağı söylendi.
- Bu raporda Android #117'nin sürüm 117'yi internal'a yüklediği; sürüm 115'in bu dağıtım olmadığı kaydedildi.
- Kullanıcı PR #167'yi birleştirdiğini bildirdi. Bu görev sırasında kullanıcıdan başka teknik işlem istenmedi.

---
Rapor yalnızca doğrulanmış uzak depo, CI ve Supabase kayıtlarına dayanır. Test başarısızlığı ve dağıtılmamış Edge Function'lar saklanmamalıdır.
