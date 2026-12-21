package com.cizimatolyesi.app;

import android.graphics.Bitmap;
import org.opencv.android.OpenCVLoader;
import org.opencv.android.Utils;
import org.opencv.core.Core;
import org.opencv.core.CvType;
import org.opencv.core.Mat;
import org.opencv.core.MatOfKeyPoint;
import org.opencv.core.MatOfDouble;
import org.opencv.core.Size;
import org.opencv.features2d.ORB;
import org.opencv.imgproc.Imgproc;

/** Yerel RGB kalite tanısı. ORB sayısı geometri veya doğruluk kanıtı değildir. */
public final class TaramaOpenCV implements AutoCloseable {
    private final ORB orb;
    private boolean kapali;
    private TaramaOpenCV() { orb=ORB.create(600); }
    public static TaramaOpenCV ac() {
        try { return OpenCVLoader.initLocal()?new TaramaOpenCV():null; }
        catch (RuntimeException | LinkageError e) { return null; }
    }
    public static final class Olcum {
        public final double netlik, asiri;
        public final int ozellik;
        Olcum(double netlik,double asiri,int ozellik) {this.netlik=netlik;this.asiri=asiri;this.ozellik=ozellik;}
        // Low texture alone is NOT a reason to reject a silhouette. Reject near total loss of grayscale detail.
        public boolean reddet(){return asiri>=.90 && netlik<12.;}
    }
    public Olcum olc(Bitmap bm,boolean[] sec) {
        if(kapali || bm.getWidth()*bm.getHeight()!=sec.length)throw new IllegalArgumentException("maske boyutu");
        int w=bm.getWidth(),h=bm.getHeight();
        Mat rgba=new Mat(),gray=new Mat(),mask=new Mat(h,w,CvType.CV_8UC1),inner=new Mat(),kernel=new Mat(),lap=new Mat(),hi=new Mat(),lo=new Mat(),bad=new Mat(),desc=new Mat();
        MatOfKeyPoint key=new MatOfKeyPoint();MatOfDouble mean=new MatOfDouble(),std=new MatOfDouble();
        try {
            byte[] m=new byte[sec.length];int adet=0;
            for(int i=0;i<sec.length;i++)if(sec[i]){m[i]=(byte)255;adet++;}
            if(adet==0)throw new IllegalArgumentException("boş maske");
            mask.put(0,0,m);
            Utils.bitmapToMat(bm,rgba);
            Imgproc.cvtColor(rgba,gray,Imgproc.COLOR_RGBA2GRAY);
            // Exclude the outer mask edge from sharpness and ORB metrics so the background does not dominate.
            Mat k=Imgproc.getStructuringElement(Imgproc.MORPH_RECT,new Size(3,3));try{k.copyTo(kernel);}finally{k.release();}
            Imgproc.erode(mask,inner,kernel);
            if(Core.countNonZero(inner)<20)mask.copyTo(inner);
            Imgproc.Laplacian(gray,lap,CvType.CV_64F);
            Core.meanStdDev(lap,mean,std,inner);
            double sd=std.toArray()[0];
            Imgproc.threshold(gray,hi,249,255,Imgproc.THRESH_BINARY);
            Imgproc.threshold(gray,lo,5,255,Imgproc.THRESH_BINARY_INV);
            Core.bitwise_or(hi,lo,bad);Core.bitwise_and(bad,inner,bad);
            double oran=(double)Core.countNonZero(bad)/Math.max(1,Core.countNonZero(inner));
            orb.detectAndCompute(gray,inner,key,desc);
            return new Olcum(sd*sd,oran,(int)key.total());
        } finally {
            rgba.release();gray.release();mask.release();inner.release();kernel.release();lap.release();hi.release();lo.release();bad.release();desc.release();key.release();mean.release();std.release();
        }
    }
    @Override public void close(){if(!kapali){kapali=true;orb.clear();}}
}
