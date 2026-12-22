import { DERINLIK_PAKETI } from './depth-local-paket.js?v=20261222a';
import { PHOTO_VIEWS, OPTIONAL_VIEWS, MAX_PHOTOS, validatePhotoSet, imageFileToDataUrl, validateReferenceDimension } from './photo-multiview.js?v=20261202f';
import { photoToParts, partsBounds } from './photo-parts.js?v=20261204a';
import { aiHata, AG_HATASI } from '../ai-hata.js?v=20261202a';
import { aiOnayZorunlu } from '../ai-onay.js?v=20261210b';
import { kimlikKarti, kutuphaneKarsiligi } from './parca-kimlik.js?v=20261216j';
import { olcuyeOturt, olcuDenetle, kesinlikOzeti } from './olcu-oturt.js?v=20261203b';
import { onarimKarti, oturtmaHtml } from './onarim-kart.js?v=20261203a';

const ENDPOINT = 'https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/foto-model-multiview';
const PUB_KEY = 'sb_publishable_urzQtn-1lE1-obSXF_ivQg_wZbQMRDr';
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = n => (Math.round(n*10)/10).toLocaleString('tr-TR');

async function headers() {
  let session;
  try { session = await (await import('../hesap/session.js')).validSession(); } catch (_) {}
  if (!session?.access_token) throw new Error('Yapay zekâ için önce Google ile giriş yap.');
  return {'content-type':'application/json',apikey:PUB_KEY,authorization:'Bearer '+session.access_token};
}

export function openMultiViewPhotoModel(api) {
  const views=[...PHOTO_VIEWS,...OPTIONAL_VIEWS];
  const photos=new Map();
  const root=document.createElement('div');
  root.id='sc';
  if(!document.getElementById('sc-multiview-css')){const st=document.createElement('style');st.id='sc-multiview-css';st.textContent=`
#sc{position:fixed;inset:0;z-index:45;background:#0b1220;color:#fff;display:flex;flex-direction:column;overflow:auto;font:14px system-ui}
#sc .r{display:flex;gap:7px;padding:7px 10px;align-items:center;flex-wrap:wrap}
#sc .ttl{flex:1;text-align:center;font-weight:700}
#sc button{font:inherit;color:#fff;background:#1e293b;border:0;border-radius:8px;padding:10px;font-weight:600}
#sc button.ok{background:#15803d}#sc button.on{background:#0369a1}#sc button:disabled{opacity:.45}
#sc .card{background:#111c31;border:1px solid #263650;border-radius:10px;padding:10px;margin:8px 10px 0;line-height:1.45}
#sc .muted{color:#94a3b8;font-size:12px}#sc .warn{color:#fbbf24}#sc .err{color:#fca5a5}
#sc input{font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:7px;padding:8px;max-width:100%;min-width:0}
#sc .slot{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #263650}
#sc .slot:last-child{border:0}#sc .slot img{width:54px;height:54px;object-fit:cover;border-radius:7px}
#sc .grow{flex:1}#sc .res{white-space:pre-line}
`;document.head.appendChild(st);}
  root.innerHTML=`
<div class="r"><button data-a="close">✕ Kapat</button><div class="ttl">AI Fotoğraftan CAD · Çoklu Görünüş</div></div>
<div class="card"><b>En az 4 farklı açı gerekli.</b><div class="muted">Aynı parçayı ön, üst, yan ve perspektif açılarından çek. Tek fotoğrafla analiz başlatılamaz.</div><div id="mv-slots"></div></div>
<div class="card"><b>Referans ölçüsü (önerilir)</b><div class="r" style="padding:6px 0"><input id="mv-known" type="number" min="1" max="5000" step=".1" placeholder="Ölçü (mm)" style="width:130px"><select id="mv-axis" style="flex:1"><option value="x">X genişliği</option><option value="y">Y yüksekliği</option><option value="z">Z derinliği</option></select></div><div class="muted">Kumpasla bildiğin tek bir ölçüyü gir. Ölçü girilmezse model ölçeği tahminidir. Fotoğraftan görünmeyen iç detaylar kesin olarak çıkarılamaz.</div><input id="mv-hint" maxlength="300" placeholder="Parça hakkında not (isteğe bağlı)" style="width:100%;margin-top:8px"><label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input id="mv-kirik" type="checkbox"> 🔧 Parça kırık / eksik: sağlam hâlini tamamla</label></div>
<div class="r"><button data-a="analyze" class="on grow">Fotoğrafları analiz et</button><button data-a="depth-local" class="grow" hidden>Yerel AI derinlik (deneysel)</button></div>
<div class="card res" id="mv-result" style="display:none"></div>
<div class="r" id="mv-add" style="display:none;padding-bottom:14px"><button data-a="add" class="ok grow">✓ Modeli CAD'e ekle</button></div>`;
  document.body.appendChild(root);
  const $=id=>root.querySelector('#'+id);
  const close=()=>root.remove();
  const render=()=>{
    $('mv-slots').innerHTML=views.map(v=>{
      const p=photos.get(v.id);
      return `<div class="slot"><div><b>${esc(v.label)}</b>${v.help?`<div class="muted">${esc(v.help)}</div>`:''}<div class="muted">${p?esc(p.file.name):'Henüz yüklenmedi'}</div><label><input data-view="${v.id}" type="file" accept="image/*"></label></div>${p?`<img src="${p.preview}" alt="${esc(v.label)}">`:''}</div>`;
    }).join('');
  };
  render();
  // Only show the experimental module in builds that actually package its verified assets.
  if(DERINLIK_PAKETI)fetch(new URL('../vendor/depth-anything/manifest.json',import.meta.url),{cache:'no-store'})
    .then(r=>r.ok?r.json():null).then(m=>{
      if(m?.contract==='depth-anything-local/1'&&root.isConnected)root.querySelector('[data-a="depth-local"]').hidden=false;
    }).catch(()=>{});
  let model=null,busy=false,kimlik=null,sonVeri=null,sonKnown=null,sonAxis='x';
  root.addEventListener('change',ev=>{
    const id=ev.target.dataset.view, file=ev.target.files?.[0];
    if(!id||!file)return;
    if(!String(file.type).startsWith('image/')){api.toast('Lütfen resim dosyası seç.');return;}
    if(file.size>60*1024*1024){api.toast('Her fotoğraf en fazla 60 MB olabilir.');return;}
    const previous=photos.get(id);if(previous?.preview)URL.revokeObjectURL(previous.preview);
    photos.set(id,{view:id,file,preview:URL.createObjectURL(file)});
    model=null;$('mv-add').style.display='none';render();
  });
  root.addEventListener('click',async ev=>{
    const action=ev.target.closest('[data-a]')?.dataset.a;if(!action)return;
    if(action==='close'){for(const p of photos.values())URL.revokeObjectURL(p.preview);close();return;}
    if(action==='depth-local'){
      if(document.getElementById('depth-local-overlay'))return;
      const overlay=document.createElement('div');overlay.id='depth-local-overlay';
      overlay.style.cssText='position:fixed;inset:0;z-index:70;background:#0b1220;display:flex;flex-direction:column';
      const closeBtn=document.createElement('button');closeBtn.type='button';closeBtn.textContent='✕ Derinlik analizini kapat';
      closeBtn.style.cssText='padding:12px;background:#273449;color:white;border:0;font:600 15px system-ui';
      const frame=document.createElement('iframe');frame.title='Yerel göreli derinlik analizi';
      frame.src=new URL('./depth-local.html',import.meta.url).href;
      frame.style.cssText='border:0;width:100%;flex:1;min-height:0';
      closeBtn.onclick=()=>overlay.remove();overlay.append(closeBtn,frame);document.body.appendChild(overlay);
      return;
    }
    if(action==='analyze'&&!busy){
      const list=[...photos.values()],check=validatePhotoSet(list);
      if(!check.ok){$('mv-result').style.display='';$('mv-result').innerHTML='<span class="warn">'+check.errors.map(esc).join('\n')+'</span>';return;}
      const raw=$('mv-known').value.trim(),axis=$('mv-axis').value;
      let known=null;
      if(raw){const v=validateReferenceDimension(axis,raw);if(!v.ok){api.toast(v.error);return;}known=v.mm;}
      busy=true;model=null;$('mv-add').style.display='none';$('mv-result').style.display='';$('mv-result').textContent='Görüntüler birlikte analiz ediliyor…';
      try{
        const images=[];
        for(const p of list)images.push({view:p.view,image:await imageFileToDataUrl(p.file)});
        const h=await headers();
        await aiOnayZorunlu();
        let response;
        try{response=await fetch(ENDPOINT,{method:'POST',headers:h,body:JSON.stringify({images,hint:$('mv-hint').value.trim(),known:known?{mm:known,axis}:undefined,kirik:$('mv-kirik').checked||undefined})});}
        catch(e){throw new Error(AG_HATASI);}
        const data=await response.json().catch(()=>({}));
        if(!response.ok||!data.ok)throw new Error(aiHata(response.status,data));
        sonVeri=data.result;sonKnown=known;sonAxis=axis;
        model=photoToParts(data.result,known,axis);
        if(!model.ok)throw new Error('Fotoğraflardan geçerli bir katı başlangıç modeli üretilemedi.');
        const bb=partsBounds(model.parts),solid=model.parts.filter(p=>p.op==='add').length,cut=model.parts.length-solid;
        $('mv-result').innerHTML='<b>Çoklu görünüş analizi tamamlandı</b>\n'+solid+' katı özellik'+(cut?', '+cut+' kesme özelliği':'')+'\nYaklaşık sınır: '+fmt(bb.size[0])+' × '+fmt(bb.size[1])+' × '+fmt(bb.size[2])+' mm (X × Y × Z)\nGüven: '+esc(data.result.confidence||'low')+'\n<span class="warn">'+esc([data.result.notes,...model.notes].filter(Boolean).join(' ' )||'Ölçüleri doğrulayın.')+'</span>\n<span class="muted">Bu aşamadaki model mevcut ilkel CAD özelliklerine çevrilir. Serbest biçimli NURBS yüzeylerin otomatik ve hassas rekonstrüksiyonu henüz garanti edilmez. Ölçüleri üretim öncesi doğrula.</span>';
        kimlik=data.result.identity||null;
        for(const id of ['mv-kimlik','mv-onarim']){const eski=document.getElementById(id); if(eski)eski.remove();}
        if(kimlik)$('mv-result').insertAdjacentHTML('beforebegin',kimlikKarti(kimlik));
        const onarim=onarimKarti(data.result.repair);
        if(onarim)$('mv-result').insertAdjacentHTML('beforebegin',onarim);
        $('mv-add').style.display='';
      }catch(e){$('mv-result').innerHTML='<span class="err">'+esc(e.message||String(e))+'</span>';}
      finally{busy=false;}
      return;
    }
    if(action==='oturt'&&sonVeri){
      const olc=(sonVeri.repair&&sonVeri.repair.measure)||[],vals=[];
      for(let i=0;i<olc.length;i++){const d=olcuDenetle(olc[i].field,root.querySelector('[data-olc="'+i+'"]').value);if(!d.ok){api.toast(olc[i].label+': '+d.hata);return;}vals.push(d.deger);}
      if(!vals.some(v=>v!=null)){api.toast('En az bir ölçü gir');return;}
      const o=olcuyeOturt(sonVeri,vals);
      // doğrusal ölçü girilmediyse (yalnız diş sayısı) baştaki referans ölçüsü geçerli kalır
      const dogrusal=olc.some((m,i)=>m.field!=='teeth'&&vals[i]!=null);
      const yeni=photoToParts(o.result,dogrusal?null:sonKnown,sonAxis);
      if(!yeni.ok){api.toast('Ölçülerle model kurulamadı');return;}
      model=yeni;
      const bb=partsBounds(model.parts);
      $('mv-olc-sonuc').innerHTML=oturtmaHtml(o,kesinlikOzeti(o.durum))+'<div class="muted">Yeni sınır: '+fmt(bb.size[0])+' × '+fmt(bb.size[1])+' × '+fmt(bb.size[2])+' mm</div>';
      $('mv-result').innerHTML='<b>Model kumpas ölçülerine oturtuldu</b>\n'+model.parts.filter(p=>p.op==='add').length+' katı özellik · sınır '+fmt(bb.size[0])+' × '+fmt(bb.size[1])+' × '+fmt(bb.size[2])+' mm\n<span class="muted">Her ölçünün kaynağı üstteki kartta: ✅ ölçüldü, 📐 standart, ⚠️ tahmin.</span>';
      api.toast('Model ölçülere oturtuldu');
      return;
    }
    if(action==='std'&&kimlik){
      const k=kutuphaneKarsiligi(kimlik);
      if(k&&api.addStd){api.addStd(k);api.toast(k.yazi+' kütüphaneden eklendi');for(const p of photos.values())URL.revokeObjectURL(p.preview);close();}
      return;
    }
    if(action==='add'&&model?.ok){
      api.addParts(model.parts,'Çoklu Fotoğraf CAD Modeli',{minX:partsBounds(model.parts).min[0]});
      api.toast('Model CAD çalışma alanına eklendi. Ölçüleri doğrula.');
      for(const p of photos.values())URL.revokeObjectURL(p.preview);
      close();
    }
  });
}
