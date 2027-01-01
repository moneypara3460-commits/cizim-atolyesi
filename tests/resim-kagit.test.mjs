import assert from 'node:assert/strict';
import { kagitBoyutu,resimYerlesim,resimPikselOlcegi,resimPdf,antetSan,antetCells,PAFTA_LIMIT,paftaSan,paftaGuncelle,paftaIslem } from '../resim-kagit.js';
import { sheetLayout } from '../logic.js';
const expected={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]};
for(const [f,[a,b]] of Object.entries(expected)) for(const yon of ['yatay','dikey']){
  const [w,h]=yon==='dikey'?[a,b]:[b,a];
  assert.deepEqual(kagitBoyutu(f,yon),{w,h});
  const l=resimYerlesim(80,40,60,f,yon);
  assert.deepEqual(l.sheet,{w,h});
  assert.equal(l.front.w/l.scale,80);assert.equal(l.front.h/l.scale,40);assert.equal(l.top.h/l.scale,60);
  for(const v of [l.front,l.side,l.top,l.titleBlock]){assert.ok(v.x>=0&&v.y>=0&&v.x+v.w<=w&&v.y+v.h<=h);}
  assert.ok(Math.round(Math.max(w,h)*resimPikselOlcegi(w,h))<=3500);
  const pdf=resimPdf(new Uint8Array([255,216,255,217]),100,100,w,h);
  const s=Buffer.from(pdf).toString('latin1');
  const m=s.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  assert.ok(m); assert.ok(Math.abs(+m[1]*25.4/72-w)<1e-5);assert.ok(Math.abs(+m[2]*25.4/72-h)<1e-5);
  const x=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(x,x+4),'xref');
  const lines=s.slice(x).split('\n');for(let i=1;i<=5;i++){const n=Number(lines[2+i].slice(0,10));assert.ok(s.slice(n).startsWith(i+' 0 obj'));}
}
assert.deepEqual(resimYerlesim(80,40,60,'A4','yatay'),sheetLayout(80,40,60));
assert.deepEqual(kagitBoyutu('__proto__','invalid'),{w:297,h:210});
assert.throws(()=>resimPdf(new Uint8Array(),1,1,210,297),RangeError);
console.log('A0–A4 / iki yön: 10 boyut, yerleşim, PDF MediaBox, xref, eski A4 ve geçersiz girdi geçti');

assert.deepEqual(antetSan(null),{antet:'temel',cizimNo:'',revizyon:'',cizen:''});
assert.deepEqual(antetSan({antet:'kimlik',cizimNo:'  CA-01 ',revizyon:'B',cizen:'Deniz\nK'}),{antet:'kimlik',cizimNo:'CA-01',revizyon:'B',cizen:'Deniz K'});
assert.equal(antetSan({antet:'__proto__',cizen:123}).antet,'temel');
assert.equal(antetSan({cizen:'x'.repeat(100)}).cizen.length,48);
for(const f of Object.keys(expected))for(const yon of ['yatay','dikey']){
  const base=resimYerlesim(80,40,60,f,yon),l=resimYerlesim(80,40,60,f,yon,'kimlik');
  assert.equal(l.titleBlock.h,base.titleBlock.h+12);assert.equal(l.area.h,base.area.h-12);assert.deepEqual(l.sheet,base.sheet);
  const cells=antetCells(l.titleBlock,'kimlik');assert.equal(cells.length,3);
  for(const [i,c] of cells.entries()){
    assert.ok(Math.abs(c.x-(l.titleBlock.x+i*l.titleBlock.w/3))<1e-7);
    assert.ok(Math.abs(c.y+c.h-(l.titleBlock.y+l.titleBlock.h))<1e-7);
    assert.ok(c.y>=l.titleBlock.y+base.titleBlock.h&&c.x+c.w<=l.sheet.w-10+1e-7);assert.equal(c.h,12);
  }
  assert.deepEqual(antetCells(base.titleBlock,'temel'),[]);
  assert.ok(l.top.y+l.top.h<=l.titleBlock.y+1e-7);
}
console.log('ok Kimlik anteti: eski kayıt, temizleme, 10 sayfada ayrık hücre ve yerleşim');

const sanitizePage=p=>({kagit:p?.kagit==='A3'?'A3':'A4',sheetMode:p?.sheetMode==='cut'?'cut':'normal',refs:Array.isArray(p?.refs)?p.refs.map(x=>({...x})):[]});
const legacy={kagit:'A3',refs:[{id:1}]};
let book=paftaSan(null,legacy,sanitizePage);
assert.deepEqual(book,{active:0,pages:[{kagit:'A3',sheetMode:'normal',refs:[{id:1}]}]});
book=paftaIslem(book,book.pages[0],'add',sanitizePage);
assert.equal(book.active,1);assert.notEqual(book.pages[0].refs,book.pages[1].refs);
book=paftaGuncelle(book,{kagit:'A4',sheetMode:'cut',refs:[]},sanitizePage);
assert.equal(book.pages[0].kagit,'A3');assert.equal(book.pages[1].sheetMode,'cut');
book=paftaIslem(book,book.pages[1],0,sanitizePage);assert.equal(book.active,0);assert.equal(book.pages[1].kagit,'A4');
book=paftaSan(JSON.parse(JSON.stringify(book)),null,sanitizePage);assert.equal(book.pages.length,2);
book=paftaIslem(book,book.pages[0],'delete',sanitizePage);assert.equal(book.pages[0].sheetMode,'cut');
book=paftaIslem(book,book.pages[0],'delete',sanitizePage);assert.equal(book.pages.length,1);
book=paftaSan({active:999,pages:Array(99).fill(null)},null,sanitizePage);
assert.equal(book.pages.length,PAFTA_LIMIT);assert.equal(book.active,PAFTA_LIMIT-1);
assert.equal(paftaIslem(book,book.pages[book.active],'add',sanitizePage).pages.length,PAFTA_LIMIT);
assert.equal(paftaSan({active:-1,pages:[null]},null,sanitizePage).active,0);
console.log('ok Pafta kitabı: eski kayıt, bağımsız ayarlar, sınır, silme ve kayıt göçü');
