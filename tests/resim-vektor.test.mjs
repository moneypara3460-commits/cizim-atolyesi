import assert from 'node:assert/strict';
import {vectorSheet,vectorDocument} from '../resim-vektor.js';
const decode=b=>new TextDecoder().decode(b);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function checkPDF(s,w,h){
  assert.ok(s.startsWith('%PDF-1.4\n%CAD-vector\n'));
  assert.ok(s.endsWith('%%EOF\n'));
  assert.ok(!/\/Subtype\s*\/Image|\/XObject|\/DCTDecode|\/FlateDecode/.test(s),'görüntü nesnesi yok');
  const m=s.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  assert.ok(m);near(+m[1]*25.4/72,w);near(+m[2]*25.4/72,h);
  const off=+s.match(/startxref\n(\d+)\n%%EOF/)[1];assert.equal(s.slice(off,off+4),'xref');
  const entries=s.slice(off).match(/^\d{10} 00000 n $/gm);assert.ok(entries.length>10);
  entries.forEach((e,i)=>assert.ok(s.startsWith((i+1)+' 0 obj\n',+e.slice(0,10))));
  for(const x of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)){
    const begin=x.index+x[0].length;assert.equal(s.slice(begin+Number(x[1]),begin+Number(x[1])+10),'\nendstream');
  }
}
for(const [w,h,K] of [[297,210,6],[297,420,6],[841,1189,3500/1189]]){
  const g=vectorSheet(w,h,K);
  g.fillStyle='#fff';g.fillRect(0,0,w*K,h*K);
  g.strokeStyle='#111';g.lineWidth=K*.35;
  g.beginPath();g.moveTo(20*K,30*K);g.lineTo(100*K,30*K);g.stroke();
  g.setLineDash([2*K,K]);g.strokeRect(10*K,10*K,100*K,40*K);
  g.save();g.beginPath();g.arc(40*K,40*K,8*K,0,Math.PI*2);g.clip();
  g.beginPath();g.moveTo(25*K,25*K);g.lineTo(55*K,55*K);g.stroke();g.restore();
  g.fillStyle='#111';g.font='bold '+4*K+'px Arial';g.textAlign='center';g.textBaseline='middle';
  assert.ok(g.measureText('Çizim Atölyesi').width>0);
  g.fillText('Çizim Atölyesi ğĞşŞıİ Ø10 □8 ±0,2 × µm ⌀8 →',50*K,80*K,60*K);
  g.save();g.translate(12*K,60*K);g.rotate(-Math.PI/2);g.fillText('80',0,0);g.restore();
  const s=decode(g.build());checkPDF(s,w,h);
  assert.match(s,/\/Subtype \/Type3/);assert.match(s,/\/ToUnicode /);
  for(const code of ['011F','011E','015F','015E','0131','0130','25A1','2300'])assert.ok(s.includes('<'+code+'>'),code);
  assert.match(s,/\/Differences \[129 \/gbreve/);
  assert.match(s,/\bBT \/F2\b/);assert.match(s,/\bBT \/F3\b/);
  assert.match(s,/\nW n\n/);assert.match(s,/ c\n/);assert.match(s,/\] 0 d\n/);
  const first=s.match(/q ([\d.]+) 0 0 (-[\d.]+) 0 ([\d.]+) cm/);
  assert.ok(first);near(+first[1],72/25.4/K);near(+first[2],-72/25.4/K);
  const geom=new RegExp((20*K).toFixed(6).replace(/\.?0+$/,'').replace('.','\\.')+' '+(30*K).toFixed(6).replace(/\.?0+$/,'').replace('.','\\.')+' m');
  assert.ok(geom.test(s),'geometrik çizgi');
}
const regular=vectorSheet(210,297,6);regular.font='12px Arial';near(regular.measureText('80').width,13.344);
regular.fillText('漢',1,1);assert.throws(()=>regular.build(),/unsupported characters: U\+6F22/);
const bad=vectorSheet(210,297,6);bad.save();assert.throws(()=>bad.build(),/graphics state/);
const partial=vectorSheet(210,297,6);partial.fail('geometry incomplete');assert.throws(()=>partial.build(),/geometry incomplete/);
assert.throws(()=>vectorSheet(0,297,6),/size/);
console.log('ok   Vektör PDF: A4/A3/A0 fiziksel boyut, xref, akış uzunluğu, geometrik yollar, metin, teknik işaret ve hata sınırları');

const firstPage=vectorSheet(420,297,6),secondPage=vectorSheet(210,297,3);
firstPage.fillText('FIRST',12,12);secondPage.fillText('SECOND',24,24);
const pages=[firstPage.page(),secondPage.page()],multi=decode(vectorDocument(pages));
checkPDF(multi,420,297);
assert.match(multi,/\/Count 2\b/);
const media=[...multi.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
assert.equal(media.length,2);
near(+media[1][1]*25.4/72,210);near(+media[1][2]*25.4/72,297);
const parent=multi.match(/(\d+) 0 obj\n<< \/Type \/Pages \/Kids \[(\d+) 0 R (\d+) 0 R\] \/Count 2 >>/);
assert.ok(parent);for(const id of parent.slice(2))assert.ok(multi.includes(id+' 0 obj\n<< /Type /Page /Parent '+parent[1]+' 0 R'));
assert.ok(multi.indexOf('<4649525354> Tj ET')<multi.indexOf('<5345434F4E44> Tj ET'));
assert.ok(multi.includes('<4649525354> Tj ET')&&multi.includes('<5345434F4E44> Tj ET'));
assert.throws(()=>vectorDocument([]),/pages/);
assert.throws(()=>vectorDocument([...pages,...pages,...pages,...pages,pages[0]]),/pages/);
assert.throws(()=>vectorDocument([{w:1,h:1,ops:'invalid'}]),/pages/);
assert.throws(()=>bad.page(),/graphics state/);
assert.throws(()=>partial.page(),/geometry incomplete/);
assert.ok(Object.isFrozen(pages[0]));
console.log('ok Çok sayfalı vektör PDF: ayrı MediaBox, sıralama, ortak fontlar, sayfa ağacı, xref ve geçersiz giriş');
