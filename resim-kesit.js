// Teknik pafta: eksen, düşey eğik ve iki paralel düzlemli kademeli kesit planları.
import { sectionFit } from './logic.js?v=20261204a';
export function cutSan(o){
  return {
    cutAxis:['auto','x','y','z','oblique','step'].includes(o?.cutAxis)?o.cutAxis:'auto',
    cutPct:Number.isFinite(+o?.cutPct)&&o.cutPct!==null&&o.cutPct!==''?Math.min(99,Math.max(1,+o.cutPct)):50,
    cutDir:o?.cutDir==='minus'?'minus':'plus',
    cutAngle:Number.isFinite(+o?.cutAngle)&&o.cutAngle!==null&&o.cutAngle!==''?Math.min(180,Math.max(0,+o.cutAngle)):45,
    cutPct2:Number.isFinite(+o?.cutPct2)&&o.cutPct2!==null&&o.cutPct2!==''?Math.min(99,Math.max(1,+o.cutPct2)):75,
    cutSplit:Number.isFinite(+o?.cutSplit)&&o.cutSplit!==null&&o.cutSplit!==''?Math.min(99,Math.max(1,+o.cutSplit)):50
  };
}
export function cutPlan(bb,L,cfg,active){
  const c=cutSan(cfg), auto=c.cutAxis==='auto', use=auto&&active?.on&&['x','y','z'].includes(active.axis);
  const axis=use?active.axis:auto?'x':c.cutAxis;
  if(axis==='oblique')return obliquePlan(bb,L,c);
  if(axis==='step')return steppedPlan(bb,L,c);
  const i=['x','y','z'].indexOf(axis);
  const min=bb.min[i],max=bb.max[i],size=bb.max.map((v,j)=>v-bb.min[j]);
  if(!size.every(v=>Number.isFinite(v)&&v>0))return null;
  const pos=use&&Number.isFinite(active.pos)?Math.max(min,Math.min(max,active.pos)):min+(max-min)*(auto?0.5:c.cutPct/100);
  const flip=use?!!active.flip:!auto&&c.cutDir==='minus';
  const dir=[0,0,0];dir[i]=flip?-1:1;
  const up=axis==='y'?[0,0,-1]:[0,1,0];
  const [w,h]=axis==='x'?[size[2],size[1]]:axis==='y'?[size[0],size[2]]:[size[0],size[1]];
  if (L.iso.w<=14 || L.iso.h<=14) return null;
  const fit=sectionFit(L.iso,w,h);
  if (fit.box.w>L.iso.w-14+1e-7 || fit.box.h>L.iso.h-14+1e-7) return null;
  const view=axis==='z'?'top':'front', b=L[view], s=L.scale;
  const vertical=axis==='x';
  const coord=axis==='x'?b.x+(pos-min)*s:axis==='y'?b.y+(max-pos)*s:b.y+(pos-min)*s;
  const a=vertical?[coord,b.y-4]:[b.x-4,coord],z=vertical?[coord,b.y+b.h+4]:[b.x+b.w+4,coord];
  const arrow=vertical?[flip?1:-1,0]:[0,(axis==='y'?1:-1)*(flip?-1:1)];
  return {...fit,axis,pos,flip,dir,up,w,h,marker:{view,a,b:z,arrow,vertical}};
}

// n=(cos a,0,sin a); kesit düzlemi n·p=pos. Konum, kutunun n doğrultusundaki aralığına bağlı.
// Kesit bakışı n doğrultusundan (veya tersinden), pafta alanı bütün modelin izdüşümünü kapsar.
function obliquePlan(bb,L,c){
  const [x0,y0,z0]=bb.min,[x1,y1,z1]=bb.max,W=x1-x0,H=y1-y0,D=z1-z0;
  if(![W,H,D].every(v=>Number.isFinite(v)&&v>0)||L.iso.w<=14||L.iso.h<=14)return null;
  const theta=c.cutAngle*Math.PI/180, clean=v=>Math.abs(v)<1e-12?0:v;
  const nx=clean(Math.cos(theta)),nz=clean(Math.sin(theta)),tx=-nz,tz=nx;
  const cx=(x0+x1)/2,cz=(z0+z1)/2,span=(Math.abs(nx)*W+Math.abs(nz)*D)/2;
  const pos=nx*cx+nz*cz+(2*c.cutPct/100-1)*span;
  const offset=pos-(nx*cx+nz*cz), ox=cx+offset*nx,oz=cz+offset*nz;
  // Üst görünüşte düzlem izini kutunun XZ dikdörtgeniyle kes.
  let lo=-Infinity,hi=Infinity;
  for(const [o,t,min,max] of [[ox,tx,x0,x1],[oz,tz,z0,z1]]){
    if(Math.abs(t)<1e-12){if(o<min-1e-8||o>max+1e-8)return null;continue;}
    const a=(min-o)/t,b=(max-o)/t;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  }
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<=1e-8)return null;
  const w=Math.abs(tx)*W+Math.abs(tz)*D,h=H,fit=sectionFit(L.iso,w,h);
  if(fit.box.w>L.iso.w-14+1e-7||fit.box.h>L.iso.h-14+1e-7)return null;
  const flip=c.cutDir==='minus',sg=flip?-1:1,dir=[sg*nx,0,sg*nz],up=[0,1,0];
  const extend=4/L.scale,point=t=>[L.top.x+(ox+t*tx-x0)*L.scale,L.top.y+(oz+t*tz-z0)*L.scale];
  const a=point(lo-extend),b=point(hi+extend);
  const marker={view:'top',a,b,arrow:[clean(-dir[0]),clean(-dir[2])],vertical:false,tangent:[tx,tz]};
  return {...fit,axis:'oblique',angle:c.cutAngle,pos,flip,dir,up,w,h,marker,plane:{normal:dir.map(v=>clean(-v)),constant:sg*pos}};
}

// Z'ye dik iki paralel kesit, X boyunca tek kademe. Üst görünüşte kesme izi,
// ön kesitte iki şerit aynı merkez/ölçekten birleştirilir. Negatif bakışta ekran X yönü ters.
function steppedPlan(bb,L,c){
  const [x0,y0,z0]=bb.min,[x1,y1,z1]=bb.max,w=x1-x0,h=y1-y0,d=z1-z0;
  if(![w,h,d].every(v=>Number.isFinite(v)&&v>0)||L.iso.w<=14||L.iso.h<=14)return null;
  const fit=sectionFit(L.iso,w,h);
  if(fit.box.w>L.iso.w-14+1e-7||fit.box.h>L.iso.h-14+1e-7)return null;
  const pos=z0+d*c.cutPct/100,pos2=z0+d*c.cutPct2/100,split=c.cutSplit/100;
  if(Math.abs(pos-pos2)<=Math.max(1e-8,d*1e-10))return null;
  const flip=c.cutDir==='minus',sg=flip?-1:1,dir=[0,0,sg],up=[0,1,0];
  const b=L.top,s=L.scale,mx=b.x+w*split*s,ya=b.y+(pos-z0)*s,yb=b.y+(pos2-z0)*s;
  const a=[b.x-4,ya],end=[b.x+b.w+4,yb];
  const marker={view:'top',a,b:end,points:[a,[mx,ya],[mx,yb],end],arrow:[0,-sg],vertical:false};
  const make=(p,from,to)=>({pos:p,from,to,plane:{normal:[0,0,-sg],constant:sg*p}});
  const strips=flip?[make(pos2,0,1-split),make(pos,1-split,1)]:[make(pos,0,split),make(pos2,split,1)];
  return {...fit,axis:'step',pos,pos2,split,flip,dir,up,w,h,marker,strips};
}
