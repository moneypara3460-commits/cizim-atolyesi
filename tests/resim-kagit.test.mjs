import assert from 'node:assert/strict';
import { kagitBoyutu,resimYerlesim,resimPikselOlcegi,resimPdf } from '../resim-kagit.js';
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
