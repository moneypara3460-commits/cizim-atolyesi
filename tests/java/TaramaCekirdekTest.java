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
    static short[] derinlik(float[] M, double sigmaMm, Random rnd) { return derinlik(M, sigmaMm, rnd, false); }
    // masa: küre y = −R düzlemine oturur (kamera hep düzlemin üstünde)
    static short[] derinlik(float[] M, double sigmaMm, Random rnd, boolean masa) {
        short[] o = new short[G * Y];
        float cx = M[12], cy = M[13], cz = M[14];
        for (int v = 0; v < Y; v++) for (int u = 0; u < G; u++) {
            float rx = (u + 0.5f - CX) / FX, ry = (CY - v - 0.5f) / FY, rz = -1;
            // dünya ışın yönü
            float dx = M[0] * rx + M[4] * ry + M[8] * rz, dy = M[1] * rx + M[5] * ry + M[9] * rz, dz = M[2] * rx + M[6] * ry + M[10] * rz;
            double a = dx * dx + dy * dy + dz * dz, b = 2 * (cx * dx + cy * dy + cz * dz), c = cx * cx + cy * cy + cz * cz - R * R;
            double disk = b * b - 4 * a * c;
            double t = disk < 0 ? Double.POSITIVE_INFINITY : (-b - Math.sqrt(disk)) / (2 * a);   // derinlik = t (rz = −1)
            if (t <= 0) t = Double.POSITIVE_INFINITY;
            if (masa && dy < 0) { double tm = (-R - cy) / dy; if (tm > 0 && tm < t) t = tm; }
            if (!Double.isFinite(t) || t > 3) continue;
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

        // 4b. masa: zeminY ayarlıysa masa yüzeyi kaynaştırılmaz, küre korunur; ayarlı değilse masa ağa girer
        TsdfHacim mz = new TsdfHacim(0, 0, 0, 0.3f, 0.004f, 0.016f), mm2 = new TsdfHacim(0, 0, 0, 0.3f, 0.004f, 0.016f);
        mz.zeminY = -R + 0.008f;
        for (int n = 0; n < 36; n++) {
            float[] P = poz(2 * Math.PI * n / 36, Math.toRadians(new double[]{10, 30, 55}[n % 3]), 0.45);
            short[] dd = derinlik(P, 0, new Random(n), true);
            mz.kaynastir(dd, null, G, Y, FX, FY, CX, CY, P, 0.3f, 2f);
            mm2.kaynastir(dd, null, G, Y, FX, FY, CX, CY, P, 0.3f, 2f);
        }
        YuzeyAgi az = YuzeyAgi.cikar(mz, 1f, false), am = YuzeyAgi.cikar(mm2, 1f, false);
        int masaZ = 0, masaM = 0, kureZ = 0;
        for (int i = 0; i < az.koseSayisi; i++) { if (az.koseler[i * 3 + 1] < -R + 0.004f) masaZ++; else kureZ++; }
        for (int i = 0; i < am.koseSayisi; i++) if (am.koseler[i * 3 + 1] < -R + 0.004f && Math.hypot(am.koseler[i * 3], am.koseler[i * 3 + 2]) > 0.05) masaM++;
        double[] ez = radyal(az);
        ok(masaM > 500 && masaZ == 0 && kureZ > 3000 && ez[0] < 1.0, "zemin süzgeci: masa yüzeyi ağa girmez, küre korunur",
            "süzgeçsiz masa köşesi " + masaM + ", süzgeçli " + masaZ + ", küre " + kureZ + String.format(", küre ort. sapma %.2f mm", ez[0]));
        ok(mz.pikselToplam > 0 && mz.pikselKullanilan <= mz.pikselGecerli && mz.pikselGecerli <= mz.pikselToplam, "piksel sayaçları", mz.pikselKullanilan + "/" + mz.pikselGecerli + "/" + mz.pikselToplam);

        // 4c. telefon ayarı: hareketten derinlik gürültüsü (σ 15 mm) — ince ayar kırıntı üretir, telefon ayarı kararlı
        {
            TsdfHacim ince = new TsdfHacim(0, 0, 0, 0.3f, 0.003f, 0.012f), tel = TsdfHacim.telefon(0, 0, 0, 0.3f);
            Random rr = new Random(11);
            for (int n = 0; n < 150; n++) {
                float[] P = poz(2 * Math.PI * n / 50, Math.toRadians(new double[]{-10, 20, 50}[n % 3]), 0.45);
                short[] dd = derinlik(P, 15, rr);
                ince.kaynastir(dd, null, G, Y, FX, FY, CX, CY, P, 0.3f, 2f);
                tel.kaynastir(dd, null, G, Y, FX, FY, CX, CY, P, 0.3f, 2f);
            }
            YuzeyAgi ai = YuzeyAgi.cikar(ince, TsdfHacim.AG_MIN_AGIRLIK, false), at = YuzeyAgi.cikar(tel, TsdfHacim.AG_MIN_AGIRLIK, false);
            double[] ei = radyal(ai), et = radyal(at);
            ok(et[2] < 5 && et[2] < ei[2] / 2 && ai.koseSayisi > 3 * at.koseSayisi, "σ 15 mm gürültü: telefon ayarı (voksel " + Math.round(tel.voksel * 1000) + " mm, kesme " + Math.round(tel.kesme * 1000) + " mm) kırıntısız ve daha doğru",
                String.format("3/12 mm: %d köşe RMS %.1f mm → telefon: %d köşe RMS %.1f mm", ai.koseSayisi, ei[2], at.koseSayisi, et[2]));
        }

        // Küçük nesne: arka plan çoğunluğu merkezdeki nesnenin derinliğini değiştirmemeli.
        int[] merkezGuven = {255,255,255,255,255,255,255,255,255};
        int[] ds = {600,600,600,401,400,399,600,600,600};
        ok(TsdfHacim.kucukNesneDerinligi(ds, merkezGuven) == 400, "küçük nesne: arka plan çoğunluğuna kilitlenmez", "");
        merkezGuven[4] = 0;
        ok(TsdfHacim.kucukNesneDerinligi(ds, merkezGuven) == 0, "küçük nesne: güvensiz merkez reddedilir", "");
        merkezGuven[4] = 255; ds[3] = ds[5] = 600;
        ok(TsdfHacim.kucukNesneDerinligi(ds, merkezGuven) == 0, "küçük nesne: tek başına derinlik pikseli reddedilir", "");
        {
            TsdfHacim kh = TsdfHacim.telefon(0, 0, -0.4f, 0.10f);
            kh.yuzeyHacimIcinde = true;
            float[] I = {1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
            int dis = kh.kaynastir(new short[]{460}, null, 1, 1, 1, 1, 0.5f, 0.5f, I, 0.35f, 1.5f);
            ok(dis == 0 && kh.pikselKullanilan == 0 && kh.gozlenen(0.1f) == 0, "küçük nesne: kutu dışındaki ölçümün kesme bandı bile hacme girmez", "");
            int ic = kh.kaynastir(new short[]{400}, null, 1, 1, 1, 1, 0.5f, 0.5f, I, 0.35f, 1.5f);
            ok(ic > 0 && kh.pikselKullanilan == 1, "küçük nesne: kutu içindeki ölçüm kaynaşır", "");
        }

        // Derinlik maskesi: hedefe bağlı yüzey kalır, bağımsız parça ve derinlik sıçraması elenir.
        {
            TsdfHacim mh = TsdfHacim.telefon(0, 0, -0.4f, 0.15f);
            mh.nesneHedefi = new float[]{0,0,-0.4f};
            float[] I = {1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
            short[] dd = new short[45]; byte[] gg = new byte[45]; java.util.Arrays.fill(gg, (byte)255);
            for (int i : new int[]{22,23,31,32,18,19,27,28}) dd[i] = 400;
            dd[24] = 440;
            int m = mh.nesneMaskesi(dd, gg, 9, 5, 100,100,4.5f,2.5f,I);
            ok(m == 4 && dd[22] == 400 && dd[18] == 0 && dd[24] == 0 && mh.maskeKabul == 1, "nesne maskesi: bağlı hedef korunur, ayrı parça ve derinlik sıçraması elenir", "");
            short[] bos = new short[45]; bos[22] = 400;
            ok(mh.nesneMaskesi(bos, gg, 9,5,100,100,4.5f,2.5f,I) == 0 && bos[22] == 0 && mh.maskeRed == 1, "nesne maskesi: yetersiz bileşen tamamen reddedilir", "");
            short[] yeni = new short[45]; for (int i : new int[]{21,22,30,31}) yeni[i] = 400;
            float[] kaymis = I.clone(); kaymis[12] = 0.004f;
            ok(mh.nesneMaskesi(yeni,gg,9,5,100,100,4.5f,2.5f,kaymis) == 4, "nesne maskesi: kamera konumuna göre hedef yeniden izdüşürülür", "");
            short[] dusukMaske = new short[45]; for (int i : new int[]{22,23,31,32}) dusukMaske[i] = 400;
            java.util.Arrays.fill(gg, (byte)20);
            ok(mh.nesneMaskesi(dusukMaske,gg,9,5,100,100,4.5f,2.5f,I) == 0, "nesne maskesi: düşük güven reddedilir", "");
            java.util.Arrays.fill(gg, (byte)255); short[] uzak = new short[45]; uzak[22] = uzak[23] = uzak[31] = uzak[32] = 400;
            float[] dis = I.clone(); dis[12] = 0.2f;
            ok(mh.nesneMaskesi(uzak,gg,9,5,100,100,4.5f,2.5f,dis) == 0 && uzak[22] == 0, "nesne maskesi: hedef kadraj dışındaysa füzyon yok", "");
        }

        // Donanım profili: POCO X7 Pro sınıfı ve üstü; cihaz adı değil gerçek bellek ve CPU.
        {
            TaramaProfil p = TaramaProfil.sec(7300, 8, false, true);
            ok(p.ad.equals("REFERANS") && p.adim(160,120)==1, "8 GB sınıfı: referans profili ve özgün küçük derinlik", "");
            TaramaProfil u = TaramaProfil.sec(11500,8,false,true);
            ok(u.ad.equals("UST") && u.piksel>=p.piksel, "12 GB sınıfı: üst işlem bütçesi", "");
            ok(TaramaProfil.sec(4000,8,false,true).ad.equals("TEMKINLI") && TaramaProfil.sec(12000,8,true,true).ad.equals("TEMKINLI"), "bellek sınırında temkinli profil", "");
            ok(u.anlik(2,false).ad.equals("TEMKINLI") && u.anlik(0,true).ad.equals("TEMKINLI") && u.anlik(0,false)==u, "ısı/bellek azaltma ve normale dönüş", "");
            ok(TaramaProfil.beklet(3) && !TaramaProfil.beklet(2) && u.adim(640,480)==2, "termal durdurma ve piksel üst bütçesi", "");
        }

        // RGB quality gate: extreme exposure, uniform image, textured padded buffer.
        {
            byte[] y = new byte[16*12];
            java.nio.ByteBuffer buf = java.nio.ByteBuffer.wrap(y);
            ok(!TaramaProfil.fotoKullanilabilir(buf,12,12,16,1), "RGB: karanlık kare reddedilir", "");
            java.util.Arrays.fill(y,(byte)255);
            ok(!TaramaProfil.fotoKullanilabilir(buf,12,12,16,1), "RGB: aşırı pozlama reddedilir", "");
            java.util.Arrays.fill(y,(byte)120);
            ok(!TaramaProfil.fotoKullanilabilir(buf,12,12,16,1), "RGB: tekdüze kare reddedilir", "");
            for(int v=0;v<12;v++) for(int u=0;u<12;u++) y[v*16+u]=(byte)((u+v)%2==0?70:180);
            ok(TaramaProfil.fotoKullanilabilir(buf,12,12,16,1), "RGB: desenli kare kabul edilir", "");
            ok(!TaramaProfil.fotoKullanilabilir(java.nio.ByteBuffer.allocate(10),12,12,16,1), "RGB: eksik tampon reddedilir", "");
        }
        FotoSiluetTest.run();
        MobileSAMMaskeTest.run();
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
