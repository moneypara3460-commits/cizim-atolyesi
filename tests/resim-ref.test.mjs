import assert from 'node:assert/strict';
import {refSan,refKeys,refGeometry,refProject,REF_LIMIT,edgeRefEligible,edgeRefForPart} from '../resim-ref.js';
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

const boxEdge={type:'Line',len:80,pts:[[-30,45,50],[50,45,50]]};
const er=edgeRefForPart(p,boxEdge);
assert.deepEqual(er,{id:1,type:'box',kind:'edge',edge:3});
assert.deepEqual(edgeRefForPart(p,{...boxEdge,pts:boxEdge.pts.slice().reverse()}),er);
assert.equal(edgeRefForPart(p,{...boxEdge,len:79}),null);
assert.equal(edgeRefForPart(p,{...boxEdge,pts:[[-30,45,49],[50,45,49]]}),null);
assert.equal(edgeRefEligible({...p,r:1}),false);
assert.equal(refGeometry({...p,c:1},er),null);
assert.equal(refGeometry({...p,hidden:true},er),null);
assert.equal(refGeometry({...p,w:120},er).value,120);
assert.deepEqual(refGeometry({...p,w:120},er).a,[-50,45,50]);
assert.equal(refGeometry({...p,w:120,ry:90},er).view,'side');
assert.equal(refGeometry({...p,rx:30,ry:30,rz:30},er),null);
assert.deepEqual(refSan([er,er,{...er,edge:12},{...er,edge:-1},{...er,edge:'3'},r]),[er,r]);
const tube={id:5,type:'tube',op:'add',d:50,di:20,h:30};
const ring=(d,y)=>({type:'Circle',len:Math.PI*d,pts:Array.from({length:33},(_,i)=>[d/2*Math.cos(i*Math.PI/16),y,d/2*Math.sin(i*Math.PI/16)])});
const inner=edgeRefForPart(tube,ring(20,30));
assert.deepEqual(inner,{id:5,type:'tube',kind:'edge',edge:3});
assert.equal(refGeometry({...tube,di:24,h:40},inner).value,24);
assert.equal(refGeometry({...tube,di:24,h:40},inner).view,'top');
assert.equal(refGeometry({...tube,di:24,h:40,rx:90},inner).view,'front');
assert.equal(edgeRefForPart(tube,ring(21,30)),null);
assert.equal(edgeRefForPart(tube,{...ring(20,30),pts:ring(20,30).pts.slice(0,17)}),null);
assert.equal(edgeRefEligible({...tube,di:50}),false);
console.log('ok   B-Rep kenar kimliği: uçlar, çevre, dönüş, parametrik güncelleme, geçersiz topoloji ve kayıt');

// dairesel kenar ölçüsü yarıçap olarak da gösterilebilir; kutu kenarında yok sayılır
{
  const boru={id:1,type:'tube',d:40,di:20,h:30,x:5,y:0,z:0};
  const ref={id:1,type:'tube',kind:'edge',edge:0,rad:true};
  assert.deepEqual(refSan([ref]),[ref]);
  const cap=refGeometry(boru,{...ref,rad:false}),yaricap=refGeometry(boru,ref);
  assert.equal(yaricap.mark,'R');assert.equal(yaricap.value,cap.value/2);
  assert.deepEqual(yaricap.a,[5,0,0]);assert.deepEqual(yaricap.b,cap.b);
  assert.equal('rad' in refSan([{id:2,type:'box',kind:'edge',edge:0,rad:true}])[0],false);
  console.log('ok    kenar ölçüsü: çap / yarıçap seçimi');
}
