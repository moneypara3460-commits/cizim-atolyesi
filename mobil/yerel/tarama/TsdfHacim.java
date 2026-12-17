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
                int mm = derinlikMm[p] & 0xffff;
                if (mm == 0) continue;
                float g = guven == null ? 1f : (guven[p] & 0xff) / 255f;
                if (g < minGuven) continue;
                float D = mm / 1000f;
                if (D > enCokDerinlikM) continue;
                float rx = (u + 0.5f - cx) / fx, ry = (cy - v - 0.5f) / fy, rz = -1f;
                float rn = (float) Math.sqrt(rx * rx + ry * ry + 1);
                // ışın boyunca: t = derinlik (−z), yüzeyin kesme bandı
                float t0 = Math.max(0.05f, D - kesme / rn), t1 = D + kesme / rn;
                for (float t = t0; t <= t1; t += adim / rn) {
                    float cxm = rx * t, cym = ry * t, czm = rz * t;
                    float X = kd[0] * cxm + kd[4] * cym + kd[8] * czm + kd[12];
                    float Y = kd[1] * cxm + kd[5] * cym + kd[9] * czm + kd[13];
                    float Z = kd[2] * cxm + kd[6] * cym + kd[10] * czm + kd[14];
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
