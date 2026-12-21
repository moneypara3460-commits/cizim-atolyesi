package com.cizimatolyesi.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

/** Tarama çıktısı: ikili PLY (little endian, milimetre), saf Java. Web tarafı scan/mesh-import.js parsePLY ile okur. */
public final class TaramaCikti {
    private TaramaCikti() {}

    public static void plyYaz(YuzeyAgi a, OutputStream out) throws IOException { plyYaz(a,out,"ARCore ham derinlik + TSDF"); }
    public static void plyYaz(YuzeyAgi a, OutputStream out, String yontem) throws IOException {
        if (!yontem.equals("ARCore ham derinlik + TSDF") && !yontem.equals("ARCore poz + RGB siluet dis hacim")) throw new IllegalArgumentException("PLY yontem");
        String bas = "ply\nformat binary_little_endian 1.0\ncomment Cizim Atolyesi canli tarama (" + yontem + "), birim mm\n"
            + "element vertex " + a.koseSayisi + "\nproperty float x\nproperty float y\nproperty float z\n"
            + "element face " + a.ucgenSayisi + "\nproperty list uchar int vertex_indices\nend_header\n";
        out.write(bas.getBytes(StandardCharsets.US_ASCII));
        ByteBuffer b = ByteBuffer.allocate(12 * 4096).order(ByteOrder.LITTLE_ENDIAN);
        for (int i = 0; i < a.koseSayisi; i++) {
            if (b.remaining() < 12) { out.write(b.array(), 0, b.position()); b.clear(); }
            b.putFloat(a.koseler[i * 3] * 1000f).putFloat(a.koseler[i * 3 + 1] * 1000f).putFloat(a.koseler[i * 3 + 2] * 1000f);
        }
        for (int t = 0; t < a.ucgenSayisi; t++) {
            if (b.remaining() < 13) { out.write(b.array(), 0, b.position()); b.clear(); }
            b.put((byte) 3).putInt(a.ucgenler[t * 3]).putInt(a.ucgenler[t * 3 + 1]).putInt(a.ucgenler[t * 3 + 2]);
        }
        out.write(b.array(), 0, b.position());
    }

    public static byte[] ply(YuzeyAgi a) {
        try { ByteArrayOutputStream o = new ByteArrayOutputStream(); plyYaz(a, o); return o.toByteArray(); }
        catch (IOException e) { throw new IllegalStateException(e); }
    }
}
