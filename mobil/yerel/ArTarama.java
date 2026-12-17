package com.cizimatolyesi.app;

// Canlı 3B tarama eklentisi: web kodu (scan/canli-tarama.js) buradan ArTaramaActivity'yi açar. Etkinlik ARCore ham
// derinliğini TSDF hacminde kaynaştırır (mobil/yerel/tarama/*.java), bitince PLY (mm) + rapor + ana kareler yazar;
// eklenti PLY'yi base64 olarak ve raporu web koduna döndürür.
// mobil/hazirla.mjs android adımı bu dosyayı Android projesine kopyalar ve MainActivity'ye kaydeder.

import android.app.Activity;
import android.content.Intent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ar.core.ArCoreApk;
import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "ArTarama")
public class ArTarama extends Plugin {

    // ARCore bu cihazda var mı (kurulu ya da kurulabilir). Derinlik desteği oturum açılınca etkinlikte denetlenir.
    @PluginMethod
    public void durum(PluginCall call) {
        JSObject o = new JSObject();
        try {
            ArCoreApk.Availability a = ArCoreApk.getInstance().checkAvailability(getContext());
            o.put("arcore", a.name());
            o.put("destek", a.isSupported());
            o.put("bilinmiyor", a.isTransient() || a == ArCoreApk.Availability.UNKNOWN_ERROR);
        } catch (Throwable e) {
            o.put("arcore", "HATA");
            o.put("destek", false);
            o.put("hata", String.valueOf(e.getMessage()));
        }
        o.put("model", android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL);
        call.resolve(o);
    }

    @PluginMethod
    public void baslat(PluginCall call) {
        Intent i = new Intent(getContext(), ArTaramaActivity.class);
        i.putExtra("kenar", call.getFloat("kenar", 0.3f));
        startActivityForResult(call, i, "sonuc");
    }

    @ActivityCallback
    private void sonuc(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Intent d = r.getData();
        if (r.getResultCode() != Activity.RESULT_OK || d == null) {
            String hata = d != null ? d.getStringExtra("hata") : null;
            String kod = d != null ? d.getStringExtra("kod") : null;
            call.reject(hata != null ? hata : "Tarama iptal edildi", kod != null ? kod : "IPTAL");
            return;
        }
        try {
            File ply = new File(d.getStringExtra("ply"));
            File rapor = new File(d.getStringExtra("rapor"));
            if (ply.length() > 120L * 1024 * 1024) { call.reject("Tarama dosyası çok büyük", "BUYUK"); return; }
            JSObject o = new JSObject();
            o.put("ply", Base64.encodeToString(oku(ply), Base64.NO_WRAP));
            o.put("rapor", new String(oku(rapor), StandardCharsets.UTF_8));
            o.put("klasor", ply.getParent());
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Tarama dosyası okunamadı: " + e.getMessage(), "OKUMA");
        }
    }

    private static byte[] oku(File f) throws java.io.IOException {
        byte[] b = new byte[(int) f.length()];
        try (FileInputStream in = new FileInputStream(f)) {
            int o = 0;
            while (o < b.length) { int n = in.read(b, o, b.length - o); if (n < 0) break; o += n; }
        }
        return b;
    }
}
