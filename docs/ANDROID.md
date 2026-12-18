# Android paketi (Google Play)

Uygulama Capacitor ile Android'e paketlenir. Bilgisayar gerekmez: paketi GitHub Actions'taki **Android** iş akışı üretir.

## Nasıl çalışır

1. `tools/build.mjs --obfuscate` yayın kopyasını (`dist/`, küçültülmüş + karıştırılmış) üretir.
2. `mobil/hazirla.mjs web` bu kopyayı `mobil/www/` klasörüne alır ve her sayfanın başına `mobil/kopru.js` ekler.
3. Capacitor Android projesini kurar; `mobil/hazirla.mjs android` kamera iznini, giriş dönüş adresini, sürüm numarasını, simgeleri ve açılış rengini işler.
4. Gradle imzalı `.aab` (Google Play) ve `.apk` (telefona doğrudan kurmak için) üretir.

`mobil/android/`, `mobil/www/` depoya girmez; her pakette baştan üretilir.

## Ayarlar

| Ayar | Değer |
| --- | --- |
| Paket adı | `com.cizimatolyesi.app` (değiştirilemez) |
| Hedef Android | API 36 (Capacitor 8) |
| Sürüm | `1.0.<çalıştırma no>`, sürüm kodu = çalıştırma numarası |
| İmza | GitHub sırları `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_SIFRE`; anahtar adı `cizim` |

İmza anahtarı (yükleme anahtarı) depoda tutulmaz. Kaybolursa Play Console → Uygulama bütünlüğü bölümünden yükleme anahtarı sıfırlama istenir (Play Uygulama İmzalama açıkken).

## Köprü (`mobil/kopru.js`)

Yalnız Android paketinde çalışır, web sitesinde yoktur.

- **Dosya kaydetme:** WebView `<a download>` ile dosya indiremez. Dosya geçici klasöre yazılır, Android paylaşım ekranı açılır.
- **Google ile giriş:** Google, uygulama içi WebView'da girişe izin vermez. Giriş sistem tarayıcısında açılır, `com.cizimatolyesi.app://giris` adresine tek kullanımlık bir kod döner (PKCE). Kod, uygulamanın cihazda sakladığı doğrulayıcıyla `/auth/v1/token?grant_type=pkce` üzerinden oturuma çevrilir; aynı adresi sahiplenen başka bir uygulama kodu yakalasa da kullanamaz (`tests/mobil-pkce.test.mjs`).

- **Uygulama içi güncelleme** (`mobil/yerel/Guncelleme.java`, Google Play In-App Updates): uygulama açılınca (oturumda bir kez) Play'e yeni sürüm sorulur. Öncelik 4–5 ise zorunlu güncelleme (Play'in tam ekranı; vazgeçilirse uygulama kullanılamaz), değilse altta "Güncelle / Sonra" şeridi (arka planda iner, bitince "Yeniden başlat"; "Sonra" 24 saat erteler). Öncelik yükleme sırasında verilir: commit mesajında `[zorunlu]` varsa 5, yoksa 2 (`tools/play-yukle.mjs`, `GUNCELLEME_ONCELIK`). Play Console'dan elle kapalı teste/üretime yükseltilen sürümde öncelik 0 olabilir (şerit yine çıkar, zorunlu olmaz). Yalnız Play'den kurulan uygulamada çalışır (`tests/mobil-guncelleme.test.mjs`).

**Supabase ayarı (bir kez):** Authentication → URL Configuration → Redirect URLs listesine `com.cizimatolyesi.app://giris` eklenmeli. Eklenmezse giriş tarayıcıda kalır, uygulamaya dönmez.

## Henüz yapılmayanlar (abonelik kilidi açılmadan önce)

- Google Play Billing eklentisi ve satın alma akışı (`hesap/billing.js` Android tarafı)
- Play Integrity ve sunucu imzalı erişim (ABONELIK.md madde 7)
- Satın alma jetonunun hesaba eşlenmesi (obfuscatedAccountId)

## Google Play'e otomatik yükleme

Ana dala her birleştirmede `.github/workflows/android.yml` imzalı AAB'yi **dahili test** kanalına yükler
(`tools/play-yukle.mjs`, Google Play Developer API; dış paket yok). Gerekli sır: `PLAY_SERVICE_JSON`
(Google Cloud projesi cizim-atolyesi, servis hesabı `play-yukleme@cizim-atolyesi.iam.gserviceaccount.com`).
Play Console'da bu hesabın izinleri: test kanallarına yayınlama, mağazadaki varlığı yönetme, finansal verileri görüntüleme,
siparişleri ve abonelikleri yönetme. **Üretim izni yoktur:** kapalı teste ve üretime taşıma Play Console'dan elle yapılır.

## Davetli hesapla giriş (GEÇİCİ — Google Play incelemesi) — 26.11.2026

Uygulamada giriş yalnız Google iledir. Google Play incelemecisi inceleme Gmail'iyle girerken Google'ın yeni cihaz onayına
takıldığı için, kapalı test / inceleme süresince **tek bir davetli hesaba** e-posta + şifre girişi açıldı.

- Giriş ekranı (`mobil/sayfalar/giris.*`): küçük "Davetli hesapla giriş" bölümü → `mobil/kopru.js` `sifreyleGir`.
- Sunucu: `supabase/migrations/20261126180000_davetli_eposta_girisi.sql` e-posta ile **yeni hesap açılmasını reddeder**;
  izinli tek adres `cizimatolyesi.inceleme+play@gmail.com`. Hesap Supabase panelinde elle açılır (Auto confirm).
- Supabase → Authentication → Providers → **Email** açık olmalı (yalnız bu hesap için).
- Play Console → Uygulama içeriği → Uygulama erişimi: bu e-posta ve şifre (şifre depoya/sohbete yazılmaz).

**Kaldırma (inceleme / üretime çıkış bitince):** Email sağlayıcısını kapat; davetli hesabı sil; giriş ekranındaki
"Davetli hesapla giriş" bölümünü, `sifreyleGir`'i, `tests/mobil-davetli-giris.test.mjs`'i ve tetiği kaldır
(yeni bir migration ile `drop trigger eposta_kaydi_yalniz_davetli on auth.users`).

## Canlı 3B tarama (ARCore ham derinlik)

- Yerel kod: `mobil/yerel/ArTarama.java` (Capacitor eklentisi), `mobil/yerel/ArTaramaActivity.java` (kamera ekranı),
  `mobil/yerel/tarama/*.java` (Android'e bağlı olmayan saf Java çekirdek: TSDF füzyonu, Surface Nets ağ, kapsama, PLY).
- `hazirla.mjs`: iki klasördeki Java dosyalarını kopyalar, yalnız `@CapacitorPlugin` sınıflarını kaydeder;
  `com.google.ar:core:1.50.0` bağımlılığı, `com.google.ar.core = optional` (ARCore'suz telefonlara da kurulur),
  `android.hardware.camera.ar` (required=false) ve tarama etkinliği eklenir.
- Akış: Web (`scan/canli-tarama.js`) → `ArTarama.baslat` → etkinlik: nesneye dokun (kutu), telefonu gezdir
  (ham derinlik 16 bit mm + güven ≥ 0,3, ≤ 1,5 m; ARCore konumu; TSDF), ekranda kaynaşmış yüzeyin gerçek noktaları
  ağırlığa göre renkli (kırmızı az / sarı orta / yeşil yeterli), 36 yönlük kapsama şeridi; ana kareler (JPEG + konum +
  iç parametreler) `files/canli-tarama/<zaman>/kareler/` altına. Bitir → `tarama.ply` (mm) + `rapor.json` + `kareler.json`;
  PLY base64 ile web'e döner, mevcut tarama penceresinde açılır.
- Testler: `node tests/tarama-cekirdek.test.mjs` (JVM; sentetik küre derinlik kareleri), e2e `C-CanliTarama`.
  Bunlar algoritma doğruluğudur; telefon derinliğinin fiziksel hassasiyeti DEĞİLDİR (`rapor.json` → `dogruluk: DOĞRULANMADI`).
- Fotogrametri (COLMAP) ile detay iyileştirme henüz yok: ana kareler toplanır, işlem sunucu (GPU) kararından sonra eklenecek.
