# Mekatronik Mühendisliği bölümü

Makine bölümünün içinde (yeni arayüzde alttaki **Mekatronik** düğmesi, klasik arayüzde **⚡ Mekatronik** sekmesi).
Amaç: çizilen mekanik sistemi motoru, aktarma organları, pnömatiği, elektriği ve kontrolüyle birlikte doğru seçmek ve
her kararı izlenebilir bir hesap raporuyla belgelemek. Hedef kullanıcı: makine imalatı ve savunma sanayi dahil ileri
mühendislik ekipleri.

## İlkeler (bütün aşamalar)

1. **Kara kutu yok.** Her sonuç adım adım: ad, formül, değer, birim, kaynak. Hesap raporu (PDF) bu kayıtlardan üretilir.
2. **Uydurma veri yok.** Üretici değerleri (motor, rulman, vida) kullanıcı katalogdan girer. Örnek değerler "temsilî" diye işaretlidir.
   Yalnız standartta tanımlı olan değerler (ISO 281 a1, ISO 15552 / 6432 çap serileri, THK katsayıları) uygulamada gömülüdür.
3. **Doğrulanmadan birleşmez.** Her formül, elle hesaplanmış bağımsız örnekle birim testinde sınanır (`tests/meka.test.mjs`).
4. **Sınırlar açık yazılır.** Hesabın kapsamadığı her şey raporda "bilgi" satırı olarak yer alır.
5. **İnternetsiz çalışır, veri cihazdan çıkmaz.**
6. Bu bölüm **ön tasarım ve hesap aracıdır**; sertifikalı bir araç değildir. Kalite sertifikaları (ör. AQAP 2110) şirket ve
   süreç düzeyinde alınır. Seçimler üreticinin güncel kataloğu ve yetkili mühendis onayıyla kesinleşir.

## Aşamalar

| Aşama | İçerik | Durum |
|---|---|---|
| 1 | Hesap ve seçim motoru: bilyalı vida tahrikli eksen (motor + vida), rulman ömrü (ISO 281), pnömatik silindir (ISO 15552 / 6432); PDF hesap raporu | **Tamam** |
| 2 | Ürün ağacı (10 bileşen türü, katalog alanları, zorunlu alan denetimi), model parçasına bağlama, hesaplara bağlama (katalog değeri hesaba geçer, kaynağı raporda), redüktör / kaplin tork ve rulman sınır devri + ISO 76 statik güvenlik kontrolleri, parça listesi (CSV / PDF), cihazda bileşen kütüphanesi; veriler projeyle kaydedilir | **Tamam** |
| 3 | Triger kayışlı ve kremayer–pinyon eksenleri (eğim, dış kuvvet, kayış / diş kuvveti sınırı), döner indeksleme tablası (üçgen / yamuk profil), redüktör seçimi (oran, servis katsayısı fs, tepe tork, giriş devri), mil eğilmesi (iki yatak arası / konsol: sehim, yatak eğimi, von Mises statik güvenlik); hepsi ürün ağacına bağlanır | **Tamam** |
| 4 | Elektrik: yük listesi (3 faz / 1 faz / 24 V DC, ürün ağacından sürücü, valf, sensör, motor freni), devre akımı, devre kesici seçimi (Ib ≤ In ≤ Iz), kablo kesiti (IEC 60204-1 Tablo 6 + Ek D sıcaklık ve gruplama katsayıları), gerilim düşümü (%5), TN sisteminde otomatik kesme (Zs·Ia ≤ U0), 24 V güç kaynağı, faz dağılımı ve ana besleme, tek hat şeması, kablo listesi ve klemens planı (CSV), PDF rapor | **Tamam** |
| 5 | Kontrol: PLC G/Ç listesi (ürün ağacından sensör, valf, sürücü, motor freni; IEC 61131-3 ad ve adres denetimi, otomatik %IX / %QX / %IW / %QW adresleme, kart ve yedek kanal hesabı), adım tasarımı (GRAFCET benzeri: adım, N eylemi, geçiş koşulu dili, adım süresi, sonraki adım), denetimler (bilinmeyen sinyal, analog koşul, çıkış kilitleri, ulaşılamayan adım, başa dönmeyen sıra, kullanılmayan G/Ç), IEC 61131-3 ST kodu ve PLCopen TC6 XML v2.01, adım şeması, G/Ç listesi (CSV), PDF rapor | **Tamam** |
| 6 | Güvenlik: ISO 12100 risk kaydı (tehlike türü, yaşam döngüsü evresi, üç adımlı risk azaltma), ISO 13849-1 Ek A risk grafiğiyle PLr (2023: gerekçeli olasılık indirimi, F seçimi yardımcısı), güvenlik işlevi doğrulaması (alt sistemlerin üretici PL / PFHD verisi; PFHD toplamı ve en düşük alt sistem PL sınırı; tutarsız veri denetimi), Ek C MTTFD / T10D yardımcı hesabı, IEC 60204-1 (2016) kontrol listesi, risk kaydı CSV, PDF rapor | **Tamam** |
| 7 | Benzetim: tahrikler (elektrikli eksen — 1. / 3. aşama kartlarından tek dokunuşla, pnömatik silindir, sabit süreli işlem), sıralı / eşzamanlı hareketler, yamuk / üçgen hız profili, zaman çizelgesi ve hız grafikleri, çevrim süresi ve saatlik / vardiyalık üretim, tüm çevrim boyunca motor RMS / tepe tork, devir ve atalet oranı denetimi, aynı motorda çakışan hareket ve "birlikte olamaz" kilitleri, çevrimde an kaydırıcısı, zaman serisi CSV, PDF rapor | **Tamam** |
| 8 | İzlenebilirlik: gereksinim listesi ve doğrulama matrisi (her gereksinim benzetim hedefi, hesap kartı, elektrik, PLC, güvenlik işlevi ya da elle kanıtla doğrulanır; durum kendiliğinden çıkar), revizyon ve onay geçmişi (SHA-256 proje parmak izi, dört göz ilkesi, onaydan sonra değişiklik algılama, onaylı revizyon silinemez), matris CSV, PDF rapor, STEP AP242 (OCCT tam B-Rep, adlandırılmış ürün, başlıkta revizyon / hazırlayan / onaylayan, ISO 10303-21 dizgi kodlaması, geri okuma hacim denetimi) | **Tamam** |

3. aşama kaynakları: mil sehim / eğim formülleri — Roark's Formulas for Stress and Strain (basit mesnetli ve konsol kiriş, tekil yük); von Mises ve yatak eğimi önerileri — Shigley, Mechanical Engineering Design, Tablo 7-2 (derin oluklu bilyalı rulman için ~0,001 rad değeri öneri olarak verilir, kesin sınır rulman kataloğundandır). Redüktör servis katsayısı ve kayış izin verilen kuvveti kullanıcı tarafından üretici kataloğundan girilir; uygulama uydurma katalog değeri kullanmaz.

4. aşama kaynakları: IEC 60204-1 Tablo 6 (PVC bakır, 40 °C, B1 / B2 / C / E; 0,75–50 mm²), Ek D sıcaklık ve gruplama katsayıları, 12.5 (%5 gerilim düşümü), Tablo 5 (en küçük kesit) — tablo değerleri ABB "Kabel- und Leitungsdimensionierung" (2CDC400027D0104, DIN EN 60204-1 tablosu) ve Kollmorgen akım taşıma tablosuyla karşılaştırıldı; IEC 60364-4-43 (Ib ≤ In ≤ Iz, I2 ≤ 1,45·Iz), IEC 60364-4-41 (Zs·Ia ≤ U0), IEC 60364-5-54 (koruma iletkeni kesiti), IEC 60898-1 (B 5·In, C 10·In, D 20·In ani açma üst sınırı), IEC 60228 (bakır özdirenci). Tablo dışı durumlarda (60 °C üstü ortam, 14'ten fazla devre, 50 mm² üstü kesit, 63 A üstü devre) uygulama tahmin yapmaz, kullanıcıdan üretici değeri ister. Kapsam dışı: motor yol alma akımı, RCD seçimi, kısa devre kesme kapasitesi, EMC.

5. aşama kaynakları: IEC 61131-3 (tanımlayıcı kuralları, ayrılmış sözcükler, doğrudan adresleme, PROGRAM / CONFIGURATION / RESOURCE / TASK, TON, CASE), IEC 60848 (GRAFCET), PLCopen TC6 XML v2.01 — üretilen XML resmî şemayla (tc6_xml_v201.xsd) xmllint ile doğrulandı. Acil durdurma ve koruyucu kilitleme bu programa bırakılmaz (güvenlik rölesi / güvenlik PLC'si, 6. aşama); üretilen kod iskelettir, devreye almadan önce yetkili otomasyon mühendisince denetlenip sınanır.

6. aşama kaynakları ve sınırlar: ISO 12100 (tehlike türleri, üç adımlı yöntem), ISO 13849-1 (Ek A risk grafiği; Tablo 2 PL – PFHD aralıkları; 2023 6.2.2 seri alt sistemlerde PFHD toplamı ve en düşük alt sistem PL'si sınırı; Ek C MTTFD formülleri; F2 ölçütü 15 dakika / 1/20), IEC 60204-1:2016 madde başlıkları. Değerler Pilz, IFA / DGUV, Festo, Keyence, Omron ve üretici sertifikası örnekleriyle karşılaştırıldı. Bileşen MTTFD / DCavg / kategori verisinden PL hesabı (Ek K tablosu) doğrulanmış tam tablo elde edilemediği için uygulanmadı: alt sistem PL / PFHD değeri üreticiden girilir, bileşen düzeyi hesap için IFA SISTEMA önerilir. Örnek projede cihaz PL / PFHD değerleri bilerek boş bırakılır (uydurma veri yok). Araç, yetkin kişilerce yapılan risk değerlendirmesi ve ISO 13849 doğrulama / geçerli kılmanın yerine geçmez.

7. aşama yöntemi: ω = 2π·n/60, n = v·k·60, α = ω/ta; hızlanma ve yavaşlamada |T| = J·α + |T_yük| (güvenli taraf), sabit hızda |T_yük|, beklemede |T_tutma|; T_rms = √(Σ T²·Δt / t_çevrim). Sürtünmenin yöne göre değişimi, esneklik, titreşim, sürücü akım döngüsü ve ısınma modellenmez; motor ve sürücü üreticinin boyutlandırma yazılımıyla kesinleştirilir.

8. aşama kaynakları: FIPS 180-4 (SHA-256; resmî test vektörleri ve Node crypto ile doğrulandı), ISO 10303-21 (HEADER bölümü, \X2\…\X0\ dizgi kodlaması), ISO 10303-242 (AP242; OCCT 8 yazıcısı, gerçek OCCT ile geri okuma testi). Var olan "STEP dışa aktar (tam B-Rep)" düğmesi AP214 olarak kalır; AP242 izlenebilirlik görünümünden alınır. Onay adları kullanıcının yazdığı metindir, kimlik doğrulamalı elektronik imza değildir. Model tek katı olarak yazılır (uygulamada parçalar birleşip / oyularak tek gövde oluşur); GD&T / PMI yazılmaz.

Test projesi: paketleme makinesi — vidalı mil tahrikli dolum ünitesi + pnömatik itici (örnek değerler).

## 1. aşama kaynakları

- Newton mekaniği, dönen kütle eylemsizliği (genel mühendislik bilgisi)
- Bilyalı vida kritik devir `n_k = λ·dr/L²·10⁷` ve burkulma `P_k = η·dr⁴/L²·10⁴` — THK genel katalog formülleri
  (λ: 3,4 / 9,7 / 15,1 / 21,9; η: 1,3 / 5,1 / 10,2 / 20,3). İzin: kritik devrin %80'i, burkulmanın %50'si.
- ISO 281:2007 — `L10 = (C/P)^p`, p = 3 (bilyalı), 10/3 (makaralı); a1 = 1 / 0,64 / 0,55 / 0,47 / 0,37 / 0,25 (%90–99)
- ISO 15552 (Ø32–125) ve ISO 6432 (Ø8–25) iç çap / mil çapı serileri

## Bilinen sınırlar (1. aşama)

- Rulmanda değiştirilmiş ömür (aISO: yağlama, kirlilik), statik yük (C0) ve X / Y katsayıları kullanıcıdan gelir.
- Pnömatikte conta sürtünmesi ve basınç düşümü üretici verisiyle düşülmelidir; mil burkulması üretici tablosundan.
- Vidada geri sürülme verimi ayrı alınmaz (yavaşlamada aynı verim kullanılır; enerji geri beslemesi uyarı olarak çıkar).
- (2. aşamada giderildi) Girdiler artık projeyle kaydedilir.

## 2. aşama

- **Ürün ağacı**: motor, redüktör / kayış, bilyalı vida, kaplin, rulman, pnömatik silindir, valf, sensör, sürücü, diğer.
  Her bileşen: ad, ürün kodu, üretici, adet, bağlı model parçası, katalog değerleri (zorunlular `*`), not.
- **Hesaplara bağlama**: eksen hesabında motor / vida / redüktör / kaplin, rulman hesabında rulman, pnömatikte silindir seçilir.
  Katalog değeri hesaba geçer (alan 🔗 ile kilitlenir), raporda "KATALOGDAN GELEN DEĞERLER" altında kaynağıyla yazılır.
  Eksik zorunlu alan uyarı verir; o alan için hesapta girilen değer kullanılır.
- **Ek kontroller**: redüktör çıkış torku `T·i·η` ≤ izin verilen; kaplin anma torku; rulman sınır devri;
  statik güvenlik `s0 = C0 / P0`, `P0 = max(Fr, 0,6·Fr + 0,5·Fa)` (ISO 76, bilyalı radyal rulman).
- **Parça listesi**: türe göre, model parçası ve hesap durumuyla; CSV (Excel, `;`) ve bütün hesaplarla PDF.
- **Kütüphane**: kullanıcının girdiği bileşenler bu cihazda; aynı ürün kodu güncellenir.
- Veri projeyle kaydedilir (proje kaydı ve otomatik kayıt); Mekatronik verisi olmayan eski projeler boş ağaçla açılır.

## Eksantrik (kam) tasarımı

Mekatronik bölümünde **⚙ Eksantrik (kam)** sekmesi. Dönen milden zamanlı itme hareketi (paketleme, dolum, montaj makineleri).
Hesap `meka/kam.js`, görünüm `meka/kam-ui.js`, test `tests/meka-kam.test.mjs` ve tarayıcı senaryosu `M-Eksantrik`.

- **Hareket planı:** açı – kol konumu satırları (0°'den 360°'ye); strok aynıysa bekle, artarsa it, azalırsa geri gel.
- **Hareket eğrileri:** modifiye sinüs (Normal), sikloid (Yumuşak), 4-5-6-7 polinom (En yumuşak) — Norton, *Design of Machinery*, bölüm 8.
- **Geometri:** dış profilli disk, öteleme yapan makaralı kol, kaçıklık ve iki dönüş yönü. Profil, makara merkezi yolunun makara yarıçapı kadar içe ötelenmişidir.
- **Kontroller:** basınç açısı (30° üstü uyarı, 45° üstü hata), dışbükey eğrilik yarıçapı < makara yarıçapı → alttan kesme (hata), < 2 katı → dar (uyarı),
  isteğe bağlı kol kütlesi / yay ile temas kuvveti N = F0 + k·s + m·a (+ m·g): negatifse kol diskten kalkar, gereken ön yük önerilir; mil torku.
- **Çıktılar:** DXF (profil, mil deliği, temel daire, 0° çizgisi), dış kontur G-kodu (Fanuc / ISO; takım yarıçapı ofseti, tırmanma, kademeli derinlik;
  içbükey kısma sığmayan takım reddedilir), teknik resim + rapor PDF, açı – strok CSV.
- **Kanallı (oluklu) disk:** makara oluğun içinde; iki yanak, dış çap (dış et payı ile). Yay gerekmez, zıplama yok; temas kuvveti işaret
  değiştirince yanak geçişi (vuruntu) uyarısı. Dış yanak, makara merkezi yolunun içbükey eğriliği < makara yarıçapı ise alttan kesilir (hata).
  Kanal G-kodu: merkezden kesen parmak freze, her kademede merkez yolunda rampayla iniş (dik dalma yok), takım makaradan küçükse yanaklara
  doğru ötelenmiş ek turlar (tur başı en çok 0,8·D); freze kanal genişliğinden büyükse ya da yanak alttan kesiliyorsa kod üretilmez.
- **Sallanan kol:** kol mili uzaklığı C, kol boyu L; plan değerleri kol açısıdır (°). ψ₀ kosinüs teoreminden; makara yönü kola dik.
  Dinamik makara noktasındaki yay boyu (L·Δψ) üzerinden eşdeğer doğrusal izleyiciyle. Kol mili diskin dışında değilse (C < disk yarıçapı + 10 mm) hata.
- **Çift disk (konjuge):** aynı milde iki disk, kolda iki makara: 1. disk iter, 2. disk geri getirir; yay gerekmez. Düz giden kolda
  makaralar arası sabit (0 = otomatik 2d + strok), 2. diskte basınç açısı tanφ₂ = |s′|/(Dk − d − s); sallanan kolda ikinci kol birinciye aynalı
  (kollar arası 2ψ₀). İki diskin ayrı basınç açısı ve alttan kesme denetimi, diskler arası yük geçişi (vuruntu) uyarısı; DXF'te iki disk yan yana,
  her disk için ayrı G-kodu (O2001 / O2003).
- **Tambur (silindirik) kam:** kanal silindir yüzeyinde, kol silindir ekseni boyunca gider. Basınç açısı ve yanak eğriliği açınımda, kanal dibinde
  (en kötü durum): tanφ = |s′|/Ri, ρ = (1 + y′²)^1,5/|y″|. DXF dış yüzey açınımıdır (silindire sarıp işaretlemek için). 4. eksen G-kodu (O2004):
  silindir ekseni X, dönme A, A sürekli artar, rampayla iniş; freze çapı makara çapına eşit olmalı (radyal eksenli makaranın kanalı tek geçişte
  doğru çıkar), değilse kod üretilmez.
- **Kama kanalı:** DIN 6885-1 paralel kama göbek kanalı (genişlik b, derinlik t2, mil çapı 6–130 mm), 0° çizgisi yönünde; DXF, ekran ve PDF'te.
- **Şablonlar:** "Poşet kaynak çenesi" (dış profilli, düz giden kol), "Kesme bıçağı kolu" (kanallı, sallanan kol), "Hızlı transfer itici"
  (çift disk), "Dolum başlığı iniş" (tambur). Değerler temsilîdir.
- **Bilinen sınırlar:** sallanan kollu tambur kam, kanal yanağı konik makara ve çok turlu (sarmal) kam yok. Sürtünme, makara ataleti, kol
  esnekliği ve titreşim yok sayılır; sallanan kolda kütle makara noktasına indirgenmiş girilir. G-kodunda mil deliği, kama kanalı ve kanallı
  diskin dış çapı yok (ayrı işlenir). Tambur G-kodunda A ile birlikte harekette ilerlemenin (F) kumandaya göre yorumu kontrol edilmeli.

## Makine çevrim (zamanlama) diyagramı

Mekatronik bölümünde **⏲ Çevrim diyagramı** sekmesi. Hesap `meka/cevrim.js`, görünüm `meka/cevrim-ui.js`, test `tests/meka-cevrim.test.mjs`
ve tarayıcı senaryosu `M-Cevrim`.

- **İstasyonlar:** aynı ana milin sürdüğü her hareket (çene, bıçak, dozaj kapağı…) eksantrikteki gibi açı – konum satırlarıyla
  ve aynı hareket eğrileriyle; birim mm ya da °; faz = istasyonun kaydırılması (eksantrikte kama kanalını döndürmek).
- **Kurallar:** "ayrı" (A ile B aynı anda ileride olmasın, aralarında en az pay derece) ve "içinde" (B yalnız A ilerideyken
  ileri gitsin, iki uçta en az pay derece). "İleride" = konum strokun eşik yüzdesinden büyük. 0,5° adımla denetlenir.
- **Öneri:** kural bozuksa B için en küçük geciktirme ve öne alma açısı hesaplanır; tek dokunuşla uygulanır.
- **Eksantrikle bağlantı:** Eksantrik sekmesindeki hareketi istasyon olarak ekle; bir istasyonun hareketini Eksantrik sekmesine aktar.
- **Çıktılar:** çizelge (kırmızı bant: çakışan açılar), PDF (yatay sayfa çizelge + rapor), açı – zaman – konum CSV.
- **Şablon:** "Dikey poşet makinesi (VFFS)" — kaynak çenesi, bıçak, dozaj kapağı, film çekme kolu (temsilî).
- **Sınırlar:** parça boyu, esneme, boşluk ve hız / ivme etkileşimi hesapta yok (pay bunlar için); servo / elektronik kam yok.

## Mekanizmalar: Malta haçı, krank–biyel, dört çubuk, dişli mukavemeti ve basma yayı

Mekatronik bölümünde **🔩 Mekanizmalar** sekmesi. Hesap `meka/malta.js` ve `meka/krank.js`, görünüm `meka/mek-ui.js`, testler `tests/meka-malta.test.mjs` ve `tests/meka-krank.test.mjs`, tarayıcı senaryosu `M-Mekanizma`.

- **Malta haçı:** yuva sayısı z ve eksen mesafesi a'dan krank yarıçapı r = a·sin(π/z), teker yarıçapı, kilit diski ve boşluk yayı. Teker açısı, hızı, ivmesi ve krank torku tam tur boyunca hesaplanır. Boynuz kalınlığı ve mil deliği çevresindeki et denetlenir. Teker ve kilit diski DXF olarak (TEKER, KILIT_DISKI, DELIK, YARDIMCI katmanları), ayrıca PDF teknik resim ve CSV çıkar. Test, tam turda pimin yuvadan çıkmadığını ve diskin tekere girmediğini üç ayarda denetler.
- **Krank–biyel:** krank yarıçapı, biyel boyu ve kaçıklık (eksantriklik) ile sürgü konumu, hızı, ivmesi kapalı formülle; strok, çabuk dönüş oranı, en büyük biyel açısı, kütle ve yük kuvvetinden krank torku ve güç. Hedef stroktan krank yarıçapı bulunur. l/r < 3,5 ve biyel açısı > 17° uyarı verir. PDF ve CSV çıkar.
- **Dört çubuk:** krank, biyel, sarkaç ve sabit ölçüden (açık ya da çapraz montaj) sarkaç açısı, hızı ve ivmesi kapalı formülle; Grashof sınıfı (krank–sarkaç, çift krank, değişim noktası) ve krankın tam dönüp dönemeyeceği; geçiş açısı (40°–140° önerilir); salınım ve zaman oranı; biyel üstündeki bir noktanın yolu ve hızı; sarkaç ataleti ve yük torkundan krank torku. İstenen salınımdan krank ve biyel bulunur (zaman oranı 1: a = c·sin(ψ/2), b = √(d² − c²·cos²(ψ/2))). PDF, CSV ve nokta yolu DXF çıkar. Hesap `meka/dortcubuk.js`, test `tests/meka-dortcubuk.test.mjs`, tarayıcı senaryosu `M-DortCubuk`.
- **Dişli mukavemeti:** düz dişli çifti (α = 20°, profil kaydırmasız, çelik–çelik) için ISO 6336'nın sadeleştirilmiş biçimi: yüzey basıncı σH (Z_H, Z_E, Z_ε) ve iki çarkın diş dibi gerilmesi σF (Y_FS ≈ 3,47 + 13,2/z, Y_ε); darbe katsayısı K_A, AGMA 2001 dinamik katsayı K_v, yük dağılım katsayısı. Emniyetler S_H ve S_F, taşınabilecek en büyük tork, yeten en küçük standart modül (DIN 780). Alttan kesme, kavrama oranı, diş genişliği ve çevre hızı denetlenir. Malzeme sınır gerilmeleri tipik değerlerdir, elle girilebilir. Ömür katsayıları 1 (uzun ömür). Ön boyutlandırmadır. Hesap `meka/disli.js`, test `tests/meka-disli.test.mjs`, tarayıcı senaryosu `M-Disli`.
- **Basma yayı:** silindirik helisel basma yayı (uçları kapalı ve taşlanmış). Yay sabiti, montaj ve en kısa boydaki kuvvet, blok boyu ve EN 13906-1'e göre en küçük ara boşluk; Bergsträsser katsayısı, kayma gerilmesi ve 0,5·R_m statik sınırı; sürekli çalışmada Zimmerli verisiyle Goodman yorulma emniyeti (bilyesiz / bilyeli), doğal frekans; Shigley'e göre burkulma. R_m tel çapına göre yaklaşık en düşük değerler (DH, 1.4310) ya da elle giriş. İstenen yay sabitinden aktif sarım bulunur. PDF rapor. Hesap `meka/yay.js`, test `tests/meka-yay.test.mjs`, tarayıcı senaryosu `M-Yay`.

## Makine elemanları: kayış–kasnak, kama, cıvata

Mekanizmalar sekmesinin ikinci satırı. Hesaplar `meka/kasnak.js`, `meka/kama.js`, `meka/civata.js`; testler `tests/meka-elemanlar.test.mjs`; tarayıcı senaryosu `M-Elemanlar`. (Pnömatik silindir, rulman ömrü, mil ve kayışlı eksen zaten 🧮 Hesaplar sekmesindedir.)

- **Kayış–kasnak:** V kayışı ya da triger. Açık kayış geometrisiyle boy ↔ eksen mesafesi (standart boydan gerçek eksen), sarım açısı, kayış hızı; V kayışında Euler–Eytelwein ile gergin / gevşek taraf kuvveti, sarım katsayısıyla kayış sayısı; trigerde boy hatvenin katına yuvarlanır, kavrayan diş sayısı denetlenir. Mile gelen yük rulman ve mil hesabına girdi olur.
- **Kama:** DIN 6885-1 A paralel kama ölçüsü mil çapından; göbekte yüzey basıncı, kama kesmesi, gereken en kısa kama boyu (tek dokunuşla uygulanır), tek / iki kama, uzun kama uyarısı. İzin verilen basınçlar darbesiz yük için yaklaşıktır.
- **Cıvata:** metrik kaba diş M4–M24, 8.8 / 10.9 / 12.9. VDI 2230 denklemiyle %90 akma kullanımında ön gerilme ve sıkma torku (yayımlanmış tablo değerleriyle aynı: M8 8.8 μ 0,14 → 18,1 kN / 27,3 N·m); sıkma yöntemi dağılımı, çekme yükünde ayrılma, yan yükte kayma, çalışmada eşdeğer gerilme; yeten en küçük boyut önerisi. Yük oranı ve oturma kaybı yaklaşık alınır; yorulma hesaplanmaz.

## Hesap zinciri, tolerans, kaynak, pnömatik devre, teklif

- **Hesap zinciri** (`meka/aktarim.js`, test `tests/meka-aktarim.test.mjs`, senaryo `M-Aktarim`): kayış–kasnaktan mile (mile gelen yük, çıkış torku) ve rulmana (çıkış devri); dişliden mile (normal diş kuvveti F_t / cos 20°, çıkış torku, devir); milden rulmana (en çok yüklenen yatağın tepkisi) ve kamaya (mil çapı, tork). Yalnız yük ve devir aktarılır; geometri ve katalog değerleri kullanıcıda kalır. Aktarım notu hesap ekranında ve raporda ("Aktarım:") görünür, elle değişiklikte kalkar.
- **Tolerans zinciri** (`meka/tolerans.js`): halkalar (nominal, sapmalar ya da ISO 2768 f/m/c, IT6–IT11), yön (+/−); kapanan ölçünün en kötü durum ve istatistiksel (RSS, ±3σ) aralığı, istenen aralığa göre hatalı oranı (milyonda), katkı payları, kayma / daraltma önerisi.
- **Köşe kaynağı** (`meka/kaynak.js`): çizgi yöntemi (tek, iki paralel, dikdörtgen, daire), kesme + kaçıklık momenti + eksenel + burulma; EN 1993-1-8 basit yöntemle f_vw,d = f_u / (√3·β_w·γ_M2); gereken en ince dikiş, a ≥ 3 mm, a ≤ 0,7·t, kısa dikiş kontrolleri. Statik yük.
- **Pnömatik devre** (`meka/pnodevre.js`): birden çok silindir; çevrim başına serbest hava (hortum hacmi dahil), toplam tüketim, kaçak ve yedekle kompresör debisi ve gücü, valf anma debisi (6 → 5 bar koşuluna çevrilmiş), hortumda hava hızı ve hortum önerisi, çevrime yetişme kontrolü. Hesaplar sekmesindeki silindir tek dokunuşla eklenir.
- **Teklif** (`meka/teklif.js`, `meka/teklif-ui.js`, Mekatronik → 💰 Teklif): satın alınan parçalar ve dış hizmetler (ürün ağacından eklenebilir), imalat (Maliyet sekmesinden ya da elle), montaj ve devreye alma işçiliği, ek gider, genel gider, kâr, KDV, makine adedi; PDF teklif. Fiyat uydurulmaz: fiyatı girilmeyen kalem "eksik" listelenir.
- **Montaj kolaylığı (DFA)** (`meka/dfa.js`, `meka/dfa-ui.js`, Mekatronik → 🧩 Montaj kolaylığı, test `tests/meka-dfa.test.mjs`, senaryo `M-DFA`): dört kural — parça sayısını azalt (her parçaya üç soru: hareket, farklı malzeme, bakım; üçü "hayır" ise birleştirme adayı, teorik en az parça sayısı), bağlantı elemanlarını azalt (her cıvata / pul / somun bir montaj hareketi), parça yanlış takılamasın (yönü olan ve kılavuzsuz parçalar), montaj tek yönden (yön sayısı ve ürün çevirme süresi). Boothroyd–Dewhurst el ile montaj yaklaşımının sadeleştirilmiş biçimiyle yaklaşık montaj süresi ve DFA verimi (3·N_min / süre); dört kural uygulanınca parça, süre ve verim karşılaştırması. Parça listesi Montaj planı sekmesinden (sıra, takma yönü, tanınan bağlantı elemanları) tek dokunuşla alınır. Süreler kesin tablo değeri değil, karşılaştırma içindir.

## Mil yorulması, elektriğe aktarım, fiyat, proje raporu

- **Mil yorulması** (`meka/calc.js` shaft, test `tests/meka-yorulma.test.mjs`): dönen milde Shigley yöntemi — Se' = 0,5·Rm, Marin katsayıları (yüzey, boyut, güvenilirlik), çentik ilk tahmini Kf ≈ Kt (kama yuvası, kademe, segman kanalı), değiştirilmiş Goodman (eğilme tam değişken, tork sabit); yorulma güvenliği ve gereken en küçük çap ("çapı … mm yap" düğmesi). Mil dönmüyorsa kontrol yapılmaz.
- **Elektriğe aktarım** (`meka/aktarim.js`): eksen hesaplarından (vidalı, kayışlı, kremayer, döner tabla) motor anma torku × devirden servo gücü (≤ 1,5 kW 1 faz, üstü 3 faz; verim 0,85 varsayılır); pnömatik devreden her silindir için 24 V DC valf bobini (güç katalogdan girilir). Aynı adlı yük güncellenir, kullanıcının girdiği değer silinmez.
- **Fiyat** (`meka/tree.js`, `meka/teklif.js`): ürün ağacı bileşeninde ve kütüphanede birim fiyat; parça listesi CSV'sinde birim fiyat ve tutar; teklif bileşen fiyatını alır, teklifte girilen fiyat bileşene yazılır.
- **Proje raporu** (`meka/proje-rapor.js`, Mekatronik → 📚 Proje raporu, test `tests/meka-proje-rapor.test.mjs`, senaryo `M-Rapor`): Hesaplar, mekanizmalar ve makine elemanları, eksantrik, çevrim, elektrik, PLC, güvenlik, benzetim, DFA ve teklif raporlarından seçilenleri kapak, içindekiler ve sayfa numarasıyla tek PDF yapar; her hesap yeni sayfadan başlar.

## Konveyör, bakım planı, CE teknik dosyası, rapora teknik resim

- **Bant konveyör** (`meka/konveyor.js`, Mekanizmalar → 🛤 Konveyör): taşıyan / dönüş kolu sürtünmesi, yükseltme, ürün birikimi, kalkış ivmesi; Euler–Eytelwein ile tamburda kaymama ve gevşek kol gerginliği; tambur torku ve devri, redüktör oranı, motor gücü, bant çekmesi (N/mm) kontrolü, eğim uyarısı. Tambur miline aktarım (hesap zinciri).
- **Bakım planı** (`meka/bakim.js`, `meka/bakim-ui.js`, Mekatronik → 🛠 Bakım planı): projedeki bileşenlerden bakım kalemleri; rulman değişimi rulman ömrü hesabından ([hesap]); genel uygulamadan gelen aralıklar [tipik başlangıç], üreticiye bağlı yağ / gres / filtre aralıkları [kılavuza göre] (uydurulmaz). Çalışma düzeninden takvim karşılığı, kullanıcı aralığı, kalem çıkarma / ekleme, PDF ve bakım kayıt formu.
- **CE teknik dosyası** (`meka/ce.js`, Proje raporu sekmesi): 19 Ocak 2027'ye kadar 2006/42/AT Ek VII A, 20 Ocak 2027'den itibaren (AB) 2023/1230 Ek IV başlıkları; makine bilgileri, içerik kontrol listesi (var / kısmen / taslak / eksik), uygulanan standartlar (yalnız kullanılan bölümler), montaj resmi, elektrik, PLC, risk değerlendirmesi, seçili hesaplar, bakım planı ve uygunluk beyanı taslağı tek PDF'te. Hazırlık taslağıdır; sorumluluk imalatçıdadır.
- **Rapora teknik resim** (`app.js` sheetCanvas, `tx/pdf.js` JPEG gömme): Resim sekmesindeki teknik resim ekranda açılmadan üretilip proje raporuna ve teknik dosyaya yatay sayfa olarak eklenir.

## Vida ve kızak ömrü, step motor, motor seçimi, çekme yayı, satın alma listesi

- **Bilyalı vida ve kızak ömrü** (`meka/calc.js` eksenOmru, Hesaplar → Vidalı eksen): ileri ve geri strokta hızlanma, sabit hız ve yavaşlama kuvvetlerinden kübik ortalama eşdeğer eksenel yük (işlem kuvveti yalnız ileri strokta), L = (C_a / (f_w·F_m))³·10⁶ devir → km ve saat (ISO 3408-5, THK). Kızak: araba başına yük m·g·cos θ / araba sayısı, L = (C / (f_w·P))³·50 (ya da 100) km; düşey eksende moment yükü gerektiği için hesaplanmaz. C_a ürün ağacındaki vidadan gelir. Hedef ömrün altı hatadır.
- **Step motor** (`motorKontrol`, bütün eksen kartları): çekme torku katalog eğrisinden iki noktayla (düşük devirde T_max, en yüksek devirde T_nmax) doğrusal; gereken en büyük tork × güvenlik (varsayılan 2) bu devirdeki torktan küçük olmalı. Step motorda RMS kontrolü yapılmaz. Ürün ağacındaki motorda "Step (1 = evet)" ve en yüksek devirdeki tork alanları hesaba bağlanır.
- **Motor seçimi** (`meka/ui.js` motorDene): ürün ağacındaki ve kütüphanedeki motorların her biri eksenin girdileriyle denenir; uyanlar önce, fiyatı girilmişse ucuzdan, yoksa anma torku küçükten sıralanır; uygun olan tek dokunuşla eksene bağlanır (kütüphanedeki ürün ağacına da eklenir). Redüktör / kaplin kontrolleri bağlandıktan sonra hesapta eklenir.
- **Çekme yayı** (`meka/cekmeyay.js`, Mekanizmalar → 〰 Çekme yayı): Shigley bölüm 10 — N_a = N_b + G/E, serbest boy (2C − 1 + N_b)·d, kolay üretilen ön gerilme aralığı (denklem 10-40), gövde (K_B), kanca A eğilme ve kanca B burulma gerilmeleri, tablo 10-7 statik sınırları, gövde ve kanca B için Zimmerli + Goodman yorulması. Kanca eğilme yorulması hesaplanmaz, uyarı verilir.
- **Satın alma listesi** (`meka/satinalma.js`, Mekatronik → 🛒 Satın alma): Maliyet sekmesindeki parça verisinden hammadde malzeme ve ölçüye göre toplanır — sac kalınlığa göre m² (yerleşim firesi dahil) ve yaklaşık plaka sayısı, dolu çubuk işleme payıyla bir üst standart çapa yuvarlanmış metre ve stok boy sayısı, boru metre, blok paylı ölçü, profil kesim planından boy sayısı; ürün ağacındaki hazır parçalar koda göre toplanır, yalnız girilmiş fiyatlar toplanır. N makine için; CSV ve PDF; proje raporuna bölüm olarak eklenebilir.
