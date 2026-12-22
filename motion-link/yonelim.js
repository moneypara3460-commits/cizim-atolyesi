// Common phone / Wear OS orientation contract. Quaternion [x,y,z,w], device -> world;
// t is a source-monotonic millisecond timestamp; acceleration m/s², gyro °/s.
// Real and simulated sources are deliberately never interchangeable.
const RAD=180/Math.PI, dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function normalize(q){
  if(!vec(q,4))return null;
  const n=Math.hypot(...q);
  return n>=0.8&&n<=1.2?q.map(x=>x/n):null;
}
export function inverse(q){return [-q[0],-q[1],-q[2],q[3]];}
export function multiply(a,b){
  const [x,y,z,w]=a,[X,Y,Z,W]=b;
  return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];
}
export function angle(q){return 2*Math.acos(clamp(Math.abs(q[3]),0,1))*RAD;}
export function slerp(a,b,k){
  let d=dot(a,b);
  if(d<0){b=b.map(x=>-x);d=-d;}
  if(d>0.9995)return normalize(a.map((x,i)=>x+k*(b[i]-x)));
  const t=Math.acos(clamp(d,-1,1)),s=Math.sin(t);
  return normalize(a.map((x,i)=>(x*Math.sin((1-k)*t)+b[i]*Math.sin(k*t))/s));
}
export function measurements(q,reference){
  const [x,y,z,w]=q;
  const gx=2*(x*z-w*y),gy=2*(y*z+w*x),gz=1-2*(x*x+y*y);
  const tilt=Math.acos(clamp(gz,-1,1))*RAD;
  return {x:Math.asin(clamp(gx,-1,1))*RAD,y:Math.asin(clamp(gy,-1,1))*RAD,
    tilt,level:tilt<=1,relative:reference?angle(multiply(inverse(reference),q)):null};
}
export class OrientationEngine {
  constructor(source){
    if(!['phone','wear','wear-sim'].includes(source))throw Error('Bilinmeyen sensör kaynağı');
    this.source=source;this.reset();
  }
  reset(){this.t=null;this.q=null;this.reference=null;this.samples=null;this.lastApplied=null;}
  calibrate(){this.reference=null;this.lastApplied=null;this.samples=[];}
  cancelCalibration(){this.samples=null;}
  rebase(){this.lastApplied=null;}
  feed(s){
    if(!s||s.source!==this.source||!Number.isFinite(s.t))return null;
    const q=normalize(s.q);
    if(!q||this.t!==null&&s.t<=this.t)return null;
    const dt=this.t===null?0:s.t-this.t;
    // A gap invalidates the old reference and any partial calibration window.
    // If the user is still calibrating, start a NEW stationary window, never reuse old samples.
    const interrupted=dt>400&&this.samples!==null;
    if(dt>400){this.reset();if(interrupted)this.calibrate();}
    this.t=s.t;
    this.q=this.q?slerp(this.q,q,1-Math.exp(-dt/100)):q;
    let calibration=null;
    if(this.samples){
      const a=this.samples;
      const stationary=vec(s.gyro,3)&&Math.hypot(...s.gyro)<=3&&vec(s.acc,3)&&Math.abs(Math.hypot(...s.acc)-9.81)<=0.6;
      if(!stationary||(a.length&&angle(multiply(inverse(a[0].q),q))>2)){
        this.samples=null;calibration='moving';
      }else{
        a.push({q,t:s.t});
        if(a.length>=8&&s.t-a[0].t>=950){ // süre esas; ağır modelde okuma seyrekleşse de tamamlanır
          let mean=a[0].q;
          for(let i=1;i<a.length;i++)mean=slerp(mean,a[i].q,1/(i+1));
          this.reference=mean;this.q=mean;this.samples=null;this.lastApplied=null;calibration='ok';
        }else calibration=interrupted?'restarted':'waiting';
      }
    }
    const stable=vec(s.acc,3)&&Math.abs(Math.hypot(...s.acc)-9.81)<=0.6&&vec(s.gyro,3)&&Math.hypot(...s.gyro)<=3;
    return {calibration,calibrated:!!this.reference,stable,measure:measurements(this.q,this.reference)};
  }
  delta(){
    if(!this.reference||!this.q)return null;
    if(!this.lastApplied){this.lastApplied=this.q;return null;}
    const d=normalize(multiply(inverse(this.lastApplied),this.q));
    if(!d)return null;
    const a=angle(d);
    if(a<0.2)return null;
    this.lastApplied=this.q;
    // A discontinuity is never sent to CAD.
    return a>35?null:d;
  }
}
export function phoneSample(d){
  if(!d?.aktif||!Number.isFinite(d.yonelimT))return null;
  return {source:'phone',t:d.yonelimT,q:d.yonelim,
    acc:Math.abs(d.ivmeT-d.yonelimT)<=150?d.ivme:null,
    gyro:Math.abs(d.jiroskopT-d.yonelimT)<=150?d.jiroskop:null};
}
// A separate adapter for the future authenticated foreground Wear Data Layer.
// The current Wear panel may use only explicitly labelled simulation samples.
export function wearSample(d,sim=false){
  return {source:sim?'wear-sim':'wear',t:d.t,q:d.q,acc:d.acc,gyro:d.gyro};
}
