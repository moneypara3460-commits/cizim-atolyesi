import assert from 'node:assert/strict';
import { optimizeProjectMesh } from '../scan/mesh-opt-core.js';
import { measure } from '../scan/mesh-tools.js';
function grid(n) {
  const V=[],F=[];
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)V.push(x,y,0);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=y*(n+1)+x,b=a+1,c=a+n+1,d=c+1;
    F.push(a,b,d,a,d,c);
  }
  return {V:new Float64Array(V),F:new Uint32Array(F)};
}
const mesh=grid(30), origV=mesh.V.slice(),origF=mesh.F.slice();
const r=await optimizeProjectMesh(mesh,400);
assert.equal(r.ok,true,r.neden);
assert.ok(r.mesh.F.length/3<=400);
assert.equal(measure(r.mesh).openEdges,measure(mesh).openEdges);
assert.deepEqual(measure(r.mesh).size,measure(mesh).size);
assert.deepEqual(mesh.V,origV);assert.deepEqual(mesh.F,origF);
const no=await optimizeProjectMesh(mesh,400,{supported:false});
assert.equal(no.ok,false);
const bad=await optimizeProjectMesh(mesh,400,{supported:true,ready:Promise.resolve(),simplify:()=>[new Uint32Array([0,1,999999]),0]});
assert.equal(bad.ok,false);
const err=await optimizeProjectMesh(mesh,400,{supported:true,ready:Promise.resolve(),simplify:()=>[new Uint32Array([0,1,2]),100]});
assert.equal(err.ok,false);
assert.equal((await optimizeProjectMesh(mesh,2)).ok,false);
console.log('ok Meshoptimizer: gerçek WASM, açık kenar/boyut, kaynak koruma, hata ve destek denetimi');
