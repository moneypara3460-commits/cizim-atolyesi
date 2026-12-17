package com.cizimatolyesi.app;

/**
 * TSDF'den üçgen ağ: Surface Nets (Gibson 1998). Her işaret değiştiren hücreye tek köşe (kenar kesişimlerinin ortalaması),
 * işaret değiştiren her voksel kenarı için çevresindeki 4 hücrenin köşeleriyle bir dörtgen (2 üçgen). Saf Java.
 * Yalnız ağırlığı ≥ minAgirlik olan vokseller kullanılır: gözlenmemiş bölgede yüzey uydurulmaz (boşluk kalır).
 * Üçgen yönü: normal, uzaklığın arttığı yöne (yüzeyin önüne, kameraya bakan tarafa) bakar.
 */
public final class YuzeyAgi {
    public float[] koseler;   // x,y,z (m)
    public float[] koseAgirlik;   // köşenin hücresindeki en küçük ağırlık (eksik tarama göstergesi)
    public int[] ucgenler;
    public int koseSayisi, ucgenSayisi;

    private static final int[][] KENAR = {{0, 1}, {2, 3}, {4, 5}, {6, 7}, {0, 2}, {1, 3}, {4, 6}, {5, 7}, {0, 4}, {1, 5}, {2, 6}, {3, 7}};

    public static YuzeyAgi cikar(TsdfHacim h, float minAgirlik, boolean ucgenlerDe) {
        final int nx = h.nx, ny = h.ny, nz = h.nz;
        final int cx = nx - 1, cy = ny - 1, cz = nz - 1;
        int[] hucre = new int[Math.max(0, cx * cy * cz)];
        java.util.Arrays.fill(hucre, -1);
        float[] V = new float[3 * 4096]; float[] VW = new float[4096]; int nv = 0;
        float[] cd = new float[8]; float[] cw = new float[8];
        for (int k = 0; k < cz; k++) for (int j = 0; j < cy; j++) for (int i = 0; i < cx; i++) {
            boolean ok = true; int neg = 0; float mw = Float.MAX_VALUE;
            for (int c = 0; c < 8; c++) {
                int q = h.indis(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1));
                cd[c] = h.d[q]; cw[c] = h.w[q];
                if (cw[c] < minAgirlik) { ok = false; break; }
                if (cd[c] < 0) neg++;
                if (cw[c] < mw) mw = cw[c];
            }
            if (!ok || neg == 0 || neg == 8) continue;
            float sx = 0, sy = 0, sz = 0; int m = 0;
            for (int[] e : KENAR) {
                float a = cd[e[0]], b = cd[e[1]];
                if ((a < 0) == (b < 0)) continue;
                float t = a / (a - b);
                int ca = e[0], cb = e[1];
                sx += (ca & 1) + t * ((cb & 1) - (ca & 1));
                sy += ((ca >> 1) & 1) + t * (((cb >> 1) & 1) - ((ca >> 1) & 1));
                sz += ((ca >> 2) & 1) + t * (((cb >> 2) & 1) - ((ca >> 2) & 1));
                m++;
            }
            if (nv * 3 + 3 > V.length) { V = java.util.Arrays.copyOf(V, V.length * 2); VW = java.util.Arrays.copyOf(VW, VW.length * 2); }
            // voksel merkezi = o + (i + 0.5)·v
            V[nv * 3] = h.ox + (i + 0.5f + sx / m) * h.voksel;
            V[nv * 3 + 1] = h.oy + (j + 0.5f + sy / m) * h.voksel;
            V[nv * 3 + 2] = h.oz + (k + 0.5f + sz / m) * h.voksel;
            VW[nv] = mw;
            hucre[(k * cy + j) * cx + i] = nv++;
        }
        YuzeyAgi r = new YuzeyAgi();
        r.koseler = java.util.Arrays.copyOf(V, nv * 3); r.koseAgirlik = java.util.Arrays.copyOf(VW, nv); r.koseSayisi = nv;
        if (!ucgenlerDe) { r.ucgenler = new int[0]; return r; }
        int[] T = new int[6 * 4096]; int nt = 0;
        // eksen boyunca voksel kenarı (i,j,k)→(+1): kenarı çevreleyen dört hücre, diğer iki eksende (−1, 0) kaydırma
        for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
            int q0 = h.indis(i, j, k);
            float a = h.d[q0];
            if (h.w[q0] < minAgirlik) continue;
            for (int ax = 0; ax < 3; ax++) {
                int i1 = i + (ax == 0 ? 1 : 0), j1 = j + (ax == 1 ? 1 : 0), k1 = k + (ax == 2 ? 1 : 0);
                if (i1 >= nx || j1 >= ny || k1 >= nz) continue;
                int q1 = h.indis(i1, j1, k1);
                if (h.w[q1] < minAgirlik) continue;
                float b = h.d[q1];
                if ((a < 0) == (b < 0)) continue;
                // dört hücre: kenara dik iki eksende (−1, 0) kaydırma; sıra (0,0) (1,0) (1,1) (0,1) eksen düzleminde
                int[] cs = new int[4]; boolean tam = true;
                for (int s = 0; s < 4; s++) {
                    int du = (s == 1 || s == 2) ? 0 : -1, dv = (s >= 2) ? 0 : -1;
                    int ci = i, cj = j, ck = k;
                    if (ax == 0) { cj += du; ck += dv; } else if (ax == 1) { ck += du; ci += dv; } else { ci += du; cj += dv; }
                    if (ci < 0 || cj < 0 || ck < 0 || ci >= cx || cj >= cy || ck >= cz) { tam = false; break; }
                    cs[s] = hucre[(ck * cy + cj) * cx + ci];
                    if (cs[s] < 0) { tam = false; break; }
                }
                if (!tam) continue;
                if (nt * 3 + 6 > T.length) T = java.util.Arrays.copyOf(T, T.length * 2);
                // (u, v) düzleminde s0..s3 saat yönünün tersine: normal +eksen. a < 0 (içeride), b dışarıda → normal +eksen
                if (a < 0) { T[nt * 3] = cs[0]; T[nt * 3 + 1] = cs[1]; T[nt * 3 + 2] = cs[2]; T[nt * 3 + 3] = cs[0]; T[nt * 3 + 4] = cs[2]; T[nt * 3 + 5] = cs[3]; }
                else { T[nt * 3] = cs[0]; T[nt * 3 + 1] = cs[2]; T[nt * 3 + 2] = cs[1]; T[nt * 3 + 3] = cs[0]; T[nt * 3 + 4] = cs[3]; T[nt * 3 + 5] = cs[2]; }
                nt += 2;
            }
        }
        r.ucgenler = java.util.Arrays.copyOf(T, nt * 3); r.ucgenSayisi = nt;
        return r;
    }
}
