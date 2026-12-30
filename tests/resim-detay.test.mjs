import assert from 'node:assert/strict';
import {detailSan,detailPlan,clipDetailLine,detailScaleLabel} from '../resim-detay.js';
import {resimYerlesim} from '../resim-kagit.js';
import {sheetProject} from '../logic.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
assert.deepEqual(detailSan(null),{detailView:'off',detailX:10,detailY:50,detailR:15,detailFactor:2});
assert.deepEqual(detailSan({detailView:'bad',detailX:-1,detailY:101,detailR:80,detailFactor:99}),{detailView:'off',detailX:0,detailY:100,detailR:40,detailFactor:2});
const L=resimYerlesim(80,40,60,'A3','yatay'),bb={min:[0,0,0],max:[80,40,60]};
for(const view of ['front','side','top']){
  const p=detailPlan(L,{detailView:view,detailX:10,detailY:50,detailR:10,detailFactor:2});assert.ok(p,view);
  near(p.target.r,p.source.r*2);near(p.scale,L.scale*2);
  for(const pt of [[0,0,0],[40,20,30],[80,40,60]]){
    const a=sheetProject(view,pt,bb,L[view],L.scale),b=sheetProject(view,pt,bb,p.box,p.scale);
    near(b[0],p.target.x+(a[0]-p.source.x)*2);near(b[1],p.target.y+(a[1]-p.source.y)*2);
  }
}
assert.equal(detailPlan(L,{}),null);
assert.equal(detailPlan({...L,iso:{...L.iso,w:5}},{detailView:'front'}),null);
const c={x:0,y:0,r:5};
assert.deepEqual(clipDetailLine([-10,0,10,0],c),[-5,0,5,0]);
assert.deepEqual(clipDetailLine([0,0,3,4],c),[0,0,3,4]);
assert.equal(clipDetailLine([-10,6,10,6],c),null);
assert.equal(clipDetailLine([-10,5,10,5],c),null);
assert.equal(clipDetailLine([0,0,0,0],c),null);
const diag=clipDetailLine([-10,-10,10,10],c);near(Math.hypot(diag[0],diag[1]),5);near(Math.hypot(diag[2],diag[3]),5);
assert.equal(detailScaleLabel(.4),'2:5');assert.equal(detailScaleLabel(1.5),'3:2');assert.equal(detailScaleLabel(2),'2:1');
console.log('ok   Detay: oransal bölge, model ölçeği, üç görünüş, dairesel kırpma ve sığma sınırı');
