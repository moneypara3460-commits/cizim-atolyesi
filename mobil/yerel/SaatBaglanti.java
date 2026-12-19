package com.cizimatolyesi.app;

// MOTION LINK — akıllı saat (CELLY TRAINERBEAT / T-BEAT) Bluetooth Low Energy köprüsü.
// Uygulama içindeki WebView Web Bluetooth desteklemez; bu eklenti telefonun kendi BLE yığınını kullanır.
// Web tarafı: motion-link/tasima-android.js. mobil/hazirla.mjs android adımı bu dosyayı kopyalar ve kaydeder.
//
// GÜVENLİK
//  - Yalnız Nordic UART veri servisinin (6e400001-…) yazma özelliğine (6e400002-…) veri yazılır. Hedef bu dosyada
//    sabittir; web kodu başka bir servis / özellik adı veremez. Firmware güncelleme servisine (5833ff01-…) yazma yolu yoktur
//    ve yazilabilir() bunu ayrıca reddeder. Tek tanımlayıcı (CCCD) yazımı, bildirimleri açmak içindir.
//  - Bağlantı yalnız web kodunun baglan() çağrısıyla kurulur (kullanıcı onayı motion-link/baglanti.js'te denetlenir).
//  - Paket uzunluğu bağlantının yazma sınırını (MTU − 3) aşarsa yazılmaz (bölünmüş çerçeve saatte doğrulanmadı).

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothStatusCodes;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@SuppressLint("MissingPermission")
@CapacitorPlugin(
    name = "SaatBaglanti",
    permissions = {
        @Permission(alias = "ble", strings = { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT }),
        @Permission(alias = "konum", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class SaatBaglanti extends Plugin {

    static final UUID NUS_SERVIS = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9d");
    static final UUID NUS_YAZ = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9d");
    static final UUID NUS_DINLE = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9d");
    static final UUID FIRMWARE_SERVIS = UUID.fromString("5833ff01-9b8b-5191-6142-22a4536ef123");
    static final UUID BATARYA_SERVIS = UUID.fromString("0000180f-0000-1000-8000-00805f9b34fb");
    static final UUID BATARYA_SEVIYE = UUID.fromString("00002a19-0000-1000-8000-00805f9b34fb");
    static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private static final long BAGLANMA_SURESI = 15000, ISLEM_SURESI = 6000;

    private final Handler ana = new Handler(Looper.getMainLooper());
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic rx, tx, bat;
    private boolean bagli = false, elle = false;
    private int mtu = 23, istenenMtu = 247;
    private PluginCall bekleyenBaglan;
    private JSObject ozellikler;
    // Tanı: özellik yetenekleri ve bildirim aboneliği (CCCD) sonucu; günlükte görünür
    private JSObject tani = new JSObject();

    // GATT işlemleri sıralı yürür (Android aynı anda tek işlem kabul eder)
    private interface Is { boolean basla(); }
    private static final class Islem { final Is is; final PluginCall call; final String tur; Islem(Is i, PluginCall c, String t) { is = i; call = c; tur = t; } }
    private final ArrayDeque<Islem> kuyruk = new ArrayDeque<>();
    private Islem simdiki;
    private Runnable islemZamanAsimi, baglanmaZamanAsimi;

    // tarama
    private BluetoothLeScanner tarayici;
    private ScanCallback taramaCb;
    private Runnable taramaBitir;
    private final Map<String, Long> sonGorulen = new HashMap<>();

    /** Yalnız NUS yazma özelliğine yazılabilir; firmware servisi ve başka her şey reddedilir. */
    static boolean yazilabilir(UUID servis, UUID ozellik) {
        if (servis == null || ozellik == null) return false;
        if (FIRMWARE_SERVIS.equals(servis)) return false;
        return NUS_SERVIS.equals(servis) && NUS_YAZ.equals(ozellik);
    }

    private BluetoothAdapter adaptor() {
        BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return bm == null ? null : bm.getAdapter();
    }

    private String izinTakma() { return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? "ble" : "konum"; }

    private boolean izinVar() { return getPermissionState(izinTakma()) == PermissionState.GRANTED; }

    @PluginMethod
    public void durum(PluginCall call) {
        BluetoothAdapter a = adaptor();
        JSObject o = new JSObject();
        o.put("ble", a != null && getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE));
        o.put("acik", a != null && a.isEnabled());
        o.put("izin", izinVar());
        o.put("bagli", bagli);
        o.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(o);
    }

    @PluginMethod
    public void izinIste(PluginCall call) {
        if (izinVar()) { JSObject o = new JSObject(); o.put("verildi", true); call.resolve(o); return; }
        requestPermissionForAlias(izinTakma(), call, "izinSonucu");
    }

    @PermissionCallback
    private void izinSonucu(PluginCall call) {
        JSObject o = new JSObject();
        o.put("verildi", izinVar());
        call.resolve(o);
    }

    /* ---------------- tarama ---------------- */
    @PluginMethod
    public void taraBaslat(PluginCall call) {
        BluetoothAdapter a = adaptor();
        if (a == null) { call.reject("Bu telefonda Bluetooth yok", "BLE_YOK"); return; }
        if (!izinVar()) { call.reject("Bluetooth izni verilmedi", "IZIN"); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth kapalı", "KAPALI"); return; }
        taramayiDurdur(false);
        tarayici = a.getBluetoothLeScanner();
        if (tarayici == null) { call.reject("Tarayıcı açılamadı", "TARAYICI"); return; }
        int sure = Math.max(2000, Math.min(30000, call.getInt("sure", 10000)));
        sonGorulen.clear();
        taramaCb = new ScanCallback() {
            @Override public void onScanResult(int callbackType, ScanResult r) { ana.post(() -> cihazBildir(r)); }
            @Override public void onBatchScanResults(List<ScanResult> l) { ana.post(() -> { for (ScanResult r : l) cihazBildir(r); }); }
            @Override public void onScanFailed(int kod) { ana.post(() -> { JSObject o = new JSObject(); o.put("hata", "Tarama başlatılamadı (" + kod + ")"); taramayiDurdur(false); notifyListeners("taramaBitti", o); }); }
        };
        ScanSettings ayar = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
        try { tarayici.startScan(null, ayar, taramaCb); }
        catch (SecurityException e) { call.reject("Bluetooth izni verilmedi", "IZIN"); return; }
        taramaBitir = () -> { taramayiDurdur(false); notifyListeners("taramaBitti", new JSObject()); };
        ana.postDelayed(taramaBitir, sure);
        call.resolve();
    }

    private void cihazBildir(ScanResult r) {
        if (r == null || r.getDevice() == null) return;
        String adres = r.getDevice().getAddress();
        long simdi = System.currentTimeMillis();
        Long son = sonGorulen.get(adres);
        if (son != null && simdi - son < 1000) return;
        sonGorulen.put(adres, simdi);
        ScanRecord kayit = r.getScanRecord();
        String ad = kayit != null ? kayit.getDeviceName() : null;
        if (ad == null) { try { ad = r.getDevice().getName(); } catch (SecurityException e) { ad = null; } }
        JSArray servisler = new JSArray();
        if (kayit != null && kayit.getServiceUuids() != null) for (ParcelUuid u : kayit.getServiceUuids()) servisler.put(u.getUuid().toString());
        JSObject o = new JSObject();
        o.put("adres", adres);
        o.put("ad", ad == null ? "" : ad);
        o.put("rssi", r.getRssi());
        o.put("servisler", servisler);
        notifyListeners("cihaz", o);
    }

    @PluginMethod
    public void taraDurdur(PluginCall call) { taramayiDurdur(true); call.resolve(); }

    private void taramayiDurdur(boolean bildir) {
        if (taramaBitir != null) { ana.removeCallbacks(taramaBitir); taramaBitir = null; }
        if (tarayici != null && taramaCb != null) { try { tarayici.stopScan(taramaCb); } catch (Exception e) { /* adaptör kapanmış olabilir */ } }
        boolean vardi = taramaCb != null;
        taramaCb = null;
        if (bildir && vardi) notifyListeners("taramaBitti", new JSObject());
    }

    /* ---------------- bağlanma ---------------- */
    @PluginMethod
    public void baglan(PluginCall call) {
        BluetoothAdapter a = adaptor();
        if (a == null) { call.reject("Bu telefonda Bluetooth yok", "BLE_YOK"); return; }
        if (!izinVar()) { call.reject("Bluetooth izni verilmedi", "IZIN"); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth kapalı", "KAPALI"); return; }
        String adres = call.getString("adres");
        if (adres == null || !BluetoothAdapter.checkBluetoothAddress(adres.toUpperCase())) { call.reject("Geçersiz cihaz adresi", "ADRES"); return; }
        istenenMtu = Math.max(23, Math.min(517, call.getInt("mtu", 247)));
        taramayiDurdur(false);
        kapat();
        if (bekleyenBaglan != null) { bekleyenBaglan.reject("Yeni bağlantı başladı", "IPTAL"); bekleyenBaglan = null; }
        elle = false;
        bekleyenBaglan = call;
        ozellikler = new JSObject();
        BluetoothDevice d = a.getRemoteDevice(adres.toUpperCase());
        try {
            gatt = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? d.connectGatt(getContext(), false, cb, BluetoothDevice.TRANSPORT_LE)
                : d.connectGatt(getContext(), false, cb);
        } catch (SecurityException e) { bekleyenBaglan = null; call.reject("Bluetooth izni verilmedi", "IZIN"); return; }
        if (gatt == null) { bekleyenBaglan = null; call.reject("Bağlantı başlatılamadı", "GATT"); return; }
        baglanmaZamanAsimi = () -> baglanmaBasarisiz("Saat yanıt vermedi (zaman aşımı)");
        ana.postDelayed(baglanmaZamanAsimi, BAGLANMA_SURESI);
    }

    private void baglanmaBasarisiz(String neden) {
        if (baglanmaZamanAsimi != null) { ana.removeCallbacks(baglanmaZamanAsimi); baglanmaZamanAsimi = null; }
        PluginCall c = bekleyenBaglan; bekleyenBaglan = null;
        kapat();
        if (c != null) c.reject(neden, "BAGLANTI");
    }

    private void baglandi() {
        if (baglanmaZamanAsimi != null) { ana.removeCallbacks(baglanmaZamanAsimi); baglanmaZamanAsimi = null; }
        bagli = true;
        PluginCall c = bekleyenBaglan; bekleyenBaglan = null;
        if (c == null) return;
        JSObject o = new JSObject();
        o.put("mtu", mtu);
        o.put("ozellikler", ozellikler);
        o.put("tani", tani);
        c.resolve(o);
    }

    private final BluetoothGattCallback cb = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(BluetoothGatt g, int status, int yeni) {
            ana.post(() -> {
                if (g != gatt) { try { g.close(); } catch (Exception e) { /* */ } return; }
                if (yeni == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                    // FitPro saatleri 20 baytlık parçalarla çalışır: 23 istenirse MTU anlaşması hiç yapılmaz
                    if (istenenMtu <= 23 || !g.requestMtu(istenenMtu)) { mtu = 23; if (!g.discoverServices()) baglanmaBasarisiz("Servisler okunamadı"); }
                } else if (yeni == BluetoothProfile.STATE_DISCONNECTED || status != BluetoothGatt.GATT_SUCCESS) {
                    boolean oncedenBagli = bagli;
                    if (bekleyenBaglan != null) { baglanmaBasarisiz("Bağlanılamadı (durum " + status + ")"); return; }
                    kapat();
                    if (oncedenBagli && !elle) {
                        JSObject o = new JSObject();
                        o.put("durum", "koptu");
                        o.put("kod", status);
                        o.put("neden", status == 8 ? "Saat menzil dışına çıktı" : "Saatle bağlantı koptu");
                        notifyListeners("baglanti", o);
                    }
                }
            });
        }

        @Override
        public void onMtuChanged(BluetoothGatt g, int yeniMtu, int status) {
            ana.post(() -> {
                if (g != gatt) return;
                mtu = status == BluetoothGatt.GATT_SUCCESS ? yeniMtu : 23;
                if (!g.discoverServices()) baglanmaBasarisiz("Servisler okunamadı");
            });
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int status) {
            ana.post(() -> {
                if (g != gatt) return;
                if (status != BluetoothGatt.GATT_SUCCESS) { baglanmaBasarisiz("Servisler okunamadı (" + status + ")"); return; }
                ozellikler = new JSObject();
                tani = new JSObject();
                for (BluetoothGattService s : g.getServices()) {
                    JSArray l = new JSArray();
                    for (BluetoothGattCharacteristic c : s.getCharacteristics()) l.put(c.getUuid().toString());
                    ozellikler.put(s.getUuid().toString(), l);
                }
                BluetoothGattService nus = g.getService(NUS_SERVIS);
                rx = nus == null ? null : nus.getCharacteristic(NUS_YAZ);
                tx = nus == null ? null : nus.getCharacteristic(NUS_DINLE);
                BluetoothGattService bs = g.getService(BATARYA_SERVIS);
                bat = bs == null ? null : bs.getCharacteristic(BATARYA_SEVIYE);
                if (rx != null) tani.put("rxOzellik", rx.getProperties());
                if (tx != null) tani.put("txOzellik", tx.getProperties());
                if (tx != null) bildirimAc(tx);
                if (bat != null && (bat.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0) bildirimAc(bat);
                kuyrugaEkle(new Islem(() -> { baglandi(); ana.post(SaatBaglanti.this::islemBitti); return true; }, null, "baglandi"));
            });
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            ana.post(() -> {
                try { if (NUS_DINLE.equals(d.getCharacteristic().getUuid())) tani.put("abonelik", status); } catch (Exception e) { /* */ }
                islemBitti();
            });
        }

        @Override
        public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            ana.post(() -> {
                Islem i = simdiki;
                if (i != null && i.call != null && "yaz".equals(i.tur)) {
                    if (status == BluetoothGatt.GATT_SUCCESS) i.call.resolve(); else i.call.reject("Saat yazmayı reddetti (" + status + ")", "YAZMA");
                }
                islemBitti();
            });
        }

        @Override
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] deger, int status) {
            ana.post(() -> okundu(c, deger, status));
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            final byte[] deger = c.getValue();
            ana.post(() -> okundu(c, deger, status));
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] deger) {
            ana.post(() -> degisti(c, deger));
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            final byte[] deger = c.getValue();
            ana.post(() -> degisti(c, deger));
        }
    };

    private void okundu(BluetoothGattCharacteristic c, byte[] deger, int status) {
        Islem i = simdiki;
        if (i != null && i.call != null && "batarya".equals(i.tur)) {
            if (status == BluetoothGatt.GATT_SUCCESS && deger != null && deger.length > 0) {
                JSObject o = new JSObject(); o.put("yuzde", deger[0] & 0xff); i.call.resolve(o);
            } else i.call.reject("Batarya okunamadı", "BATARYA");
        }
        islemBitti();
    }

    private void degisti(BluetoothGattCharacteristic c, byte[] deger) {
        if (deger == null) return;
        if (NUS_DINLE.equals(c.getUuid())) {
            JSObject o = new JSObject(); o.put("veri", Base64.encodeToString(deger, Base64.NO_WRAP)); notifyListeners("veri", o);
        } else if (BATARYA_SEVIYE.equals(c.getUuid()) && deger.length > 0) {
            JSObject o = new JSObject(); o.put("yuzde", deger[0] & 0xff); notifyListeners("batarya", o);
        }
    }

    @SuppressWarnings("deprecation")
    private void bildirimAc(BluetoothGattCharacteristic c) {
        final BluetoothGattCharacteristic hedef = c;
        kuyrugaEkle(new Islem(() -> {
            BluetoothGatt g = gatt;
            if (g == null) return false;
            UUID s = hedef.getService().getUuid();
            if (FIRMWARE_SERVIS.equals(s)) return false;   // savunma: firmware servisine tanımlayıcı da yazılmaz
            if (!g.setCharacteristicNotification(hedef, true)) return false;
            BluetoothGattDescriptor d = hedef.getDescriptor(CCCD);
            if (d == null) { ana.post(this::islemBitti); return true; }
            // Özellik yalnız "gösterge" (indicate) destekliyorsa bildirim (notify) değeri saat tarafından reddedilir
            int pr = hedef.getProperties();
            byte[] v = (pr & BluetoothGattCharacteristic.PROPERTY_NOTIFY) == 0 && (pr & BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0
                ? BluetoothGattDescriptor.ENABLE_INDICATION_VALUE : BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
            if (Build.VERSION.SDK_INT >= 33) return g.writeDescriptor(d, v) == BluetoothStatusCodes.SUCCESS;
            d.setValue(v);
            return g.writeDescriptor(d);
        }, null, "bildirim"));
    }

    /* ---------------- işlem kuyruğu ---------------- */
    private void kuyrugaEkle(Islem i) { kuyruk.add(i); if (simdiki == null) sonraki(); }

    private void sonraki() {
        if (simdiki != null) return;
        simdiki = kuyruk.poll();
        if (simdiki == null) return;
        boolean ok;
        try { ok = simdiki.is.basla(); } catch (SecurityException e) { ok = false; }
        if (!ok) {
            if (simdiki.call != null) simdiki.call.reject("İşlem başlatılamadı", "ISLEM");
            simdiki = null;
            ana.post(this::sonraki);
            return;
        }
        islemZamanAsimi = () -> { Islem i = simdiki; if (i != null && i.call != null) i.call.reject("Saat yanıt vermedi", "ZAMAN"); islemBitti(); };
        ana.postDelayed(islemZamanAsimi, ISLEM_SURESI);
    }

    private void islemBitti() {
        if (islemZamanAsimi != null) { ana.removeCallbacks(islemZamanAsimi); islemZamanAsimi = null; }
        simdiki = null;
        sonraki();
    }

    /* ---------------- yazma / okuma ---------------- */
    @PluginMethod
    public void yaz(PluginCall call) {
        if (!bagli || gatt == null || rx == null) { call.reject("Saat bağlı değil", "BAGLI_DEGIL"); return; }
        if (!yazilabilir(rx.getService().getUuid(), rx.getUuid())) { call.reject("Bu özelliğe yazma izni yok", "GUVENLIK"); return; }
        byte[] veri;
        try { veri = Base64.decode(call.getString("veri", ""), Base64.DEFAULT); } catch (IllegalArgumentException e) { call.reject("Geçersiz veri", "VERI"); return; }
        if (veri.length == 0) { call.reject("Boş veri", "VERI"); return; }
        if (veri.length > mtu - 3) { call.reject("Paket " + veri.length + " bayt, bağlantı en çok " + (mtu - 3) + " bayt taşır", "MTU"); return; }
        final byte[] p = veri;
        final BluetoothGattCharacteristic hedef = rx;
        final boolean yanitsiz = Boolean.TRUE.equals(call.getBoolean("yanitsiz", false));
        kuyrugaEkle(new Islem(() -> {
            BluetoothGatt g = gatt;
            if (g == null || !yazilabilir(hedef.getService().getUuid(), hedef.getUuid())) return false;
            int pr = hedef.getProperties();
            boolean yanitli = (pr & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0;
            boolean yanitsizVar = (pr & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0;
            int tur = (yanitsiz && yanitsizVar) || !yanitli ? BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE : BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT;
            return yazGatt(g, hedef, p, tur);
        }, call, "yaz"));
    }

    @SuppressWarnings("deprecation")
    private static boolean yazGatt(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] p, int tur) {
        if (Build.VERSION.SDK_INT >= 33) return g.writeCharacteristic(c, p, tur) == BluetoothStatusCodes.SUCCESS;
        c.setWriteType(tur);
        c.setValue(p);
        return g.writeCharacteristic(c);
    }

    @PluginMethod
    public void bataryaOku(PluginCall call) {
        if (!bagli || gatt == null) { call.reject("Saat bağlı değil", "BAGLI_DEGIL"); return; }
        if (bat == null) { call.resolve(new JSObject()); return; }   // batarya servisi yok: yüzde gönderilmez
        final BluetoothGattCharacteristic hedef = bat;
        kuyrugaEkle(new Islem(() -> { BluetoothGatt g = gatt; return g != null && g.readCharacteristic(hedef); }, call, "batarya"));
    }

    @PluginMethod
    public void kes(PluginCall call) {
        elle = true;
        if (bekleyenBaglan != null) { bekleyenBaglan.reject("Vazgeçildi", "IPTAL"); bekleyenBaglan = null; }
        if (baglanmaZamanAsimi != null) { ana.removeCallbacks(baglanmaZamanAsimi); baglanmaZamanAsimi = null; }
        BluetoothGatt g = gatt;
        if (g != null) { try { g.disconnect(); } catch (Exception e) { /* */ } }
        ana.postDelayed(this::kapat, 400);
        call.resolve();
    }

    private void kapat() {
        bagli = false;
        rx = null; tx = null; bat = null;
        while (!kuyruk.isEmpty()) { Islem i = kuyruk.poll(); if (i != null && i.call != null) i.call.reject("Bağlantı kapandı", "KAPANDI"); }
        if (simdiki != null && simdiki.call != null) simdiki.call.reject("Bağlantı kapandı", "KAPANDI");
        simdiki = null;
        if (islemZamanAsimi != null) { ana.removeCallbacks(islemZamanAsimi); islemZamanAsimi = null; }
        BluetoothGatt g = gatt; gatt = null;
        if (g != null) { try { g.close(); } catch (Exception e) { /* */ } }
    }

    @Override
    protected void handleOnDestroy() {
        taramayiDurdur(false);
        elle = true;
        kapat();
        super.handleOnDestroy();
    }
}
