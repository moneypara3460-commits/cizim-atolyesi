package com.cizimatolyesi.app;

/**
 * LUMEN SCAN — adaptif ışık kontrol motoru (saf Java; Android'e bağlı değil, JVM'de testlenir).
 *
 * Tek kesintisiz kamera akışında her kare için çağrılır. Işığı (LED torch) ne zaman açıp kapatacağına ve hangi karenin
 * hangi rolde kaydedileceğine karar verir. Bir ölçüm ÜÇLÜDÜR: kapalı (önce) → açık → kapalı (sonra).
 *  - Tetikleme sabit zamanlayıcıyla değil, ihtiyaca göre: telefon yeterince sabit (açısal hız düşük), görüntü net, ortam
 *    aşırı parlak değil, ve bu yönden henüz ölçüm yok ya da son ölçümden beri yeterince dönülmüş.
 *  - Güvenlik: iki ölçüm arasında en az {@link #EN_AZ_ARA_MS}; ışığın açık kaldığı süre toplam sürenin en çok
 *    {@link #EN_COK_DOLULUK}'u; ısı / pil uygun değilse ya da kullanıcı kapattıysa ışık hiç açılmaz.
 *  - Geçiş kareleri kullanılmaz: ışık komutundan sonra kamera bilgisi (FLASH_STATE) ve parlaklık oturana kadar beklenir.
 *  - Doğrulama: açık karede merkez parlaklığı gerçekten artmadıysa ölçüm reddedilir; iki kapalı kare birbirinden farklıysa
 *    (telefon / parça oynadı) ölçüm reddedilir.
 * Ayrıca ışık kapalıyken belirli aralıklarla "geometri" kareleri seçilir (fotogrametri / siluet için).
 */
public final class IsikMotoru {
    public static final long EN_AZ_ARA_MS = 1200, ZAMAN_ASIMI_MS = 1500, GEOMETRI_ARA_MS = 600;
    public static final double EN_COK_DOLULUK = 0.30;
    public static final double SABIT_HIZ = 0.40;     // rad/s: üstünde ölçüm tetiklenmez
    public static final double YENI_ACI = 8.0;       // derece: aynı yönde yeni ölçüm için en az dönüş
    public static final int YON_SAYISI = 36;

    /** Kamera akışından bir karenin özeti (etkinlik doldurur). */
    public static final class Kare {
        public long zamanMs;
        public int flas = -1;            // kamera bilgisinden: -1 bilinmiyor, 0 kapalı, 1 yanıyor (FIRED)
        public double parlaklik;         // merkez bölge ortalama Y (0..255)
        public double doygun;            // merkez bölgede Y ≥ 250 oranı
        public double netlik;            // Laplace varyansı (göreli)
        public double acisalHiz;         // rad/s (jiroskop)
        public int yon = -1;             // 0..35 yön dilimi
        public double donusSonOlcum;     // son kabul edilen ölçümden beri dönüş (derece)
        public double donusSonGeometri;  // son geometri karesinden beri dönüş (derece)
        public double hareketFarki;      // bu kare ile ölçüm başlangıcındaki kapalı kare arasındaki küçük resim farkı (0..1)
    }

    public enum Rol { YOK, GEOMETRI, KAPALI_ONCE, ACIK, KAPALI_SONRA }
    public enum Durum { BOSTA, ACILIYOR, KAPANIYOR }

    /** Motorun bu kare için kararı. */
    public static final class Karar {
        public Boolean isik = null;      // null: değişiklik yok; true: aç; false: kapat
        public Rol rol = Rol.YOK;
        public boolean olcumTamam = false;
        public String ret = null;        // ölçüm reddedildiyse sebep
    }

    public boolean kullaniciIzni = true;  // kullanıcı ışığı kapattıysa false
    public boolean guvenlikUygun = true;  // ısı / pil uygun değilse false
    private Durum durum = Durum.BOSTA;
    private long komutMs, sonOlcumBitisMs = -1, sonGeometriMs = -1, baslangicMs = -1, isikAcikToplamMs, isikAcildiMs = -1;
    private int bekleyenKare;
    private double refParlaklik, oncekiParlaklik = -1, enIyiNetlik;
    private final boolean[] yonOlcumlu = new boolean[YON_SAYISI];
    public int olcumSayisi, retSayisi;
    public final java.util.Map<String, Integer> retSebep = new java.util.TreeMap<>();

    public Durum durum() { return durum; }
    public boolean yonOlcumlu(int i) { return yonOlcumlu[i]; }
    public double doluluk(long simdi) {
        long top = Math.max(1, simdi - baslangicMs);
        long ac = isikAcikToplamMs + (isikAcildiMs >= 0 ? simdi - isikAcildiMs : 0);
        return (double) ac / top;
    }

    public Karar kare(Kare k) {
        Karar c = new Karar();
        if (baslangicMs < 0) baslangicMs = k.zamanMs;
        enIyiNetlik = Math.max(enIyiNetlik * 0.998, k.netlik);
        boolean net = k.netlik >= 0.55 * enIyiNetlik;
        switch (durum) {
            case BOSTA: {
                boolean sabit = k.acisalHiz < SABIT_HIZ;
                boolean gerek = k.yon >= 0 && (!yonOlcumlu[k.yon] || k.donusSonOlcum >= YENI_ACI);
                boolean araUygun = sonOlcumBitisMs < 0 || k.zamanMs - sonOlcumBitisMs >= EN_AZ_ARA_MS;
                boolean ortamUygun = k.parlaklik < 235 && k.flas != 1;
                if (kullaniciIzni && guvenlikUygun && sabit && net && gerek && araUygun && ortamUygun
                        && doluluk(k.zamanMs) < EN_COK_DOLULUK && k.zamanMs - baslangicMs > 800) {
                    durum = Durum.ACILIYOR; c.isik = true; c.rol = Rol.KAPALI_ONCE;
                    komutMs = k.zamanMs; bekleyenKare = 0; refParlaklik = k.parlaklik; oncekiParlaklik = -1;
                    isikAcildiMs = k.zamanMs;
                    return c;
                }
                if (net && k.acisalHiz < 2 * SABIT_HIZ && k.flas != 1 && (sonGeometriMs < 0 || (k.zamanMs - sonGeometriMs >= GEOMETRI_ARA_MS && k.donusSonGeometri >= 4))) {
                    c.rol = Rol.GEOMETRI; sonGeometriMs = k.zamanMs;
                }
                return c;
            }
            case ACILIYOR: {
                bekleyenKare++;
                if (k.zamanMs - komutMs > ZAMAN_ASIMI_MS) return reddet(c, k, "isik_dogrulanamadi");
                if (k.acisalHiz > 1.5 * SABIT_HIZ) return reddet(c, k, "hareket");
                boolean yaniyor = k.flas == 1 || (k.flas == -1 && k.parlaklik > refParlaklik * 1.04 + 2);
                boolean oturdu = oncekiParlaklik >= 0 && Math.abs(k.parlaklik - oncekiParlaklik) <= 0.02 * oncekiParlaklik + 1;
                oncekiParlaklik = k.parlaklik;
                if (!yaniyor || bekleyenKare < 2 || k.zamanMs - komutMs < 120 || !oturdu) return c;   // geçiş karesi
                if (k.parlaklik - refParlaklik < Math.max(3, 0.04 * refParlaklik)) return reddet(c, k, "isik_etkisi_yok");
                c.rol = Rol.ACIK; c.isik = false; durum = Durum.KAPANIYOR; komutMs = k.zamanMs; bekleyenKare = 0; oncekiParlaklik = -1;
                isikKapandi(k.zamanMs);
                return c;
            }
            case KAPANIYOR: {
                bekleyenKare++;
                if (k.zamanMs - komutMs > ZAMAN_ASIMI_MS) return reddet(c, k, "isik_kapanmadi");
                boolean sondu = k.flas == 0 || (k.flas == -1 && Math.abs(k.parlaklik - refParlaklik) <= 0.03 * refParlaklik + 2);
                boolean oturdu = oncekiParlaklik >= 0 && Math.abs(k.parlaklik - oncekiParlaklik) <= 0.02 * oncekiParlaklik + 1;
                oncekiParlaklik = k.parlaklik;
                if (!sondu || bekleyenKare < 2 || k.zamanMs - komutMs < 120 || !oturdu) return c;
                if (k.hareketFarki > 0.04 || Math.abs(k.parlaklik - refParlaklik) > 0.05 * refParlaklik + 3) return reddet(c, k, "hareket");
                c.rol = Rol.KAPALI_SONRA; c.olcumTamam = true;
                durum = Durum.BOSTA; sonOlcumBitisMs = k.zamanMs; olcumSayisi++;
                if (k.yon >= 0) yonOlcumlu[k.yon] = true;
                return c;
            }
        }
        return c;
    }

    /** Kullanıcı ışığı kapattı / güvenlik durdurdu: ışık açıksa hemen kapat. */
    public Karar durdur(long simdi) {
        Karar c = new Karar();
        if (durum != Durum.BOSTA) { c.isik = false; c.ret = "durduruldu"; say("durduruldu"); isikKapandi(simdi); durum = Durum.BOSTA; sonOlcumBitisMs = simdi; }
        return c;
    }

    private Karar reddet(Karar c, Kare k, String sebep) {
        if (durum == Durum.ACILIYOR) { c.isik = false; isikKapandi(k.zamanMs); }
        c.ret = sebep; say(sebep);
        durum = Durum.BOSTA; sonOlcumBitisMs = k.zamanMs;
        return c;
    }
    private void say(String s) { retSayisi++; retSebep.merge(s, 1, Integer::sum); }
    private void isikKapandi(long t) { if (isikAcildiMs >= 0) { isikAcikToplamMs += t - isikAcildiMs; isikAcildiMs = -1; } }

    /** Yön dilimi: kameranın baktığı yönün yatay açısı (12 dilim) × yukarıdan bakış açısı (3 kat). */
    public static int yonDilimi(double azimutDerece, double egimDerece) {
        double a = ((azimutDerece % 360) + 360) % 360;
        int y = Math.min(11, (int) (a / 30));
        int e = egimDerece < 30 ? 0 : egimDerece < 60 ? 1 : 2;
        return e * 12 + y;
    }
}
