// Teknik resim kâğıt ölçüleri (mm): ISO 216 A serisi; yalnız kâğıt boyutu,
// ISO 5457 antet/çerçeve uyumluluğu iddiası değildir.
// Kaynaklar (30.12.2026):
// https://www.cl.cam.ac.uk/~mgk25/iso-paper.html
// https://www.roymech.co.uk/Useful_Tables/Drawing/PaperSize.htm
import { pickScale } from './logic.js?v=20261204a';
export const KAGITLAR = Object.freeze({ A0: Object.freeze([841,1189]), A1: Object.freeze([594,841]), A2: Object.freeze([420,594]), A3: Object.freeze([297,420]), A4: Object.freeze([210,297]) });
export function kagitBoyutu(format = 'A4', yon = 'yatay') {
  const [a,b] = Object.hasOwn(KAGITLAR,format) ? KAGITLAR[format] : KAGITLAR.A4;
  return yon === 'dikey' ? { w:a,h:b } : { w:b,h:a };
}
// Kimlik anteti uygulamaya özel şablondur; ISO uygunluğu iddiası yoktur.
const ANTET_KEYS=Object.freeze(['cizimNo','revizyon','cizen']);
export function antetSan(o){
  const a={antet:o?.antet==='kimlik'?'kimlik':'temel'};
  for(const k of ANTET_KEYS)a[k]=typeof o?.[k]==='string'?o[k].replace(/[\x00-\x1f\x7f-\x9f]/g,' ').trim().slice(0,48):'';
  return a;
}
export function antetCells(tb,mode){
  return mode==='kimlik'?ANTET_KEYS.map((key,i)=>({key,x:tb.x+tb.w*i/3,y:tb.y+tb.h-12,w:tb.w/3,h:12})):[];
}
// Mevcut üçüncü açı yerleşimini koru; dikey antette notlara iki ayrı satır ayır.
export function resimYerlesim(W,H,D,format,yon,antet) {
  const {w:SW,h:SH}=kagitBoyutu(format,yon), M=10, TB=(yon==='dikey'?36:22)+(antet==='kimlik'?12:0), DM=14, GAP=26;
  const area={x:M,y:M+7,w:SW-2*M,h:SH-2*M-TB-7};
  W=Math.max(W,0.001); H=Math.max(H,0.001); D=Math.max(D,0.001);
  const scale=pickScale(Math.min((area.w-DM-GAP)/(W+D),(area.h-GAP)/(H+D)));
  const x=area.x+DM,y=area.y;
  const front={x,y,w:W*scale,h:H*scale};
  const side={x:x+front.w+GAP,y,w:D*scale,h:H*scale};
  const top={x,y:y+front.h+GAP,w:W*scale,h:D*scale};
  const iso={x:side.x,y:top.y,w:Math.max(area.x+area.w-side.x,10),h:Math.max(area.y+area.h-top.y,10)};
  return {sheet:{w:SW,h:SH},area,scale,front,side,top,iso,titleBlock:{x:M,y:SH-M-TB,w:SW-2*M,h:TB}};
}
// Büyük sayfalarda telefonun tuval ve WebGL bellek yükünü sınırlayan çözünürlük.
export function resimPikselOlcegi(w,h) { return Math.min(6, 3500/Math.max(w,h)); }
// JPEG önizlemesini doğru fiziksel boyutlu PDF sayfasına koyar. Vektör PDF değildir.
// PDF point = 1/72 inç, 1 inç = 25.4 mm (NIST: https://www.nist.gov/pml/owm/si-units-length).
export function resimPdf(jpeg,wPx,hPx,wMm,hMm) {
  if (!(jpeg instanceof Uint8Array) || !jpeg.length || ![wPx,hPx,wMm,hMm].every(v=>Number.isFinite(v)&&v>0)) throw new RangeError('PDF dimensions');
  const enc=new TextEncoder(), chunks=[], offsets=[]; let len=0;
  const push=b=>{const u=typeof b==='string'?enc.encode(b):b;chunks.push(u);len+=u.length;};
  const obj=(n,...body)=>{offsets[n]=len;push(n+' 0 obj\n');body.forEach(push);push('\nendobj\n');};
  const PW=(wMm*72/25.4).toFixed(6), PH=(hMm*72/25.4).toFixed(6);
  push('%PDF-1.4\n%CAD\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+PW+' '+PH+'] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  obj(4,'<< /Type /XObject /Subtype /Image /Width '+wPx+' /Height '+hPx+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream');
  const stream='q '+PW+' 0 0 '+PH+' 0 0 cm /Im0 Do Q';
  obj(5,'<< /Length '+enc.encode(stream).length+' >>\nstream\n',stream,'\nendstream');
  const xref=len;
  let x='xref\n0 6\n0000000000 65535 f \n';
  for(let i=1;i<=5;i++) x+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
  push(x+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  const out=new Uint8Array(len);let off=0;for(const c of chunks){out.set(c,off);off+=c.length;}return out;
}

 // Proje başına en çok sekiz pafta; eski draw kaydı tek paftaya göç eder.
export const PAFTA_LIMIT=8;
export function paftaSan(book,legacy,san){
  const raw=Array.isArray(book?.pages)?book.pages.slice(0,PAFTA_LIMIT):[];
  const pages=(raw.length?raw:[legacy]).map(p=>san(p));
  const active=Number.isInteger(book?.active)?Math.max(0,Math.min(pages.length-1,book.active)):0;
  return {active,pages};
}
export function paftaGuncelle(book,current,san){
  const b=paftaSan(book,current,san);
  b.pages[b.active]=san(current);
  return b;
}
export function paftaIslem(book,current,action,san){
  const b=paftaGuncelle(book,current,san);
  if(action==='add'&&b.pages.length<PAFTA_LIMIT){
    b.pages.push(san(current));b.active=b.pages.length-1;
  }else if(action==='delete'&&b.pages.length>1){
    b.pages.splice(b.active,1);b.active=Math.min(b.active,b.pages.length-1);
  }else if(Number.isInteger(action)&&action>=0&&action<b.pages.length){b.active=action;}
  return b;
}
