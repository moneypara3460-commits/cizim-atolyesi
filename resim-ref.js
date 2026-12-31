// Modele bağlı nominal referans ölçüleri; imalat için doğrulanmış B-Rep kenar ölçüsü değildir.
// Birim mm; yerel geometri ve dönüş sırası app.js place() / logic.js rotXYZ() ile aynı.
import { rotXYZ, sheetProject } from './logic.js?v=20261204a';
const LABELS=Object.freeze({w:'Genişlik',l:'Derinlik',h:'Yükseklik',d:'Çap',r:'Yarıçap'});
const TYPES=Object.freeze({box:['w','l','h'],cylinder:['d','r','h'],tube:['d','r','h'],sphere:['d','r']});
const EDGE_COUNTS=Object.freeze({box:12,cylinder:2,tube:4});
const edgeIndex=(type,e)=>Object.hasOwn(EDGE_COUNTS,type)&&Number.isInteger(e)&&e>=0&&e<EDGE_COUNTS[type];
export const refEntryLabel=r=>r.kind==='edge'?'B-Rep #'+(r.edge+1):refLabel(r.kind);
// Dairesel kenar (silindir / boru) ölçüsü çap (Ø) ya da yarıçap (R) olarak gösterilebilir.
export const edgeRadiusOption=r=>r?.kind==='edge'&&(r.type==='cylinder'||r.type==='tube');
export const REF_LIMIT=24;
export const refLabel=k=>Object.hasOwn(LABELS,k)?LABELS[k]:'';
export function refKeys(p){
  return p && !p.hidden && !p.aux && p.op!=='sub' && Object.hasOwn(TYPES,p.type)?[...TYPES[p.type]]:[];
}
export function refSan(input){
  const out=[],seen=new Set();
  if(!Array.isArray(input))return out;
  for(const x of input.slice(0,REF_LIMIT*4)){
    if(!x||!Number.isSafeInteger(x.id)||x.id<0||!Object.hasOwn(TYPES,x.type))continue;
    const edge=x.kind==='edge';
    if(edge?!edgeIndex(x.type,x.edge):!TYPES[x.type].includes(x.kind))continue;
    const key=x.id+':'+x.type+':'+x.kind+(edge?':'+x.edge:'');
    if(seen.has(key))continue;
    seen.add(key);out.push({id:x.id,type:x.type,kind:x.kind,...(edge?{edge:x.edge}:{}),...(x.rad===true&&edgeRadiusOption(x)?{rad:true}:{})});
    if(out.length===REF_LIMIT)break;
  }
  return out;
}
const dim=v=>Number.isFinite(v)&&v>0&&v<=100000?v:null;
const pos=v=>Number.isFinite(v)?v:0;
const views=[['front',2],['side',0],['top',1]];
const viewForLine=(v,preferred)=>{
  const n=Math.hypot(...v);
  const valid=views.filter(([,i])=>Math.abs(v[i])<=n*1e-7);
  return valid.find(([name])=>name===preferred)?.[0]||valid[0]?.[0]||null;
};
const viewForCircle=v=>views.find(([,i])=>Math.abs(v[i])>=1-1e-8)?.[0]||null;

// Gerçek OCCT kenarına dokunarak kararlı bir analitik kenar kimliği seç.
// Yalnız tek, değiştirilmemiş kutu/silindir/boru; pah, oyuk, eğim ve ağ kenarlarına yanlış bağlanmaz.
// Köşe/rim kimliği parametrik boyut ve rijit dönüşümlerden bağımsızdır.
export function edgeRefEligible(p){
  if(!p||!Number.isSafeInteger(p.id)||p.id<0||p.hidden||p.aux||p.op==='sub'||p.bk||!Object.hasOwn(EDGE_COUNTS,p.type))return false;
  if(['r','rv','c','tp'].some(k=>p[k]!=null&&(!Number.isFinite(p[k])||p[k]!==0)))return false;
  if(['x','y','z','rx','ry','rz'].some(k=>p[k]!=null&&!Number.isFinite(p[k])))return false;
  if(dim(p.h)===null)return false;
  if(p.type==='box')return dim(p.w)!==null&&dim(p.l)!==null;
  return dim(p.d)!==null&&(p.type!=='tube'||(dim(p.di)!==null&&p.di<=p.d-0.4&&p.di<p.d));
}
const dist3=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const point3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function edgeCandidates(p){
  if(!edgeRefEligible(p))return [];
  const rot=v=>rotXYZ(v,pos(p.rx),pos(p.ry),pos(p.rz));
  const world=v=>rot(v).map((q,i)=>q+[pos(p.x),pos(p.y),pos(p.z)][i]);
  const out=[];
  if(p.type==='box'){
    const lo=[-p.w/2,0,-p.l/2],hi=[p.w/2,p.h,p.l/2];
    for(let axis=0;axis<3;axis++){
      const other=[0,1,2].filter(i=>i!==axis);
      for(let mask=0;mask<4;mask++){
        const a=lo.slice(),b=lo.slice();
        for(let j=0;j<2;j++)a[other[j]]=b[other[j]]=(mask&(1<<j))?hi[other[j]]:lo[other[j]];
        b[axis]=hi[axis];
        const value=hi[axis]-lo[axis];
        out.push({edge:axis*4+mask,a:world(a),b:world(b),value,view:viewForLine(rot(b.map((q,i)=>q-a[i])),axis===2?'side':'front'),mark:'',type:'Line'});
      }
    }
  }else{
    const normal=rot([0,1,0]),view=viewForCircle(normal);
    for(let edge=0;edge<EDGE_COUNTS[p.type];edge++){
      const d=edge>=2?p.di:p.d,y=edge%2?p.h:0,r=d/2;
      out.push({edge,a:world([-r,y,0]),b:world([r,y,0]),center:world([0,y,0]),normal,value:d,view,mark:'Ø',type:'Circle'});
    }
  }
  return out;
}
export function edgeRefForPart(p,edge){
  if(!edgeRefEligible(p)||!edge||!Number.isFinite(edge.len)||!Array.isArray(edge.pts)||!edge.pts.every(point3))return null;
  const matched=edgeCandidates(p).filter(c=>{
    if(c.type!==edge.type)return false;
    const tol=1e-6+1e-9*c.value;
    if(c.type==='Line'){
      if(edge.pts.length!==2||Math.abs(edge.len-c.value)>tol)return false;
      const [a,b]=edge.pts;
      return (dist3(a,c.a)<=tol&&dist3(b,c.b)<=tol)||(dist3(a,c.b)<=tol&&dist3(b,c.a)<=tol);
    }
    if(edge.pts.length<8||Math.abs(edge.len-Math.PI*c.value)>tol*Math.PI||dist3(edge.pts[0],edge.pts.at(-1))>tol)return false;
    return edge.pts.every(q=>{
      const v=q.map((x,i)=>x-c.center[i]);
      return Math.abs(v.reduce((n,x,i)=>n+x*c.normal[i],0))<=tol&&Math.abs(Math.hypot(...v)-c.value/2)<=tol;
    });
  });
  return matched.length===1?{id:p.id,type:p.type,kind:'edge',edge:matched[0].edge}:null;
}

// Veriler modele bağlıdır. Parça silinir/gizlenir/türü değişirse ya da doğru ölçekli görünüş yoksa null.
export function refGeometry(p,ref){
  if(!p||!ref||p.id!==ref.id||p.type!==ref.type)return null;
  if(ref.kind==='edge'){
    const c=edgeIndex(ref.type,ref.edge)&&edgeCandidates(p).find(q=>q.edge===ref.edge);
    if(!c||!c.view)return null;
    if(ref.rad===true&&edgeRadiusOption(ref))return {a:c.center,b:c.b,view:c.view,value:c.value/2,mark:'R',exact:true};
    return {a:c.a,b:c.b,view:c.view,value:c.value,mark:c.mark,exact:true};
  }
  if(!refKeys(p).includes(ref.kind))return null;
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
