import assert from 'node:assert/strict';
import {auxSan,auxPlan,auxProject} from '../resim-yardimci.js';
import {resimYerlesim} from '../resim-kagit.js';
const bb={min:[0,0,0],max:[80,40,60]},L=resimYerlesim(80,40,60,'A3','yatay');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
assert.deepEqual(auxSan(null),{auxOn:false,auxAz:45,auxEl:30});
assert.deepEqual(auxSan({auxOn:'on',auxAz:400,auxEl:-100}),{auxOn:true,auxAz:360,auxEl:-90});
assert.equal(auxPlan(bb,L,{}),null);
for(const az of [0,45,90,180,270,360])for(const el of [-90,-30,0,30,90]){
 const p=auxPlan(bb,L,{auxOn:true,auxAz:az,auxEl:el});assert.ok(p,az+' '+el);
 for(const v of [p.dir,p.right,p.up])near(Math.hypot(...v),1);
 near(dot(p.dir,p.right),0);near(dot(p.dir,p.up),0);near(dot(p.right,p.up),0);
 const q=[20,10,15],a=auxProject(q,p),b=auxProject(q.map((v,i)=>v+10*p.dir[i]),p);
 near(a[0],b[0]);near(a[1],b[1]);
 const c=auxProject(q.map((v,i)=>v+10*p.right[i]),p);near(c[0]-a[0],10*p.scale);near(c[1],a[1]);
 for(const x of [0,80])for(const y of [0,40])for(const z of [0,60]){const [u,v]=auxProject([x,y,z],p);assert.ok(u>=p.box.x-1e-7&&u<=p.box.x+p.box.w+1e-7&&v>=p.box.y-1e-7&&v<=p.box.y+p.box.h+1e-7);}
}
const p=auxPlan(bb,L,{auxOn:true,auxAz:0,auxEl:0});near(p.w,80);near(p.h,40);
const q=auxPlan(bb,L,{auxOn:true,auxAz:90,auxEl:0});near(q.w,60);near(q.h,40);
assert.equal(auxPlan(bb,{...L,iso:{...L.iso,w:5}},{auxOn:true}),null);
console.log('ok   Yardımcı görünüş: dik izdüşüm, ortonormal baz, gerçek uzunluk ve sığma');
