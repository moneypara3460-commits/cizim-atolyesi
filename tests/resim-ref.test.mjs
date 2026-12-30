import assert from 'node:assert/strict';
import {refSan,refKeys,refGeometry,refProject,REF_LIMIT} from '../resim-ref.js';
const p={id:1,type:'box',op:'add',w:80,l:60,h:40,x:10,y:5,z:20};
const ref=kind=>({id:p.id,type:p.type,kind});
const len=g=>Math.hypot(...g.b.map((v,i)=>v-g.a[i]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);
for(const [kind,value] of [['w',80],['l',60],['h',40]]){
  const g=refGeometry(p,ref(kind));assert.equal(g.value,value);near(len(g),value);
}
const r=ref('w');assert.equal(refGeometry({...p,w:120},r).value,120);
assert.equal(refGeometry({...p,hidden:true},r),null);
assert.equal(refGeometry({...p,type:'cylinder'},r),null);
assert.equal(refGeometry({...p,rx:30,ry:30,rz:30},r),null);
assert.equal(refGeometry({...p,ry:90},r).view,'side');
const c={id:2,type:'cylinder',op:'add',d:30,h:50,x:2,y:3,z:4};
for(const [kind,value] of [['d',30],['r',15],['h',50]]){
  const g=refGeometry(c,{id:2,type:'cylinder',kind});near(len(g),value);assert.equal(g.value,value);
}
assert.equal(refGeometry({...c,rx:90},{id:2,type:'cylinder',kind:'d'}).view,'front');
assert.equal(refGeometry({...c,rx:25},{id:2,type:'cylinder',kind:'d'}),null);
const s={...c,type:'sphere',rx:23,rz:12};
near(len(refGeometry(s,{id:2,type:'sphere',kind:'d'})),30);
assert.deepEqual(refKeys({...p,op:'sub'}),[]);
assert.deepEqual(refSan([r,r,{...r,id:'1'},{...r,kind:'__proto__'},null]),[r]);
assert.equal(refSan(Array.from({length:100},(_,id)=>({...r,id}))).length,REF_LIMIT);
const g=refGeometry(p,r);
const q=refProject(g,{min:[-30,5,-10],max:[50,45,50]},{front:{x:20,y:20},scale:0.5});
near(Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]),40);
console.log('ok   Modele bağlı referans: gerçek uzunluk, çap/yarıçap, dönüş, değişiklik, silme/gizleme, bozuk kayıt ve projeksiyon');
