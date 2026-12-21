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
        i.putExtra("fotoSiluet", Boolean.TRUE.equals(call.getBoolean("fotoSiluet", false)));
        startActivityForResult(call, i, "sonuc");
    }

    // Parça tarama (fotoğraf, fotogrametri çekimi): FotoTaramaActivity
    @PluginMethod
    public void fotoTara(PluginCall call) {
        Intent i = new Intent(getContext(), FotoTaramaActivity.class);
        Double kare = call.getDouble("kareMm");
        if (kare != null && kare > 0) i.putExtra("kareMm", kare.floatValue());
        startActivityForResult(call, i, "fotoSonuc");
    }

    // LUMEN SCAN v0: flaşlı / flaşsız ölçüm üçlülerini tek kesintisiz akışta toplayan deneysel ekran
    @PluginMethod
    public void lumenTara(PluginCall call) {
        startActivityForResult(call, new Intent(getContext(), LumenTaramaActivity.class), "fotoSonuc");
    }

    @ActivityCallback
    private void fotoSonuc(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Intent d = r.getData();
        if (r.getResultCode() != Activity.RESULT_OK || d == null) {
            String hata = d != null ? d.getStringExtra("hata") : null;
            String kod = d != null ? d.getStringExtra("kod") : null;
            call.reject(hata != null ? hata : "Tarama iptal edildi", kod != null ? kod : "IPTAL");
            return;
        }
        JSObject o = new JSObject();
        File z = new File(d.getStringExtra("zip"));
        o.put("zip", android.net.Uri.fromFile(z).toString());
        o.put("ad", z.getName());
        o.put("adet", d.getIntExtra("adet", 0));
        o.put("boyut", d.getLongExtra("boyut", 0));
        if (d.getStringExtra("ozet") != null) o.put("ozet", d.getStringExtra("ozet"));
        call.resolve(o);
    }

    // Mıknatıs testi: manyetometre (µT) belirtilen süre örneklenir; ortalama büyüklük ve bileşenler döner.
    // Çelik / demir sensörün yanında alanı belirgin değiştirir; alüminyum, pirinç, bakır, ahşap, plastik değiştirmez.
    @PluginMethod
    public void manyetik(PluginCall call) {
        final android.hardware.SensorManager sm = (android.hardware.SensorManager) getContext().getSystemService(android.content.Context.SENSOR_SERVICE);
        final android.hardware.Sensor s = sm == null ? null : sm.getDefaultSensor(android.hardware.Sensor.TYPE_MAGNETIC_FIELD);
        if (s == null) { call.reject("Bu telefonda manyetometre (pusula sensörü) yok", "SENSOR_YOK"); return; }
        final int sure = Math.max(300, Math.min(5000, call.getInt("sureMs", 1500)));
        final double[] t = new double[8];   // n, Σx, Σy, Σz, Σ|B|, Σ|B|², en çok |B|, tabandan en büyük fark
        final Double taban = call.getDouble("taban");
        final android.hardware.SensorEventListener l = new android.hardware.SensorEventListener() {
            @Override public void onSensorChanged(android.hardware.SensorEvent e) {
                double x = e.values[0], y = e.values[1], z = e.values[2], b = Math.sqrt(x * x + y * y + z * z);
                t[0]++; t[1] += x; t[2] += y; t[3] += z; t[4] += b; t[5] += b * b; t[6] = Math.max(t[6], b);
                if (taban != null) t[7] = Math.max(t[7], Math.abs(b - taban));
            }
            @Override public void onAccuracyChanged(android.hardware.Sensor x, int a) { }
        };
        sm.registerListener(l, s, android.hardware.SensorManager.SENSOR_DELAY_GAME);
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            sm.unregisterListener(l);
            if (t[0] < 3) { call.reject("Sensörden veri gelmedi", "VERI_YOK"); return; }
            double n = t[0], ort = t[4] / n;
            JSObject o = new JSObject();
            o.put("ornek", (int) n);
            o.put("x", t[1] / n); o.put("y", t[2] / n); o.put("z", t[3] / n);
            o.put("buyukluk", ort);
            o.put("sapma", Math.sqrt(Math.max(0, t[5] / n - ort * ort)));
            o.put("enCok", t[6]);
            if (taban != null) o.put("enBuyukFark", t[7]);
            call.resolve(o);
        }, sure);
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
