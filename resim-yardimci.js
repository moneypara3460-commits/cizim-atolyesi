// Yardımcı ortografik görünüş: kullanıcı tanımlı bakış normali, gerçek dik izdüşüm.
// Yüz seçimine veya B-Rep topolojisine bağlı değildir.
import {sectionFit} from './logic.js?v=20261204a';
const bounded=(v,min,max,def)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):def;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export function auxSan(o){
  return {auxOn:o?.auxOn===true||o?.auxOn==='on',auxAz:bounded(o?.auxAz,0,360,45),auxEl:bounded(o?.auxEl,-90,90,30)};
}
export function auxPlan(bb,L,cfg){
  const c=auxSan(cfg);if(!c.auxOn||!bb?.min||!bb?.max||!L?.iso||L.iso.w<=14||L.iso.h<=14)return null;
  const size=bb.max.map((v,i)=>v-bb.min[i]);if(!size.every(v=>Number.isFinite(v)&&v>0))return null;
  const a=c.auxAz*Math.PI/180,e=c.auxEl*Math.PI/180,clean=v=>Math.abs(v)<1e-12?0:v;
  const ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
  const dir=[sa*ce,se,ca*ce].map(clean),right=[ca,0,-sa].map(clean),up=[-sa*se,ce,-ca*se].map(clean);
  const corners=[];for(const x of [bb.min[0],bb.max[0]])for(const y of [bb.min[1],bb.max[1]])for(const z of [bb.min[2],bb.max[2]])corners.push([x,y,z]);
  const xs=corners.map(p=>dot(p,right)),ys=corners.map(p=>dot(p,up)),minX=Math.min(...xs),maxY=Math.max(...ys);
  const w=Math.max(...xs)-minX,h=maxY-Math.min(...ys);
  if(!(w>0&&h>0))return null;
  const fit=sectionFit(L.iso,w,h);
  if(fit.box.w>L.iso.w-14+1e-7||fit.box.h>L.iso.h-14+1e-7)return null;
  return {...fit,w,h,dir,right,up,minX,maxY,az:c.auxAz,el:c.auxEl};
}
export function auxProject(p,plan){return [plan.box.x+(dot(p,plan.right)-plan.minX)*plan.scale,plan.box.y+(plan.maxY-dot(p,plan.up))*plan.scale];}
