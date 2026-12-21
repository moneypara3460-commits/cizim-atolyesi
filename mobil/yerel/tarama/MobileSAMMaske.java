package com.cizimatolyesi.app;
/** Model output validation and bilinear unpadding; no Android or inference dependency. */
public final class MobileSAMMaske {
    static final int N=256*256;
    public static boolean[] sec(float[] a,int W,int H,int w,int h,int tx,int ty){
        if(a.length!=4*N+4||W<1||H<1||(long)W*H>1000000||w<1||h<1||w>1024||h>1024||tx<0||ty<0||tx>=W||ty>=H)return null;
        int best=-1;float skor=.86f;
        for(int i=1;i<=3;i++){float q=a[4*N+i];if(Float.isFinite(q)&&q>=skor&&q<=1.01f){skor=q;best=i;}}
        if(best<0)return null;
        boolean[] mask=new boolean[W*H];int adet=0,plus=0,minus=0;boolean kenar=false;
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){
            float u=(x+.5f)*w/W/4-.5f,v=(y+.5f)*h/H/4-.5f;
            u=Math.max(0,Math.min(255,u));v=Math.max(0,Math.min(255,v));
            int x0=(int)u,y0=(int)v,x1=Math.min(255,x0+1),y1=Math.min(255,y0+1),off=best*N;
            float dx=u-x0,dy=v-y0;
            float l=(1-dy)*((1-dx)*a[off+y0*256+x0]+dx*a[off+y0*256+x1])+dy*((1-dx)*a[off+y1*256+x0]+dx*a[off+y1*256+x1]);
            if(!Float.isFinite(l))return null;
            if(l>1)plus++;if(l>-1)minus++;
            if(l>0){mask[y*W+x]=true;adet++;if(x<2||y<2||x>=W-2||y>=H-2)kenar=true;}
        }
        if(!mask[ty*W+tx]||kenar||adet<Math.max(40,W*H/1000)||adet>W*H*.6||minus==0||(double)plus/minus<.90)return null;
        return mask;
    }
}
