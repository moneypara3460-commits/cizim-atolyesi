// Kesitin arkasındaki kenarlar: geometrik yarı-uzay ve izdüşüm aralığı kırpması.
// Görünürlük, üçgenlerin analitik izdüşüm örtmesiyle hesaplanır; B-Rep HLR değildir.
import {sectionSurface} from './resim-kesit-vektor.js?v=20261231c';
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const fail=s=>{throw new Error('Vector section view: '+s);};
// doğrusal f(t)>=0 koşulunun [lo,hi] üzerindeki çözümü
function constrain(r,a,b){
  if(a>=0&&b>=0)return r;
  if(a<0&&b<0)return null;
  const t=a/(a-b),lo=a<0?Math.max(r[0],t):r[0],hi=b<0?Math.min(r[1],t):r[1];
  return hi-lo>1e-10?[lo,hi]:null;
}
function outside(blocked){
  const sorted=blocked.sort((a,b)=>a[0]-b[0]),out=[];let t=0;
  for(const [a,b] of sorted){if(a>t+1e-9)out.push([t,a]);t=Math.max(t,b);if(t>=1)break;}
  if(t<1-1e-9)out.push([t,1]);
  return out;
}
function inLoop(p,loop){
  let odd=false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const a=loop[j],b=loop[i];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))odd=!odd;
  }
  return odd;
}
function capIntervals(a,b,loops,tol){
  const u=sub(b,a),len=Math.hypot(u[0],u[1]),cuts=[0,1];
  const boundary=[];
  for(const loop of loops)for(let i=0;i<loop.length;i++){
    const p=loop[i],q=loop[(i+1)%loop.length],v=sub(q,p),w=sub(p,a),det=cross2(u,v);
    if(Math.abs(det)<=tol*Math.max(len,Math.hypot(...v),tol)){
      if(Math.abs(cross2(w,u))<=tol*len){
        const t0=(w[0]*u[0]+w[1]*u[1])/(len*len),z=sub(q,a),t1=(z[0]*u[0]+z[1]*u[1])/(len*len);
        const l=Math.max(0,Math.min(t0,t1)),h=Math.min(1,Math.max(t0,t1));
        if(h>l){cuts.push(l,h);boundary.push([l,h]);}
      }
      continue;
    }
    const t=cross2(w,v)/det,k=cross2(w,u)/det;
    if(t>0&&t<1&&k>=-1e-8&&k<=1+1e-8)cuts.push(t);
  }
  cuts.sort((x,y)=>x-y);
  for(let i=1;i<cuts.length;i++){
    const l=cuts[i-1],h=cuts[i];if(h-l<1e-9)continue;
    const m=mix(a,b,(l+h)/2);
    if(loops.reduce((s,p)=>s+(inLoop(m,p)?1:0),0)%2)boundary.push([l,h]);
  }
  return boundary;
}
function basis(bb,plan){
  const ctr=mix(bb.min,bb.max,.5),dir=plan.dir,up=plan.up,right=cross(up,dir),b=plan.box,s=plan.scale;
  const plane=(plan.flip?-1:1)*plan.pos;
  const tol=Math.max(1e-7,Math.hypot(...sub(bb.max,bb.min))*1e-7);
  return {tol,project:p=>{const q=sub(p,ctr);return [b.x+b.w/2+dot(q,right)*s,b.y+b.h/2-dot(q,up)*s,dot(p,dir)-plane];}};
}
// Eğik veya eksensel tek düzlem. Kenarlar kaynak ağın gerçek siluet/kırık kenarlarıdır.
// Tamamen kesilip atılan kenar ile kesit malzemesi arkasında kalan kısım çizilmez.
export function sectionBehindEdges(triangles,edges,bb,plan,loops){
  if(!Array.isArray(edges)||edges.length>40000||triangles.length>450000||triangles.length%9)fail('complexity limit');
  const {project,tol}=basis(bb,plan),ptol=Math.max(1e-7,tol*plan.scale);
  const faces=[];
  for(let i=0;i<triangles.length;i+=9){
    const p=[project(Array.from(triangles.slice(i,i+3))),project(Array.from(triangles.slice(i+3,i+6))),project(Array.from(triangles.slice(i+6,i+9)))];
    if(!p.flat().every(Number.isFinite))fail('nonfinite mesh');
    if(p.every(x=>x[2]>=-tol))continue;
    const [a,b,c]=p,u=sub(b,a),v=sub(c,a),det=cross2(u,v);
    if(Math.abs(det)<=ptol*ptol)continue;
    const bary=x=>{const w=sub(x,a);const j=cross2(w,v)/det,k=cross2(u,w)/det;return [1-j-k,j,k];};
    faces.push({p,bary,minX:Math.min(...p.map(x=>x[0])),maxX:Math.max(...p.map(x=>x[0])),minY:Math.min(...p.map(x=>x[1])),maxY:Math.max(...p.map(x=>x[1]))});
  }
  const output=[];let budget=0;
  if(faces.length*edges.length>12000000||loops.reduce((n,p)=>n+p.length,0)*edges.length>12000000)fail('visibility complexity limit');
  for(const e of edges){
    if(e.length!==6||!e.every(Number.isFinite))fail('invalid edge');
    let a=project(e.slice(0,3)),b=project(e.slice(3,6));
    const r=constrain([0,1],-a[2]-tol,-b[2]-tol);
    if(!r)continue;
    [a,b]=[mix(a,b,r[0]),mix(a,b,r[1])];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<=ptol)continue;
    const blocked=capIntervals(a.slice(0,2),b.slice(0,2),loops,ptol);
    const minX=Math.min(a[0],b[0]),maxX=Math.max(a[0],b[0]),minY=Math.min(a[1],b[1]),maxY=Math.max(a[1],b[1]);
    for(const f of faces){
      if(++budget>12000000)fail('visibility complexity limit');
      if(f.minX>maxX+ptol||f.maxX<minX-ptol||f.minY>maxY+ptol||f.maxY<minY-ptol)continue;
      const ba=f.bary(a),bc=f.bary(b);let r=[0,1];
      for(let i=0;i<3&&r;i++)r=constrain(r,ba[i]+1e-10,bc[i]+1e-10);
      if(!r)continue;
      const za=ba.reduce((s,v,i)=>s+v*f.p[i][2],0),zb=bc.reduce((s,v,i)=>s+v*f.p[i][2],0);
      r=constrain(r,-za+tol,-zb+tol); // yalnız elde kalan yarı uzay
      if(r)r=constrain(r,za-a[2]-tol*2,zb-b[2]-tol*2); // göz yönünde gerçekten önde
      if(r)blocked.push(r);
    }
    for(const [t,u] of outside(blocked)){
      const p=mix(a,b,t),q=mix(a,b,u);
      if(Math.hypot(p[0]-q[0],p[1]-q[1])>ptol)output.push([p[0],p[1],q[0],q[1]]);
      if(output.length>40000)fail('visible segment limit');
    }
  }
  return output;
}
export function clipSectionStrip(line,x0,x1){
  const [a,y,b,z]=line,d=b-a;
  if(Math.abs(d)<1e-10){return a>=x0-1e-9&&a<=x1+1e-9?line.slice():null;}
  const p=(x0-a)/d,q=(x1-a)/d,l=Math.max(0,Math.min(p,q)),h=Math.min(1,Math.max(p,q));
  return h-l>1e-10?[a+d*l,y+(z-y)*l,a+d*h,y+(z-y)*h]:null;
}
const contourLines=loops=>loops.flatMap(p=>p.map((a,i)=>[...a,...p[(i+1)%p.length]]));
// Kademeli kesitte mevcut planın iki ekran şeridi. Yapay kapatma/katlama çizgisi eklenmez.
// Tarama global pafta koordinatında aynı fazdadır; birleşim tam B-Rep değildir.
export function sectionVectorView(triangles,edges,bb,plan){
  if(!plan||!['x','y','z','oblique','step'].includes(plan.axis))fail('plane');
  const strips=plan.axis==='step'?plan.strips:[{pos:plan.pos,from:0,to:1}];
  const contours=[],hatch=[],behind=[],surfaces=[];
  for(const strip of strips){
    const local={...plan,axis:plan.axis==='step'?'z':plan.axis,pos:strip.pos};
    const d=sectionSurface(triangles,bb,local),back=sectionBehindEdges(triangles,edges,bb,local,d.loops);
    const x0=plan.box.x+plan.box.w*strip.from,x1=plan.box.x+plan.box.w*strip.to;
    const clip=lines=>lines.map(l=>clipSectionStrip(l,x0,x1)).filter(Boolean);
    contours.push(...clip(contourLines(d.loops)));hatch.push(...clip(d.hatch));behind.push(...clip(back));
    surfaces.push({pos:strip.pos,from:strip.from,to:strip.to,planeAreaMm2:d.areaMm2});
  }
  return {contours,hatch,behind,surfaces};
}
