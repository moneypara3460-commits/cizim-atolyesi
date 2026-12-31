import assert from 'node:assert/strict';
import {sectionBehindEdges,sectionVectorView,clipSectionStrip} from '../resim-kesit-gorunus.js';
import {cutPlan} from '../resim-kesit.js';
import {viewEdges} from '../logic.js';
const near=(a,b,e=1e-4)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const bb={min:[0,0,0],max:[100,100,100]};
const plan={axis:'z',pos:50,flip:false,dir:[0,0,1],up:[0,1,0],box:{x:0,y:0,w:100,h:100},scale:1};
const face=(x0,x1,z)=>[x0,40,z,x1,40,z,x1,60,z,x0,40,z,x1,60,z,x0,60,z];
const cap=[[[45,40],[65,40],[65,60],[45,60]]];
let v=sectionBehindEdges([...face(20,40,30),...face(60,80,70)],[[0,50,20,100,50,20]],bb,plan,cap);
assert.equal(v.length,3);
for(const [i,[a,b]] of [[0,[0,20]],[1,[40,45]],[2,[65,100]]]){near(v[i][0],a);near(v[i][2],b);near(v[i][1],50);near(v[i][3],50);}
v=sectionBehindEdges([],[[0,50,80,100,50,20]],bb,plan,[]);
assert.equal(v.length,1);near(v[0][0],50);near(v[0][2],100);
assert.deepEqual(sectionBehindEdges([],[[0,50,70,100,50,70]],bb,plan,[]),[]);
const flipped={...plan,dir:[0,0,-1],flip:true};
v=sectionBehindEdges([...face(20,40,60),...face(60,80,30)],[[0,50,80,100,50,80]],bb,flipped,[]);
assert.equal(v.length,2);near(v[0][0],100);near(v[0][2],80);near(v[1][0],60);near(v[1][2],0);
// Bir iç boşlukta görünen kenar, malzeme arkasında görünmez.
const loops=[[[10,10],[90,10],[90,90],[10,90]],[[40,40],[60,40],[60,60],[40,60]]];
v=sectionBehindEdges([],[[0,50,20,100,50,20]],bb,plan,loops);
assert.equal(v.length,3);near(v[1][0],40);near(v[1][2],60);
assert.deepEqual(clipSectionStrip([0,0,100,100],20,80),[20,20,80,80]);
assert.deepEqual(clipSectionStrip([100,100,0,0],20,80),[80,80,20,20]);
assert.equal(clipSectionStrip([5,0,5,10],20,80),null);
assert.deepEqual(clipSectionStrip([20,0,20,10],20,80),[20,0,20,10]);
const box=(lo,hi)=>{
  const [x,y,z]=lo,[X,Y,Z]=hi;
  const v=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];
  return [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]].flatMap(([a,b,c,d])=>[a,b,c,a,c,d].flatMap(i=>v[i]));
};
const mesh=[...box([20,20,30],[80,80,100]),...box([0,0,0],[100,100,20])];
const L={iso:{x:140,y:130,w:160,h:125},front:{x:20,y:20,w:100,h:100},top:{x:20,y:140,w:100,h:100},scale:1};
for(const cutDir of ['plus','minus']){
  const p=cutPlan(bb,L,{cutAxis:'z',cutDir,cutPct:50});
  const q=sectionVectorView(mesh,viewEdges(mesh,p.dir),bb,p);
  assert.ok(q.contours.length>=4&&q.hatch.length>0);near(q.surfaces[0].planeAreaMm2,3600);
  if(cutDir==='plus')assert.ok(q.behind.length>=4,'arkadaki ayrık plaka görünür');
  else assert.equal(q.behind.length,0,'çıkarılan plaka görünmez');
}
for(const cutDir of ['plus','minus']){
  const p=cutPlan(bb,L,{cutAxis:'step',cutDir,cutPct:45,cutPct2:75,cutSplit:40});
  const q=sectionVectorView(mesh,viewEdges(mesh,p.dir),bb,p);
  assert.equal(q.surfaces.length,2);near(q.surfaces[0].planeAreaMm2,3600);near(q.surfaces[1].planeAreaMm2,3600);
  near(q.surfaces[0].to,cutDir==='plus'?.4:.6);
  const seam=p.box.x+p.box.w*q.surfaces[0].to;
  for(const l of q.contours){
    assert.ok(!(Math.abs(l[0]-seam)<1e-6&&Math.abs(l[2]-seam)<1e-6),'yapay kademe çizgisi yok');
    assert.ok((l[0]<=seam+1e-6&&l[2]<=seam+1e-6)||(l[0]>=seam-1e-6&&l[2]>=seam-1e-6),'şeritte kırpıldı');
  }
  assert.ok(q.hatch.length>0);
}
assert.throws(()=>sectionBehindEdges(new Array(450009),[],bb,plan,[]),/complexity/);
console.log('ok   Kesit görünüşü: yarı uzay, üçgen örtmesi, boşluk, ters yön, ayrık gövde, iki şerit ve karmaşıklık sınırı');
