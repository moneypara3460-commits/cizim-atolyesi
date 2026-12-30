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
assert.deepEqual(cutSan({cutAxis:'invalid',cutPct:'oops',cutDir:'no'}),{cutAxis:'auto',cutPct:50,cutDir:'plus',cutAngle:45,cutPct2:75,cutSplit:50});
assert.equal(cutSan({cutPct:500}).cutPct,99);
assert.equal(cutPlan({min:[0,0,0],max:[0,1,1]},L,{}),null);
assert.equal(cutPlan(bb,{...L,iso:{...L.iso,w:10}},{}),null);
console.log('ok   Kesit X/Y/Z, konum, yön, ölçü, işaret ve eski kayıt');

for(const angle of [0,15,45,90,135,180])for(const pct of [1,25,50,75,99]){
  const cfg={cutAxis:'oblique',cutAngle:angle,cutPct:pct,cutDir:'plus'};
  const p=cutPlan(bb,L,cfg),q=cutPlan(bb,L,{...cfg,cutDir:'minus'});
  assert.ok(p&&q,'eğik kesit '+angle+' '+pct);
  near(Math.hypot(...p.dir),1);
  near(p.dir[0],Math.cos(angle*Math.PI/180));near(p.dir[2],Math.sin(angle*Math.PI/180));
  near(p.w,Math.abs(p.dir[2])*80+Math.abs(p.dir[0])*60);near(p.h,40);
  near(p.plane.constant,p.pos);near(q.plane.constant,-p.pos);
  for(let i=0;i<3;i++)near(q.plane.normal[i],-p.plane.normal[i]);
  for(const pt of [p.marker.a,p.marker.b]){
    const x=bb.min[0]+(pt[0]-L.top.x)/L.scale,z=bb.min[2]+(pt[1]-L.top.y)/L.scale;
    near(p.dir[0]*x+p.dir[2]*z,p.pos);
  }
  near(p.marker.arrow[0]*p.marker.tangent[0]+p.marker.arrow[1]*p.marker.tangent[1],0);
}
assert.equal(cutSan({cutAngle:-10}).cutAngle,0);
assert.equal(cutSan({cutAngle:200}).cutAngle,180);
assert.equal(cutSan({cutAngle:'bad'}).cutAngle,45);
console.log('ok   Eğik düşey kesit: açı, düzlem, ters yön, konum, izdüşüm ve kesit izi');

for(const split of [1,35,50,99]){
  const cfg={cutAxis:'step',cutPct:25,cutPct2:75,cutSplit:split,cutDir:'plus'};
  const p=cutPlan(bb,L,cfg),q=cutPlan(bb,L,{...cfg,cutDir:'minus'});
  assert.ok(p&&q);
  near(p.pos,-15);near(p.pos2,15);near(p.split,split/100);
  near(p.strips[0].from,0);near(p.strips[0].to,split/100);near(p.strips[1].from,split/100);near(p.strips[1].to,1);
  near(q.strips[0].to,1-split/100);near(q.strips[1].from,1-split/100);
  assert.deepEqual(p.strips.map(r=>r.pos),[-15,15]);assert.deepEqual(q.strips.map(r=>r.pos),[15,-15]);
  assert.deepEqual(p.strips[0].plane,{normal:[0,0,-1],constant:-15});assert.deepEqual(q.strips[0].plane,{normal:[0,0,1],constant:-15});
  const [a,b,c,d]=p.marker.points;near(a[1],b[1]);near(b[0],c[0]);near(c[1],d[1]);
  near(b[0],L.top.x+80*split/100*L.scale);
  near(a[1],L.top.y+15*L.scale);near(d[1],L.top.y+45*L.scale);
}
assert.equal(cutPlan(bb,L,{cutAxis:'step',cutPct:50,cutPct2:50}),null);
assert.equal(cutSan({cutPct2:150,cutSplit:0}).cutPct2,99);
assert.equal(cutSan({cutPct2:150,cutSplit:0}).cutSplit,1);
console.log('ok   Kademeli kesit: iki düzlem, iki yön, şerit sınırları ve kesit izi');
