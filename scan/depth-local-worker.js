import {tensorFromRGBA,relativeMap} from './depth-local-core.js';
const ASSET=new URL('../vendor/depth-anything/',import.meta.url);
const HASH='fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d';
self.onmessage=async({data})=>{
  let session,input,results;
  try{
    if(!self.crypto?.subtle)throw Error('Güvenli model doğrulama ortamı yok');
    const res=await fetch(new URL('model_quantized.onnx',ASSET));
    if(!res.ok)throw Error('Model paketi bulunamadı');
    const bytes=await res.arrayBuffer();
    if(bytes.byteLength!==27258801)throw Error('Model boyutu uyuşmuyor');
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==HASH)throw Error('Model bütünlüğü doğrulanamadı');
    const ort=await import(new URL('ort.wasm.min.mjs',ASSET).href);
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    ort.env.wasm.wasmPaths=ASSET.href;
    session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    if(session.inputNames.length!==1||session.inputNames[0]!=='pixel_values'||!session.outputNames.includes('predicted_depth'))throw Error('ONNX model sözleşmesi uyuşmuyor');
    const {rgba,w,h}=data;
    input=new ort.Tensor('float32',tensorFromRGBA(rgba,w,h),[1,3,h,w]);
    results=await session.run({pixel_values:input});
    const output=results.predicted_depth,dims=output.dims;
    if(dims.length!==3||dims[0]!==1||dims[1]!==h||dims[2]!==w)throw Error('Beklenmeyen derinlik çözünürlüğü');
    const result=relativeMap(output.data,w,h);
    self.postMessage({ok:true,...result},[result.rgba.buffer]);
  }catch(e){self.postMessage({ok:false,reason:String(e?.message||e).slice(0,240)});}
  finally{if(results)for(const v of Object.values(results))v.dispose?.();input?.dispose?.();await session?.release();}
};
