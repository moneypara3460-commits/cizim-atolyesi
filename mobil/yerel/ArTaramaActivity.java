package com.cizimatolyesi.app;

// Canlı 3B tarama ekranı (ARCore ham derinlik + TSDF füzyonu).
//  - Kamera görüntüsü arkada; nesneye dokununca tarama kutusu oraya konur (ARCore isabet testi, derinlik noktası).
//  - Her yeni ham derinlik karesi (16 bit mm + güven) ARCore kamera konumuyla TSDF hacmine kaynaştırılır (arka iş parçacığı).
//  - Ekranda kaynaşmış yüzeyin GERÇEK noktaları çizilir; renk o bölgenin kaç kez görüldüğünü (ağırlık) gösterir:
//    kırmızı az taranmış, sarı orta, yeşil yeterli. Üstteki şerit hangi yönlerden (36 dilim) tarandığını sayar.
//  - Kamera hareket ettikçe ana kareler (JPEG + konum + iç parametre) kaydedilir: ileride fotogrametri (COLMAP) için.
//  - Bitir: hacimden üçgen ağ (Surface Nets), PLY (mm) + rapor.json + kareler.json yazılır, sonuç eklentiye döner.
// Doğruluk iddiası yoktur: telefonun ham derinliği (ToF olmayan cihazlarda hareketten derinlik) cm düzeyinde gürültülü
// olabilir; rapor bunu açıkça yazar. Ölçü doğrulaması uygulamadaki ölçüm kontrolüyle yapılır.

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.YuvImage;
import android.media.Image;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Camera;
import com.google.ar.core.CameraIntrinsics;
import com.google.ar.core.Config;
import com.google.ar.core.Coordinates2d;
import com.google.ar.core.Frame;
import com.google.ar.core.HitResult;
import com.google.ar.core.Plane;
import com.google.ar.core.Pose;
import com.google.ar.core.Session;
import com.google.ar.core.TrackingFailureReason;
import com.google.ar.core.TrackingState;
import com.google.ar.core.exceptions.NotYetAvailableException;
import com.google.ar.core.exceptions.UnavailableDeviceNotCompatibleException;
import com.google.ar.core.exceptions.UnavailableUserDeclinedInstallationException;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import org.json.JSONArray;
import org.json.JSONObject;

public class ArTaramaActivity extends Activity implements GLSurfaceView.Renderer {
    private static final float MIN_GUVEN = 0.15f, EN_COK_DERINLIK = 1.5f;
    private boolean fotoSiluetIstendi;
    private TaramaProfil temelProfil;
    private volatile TaramaProfil anlikProfil;
    private volatile int termalDurum = 0;
    private volatile boolean bellekBaskisi = false;
    private long profilKontrol = 0;
    private volatile int bekletilenKare = 0;
    private long toplamMiB;
    private int cekirdek;
    private static final float[] KENARLAR = {0.10f, 0.15f, 0.20f, 0.30f, 0.50f, 0.80f};

    private GLSurfaceView gl;
    private TextView durumYazi, kapsamaYazi;
    private Button kutuBtn, bitirBtn, sifirlaBtn;
    private Session session;
    private boolean kurulumIstendi = false;
    private volatile int kenarSec = 3; // mevcut 30 cm varsayılanı korunur

    // GL
    private int arkaTex = -1, arkaProg, nokProg;
    private final float[] quadNdc = {-1, -1, 1, -1, -1, 1, 1, 1};
    private final float[] quadUv = new float[8];
    private FloatBuffer quadNdcB, quadUvB, nokB, kutuB;
    private int nokSayi = 0, ekranG = 1, ekranY = 1;
    private final float[] proj = new float[16], view = new float[16], mvp = new float[16];

    // tarama durumu (GL iş parçacığı yazar; füzyon iş parçacığı yalnız kendi kuyruğundaki işlerde hacme dokunur)
    private volatile TsdfHacim hacim;
    private volatile KapsamaHalkasi kapsama;
    private final ExecutorService fuzyon = Executors.newSingleThreadExecutor();
    private final ExecutorService diskIs = Executors.newSingleThreadExecutor();
    private final AtomicBoolean mesgul = new AtomicBoolean(false);
    private volatile float[] yeniNoktalar = null;     // x,y,z,w
    private volatile boolean bitiyor = false;
    private long sonDerinlikZaman = 0, sonNoktaCikar = 0, sonYazi = 0, basZaman = 0;
    private int kareToplam = 0, kareKaynasan = 0, kareAtlanan = 0, takipKaybi = 0, derinlikG = 0, derinlikY = 0;
    private boolean takipVardi = true;
    private volatile int sonNoktaSayisi = 0;
    private volatile float dokunX = -1, dokunY = -1;
    private String sonTakipNot = "";
    private volatile float masaY = Float.NaN;
    private volatile boolean masaVar = false;

    // ana kareler
    private File klasor, kareKlasor;
    private final JSONArray kareler = new JSONArray();
    private float[] sonAnaKarePoz = null;
    private long sonAnaKareZaman = 0;
    private int anaKareSayi = 0;
    private volatile int fotoKaliteRed = 0;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
        if (am != null) am.getMemoryInfo(mi);
        toplamMiB = mi.totalMem / (1024L * 1024L);
        cekirdek = Runtime.getRuntime().availableProcessors();
        temelProfil = TaramaProfil.sec(toplamMiB, cekirdek, am == null || am.isLowRamDevice(), android.os.Process.is64Bit());
        anlikProfil = temelProfil;
        profilGuncelle();
        fotoSiluetIstendi = getIntent().getBooleanExtra("fotoSiluet", false);
        float k = getIntent().getFloatExtra("kenar", 0.3f);
        for (int i = 0; i < KENARLAR.length; i++) if (Math.abs(KENARLAR[i] - k) < 0.01f) kenarSec = i;

        FrameLayout kok = new FrameLayout(this);
        gl = new GLSurfaceView(this);
        gl.setPreserveEGLContextOnPause(true);
        gl.setEGLContextClientVersion(2);
        gl.setEGLConfigChooser(8, 8, 8, 8, 16, 0);
        gl.setRenderer(this);
        gl.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
        gl.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_UP) { dokunX = e.getX(); dokunY = e.getY(); v.performClick(); }
            return true;
        });
        kok.addView(gl);

        LinearLayout ust = new LinearLayout(this);
        ust.setOrientation(LinearLayout.VERTICAL);
        ust.setBackgroundColor(0xB0000000);
        ust.setPadding(dp(12), dp(28), dp(12), dp(8));
        durumYazi = yazi(15, Color.WHITE);
        durumYazi.setText("ARCore hazırlanıyor…");
        kapsamaYazi = yazi(13, 0xFFB8C7DD);
        kapsamaYazi.setTypeface(android.graphics.Typeface.MONOSPACE);
        ust.addView(durumYazi);
        ust.addView(kapsamaYazi);
        TextView not = yazi(11, 0xFF8FA3BF);
        not.setText("Bu ekran Google Play Services for AR (ARCore) kullanır; Google LLC tarafından sağlanır ve Google Gizlilik Politikası'na tabidir. Kamera görüntüsü telefonda işlenir, gönderilmez.");
        ust.addView(not);
        kok.addView(ust, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        LinearLayout alt = new LinearLayout(this);
        alt.setOrientation(LinearLayout.HORIZONTAL);
        alt.setBackgroundColor(0xB0000000);
        alt.setPadding(dp(8), dp(8), dp(8), dp(20));
        Button iptal = dugme("✕ İptal");
        iptal.setOnClickListener(v -> hataylaBitir("Tarama iptal edildi", "IPTAL"));
        kutuBtn = dugme("");
        kutuBtn.setOnClickListener(v -> {
            if (hacim != null) return;
            kenarSec = (kenarSec + 1) % KENARLAR.length;
            kutuYazisi();
        });
        sifirlaBtn = dugme("↺ Sıfırla");
        sifirlaBtn.setOnClickListener(v -> gl.queueEvent(this::sifirla));
        bitirBtn = dugme("✓ Bitir");
        bitirBtn.setEnabled(false);
        bitirBtn.setOnClickListener(v -> bitir());
        alt.addView(iptal, agirlik());
        alt.addView(kutuBtn, agirlik());
        alt.addView(sifirlaBtn, agirlik());
        alt.addView(bitirBtn, agirlik());
        kok.addView(alt, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(kok);
        kutuYazisi();

        quadNdcB = tampon(8); quadNdcB.put(quadNdc).position(0);
        quadUvB = tampon(8);
        kutuB = tampon(24 * 3);
    }

    private void kutuYazisi() { kutuBtn.setText("Kutu " + Math.round(KENARLAR[kenarSec] * 100) + " cm"); }
    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }
    private TextView yazi(int sp, int renk) { TextView t = new TextView(this); t.setTextSize(sp); t.setTextColor(renk); return t; }
    private Button dugme(String s) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(13); return b; }
    private LinearLayout.LayoutParams agirlik() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.setMargins(dp(3), 0, dp(3), 0); return p; }
    private static FloatBuffer tampon(int n) { return ByteBuffer.allocateDirect(n * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); }

    @Override
    protected void onResume() {
        super.onResume();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.CAMERA}, 7);
            return;
        }
        if (session == null) {
            try {
                ArCoreApk.InstallStatus s = ArCoreApk.getInstance().requestInstall(this, !kurulumIstendi);
                if (s == ArCoreApk.InstallStatus.INSTALL_REQUESTED) { kurulumIstendi = true; return; }
                session = new Session(this);
                if (!session.isDepthModeSupported(Config.DepthMode.RAW_DEPTH_ONLY)) {
                    hataylaBitir("Bu telefon ARCore ham derinliğini (Raw Depth API) desteklemiyor; canlı tarama yapılamaz.", "DERINLIK_YOK");
                    return;
                }
                Config c = new Config(session);
                c.setDepthMode(Config.DepthMode.RAW_DEPTH_ONLY);
                c.setFocusMode(Config.FocusMode.AUTO);
                c.setUpdateMode(Config.UpdateMode.LATEST_CAMERA_IMAGE);
                c.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL);
                session.configure(c);
            } catch (UnavailableUserDeclinedInstallationException e) {
                hataylaBitir("Google Play Services for AR (ARCore) kurulmadı; canlı tarama için gerekli.", "ARCORE_YOK"); return;
            } catch (UnavailableDeviceNotCompatibleException e) {
                hataylaBitir("Bu telefon ARCore'u desteklemiyor.", "ARCORE_YOK"); return;
            } catch (Exception e) {
                hataylaBitir("ARCore açılamadı: " + e.getMessage(), "ARCORE_HATA"); return;
            }
        }
        try { session.resume(); }
        catch (Exception e) { hataylaBitir("Kamera açılamadı: " + e.getMessage(), "KAMERA"); return; }
        gl.onResume();
    }

    @Override
    public void onRequestPermissionsResult(int k, String[] p, int[] r) {
        super.onRequestPermissionsResult(k, p, r);
        if (r.length == 0 || r[0] != PackageManager.PERMISSION_GRANTED) hataylaBitir("Kamera izni verilmedi", "IZIN");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (session != null) { gl.onPause(); session.pause(); }
    }

    @Override
    protected void onDestroy() {
        fuzyon.shutdownNow();
        diskIs.shutdown();
        if (session != null) { session.close(); session = null; }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() { hataylaBitir("Tarama iptal edildi", "IPTAL"); }

    private void hataylaBitir(String m, String kod) {
        if (isFinishing()) return;
        Intent d = new Intent(); d.putExtra("hata", m); d.putExtra("kod", kod);
        setResult(RESULT_CANCELED, d);
        finish();
    }

    // ---------------- GL ----------------
    @Override
    public void onSurfaceCreated(GL10 g, EGLConfig c) {
        GLES20.glClearColor(0, 0, 0, 1);
        int[] t = new int[1];
        GLES20.glGenTextures(1, t, 0);
        arkaTex = t[0];
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, arkaTex);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        arkaProg = program(
            "attribute vec4 a_P; attribute vec2 a_T; varying vec2 v_T; void main(){ gl_Position = a_P; v_T = a_T; }",
            "#extension GL_OES_EGL_image_external : require\nprecision mediump float; varying vec2 v_T; uniform samplerExternalOES u_T; void main(){ gl_FragColor = texture2D(u_T, v_T); }");
        // a_W: voksel ağırlığı (kaç kez görüldü). u_K = 1 → düz beyaz (tarama kutusu)
        nokProg = program(
            "uniform mat4 u_M; uniform float u_K; attribute vec4 a_P; varying vec4 v_C; void main(){ gl_Position = u_M * vec4(a_P.xyz, 1.0); gl_PointSize = 6.0;"
                + " float w = a_P.w; v_C = u_K > 0.5 ? vec4(1.0, 1.0, 1.0, 0.9) : (w < 4.0 ? vec4(1.0, 0.25, 0.2, 1.0) : (w < 12.0 ? vec4(1.0, 0.85, 0.2, 1.0) : vec4(0.25, 0.95, 0.4, 1.0))); }",
            "precision mediump float; varying vec4 v_C; void main(){ gl_FragColor = v_C; }");
        if (session != null) session.setCameraTextureName(arkaTex);
    }

    private static int program(String vs, String fs) {
        int v = golgelendirici(GLES20.GL_VERTEX_SHADER, vs), f = golgelendirici(GLES20.GL_FRAGMENT_SHADER, fs);
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, v); GLES20.glAttachShader(p, f); GLES20.glLinkProgram(p);
        int[] ok = new int[1]; GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException("GL bağlama: " + GLES20.glGetProgramInfoLog(p));
        return p;
    }
    private static int golgelendirici(int tur, String kod) {
        int s = GLES20.glCreateShader(tur);
        GLES20.glShaderSource(s, kod); GLES20.glCompileShader(s);
        int[] ok = new int[1]; GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException("GL derleme: " + GLES20.glGetShaderInfoLog(s));
        return s;
    }

    @Override
    public void onSurfaceChanged(GL10 g, int w, int h) {
        GLES20.glViewport(0, 0, w, h);
        ekranG = w; ekranY = h;
        int rot = Build.VERSION.SDK_INT >= 30 ? getDisplay().getRotation() : getWindowManager().getDefaultDisplay().getRotation();
        if (session != null) session.setDisplayGeometry(rot, w, h);
    }

    @Override
    public void onDrawFrame(GL10 g) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
        if (session == null || bitiyor) return;
        session.setCameraTextureName(arkaTex);
        Frame frame;
        try { frame = session.update(); } catch (Exception e) { return; }
        Camera cam = frame.getCamera();
        arkaPlan(frame);

        boolean takip = cam.getTrackingState() == TrackingState.TRACKING;
        if (!takip) {
            if (takipVardi) takipKaybi++;
            TrackingFailureReason r = cam.getTrackingFailureReason();
            sonTakipNot = r == TrackingFailureReason.INSUFFICIENT_LIGHT ? "ışık yetersiz"
                : r == TrackingFailureReason.EXCESSIVE_MOTION ? "çok hızlı hareket"
                : r == TrackingFailureReason.INSUFFICIENT_FEATURES ? "yüzeyde desen az"
                : r == TrackingFailureReason.CAMERA_UNAVAILABLE ? "kamera meşgul" : "başlatılıyor";
        }
        takipVardi = takip;

        if (takip) {
            float dx = dokunX, dy = dokunY;
            if (hacim == null) masaVar = masaVarMi();
            if (dx >= 0) { dokunX = dokunY = -1; if (hacim == null) kutuKoy(frame, cam, dx, dy); }
            if (hacim != null && !TaramaProfil.beklet(termalDurum)) {
                derinlikKaynastir(frame, cam);
                anaKare(frame, cam);
            } else if (hacim != null) bekletilenKare++;
            cam.getProjectionMatrix(proj, 0, 0.05f, 20f);
            cam.getViewMatrix(view, 0);
            Matrix.multiplyMM(mvp, 0, proj, 0, view, 0);
            noktalariCiz();
        }
        long simdi = System.currentTimeMillis();
        if (simdi - sonYazi > 300) { sonYazi = simdi; final boolean tk = takip; runOnUiThread(() -> yaziGuncelle(tk)); }
    }

    private void arkaPlan(Frame frame) {
        if (frame.hasDisplayGeometryChanged()) {
            frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, quadNdc, Coordinates2d.TEXTURE_NORMALIZED, quadUv);
            quadUvB.put(quadUv).position(0);
        }
        if (frame.getTimestamp() == 0) return;
        GLES20.glDisable(GLES20.GL_DEPTH_TEST);
        GLES20.glDepthMask(false);
        GLES20.glUseProgram(arkaProg);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, arkaTex);
        GLES20.glUniform1i(GLES20.glGetUniformLocation(arkaProg, "u_T"), 0);
        int p = GLES20.glGetAttribLocation(arkaProg, "a_P"), t = GLES20.glGetAttribLocation(arkaProg, "a_T");
        GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, quadNdcB);
        GLES20.glVertexAttribPointer(t, 2, GLES20.GL_FLOAT, false, 0, quadUvB);
        GLES20.glEnableVertexAttribArray(p); GLES20.glEnableVertexAttribArray(t);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
        GLES20.glDisableVertexAttribArray(p); GLES20.glDisableVertexAttribArray(t);
        GLES20.glDepthMask(true);
    }

    // Kutu yerleştirme. Dokunulan nokta: ham derinlik (9×9 pencerede ortanca) ya da yatay düzlem isabeti.
    // Altında ARCore'un bulduğu yatay bir yüzey (masa) varsa kutu yerçekimine göre masaya OTURUR: tabanı masanın 2 cm
    // altında, nesne ortada; masa yüzeyi (zeminY = masa + 8 mm altı) taramaya girmez. Masa yoksa kutu noktanın çevresine konur.
    private void kutuKoy(Frame frame, Camera cam, float x, float y) {
        float k = KENARLAR[kenarSec];
        boolean kucuk = k < 0.20f;
        float[] P = dokunulanDerinlik(frame, cam, x, y, kucuk);
        if (kucuk && P == null) { sonTakipNot = "dokunulan nesnede güvenilir derinlik yok: nesneyi masada sabit tut, farklı açıdan yaklaş ve tekrar dokun"; return; }
        float zemin = Float.NaN;
        if (!kucuk) for (HitResult h : frame.hitTest(x, y)) {
            if (!(h.getTrackable() instanceof Plane)) continue;
            Plane pl = (Plane) h.getTrackable();
            if (pl.getType() != Plane.Type.HORIZONTAL_UPWARD_FACING || !pl.isPoseInPolygon(h.getHitPose())) continue;
            Pose hp = h.getHitPose();
            if (P == null || P[1] < hp.ty() + 0.003f) P = new float[]{hp.tx(), hp.ty(), hp.tz()};
            zemin = hp.ty();
            break;
        }
        if (P == null) { sonTakipNot = "dokunulan yerde derinlik yok: telefonu biraz sağa sola gezdir, sonra nesneye ya da yanındaki masaya dokun"; return; }
        if (Float.isNaN(zemin)) zemin = altindakiMasa(P, k);
        if (kucuk && (Float.isNaN(zemin) || P[1] <= zemin + 0.008f)) {
            sonTakipNot = "dokunulan nokta masadan güvenle ayrılamadı: nesneyi desenli zemine koy, önce masayı algılat, nesnenin üstüne tekrar dokun";
            return;
        }
        float[] z = cam.getPose().getZAxis();   // kamera +z geriye bakar; ileri = −z
        float ix = -z[0], iz = -z[2], in = (float) Math.hypot(ix, iz);
        float kay = (in > 1e-3f && !Float.isNaN(zemin) && P[1] > zemin + 0.01f) ? Math.min(k / 6, kucuk ? 0.01f : 0.04f) / in : 0;   // nesnenin ön yüzünden merkezine
        float mx, my, mz;
        if (!Float.isNaN(zemin)) { mx = P[0] + ix * kay; mz = P[2] + iz * kay; my = zemin - 0.02f + k / 2; }
        else { mx = P[0] + z[0] * -k / 4; my = P[1] + z[1] * -k / 4; mz = P[2] + z[2] * -k / 4; }
        TsdfHacim h = TsdfHacim.telefon(mx, my, mz, k);
        if (!Float.isNaN(zemin)) h.zeminY = zemin + 0.008f;
        h.yuzeyHacimIcinde = kucuk;
        if (kucuk) h.nesneHedefi = P.clone();
        masaY = zemin;
        sonTakipNot = "";
        hacim = h;
        kapsama = new KapsamaHalkasi(mx, Float.isNaN(zemin) ? my : zemin + 0.05f, mz);
        basZaman = System.currentTimeMillis();
        kutuCizgileri(hacim);
        klasorHazirla();
        runOnUiThread(() -> { kutuBtn.setEnabled(false); bitirBtn.setEnabled(true); });
    }

    // Noktanın altında (en çok kutu boyu aşağıda), noktayı içine alan en yüksek yatay yüzey (masa); yoksa NaN
    private float altindakiMasa(float[] P, float k) {
        float en = Float.NaN;
        for (Plane pl : session.getAllTrackables(Plane.class)) {
            if (pl.getTrackingState() != TrackingState.TRACKING || pl.getType() != Plane.Type.HORIZONTAL_UPWARD_FACING || pl.getSubsumedBy() != null) continue;
            float py = pl.getCenterPose().ty();
            if (py > P[1] + 0.01f || P[1] - py > k) continue;
            if (!pl.isPoseInPolygon(Pose.makeTranslation(P[0], py, P[2]))) continue;
            if (Float.isNaN(en) || py > en) en = py;
        }
        return en;
    }

    private boolean masaVarMi() {
        for (Plane pl : session.getAllTrackables(Plane.class))
            if (pl.getTrackingState() == TrackingState.TRACKING && pl.getType() == Plane.Type.HORIZONTAL_UPWARD_FACING && pl.getSubsumedBy() == null) return true;
        return false;
    }

    private float[] dokunulanDerinlik(Frame frame, Camera cam, float x, float y, boolean kucuk) {
        Image d = null, gv = null;
        try {
            d = frame.acquireRawDepthImage16Bits();
            float[] tn = new float[2];
            frame.transformCoordinates2d(Coordinates2d.VIEW, new float[]{x, y}, Coordinates2d.TEXTURE_NORMALIZED, tn);
            int G = d.getWidth(), Y = d.getHeight();
            int u0 = (int) (tn[0] * G), v0 = (int) (tn[1] * Y);
            Image.Plane p = d.getPlanes()[0];
            ByteBuffer b = p.getBuffer().order(ByteOrder.LITTLE_ENDIAN);
            int rs = p.getRowStride(), ps = p.getPixelStride();
            if (u0 < 0 || v0 < 0 || u0 >= G || v0 >= Y) return null;
            ArrayList<Integer> dz = new ArrayList<>();
            int secilenMm;
            if (kucuk) {
                gv = frame.acquireRawDepthConfidenceImage();
                if (gv.getWidth() != G || gv.getHeight() != Y || gv.getTimestamp() != d.getTimestamp()) return null;
                Image.Plane cp = gv.getPlanes()[0];
                ByteBuffer cb = cp.getBuffer();
                int cs = cp.getRowStride(), cps = cp.getPixelStride();
                int[] mm = new int[9], guven = new int[9];
                for (int v = -1; v <= 1; v++) for (int u = -1; u <= 1; u++) {
                    int xx = u0 + u, yy = v0 + v, i = (v + 1) * 3 + u + 1;
                    if (xx < 0 || yy < 0 || xx >= G || yy >= Y) continue;
                    mm[i] = b.getShort(yy * rs + xx * ps) & 0xffff;
                    guven[i] = cb.get(yy * cs + xx * cps) & 0xff;
                }
                secilenMm = TsdfHacim.kucukNesneDerinligi(mm, guven);
                if (secilenMm == 0) return null;
            } else {
            for (int v = v0 - 4; v <= v0 + 4; v++) for (int u = u0 - 4; u <= u0 + 4; u++) {
                if (u < 0 || v < 0 || u >= G || v >= Y) continue;
                int mm = b.getShort(v * rs + u * ps) & 0xffff;
                if (mm > 0 && mm < EN_COK_DERINLIK * 1000) dz.add(mm);
            }
            if (dz.size() < 3) return null;
            java.util.Collections.sort(dz);
            secilenMm = dz.get(dz.size() / 2);
            }
            float D = secilenMm / 1000f;
            CameraIntrinsics ti = cam.getTextureIntrinsics();
            int[] boy = ti.getImageDimensions();
            float[] f = ti.getFocalLength(), pp = ti.getPrincipalPoint();
            float fx = f[0] * G / boy[0], fy = f[1] * Y / boy[1], cx = pp[0] * G / boy[0], cy = pp[1] * Y / boy[1];
            float[] kn = {D * (u0 + 0.5f - cx) / fx, D * (cy - v0 - 0.5f) / fy, -D};
            return cam.getPose().transformPoint(kn);
        } catch (Throwable t) {
            return null;
        } finally { if (d != null) d.close(); if (gv != null) gv.close(); }
    }

    private void kutuCizgileri(TsdfHacim h) {
        float x0 = h.ox, y0 = h.oy, z0 = h.oz, x1 = x0 + h.nx * h.voksel, y1 = y0 + h.ny * h.voksel, z1 = z0 + h.nz * h.voksel;
        float[][] c = {{x0, y0, z0}, {x1, y0, z0}, {x1, y1, z0}, {x0, y1, z0}, {x0, y0, z1}, {x1, y0, z1}, {x1, y1, z1}, {x0, y1, z1}};
        int[] e = {0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7};
        kutuB.position(0);
        for (int i : e) kutuB.put(c[i][0]).put(c[i][1]).put(c[i][2]);
        kutuB.position(0);
    }

    private void sifirla() {
        hacim = null; kapsama = null; yeniNoktalar = null; masaY = Float.NaN; nokSayi = 0; sonNoktaSayisi = 0;
        kareKaynasan = 0; kareAtlanan = 0; kareToplam = 0; takipKaybi = 0; bekletilenKare = 0;
        anaKareSayi = 0; fotoKaliteRed = 0; sonAnaKarePoz = null; sonAnaKareZaman = 0; sonDerinlikZaman = 0;
        while (kareler.length() > 0) kareler.remove(0);
        runOnUiThread(() -> { kutuBtn.setEnabled(true); bitirBtn.setEnabled(false); });
    }

    private void derinlikKaynastir(Frame frame, Camera cam) {
        Image d = null, gv = null;
        boolean kuyrukSahibi = false, devredildi = false;
        try {
            d = frame.acquireRawDepthImage16Bits();
            if (d.getTimestamp() == sonDerinlikZaman) return;
            sonDerinlikZaman = d.getTimestamp();
            kareToplam++;
            if (!mesgul.compareAndSet(false, true)) { kareAtlanan++; return; }
            kuyrukSahibi = true;
            gv = frame.acquireRawDepthConfidenceImage();
            int G = d.getWidth(), Y = d.getHeight();
            if (gv.getWidth() != G || gv.getHeight() != Y || gv.getTimestamp() != d.getTimestamp()) return;
            derinlikG = G; derinlikY = Y;
            final TaramaProfil profil = anlikProfil;
            int adim = profil.adim(G, Y);
            int g2 = G / adim, y2 = Y / adim;
            short[] dm = new short[g2 * y2];
            byte[] gm = new byte[g2 * y2];
            Image.Plane dp = d.getPlanes()[0], cp = gv.getPlanes()[0];
            ByteBuffer db = dp.getBuffer().order(ByteOrder.LITTLE_ENDIAN), cb = cp.getBuffer();
            int ds = dp.getRowStride(), dps = dp.getPixelStride(), cs = cp.getRowStride(), cps = cp.getPixelStride();
            for (int v = 0; v < y2; v++) for (int u = 0; u < g2; u++) {
                int sx = u * adim, sy = v * adim;
                dm[v * g2 + u] = db.getShort(sy * ds + sx * dps);
                gm[v * g2 + u] = cb.get(sy * cs + sx * cps);
            }
            CameraIntrinsics ti = cam.getTextureIntrinsics();
            int[] boy = ti.getImageDimensions();
            float[] f = ti.getFocalLength(), pp = ti.getPrincipalPoint();
            final float fx = f[0] * G / boy[0] / adim, fy = f[1] * Y / boy[1] / adim;
            // alt örnekleme: alt görüntünün (u + 0,5) ışını özgün (u·adim + 0,5) ışınıyla aynı olsun
            final float cx = (pp[0] * G / boy[0] - 0.5f) / adim + 0.5f, cy = (pp[1] * Y / boy[1] - 0.5f) / adim + 0.5f;
            final float[] kd = new float[16];
            cam.getPose().toMatrix(kd, 0);
            final TsdfHacim h = hacim; final KapsamaHalkasi kp = kapsama;
            final int fg = g2, fy2 = y2;
            fuzyon.execute(() -> {
                try {
                    if (h != hacim) return;
                    if (h.nesneHedefi != null && h.nesneMaskesi(dm, gm, fg, fy2, fx, fy, cx, cy, kd) == 0) return;
                    int guncellenen = h.kaynastir(dm, gm, fg, fy2, fx, fy, cx, cy, kd, h.yuzeyHacimIcinde ? 0.35f : MIN_GUVEN, EN_COK_DERINLIK);
                    if (guncellenen == 0) return; // boş kare kapsama veya başarı sayılmaz
                    kp.ekle(kd[12], kd[13], kd[14]);
                    kareKaynasan++;
                    long s = System.currentTimeMillis();
                    if (s - sonNoktaCikar > profil.onizlemeMs) {
                        sonNoktaCikar = s;
                        YuzeyAgi a = YuzeyAgi.cikar(h, 1f, false);
                        float[] p = new float[a.koseSayisi * 4];
                        for (int i = 0; i < a.koseSayisi; i++) {
                            p[i * 4] = a.koseler[i * 3]; p[i * 4 + 1] = a.koseler[i * 3 + 1]; p[i * 4 + 2] = a.koseler[i * 3 + 2]; p[i * 4 + 3] = a.koseAgirlik[i];
                        }
                        sonNoktaSayisi = a.koseSayisi;
                        yeniNoktalar = p;
                    }
                } catch (Throwable t) {
                    sonTakipNot = "füzyon hatası: " + t.getMessage();
                } finally { mesgul.set(false); }
            });
            devredildi = true;
        } catch (NotYetAvailableException e) {
            // derinlik veya güven bu karede hazır değil; iş sahipliği finally ile bırakılır
        } catch (Throwable t) {
            sonTakipNot = "derinlik okunamadı: " + t.getMessage();
        } finally {
            if (kuyrukSahibi && !devredildi) mesgul.set(false);
            if (d != null) d.close();
            if (gv != null) gv.close();
        }
    }

    private void noktalariCiz() {
        float[] p = yeniNoktalar;
        if (p != null) {
            yeniNoktalar = null;
            if (nokB == null || nokB.capacity() < p.length) nokB = tampon(Math.max(p.length, 4096) * 3 / 2);
            nokB.position(0); nokB.put(p); nokB.position(0);
            nokSayi = p.length / 4;
        }
        if (hacim == null) return;
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);
        GLES20.glUseProgram(nokProg);
        int a = GLES20.glGetAttribLocation(nokProg, "a_P");
        GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(nokProg, "u_M"), 1, false, mvp, 0);
        int uk = GLES20.glGetUniformLocation(nokProg, "u_K");
        GLES20.glEnableVertexAttribArray(a);
        if (nokSayi > 0) {
            GLES20.glUniform1f(uk, 0f);
            GLES20.glVertexAttribPointer(a, 4, GLES20.GL_FLOAT, false, 0, nokB);
            GLES20.glDrawArrays(GLES20.GL_POINTS, 0, nokSayi);
        }
        GLES20.glUniform1f(uk, 1f);
        GLES20.glVertexAttribPointer(a, 3, GLES20.GL_FLOAT, false, 0, kutuB);
        GLES20.glLineWidth(3f);
        GLES20.glDrawArrays(GLES20.GL_LINES, 0, 24);
        GLES20.glDisableVertexAttribArray(a);
    }

    private void profilGuncelle() {
        android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
        if (am != null) am.getMemoryInfo(mi);
        bellekBaskisi = am == null || mi.lowMemory || mi.availMem < 512L * 1024 * 1024;
        if (Build.VERSION.SDK_INT >= 29) {
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) termalDurum = pm.getCurrentThermalStatus();
        }
        anlikProfil = temelProfil.anlik(termalDurum, bellekBaskisi);
    }

    private void yaziGuncelle(boolean takip) {
        long simdi = android.os.SystemClock.elapsedRealtime();
        if (simdi - profilKontrol >= 1000) { profilKontrol = simdi; profilGuncelle(); }
        StringBuilder s = new StringBuilder();
        s.append("Profil: ").append(anlikProfil.ad).append(" · ").append(toplamMiB).append(" MiB RAM\n");
        if (TaramaProfil.beklet(termalDurum)) s.append("⚠ Isı yüksek: yeni veri geçici durduruldu. Soğuyunca devam eder.\n");
        else if (anlikProfil != temelProfil) s.append("⚠ Isı/bellek: işlem yükü azaltıldı.\n");
        if (!takip) s.append("⚠ Konum takibi yok: ").append(sonTakipNot).append(". Telefonu yavaşça gezdir.\n");
        if (hacim == null) {
            s.append(masaVar ? "✓ Masa algılandı. Nesnenin üstüne DOKUN: kutu masaya oturur. Kutu boyunu alttan seç (nesneden büyük olsun; küçük nesne 10/15 cm)."
                : "Masa aranıyor: telefonu masanın üstünde yavaşça sağa sola gezdir. Desensiz masada altına gazete / desenli kâğıt koy.");
            if (takip && !sonTakipNot.isEmpty() && sonTakipNot.startsWith("dokunulan")) s.append("\n").append(sonTakipNot);
            kapsamaYazi.setText("");
        } else {
            TsdfHacim hh = hacim;
            long pt = Math.max(1, hh.pikselToplam);
            s.append(String.format(Locale.ROOT, "Kare %d · kaynaşan %d · yüzey noktası %d · ana kare %d · voksel %.0f mm",
                kareToplam, kareKaynasan, sonNoktaSayisi, anaKareSayi, hh.voksel * 1000));
            long gec = Math.round(100.0 * hh.pikselGecerli / pt), kul = Math.round(100.0 * hh.pikselKullanilan / pt);
            if (fotoKaliteRed > 0) s.append("\nFotoğraf kalite reddi: ").append(fotoKaliteRed).append(" · ışığı ve desenli zemini kontrol et.");
            s.append(String.format(Locale.ROOT, "\nDerinlik: piksellerin %%%d'inde veri var, %%%d'i kullanılıyor", gec, kul));
            if (kareKaynasan > 20 && gec < 15) s.append(" ⚠ çok az: yüzey parlak/saydam/desensiz ya da ışık yetersiz");
            if (hh.nesneHedefi != null) s.append(hh.maskePiksel > 0 ? "\nNesne maskesi: " + hh.maskePiksel + " derinlik pikseli" : "\nNesne maskesi yetersiz: bu kare birleştirilmiyor. Nesneyi sabit tut, açı değiştir.");
            s.append(Float.isNaN(masaY) ? "\n⚠ Masa algılanmadı: masa yüzeyi de taranır." : "\nMasa yüzeyi taramaya alınmıyor.");
            s.append("\nKırmızı: az taranmış · sarı: orta · yeşil: yeterli. Nesnenin çevresinde yavaşça dolaş, üstten de bak.");
            KapsamaHalkasi k = kapsama;
            if (k != null) {
                StringBuilder r = new StringBuilder("Yönler (36): ");
                int tam = k.tamam(3);
                String[] adlar = {"alt ", "orta", "üst "};
                for (int e = KapsamaHalkasi.DIKEY - 1; e >= 0; e--) {
                    r.append("\n").append(adlar[e]).append(" ");
                    for (int a = 0; a < KapsamaHalkasi.YATAY; a++) r.append(k.kare[e * KapsamaHalkasi.YATAY + a] >= 3 ? "■" : k.kare[e * KapsamaHalkasi.YATAY + a] > 0 ? "▪" : "·");
                }
                r.append("\nTaranan yön: ").append(tam).append("/36");
                kapsamaYazi.setText(r.toString());
            }
        }
        durumYazi.setText(s.toString());
    }

    // ---------------- ana kareler (fotogrametri için) ----------------
    private void klasorHazirla() {
        File kok = new File(getFilesDir(), "canli-tarama");
        // en son 3 tarama tutulur (telefon belleği)
        File[] eski = kok.listFiles();
        if (eski != null && eski.length >= 3) {
            java.util.Arrays.sort(eski, (a, b) -> a.getName().compareTo(b.getName()));
            for (int i = 0; i <= eski.length - 3; i++) sil(eski[i]);
        }
        klasor = new File(kok, new java.text.SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new java.util.Date()));
        kareKlasor = new File(klasor, "kareler");
        kareKlasor.mkdirs();
    }
    private static void sil(File f) { File[] c = f.listFiles(); if (c != null) for (File x : c) sil(x); f.delete(); }

    private void anaKare(Frame frame, Camera cam) {
        TaramaProfil profil = anlikProfil;
        if (bellekBaskisi || anaKareSayi >= profil.anaKare || kareKlasor == null) return;
        long s = System.currentTimeMillis();
        if (s - sonAnaKareZaman < profil.fotoMs) return;
        float[] m = new float[16];
        cam.getPose().toMatrix(m, 0);
        if (sonAnaKarePoz != null) {
            float d = (float) Math.sqrt(sq(m[12] - sonAnaKarePoz[12]) + sq(m[13] - sonAnaKarePoz[13]) + sq(m[14] - sonAnaKarePoz[14]));
            float cos = m[8] * sonAnaKarePoz[8] + m[9] * sonAnaKarePoz[9] + m[10] * sonAnaKarePoz[10];
            if (d < 0.04f && cos > Math.cos(Math.toRadians(12))) return;
        }
        Image im = null;
        try {
            im = frame.acquireCameraImage();
            if (im.getFormat() != ImageFormat.YUV_420_888) return;
            final int w = im.getWidth(), h = im.getHeight();
            Image.Plane yp = im.getPlanes()[0];
            if (!TaramaProfil.fotoKullanilabilir(yp.getBuffer(), w, h, yp.getRowStride(), yp.getPixelStride())) {
                fotoKaliteRed++; sonAnaKareZaman = s; return;
            }
            final byte[] nv21 = nv21(im);
            CameraIntrinsics ii = cam.getImageIntrinsics();
            JSONObject k = new JSONObject();
            final int no = anaKareSayi++;
            final String ad = String.format(Locale.ROOT, "k%03d.jpg", no);
            k.put("dosya", ad);
            k.put("zaman_ns", frame.getTimestamp());
            JSONArray pz = new JSONArray(); for (float v : m) pz.put(v); k.put("kamera_dunya_gl", pz);
            k.put("fx", ii.getFocalLength()[0]); k.put("fy", ii.getFocalLength()[1]);
            k.put("cx", ii.getPrincipalPoint()[0]); k.put("cy", ii.getPrincipalPoint()[1]);
            k.put("genislik", w); k.put("yukseklik", h);
            kareler.put(k);
            sonAnaKarePoz = m; sonAnaKareZaman = s;
            final File hedef = new File(kareKlasor, ad);
            diskIs.execute(() -> {
                try (FileOutputStream o = new FileOutputStream(hedef)) {
                    new YuvImage(nv21, ImageFormat.NV21, w, h, null).compressToJpeg(new Rect(0, 0, w, h), 88, o);
                } catch (Exception ignored) { }
            });
        } catch (NotYetAvailableException e) {
            // kamera görüntüsü bu karede yok
        } catch (Exception e) {
            sonTakipNot = "ana kare alınamadı: " + e.getMessage();
        } finally { if (im != null) im.close(); }
    }
    private static float sq(float x) { return x * x; }

    private static byte[] nv21(Image im) {
        int w = im.getWidth(), h = im.getHeight();
        byte[] o = new byte[w * h * 3 / 2];
        Image.Plane yp = im.getPlanes()[0], up = im.getPlanes()[1], vp = im.getPlanes()[2];
        ByteBuffer yb = yp.getBuffer(), ub = up.getBuffer(), vb = vp.getBuffer();
        int ys = yp.getRowStride(), yps = yp.getPixelStride();
        int p = 0;
        for (int r = 0; r < h; r++) for (int c = 0; c < w; c++) o[p++] = yb.get(r * ys + c * yps);
        int us = up.getRowStride(), ups = up.getPixelStride(), vs = vp.getRowStride(), vps = vp.getPixelStride();
        for (int r = 0; r < h / 2; r++) for (int c = 0; c < w / 2; c++) {
            o[p++] = vb.get(r * vs + c * vps);
            o[p++] = ub.get(r * us + c * ups);
        }
        return o;
    }

    // ---------------- bitir ----------------
    private void bitir() {
        final TsdfHacim h = hacim;
        if (h == null || bitiyor) return;
        bitiyor = true;
        bitirBtn.setEnabled(false); kutuBtn.setEnabled(false); sifirlaBtn.setEnabled(false);
        durumYazi.setText("Yüzey ağı çıkarılıyor…");
        final KapsamaHalkasi kp = kapsama;
        final int kt = kareToplam, ab = anaKareSayi, tkp = takipKaybi, dg = derinlikG, dy = derinlikY;
        final long sure = System.currentTimeMillis() - basZaman;
        fuzyon.execute(() -> {
            try {
                final int ka = kareKaynasan;
                diskIs.shutdown();
                boolean fotoHazir = diskIs.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS);
                YerelFotoSiluet.Sonuc foto = new YerelFotoSiluet.Sonuc();
                if (fotoSiluetIstendi && fotoHazir && !bellekBaskisi && termalDurum < 2) {
                    runOnUiThread(() -> durumYazi.setText("Fotoğraflar ayrıştırılıyor, dış hacim hesaplanıyor…"));
                    foto = YerelFotoSiluet.isle(this,kareKlasor, kareler, h, temelProfil, (android.os.PowerManager)getSystemService(POWER_SERVICE));
                } else if (fotoSiluetIstendi) foto.neden = "fotoğraflar hazır değil veya ısı/bellek sınırı";
                boolean fotoModel = foto.ag != null;
                YuzeyAgi a = fotoModel ? foto.ag : YuzeyAgi.cikar(h, TsdfHacim.AG_MIN_AGIRLIK, true);
                if (a.ucgenSayisi < 50) {
                    runOnUiThread(() -> hataylaBitir("Yeterli yüzey taranmadı (" + a.ucgenSayisi + " üçgen; " + ka + "/" + kt + " derinlik karesi kaynaştı; " + h.maskeRed + " maske reddi; " + fotoKaliteRed + " fotoğraf kalite reddi). Nesneyi sabit tut, ışığı ve kutu boyunu kontrol et.", "AZ"));
                    return;
                }
                long plyTahmin = 2048L + 12L * a.koseSayisi + 13L * a.ucgenSayisi;
                if (plyTahmin > temelProfil.ciktiMb * 1024L * 1024L) {
                    runOnUiThread(() -> hataylaBitir("Model bu cihazın güvenli aktarım sınırını aştı. Daha küçük bir tarama hacmi seç.", "BUYUK"));
                    return;
                }
                File ply = new File(klasor, "tarama.ply");
                try (FileOutputStream o = new FileOutputStream(ply)) { TaramaCikti.plyYaz(a, o, fotoModel ? "ARCore poz + RGB siluet dis hacim" : "ARCore ham derinlik + TSDF"); }
                try (FileOutputStream o = new FileOutputStream(new File(klasor, "kareler.json"))) {
                    JSONObject kj = new JSONObject();
                    kj.put("aciklama", "ARCore kamera konumları: kamera_dunya_gl = Pose.toMatrix (sütun düzeni, OpenGL: x sağ, y yukarı, -z ileri), dünya metre, Y yukarı. fx/fy/cx/cy piksel (CPU görüntüsü).");
                    kj.put("kareler", kareler);
                    o.write(kj.toString().getBytes(StandardCharsets.UTF_8));
                }
                JSONObject r = new JSONObject();
                r.put("sozlesme", "canli-tarama/1");
                r.put("cihaz", Build.MANUFACTURER + " " + Build.MODEL);
                r.put("tarama_profili", temelProfil.ad); r.put("son_profil", anlikProfil.ad);
                r.put("ram_mib", toplamMiB); r.put("cekirdek", cekirdek); r.put("termal_bekletilen_kare", bekletilenKare);
                r.put("yontem", fotoModel ? "ARCore poz + ML Kit RGB siluet dış hacmi + Surface Nets" : "ARCore Raw Depth (16 bit mm) + güven, ARCore konum takibi (VIO), TSDF füzyonu, Surface Nets ağ");
                r.put("foto_siluet", fotoModel ? "TAMAM" : fotoSiluetIstendi ? "DERINLIGE_DONDU" : "ISTENMEDI");
                r.put("foto_siluet_kabul", foto.kabul); r.put("foto_siluet_red", foto.red); r.put("foto_siluet_neden", foto.neden);
                if(fotoSiluetIstendi){
                    r.put("mobilesam_durum",foto.samDurum);r.put("mobilesam_deneme",foto.samDeneme);r.put("mobilesam_kabul",foto.samKabul);
                    r.put("opencv",foto.opencv);r.put("opencv_olculen",foto.cvOlculen);r.put("opencv_red",foto.cvRed);r.put("opencv_hata",foto.cvHata);
                    if(foto.cvOlculen>0){r.put("opencv_ort_netlik",foto.cvNetlikToplam/foto.cvOlculen);r.put("opencv_ort_orb",(double)foto.cvOzellik/foto.cvOlculen);}
                }
                if (fotoModel) r.put("foto_siluet_uyari", "Dış hacim tahmini; delik ve oyuklar dolu çıkabilir. Flaş verisi kullanılmadı.");
                r.put("birim", "mm");
                r.put("voksel_mm", fotoModel ? h.nx*h.voksel*1000/(temelProfil.ad.equals("UST")?64:48) : h.voksel * 1000);
                r.put("kesme_mm", h.kesme * 1000);
                r.put("kutu_mm", h.nx * h.voksel * 1000);
                r.put("min_guven", h.yuzeyHacimIcinde ? 0.35f : MIN_GUVEN);
                r.put("kucuk_nesne_hacim_suzgeci", h.yuzeyHacimIcinde);
                r.put("nesne_maskesi", h.nesneHedefi != null ? "derinlik_bagli_bilesen/1" : "yok");
                r.put("maske_kabul", h.maskeKabul); r.put("maske_red", h.maskeRed);
                r.put("en_cok_derinlik_m", EN_COK_DERINLIK);
                r.put("derinlik_cozunurluk", dg + "x" + dy);
                r.put("piksel_toplam", h.pikselToplam);
                r.put("piksel_derinlikli", h.pikselGecerli);
                r.put("piksel_kullanilan", h.pikselKullanilan);
                r.put("masa_suzgeci", !Float.isNaN(masaY));
                r.put("en_az_agirlik", TsdfHacim.AG_MIN_AGIRLIK);
                r.put("kare_toplam", kt);
                r.put("kare_kaynasan", ka);
                r.put("takip_kaybi", tkp);
                r.put("sure_sn", sure / 1000.0);
                r.put("kose", a.koseSayisi);
                r.put("ucgen", a.ucgenSayisi);
                r.put("ana_kare", ab);
                r.put("foto_kalite_red", fotoKaliteRed);
                if (kp != null) {
                    r.put("kapsama_yon", kp.tamam(3));
                    r.put("kapsama_toplam", KapsamaHalkasi.YATAY * KapsamaHalkasi.DIKEY);
                    JSONArray ka2 = new JSONArray(); for (int x : kp.kare) ka2.put(x); r.put("kapsama_dilim", ka2);
                }
                r.put("dogruluk", "DOĞRULANMADI");
                r.put("uyari", "Telefon ham derinliği gürültülüdür (ToF olmayan cihazlarda hareketten derinlik; cm düzeyinde sapma olabilir). Ölçü için bilinen bir ölçüyle ölçekleyip ölçüm kontrolü yapın.");
                File rf = new File(klasor, "rapor.json");
                try (FileOutputStream o = new FileOutputStream(rf)) { o.write(r.toString(2).getBytes(StandardCharsets.UTF_8)); }
                Intent d = new Intent();
                d.putExtra("ply", ply.getAbsolutePath());
                d.putExtra("rapor", rf.getAbsolutePath());
                runOnUiThread(() -> { setResult(RESULT_OK, d); finish(); });
            } catch (Throwable t) {
                runOnUiThread(() -> hataylaBitir("Tarama kaydedilemedi: " + t.getMessage(), "KAYIT"));
            }
        });
    }
}
