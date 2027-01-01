// Teknik resim için küçük, çevrimdışı vektör PDF yazıcısı.
// Canvas'a benzer çizim API'si; görüntü / JPEG / piksel kabul etmez. Birim: pafta koordinatı (px/K = mm).
// PDF 1.4, yerleşik Helvetica / Helvetica-Bold ve teknik işaretler için Type3 vektör glifleri.
// Türkçe harfler Differences ve ToUnicode ile eşlenir; desteklenmeyen karakterde çıktı reddedilir.
const PT=72/25.4;
const WIDTH=[
[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
const UPPER=[
[278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
[278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
const TR={'ğ':[129,'gbreve','g'],'Ğ':[141,'Gbreve','G'],'ş':[143,'scedilla','s'],'Ş':[144,'Scedilla','S'],'ı':[157,'dotlessi','i'],'İ':[127,'Idotaccent','I']};
const WIN={'€':[128,556,556],'…':[133,1000,1000],'–':[150,556,556],'—':[151,1000,1000],'‘':[145,222,278],'’':[146,222,278],'“':[147,333,500],'”':[148,333,500],'•':[149,350,350]};
// 1000 em: teknik glifler çizgidir, resim değildir. Ayrı ToUnicode haritası ile karakterler korunur.
const SYMBOL=[
 ['□',700,'65 65 570 570 re S'],
 ['⌀',780,'390 60 m 550 60 680 190 680 350 c 680 510 550 640 390 640 c 230 640 100 510 100 350 c 100 190 230 60 390 60 c S 75 0 m 705 700 l S'],
 ['→',900,'80 350 m 820 350 l 590 580 l 820 350 m 590 120 l S'],
 ['←',900,'820 350 m 80 350 l 310 580 l 80 350 m 310 120 l S'],
 ['↔',900,'80 350 m 820 350 l 590 580 l 820 350 m 590 120 l 80 350 m 310 580 l 80 350 m 310 120 l S'],
 ['−',584,'60 350 m 524 350 l S'],
 ['≤',650,'560 640 m 90 405 l 560 170 l 90 50 m 560 50 l S'],
 ['≥',650,'90 640 m 560 405 l 90 170 l 90 50 m 560 50 l S'],
 ['≈',650,'70 465 m 220 640 420 290 580 465 c 70 230 m 220 405 420 55 580 230 c S'],
 ['μ',650,'140 -160 m 140 510 l 140 210 m 140 10 500 10 500 210 c 500 510 l 500 30 m 580 30 l S']
];
const SYM=new Map(SYMBOL.map((a,i)=>[a[0],{font:3,code:32+i,width:a[1]}]));
const finite=(v)=>{if(!Number.isFinite(v)||Math.abs(v)>1e9)throw new RangeError('PDF coordinate');return String(+v.toFixed(6));};
const F=(...a)=>a.map(finite).join(' ');
const hex=(v,n=2)=>v.toString(16).toUpperCase().padStart(n,'0');
const glyph=(ch,bold)=>{
  if(SYM.has(ch))return SYM.get(ch);
  const f=bold?1:0,k=ch.codePointAt(0);let code=k,width;
  if(TR[ch]){code=TR[ch][0];width=WIDTH[f][TR[ch][2].charCodeAt(0)-32];if(ch==='ı')width=278;}
  else if(WIN[ch]){code=WIN[ch][0];width=WIN[ch][1+f];}
  else if(k>=32&&k<=126)width=WIDTH[f][k-32];
  else if(k>=160&&k<=255)width=UPPER[f][k-160];
  else return null;
  return {font:f+1,code,width};
};
function cmap(entries,name){
  const a=entries.map(([code,ch])=>'<'+hex(code)+'> <'+hex(ch.codePointAt(0),4)+'>');
  const chunks=[];for(let i=0;i<a.length;i+=100){const c=a.slice(i,i+100);chunks.push(c.length+' beginbfchar\n'+c.join('\n')+'\nendbfchar');}
  return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /'+name+' def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n'+chunks.join('\n')+'\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
}
const fontEntries=()=>[...Array.from({length:95},(_,i)=>[i+32,String.fromCharCode(i+32)]),...Array.from({length:96},(_,i)=>[i+160,String.fromCharCode(i+160)]),...Object.entries(TR).map(([c,v])=>[v[0],c]),...Object.entries(WIN).map(([c,v])=>[v[0],c])];
// Sayfa kayıtları yalnızca başarılı çizim bağlamından üretilebilir; ham PDF işlemleri dışarıdan alınmaz.
const pageRecords=new WeakSet();
export function vectorDocument(pages){
  if(!Array.isArray(pages)||pages.length<1||pages.length>8||pages.some(p=>!pageRecords.has(p)))throw new RangeError('PDF pages');
  if(pages.reduce((n,p)=>n+p.ops.length,0)>48e6)throw new RangeError('PDF document size limit');
  return documentPDF(pages);
}
function documentPDF(sheets){
  const objects=[],add=s=>(objects.push(s),objects.length),stream=s=>'<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream';
  const unicode=add(stream(cmap(fontEntries(),'CADLatin')));
  const diffs=Object.values(TR).map(([code,name])=>code+' /'+name).join(' ');
  const fonts=['Helvetica','Helvetica-Bold'].map((name,i)=>{
    const widths=Array.from({length:224},(_,j)=>0);
    for(const [code,ch] of fontEntries())widths[code-32]=glyph(ch,!!i).width;
    return add('<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /FirstChar 32 /LastChar 255 /Widths ['+widths.join(' ')+'] /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences ['+diffs+'] >> /ToUnicode '+unicode+' 0 R >>');
  });
  const su=add(stream(cmap(SYMBOL.map((s,i)=>[i+32,s[0]]),'CADSymbols')));
  const ids=SYMBOL.map((s)=>add(stream(s[1]+' 0 0 -200 '+s[1]+' 800 d1\n55 w 1 J 1 j\n'+s[2])));
  fonts.push(add('<< /Type /Font /Subtype /Type3 /Name /CADSymbols /FontBBox [0 -200 1000 800] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << '+ids.map((id,i)=>'/S'+i+' '+id+' 0 R').join(' ')+' >> /Encoding << /Type /Encoding /Differences [32 '+ids.map((_,i)=>'/S'+i).join(' ')+'] >> /FirstChar 32 /LastChar '+(31+ids.length)+' /Widths ['+SYMBOL.map(s=>s[1]).join(' ')+'] /Resources << >> /ToUnicode '+su+' 0 R >>'));
  const parent=objects.length+2*sheets.length+1;
  const kids=sheets.map(({w,h,ops})=>{
    const cs=add(stream(ops));
    return add('<< /Type /Page /Parent '+parent+' 0 R /MediaBox [0 0 '+F(w*PT,h*PT)+'] /Resources << /Font << '+fonts.map((id,i)=>'/F'+(i+1)+' '+id+' 0 R').join(' ')+' >> >> /Contents '+cs+' 0 R >>');
  });
  const pages=add('<< /Type /Pages /Kids ['+kids.map(id=>id+' 0 R').join(' ')+'] /Count '+kids.length+' >>'),root=add('<< /Type /Catalog /Pages '+pages+' 0 R >>');
  let out='%PDF-1.4\n%CAD-vector\n';const offsets=[];
  objects.forEach((s,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});
  const xref=out.length;
  out+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objects.length+1)+' /Root '+root+' 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return new TextEncoder().encode(out); // bütün içerik ASCII: ofsetler bayt ile aynı
}
const color=(v)=>{
  if(typeof v!=='string'||!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v))throw new RangeError('PDF color');
  let h=v.slice(1);if(h.length===3)h=[...h].map(c=>c+c).join('');
  return F(...[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255));
};
export function vectorSheet(w,h,K){
  if(![w,h,K].every(v=>Number.isFinite(v)&&v>0&&v<10000))throw new RangeError('PDF size');
  const unit=PT/K,ops=['q '+F(unit,0,0,-unit,0,h*PT)+' cm'],stack=[];
  let state={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,lineCap:'butt',lineJoin:'miter',font:'10px sans-serif',textAlign:'start',textBaseline:'alphabetic',dash:[]};
  let path=[],current=null,sub=null,missing=new Set(),failure='',length=0;
  const emit=(s)=>{length+=s.length;if(length>24e6)throw new RangeError('PDF size limit');ops.push(s);};
  const fontInfo=()=>{const size=Number(/(\d+(?:\.\d+)?)px/.exec(state.font)?.[1]);if(!(size>0))throw new RangeError('PDF font');return {size,bold:/\bbold\b/.test(state.font)};};
  const textRun=(str)=>{
    const {size,bold}=fontInfo(),gs=[];
    for(const c of String(str).normalize('NFC')){
      let g=glyph(c,bold);
      if(!g){missing.add('U+'+hex(c.codePointAt(0),4));g=glyph('?',bold);}
      gs.push(g);
    }
    return {size,gs,width:gs.reduce((a,g)=>a+g.width,0)*size/1000};
  };
  const strokeStyle=()=>color(state.strokeStyle)+' RG '+finite(state.lineWidth)+' w '+({butt:0,round:1,square:2}[state.lineCap]??0)+' J '+({miter:0,round:1,bevel:2}[state.lineJoin]??0)+' j ['+F(...state.dash)+'] 0 d';
  const paint=(p,kind)=>{if(!p.length)return;emit((kind==='S'?strokeStyle():color(state.fillStyle)+' rg')+'\n'+p.join('\n')+'\n'+kind);};
  const g={
    save(){stack.push({...state,dash:[...state.dash]});emit('q');},
    restore(){if(!stack.length){failure='PDF graphics state';return;}state=stack.pop();emit('Q');},
    translate(x,y){emit('1 0 0 1 '+F(x,y)+' cm');},
    rotate(a){emit(F(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)+' cm');},
    beginPath(){path=[];current=null;sub=null;},
    moveTo(x,y){path.push(F(x,y)+' m');current=[x,y];sub=current;},
    lineTo(x,y){if(!current){g.moveTo(x,y);return;}path.push(F(x,y)+' l');current=[x,y];},
    closePath(){if(current){path.push('h');current=sub;}},
    rect(x,y,w,h){path.push(F(x,y,w,h)+' re');current=[x,y];sub=current;},
    arc(x,y,r,start,end,ccw=false){
      if(!(r>=0)||![x,y,r,start,end].every(Number.isFinite))throw new RangeError('PDF arc');
      const tau=2*Math.PI;let delta=end-start;
      if(!ccw)delta=delta>=tau?tau:((delta%tau)+tau)%tau;
      else delta=delta<=-tau?-tau:-(((-delta%tau)+tau)%tau);
      const point=a=>[x+r*Math.cos(a),y+r*Math.sin(a)],a0=point(start);
      if(!current)g.moveTo(...a0);else if(Math.hypot(current[0]-a0[0],current[1]-a0[1])>1e-8)g.lineTo(...a0);
      if(!delta||!r)return;
      const n=Math.ceil(Math.abs(delta)/(Math.PI/2)),d=delta/n;
      for(let i=0;i<n;i++){
        const a=start+i*d,b=a+d,t=4/3*Math.tan(d/4),p=point(a),q=point(b);
        path.push(F(p[0]-r*Math.sin(a)*t,p[1]+r*Math.cos(a)*t,q[0]+r*Math.sin(b)*t,q[1]-r*Math.cos(b)*t,q[0],q[1])+' c');current=q;
      }
    },
    stroke(){paint(path,'S');},fill(){paint(path,'f');},
    clip(){if(path.length)emit(path.join('\n')+'\nW n');},
    strokeRect(x,y,w,h){paint([F(x,y,w,h)+' re'],'S');},
    fillRect(x,y,w,h){paint([F(x,y,w,h)+' re'],'f');},
    setLineDash(a){if(!Array.isArray(a)||a.some(v=>!Number.isFinite(v)||v<0))throw new RangeError('PDF dash');state.dash=a.length%2?[...a,...a]:[...a];},
    measureText(t){return {width:textRun(t).width};},
    fillText(t,x,y,maxWidth){
      const {size,gs,width}=textRun(t);
      if(!gs.length)return;
      if(maxWidth!==undefined&&!(maxWidth>0))return;
      const sx=maxWidth===undefined||!width?1:Math.min(1,maxWidth/width);
      if(['center'].includes(state.textAlign))x-=width*sx/2;
      else if(['right','end'].includes(state.textAlign))x-=width*sx;
      const baseline={top:.78,hanging:.65,middle:.26,alphabetic:0,ideographic:-.15,bottom:-.22}[state.textBaseline]??0;
      y+=baseline*size;
      emit(color(state.fillStyle)+' rg');
      let i=0;while(i<gs.length){
        const f=gs[i].font;let s='',ww=0;
        do{s+=hex(gs[i].code);ww+=gs[i].width;i++;}while(i<gs.length&&gs[i].font===f);
        emit('BT /F'+f+' '+finite(size)+' Tf '+F(sx,0,0,-1,x,y)+' Tm <'+s+'> Tj ET');
        x+=ww*size*sx/1000;
      }
    },
    fail(reason){failure=String(reason||'PDF incomplete');},
    page(){
      if(failure||stack.length||missing.size)throw new Error(failure||(stack.length?'PDF graphics state':'PDF unsupported characters: '+[...missing].join(', ')));
      const page=Object.freeze({w,h,ops:ops.join('\n')+'\nQ'});
      pageRecords.add(page);
      return page;
    },
    build(){return vectorDocument([g.page()]);}
  };
  for(const key of ['fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','font','textAlign','textBaseline'])Object.defineProperty(g,key,{get:()=>state[key],set:v=>{state[key]=v;},enumerable:true});
  return g;
}
