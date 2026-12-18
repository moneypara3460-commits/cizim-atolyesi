package com.cizimatolyesi.app;

// LUMEN SCAN v0 — aktif optik veri toplama (1. aşama).
// Tek kesintisiz CameraX akışı. Işık (LED torch) uygulamanın: IsikMotoru (mobil/yerel/tarama) her kare için karar verir.
// Ölçüm üçlüsü: kapalı → açık → kapalı. Geçiş kareleri atılır; ışığın gerçekten yandığı kamera bilgisinden (FLASH_STATE)
// ve parlaklıktan doğrulanır; iki kapalı kare farklıysa (hareket) ölçüm atılır. Işık kapalıyken "geometri" kareleri de
// seçilir. Pozlama ve beyaz dengesi başta kilitlenir (karşılaştırılabilir parlaklık). Her karenin zaman damgası, flaş
// durumu, pozlama süresi, ISO, odak uzaklığı, kamera bakış yönü (dönme sensörü) kaydedilir.
// Güvenlik: ışık en çok sürenin %30'u açık, ölçümler arası ≥1,2 sn, ısı/pil sınırında durur, kullanıcı kapatabilir.
// Çıktı: ZIP (kareler + kareler.json + bilgi.json). Optik analiz (fark / yansıma / güvenilirlik haritası) telefonda
// değil; deneme aşamasında paket işlenir (tools/lumen/analiz.py).

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.YuvImage;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.CaptureResult;
import android.hardware.camera2.TotalCaptureResult;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.util.Size;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.camera2.interop.Camera2CameraControl;
import androidx.camera.camera2.interop.Camera2CameraInfo;
import androidx.camera.camera2.interop.Camera2Interop;
import androidx.camera.camera2.interop.CaptureRequestOptions;
import androidx.camera.camera2.interop.ExperimentalCamera2Interop;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.json.JSONArray;
import org.json.JSONObject;

@androidx.annotation.OptIn(markerClass = ExperimentalCamera2Interop.class)
public class LumenTaramaActivity extends AppCompatActivity implements SensorEventListener {
    private static final int TG = 64, TY = 48;   // küçük resim

    private PreviewView onizleme;
    private TextView durumYazi;
    private ImageView farkResim;
    private Button isikBtn, bitirBtn;
    private Camera kamera;
    private final ExecutorService analizIs = Executors.newSingleThreadExecutor();
    private final ExecutorService diskIs = Executors.newSingleThreadExecutor();
    private final IsikMotoru motor = new IsikMotoru();
    private final Map<Long, double[]> meta = new ConcurrentHashMap<>();   // zaman → {flaş, pozlama ns, ISO, odak, AE durumu}
    private SensorManager sensor;
    private volatile double acisalHiz = 0;
    private final float[] ileri = {0, 0, -1};
    private float[] ileriOlcum = null, ileriGeometri = null;
    private volatile boolean kilitli = false, bitiyor = false, flasVar = false;
    private volatile String guvenlikNot = "";
    private long basMs = 0;
    private File klasor;
    private final JSONArray kareler = new JSONArray();
    private int kareNo = 0;
    private float[] refKucuk = null, acikKucuk = null;
    private double[] kilitDegerleri = null;
    private Integer gucMax = null;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout kok = new FrameLayout(this);
        onizleme = new PreviewView(this);
        onizleme.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        kok.addView(onizleme);
        LinearLayout ust = new LinearLayout(this);
        ust.setOrientation(LinearLayout.HORIZONTAL);
        ust.setBackgroundColor(0xB0000000);
        ust.setPadding(dp(12), dp(28), dp(12), dp(8));
        durumYazi = new TextView(this);
        durumYazi.setTextColor(Color.WHITE);
        durumYazi.setTextSize(13);
        ust.addView(durumYazi, new LinearLayout.LayoutParams(0, -2, 1));
        farkResim = new ImageView(this);
        farkResim.setScaleType(ImageView.ScaleType.FIT_CENTER);
        ust.addView(farkResim, new LinearLayout.LayoutParams(dp(96), dp(72)));
        kok.addView(ust, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        LinearLayout alt = new LinearLayout(this);
        alt.setBackgroundColor(0xB0000000);
        alt.setPadding(dp(8), dp(8), dp(8), dp(20));
        Button iptal = dugme("✕ İptal");
        iptal.setOnClickListener(v -> iptal("Tarama iptal edildi", "IPTAL"));
        isikBtn = dugme("💡 Işık: otomatik");
        isikBtn.setOnClickListener(v -> {
            motor.kullaniciIzni = !motor.kullaniciIzni;
            if (!motor.kullaniciIzni) synchronized (motor) { torch(motor.durdur(System.currentTimeMillis()).isik); }
            isikBtn.setText(motor.kullaniciIzni ? "💡 Işık: otomatik" : "⛔ Işık kapalı");
        });
        bitirBtn = dugme("✓ Bitir");
        bitirBtn.setOnClickListener(v -> bitir());
        alt.addView(iptal, agirlik());
        alt.addView(isikBtn, agirlik());
        alt.addView(bitirBtn, agirlik());
        kok.addView(alt, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(kok);

        klasor = new File(getCacheDir(), "lumen/" + new java.text.SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new java.util.Date()));
        new File(klasor, "kare").mkdirs();
        sensor = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        yaziDongusu();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.CAMERA}, 9);
        else kameraAc();
    }

    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }
    private Button dugme(String s) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(13); return b; }
    private LinearLayout.LayoutParams agirlik() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.setMargins(dp(3), 0, dp(3), 0); return p; }

    @Override
    public void onRequestPermissionsResult(int k, String[] p, int[] r) {
        super.onRequestPermissionsResult(k, p, r);
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) kameraAc(); else iptal("Kamera izni verilmedi", "IZIN");
    }

    @Override
    protected void onResume() {
        super.onResume();
        Sensor j = sensor.getDefaultSensor(Sensor.TYPE_GYROSCOPE), r = sensor.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        if (r == null) r = sensor.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (j != null) sensor.registerListener(this, j, SensorManager.SENSOR_DELAY_GAME);
        if (r != null) sensor.registerListener(this, r, SensorManager.SENSOR_DELAY_GAME);
    }
    @Override
    protected void onPause() {
        super.onPause();
        sensor.unregisterListener(this);
        synchronized (motor) { torch(motor.durdur(System.currentTimeMillis()).isik); }   // arka plana geçince ışık kesin kapanır
    }
    @Override
    protected void onDestroy() { torch(false); analizIs.shutdownNow(); diskIs.shutdown(); super.onDestroy(); }
    @Override
    public void onBackPressed() { iptal("Tarama iptal edildi", "IPTAL"); }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            acisalHiz = Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]);
        } else {
            float[] R = new float[9];
            SensorManager.getRotationMatrixFromVector(R, e.values);
            // arka kamera cihazın −Z yönüne bakar: dünya yönü = R · (0,0,−1)
            synchronized (ileri) { ileri[0] = -R[2]; ileri[1] = -R[5]; ileri[2] = -R[8]; }
        }
    }
    @Override
    public void onAccuracyChanged(Sensor s, int a) { }

    private void iptal(String m, String kod) {
        if (isFinishing()) return;
        torch(false);
        Intent d = new Intent(); d.putExtra("hata", m); d.putExtra("kod", kod);
        setResult(RESULT_CANCELED, d);
        finish();
    }

    private void torch(Boolean ac) {
        if (ac == null || kamera == null || !flasVar) return;
        kamera.getCameraControl().enableTorch(ac);
    }

    private void kameraAc() {
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
        f.addListener(() -> {
            try {
                ProcessCameraProvider p = f.get();
                ResolutionSelector analiz = new ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .setResolutionStrategy(new ResolutionStrategy(new Size(1280, 960), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
                    .build();
                Preview pv = new Preview.Builder().setResolutionSelector(new ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY).build()).build();
                pv.setSurfaceProvider(onizleme.getSurfaceProvider());
                ImageAnalysis.Builder ab = new ImageAnalysis.Builder()
                    .setResolutionSelector(analiz)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888);
                new Camera2Interop.Extender<>(ab).setSessionCaptureCallback(new CameraCaptureSession.CaptureCallback() {
                    @Override
                    public void onCaptureCompleted(CameraCaptureSession s, CaptureRequest r, TotalCaptureResult t) {
                        Long ts = t.get(CaptureResult.SENSOR_TIMESTAMP);
                        if (ts == null) return;
                        Integer fl = t.get(CaptureResult.FLASH_STATE), iso = t.get(CaptureResult.SENSOR_SENSITIVITY), ae = t.get(CaptureResult.CONTROL_AE_STATE);
                        Long poz = t.get(CaptureResult.SENSOR_EXPOSURE_TIME);
                        Float od = t.get(CaptureResult.LENS_FOCUS_DISTANCE);
                        int flas = fl == null ? -1 : (fl == CaptureResult.FLASH_STATE_FIRED ? 1 : 0);
                        meta.put(ts, new double[]{flas, poz == null ? -1 : poz, iso == null ? -1 : iso, od == null ? -1 : od, ae == null ? -1 : ae});
                        if (meta.size() > 120) { long esik = ts - 3_000_000_000L; meta.keySet().removeIf(x -> x < esik); }
                    }
                });
                ImageAnalysis an = ab.build();
                an.setAnalyzer(analizIs, this::analiz);
                p.unbindAll();
                kamera = p.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, pv, an);
                flasVar = kamera.getCameraInfo().hasFlashUnit();
                try {
                    Camera2CameraInfo ci = Camera2CameraInfo.from(kamera.getCameraInfo());
                    if (Build.VERSION.SDK_INT >= 35) gucMax = ci.getCameraCharacteristic(CameraCharacteristics.FLASH_INFO_STRENGTH_MAXIMUM_LEVEL);
                } catch (Throwable ignored) { }
                // pozlama + beyaz dengesi 1,5 sn oturduktan sonra kilitlenir: flaşlı / flaşsız kareler karşılaştırılabilir
                onizleme.postDelayed(() -> {
                    if (kamera == null) return;
                    Camera2CameraControl.from(kamera.getCameraControl()).setCaptureRequestOptions(new CaptureRequestOptions.Builder()
                        .setCaptureRequestOption(CaptureRequest.CONTROL_AE_LOCK, true)
                        .setCaptureRequestOption(CaptureRequest.CONTROL_AWB_LOCK, true)
                        .build());
                    onizleme.postDelayed(() -> { kilitli = true; basMs = System.currentTimeMillis(); }, 400);
                }, 1500);
            } catch (Exception e) {
                iptal("Kamera açılamadı: " + e.getMessage(), "KAMERA");
            }
        }, androidx.core.content.ContextCompat.getMainExecutor(this));
    }

    private double[] metaBul(long ts) {
        double[] m = meta.get(ts);
        if (m != null) return m;
        long en = Long.MAX_VALUE; double[] o = null;
        for (Map.Entry<Long, double[]> e : meta.entrySet()) { long d = Math.abs(e.getKey() - ts); if (d < en) { en = d; o = e.getValue(); } }
        return en < 2_000_000L ? o : null;
    }

    // ---------------- her kare ----------------
    private void analiz(ImageProxy ip) {
        try {
            if (!kilitli || bitiyor) return;
            ImageProxy.PlaneProxy yp = ip.getPlanes()[0];
            ByteBuffer y = yp.getBuffer();
            int W = ip.getWidth(), H = ip.getHeight(), rs = yp.getRowStride(), ps = yp.getPixelStride();
            // merkez (orta %50) parlaklık + doygunluk, küçük resim, netlik
            double top = 0; int n = 0, doy = 0;
            for (int j = H / 4; j < 3 * H / 4; j += 4) for (int i = W / 4; i < 3 * W / 4; i += 4) {
                int v = y.get(j * rs + i * ps) & 255; top += v; n++; if (v >= 250) doy++;
            }
            float[] kucuk = new float[TG * TY];
            for (int j = 0; j < TY; j++) for (int i = 0; i < TG; i++) kucuk[j * TG + i] = (y.get((j * H / TY) * rs + (i * W / TG) * ps) & 255);
            double lap = 0, lap2 = 0; int ln = 0;
            for (int j = 1; j < 119; j++) for (int i = 1; i < 159; i++) {
                int yy = j * H / 120, xx = i * W / 160, dx = W / 160, dy = H / 120;
                int c = y.get(yy * rs + xx * ps) & 255;
                int l = (y.get(yy * rs + (xx - dx) * ps) & 255) + (y.get(yy * rs + (xx + dx) * ps) & 255) + (y.get((yy - dy) * rs + xx * ps) & 255) + (y.get((yy + dy) * rs + xx * ps) & 255) - 4 * c;
                lap += l; lap2 += (double) l * l; ln++;
            }
            long ts = ip.getImageInfo().getTimestamp();
            double[] m = metaBul(ts);
            IsikMotoru.Kare k = new IsikMotoru.Kare();
            k.zamanMs = System.currentTimeMillis();
            k.flas = m == null ? -1 : (int) m[0];
            k.parlaklik = top / Math.max(1, n);
            k.doygun = (double) doy / Math.max(1, n);
            k.netlik = lap2 / ln - (lap / ln) * (lap / ln);
            k.acisalHiz = acisalHiz;
            float[] f; synchronized (ileri) { f = ileri.clone(); }
            double az = Math.toDegrees(Math.atan2(f[0], f[1])), eg = Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, -f[2]))));
            k.yon = IsikMotoru.yonDilimi(az, eg);
            k.donusSonOlcum = ileriOlcum == null ? 180 : aci(f, ileriOlcum);
            k.donusSonGeometri = ileriGeometri == null ? 180 : aci(f, ileriGeometri);
            k.hareketFarki = refKucuk == null ? 0 : fark(kucuk, refKucuk);
            motor.guvenlikUygun = guvenlikNot.isEmpty();
            IsikMotoru.Karar c;
            synchronized (motor) { c = motor.kare(k); }
            torch(c.isik);
            if (c.rol != IsikMotoru.Rol.YOK) {
                if (c.rol == IsikMotoru.Rol.KAPALI_ONCE) refKucuk = kucuk;
                if (c.rol == IsikMotoru.Rol.ACIK) acikKucuk = kucuk;
                if (c.rol == IsikMotoru.Rol.GEOMETRI) ileriGeometri = f;
                kaydet(ip, c.rol, k, m, f, az, eg, ts);
            }
            if (c.olcumTamam) { ileriOlcum = f; farkGoster(refKucuk, acikKucuk, kucuk); }
            if (c.ret != null) { refKucuk = null; acikKucuk = null; }
        } catch (Throwable ignored) {
            // tek karelik hata taramayı durdurmaz
        } finally { ip.close(); }
    }

    private static double aci(float[] a, float[] b) {
        double d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        return Math.toDegrees(Math.acos(Math.max(-1, Math.min(1, d))));
    }
    private static double fark(float[] a, float[] b) { double s = 0; for (int i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length / 255.0; }

    private void kaydet(ImageProxy ip, IsikMotoru.Rol rol, IsikMotoru.Kare k, double[] m, float[] f, double az, double eg, long ts) {
        final byte[] nv21 = nv21(ip);
        final int W = ip.getWidth(), H = ip.getHeight(), rot = ip.getImageInfo().getRotationDegrees();
        final String ad = String.format(Locale.ROOT, "kare/%05d_%s.jpg", kareNo++, rol.name().toLowerCase(Locale.ROOT));
        try {
            JSONObject j = new JSONObject();
            j.put("dosya", ad); j.put("rol", rol.name()); j.put("olcum", motor.olcumSayisi);
            j.put("zaman_ns", ts); j.put("flas_durumu", m == null ? JSONObject.NULL : (int) m[0]);
            j.put("pozlama_ns", m == null ? JSONObject.NULL : m[1]); j.put("iso", m == null ? JSONObject.NULL : m[2]);
            j.put("odak_diopter", m == null ? JSONObject.NULL : m[3]); j.put("ae_durumu", m == null ? JSONObject.NULL : m[4]);
            j.put("parlaklik", k.parlaklik); j.put("doygun", k.doygun); j.put("netlik", k.netlik); j.put("acisal_hiz", k.acisalHiz);
            j.put("bakis", new JSONArray(new double[]{f[0], f[1], f[2]})); j.put("azimut", az); j.put("egim", eg); j.put("yon", k.yon);
            j.put("dondurme", rot); j.put("genislik", W); j.put("yukseklik", H);
            if (rol == IsikMotoru.Rol.ACIK && kilitDegerleri == null && m != null) kilitDegerleri = m.clone();
            synchronized (kareler) { kareler.put(j); }
        } catch (Exception ignored) { }
        diskIs.execute(() -> {
            try (FileOutputStream o = new FileOutputStream(new File(klasor, ad))) {
                new YuvImage(nv21, ImageFormat.NV21, W, H, null).compressToJpeg(new Rect(0, 0, W, H), 92, o);
            } catch (Exception ignored) { }
        });
    }

    private static byte[] nv21(ImageProxy im) {
        int w = im.getWidth(), h = im.getHeight();
        byte[] o = new byte[w * h * 3 / 2];
        ImageProxy.PlaneProxy yp = im.getPlanes()[0], up = im.getPlanes()[1], vp = im.getPlanes()[2];
        ByteBuffer yb = yp.getBuffer(), ub = up.getBuffer(), vb = vp.getBuffer();
        int ys = yp.getRowStride(), yps = yp.getPixelStride(), p = 0;
        for (int r = 0; r < h; r++) for (int c = 0; c < w; c++) o[p++] = yb.get(r * ys + c * yps);
        int us = up.getRowStride(), ups = up.getPixelStride(), vs = vp.getRowStride(), vps = vp.getPixelStride();
        for (int r = 0; r < h / 2; r++) for (int c = 0; c < w / 2; c++) { o[p++] = vb.get(r * vs + c * vps); o[p++] = ub.get(r * us + c * ups); }
        return o;
    }

    // son ölçümün optik fark haritası (küçük resim): açık − (kapalı önce + kapalı sonra)/2; kırmızı = ışık etkisi yüksek
    private void farkGoster(float[] a, float[] on, float[] b) {
        if (a == null || on == null || b == null) return;
        int[] px = new int[TG * TY]; float en = 1;
        float[] d = new float[TG * TY];
        for (int i = 0; i < d.length; i++) { d[i] = Math.max(0, on[i] - (a[i] + b[i]) / 2); en = Math.max(en, d[i]); }
        for (int i = 0; i < d.length; i++) {
            float v = d[i] / en; int r = (int) (255 * Math.min(1, 2 * v)), g = (int) (255 * Math.max(0, 2 * v - 1)), bl = (int) (80 * (1 - v));
            px[i] = on[i] >= 250 ? 0xFFFFFFFF : Color.rgb(r, g, bl);   // beyaz: doygun (güvenilmez)
        }
        Bitmap bm = Bitmap.createBitmap(px, TG, TY, Bitmap.Config.ARGB_8888);
        runOnUiThread(() -> farkResim.setImageBitmap(bm));
    }

    // ---------------- durum + güvenlik ----------------
    private void yaziDongusu() {
        durumYazi.postDelayed(new Runnable() {
            int say = 0;
            @Override public void run() {
                if (isFinishing()) return;
                if (say++ % 10 == 0) guvenlikDenetle();
                StringBuilder s = new StringBuilder("LUMEN SCAN v0 (deneysel)\n");
                if (!flasVar && kamera != null) s.append("⚠ Bu kamerada flaş yok: yalnız geometri kareleri toplanır.\n");
                if (!kilitli) s.append("Pozlama ayarlanıyor…");
                else {
                    s.append(String.format(Locale.ROOT, "Işıklı ölçüm: %d · reddedilen: %d · kare: %d\n", motor.olcumSayisi, motor.retSayisi, kareNo));
                    int yon = 0; for (int i = 0; i < IsikMotoru.YON_SAYISI; i++) if (motor.yonOlcumlu(i)) yon++;
                    s.append(String.format(Locale.ROOT, "Ölçülen yön: %d/36 · ışık açık oranı %%%.0f\n", yon, 100 * motor.doluluk(System.currentTimeMillis())));
                    s.append(motor.durum() == IsikMotoru.Durum.BOSTA ? (acisalHiz > IsikMotoru.SABIT_HIZ ? "Biraz yavaşla: ölçüm için telefon kısa süre sabit durmalı." : "Parçanın çevresinde yavaşça gezdir.") : "Ölçülüyor: sabit tut…");
                    if (!motor.retSebep.isEmpty()) s.append("\nRet: ").append(motor.retSebep);
                }
                if (!guvenlikNot.isEmpty()) s.append("\n⚠ ").append(guvenlikNot);
                durumYazi.setText(s.toString());
                durumYazi.postDelayed(this, 300);
            }
        }, 300);
    }

    private void guvenlikDenetle() {
        String not = "";
        Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b != null) {
            int sic = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0), sev = b.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), ol = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            if (sic >= 420) not = String.format(Locale.ROOT, "Telefon ısındı (%.0f °C): ışık durdu.", sic / 10.0);
            else if (ol > 0 && sev * 100 / ol < 15) not = "Pil %15'in altında: ışık durdu.";
        }
        if (not.isEmpty() && Build.VERSION.SDK_INT >= 29) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && pm.getCurrentThermalStatus() >= PowerManager.THERMAL_STATUS_MODERATE) not = "Telefonun ısı uyarısı: ışık durdu.";
        }
        if (!not.isEmpty() && guvenlikNot.isEmpty()) synchronized (motor) { torch(motor.durdur(System.currentTimeMillis()).isik); }
        guvenlikNot = not;
    }

    // ---------------- bitir ----------------
    private void bitir() {
        if (bitiyor) return;
        bitiyor = true;
        torch(false);
        bitirBtn.setEnabled(false); isikBtn.setEnabled(false);
        durumYazi.setText("Paketleniyor…");
        diskIs.execute(() -> {
            try {
                JSONObject b = new JSONObject();
                b.put("sozlesme", "lumen-scan/1");
                b.put("cihaz", Build.MANUFACTURER + " " + Build.MODEL);
                b.put("android", Build.VERSION.SDK_INT);
                b.put("flas_var", flasVar);
                b.put("isik_guc_kademesi_en_cok", gucMax == null ? JSONObject.NULL : gucMax);
                b.put("pozlama_kilidi", true);
                if (kilitDegerleri != null) { b.put("kilit_pozlama_ns", kilitDegerleri[1]); b.put("kilit_iso", kilitDegerleri[2]); }
                b.put("olcum", motor.olcumSayisi);
                b.put("ret", motor.retSayisi);
                b.put("ret_sebep", new JSONObject(motor.retSebep));
                b.put("kare", kareNo);
                b.put("sure_sn", (System.currentTimeMillis() - basMs) / 1000.0);
                b.put("isik_acik_orani", motor.doluluk(System.currentTimeMillis()));
                b.put("uyari", new JSONArray(new String[]{
                    "JPEG kameranın tonlamasıyla üretildi: değerler doğrusal ışık değil (analizde yaklaşık sRGB ters dönüşüm).",
                    "Kamera konumu yalnız dönme sensöründen (bakış yönü); 6 serbestlik dereceli konum fotoğraflardan çözülmeli.",
                    "Flaş kameraya çok yakın: tek ölçümden yüzey normali zayıf koşullu; farklı açıların birleşimi gerekir."}));
                synchronized (kareler) { b.put("kareler", kareler); }
                try (FileOutputStream o = new FileOutputStream(new File(klasor, "bilgi.json"))) { o.write(b.toString(2).getBytes(StandardCharsets.UTF_8)); }
                File zip = new File(getCacheDir(), "lumen-" + klasor.getName() + ".zip");
                try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(zip))) { ekle(z, klasor, ""); }
                sil(klasor);
                Intent d = new Intent();
                d.putExtra("zip", zip.getAbsolutePath());
                d.putExtra("adet", kareNo);
                d.putExtra("boyut", zip.length());
                d.putExtra("ozet", String.format(Locale.ROOT, "%d ışıklı ölçüm (kapalı → açık → kapalı), %d reddedilen, %d kare", motor.olcumSayisi, motor.retSayisi, kareNo));
                runOnUiThread(() -> { setResult(RESULT_OK, d); finish(); });
            } catch (Exception e) {
                runOnUiThread(() -> iptal("Paketlenemedi: " + e.getMessage(), "KAYIT"));
            }
        });
    }
    private static void ekle(ZipOutputStream z, File d, String on) throws Exception {
        File[] c = d.listFiles();
        if (c == null) return;
        byte[] buf = new byte[1 << 16];
        for (File f : c) {
            if (f.isDirectory()) { ekle(z, f, on + f.getName() + "/"); continue; }
            z.putNextEntry(new ZipEntry(on + f.getName()));
            try (FileInputStream in = new FileInputStream(f)) { int n; while ((n = in.read(buf)) > 0) z.write(buf, 0, n); }
            z.closeEntry();
        }
    }
    private static void sil(File f) { File[] c = f.listFiles(); if (c != null) for (File x : c) sil(x); f.delete(); }
}
