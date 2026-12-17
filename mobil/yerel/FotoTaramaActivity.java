package com.cizimatolyesi.app;

// Parça tarama (fotoğraf): hassas model için fotogrametri çekimi. Usta ekranda parçaya dokunur; ML Kit nesne ayırma
// (telefonda, internetsiz) her ~0,4 sn'de görüntüdeki nesneleri ayırır, dokunulan parça izlenir (yanındaki anahtar,
// tornavida, masa dışarıda kalır). Parça netse ve görünüşü yeterince değiştiyse (telefon döndü ya da parça çevrildi)
// tam çözünürlüklü fotoğraf kendiliğinden çekilir; o anki parça maskesi de yanına kaydedilir.
// Bitir: fotoğraflar + maskeler + bilgi.json tek ZIP olur (önbellek klasöründe); eklenti yolunu web'e döndürür.
// Hesap (fotogrametri) telefonda yapılmaz: deneme aşamasında ZIP paylaşılır, işlenip hassasiyet ölçülür.

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Size;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.segmentation.subject.Subject;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentationResult;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenter;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.FloatBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.json.JSONArray;
import org.json.JSONObject;

public class FotoTaramaActivity extends AppCompatActivity implements SensorEventListener {
    private static final int EN_COK = 120, HEDEF = 60;
    private static final long SEGMENT_ARALIK_MS = 400, EN_AZ_CEKIM_ARALIK_MS = 700;

    private PreviewView onizleme;
    private Katman katman;
    private TextView durum;
    private Button baslatBtn, bitirBtn;
    private ImageCapture cekim;
    private SubjectSegmenter ayirici;
    private final ExecutorService analizIs = Executors.newSingleThreadExecutor();
    private final ExecutorService kayitIs = Executors.newSingleThreadExecutor();
    private final AtomicBoolean ayiriyor = new AtomicBoolean(false), cekiyor = new AtomicBoolean(false);
    private SensorManager sensor;

    // durum (analiz iş parçacığı yazar, arayüz okur)
    private volatile boolean calisiyor = false;
    private volatile float dokX = -1, dokY = -1;           // görüntü (dik) koordinatında son dokunuş
    private volatile boolean[] secili = null;              // seçili parçanın maskesi (dik analiz görüntüsü boyutunda)
    private volatile int mg = 0, my = 0;                   // maske boyutu
    private volatile float netlik = 0, enIyiNetlik = 0;
    private volatile String not = "";
    private long sonSegment = 0, sonCekim = 0;
    private float[] sonKucuk = null;                       // son çekimdeki parça küçük resmi (24×24 gri)
    private volatile float donus = 0;                      // son çekimden beri jiroskop dönüşü (derece)
    private long jiroZaman = 0;
    private int sayi = 0, bulanikRed = 0;
    private File klasor;
    private final JSONArray kareler = new JSONArray();
    private long basZaman = 0;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout kok = new FrameLayout(this);
        onizleme = new PreviewView(this);
        onizleme.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        kok.addView(onizleme);
        katman = new Katman(this);
        kok.addView(katman);
        katman.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_UP) {
                float[] g = katman.gorunumdenGoruntuye(e.getX(), e.getY());
                if (g != null) { dokX = g[0]; dokY = g[1]; secili = null; not = "Parça aranıyor…"; }
                v.performClick();
            }
            return true;
        });

        LinearLayout ust = new LinearLayout(this);
        ust.setOrientation(LinearLayout.VERTICAL);
        ust.setBackgroundColor(0xB0000000);
        ust.setPadding(dp(12), dp(28), dp(12), dp(8));
        durum = new TextView(this);
        durum.setTextColor(Color.WHITE);
        durum.setTextSize(15);
        ust.addView(durum);
        kok.addView(ust, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        LinearLayout alt = new LinearLayout(this);
        alt.setBackgroundColor(0xB0000000);
        alt.setPadding(dp(8), dp(8), dp(8), dp(20));
        Button iptal = dugme("✕ İptal");
        iptal.setOnClickListener(v -> iptal("Tarama iptal edildi", "IPTAL"));
        baslatBtn = dugme("▶ Çekime başla");
        baslatBtn.setEnabled(false);
        baslatBtn.setOnClickListener(v -> {
            calisiyor = !calisiyor;
            baslatBtn.setText(calisiyor ? "⏸ Duraklat" : "▶ Devam");
            if (calisiyor && basZaman == 0) basZaman = System.currentTimeMillis();
        });
        bitirBtn = dugme("✓ Bitir");
        bitirBtn.setEnabled(false);
        bitirBtn.setOnClickListener(v -> bitir());
        alt.addView(iptal, agirlik());
        alt.addView(baslatBtn, agirlik());
        alt.addView(bitirBtn, agirlik());
        kok.addView(alt, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(kok);

        klasor = new File(getCacheDir(), "parca-tarama/" + new java.text.SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new java.util.Date()));
        new File(klasor, "foto").mkdirs();
        new File(klasor, "maske").mkdirs();

        ayirici = SubjectSegmentation.getClient(new SubjectSegmenterOptions.Builder()
            .enableMultipleSubjects(new SubjectSegmenterOptions.SubjectResultOptions.Builder().enableConfidenceMask().build())
            .build());
        sensor = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        yaziDongusu();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.CAMERA}, 8);
        else kameraAc();
    }

    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }
    private Button dugme(String s) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(13); return b; }
    private LinearLayout.LayoutParams agirlik() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.setMargins(dp(3), 0, dp(3), 0); return p; }

    @Override
    public void onRequestPermissionsResult(int k, String[] p, int[] r) {
        super.onRequestPermissionsResult(k, p, r);
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) kameraAc();
        else iptal("Kamera izni verilmedi", "IZIN");
    }

    @Override
    protected void onResume() {
        super.onResume();
        Sensor j = sensor.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (j != null) sensor.registerListener(this, j, SensorManager.SENSOR_DELAY_GAME);
    }
    @Override
    protected void onPause() { super.onPause(); sensor.unregisterListener(this); }
    @Override
    protected void onDestroy() { analizIs.shutdownNow(); kayitIs.shutdown(); if (ayirici != null) ayirici.close(); super.onDestroy(); }
    @Override
    public void onBackPressed() { iptal("Tarama iptal edildi", "IPTAL"); }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (jiroZaman != 0) {
            float dt = (e.timestamp - jiroZaman) / 1e9f;
            float w = (float) Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]);
            if (dt > 0 && dt < 0.2f) donus += (float) Math.toDegrees(w * dt);
        }
        jiroZaman = e.timestamp;
    }
    @Override
    public void onAccuracyChanged(Sensor s, int a) { }

    private void iptal(String m, String kod) {
        if (isFinishing()) return;
        Intent d = new Intent(); d.putExtra("hata", m); d.putExtra("kod", kod);
        setResult(RESULT_CANCELED, d);
        finish();
    }

    private void kameraAc() {
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
        f.addListener(() -> {
            try {
                ProcessCameraProvider p = f.get();
                ResolutionSelector analizCoz = new ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .setResolutionStrategy(new ResolutionStrategy(new Size(960, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
                    .build();
                ResolutionSelector enYuksek = new ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .setResolutionStrategy(ResolutionStrategy.HIGHEST_AVAILABLE_STRATEGY)
                    .build();
                Preview pv = new Preview.Builder().setResolutionSelector(new ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY).build()).build();
                pv.setSurfaceProvider(onizleme.getSurfaceProvider());
                cekim = new ImageCapture.Builder()
                    .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY)
                    .setFlashMode(ImageCapture.FLASH_MODE_OFF)
                    .setResolutionSelector(enYuksek)
                    .build();
                ImageAnalysis an = new ImageAnalysis.Builder()
                    .setResolutionSelector(analizCoz)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .build();
                an.setAnalyzer(analizIs, this::analiz);
                p.unbindAll();
                p.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, pv, cekim, an);
                not = "";
            } catch (Exception e) {
                iptal("Kamera açılamadı: " + e.getMessage(), "KAMERA");
            }
        }, androidx.core.content.ContextCompat.getMainExecutor(this));
    }

    // ---------------- analiz: nesne ayırma, izleme, netlik, otomatik çekim ----------------
    private void analiz(ImageProxy ip) {
        long s = System.currentTimeMillis();
        if (s - sonSegment < SEGMENT_ARALIK_MS || !ayiriyor.compareAndSet(false, true)) { ip.close(); return; }
        sonSegment = s;
        final Bitmap dik;
        try {
            Bitmap ham = ip.toBitmap();
            int rot = ip.getImageInfo().getRotationDegrees();
            if (rot != 0) {
                Matrix m = new Matrix(); m.postRotate(rot);
                dik = Bitmap.createBitmap(ham, 0, 0, ham.getWidth(), ham.getHeight(), m, true);
            } else dik = ham;
        } catch (Throwable t) { ayiriyor.set(false); ip.close(); return; }
        ip.close();
        ayirici.process(InputImage.fromBitmap(dik, 0))
            .addOnSuccessListener(analizIs, r -> { try { sonuc(dik, r); } finally { ayiriyor.set(false); } })
            .addOnFailureListener(analizIs, e -> { not = "Nesne ayırma hazırlanıyor (ilk açılışta model iner)…"; ayiriyor.set(false); });
    }

    private void sonuc(Bitmap dik, SubjectSegmentationResult r) {
        int W = dik.getWidth(), H = dik.getHeight();
        List<Subject> ss = r.getSubjects();
        boolean[] eski = secili;
        boolean[] enIyi = null; float enSkor = 0;
        float tx = dokX, ty = dokY;
        for (Subject sb : ss) {
            boolean[] m = maske(sb, W, H);
            float skor;
            if (tx >= 0) skor = icinde(m, W, H, tx, ty) ? 1 : 0;            // dokunulan parça
            else if (eski != null && eski.length == m.length) skor = iou(eski, m);   // izleme
            else skor = 0;
            if (skor > enSkor) { enSkor = skor; enIyi = m; }
        }
        if (tx >= 0) { dokX = dokY = -1; if (enIyi == null) not = "Dokunulan yerde ayrı bir parça bulunamadı: parçanın tam üstüne dokun"; }
        if (enIyi == null || (tx < 0 && enSkor < 0.3f)) {
            if (eski != null) not = "Parça kayboldu: parçayı ekranda tut ya da yeniden üstüne dokun";
            secili = null; katman.ayarla(null, W, H); return;
        }
        secili = enIyi; mg = W; my = H;
        katman.ayarla(enIyi, W, H);
        int[] k = kutu(enIyi, W, H);
        netlik = netlikOlc(dik, enIyi, k);
        enIyiNetlik = Math.max(enIyiNetlik * 0.995f, netlik);
        runOnUiThread(() -> baslatBtn.setEnabled(true));
        if (!calisiyor || cekiyor.get() || sayi >= EN_COK) { not = ""; return; }
        long s = System.currentTimeMillis();
        if (s - sonCekim < EN_AZ_CEKIM_ARALIK_MS) return;
        if (netlik < 0.55f * enIyiNetlik) { bulanikRed++; not = "Bulanık: telefonu sabit tut, yavaş hareket et"; return; }
        float[] kucuk = kucukResim(dik, enIyi, k);
        float fark = sonKucuk == null ? 1 : fark(kucuk, sonKucuk);
        if (sonKucuk != null && fark < 0.07f && donus < 7f) { not = "Parçanın çevresinde dön ya da parçayı biraz çevir"; return; }
        not = "";
        cek(enIyi, W, H, k, kucuk, fark);
    }

    private static boolean[] maske(Subject sb, int W, int H) {
        boolean[] m = new boolean[W * H];
        FloatBuffer f = sb.getConfidenceMask();
        if (f == null) return m;
        int x0 = sb.getStartX(), y0 = sb.getStartY(), w = sb.getWidth(), h = sb.getHeight();
        for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
            int x = x0 + i, y = y0 + j;
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            if (f.get(j * w + i) >= 0.5f) m[y * W + x] = true;
        }
        return m;
    }
    private static boolean icinde(boolean[] m, int W, int H, float x, float y) {
        int cx = Math.round(x), cy = Math.round(y);
        for (int j = -6; j <= 6; j++) for (int i = -6; i <= 6; i++) {
            int a = cx + i, b = cy + j;
            if (a >= 0 && b >= 0 && a < W && b < H && m[b * W + a]) return true;
        }
        return false;
    }
    private static float iou(boolean[] a, boolean[] b) {
        int k = 0, u = 0;
        for (int i = 0; i < a.length; i += 2) { if (a[i] && b[i]) k++; if (a[i] || b[i]) u++; }
        return u == 0 ? 0 : (float) k / u;
    }
    private static int[] kutu(boolean[] m, int W, int H) {
        int x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        return new int[]{x0, y0, Math.max(x0, x1), Math.max(y0, y1)};
    }
    private static int gri(int c) { return (((c >> 16) & 255) * 77 + ((c >> 8) & 255) * 150 + (c & 255) * 29) >> 8; }

    // Laplace varyansı (parça maskesi içinde): netlik ölçüsü
    private static float netlikOlc(Bitmap b, boolean[] m, int[] k) {
        int W = b.getWidth();
        int w = k[2] - k[0] + 1, h = k[3] - k[1] + 1;
        if (w < 8 || h < 8) return 0;
        int[] px = new int[w * h];
        b.getPixels(px, 0, w, k[0], k[1], w, h);
        double s = 0, s2 = 0; int n = 0;
        for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
            if (!m[(k[1] + y) * W + k[0] + x]) continue;
            int l = gri(px[y * w + x - 1]) + gri(px[y * w + x + 1]) + gri(px[(y - 1) * w + x]) + gri(px[(y + 1) * w + x]) - 4 * gri(px[y * w + x]);
            s += l; s2 += (double) l * l; n++;
        }
        if (n < 50) return 0;
        double ort = s / n;
        return (float) (s2 / n - ort * ort);
    }
    // parça çevresindeki kutunun 24×24 gri küçük resmi (0..1, ortalaması çıkarılmış): görünüş değişimi için
    private static float[] kucukResim(Bitmap b, boolean[] m, int[] k) {
        float[] o = new float[24 * 24];
        int w = k[2] - k[0] + 1, h = k[3] - k[1] + 1;
        float ort = 0;
        for (int j = 0; j < 24; j++) for (int i = 0; i < 24; i++) {
            int x = k[0] + (int) ((i + 0.5f) * w / 24), y = k[1] + (int) ((j + 0.5f) * h / 24);
            float v = gri(b.getPixel(Math.min(x, b.getWidth() - 1), Math.min(y, b.getHeight() - 1))) / 255f;
            o[j * 24 + i] = v; ort += v;
        }
        ort /= o.length;
        for (int i = 0; i < o.length; i++) o[i] -= ort;
        return o;
    }
    private static float fark(float[] a, float[] b) { float s = 0; for (int i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }

    private void cek(boolean[] m, int W, int H, int[] k, float[] kucuk, float fark) {
        if (!cekiyor.compareAndSet(false, true)) return;
        final int no = sayi;
        final String ad = String.format(Locale.ROOT, "k%03d", no);
        final File foto = new File(klasor, "foto/" + ad + ".jpg");
        final float don = donus, net = netlik;
        sonCekim = System.currentTimeMillis();
        ImageCapture.OutputFileOptions o = new ImageCapture.OutputFileOptions.Builder(foto).build();
        cekim.takePicture(o, kayitIs, new ImageCapture.OnImageSavedCallback() {
            @Override
            public void onImageSaved(ImageCapture.OutputFileResults r) {
                try {
                    maskeYaz(m, W, H, new File(klasor, "maske/" + ad + ".png"));
                    JSONObject j = new JSONObject();
                    j.put("foto", "foto/" + ad + ".jpg");
                    j.put("maske", "maske/" + ad + ".png");
                    j.put("zaman_ms", System.currentTimeMillis() - basZaman);
                    j.put("netlik", net);
                    j.put("donus_derece", don);
                    j.put("gorunus_farki", fark);
                    JSONArray kb = new JSONArray(); for (int v : k) kb.put(v); j.put("maske_kutu", kb);
                    synchronized (kareler) { kareler.put(j); }
                    sonKucuk = kucuk; donus = 0; sayi++;
                    runOnUiThread(() -> bitirBtn.setEnabled(sayi >= 8));
                } catch (Exception e) {
                    not = "Kayıt hatası: " + e.getMessage();
                } finally { cekiyor.set(false); }
            }
            @Override
            public void onError(ImageCaptureException e) { not = "Fotoğraf çekilemedi: " + e.getMessage(); cekiyor.set(false); }
        });
    }

    // Maske PNG (dik analiz görüntüsü boyutu): beyaz = parça. 2 % genişletilir (çekim gecikmesine pay).
    private static void maskeYaz(boolean[] m, int W, int H, File f) throws Exception {
        int r = Math.max(2, Math.round(Math.max(W, H) * 0.02f));
        boolean[] g = new boolean[W * H];
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
            if (!m[y * W + x]) continue;
            boolean kenar = (x == 0 || !m[y * W + x - 1]) || (x == W - 1 || !m[y * W + x + 1]) || (y == 0 || !m[(y - 1) * W + x]) || (y == H - 1 || !m[(y + 1) * W + x]);
            if (!kenar) { g[y * W + x] = true; continue; }
            for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) {
                int a = x + i, b = y + j;
                if (a >= 0 && b >= 0 && a < W && b < H && i * i + j * j <= r * r) g[b * W + a] = true;
            }
        }
        int[] px = new int[W * H];
        for (int i = 0; i < px.length; i++) px[i] = g[i] ? 0xFFFFFFFF : 0xFF000000;
        Bitmap b = Bitmap.createBitmap(px, W, H, Bitmap.Config.ARGB_8888);
        try (FileOutputStream o = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }

    private void yaziDongusu() {
        durum.postDelayed(new Runnable() {
            @Override public void run() {
                if (isFinishing()) return;
                StringBuilder s = new StringBuilder();
                if (secili == null) s.append("Parçayı ekrana al ve ÜSTÜNE DOKUN. Yalnız o parça izlenir (yeşil); yanındaki aletler alınmaz.");
                else if (!calisiyor) s.append(sayi == 0 ? "Parça seçildi (yeşil). Başlamak için ▶'ye bas." : "Duraklatıldı.");
                else s.append(String.format(Locale.ROOT, "Fotoğraf %d / hedef %d. Parçanın çevresinde yavaşça dön, üstten de çek. Parça elindeyse yavaşça çevir.", sayi, HEDEF));
                if (secili != null) s.append(String.format(Locale.ROOT, "\nNetlik: %s", netlik >= 0.55f * enIyiNetlik ? "iyi" : "düşük"));
                if (!not.isEmpty()) s.append("\n").append(not);
                s.append("\nÖlçek için parçayı yazdırılmış kalibrasyon tahtasının üstüne koy (tahta kadrajda görünsün).");
                durum.setText(s.toString());
                durum.postDelayed(this, 300);
            }
        }, 300);
    }

    // ---------------- bitir: ZIP ----------------
    private void bitir() {
        calisiyor = false;
        bitirBtn.setEnabled(false); baslatBtn.setEnabled(false);
        durum.setText("Paketleniyor…");
        kayitIs.execute(() -> {
            try {
                JSONObject b = new JSONObject();
                b.put("sozlesme", "parca-tarama/1");
                b.put("cihaz", Build.MANUFACTURER + " " + Build.MODEL);
                b.put("android", Build.VERSION.SDK_INT);
                b.put("adet", sayi);
                b.put("bulanik_red", bulanikRed);
                float kare = getIntent().getFloatExtra("kareMm", 0f);
                if (kare > 0) {
                    JSONObject t = new JSONObject();
                    t.put("tur", "charuco"); t.put("kareX", 7); t.put("kareY", 5); t.put("sozluk", "DICT_4X4_50");
                    t.put("kare_mm", kare); t.put("isaret_mm", kare * 0.7);
                    b.put("olcek_tahtasi", t);
                }
                b.put("sure_sn", (System.currentTimeMillis() - basZaman) / 1000.0);
                b.put("maske_boyut", mg + "x" + my);
                b.put("maske_yontem", "ML Kit Subject Segmentation (telefonda), dokunulan parça; maske %2 genişletilmiş, dik görüntü yönünde");
                b.put("foto_yon", "JPEG EXIF yönlendirmesi geçerli (maske dik yöndedir)");
                synchronized (kareler) { b.put("kareler", kareler); }
                try (FileOutputStream o = new FileOutputStream(new File(klasor, "bilgi.json"))) { o.write(b.toString(2).getBytes(StandardCharsets.UTF_8)); }
                File zip = new File(getCacheDir(), "parca-tarama-" + klasor.getName() + ".zip");
                try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(zip))) {
                    ekle(z, klasor, "");
                }
                sil(klasor);
                Intent d = new Intent();
                d.putExtra("zip", zip.getAbsolutePath());
                d.putExtra("adet", sayi);
                d.putExtra("boyut", zip.length());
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
            ZipEntry e = new ZipEntry(on + f.getName());
            if (f.getName().endsWith(".jpg") || f.getName().endsWith(".png")) e.setMethod(ZipEntry.DEFLATED);
            z.putNextEntry(e);
            try (FileInputStream in = new FileInputStream(f)) { int n; while ((n = in.read(buf)) > 0) z.write(buf, 0, n); }
            z.closeEntry();
        }
    }
    private static void sil(File f) { File[] c = f.listFiles(); if (c != null) for (File x : c) sil(x); f.delete(); }

    // ---------------- seçili parça katmanı ----------------
    static final class Katman extends View {
        private Bitmap maske; private int w = 1, h = 1;
        private final Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        Katman(Context c) { super(c); }
        void ayarla(boolean[] m, int W, int H) {
            Bitmap b = null;
            if (m != null) {
                int[] px = new int[W * H];
                for (int i = 0; i < px.length; i++) px[i] = m[i] ? 0x6633DD66 : 0;
                b = Bitmap.createBitmap(px, W, H, Bitmap.Config.ARGB_8888);
            }
            final Bitmap bb = b;
            post(() -> { maske = bb; w = W; h = H; invalidate(); });
        }
        // önizleme FILL_CENTER: görüntü ekranı dolduracak kadar büyütülür, taşan kenarlar kırpılır
        float[] gorunumdenGoruntuye(float vx, float vy) {
            if (w <= 1) return null;
            float s = Math.max((float) getWidth() / w, (float) getHeight() / h);
            float ox = (getWidth() - w * s) / 2, oy = (getHeight() - h * s) / 2;
            return new float[]{(vx - ox) / s, (vy - oy) / s};
        }
        @Override
        protected void onDraw(Canvas c) {
            if (maske == null) return;
            float s = Math.max((float) getWidth() / w, (float) getHeight() / h);
            float ox = (getWidth() - w * s) / 2, oy = (getHeight() - h * s) / 2;
            c.save(); c.translate(ox, oy); c.scale(s, s);
            c.drawBitmap(maske, 0, 0, p);
            c.restore();
        }
    }
}
