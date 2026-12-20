package com.cizimatolyesi.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Only foreground, explicit start, no permissions for standard motion sensors.
@CapacitorPlugin(name = "TelefonSensor")
public class TelefonSensor extends Plugin implements SensorEventListener {
    private SensorManager sm;
    private boolean active;
    private float[] acc, gyro, mag, orientation;
    private long atOrientation;
    private long atAcc, atGyro, atMag, lastVibration;
    @Override public void load() { sm = (SensorManager)getContext().getSystemService(Context.SENSOR_SERVICE); }
    private Sensor sensor(int type) { return sm == null ? null : sm.getDefaultSensor(type); }
    private boolean register(int type) { Sensor s = sensor(type); return s != null && sm.registerListener(this,s,SensorManager.SENSOR_DELAY_GAME); }
    private void clear() { if(sm != null)sm.unregisterListener(this); active=false; acc=gyro=mag=orientation=null; atAcc=atGyro=atMag=atOrientation=0; }
    private void ui(Runnable r) { getActivity().runOnUiThread(r); }
    @PluginMethod public void baslat(PluginCall call) { ui(()->{
        clear();
        if(!getActivity().hasWindowFocus()){call.reject("Uygulama ön planda değil");return;}
        boolean a=register(Sensor.TYPE_ACCELEROMETER),g=register(Sensor.TYPE_GYROSCOPE),m=register(Sensor.TYPE_MAGNETIC_FIELD);
        boolean r=register(Sensor.TYPE_GAME_ROTATION_VECTOR);
        if(!r)r=register(Sensor.TYPE_ROTATION_VECTOR);
        active=a||g||m||r;
        JSObject o=new JSObject();o.put("aktif",active);call.resolve(o);
    }); }
    @PluginMethod public void durdur(PluginCall call) { ui(()->{clear();call.resolve();}); }
    @Override public void onSensorChanged(SensorEvent e) {
        if(!active||e.values.length<3)return;
        float[] v=new float[]{e.values[0],e.values[1],e.values[2]};
        for(float x:v)if(!Float.isFinite(x))return;
        long now=SystemClock.elapsedRealtime();
        switch(e.sensor.getType()){
            case Sensor.TYPE_ACCELEROMETER: acc=v;atAcc=now;break;
            case Sensor.TYPE_GYROSCOPE: for(int i=0;i<3;i++)v[i]=(float)Math.toDegrees(v[i]);gyro=v;atGyro=now;break;
            case Sensor.TYPE_MAGNETIC_FIELD: mag=v;atMag=now;break;
            case Sensor.TYPE_GAME_ROTATION_VECTOR:
            case Sensor.TYPE_ROTATION_VECTOR:
                float[] q=new float[4]; SensorManager.getQuaternionFromVector(q,e.values);
                for(float x:q)if(!Float.isFinite(x))return;
                orientation=new float[]{q[1],q[2],q[3],q[0]}; atOrientation=now;break;
        }
    }
    @Override public void onAccuracyChanged(Sensor s,int a){}
    private void putFresh(JSObject o,String k,float[] v,long at,long now){
        if(v==null||now-at>1500)return;
        try {
            JSArray a=new JSArray();
            for(float x:v)a.put((double)x);
            o.put(k,a);
        } catch (org.json.JSONException ex) {
            // Invalid numeric sample: omit this axis set instead of inventing values.
        }
    }
    @PluginMethod public void oku(PluginCall call){ui(()->{
        if(!getActivity().hasWindowFocus())clear();
        JSObject o=new JSObject();o.put("aktif",active);long now=SystemClock.elapsedRealtime();
        if(active){putFresh(o,"ivme",acc,atAcc,now);putFresh(o,"jiroskop",gyro,atGyro,now);putFresh(o,"manyetik",mag,atMag,now);
            if(now-atOrientation<=300){putFresh(o,"yonelim",orientation,atOrientation,now);if(orientation!=null)o.put("yonelimT",atOrientation);}
            o.put("ivmeT",atAcc);o.put("jiroskopT",atGyro);}
        call.resolve(o);
    });}
    @PluginMethod public void bilgi(PluginCall call){ui(()->{
        JSObject o=new JSObject();o.put("model",Build.MANUFACTURER+" "+Build.MODEL);o.put("android",Build.VERSION.RELEASE);
        o.put("ivme",sensor(Sensor.TYPE_ACCELEROMETER)!=null);o.put("jiroskop",sensor(Sensor.TYPE_GYROSCOPE)!=null);o.put("manyetik",sensor(Sensor.TYPE_MAGNETIC_FIELD)!=null);
        o.put("yonelim",sensor(Sensor.TYPE_GAME_ROTATION_VECTOR)!=null||sensor(Sensor.TYPE_ROTATION_VECTOR)!=null);
        BatteryManager b=(BatteryManager)getContext().getSystemService(Context.BATTERY_SERVICE);
        if(b!=null){int p=b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);if(p>=0&&p<=100)o.put("pil",p);}
        call.resolve(o);
    });}
    @PluginMethod public void titret(PluginCall call){ui(()->{
        JSObject o=new JSObject();Vibrator v=(Vibrator)getContext().getSystemService(Context.VIBRATOR_SERVICE);long now=SystemClock.elapsedRealtime();
        boolean ok=getActivity().hasWindowFocus()&&v!=null&&v.hasVibrator()&&now-lastVibration>=1500;
        if(ok){lastVibration=now;v.vibrate(VibrationEffect.createOneShot(180,VibrationEffect.DEFAULT_AMPLITUDE));}
        o.put("ok",ok);call.resolve(o);
    });}
    @Override protected void handleOnPause(){clear();super.handleOnPause();}
    @Override protected void handleOnDestroy(){clear();super.handleOnDestroy();}
}
