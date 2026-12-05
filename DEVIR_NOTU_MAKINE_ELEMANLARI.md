# Devir notu — Çizim Atölyesi (5 Aralık 2026)

Bu not, işi devralacak kişi ya da yapay zekâ için hazırlandı. Sırlar (şifre, anahtar, servis hesabı) bu dosyada **yoktur** ve hiçbir dosyaya yazılmamalıdır.

## 1. Güvenli devir noktası

- Bu notun kendisi dışında yarım kalmış, commit edilmemiş kod **yoktur**. Aşağıdaki işlerin hepsi `main` dalına birleştirildi.
- `main` son commit: `d8d5f50` — "Tanıtım sitesi: AI Mühendis, makine elemanları ve konveyör yenilikleri…" (#163). GitHub'daki 8 kontrolün 8'i başarılı.
- Bu not ayrı dalda: `devir-notu` (main'in üstüne yalnız bu dosya eklendi).
- Son Android sürümü: **1.0.114** (sürüm kodu 114), Play **dahili test** kanalında. Kapalı test ve üretime geçirmeyi kullanıcı Play Console'dan kendisi yapar.
- Supabase `ai-muhendis` fonksiyonu yayında (sürüm 2, `verify_jwt` kapalı; kimliği fonksiyon kendisi doğrular).

## 2. Mimari (kısa)

- Uygulama tarayıcıda çalışan tek sayfa uygulamalarından oluşur, Android'de WebView ile paketlenir. Derleme yok; modüller ES modülüdür.
- Giriş sayfaları: `index.html` / `yeni/index.html` (yeni arayüz), `klasik.html` (klasik arayüz), `tekstil.html`, `ayakkabi.html`. Tanıtım sitesi: `tanitim/`.
- 3B çekirdek: `app.js` (parça listesi, CSG ile model kurma `buildResult`, seçim, geri al, kayıt). Hassas katı işlemleri ve STEP/IGES: `occt.js`, `occt-ops.js`, `occt-ui.js`, `occt-worker.js` (Open CASCADE WebAssembly).
- Makine elemanları: `elemanlar.js` (geometri ve ölçü tabloları), `eleman-ui.js` (seçme ekranı). Standart parçalar: `stdparca.js` (ISO vida, somun, pul, rulman).
- Kontroller: `mfgcheck.js` (üretilebilirlik), `ustagozu.js` (Usta gözü), `assembly.js` (montaj, çakışma).
- AI Mühendis: `muhendis/` klasörü (istemci) + `supabase/functions/ai-muhendis/` ve `supabase/functions/_shared/muhendis.ts` (sunucu).
- Önbellek kırma: bir modül değişince onu içe aktaran **bütün** dosyalardaki `?v=` sürüm dizesi aynı değere yükseltilir, zincir halinde HTML'e kadar.

## 3. Tamamlanan özellikler (sürüm 110–114)

Hepsi testleri geçti ve yayında. Gerçek telefonda kullanıcı "her şey çalışıyor" dedi (5 Aralık).

- **AI Mühendis (110–112):** Her ekrandan açılan yapay zekâ paneli; projeyi uygulamanın kendi araçlarıyla okur, öneri yapar. Gerçek düğme yerleri `ekran_duzeni` ile gönderilir.
- **AI Mühendis 2. aşama (113):** PDF teknik resim eki (en çok 3), video eki (telefonda 4–12 kareye bölünür), öneriyi uygulamadan önce 3B önizleme (yeşil yeni, turuncu değişen, kırmızı silinen), `yuk_testi` aracı (FEA ile sehim/gerilme), Tekstil ve Ayakkabı sayfalarında salt okunur AI.
- **Konveyör ve makine elemanları (114):**
  - `elemanlar.js`: yeni **İmbus cıvata** (ISO 4762, istenirse DIN 9021 pul) ve **Paralel kama** (DIN 6885); NMRV redüktörde kama yuvası; boy okuma (`BOY`, `boyOku`).
  - `eleman-ui.js`: yeni türler için simge, kaynak metni, boy girişi.
  - `examples.js` (konveyör örneği): tahrik milinde kama kanalı + kama, kılavuz tutucuda ayar uzun deliği + Ø6,6 delik, dönüş rulo milinde M6 diş deliği + imbus cıvata + pul.
  - `mfgcheck.js`, `ustagozu.js`, `assembly.js`: hazır elemanların ve cıvataların yanlış alarm vermemesi. Konveyörde Usta kritik bulgusu 0.
- **Tanıtım sitesi (#163):** AI Mühendis ve Makine elemanları kartları, gizlilik sayfasında AI Mühendis veri satırı.

## 4. Yarım kalan / yapılmamış işler

Bunlar **tamamlanmadı**; tamamlanmış gibi gösterilmemeli.

1. **AI Mühendis şaseyi 3B okuyamıyor ve düzenleyemiyor** (kullanıcı 5 Aralık'ta buldu). Kullanıcı "alt profil diğer alt profile eşit değil" dedi (alt kuşaklardan biri ~350 mm, diğeri ~150 mm yükseklikte). AI şaseyi düz 2B çizim gibi yorumladı, derinlik yönündeki profili "fazladan düğüm" sandı, düzeltme öneremedi. Kodda kök neden henüz incelenmedi. Yapılacak: şasenin her profilini (başlangıç, bitiş xyz, profil ölçüsü) AI araçlarına vermek ve şase üzerinde değişiklik önerisi + önizleme eklemek.
2. **AI'nın usta dilini anlaması** (kullanıcının açık isteği): basit atölye cümlelerini ("eşit değil", "oynuyor", "yamuk", "kısa kalmış", kuşak, dikme, travers, lama, köşebent…) anlaması, önce modeli tarayıp farklı olması gerekmeyen ölçüleri bulması, sormadan öneri yapması, emin değilse 2–3 seçenek düğmesiyle tek kısa soru sorması; bunun için basit cümlelerden oluşan bir test listesi. **Başlanmadı.**
3. **AI Mühendis gerçek kullanım kayıtları:** PDF ve video ile gerçek Anthropic çağrısı bu ortamdan sınanamadı; kullanıcı denedi, sorun bildirmedi. `ai-muhendis` fonksiyon kayıtları gözden geçirilmedi.
4. **Teklif edilen, istenmeyen:** konveyörde tambur ve ruloları boru + kapak + mil olarak modellemek (kalan "derin delik" notlarını kaldırır).
5. **Eski bekleyenler:** CNC Güvenli Kesim eksikleri; Göz Kontrol gerçek fotoğrafla deneme; Ayakkabı 3B kalıp (Ümit Abi'nin dosyası bekleniyor).

## 5. Son işlerde değiştirilen dosyalar

- 113 (#161): `app.js`, `muhendis/ekler.js` (yeni), `muhendis/sohbet.js`, `muhendis/ui.js`, `muhendis/yuk.js` (yeni), `muhendis/araclar.js`, `muhendis/sayfa.js` (yeni), `tx/app.js`, `tekstil.html`, `ayakkabi.html`, `klasik.html`, `yeni/index.html`, `supabase/functions/_shared/muhendis.ts`, `supabase/functions/ai-muhendis/index.ts`, testler (`tests/muhendis2.test.mjs` yeni, `tests/e2e/run.mjs`, `tests/e2e/csp.mjs`, fixture'lar).
- 114 (#162): `elemanlar.js`, `eleman-ui.js`, `examples.js`, `mfgcheck.js`, `ustagozu.js`, `assembly.js`, `app.js` (`ustaModel`), önbellek sürüm dizeleri, testler (`tests/elemanlar.test.mjs`, `tests/mfgcheck.test.mjs`, `tests/e2e/run.mjs`).
- #163: `tanitim/index.html`, `tanitim/gizlilik.html`.
- `stdparca.js`, `occt-ui.js`, `occt.js`, `occt-ops.js`, `occt-worker.js` ve STEP içe aktarma bu işlerde **değiştirilmedi**; korunmalı.

## 6. Test sonuçları

- 5 Aralık 2026, `devir-notu` dalında (main `d8d5f50` + bu not), `npm test`: **114 dosya · 1025 geçti · 0 başarısız** (236 sn).
- GitHub, main `d8d5f50`: 8 kontrol, 8 başarılı.
- Sürüm 114 öncesi yerelde tam uçtan uca: klasik 114, yeni 92 senaryo geçti; GitHub'da 12 kontrolün hepsi yeşil.
- Tanıtım sitesi testi (`npm run test:e2e:tanitim`): 3/3 geçti.

## 7. Bilinen hatalar ve sınırlar

- AI Mühendis şase düzenleme / 3B şase okuma eksik (madde 4.1).
- Konveyörde kritik olmayan notlar kalıyor: tambur ve rulo mil deliği çok derin, bant boşlukları, eskiden beri olan ayak ve motor notları.
- Soğuk model kurma süresi sınırı testte 8000 ms; konveyör ~3,6 sn. Listenin sonuna eklenmeyen `add` parçaları ve araya serpilmiş çok `sub` bu süreyi büyütür: yeni çıkarmalar listenin sonuna konmalı, cıvata gibi parçalar ağ (`type: 'mesh'`) eleman olarak eklenmeli.

## 8. Sıradaki işler (öncelik sırasıyla)

1. AI Mühendis: şasenin 3B okunması ve şase öneri/önizlemesi (4.1).
2. AI Mühendis: usta dili, kendiliğinden tarama ve öneri, seçenek düğmeli kısa soru, basit cümle test listesi (4.2). 1 ve 2 tek sürümde.
3. `ai-muhendis` kayıtlarını gözden geçirmek.
4. Kullanıcı isterse: tambur/rulo boru modeli; CNC Güvenli Kesim; Göz Kontrol.

## 9. Kurallar (mutlaka uyulacak)

- Kullanıcıyla **Türkçe** konuşulur; İngilizce anlamaz. Telefondan çalışır, bilgisayarı yok.
- Her adımda "onay verirsen / devam edeyim mi" diye sorulmaz; iş listesi sırayla bitirilir.
- Sırlar (inceleme hesabı şifresi, RTDN sırrı, servis hesabı JSON, anahtarlar) hiçbir rapora, commit'e, dosyaya yazılmaz. Filigran ayrıntıları açıklanmaz.
- Denenmemiş şey "çalışıyor" diye söylenmez. Fiyat uydurulmaz; yaklaşık değerler "yaklaşık" diye yazılır.
- DWG okuyucuda GPL kod kullanılmaz; LibreDWG test dosyaları yalnız yerelde kullanılır, commit edilmez.
- Silah / mühimmat tasarımı yapılmaz.
- `main`'e zorla push (force push) yapılmaz; geçmişi bozmadan düzeltilir. PR'lar REST ile açılır ve `squash` ile birleştirilir; birleştirmeden önce bütün kontroller yeşil olmalı.
- Android sürümünde günlükte "tamam: sürüm N → internal kanalı" satırı görülmeden yayın tamam sayılmaz.
- Önbellek sürüm dizeleri (`?v=`) bir modülü içe aktaran her yerde aynı olmalı.
- Çalışan kod gereksiz yere yeniden yazılmaz; özellikle `elemanlar.js`, `eleman-ui.js`, `stdparca.js`, `occt-ui.js` ve STEP içe aktarma korunur.
