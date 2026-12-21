import { optimizeProjectMesh } from './mesh-opt-core.js?v=20261221a';
self.onmessage = async ({data}) => {
  try {
    const r=await optimizeProjectMesh(data.mesh,data.target);
    self.postMessage(r,r.ok?[r.mesh.V.buffer,r.mesh.F.buffer]:[]);
  } catch(e) { self.postMessage({ok:false,neden:'Optimizasyon işçisi hata verdi.'}); }
};
