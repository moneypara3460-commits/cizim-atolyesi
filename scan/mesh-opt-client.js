// Native wrappers use the same module; no CDN/network required after installation.
export function projeAginiHafiflet(mesh,target) {
  let worker, timer, bitir;
  const sonuc=new Promise(resolve=>{
    let tamam=false;
    bitir=(r)=>{if(tamam)return;tamam=true;clearTimeout(timer);if(worker)worker.terminate();resolve(r);};
    try {
      worker=new Worker(new URL('./mesh-opt-worker.js?v=20261221a',import.meta.url),{type:'module'});
      worker.onmessage=e=>bitir(e.data);
      worker.onerror=()=>bitir({ok:false,neden:'Optimizasyon işçisi açılamadı.'});
      worker.onmessageerror=()=>bitir({ok:false,neden:'Optimizasyon sonucu okunamadı.'});
      timer=setTimeout(()=>bitir({ok:false,neden:'Optimizasyon süre sınırı.'}),30000);
      // Structured clone, not transfer: source remains in the UI for CAD/measurement.
      worker.postMessage({mesh,target});
    } catch(e) {bitir({ok:false,neden:'Bu ortamda WebAssembly işçisi kullanılamadı.'});}
  });
  return {sonuc,iptal:()=>bitir({ok:false,neden:'İptal edildi.'})};
}
