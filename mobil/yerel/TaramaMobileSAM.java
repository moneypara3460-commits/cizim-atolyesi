package com.cizimatolyesi.app;
import android.content.Context;
import android.graphics.Bitmap;
import ai.onnxruntime.*;
import java.io.*;
import java.nio.FloatBuffer;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;

/** Optional local MobileSAM inference, CPU provider, verified packaged model pair. */
public final class TaramaMobileSAM implements AutoCloseable {
    private static final String ENC="mobile-sam-encoder.onnx", DEC="mobile-sam-decoder.onnx";
    private static final String EH="bee5fb7c94907c8c43677502d4511cd64c58bd9d18038e1735e45f2cf17f4792", DH="20b226be3b52997e60f321bc6f84f415aefa4ef2904dbf0d5e41973db154a6b9";
    private final OrtEnvironment env;private final OrtSession enc,dec;
    private TaramaMobileSAM(OrtEnvironment e,OrtSession a,OrtSession b){env=e;enc=a;dec=b;}
    private static byte[] oku(Context ctx,String ad,int boyut,String hash)throws Exception{
        byte[] b=new byte[boyut];
        try(InputStream in=ctx.getAssets().open("mobilesam/"+ad)){
            int n=0;while(n<b.length){int k=in.read(b,n,b.length-n);if(k<0)throw new IOException("model eksik");n+=k;}
            if(in.read()!=-1)throw new IOException("model boyutu");
        }
        byte[] d=MessageDigest.getInstance("SHA-256").digest(b);StringBuilder s=new StringBuilder();
        for(byte x:d)s.append(String.format(java.util.Locale.ROOT,"%02x",x&255));
        if(!hash.equals(s.toString()))throw new IOException("model SHA-256 uyuşmuyor");
        return b;
    }
    public static TaramaMobileSAM ac(Context ctx){
        OrtSession a=null,b=null;
        try(OrtSession.SessionOptions o=new OrtSession.SessionOptions()){
            OrtEnvironment e=OrtEnvironment.getEnvironment();
            o.setIntraOpNumThreads(2);o.setInterOpNumThreads(1);
            a=e.createSession(oku(ctx,ENC,27982937,EH),o);
            b=e.createSession(oku(ctx,DEC,16462477,DH),o);
            if(!a.getInputNames().equals(Collections.singleton("image"))||!a.getOutputNames().equals(Collections.singleton("embedding"))||
                !b.getInputNames().equals(new java.util.HashSet<>(java.util.Arrays.asList("embedding","points")))||!b.getOutputNames().equals(Collections.singleton("masks")))throw new IOException("model sözleşmesi");
            return new TaramaMobileSAM(e,a,b);
        }catch(Exception | LinkageError ex){kapat(a);kapat(b);return null;}
    }
    private static void kapat(OrtSession s){if(s!=null)try{s.close();}catch(Exception ignored){}}
    public boolean[] maske(Bitmap bm,int tx,int ty)throws OrtException{
        int W=bm.getWidth(),H=bm.getHeight();float scale=1024f/Math.max(W,H);
        int w=Math.round(W*scale),h=Math.round(H*scale);
        Bitmap im=Bitmap.createScaledBitmap(bm,w,h,true);
        int[] px=new int[w*h];im.getPixels(px,0,w,0,0,w,h);if(im!=bm)im.recycle();
        int plane=1024*1024;float[] data=new float[3*plane];
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            int p=px[y*w+x],i=y*1024+x;
            data[i]=((p>>16&255)-123.675f)/58.395f;
            data[plane+i]=((p>>8&255)-116.28f)/57.12f;
            data[2*plane+i]=((p&255)-103.53f)/57.375f;
        }
        try(OnnxTensor input=OnnxTensor.createTensor(env,FloatBuffer.wrap(data),new long[]{1,3,1024,1024});
            OrtSession.Result e=enc.run(Collections.singletonMap("image",input));
            OnnxTensor points=OnnxTensor.createTensor(env,FloatBuffer.wrap(new float[]{(tx+.5f)*w/W,(ty+.5f)*h/H,1,0,0,-1}),new long[]{1,2,3})){
            HashMap<String,OnnxTensor> m=new HashMap<>();m.put("embedding",(OnnxTensor)e.get(0));m.put("points",points);
            try(OrtSession.Result r=dec.run(m)){
                FloatBuffer buf=((OnnxTensor)r.get(0)).getFloatBuffer();
                if(buf.remaining()!=4*256*256+4)return null;
                float[] out=new float[buf.remaining()];buf.get(out);
                return MobileSAMMaske.sec(out,W,H,w,h,tx,ty);
            }
        }
    }
    @Override public void close(){kapat(enc);kapat(dec);}
}
