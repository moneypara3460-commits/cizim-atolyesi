package com.cizimatolyesi.app;
import java.util.ArrayList;
public final class FotoSiluetTest {
    public static void run(){
        TsdfHacim h=new TsdfHacim(0,0,0,.15f,.005f,.03f);h.nesneHedefi=new float[]{0,0,0};
        ArrayList<FotoSiluet.Bakis> b=new ArrayList<>();
        for(int i=0;i<16;i++){
            float[] kd=TaramaCekirdekTest.poz((i%8+.3)*2*Math.PI/8,i<8?.15:.55,.4);
            int w=96,g=96;float f=95;boolean[] m=new boolean[w*g];
            for(int y=0;y<g;y++)for(int x=0;x<w;x++){
                double u=(x+.5-w/2.)/f,v=(g/2.-y-.5)/f;
                double dx=kd[0]*u+kd[4]*v-kd[8],dy=kd[1]*u+kd[5]*v-kd[9],dz=kd[2]*u+kd[6]*v-kd[10];
                double A=dx*dx+dy*dy+dz*dz,B=kd[12]*dx+kd[13]*dy+kd[14]*dz,C=kd[12]*kd[12]+kd[13]*kd[13]+kd[14]*kd[14]-.03*.03;
                m[y*w+x]=B<0&&B*B-A*C>=0;
            }
            b.add(new FotoSiluet.Bakis(w,g,f,f,w/2f,g/2f,kd,m));
        }
        YuzeyAgi a=FotoSiluet.cikar(h,b,48);float lo=Float.MAX_VALUE,hi=-Float.MAX_VALUE;
        for(int i=0;i<a.koseSayisi;i++){lo=Math.min(lo,a.koseler[3*i]);hi=Math.max(hi,a.koseler[3*i]);}
        if(a.ucgenSayisi<100||hi-lo<.05||hi-lo>.075)throw new AssertionError("siluet küre çapı");
        boolean red=false;try{FotoSiluet.cikar(h,b.subList(0,4),48);}catch(IllegalArgumentException e){red=true;}
        if(!red)throw new AssertionError("eksik görünüş reddedilmedi");
        for(FotoSiluet.Bakis k:b)java.util.Arrays.fill(k.maske,true);
        red=false;try{FotoSiluet.cikar(h,b,48);}catch(IllegalArgumentException e){red=true;}
        if(!red)throw new AssertionError("kutuya taşan maske reddedilmedi");
    }
}
