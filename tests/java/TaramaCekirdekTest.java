package com.cizimatolyesi.app;

import java.io.FileOutputStream;
import java.util.Random;

/**
 * Canlı tarama çekirdeği testleri (JVM, Android gerekmez): node tests/tarama-cekirdek.test.mjs çalıştırır.
 * Sentetik derinlik: bilinen küre (R 100 mm), iğne deliği kamera 160×120 (ARCore ham derinlik boyutuna yakın), kamera
 * küreye bakan halka üzerinde. Sonuçlar füzyon algoritmasının doğruluğudur; telefon derinliğinin fiziksel hassasiyeti DEĞİL.
 */
public final class TaramaCekirdekTest {
    static int hata = 0;
    static void ok(boolean c, String ad, String ayr) { System.out.println((c ? "ok    " : "FAIL  ") + ad + (ayr.isEmpty() ? "" : "  [" + ayr + "]")); if (!c) hata++; }

    static final int G = 160, Y = 120; static final float FX = 140, FY = 140, CX = 80, CY = 60;
    static final float R = 0.1f;   // küre yarıçapı (m), merkez dünya (0, 0, 0)

    // kameradan dünyaya (OpenGL sütun düzeni): kamera −z merkeze bakar
    static float[] poz(double az, double el, double uzak) {
        float px = (float) (uzak * Math.cos(el) * Math.cos(az)), py = (float) (uzak * Math.sin(el)), pz = (float) (uzak * Math.cos(el) * Math.sin(az));
        float[] z = norm(new float[]{px, py, pz});
        float[] x = norm(cap(new float[]{0, 1, 0}, z)), y = cap(z, x);
        return new float[]{x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, px, py, pz, 1};
    }
    static float[] norm(float[] a) { float n = (float) Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); return new float[]{a[0] / n, a[1] / n, a[2] / n}; }
    static float[] cap(float[] a, float[] b) { return new float[]{a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]}; }

    // kürenin derinlik görüntüsü (mm, −z boyunca derinlik), isteğe bağlı gauss gürültüsü
    static short[] derinlik(float[] M, double sigmaMm, Random rnd) {
        short[] o = new short[G * Y];
        float cx = M[12], cy = M[13], cz = M[14];
        for (int v = 0; v < Y; v++) for (int u = 0; u < G; u++) {
            float rx = (u + 0.5f - CX) / FX, ry = (CY - v - 0.5f) / FY, rz = -1;
            // dünya ışın yönü
            float dx = M[0] * rx + M[4] * ry + M[8] * rz, dy = M[1] * rx + M[5] * ry + M[9] * rz, dz = M[2] * rx + M[6] * ry + M[10] * rz;
            double a = dx * dx + dy * dy + dz * dz, b = 2 * (cx * dx + cy * dy + cz * dz), c = cx * cx + cy * cy + cz * cz - R * R;
            double disk = b * b - 4 * a * c;
            if (disk < 0) continue;
            double t = (-b - Math.sqrt(disk)) / (2 * a);      // derinlik = t (rz = −1 olduğundan −z bileşeni t)
            if (t <= 0) continue;
            double mm = t * 1000 + (sigmaMm > 0 ? rnd.nextGaussian() * sigmaMm : 0);
            o[v * G + u] = (short) Math.max(1, Math.min(65535, Math.round(mm)));
        }
        return o;
    }

    static TsdfHacim tara(int adet, double azBas, double azSon, double sigma, long tohum) {
        TsdfHacim h = new TsdfHacim(0, 0, 0, 0.3f, 0.004f, 0.016f);
        Random rnd = new Random(tohum);
        for (int n = 0; n < adet; n++) {
            double az = azBas + (azSon - azBas) * n / adet, el = Math.toRadians(new double[]{-15, 15, 45}[n % 3]);
            float[] M = poz(az, el, 0.45);
            h.kaynastir(derinlik(M, sigma, rnd), null, G, Y, FX, FY, CX, CY, M, 0.3f, 2f);
        }
        return h;
    }
    static double[] radyal(YuzeyAgi a) {    // ortalama |r−R|, en büyük, RMS (mm)
        double s = 0, mx = 0, sq = 0;
        for (int i = 0; i < a.koseSayisi; i++) {
            double r = Math.sqrt(a.koseler[i * 3] * a.koseler[i * 3] + a.koseler[i * 3 + 1] * a.koseler[i * 3 + 1] + a.koseler[i * 3 + 2] * a.koseler[i * 3 + 2]);
            double e = Math.abs(r - R) * 1000; s += e; sq += e * e; mx = Math.max(mx, e);
        }
        return new double[]{s / a.koseSayisi, mx, Math.sqrt(sq / a.koseSayisi)};
    }

    public static void main(String[] args) throws Exception {
        // 1. gürültüsüz, her yönden
        TsdfHacim h = tara(36, 0, 2 * Math.PI, 0, 1);
        YuzeyAgi a = YuzeyAgi.cikar(h, 1f, true);
        double[] e = radyal(a);
        ok(a.koseSayisi > 2000 && a.ucgenSayisi > 4000, "küre ağı çıkarıldı", a.koseSayisi + " köşe, " + a.ucgenSayisi + " üçgen");
        ok(e[0] < 0.5 && e[1] < 2.0, "gürültüsüz: yüzey küreye ortalama < 0,5 mm, en çok < 2 mm (voksel 4 mm)", String.format("ort %.3f, en çok %.3f mm", e[0], e[1]));
        int disa = 0;
        for (int t = 0; t < a.ucgenSayisi; t++) {
            int i0 = a.ucgenler[t * 3] * 3, i1 = a.ucgenler[t * 3 + 1] * 3, i2 = a.ucgenler[t * 3 + 2] * 3;
            float[] p = a.koseler;
            float ux = p[i1] - p[i0], uy = p[i1 + 1] - p[i0 + 1], uz = p[i1 + 2] - p[i0 + 2], vx = p[i2] - p[i0], vy = p[i2 + 1] - p[i0 + 1], vz = p[i2 + 2] - p[i0 + 2];
            float nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            float mx = (p[i0] + p[i1] + p[i2]) / 3, my = (p[i0 + 1] + p[i1 + 1] + p[i2 + 1]) / 3, mz = (p[i0 + 2] + p[i1 + 2] + p[i2 + 2]) / 3;
            if (nx * mx + ny * my + nz * mz > 0) disa++;
        }
        ok(disa >= 0.99 * a.ucgenSayisi, "üçgen normalleri dışa bakıyor (≥ %99)", disa + "/" + a.ucgenSayisi);

        // 2. gürültü: σ 3 mm, füzyon ortalaması kare sayısıyla iyileşir
        double[] az4 = radyal(YuzeyAgi.cikar(tara(6, 0, 2 * Math.PI, 3, 7), 1f, false));
        double[] az48 = radyal(YuzeyAgi.cikar(tara(72, 0, 2 * Math.PI, 3, 7), 1f, false));
        ok(az48[2] < az4[2] && az48[2] < 1.5, "gürültü σ 3 mm: 72 karede RMS < 1,5 mm ve 6 kareden iyi (füzyon ortalaması)", String.format("6 kare %.2f → 72 kare %.2f mm", az4[2], az48[2]));

        // 3. yalnız ön yarıdan tarama: arka yarıda yüzey UYDURULMAZ (eksik bölge boş kalır), kapsama dilimleri doğru
        TsdfHacim on = tara(18, Math.toRadians(-60), Math.toRadians(60), 0, 3);
        YuzeyAgi ao = YuzeyAgi.cikar(on, 1f, false);
        // köşe hiçbir kameradan görülmüyorsa (tüm kameralar için yüzey normali·kamera yönü < −0,1) "arka" sayılır
        java.util.List<float[]> kams = new java.util.ArrayList<>();
        for (int n = 0; n < 18; n++) { float[] P = poz(Math.toRadians(-60) + Math.toRadians(120) * n / 18, Math.toRadians(new double[]{-15, 15, 45}[n % 3]), 0.45); kams.add(new float[]{P[12], P[13], P[14]}); }
        int arka = 0;
        for (int i = 0; i < ao.koseSayisi; i++) {
            float[] q = norm(new float[]{ao.koseler[i * 3], ao.koseler[i * 3 + 1], ao.koseler[i * 3 + 2]});
            double en = -2; for (float[] c : kams) { float[] cd = norm(new float[]{c[0] - q[0] * R, c[1] - q[1] * R, c[2] - q[2] * R}); en = Math.max(en, q[0] * cd[0] + q[1] * cd[1] + q[2] * cd[2]); }
            if (en < -0.1) arka++;
        }
        ok(ao.koseSayisi > 300 && arka == 0, "görülmeyen arka yüz boş kalır (uydurma yüzey yok)", ao.koseSayisi + " köşe, arkada " + arka);
        KapsamaHalkasi k = new KapsamaHalkasi(0, 0, 0);
        for (int n = 0; n < 18; n++) { float[] M = poz(Math.toRadians(-60) + Math.toRadians(120) * n / 18, Math.toRadians(new double[]{-15, 15, 45}[n % 3]), 0.45); k.ekle(M[12], M[13], M[14]); }
        int tamam = k.tamam(1);
        ok(tamam >= 5 && tamam <= 12, "kapsama halkası: 120° yay → 36 dilimin yalnız bir kısmı", tamam + "/36");

        // 4. güven eşiği: tüm pikseller düşük güvenli → hiçbir şey kaynaşmaz
        TsdfHacim g = new TsdfHacim(0, 0, 0, 0.3f, 0.004f, 0.016f);
        float[] M = poz(0, 0, 0.45);
        byte[] dusuk = new byte[G * Y]; java.util.Arrays.fill(dusuk, (byte) 40);
        int n0 = g.kaynastir(derinlik(M, 0, new Random(1)), dusuk, G, Y, FX, FY, CX, CY, M, 0.3f, 2f);
        ok(n0 == 0 && g.gozlenen(0.01f) == 0, "düşük güvenli derinlik kaynaştırılmaz", "güncelleme " + n0);
        // en çok derinlik: 0,4 m sınırında 0,45 m'deki küre görünmez
        int n1 = g.kaynastir(derinlik(M, 0, new Random(1)), null, G, Y, FX, FY, CX, CY, M, 0.3f, 0.30f);
        ok(n1 == 0, "en çok derinlik sınırının ötesi kaynaştırılmaz", "güncelleme " + n1);

        // 5. geçersiz girdiler
        boolean at = false; try { new TsdfHacim(0, 0, 0, 2f, 0.004f, 0.016f); } catch (IllegalArgumentException x) { at = true; }
        ok(at, "200 vokselden büyük hacim reddedilir", "");

        // 6. PLY (mm): dosyaya yaz (node testi okur)
        byte[] ply = TaramaCikti.ply(a);
        String bas = new String(ply, 0, 200, java.nio.charset.StandardCharsets.US_ASCII);
        ok(bas.startsWith("ply\nformat binary_little_endian 1.0") && bas.contains("element vertex " + a.koseSayisi), "PLY başlığı", "");
        if (args.length > 0) try (FileOutputStream f = new FileOutputStream(args[0])) { f.write(ply); }

        // 7. hız: 160×120 kare kaynaştırma (telefonda 30 ms altı hedef; JVM'de ölçü bilgi amaçlı)
        long t0 = System.nanoTime(); TsdfHacim hz = new TsdfHacim(0, 0, 0, 0.3f, 0.004f, 0.016f); Random r = new Random(5);
        for (int n = 0; n < 30; n++) { float[] P = poz(n * 0.2, 0.2, 0.45); hz.kaynastir(derinlik(P, 2, r), null, G, Y, FX, FY, CX, CY, P, 0.3f, 2f); }
        double ms = (System.nanoTime() - t0) / 1e6 / 30;
        long t1 = System.nanoTime(); YuzeyAgi.cikar(hz, 1f, true); double msA = (System.nanoTime() - t1) / 1e6;
        System.out.println(String.format("bilgi  kare başına kaynaştırma %.1f ms (derinlik üretimi dahil), ağ çıkarma %.0f ms (75³ voksel)", ms, msA));

        System.out.println(hata == 0 ? "\ntümü geçti" : "\n" + hata + " başarısız");
        System.exit(hata == 0 ? 0 : 1);
    }
}
