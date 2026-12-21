// Same JS/WASM geometry kernel for browser, Android WebView, tablet and desktop.
import { compact, measure } from './mesh-tools.js?v=20261118b';

const red = (neden) => ({ ok:false, neden });
export async function optimizeProjectMesh(m, target, engine) {
  if (!m || !(m.V instanceof Float64Array) || !(m.F instanceof Uint32Array) ||
      m.V.length % 3 || m.F.length % 3 || !m.F.length || !m.V.length ||
      !Number.isSafeInteger(target) || target < 4 || m.F.length / 3 > 500000 ||
      m.V.length / 3 > 1500000) return red('Geçersiz veya çok büyük ağ.');
  for (const x of m.V) if (!Number.isFinite(x)) return red('Geçersiz köşe.');
  for (const i of m.F) if (i >= m.V.length / 3) return red('Geçersiz üçgen indisi.');
  if (m.F.length / 3 <= target) return {ok:true, mesh:m, error:0};
  const before = measure(m);
  const size = Math.max(...before.size);
  if (!(size > 0) || !Number.isFinite(before.area) || !(before.area > 0) || before.nonManifold)
    return red('Bozuk veya manifold olmayan ağ.');
  // Internal optimization heuristic, not a physical tolerance or a Hausdorff bound.
  const budget = Math.min(0.10, size * 0.001);
  const center = before.min.map((x,i)=>x+(before.max[i]-x)/2);
  const positions = new Float32Array(m.V.length);
  for (let i=0;i<positions.length;i++) {
    const local=m.V[i]-center[i%3]; positions[i]=local;
    if (!Number.isFinite(positions[i]) || Math.abs(positions[i]-local)>budget*0.05)
      return red('Sayısal hassasiyet yetersiz.');
  }
  try {
    const lib=engine || (await import('../vendor/meshoptimizer/meshopt_simplifier.mjs')).MeshoptSimplifier;
    if (!lib.supported) return red('WebAssembly desteği yok.');
    await lib.ready;
    // Work on copies; never alter source geometry or original Float64 vertices.
    const [idx,error]=lib.simplify(m.F.slice(),positions,3,target*3,budget,['LockBorder','ErrorAbsolute']);
    if (!(idx instanceof Uint32Array) || !idx.length || idx.length%3 || idx.length>target*3 ||
        !Number.isFinite(error) || error<0 || error>budget*1.001)
      return red('Güvenli sadeleştirme hedefi sağlanamadı.');
    for(let i=0;i<idx.length;i+=3) {
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if (a>=m.V.length/3||b>=m.V.length/3||c>=m.V.length/3||a===b||a===c||b===c)
        return red('Geçersiz sadeleştirilmiş üçgen.');
    }
    const mesh=compact({V:m.V,F:idx});
    const after=measure(mesh);
    if (after.closed!==before.closed || after.nonManifold!==before.nonManifold || after.openEdges!==before.openEdges)
      return red('Açık kenar/topoloji denetimi geçmedi.');
    for(let k=0;k<3;k++) {
      if(Math.abs(after.min[k]-before.min[k])>budget||Math.abs(after.max[k]-before.max[k])>budget)
        return red('Sınır kutusu değişimi fazla.');
    }
    if (!Number.isFinite(after.area)||Math.abs(after.area-before.area)>0.01*before.area)
      return red('Yüzey alanı değişimi fazla.');
    if(before.closed&&(!Number.isFinite(after.volume)||Math.abs(after.volume-before.volume)>Math.max(1e-12,0.01*before.volume)||after.inverted!==before.inverted))
      return red('Hacim/yön değişimi fazla.');
    return {ok:true,mesh,error,budget};
  } catch(e) {return red('Meshoptimizer çalıştırılamadı.');}
}
