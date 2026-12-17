package com.cizimatolyesi.app;

/**
 * Hangi yönlerden tarandı: tarama kutusu merkezine göre kamera konumunun yönü, 12 yatay × 3 dikey dilimde sayılır.
 * Bir dilim, o yönden en az `yeterli` kare kaynaştırılınca "tamam" sayılır. Saf Java.
 */
public final class KapsamaHalkasi {
    public static final int YATAY = 12, DIKEY = 3;
    public final int[] kare = new int[YATAY * DIKEY];
    private final float mx, my, mz;
    public KapsamaHalkasi(float mx, float my, float mz) { this.mx = mx; this.my = my; this.mz = mz; }

    /** Kamera konumu (dünya, m) için dilim; kutunun çok yakınındaysa −1. */
    public int dilim(float kx, float ky, float kz) {
        float dx = kx - mx, dy = ky - my, dz = kz - mz, r = (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (r < 0.05f) return -1;
        double az = Math.atan2(dz, dx); if (az < 0) az += 2 * Math.PI;
        double el = Math.asin(dy / r);                         // −90° .. 90°
        int a = Math.min(YATAY - 1, (int) (az / (2 * Math.PI) * YATAY));
        int e = el < Math.toRadians(15) ? 0 : el < Math.toRadians(50) ? 1 : 2;   // alçak / orta / tepe
        return e * YATAY + a;
    }
    public void ekle(float kx, float ky, float kz) { int s = dilim(kx, ky, kz); if (s >= 0) kare[s]++; }
    public int tamam(int yeterli) { int n = 0; for (int x : kare) if (x >= yeterli) n++; return n; }
}
