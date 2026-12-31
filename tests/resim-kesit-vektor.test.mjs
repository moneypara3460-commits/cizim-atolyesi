import assert from 'node:assert/strict';
import {sectionSurface} from '../resim-kesit-vektor.js';
import {cutPlan} from '../resim-kesit.js';
import {vectorSheet} from '../resim-vektor.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const box=(lo,hi,reverse=false)=>{
  const [x,y,z]=lo,[X,Y,Z]=hi;
  const v=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];
  const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];
  return faces.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]].flatMap(t=>(reverse?[t[0],t[2],t[1]]:t).flatMap(i=>v[i])));
};
const bb={min:[0,0,0],max:[80,40,20]},L={iso:{x:140,y:130,w:160,h:125},front:{x:20,y:20,w:80,h:40},top:{x:20,y:80,w:80,h:20},scale:1};
const mesh=box(bb.min,bb.max);
for(const [axis,expected] of [['x',800],['y',1600],['z',3200]]){
  for(const cutDir of ['plus','minus']){
    const p=cutPlan(bb,L,{cutAxis:axis,cutDir,cutPct:50});
    const d=sectionSurface(mesh,bb,p);
    near(d.areaMm2,expected);assert.equal(d.loops.length,1);assert.ok(d.hatch.length>0);
    for(const l of d.hatch){
      near(l[0]+l[1],l[2]+l[3]);
      for(let i=0;i<4;i+=2)assert.ok(l[i]>=p.box.x-1e-6&&l[i]<=p.box.x+p.box.w+1e-6&&l[i+1]>=p.box.y-1e-6&&l[i+1]<=p.box.y+p.box.h+1e-6);
    }
  }
}
for(const cutDir of ['plus','minus']){
  const p=cutPlan(bb,L,{cutAxis:'oblique',cutDir,cutAngle:45,cutPct:50});
  near(sectionSurface(mesh,bb,p).areaMm2,40*20*Math.SQRT2);
}
const p=cutPlan(bb,L,{cutAxis:'y',cutPct:50});
const inner=box([20,5,5],[60,35,15],true);
const hollow=sectionSurface([...mesh,...inner],bb,p);
near(hollow.areaMm2,1200);assert.deepEqual([...hollow.depths].sort(),[0,1]);
const hx0=p.box.x+20*p.scale,hx1=p.box.x+60*p.scale,hy0=p.box.y+5*p.scale,hy1=p.box.y+15*p.scale;
for(const l of hollow.hatch)for(const t of [.001,.25,.5,.75,.999]){
  const x=l[0]+(l[2]-l[0])*t,y=l[1]+(l[3]-l[1])*t;
  assert.ok(!(x>hx0+1e-6&&x<hx1-1e-6&&y>hy0+1e-6&&y<hy1-1e-6),'boşluk taranmadı');
}
const separated=[...box([0,0,0],[20,40,20]),...box([60,0,0],[80,40,20])];
const dis=sectionSurface(separated,bb,p);assert.equal(dis.loops.length,2);near(dis.areaMm2,800);
assert.throws(()=>sectionSurface([...mesh.slice(0,36),...mesh.slice(45)],bb,cutPlan(bb,L,{cutAxis:'z',cutPct:50})),/open|branching|contour/);
assert.throws(()=>sectionSurface([...mesh,...box([20,5,5],[60,35,15])],bb,p),/nested solid/);
assert.throws(()=>sectionSurface([...mesh,...box([10,5,5],[90,35,15])],bb,p),/intersecting|branching/);
assert.throws(()=>sectionSurface(mesh,bb,{...p,pos:0}),/coplanar/);
assert.throws(()=>sectionSurface(mesh,bb,{...p,pos:1000}),/empty/);
assert.throws(()=>sectionSurface(mesh,bb,{...p,axis:'step'}),/unsupported/);
const g=vectorSheet(420,297,6);g.strokeStyle='#555';g.lineWidth=1.1;g.beginPath();
for(const l of hollow.hatch){g.moveTo(l[0]*6,l[1]*6);g.lineTo(l[2]*6,l[3]*6);}g.stroke();
g.strokeStyle='#111';g.beginPath();for(const loop of hollow.loops){g.moveTo(loop[0][0]*6,loop[0][1]*6);for(const pt of loop.slice(1))g.lineTo(pt[0]*6,pt[1]*6);g.closePath();}g.stroke();
const pdf=new TextDecoder().decode(g.build());assert.ok(!/\/Subtype\s*\/Image|\/XObject/.test(pdf));assert.match(pdf,/\nh\n/);assert.match(pdf,/\nS\n/);
console.log('ok   Vektör kesit yüzeyi: eksenler/yönler, eğik düzlem, alan, boşluk, ayrık gövde, hata sınırları ve PDF çizgileri');
