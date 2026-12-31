// Kesit yüzeyi: üçgen ağ/düzlem kesişimi, kapalı konturlar ve boşlukları koruyan 45° tarama.
// B-Rep HLR değildir; arka görünüş çizgileri çizilmez. Belirsiz/açık/topolojik olarak bozuk kesit reddedilir.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const err=reason=>{throw new Error('Section surface: '+reason);};
function inside(p,poly){
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
function meets(a,b,c,d,tol){
  if(Math.max(a[0],b[0])+tol<Math.min(c[0],d[0])||Math.max(c[0],d[0])+tol<Math.min(a[0],b[0])||
     Math.max(a[1],b[1])+tol<Math.min(c[1],d[1])||Math.max(c[1],d[1])+tol<Math.min(a[1],b[1]))return false;
  const e=tol*Math.max(dist(a,b),dist(c,d),tol);
  const sign=v=>v>e?1:v< -e?-1:0;
  return sign(orient(a,b,c))*sign(orient(a,b,d))<=0&&sign(orient(c,d,a))*sign(orient(c,d,b))<=0;
}
export function sectionSurface(triangles,bb,plan,spacing=2.6){
  if(!triangles||!Number.isInteger(triangles.length/9)||!triangles.length||triangles.length>2700000)err('triangle limit');
  if(!plan||plan.axis==='step'||!['x','y','z','oblique'].includes(plan.axis))err('unsupported plane');
  if(!bb?.min||!bb?.max||bb.min.length!==3||bb.max.length!==3||!bb.min.concat(bb.max).every(Number.isFinite))err('bounds');
  const dim=sub(bb.max,bb.min),span=Math.hypot(...dim);
  const dir=plan.dir,up=plan.up,right=cross(up,dir),sg=plan.flip?-1:1,plane=sg*plan.pos;
  if(!dim.every(v=>v>0)||!Number.isFinite(plane)||Math.abs(Math.hypot(...dir)-1)>1e-7||Math.abs(Math.hypot(...up)-1)>1e-7||Math.abs(dot(dir,up))>1e-7)err('plane basis');
  const b=plan.box,s=plan.scale;
  if(!b||![b.x,b.y,b.w,b.h,s,spacing].every(Number.isFinite)||!(b.w>0&&b.h>0&&s>0&&spacing>0))err('scale');
  const ctr=bb.min.map((v,i)=>(v+bb.max[i])/2);
  const tol=Math.max(1e-7,span*1e-7),ptol=Math.max(1e-8,tol*s*2);
  const project=p=>{const q=sub(p,ctr);return [b.x+b.w/2+dot(q,right)*s,b.y+b.h/2-dot(q,up)*s];};
  const nodes=[],buckets=new Map(),edges=new Map(),onEdges=new Map();
  const node=p=>{
    const ix=Math.floor(p[0]/ptol),iy=Math.floor(p[1]/ptol),near=[];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const n of buckets.get((ix+i)+','+(iy+j))||[])if(dist(p,nodes[n])<=ptol)near.push(n);
    if(near.length>1)err('ambiguous vertex');
    if(near.length)return near[0];
    if(nodes.length>=6000)err('contour limit');
    const id=nodes.length;nodes.push(p);const k=ix+','+iy;
    if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(id);return id;
  };
  const key=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
  // Yönlü kesit çizgisi: komşu üçgenlerin ters sarımı/çakışması sessizce onarılmaz.
  const add=(a,b,normal,onSide=0)=>{
    const p=project(a),q=project(b);
    if(dist(p,q)<=ptol)return;
    let i=node(p),j=node(q);if(i===j)return;
    const tangent=cross(normal,dir);
    if(dot(sub(b,a),tangent)<0)[i,j]=[j,i];
    const k=key(i,j);
    if(onSide){
      const list=onEdges.get(k)||[];list.push({i,j,side:onSide});
      if(list.length>2)err('nonmanifold plane edge');
      onEdges.set(k,list);return;
    }
    if(edges.has(k))err('duplicate contour');
    edges.set(k,[i,j]);
  };
  for(let i=0;i<triangles.length;i+=9){
    const p=[Array.from(triangles.slice(i,i+3)),Array.from(triangles.slice(i+3,i+6)),Array.from(triangles.slice(i+6,i+9))];
    if(!p.flat().every(Number.isFinite))err('nonfinite mesh');
    const d=p.map(v=>dot(v,dir)-plane),sign=d.map(v=>v>tol?1:v< -tol?-1:0);
    if(sign.every(v=>v===0))err('coplanar face');
    if(sign.every(v=>v>0)||sign.every(v=>v<0))continue;
    const normal=cross(sub(p[1],p[0]),sub(p[2],p[0]));
    if(Math.hypot(...normal)<=tol*tol)continue;
    const zero=[0,1,2].filter(j=>sign[j]===0);
    if(zero.length===2){add(p[zero[0]],p[zero[1]],normal,sign[[0,1,2].find(j=>sign[j]!==0)]);continue;}
    const hit=zero.map(j=>p[j]);
    for(let j=0;j<3;j++){
      const k=(j+1)%3;
      if(sign[j]*sign[k]===-1){const t=d[j]/(d[j]-d[k]);hit.push(p[j].map((v,l)=>v+(p[k][l]-v)*t));}
    }
    if(hit.length===2)add(hit[0],hit[1],normal);
    else if(hit.length>2)err('ambiguous triangle');
  }
  for(const [k,v] of onEdges){
    if(v.length!==2)err('open plane edge');
    if(v[0].side===v[1].side)continue; // sadece teğet kenar
    if(v[0].i!==v[1].i||v[0].j!==v[1].j||edges.has(k))err('ambiguous plane edge');
    edges.set(k,[v[0].i,v[0].j]);
  }
  if(!edges.size)err('empty intersection');
  if(edges.size>3500)err('contour complexity');
  const next=new Map(),prev=new Map();
  for(const [a,b] of edges.values()){
    if(next.has(a)||prev.has(b))err('open or branching contour');
    next.set(a,b);prev.set(b,a);
  }
  for(const a of next.keys())if(!prev.has(a))err('open contour');
  const loops=[],used=new Set();
  for(const start of next.keys()){
    if(used.has(start))continue;
    const loop=[];let i=start;
    do{
      if(used.has(i)||!next.has(i))err('broken contour');
      used.add(i);loop.push(nodes[i]);i=next.get(i);
    }while(i!==start);
    if(loop.length<3||Math.abs(area(loop))<=ptol*ptol)err('degenerate contour');
    loops.push(loop);
  }
  // Kesişen, birbirine değen veya çakışan halkalar (ör. örtüşen montaj gövdeleri) reddedilir.
  const all=loops.flatMap((p,l)=>p.map((a,i)=>({a,b:p[(i+1)%p.length],l,i,n:p.length})));
  if(all.length*all.length>12500000)err('intersection complexity');
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
    const a=all[i],b=all[j];
    if(a.l===b.l&&(Math.abs(a.i-b.i)===1||Math.abs(a.i-b.i)===a.n-1))continue;
    if(meets(a.a,a.b,b.a,b.b,ptol))err('intersecting contours');
  }
  const depths=loops.map((p,i)=>loops.filter((q,j)=>i!==j&&inside(p[0],q)).length);
  // İç içe kapalı cisim aynı yönlü ise boşluk kabul edilmez; hatalı tarama yerine açık hata.
  for(let i=0;i<loops.length;i++)if(depths[i]){
    const parent=loops.findIndex((q,j)=>depths[j]===depths[i]-1&&inside(loops[i][0],q));
    if(parent<0||Math.sign(area(loops[i]))===Math.sign(area(loops[parent])))err('nested solid or inconsistent winding');
  }
  const netArea=loops.reduce((sum,p,i)=>sum+(depths[i]%2?-1:1)*Math.abs(area(p)),0);
  if(!(netArea>0))err('zero material area');
  // x+y=t doğruları, mm cinsinden sabit dik aralık. Yarı açık kesişim kuralı köşe çiftlerini önler.
  const sums=nodes.map(p=>p[0]+p[1]),lo=Math.min(...sums),hi=Math.max(...sums),step=spacing*Math.SQRT2;
  const count=Math.ceil((hi-lo)/step)+2;
  if(count*all.length>5000000||count>2000)err('hatch complexity');
  const hatch=[];
  for(let k=Math.floor(lo/step)+1;k*step<hi;k++){
    const t=k*step,xx=[];
    for(const {a,b} of all){
      const u=a[0]+a[1],v=b[0]+b[1];
      if((u<=t&&t<v)||(v<=t&&t<u))xx.push(a[0]+(b[0]-a[0])*(t-u)/(v-u));
    }
    xx.sort((a,b)=>a-b);
    if(xx.length%2)err('hatch parity');
    for(let i=0;i<xx.length;i+=2)if(xx[i+1]-xx[i]>ptol)hatch.push([xx[i],t-xx[i],xx[i+1],t-xx[i+1]]);
    if(hatch.length>15000)err('hatch segment limit');
  }
  return {loops,hatch,areaMm2:netArea/(s*s),depths};
}
