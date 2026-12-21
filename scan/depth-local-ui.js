import {inputSize} from './depth-local-core.js';
const $=id=>document.getElementById(id);
const photo=$('photo'),run=$('run'),cancel=$('cancel'),status=$('status'),source=$('source'),depth=$('depth');
let worker=null,timer=null,ready=false,busy=false,loaded=false,seq=0;
const message=s=>{status.textContent=s;};
const buttons=()=>{run.disabled=!ready||!loaded||busy;cancel.disabled=!busy;photo.disabled=busy;};
function stop(s){if(worker)worker.terminate();worker=null;clearTimeout(timer);busy=false;buttons();if(s)message(s);}
function clearDepth(){depth.width=1;depth.height=1;}
const manifest=await fetch(new URL('../vendor/depth-anything/manifest.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);
ready=manifest?.contract==='depth-anything-local/1'&&typeof WebAssembly==='object'&&typeof Worker==='function';
message(ready?'Fotoğraf seçebilirsin.':'Deneme model paketi veya WebAssembly desteği yok; bu özellik bu sürümde etkin değil.');
buttons();
photo.onchange=async()=>{
  const id=++seq;loaded=false;buttons();clearDepth();
  const f=photo.files?.[0];
  if(!f||!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>20*1024*1024){message('JPEG/PNG/WebP, en fazla 20 MB.');return;}
  let bmp;
  try{
    bmp=await createImageBitmap(f);
    if(id!==seq)return;
    if(bmp.width*bmp.height>24000000)throw Error('Görüntü çok büyük');
    const [w,h]=inputSize(bmp.width,bmp.height);
    source.width=w;source.height=h;
    const ctx=source.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
    ctx.drawImage(bmp,0,0,w,h);loaded=true;message('Fotoğraf hazır. Model çalıştırılabilir.');
  }catch(e){if(id===seq)message('Fotoğraf okunamadı: '+e.message);}
  finally{bmp?.close();if(id===seq)buttons();}
};
run.onclick=()=>{
  if(!ready||!loaded||busy)return;
  busy=true;buttons();clearDepth();message('Yerel model yükleniyor ve hesaplanıyor…');
  try{
    worker=new Worker(new URL('./depth-local-worker.js',import.meta.url),{type:'module'});
    worker.onerror=()=>stop('Derinlik motoru bu ortamda açılamadı.');
    worker.onmessage=({data:r})=>{
      if(!r.ok){stop('Analiz başarısız: '+r.reason);return;}
      if(r.contract!=='relative-depth-preview/1'||r.metric!==false||r.w!==source.width||r.h!==source.height||!(r.rgba instanceof Uint8ClampedArray)||r.rgba.length!==r.w*r.h*4){stop('Geçersiz sonuç');return;}
      depth.width=r.w;depth.height=r.h;depth.getContext('2d').putImageData(new ImageData(r.rgba,r.w,r.h),0,0);
      stop('Göreli derinlik haritası hazır. Ölçü veya 3B model değildir.');
    };
    timer=setTimeout(()=>stop('Yerel hesap süre sınırına ulaştı; daha güçlü cihaz deneyebilirsin.'),90000);
    const pixels=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
    worker.postMessage({rgba:pixels,w:source.width,h:source.height},[pixels.buffer]);
  }catch(e){stop('Yerel hesap başlatılamadı.');}
};
cancel.onclick=()=>stop('İptal edildi.');
addEventListener('pagehide',()=>stop());
