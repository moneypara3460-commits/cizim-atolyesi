// Teknik pafta için eksene paralel kesit planı. Eğik/kademeli kesit değildir.
import { sectionFit } from './logic.js?v=20261204a';
export function cutSan(o){
  return {
    cutAxis:['auto','x','y','z'].includes(o?.cutAxis)?o.cutAxis:'auto',
    cutPct:Number.isFinite(+o?.cutPct)&&o.cutPct!==null&&o.cutPct!==''?Math.min(99,Math.max(1,+o.cutPct)):50,
    cutDir:o?.cutDir==='minus'?'minus':'plus'
  };
}
export function cutPlan(bb,L,cfg,active){
  const c=cutSan(cfg), auto=c.cutAxis==='auto', use=auto&&active?.on&&['x','y','z'].includes(active.axis);
  const axis=use?active.axis:auto?'x':c.cutAxis, i=['x','y','z'].indexOf(axis);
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
