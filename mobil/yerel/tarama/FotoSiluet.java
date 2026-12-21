package com.cizimatolyesi.app;
import java.util.List;
/** Calibrated silhouette hull, not dense stereo or measured concavities. */
public final class FotoSiluet {
    public static final class Bakis {
        final int w,h; final float fx,fy,cx,cy; final float[] kd; final boolean[] maske;
        public Bakis(int w,int h,float fx,float fy,float cx,float cy,float[] kd,boolean[] maske){
            if(w<1||h<1||(long)w*h>1000000||maske.length!=w*h||kd.length!=16||!(fx>0)||!(fy>0)||!Float.isFinite(fx)||!Float.isFinite(fy)||!Float.isFinite(cx)||!Float.isFinite(cy))throw new IllegalArgumentException("kamera/maske");
            for(float v:kd)if(!Float.isFinite(v))throw new IllegalArgumentException("kamera pozu");
            this.w=w;this.h=h;this.fx=fx;this.fy=fy;this.cx=cx;this.cy=cy;this.kd=kd;this.maske=maske;
        }
        public int piksel(float X,float Y,float Z){
            float x=X-kd[12],y=Y-kd[13],z=Z-kd[14],d=-(kd[8]*x+kd[9]*y+kd[10]*z);
            if(!(d>.05f))return -1;
            float u=fx*(kd[0]*x+kd[1]*y+kd[2]*z)/d+cx,v=cy-fy*(kd[4]*x+kd[5]*y+kd[6]*z)/d;
            return u>=0&&u<w&&v>=0&&v<h?(int)v*w+(int)u:-1;
        }
    }
    public static int yon(float[] kd,float[] p){
        double x=kd[12]-p[0],z=kd[14]-p[2];
        if(Math.hypot(x,z)<.025)return -1;
        return ((int)Math.floor((Math.atan2(z,x)+Math.PI)*8/(2*Math.PI)))%8;
    }
    public static boolean ust(float[] kd,float[] p){return kd[13]-p[1]>.4*Math.hypot(kd[12]-p[0],kd[14]-p[2]);}
    public static YuzeyAgi cikar(TsdfHacim sinir,List<Bakis> bakis,int N){
        if(sinir.nesneHedefi==null||bakis.size()<8||bakis.size()>32||N<32||N>64)throw new IllegalArgumentException("yetersiz fotoğraf/hacim");
        int yonler=0,ustler=0;
        for(Bakis b:bakis){int y=yon(b.kd,sinir.nesneHedefi);if(y>=0){yonler|=1<<y;if(ust(b.kd,sinir.nesneHedefi))ustler|=1<<y;}}
        if(Integer.bitCount(yonler)<6||Integer.bitCount(ustler)<2)throw new IllegalArgumentException("çevre ve üst görünüşler eksik");
        float kenar=sinir.nx*sinir.voksel,v=kenar/N;
        TsdfHacim h=new TsdfHacim(sinir.ox+kenar/2,sinir.oy+kenar/2,sinir.oz+kenar/2,kenar,v,v);
        int dolu=0,gerekli=(int)Math.ceil(bakis.size()*.90);
        for(int k=0;k<h.nz;k++)for(int j=0;j<h.ny;j++)for(int i=0;i<h.nx;i++){
            if(Thread.currentThread().isInterrupted())throw new IllegalStateException("iptal");
            float X=h.ox+(i+.5f)*v,Y=h.oy+(j+.5f)*v,Z=h.oz+(k+.5f)*v;
            int oy=0,gec=0;
            if(Y>=sinir.zeminY-.008f)for(Bakis b:bakis){int p=b.piksel(X,Y,Z);gec++;if(p>=0&&b.maske[p])oy++;if(oy+bakis.size()-gec<gerekli)break;}
            boolean ic=oy>=gerekli;
            if(ic&&(i==0||k==0||j==0||i==h.nx-1||k==h.nz-1||j==h.ny-1))throw new IllegalArgumentException("siluet kutu sınırına taşıyor");
            int q=h.indis(i,j,k);h.d[q]=ic?-v/2:v/2;h.w[q]=1;if(ic)dolu++;
        }
        if(dolu<30)throw new IllegalArgumentException("ortak hacim yok");
        YuzeyAgi ag=YuzeyAgi.cikar(h,1,true);
        if(ag.ucgenSayisi<50)throw new IllegalArgumentException("yetersiz ağ");
        return ag;
    }
}
