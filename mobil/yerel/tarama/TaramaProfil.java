package com.cizimatolyesi.app;

/** İşlem yükü profili; cihaz modeli, megapiksel veya RAM tek başına ölçüm doğruluğu değildir. */
public final class TaramaProfil {
    public final String ad;
    public final int piksel, anaKare, onizlemeMs, fotoMs, ciktiMb;
    private TaramaProfil(String ad, int piksel, int anaKare, int onizlemeMs, int fotoMs, int ciktiMb) {
        this.ad=ad; this.piksel=piksel; this.anaKare=anaKare; this.onizlemeMs=onizlemeMs; this.fotoMs=fotoMs; this.ciktiMb=ciktiMb;
    }
    private static final TaramaProfil TEMKINLI=new TaramaProfil("TEMKINLI",20000,60,900,600,12);
    private static final TaramaProfil DENGELI=new TaramaProfil("DENGELI",40000,100,500,400,24);
    private static final TaramaProfil REFERANS=new TaramaProfil("REFERANS",60000,150,400,300,32);
    private static final TaramaProfil UST=new TaramaProfil("UST",90000,180,350,300,40);

    /** MiB cinsinden gerçek sistem belleği; pazarlama RAM miktarı veya sanal RAM değil. */
    public static TaramaProfil sec(long toplamMiB, int cekirdek, boolean dusukRam, boolean arm64) {
        if (dusukRam || !arm64 || toplamMiB < 5500 || cekirdek < 6) return TEMKINLI;
        if (toplamMiB >= 10500 && cekirdek >= 8) return UST;
        if (toplamMiB >= 6800 && cekirdek >= 8) return REFERANS;
        return DENGELI;
    }

    /** Android thermal status: 2 MODERATE, 3 SEVERE. Bellek baskısında yük azaltılır. */
    public TaramaProfil anlik(int termal, boolean bellekBaskisi) {
        if (bellekBaskisi || termal >= 2) return TEMKINLI;
        return this;
    }
    public static boolean beklet(int termal) { return termal >= 3; }

    /** Kareyi çözünürlük uydurmadan örnekler; cihazın gerçek derinlik boyutu üst sınırdır. */
    public int adim(int gen, int yuk) {
        if (gen <= 0 || yuk <= 0) throw new IllegalArgumentException("geçersiz derinlik boyutu");
        return Math.max(1,(int)Math.ceil(Math.sqrt((double)gen*yuk/piksel)));
    }
}
