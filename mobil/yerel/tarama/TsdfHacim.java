package com.cizimatolyesi.app;

/**
 * Canlı 3B tarama: TSDF (truncated signed distance field) füzyonu. Android'e bağlı değil (saf Java): JVM'de testlenir
 * (tests/java/TaramaCekirdekTest.java), telefonda ArTaramaActivity kullanır.
 *
 * Hacim, tarama kutusu içinde yoğun bir ızgaradır (kenar / voksel ≤ 200). Her voksel, en yakın yüzeye işaretli uzaklığın
 * (önde +, arkada −, kesme ile sınırlı) ağırlıklı ortalamasını ve toplam ağırlığı tutar. Derinlik pikselleri ışın boyunca
 * yüzeyin ± kesme bandındaki vokselleri günceller (projektif TSDF, Curless & Levoy 1996; KinectFusion 2011).
 *
 * Koordinatlar: ARCore dünya koordinatı (metre, Y yukarı). Kamera koordinatı ARCore / OpenGL: x sağ, y yukarı, −z ileri.
 * Derinlik pikseli (u, v, d): kamera noktası = (d·(u−cx)/fx, d·(cy−v)/fy, −d).
 */
public final class TsdfHacim {
    public final float voksel, kesme;
    public final int nx, ny, nz;
    public final float ox, oy, oz;      // hacmin alt köşesi (dünya, m)
    final float[] d;                     // işaretli uzaklık (m)
    final float[] w;                     // ağırlık
    public static final float AGIRLIK_TAVAN = 64f;
    /** Bu dünya yüksekliğinin (m) altındaki vokseller güncellenmez: nesnenin durduğu masa / zemin taramaya girmez. */
    public float zeminY = Float.NEGATIVE_INFINITY;
    /** Küçük nesne: yalnız ölçülen yüzeyi kutu içinde ve zeminin üstünde olan ışınları birleştir. */
    public boolean yuzeyHacimIcinde = false;
    /** Dokunulan sabit dünya noktası; kamera hareket ettikçe yeniden izdüşürülür. */
    public float[] nesneHedefi;
    public volatile int maskePiksel, maskeKabul, maskeRed;

    /** Ham derinlikte hedefe bağlı bileşen. RGB/semantik maske değildir. Başarısız kare tümüyle atılır.
     * Maske, her yeni kamera pozunda dünya hedefinin izdüşümünden başlar; kutu/zemin ve güven süzgeci
     * ardından komşu derinlik sürekliliği ile büyür. Nesne hareket ettirilmemelidir.
     * @return maskede kalan piksel sayısı; seçilmeyen derinlikler sıfırlanır.
     */
    public int nesneMaskesi(short[] mm, byte[] guven, int G, int Y, float fx, float fy, float cx, float cy, float[] kd) {
        if (nesneHedefi == null || nesneHedefi.length != 3 || G <= 0 || Y <= 0 || mm.length != G * Y || guven.length != mm.length || kd.length < 16 || !(fx > 0) || !(fy > 0)) throw new IllegalArgumentException("geçersiz maske girdisi");
        float ax = nesneHedefi[0] - kd[12], ay = nesneHedefi[1] - kd[13], az = nesneHedefi[2] - kd[14];
        float z = -(kd[8] * ax + kd[9] * ay + kd[10] * az);
        if (!(z > 0.05f)) return maskeBitir(mm, null, 0);
        float u0 = fx * (kd[0] * ax + kd[1] * ay + kd[2] * az) / z + cx - 0.5f;
        float v0 = cy - fy * (kd[4] * ax + kd[5] * ay + kd[6] * az) / z - 0.5f;
        if (!(u0 >= 0 && u0 <= G - 1 && v0 >= 0 && v0 <= Y - 1)) return maskeBitir(mm, null, 0);
        byte[] durum = new byte[mm.length]; // 0 dışarıda, 1 aday, 2 seçilen
        int tohum = -1; float en = 16.0001f; // en çok 4 piksel: belirsiz hedefe atlama yok
        for (int v = 0; v < Y; v++) for (int u = 0; u < G; u++) {
            int i = v * G + u, dmm = mm[i] & 0xffff;
            if (dmm == 0 || dmm > 1500 || (guven[i] & 255) < 90) continue;
            float D = dmm / 1000f, rx = (u + 0.5f - cx) / fx, ry = (cy - v - 0.5f) / fy;
            float X = (kd[0] * rx + kd[4] * ry - kd[8]) * D + kd[12];
            float H = (kd[1] * rx + kd[5] * ry - kd[9]) * D + kd[13];
            float Z = (kd[2] * rx + kd[6] * ry - kd[10]) * D + kd[14];
            if (X < ox || X >= ox + nx * voksel || H < oy || H < zeminY || H >= oy + ny * voksel || Z < oz || Z >= oz + nz * voksel) continue;
            durum[i] = 1;
            float du = u - u0, dv = v - v0, skor = du * du + dv * dv;
            float tx = X - nesneHedefi[0], ty = H - nesneHedefi[1], tz = Z - nesneHedefi[2];
            float r = Math.min(0.06f, nx * voksel / 2);
            if (skor < en && tx * tx + ty * ty + tz * tz <= r * r) { tohum = i; en = skor; }
        }
        if (tohum < 0) return maskeBitir(mm, null, 0);
        int[] kuyruk = new int[mm.length]; int bas = 0, son = 1; kuyruk[0] = tohum; durum[tohum] = 2;
        while (bas < son) {
            int i = kuyruk[bas++], u = i % G, v = i / G, d = mm[i] & 0xffff;
            for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
                int xx = u + dx, yy = v + dy;
                if (xx < 0 || xx >= G || yy < 0 || yy >= Y) continue;
                int j = yy * G + xx;
                if (durum[j] != 1 || Math.abs((mm[j] & 0xffff) - d) > 25) continue;
                durum[j] = 2; kuyruk[son++] = j;
            }
        }
        return maskeBitir(mm, durum, son >= 4 ? son : 0);
    }
    private int maskeBitir(short[] mm, byte[] durum, int n) {
        for (int i = 0; i < mm.length; i++) if (n == 0 || durum[i] != 2) mm[i] = 0;
        maskePiksel = n;
        if (n == 0) maskeRed++; else maskeKabul++;
        return n;
    }

    /** 3×3 dokunma çevresi: güvenilir merkez, en az 3 tutarlı piksel; arka plan çoğunluğuna geçme. */
    public static int kucukNesneDerinligi(int[] mm, int[] guven) {
        if (mm.length != 9 || guven.length != 9) throw new IllegalArgumentException("3x3 pencere gerekli");
        int merkez = mm[4];
        if (merkez <= 0 || merkez >= 1500 || guven[4] < 90) return 0;
        int[] uyum = new int[9]; int n = 0;
        for (int i = 0; i < 9; i++) if (guven[i] >= 90 && mm[i] > 0 && mm[i] < 1500 && Math.abs(mm[i] - merkez) <= 15) uyum[n++] = mm[i];
        if (n < 3) return 0;
        java.util.Arrays.sort(uyum, 0, n);
        return uyum[n / 2];
    }
    /** Tanı sayaçları: toplam piksel, derinliği olan piksel, güven ve uzaklık süzgecinden geçen piksel. */
    public long pikselToplam, pikselGecerli, pikselKullanilan;

    public TsdfHacim(float merkezX, float merkezY, float merkezZ, float kenar, float voksel, float kesme) {
        if (!(voksel > 0) || !(kenar > voksel) || !(kesme >= voksel)) throw new IllegalArgumentException("geçersiz hacim");
        int n = (int) Math.ceil(kenar / voksel);
        if (n > 200) throw new IllegalArgumentException("hacim çok büyük: en çok 200 voksel / kenar");
        this.voksel = voksel; this.kesme = kesme;
        nx = ny = nz = n;
        ox = merkezX - n * voksel / 2f; oy = merkezY - n * voksel / 2f; oz = merkezZ - n * voksel / 2f;
        d = new float[n * n * n]; w = new float[n * n * n];
        java.util.Arrays.fill(d, kesme);
    }

    /**
     * Telefon ham derinliği için voksel ve kesme (m). ToF'suz telefonlarda derinlik hareketten tahmin edilir; gürültü
     * cm düzeyindedir. Kesme gürültünün ~2 katından dar olursa yüzey parçalanır ve havada "kırıntı" oluşur
     * (tests/java: σ 20 mm'de 3/12 mm ayarı 176 bin kırıntı köşe, 5/30 mm ayarı düzgün küre). Bu yüzden kaba ama kararlı.
     */
    public static float[] telefonAyari(float kenar) {
        float v = Math.max(0.005f, kenar / 120f);
        return new float[]{v, Math.max(0.03f, 6 * v)};
    }
    public static TsdfHacim telefon(float mx, float my, float mz, float kenar) {
        float[] a = telefonAyari(kenar);
        return new TsdfHacim(mx, my, mz, kenar, a[0], a[1]);
    }
    /** Son ağ için en az ağırlık (birkaç güvenli gözlem). */
    public static final float AG_MIN_AGIRLIK = 3f;

    int indis(int i, int j, int k) { return (k * ny + j) * nx + i; }
    public float uzaklik(int i, int j, int k) { return d[indis(i, j, k)]; }
    public float agirlik(int i, int j, int k) { return w[indis(i, j, k)]; }

    /**
     * Bir derinlik karesini kaynaştırır.
     * @param derinlikMm  gen×yuk, milimetre (0: geçersiz)
     * @param guven       gen×yuk, 0..255 (null: hepsi 255)
     * @param kd          kameradan dünyaya 4×4 dönüşüm, OpenGL sütun düzeni (Pose.toMatrix)
     * @return güncellenen voksel sayısı
     */
    public int kaynastir(short[] derinlikMm, byte[] guven, int gen, int yuk, float fx, float fy, float cx, float cy,
                         float[] kd, float minGuven, float enCokDerinlikM) {
        if (derinlikMm.length < gen * yuk || kd.length < 16) throw new IllegalArgumentException("kare boyutu");
        int sayac = 0;
        final float adim = voksel * 0.5f, inv = 1f / voksel;
        for (int v = 0; v < yuk; v++) {
            for (int u = 0; u < gen; u++) {
                int p = v * gen + u;
                pikselToplam++;
                int mm = derinlikMm[p] & 0xffff;
                if (mm == 0) continue;
                pikselGecerli++;
                float g = guven == null ? 1f : (guven[p] & 0xff) / 255f;
                if (g < minGuven) continue;
                float D = mm / 1000f;
                if (D > enCokDerinlikM) continue;
                float rx = (u + 0.5f - cx) / fx, ry = (cy - v - 0.5f) / fy, rz = -1f;
                if (yuzeyHacimIcinde) {
                    float X = (kd[0] * rx + kd[4] * ry - kd[8]) * D + kd[12];
                    float Y = (kd[1] * rx + kd[5] * ry - kd[9]) * D + kd[13];
                    float Z = (kd[2] * rx + kd[6] * ry - kd[10]) * D + kd[14];
                    if (X < ox || X >= ox + nx * voksel || Y < oy || Y < zeminY || Y >= oy + ny * voksel || Z < oz || Z >= oz + nz * voksel) continue;
                }
                pikselKullanilan++;
                float rn = (float) Math.sqrt(rx * rx + ry * ry + 1);
                // ışın boyunca: t = derinlik (−z), yüzeyin kesme bandı
                float t0 = Math.max(0.05f, D - kesme / rn), t1 = D + kesme / rn;
                for (float t = t0; t <= t1; t += adim / rn) {
                    float cxm = rx * t, cym = ry * t, czm = rz * t;
                    float X = kd[0] * cxm + kd[4] * cym + kd[8] * czm + kd[12];
                    float Y = kd[1] * cxm + kd[5] * cym + kd[9] * czm + kd[13];
                    float Z = kd[2] * cxm + kd[6] * cym + kd[10] * czm + kd[14];
                    if (Y < zeminY) continue;
                    int i = (int) Math.floor((X - ox) * inv), j = (int) Math.floor((Y - oy) * inv), k = (int) Math.floor((Z - oz) * inv);
                    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
                    float sdf = (D - t) * rn;                                     // ışın boyunca öklid (önde +)
                    if (sdf < -kesme) continue;
                    if (sdf > kesme) sdf = kesme;
                    int q = indis(i, j, k);
                    float wo = w[q], wn = wo + g;
                    d[q] = (d[q] * wo + sdf * g) / wn;
                    w[q] = Math.min(wn, AGIRLIK_TAVAN);
                    sayac++;
                }
            }
        }
        return sayac;
    }

    /** Ağırlığı ≥ esik olan voksel sayısı (gözlenmiş hacim). */
    public int gozlenen(float esik) { int n = 0; for (float x : w) if (x >= esik) n++; return n; }
}
