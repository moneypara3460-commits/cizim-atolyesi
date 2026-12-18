package com.cizimatolyesi.app;

/** LUMEN SCAN ışık motoru: benzetilmiş kamera akışı (30 kare/sn) ile tetikleme, geçiş kareleri, doğrulama, güvenlik. */
public final class IsikMotoruTest {
    static int hata = 0;
    static void ok(boolean c, String ad, String ayr) { System.out.println((c ? "ok    " : "FAIL  ") + ad + (ayr.isEmpty() ? "" : "  [" + ayr + "]")); if (!c) hata++; }

    /** Basit kamera benzetimi: ışık komutu 2 kare gecikmeyle yanar/söner; FLASH_STATE de aynı anda değişir. */
    static final class Kamera {
        boolean komut, isik; int gecikme = -1; double ortam = 80, isikEtki = 40; boolean flasBilgisi = true, isikEtkili = true;
        double hiz = 0.1, hareketSonra = 0; int yon = 5; double donus = 20;
        IsikMotoru.Kare kare(long t) {
            if (gecikme >= 0 && --gecikme < 0) isik = komut;
            IsikMotoru.Kare k = new IsikMotoru.Kare();
            k.zamanMs = t; k.flas = flasBilgisi ? (isik ? 1 : 0) : -1;
            k.parlaklik = ortam + (isik && isikEtkili ? isikEtki : 0);
            k.netlik = 100; k.acisalHiz = hiz; k.yon = yon; k.donusSonOlcum = donus; k.donusSonGeometri = 10; k.hareketFarki = hareketSonra;
            return k;
        }
        void uygula(IsikMotoru.Karar c) { if (c.isik != null) { komut = c.isik; gecikme = 2; } }
    }

    static int[] calistir(IsikMotoru m, Kamera k, int kareSayi, java.util.List<IsikMotoru.Rol> roller) {
        int tamam = 0, isikKomut = 0; long t = 0;
        for (int i = 0; i < kareSayi; i++, t += 33) {
            IsikMotoru.Karar c = m.kare(k.kare(t));
            if (c.isik != null && c.isik) isikKomut++;
            k.uygula(c);
            if (roller != null && c.rol != IsikMotoru.Rol.YOK) roller.add(c.rol);
            if (c.olcumTamam) tamam++;
        }
        return new int[]{tamam, isikKomut};
    }

    public static void main(String[] a) {
        // 1. sabit telefon, ışık etkili: ölçüm üçlüleri sırayla (kapalı → açık → kapalı), geçiş kareleri atlanır
        IsikMotoru m = new IsikMotoru(); Kamera k = new Kamera(); java.util.List<IsikMotoru.Rol> r = new java.util.ArrayList<>();
        int[] s = calistir(m, k, 300, r);   // 10 sn
        boolean sira = true; int ac = 0;
        for (int i = 0; i + 1 < r.size(); i++) if (r.get(i) == IsikMotoru.Rol.ACIK) { ac++; sira &= i > 0 && r.get(i - 1) == IsikMotoru.Rol.KAPALI_ONCE && r.get(i + 1) == IsikMotoru.Rol.KAPALI_SONRA; }
        ok(s[0] >= 4 && s[0] <= 8 && sira && ac == s[0], "sabit telefon: ölçüm üçlüleri doğru sırada, aralıklı (sabit zamanlayıcı yok, en az 1,2 sn ara)", s[0] + " ölçüm / 10 sn");
        ok(m.doluluk(300 * 33) <= IsikMotoru.EN_COK_DOLULUK + 0.02, "ışığın açık kalma oranı sınırda", String.format("%%%.0f", 100 * m.doluluk(300 * 33)));

        // 2. FLASH_STATE yok (bilinmiyor) ama parlaklık değişiyor: yine çalışır
        m = new IsikMotoru(); k = new Kamera(); k.flasBilgisi = false;
        s = calistir(m, k, 300, null);
        ok(s[0] >= 4, "kamera flaş bilgisi vermese de parlaklık değişimiyle doğrulanır", s[0] + " ölçüm");

        // 3. ışık komutu gidiyor ama görüntü değişmiyor (ör. ışık çok uzak / bozuk): ölçüm kabul edilmez
        m = new IsikMotoru(); k = new Kamera(); k.isikEtkili = false;
        s = calistir(m, k, 300, null);
        ok(s[0] == 0 && m.retSebep.getOrDefault("isik_etkisi_yok", 0) > 0, "ışık görüntüyü değiştirmediyse ölçüm reddedilir", m.retSebep.toString());

        // 4. ölçüm sırasında telefon oynadı (iki kapalı kare farklı): reddedilir
        m = new IsikMotoru(); k = new Kamera(); k.hareketSonra = 0.10;
        s = calistir(m, k, 300, null);
        ok(s[0] == 0 && m.retSebep.getOrDefault("hareket", 0) > 0, "iki kapalı kare arasında hareket → reddedilir", m.retSebep.toString());

        // 5. telefon hızlı hareket ediyor: ışık hiç açılmaz, geometri karesi de seçilmez
        m = new IsikMotoru(); k = new Kamera(); k.hiz = 1.2;
        s = calistir(m, k, 300, null);
        ok(s[1] == 0, "hızlı harekette ışık açılmaz", "komut " + s[1]);

        // 6. güvenlik (ısı) ya da kullanıcı kapattı: ışık açılmaz; açıkken durdurulursa hemen kapanır
        m = new IsikMotoru(); k = new Kamera(); m.guvenlikUygun = false;
        s = calistir(m, k, 300, null);
        ok(s[1] == 0, "ısı / pil uygun değilse ışık açılmaz", "komut " + s[1]);
        m = new IsikMotoru(); k = new Kamera(); m.kullaniciIzni = true;
        long t = 0; IsikMotoru.Karar c = null;
        for (int i = 0; i < 100 && m.durum() == IsikMotoru.Durum.BOSTA; i++, t += 33) { c = m.kare(k.kare(t)); k.uygula(c); }
        IsikMotoru.Karar d = m.durdur(t);
        ok(Boolean.FALSE.equals(d.isik) && m.durum() == IsikMotoru.Durum.BOSTA, "kullanıcı durdurunca ışık hemen kapanır", "");

        // 7. aynı yönde yeterince dönmeden yeni ölçüm yapılmaz (ihtiyaca göre)
        m = new IsikMotoru(); k = new Kamera(); k.donus = 2;
        s = calistir(m, k, 300, null);
        ok(s[0] == 1, "aynı yönde dönmeden tek ölçüm (yön ölçüldü sayılır)", s[0] + " ölçüm");

        // 8. aşırı parlak ortamda ölçüm yok
        m = new IsikMotoru(); k = new Kamera(); k.ortam = 240;
        s = calistir(m, k, 300, null);
        ok(s[1] == 0, "aşırı parlak ortamda ışık açılmaz (fark ölçülemez)", "");

        ok(IsikMotoru.yonDilimi(-10, 10) == 11 && IsikMotoru.yonDilimi(45, 70) == 25, "yön dilimi", "");
        System.out.println(hata == 0 ? "\ntümü geçti" : "\n" + hata + " başarısız");
        System.exit(hata == 0 ? 0 : 1);
    }
}
