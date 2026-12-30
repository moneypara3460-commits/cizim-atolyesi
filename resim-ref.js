// Modele bağlı nominal referans ölçüleri; imalat için doğrulanmış B-Rep kenar ölçüsü değildir.
// Birim mm; yerel geometri ve dönüş sırası app.js place() / logic.js rotXYZ() ile aynı.
import { rotXYZ, sheetProject } from './logic.js?v=20261204a';
const LABELS=Object.freeze({w:'Genişlik',l:'Derinlik',h:'Yükseklik',d:'Çap',r:'Yarıçap'});
const TYPES=Object.freeze({box:['w','l','h'],cylinder:['d','r','h'],tube:['d','r','h'],sphere:['d','r']});
export const REF_LIMIT=24;
export const refLabel=k=>Object.hasOwn(LABELS,k)?LABELS[k]:'';
export function refKeys(p){
  return p && !p.hidden && !p.aux && p.op!=='sub' && Object.hasOwn(TYPES,p.type)?[...TYPES[p.type]]:[];
}
export function refSan(input){
  const out=[],seen=new Set();
  if(!Array.isArray(input))return out;
  for(const x of input.slice(0,REF_LIMIT*4)){
    if(!x||!Number.isSafeInteger(x.id)||x.id<0||!Object.hasOwn(TYPES,x.type)||!TYPES[x.type].includes(x.kind))continue;
    const key=x.id+':'+x.type+':'+x.kind;
    if(seen.has(key))continue;
    seen.add(key);out.push({id:x.id,type:x.type,kind:x.kind});
    if(out.length===REF_LIMIT)break;
  }
  return out;
}
const dim=v=>Number.isFinite(v)&&v>0&&v<=100000?v:null;
const pos=v=>Number.isFinite(v)?v:0;
const views=[['front',2],['side',0],['top',1]];
const viewForLine=(v,preferred)=>{
  const n=Math.hypot(...v);
  return [...views].sort((a,b)=>(Math.abs(v[a[1]])-Math.abs(v[b[1]]))||((a[0]===preferred?-1:0)-(b[0]===preferred?-1:0))).find(([,i])=>Math.abs(v[i])<=n*1e-7)?.[0]||null;
};
const viewForCircle=v=>views.find(([,i])=>Math.abs(v[i])>=1-1e-8)?.[0]||null;
// Veriler modele bağlıdır. Parça silinir/gizlenir/türü değişirse ya da doğru ölçekli görünüş yoksa null.
export function refGeometry(p,ref){
  if(!p||p.id!==ref.id||p.type!==ref.type||!refKeys(p).includes(ref.kind))return null;
  const w=dim(p.w),l=dim(p.l),h=dim(p.h),d=dim(p.d);
  const rot=v=>rotXYZ(v,pos(p.rx),pos(p.ry),pos(p.rz));
  const world=v=>rot(v).map((q,i)=>q+[pos(p.x),pos(p.y),pos(p.z)][i]);
  let a,b,value,view,mark='';
  if(p.type==='box'){
    if(w===null||l===null||h===null)return null;
    if(ref.kind==='w'){a=[-w/2,0,l/2];b=[w/2,0,l/2];value=w;}
    else if(ref.kind==='l'){a=[w/2,0,-l/2];b=[w/2,0,l/2];value=l;}
    else {a=[-w/2,0,l/2];b=[-w/2,h,l/2];value=h;}
    view=viewForLine(rot(b.map((x,i)=>x-a[i])),ref.kind==='l'?'side':'front');
  }else if(ref.kind==='h'){
    if(h===null||d===null)return null;
    a=[d/2,0,0];b=[d/2,h,0];value=h;
    view=viewForLine(rot([0,h,0]),'front');
  }else{
    if(d===null||(p.type!=='sphere'&&h===null))return null;
    const sphere=p.type==='sphere';
    const center=sphere?[0,d/2,0]:[0,h,0];
    const radius=d/2;
    a=[ref.kind==='r'?0:-radius,center[1],0];b=[radius,center[1],0];
    value=ref.kind==='r'?radius:d;mark=ref.kind==='r'?'R':'Ø';
    if(sphere){const c=world(center);return {a:[c[0]+(ref.kind==='r'?0:-radius),c[1],c[2]],b:[c[0]+radius,c[1],c[2]],view:'top',value,mark};}
    view=viewForCircle(rot([0,1,0]));
  }
  return view?{a:world(a),b:world(b),view,value,mark}:null;
}
export function refProject(geom,bb,layout){
  if(!geom||!layout[geom.view])return null;
  const box=layout[geom.view];
  const a=sheetProject(geom.view,geom.a,bb,box,layout.scale),b=sheetProject(geom.view,geom.b,bb,box,layout.scale);
  if(![...a,...b].every(Number.isFinite)||Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-geom.value*layout.scale)>Math.max(1e-6,geom.value*layout.scale*1e-7))return null;
  return {...geom,a,b};
}
