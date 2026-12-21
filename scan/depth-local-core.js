// Shared preprocessing and relative-depth display. Never a metric or CAD geometry output.
export function inputSize(w,h){
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1)throw Error('Geçersiz görüntü boyutu');
  // Preserve aspect, upper bound 518px; multiples of DINOv2 patch size (14).
  const scale=518/Math.max(w,h);
  return [Math.max(14,Math.round(w*scale/14)*14),Math.max(14,Math.round(h*scale/14)*14)];
}
export function tensorFromRGBA(rgba,w,h){
  const n=w*h;
  if(!Number.isSafeInteger(n)||n<1||n>518*518||w%14||h%14||rgba.length!==4*n)throw Error('Girdi boyutu');
  const out=new Float32Array(n*3),mean=[.485,.456,.406],std=[.229,.224,.225];
  for(let c=0;c<3;c++)for(let i=0;i<n;i++)out[c*n+i]=(rgba[4*i+c]/255-mean[c])/std[c];
  return out;
}
export function relativeMap(values,w,h){
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>518*518||values.length!==w*h)throw Error('Çıktı boyutu');
  const a=Array.from(values);
  if(!a.every(Number.isFinite))throw Error('Model sonlu olmayan değer döndürdü');
  a.sort((a,b)=>a-b);
  const lo=a[Math.floor((a.length-1)*.02)],hi=a[Math.floor((a.length-1)*.98)];
  if(!(hi-lo>Math.max(1e-7,Math.abs(hi)*1e-7)))throw Error('Ayırt edilebilir derinlik farkı yok');
  const rgba=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<values.length;i++){
    const v=Math.round(255*Math.max(0,Math.min(1,(values[i]-lo)/(hi-lo))));
    rgba[4*i]=rgba[4*i+1]=rgba[4*i+2]=v;rgba[4*i+3]=255;
  }
  return {rgba,w,h,contract:'relative-depth-preview/1',metric:false};
}
