# Motion Link v1.0 — giyilebilir mühendislik kontrolü ve dokunsal geri bildirim

Çizim Atölyesi'nin Makine bölümüne akıllı saat desteği. İlk sürücü: **CELLY TRAINERBEAT (T-BEAT)**.
Menü → KONTROL → **Akıllı saat**.

## Durum özeti (19.12.2026, gerçek cihaz denemeleri sonrası)

Saat **FitPro** protokolünü kullanıyor (saat menüsü: `LP715(D) V20236 T-BEAT`). Aynı protokolü açık kaynak Gadgetbridge
projesi destekliyor; çerçeve biçimi, "saati bul", bildirim ve saat tuşları oradaki bilgiyle aynı. Gadgetbridge MTU'yu
büyütmüyor ve paketleri **20 baytlık parçalarla** yazıyor; ilk sürümümüz MTU 247 isteyip tek yazmada gönderiyordu ve
saat komutları düzensiz işledi ("ilk basış kayboluyor", bir süre sonra hiç tepki yok). Artık Gadgetbridge gibi çalışıyoruz.

19 Aralık 2026 gerçek saat testi: saat tuşları çalıştı (dinleme aboneliği başarılı), ama titreşim ve yazı gönderilse de
saat tepki vermedi. Günlükte saatin `CD 00 11 15 01 0C …` (günlük adım özeti) çerçevesini **tekrar tekrar** gönderdiği
görüldü: Gadgetbridge bu çerçeveleri `DC 00 05 15 01 00 14 01` onayıyla karşılıyor, biz karşılamıyorduk. Ayrıca
Gadgetbridge bağlanır bağlanmaz bir başlatma sırası (saat ayarı + veri istekleri) gönderiyor. İkisi de eklendi
(dil ayarı hariç; saatin dili değiştirilmez). Panelde "Deneysel" altından başlatma kapatılabilir.

| Yetenek | Durum | Not |
| --- | --- | --- |
| Saati bul (titreşim) | **Gerçek cihazda doğrulandı** | `CD000612010B000101` → 3 titreşim + telefon-arama ekranı. 2,5 sn sonra `…0B000100` ile kapatılır (protokolde var, cihazda denenecek). |
| Kısa yazı (bildirim) | **Gerçek cihazda doğrulandı** | WhatsApp bildirimi; saatin "bilgi" menüsünde saklanıyor (32 karakterlik yazı görüldü). |
| Uzun yazı | Protokolde var, denenecek | En çok 100 karakter, 20 baytlık parçalarla. |
| Saat tuşları | Protokolde var, denenecek | Müzik ekranı ◀ / ⏯ / ▶ ve Kamera tuşu telefona `CD 00 06 1C 01 <kod> …` gönderir → sola / sağa döndür, ekrana sığdır, ortadaki parçayı seç. |
| Başlatma sırası + veri onayı (DC) | Protokolde var, denenecek | Gadgetbridge `initializeDevice` / `sendAck`. 15 / 1A / 20 grupları onaylanır, tuşlar (1C) onaylanmaz. |
| Bildirim ayarı komutu | Gönderildi, etkisi doğrulanmadı | Otomatik gönderilmez. |
| Batarya | **Okundu** (%95) | Standart 180F servisi var. |
| Türkçe harf / küçük harf | Doğrulanmadı | ASCII'ye ve büyük harfe çevrilir. |
| Bilek hareket sensörü | **Yok** | FitPro protokolünde ham ivme / jiroskop komutu yok. Akıcı bilek kontrolü yalnız simülasyonda; yerine saat tuşları. |

## Mimari

```
motion-link/
  protokol.js        çerçeve: CD | uzunluk(2) | 12 01 | komut | veri uzunluğu(2) | veri — paketle, çöz, birleştir, metin, MTU
  suruculer.js       sürücü kaydı (CELLY_TBEAT), UUID'ler, yetenek durumları, uyumluluk kontrolü — yeni saat buraya eklenir
  guvenlik.js        yazma koruması: yalnız NUS yazma özelliği, yalnız doğrulanmış paket biçimleri, MTU sınırı
  baglanti.js        MOTION LINK CORE: tarama, kullanıcı onaylı bağlanma, sıralı yazma, gelen veri, batarya, yeniden bağlanma
  tasima-android.js  Android yerel BLE (Capacitor eklentisi mobil/yerel/SaatBaglanti.java)
  tasima-web.js      Web Bluetooth (bilgisayarda Chrome / Edge; Android'de Chrome tarayıcısı)
  tasima-sim.js      SİMÜLASYON (gerçek Bluetooth yok; cevap uydurmaz)
  olay.js            mühendislik olay yolu: muhendislikOlayi(tur, veri)
  kurallar.js        motor sonuçları → olaylar; dişli eşleşme uyumu (disliUyumu)
  haptik.js          HAPTIC ENGINEERING: olay → titreşim + kısa yazı; tekrar önleme, öncelik, hız sınırı
  hareket.js         MOTION CONTROL: kalibrasyon, ölü bölge, One Euro süzgeci, hız sınırı, jestler
  hakem.js           MULTIMODAL: dokunma > parmakla kontrol > ses > bilek
  arastirma.js       sensör erişimi araştırma kaydı (yalnız dinler)
  gorunum.js         bilek komutları → 3B sahne (parmakla kontroldeki yapay işaretçi; app.js'ye dokunmaz)
  cekirdek.js, ui.js, ml.css
```

### Mühendislik olayları (mevcut motorlara tek satırlık bağlantılar)

| Olay | Kaynak | Seviye | Saatte (kısa) |
| --- | --- | --- | --- |
| `carpisma` | Montaj → Bağ → "Çarpışmaları bul" (`app.js mechCollision`); Üretilebilirlik "Çakışma" kritik | kritik | CARPISMA |
| `montaj_hatasi` | Üretilebilirlik "Montaj" kritik | kritik | MONTAJ! |
| `cam_carpisma` | 5 eksen CNC hesabı çarpışma / limit (`cam5-ui.js`) | kritik | CAM CARP! |
| `olcu_ihlali` | Üretilebilirlik "Ölçü" kritik | uyarı | OLCU! |
| `tolerans_ihlali` | Mekatronik → Tolerans zinciri taşıyor (`meka/mek-ui.js`) | uyarı | TOLERANS |
| `disli_uyumsuz` | Bağıntı eklerken dişli uyumu (`app.js mc-add`); redüktör / kremayer / döner tabla kartı | uyarı | DISLI! |
| `meka_hesap_hata` | Diğer mekatronik kartlarında "hata" düzeyli sınır | uyarı | HESAP! |
| `cam_sim_bitti` | 3 eksen CNC simülasyonu bitti (`cam-ui.js`) | bilgi | CAM BITTI |
| `cam_hesap_bitti` | 5 eksen CNC hesabı bitti | bilgi | CAM BITTI |
| `proje_kaydedildi` | Projeyi kaydet (`app.js saveProject`) | bilgi | KAYIT OK |
| `ai_yanit`, `ai_oneri` | AI Mühendis yanıt / öneri kartı (`muhendis/ui.js`) | bilgi | AI HAZIR / AI ONERI |

Kritik ve uyarı olayları varsayılan olarak titreşim + yazı, bilgi olayları yalnız yazı gönderir (panelden değiştirilir).
Aynı bulgu bekleme süresi içinde tekrar gönderilmez; aynı türden olaylar kısa sürede birleşir; iki gönderim arası en az
2,5 sn; dakikada en çok 6 olay. Saat bağlı değilse olay gönderilmez ve sonradan da gönderilmez.
Telefonda uyarılar en çok 20 karakterlik uzun biçimde (ör. `MONTAJ HATASI: MIL`), bilgisayarda 9 karakterlik kısa biçimde gider.

Dişli eşleşme uyumu (`disliUyumu`): modül eşitliği, tür uyumu (düz–düz, helis–helis, konik–konik, sonsuz vida–dişli,
kremayer–pinyon, zincir–zincir), helis açısı ve yönü (dış çift zıt, iç çift aynı), konik eşlerin birbirine göre çizilmesi,
zincir numarası, bağıntıdaki diş sayısı / modülün çizimle tutarlılığı. Bağıntı yine eklenir; uyumsuzluk ekranda ve saatte bildirilir.

## Güvenlik kuralları (kodda zorunlu)

1. **Firmware servisine (`5833ff01-9b8b-5191-6142-22a4536ef123`) hiçbir koşulda yazılmaz.**
   - Web: servis `optionalServices` listesinde yok → tarayıcı sayfaya hiç açmaz.
   - Android: yazma hedefi Java'da sabit (`NUS_YAZ`); `yazilabilir()` firmware servisini ayrıca reddeder; web kodu hedef veremez.
   - JS: `guvenlik.js hedefKontrol` her yazmadan önce.
2. Yalnız doğrulanmış paket biçimleri gönderilir (`guvenlik.js paketKontrol`). Ham onaltılık konsol yoktur.
3. Bağlantı yalnız kullanıcı düğmeye basınca kurulur. Yeniden bağlanma yalnız kullanıcının bu oturumda bağlandığı saate.
   "Uygulama açılınca bağlan" varsayılan kapalıdır, yalnız Android'de ve daha önce kullanıcının bağlandığı saate.
4. Bağlantı kopunca: hareket motoru durur, sahnedeki sürükleme bırakılır, bekleyen uyarılar silinir.
5. Motion Link'in tek çıkışı saattir: CNC tezgâhına, seri porta, ağa komut göndermez. Bilek komutları yalnız görünüm
   (döndür / taşı / yakınlaştır / seç) içindir; projeyi değiştirmez.
6. Simülasyon ayrı bir bağlantı nesnesidir; açıkken gerçek saate bayt gitmez, her yerde "SİMÜLASYON" yazar.
7. Mevcut güvenlik sistemlerine (CSP, yapay zekâ onayı, abonelik kilidi) dokunulmaz.

## Platformlar ve gerçek kısıtlar

| Platform | Yol | Kısıt |
| --- | --- | --- |
| Android uygulaması | Yerel BLE eklentisi (`SaatBaglanti.java`) | Android 12+: "Yakındaki cihazlar" izni. Android 11 ve öncesi: konum izni (işletim sistemi kuralı; konum okunmaz). Bluetooth / konum donanımı zorunlu değil (Play'de cihaz düşmez). |
| Android'de Chrome tarayıcısı | Web Bluetooth | Uygulamanın web sitesinden açılırsa. MTU sayfaya bildirilmez → 23 varsayılır (9 karakter). |
| Windows / macOS / Linux / ChromeOS | Web Bluetooth (Chrome, Edge) | Windows 10+ ve Bluetooth 4.0+ adaptör. Firefox ve Safari desteklemez. Windows'a yerel paket yok; uygulama şu an yalnız Google Play'den dağıtılıyor. |
| iPhone | — | Safari / iOS WebView Web Bluetooth desteklemez; iOS paketi yok. |
| Uygulama içi WebView (Android) | — | Web Bluetooth yok: bu yüzden yerel eklenti. |

## Bilek hareketi (Motion Control)

Hareket motoru (`hareket.js`) tam çalışır ve testlidir, ancak **CELLY T-BEAT'in ham ivme / jiroskop verisini Bluetooth ile
verdiği doğrulanmadı**. Bu yüzden motor yalnız `kaynak: 'sim'` örneklerini kabul eder; `'cihaz'` örnekleri sürücüde
`hareketSensoru` **DOGRULANDI** olmadan reddedilir. Panelde:

- **Simüle bilek hareketi:** 6 sn yapay jiroskop verisiyle sahne döner — motor, süzgeç, hakem ve sahne bağlantısı denenir.
- **Sensör araştırması:** saat bağlıyken 10 sn bilek sabit, 10 sn bilek hareketli kayıt; saate komut göndermez, yalnız
  gelen bildirimleri sayar. Hareketle artan / değişen komut türü varsa "aday" olarak listelenir. Aday yalnız ipucudur.

Sensör erişimi doğrulanırsa yapılacaklar: veri biçimi (eksen, birim, ölçek) belirlenir → `suruculer.js`'e çözücü eklenir →
`hareketSensoru.durum = DOGRULANDI` → gerçek cihaz test prosedürü B bölümü tekrarlanır.

## Gerçek cihaz test prosedürü

Gerekenler: CELLY T-BEAT (şarjlı, telefona 1 m yakın), Android telefon (Çizim Atölyesi dahili test sürümü), isteğe bağlı
Windows bilgisayar + Chrome. Her adımın sonucunu (✓ / ✗ / not) yaz; ✗ olan adımda panelden **Bluetooth günlüğü → İndir**
dosyasını sakla.

### A. Bağlantı ve doğrulanmış komutlar (Android)

| # | Adım | Beklenen |
| --- | --- | --- |
| A1 | Uygulamayı aç, Makine → Menü → Akıllı saat. | Panel açılır; "GERÇEK CİHAZ", "Android Bluetooth (yerel)". Uygulama açılırken izin sorulmamış olmalı. |
| A2 | Saatin başka bir uygulamaya (resmi saat uygulaması) bağlı olmadığından emin ol, "Saati bul". | Android 12+: "Yakındaki cihazlar" izni sorulur. Listede T-BEAT "uyumlu saat" olarak, adres AC:82:51:00:04:43. |
| A3 | T-BEAT → "Bağlan". | Durum "Bağlı"; Uyumluluk ✓; MTU (ör. 247); Batarya yüzde ya da "standart batarya servisi yok". Çizim alanında saat göstergesi. |
| A4 | "Titreşim testi". | Saat 3 kez titrer. Günlükte `→ Titreşim … CD 00 06 12 01 0B 00 01 01`. |
| A5 | Yazı: `Merhaba` → Gönder. | Saatte WhatsApp bildirimi "MERHABA". |
| A6 | Yazı: `Çarpışma` → Gönder. | Saatte "CARPISMA" (Türkçe harf çevrildi). |
| A7 | Yazı: 20 karakterden uzun bir metin. | İlk 20 karakteri gider ve saatte görünür. Aynı yazıyı 3 kez gönder: kaçında göründüğünü not et (ilk gönderim kaybı araştırması). |
| A8 | Günlük → gelen satırlar. | Saatin cevapları (←) çözülmüş görünür; "Çözülemedi" varsa not et. |

### B. Mühendislik olayları

| # | Adım | Beklenen |
| --- | --- | --- |
| B1 | Menü → Projeler → Kaydet. | Saatte "KAYIT OK" (titreşimsiz). |
| B2 | Hazır örnek (konveyör / paketleme) aç → Montaj → Bağ → motor seç → "Çarpışmaları bul". Çarpışma varsa: | Saat titrer + "CARPISMA …". Aynı kontrolü hemen tekrarla: saat tekrar titrememeli (tekrar önleme). |
| B3 | İki parçayı iç içe koy → Üretim → "Üretimi analiz et". | Titreşim + "CARPISMA"; montaj çelişkisi varsa "MONTAJ!". |
| B4 | İki dişli çiz (m 2 ve m 2,5), Bağ → "Dişli" bağıntısı ekle. | Ekranda "⚠ Modüller farklı…"; saatte titreşim + "DISLI…". |
| B5 | Mekatronik → Tolerans zinciri: istenen aralığı dar ver. | "✗ Düzeltilmeli"; saatte "TOLERANS". |
| B6 | CNC (3 eksen) → Simülasyon → bitene kadar bekle. | Saatte "CAM BITTI". |
| B7 | Panel → Mühendislik bildirimleri → "Mekanik çarpışma" titreşimini kapat → B2. | Yalnız yazı gelir, titreşim yok. |

### C. Kopma, yeniden bağlanma, izin

| # | Adım | Beklenen |
| --- | --- | --- |
| C1 | Saat bağlıyken saati 15–20 m uzaklaştır. | "Saat bağlantısı koptu. Yeniden bağlanılıyor…"; durum "Yeniden bağlanıyor (n. deneme)". |
| C2 | Saati geri getir. | Birkaç saniye içinde "Bağlı"; titreşim testi çalışır. |
| C3 | "Bağlantıyı kes" → 1 dk bekle. | Kendiliğinden bağlanmaz. |
| C4 | "Uygulama açılınca son saate bağlan" aç → uygulamayı kapatıp aç. | Saat kendiliğinden bağlanır. Ayarı kapat → kapatıp aç → bağlanmaz. |
| C5 | Telefon ayarlarından uygulamanın Bluetooth (Yakındaki cihazlar) iznini kaldır → "Saati bul". | İzin yeniden sorulur; reddedilirse anlaşılır uyarı, uygulama çalışmaya devam eder. |
| C6 | Telefonun Bluetooth'unu kapat → "Saati bul". | "Telefonun Bluetooth'u kapalı" uyarısı. |
| C7 | Bağlıyken simüle bilek hareketini başlat, sonra saati uzaklaştır. | Hareket anında durur; sahne kaymaz. |

### D. Sensör araştırması (hareket kontrolü için)

1. Saat bağlıyken Bilek hareketiyle kontrol → "1) Bilek sabit · 10 sn": bileği masada sabit tut.
2. "2) Bileği döndür · 10 sn": bileği çevir, kaldır, indir.
3. "Sonuç": sonuç metnini ve tabloyu kaydet, günlüğü indir.
4. "Hiç veri göndermedi" → saatin sensör verisini kendiliğinden yayınlamadığı görülür; erişim için üreticinin komutu gerekir
   (bu aşamada denenmez: doğrulanmamış komut gönderilmez).

### E. Windows (isteğe bağlı)

Chrome / Edge ile uygulamanın web sayfasını aç (https) → Akıllı saat → "Saati seç ve bağlan" → tarayıcı penceresinde T-BEAT →
A4, A5, B1, C1–C3. MTU bilinmediği için yazı en çok 9 karakterdir (beklenen).

## Bilinen sınırlar ve sonraki adımlar

- Batarya: saatte 180F servisi yoksa üreticiye özel komut gerekir (doğrulanmadı, gönderilmez).
- Bildirim ayarı komutunun anlamı: saatin resmi uygulamasındaki bildirim anahtarlarıyla karşılaştırarak belirlenmeli.
- Titreşim sayısı / gücü: başka değerler denenmedi; denemek için önce bu dokümana test adımı eklenir.
- Tekstil ve Ayakkabı bölümlerine bağlanmadı (yalnız Makine).


## V0.2 — deneysel yönelim ve ölçüm (taslak)
PHONE MODE: Android game rotation vector (yoksa rotation vector), 50 ms köprü sorgusu, ortak [x,y,z,w] quaternion motoru. Referans kalibrasyonu en az 20 farklı örnek / 900 ms, jiroskop ve ivme durağanlık kontrolü; filtre ve kaynak ayrımı. Açı referansa göre 3B en kısa dönüş açısı, X/Y yerçekimi bileşenleri ve ekran yüzeyi eğimi; ±1° gösterge toleransı, doğruluk garantisi değildir. Hareketliyken terazi ölçümü gizlenir. Kılıf, sensör sapması, eksenler ve sıcaklık gerçek cihazda sınanmalı.
3B kontrol yalnız kamera konumunu hedef etrafında döndürür, OrbitControls sınırlarını korur; roll uygulanmaz. Açık kullanıcı onayı, kalibrasyon, görünür sahne ve diğer kontrol yöntemlerinin boşta olması şarttır. Panel yerine durdurma düğmesi görünür. Dokunma, ses/parmak, CELLY/simülasyon, odak veya sensör kaybı kontrolü keser. Model geometrisi, proje geçmişi, CNC ve otomatik seçim değişmez.
Wear OS aynı örnek sözleşmesine uygun adaptör içerir; yalnız etiketli önizleme çalışır. Gerçek saat Data Layer telefon köprüsü, canlı akış ve eş imza henüz yok; gerçek Wear kontrolü kapalı. Fiziksel cihaz ve Play dağıtımı bu PR ile doğrulanmış değildir.
