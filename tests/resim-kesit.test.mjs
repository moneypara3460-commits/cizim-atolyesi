import assert from 'node:assert/strict';
import {cutSan,cutPlan} from '../resim-kesit.js';
import {resimYerlesim} from '../resim-kagit.js';
const bb={min:[-40,10,-30],max:[40,50,30]},L=resimYerlesim(80,40,60,'A4','yatay');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
for(const [axis,w,h,pos] of [['x',60,40,-20],['y',80,60,20],['z',80,40,-15]]){
  const p=cutPlan(bb,L,{cutAxis:axis,cutPct:25,cutDir:'plus'});
  const m=p.marker, b=L[m.view];
  assert.equal(m.view,axis==='z'?'top':'front');
  if(axis==='x'){near(m.a[0],b.x+20*L.scale);near(m.b[0],m.a[0]);assert.deepEqual(m.arrow,[-1,0]);}
  else{near(m.a[1],b.y+(axis==='y'?30:15)*L.scale);near(m.b[1],m.a[1]);assert.deepEqual(m.arrow,[0,axis==='y'?1:-1]);}
  assert.equal(p.axis,axis);assert.equal(p.w,w);assert.equal(p.h,h);near(p.pos,pos);near(p.box.w/p.scale,w);near(p.box.h/p.scale,h);
  const q=cutPlan(bb,L,{cutAxis:axis,cutPct:25,cutDir:'minus'});
  assert.deepEqual(q.dir,p.dir.map(v=>v?-v:0));assert.deepEqual(q.marker.arrow,p.marker.arrow.map(v=>v?-v:0));assert.equal(q.flip,true);
}
const old=cutPlan(bb,L,{},null);assert.equal(old.axis,'x');near(old.pos,0);
const live=cutPlan(bb,L,{}, {on:true,axis:'z',pos:12,flip:true});assert.equal(live.axis,'z');near(live.pos,12);assert.equal(live.flip,true);
near(cutPlan(bb,L,{}, {on:true,axis:'y',pos:999,flip:false}).pos,50);
assert.deepEqual(cutSan({cutAxis:'invalid',cutPct:'oops',cutDir:'no'}),{cutAxis:'auto',cutPct:50,cutDir:'plus'});
assert.equal(cutSan({cutPct:500}).cutPct,99);
assert.equal(cutPlan({min:[0,0,0],max:[0,1,1]},L,{}),null);
assert.equal(cutPlan(bb,{...L,iso:{...L.iso,w:10}},{}),null);
console.log('ok   Kesit X/Y/Z, konum, yön, ölçü, işaret ve eski kayıt');
