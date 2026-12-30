// Paftadaki bir ortografik görünüşten dairesel detay bölgesi. Raster yakınlaştırması değildir.
// Kaynak koordinatları görünüş kutusuna göre oransal; yeniden projelendirme ölçeği gerçek model mm başınadır.
const bounded=(v,min,max,def)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):def;
export function detailSan(o){
  return {detailView:['front','side','top'].includes(o?.detailView)?o.detailView:'off',
    detailX:bounded(o?.detailX,0,100,10),detailY:bounded(o?.detailY,0,100,50),
    detailR:bounded(o?.detailR,5,40,15),detailFactor:[2,3,4,5].includes(+o?.detailFactor)?+o.detailFactor:2};
}
export function detailPlan(L,cfg){
  const c=detailSan(cfg),b=L[c.detailView],slot=L.iso;
  if(!b||!slot||![b.w,b.h,slot.w,slot.h,L.scale].every(v=>Number.isFinite(v)&&v>0))return null;
  const r=Math.min(b.w,b.h)*c.detailR/100,x=b.x+b.w*c.detailX/100,y=b.y+b.h*c.detailY/100;
  const f=c.detailFactor,R=r*f,X=slot.x+slot.w/2,Y=slot.y+slot.h/2;
  // Kaynak işareti komşu görünüşe taşmasın; hedef daire başlık ve çerçeveye sığsın.
  if(x-r<b.x-8||x+r>b.x+b.w+8||y-r<b.y-8||y+r>b.y+b.h+8||
     R<3||2*R>Math.min(slot.w-10,slot.h-10))return null;
  return {view:c.detailView,source:{x,y,r},target:{x:X,y:Y,r:R},factor:f,scale:L.scale*f,
    box:{x:X-(x-b.x)*f,y:Y-(y-b.y)*f,w:b.w*f,h:b.h*f}};
}
// Daire ile doğru parçası kesişimi; yalnız daire içinde kalan gerçek çizgi parçası.
export function clipDetailLine(l,c){
  if(!Array.isArray(l)||l.length!==4||!l.every(Number.isFinite)||!c||!(c.r>0))return null;
  const [x,y,u,v]=l,dx=u-x,dy=v-y,px=x-c.x,py=y-c.y,A=dx*dx+dy*dy;
  if(A<=1e-18)return null;
  const B=2*(px*dx+py*dy),C=px*px+py*py-c.r*c.r,D=B*B-4*A*C;
  if(D<=0)return null;
  const h=Math.sqrt(D),lo=Math.max(0,(-B-h)/(2*A)),hi=Math.min(1,(-B+h)/(2*A));
  if(hi-lo<=1e-10)return null;
  return [x+lo*dx,y+lo*dy,x+hi*dx,y+hi*dy];
}
// 0.4 => 2:5; 1.5 => 3:2. Yuvarlanmış tek taraflı ölçek yerine tam rasyonel oran.
export function detailScaleLabel(s){
  if(!Number.isFinite(s)||s<=0)return '';
  let n=Math.round(s*1e6),d=1e6;if(!n)return '';
  let a=n,b=d;while(b){const r=a%b;a=b;b=r;}return (n/a)+':'+(d/a);
}
