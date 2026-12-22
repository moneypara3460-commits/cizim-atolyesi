package com.cizimatolyesi.app;
import java.util.Arrays;
public final class MobileSAMMaskeTest {
    public static void run(){
        int N=256*256;float[] a=new float[4*N+4];Arrays.fill(a,-5f);
        a[4*N+1]=.95f;a[4*N+2]=.9f;a[4*N+3]=.88f;
        for(int y=60;y<120;y++)for(int x=80;x<160;x++)a[N+y*256+x]=5f; // nesne kenara değmez (kenar maskesi reddedilir)
        boolean[] m=MobileSAMMaske.sec(a,128,64,1024,512,60,45);
        if(m==null||!m[45*128+60]||m[0])throw new AssertionError("MobileSAM unpadding");
        if(MobileSAMMaske.sec(a,128,64,1024,512,2,2)!=null)throw new AssertionError("hedef dışı maske");
        a[4*N+1]=.1f;a[4*N+2]=.1f;a[4*N+3]=.1f;
        if(MobileSAMMaske.sec(a,128,64,1024,512,60,45)!=null)throw new AssertionError("düşük skor");
    }
}
