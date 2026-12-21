package com.cizimatolyesi.app;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.PowerManager;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.segmentation.subject.Subject;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenter;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.concurrent.TimeUnit;
/** Local ML Kit masks from calibrated RGB frames. First model download may be required. */
public final class YerelFotoSiluet {
    public static final class Sonuc {public YuzeyAgi ag;public int kabul,red;public String neden=""; public boolean opencv;public int cvOlculen,cvRed,cvHata,cvOzellik;public int samDeneme,samKabul;public String samDurum="ISTENMEDI";public double cvNetlikToplam;}
    public static Sonuc isle(android.content.Context ctx,File klasor,JSONArray kareler,TsdfHacim h,TaramaProfil profil,PowerManager pm){
        Sonuc r=new Sonuc();
        if(h.nesneHedefi==null){r.neden="10/15 cm hedef seçilmeli";return r;}
        ArrayList<FotoSiluet.Bakis> gorus=new ArrayList<>();int[] say=new int[16];
        long son=android.os.SystemClock.elapsedRealtime()+60000;
        SubjectSegmenter ayirici=null;
        TaramaMobileSAM sam=null;boolean samAcildi=false;
        TaramaOpenCV cv=TaramaOpenCV.ac();r.opencv=cv!=null;
        try{
            ayirici=SubjectSegmentation.getClient(new SubjectSegmenterOptions.Builder().enableMultipleSubjects(new SubjectSegmenterOptions.SubjectResultOptions.Builder().enableConfidenceMask().build()).build());
            int sinir=profil.ad.equals("UST")?32:24;
            for(int n=0;n<kareler.length()&&gorus.size()<sinir;n++){
                if(android.os.SystemClock.elapsedRealtime()>son||Thread.currentThread().isInterrupted())break;
                if(android.os.Build.VERSION.SDK_INT>=29&&pm!=null&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_MODERATE)throw new IllegalStateException("ısı sınırı");
                JSONObject k=kareler.getJSONObject(n);JSONArray p=k.getJSONArray("kamera_dunya_gl");
                float[] kd=new float[16];for(int i=0;i<16;i++)kd[i]=(float)p.getDouble(i);
                int y=FotoSiluet.yon(kd,h.nesneHedefi);if(y<0)continue;
                int dilim=y+(FotoSiluet.ust(kd,h.nesneHedefi)?8:0);if(say[dilim]>=2)continue;
                String ad=k.getString("dosya");if(!ad.matches("k[0-9]+\\.jpg"))continue;
                File dosya=new File(klasor,ad);if(!dosya.isFile()){r.red++;continue;}
                BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;BitmapFactory.decodeFile(dosya.getPath(),o);
                int W=o.outWidth,H=o.outHeight;
                if(W!=k.getInt("genislik")||H!=k.getInt("yukseklik")||W<=0||H<=0){r.red++;continue;}
                o.inJustDecodeBounds=false;o.inSampleSize=1;while(Math.max(W,H)/o.inSampleSize>960)o.inSampleSize*=2;
                Bitmap ham=BitmapFactory.decodeFile(dosya.getPath(),o);if(ham==null){r.red++;continue;}
                float s=Math.min(1f,640f/Math.max(ham.getWidth(),ham.getHeight()));
                Bitmap bm=Bitmap.createScaledBitmap(ham,Math.max(1,Math.round(ham.getWidth()*s)),Math.max(1,Math.round(ham.getHeight()*s)),true);
                int w=bm.getWidth(),hg=bm.getHeight();float sx=(float)w/W,sy=(float)hg/H;
                float fx=(float)k.getDouble("fx")*sx,fy=(float)k.getDouble("fy")*sy,cx=(float)k.getDouble("cx")*sx,cy=(float)k.getDouble("cy")*sy;
                FotoSiluet.Bakis bak=new FotoSiluet.Bakis(w,hg,fx,fy,cx,cy,kd,new boolean[w*hg]);
                int hedef=bak.piksel(h.nesneHedefi[0],h.nesneHedefi[1],h.nesneHedefi[2]);
                if(hedef<0){r.red++;continue;}
                int tx=hedef%w,ty=hedef/w;
                java.util.List<Subject> ss=java.util.Collections.emptyList();
                try{ss=Tasks.await(ayirici.process(InputImage.fromBitmap(bm,0)),Math.max(1,Math.min(6000,son-android.os.SystemClock.elapsedRealtime())),TimeUnit.MILLISECONDS).getSubjects();}
                catch(java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException ex){ /* optional MobileSAM path */ }
                boolean[] sec=null;int eslesen=0;
                for(Subject sb:ss){
                    FloatBuffer mask=sb.getConfidenceMask();int x0=sb.getStartX(),y0=sb.getStartY(),sw=sb.getWidth(),sh=sb.getHeight();
                    if(mask==null||sw<1||sh<1||(long)sw*sh>mask.limit())continue;
                    int dx=tx-x0,dy=ty-y0;if(dx<0||dy<0||dx>=sw||dy>=sh||mask.get(dy*sw+dx)<.5f)continue;
                    boolean[] m=new boolean[w*hg];int adet=0;boolean kenar=false;
                    for(int j=0;j<sh;j++)for(int i=0;i<sw;i++){
                        int x=x0+i,yy=y0+j;if(x<0||yy<0||x>=w||yy>=hg||mask.get(j*sw+i)<.5f)continue;
                        m[yy*w+x]=true;adet++;if(x<2||yy<2||x>=w-2||yy>=hg-2)kenar=true;
                    }
                    if(kenar||adet<Math.max(40,w*hg/1000)||adet>w*hg*.6)continue;
                    sec=m;eslesen++;
                }
                if(eslesen!=1){
                    sec=null;
                    if((profil.ad.equals("REFERANS")||profil.ad.equals("UST")) && r.samDeneme<6 && android.os.SystemClock.elapsedRealtime()+5000<son){
                        if(!samAcildi){samAcildi=true;sam=TaramaMobileSAM.ac(ctx);r.samDurum=sam==null?"MODEL_YOK_VEYA_ACILAMADI":"HAZIR";}
                        if(sam!=null){r.samDeneme++;
                            try{sec=sam.maske(bm,tx,ty);if(sec!=null)r.samKabul++;}
                            catch(Exception | LinkageError ex){r.samDurum="HATA";sam.close();sam=null;}
                        }
                    }
                    if(sec==null){r.red++;continue;}
                }
                if(cv!=null){
                    try {
                        TaramaOpenCV.Olcum o2=cv.olc(bm,sec);
                        r.cvOlculen++;r.cvOzellik+=o2.ozellik;r.cvNetlikToplam+=o2.netlik;
                        if(o2.reddet()){r.cvRed++;r.red++;continue;}
                    } catch(RuntimeException | LinkageError e){r.cvHata++;cv.close();cv=null;}
                }
                gorus.add(new FotoSiluet.Bakis(w,hg,fx,fy,cx,cy,kd,sec));say[dilim]++;r.kabul++;
            }
            if(android.os.Build.VERSION.SDK_INT>=29&&pm!=null&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_MODERATE)throw new IllegalStateException("ısı sınırı");
            r.ag=FotoSiluet.cikar(h,gorus,profil.ad.equals("UST")?64:48);
        }catch(Exception e){r.neden=e.getMessage()==null?e.getClass().getSimpleName():e.getMessage();}
        finally{if(ayirici!=null)ayirici.close();if(cv!=null)cv.close();if(sam!=null)sam.close();}
        return r;
    }
}
