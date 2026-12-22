// PHONE MODE: local Android sensors, no BLE, AI or network. No automatic CAD commands.
import { OrientationEngine, phoneSample } from './yonelim.js?v=20261222a';
export function phonePanelKur({ onCad=()=>{}, canCad=()=>false, rotate=()=>false }={}) {
  const element=document.createElement('section'); element.id='ml-phone-panel'; element.className='ml-kart'; element.hidden=true;
  element.setAttribute('aria-label','Telefon kontrol merkezi');
  element.innerHTML=`
    <b class="ml-wear-head">MOTION LINK · PHONE MODE</b>
    <div class="ml-not">Telefonun kendi donanımı. Saat veya Bluetooth bağlantısı gerekmez.</div>
    <div class="ml-satir"><span>Sensörler</span><b id="ml-phone-state">Kapalı</b></div>
    <div class="ml-wear-grid">
      <button type="button" data-phone-action="start">📈 Sensörleri başlat</button>
      <button type="button" data-phone-action="stop" disabled>■ Sensörleri durdur</button>
      <button type="button" data-phone-action="battery">🔋 Pil durumu</button>
      <button type="button" data-phone-action="vibrate">📳 Titreşim testi</button>
      <button type="button" data-phone-action="info">⚙ Cihaz bilgileri</button>
      <button type="button" data-phone-action="calibrate" disabled>⊕ Kalibrasyon</button>
      <button type="button" data-phone-action="cad" disabled>◈ 3B görünüm kontrolü</button>
      <button type="button" data-phone-action="gesture" disabled>✋ Hareket komutları<small>Geliştirilecek</small></button>
      <button type="button" data-phone-action="alerts" disabled>⚠ Mühendislik uyarıları<small>Geliştirilecek</small></button>
      <button type="button" data-phone-action="log">≡ Yerel günlük</button>
    </div>
    <b>Deneysel ölçümler · derece</b>
    <div class="ml-satir"><span>Referansa göre açı</span><b id="ml-phone-angle">—</b></div>
    <div class="ml-satir"><span>X / Y eğimi</span><b id="ml-phone-tilt">—</b></div>
    <div class="ml-satir"><span>Su terazisi</span><b id="ml-phone-level">—</b></div>
    <div class="ml-phone-axis" aria-label="Deneysel terazi göstergeleri"><span><b>X</b><meter id="ml-phone-meter-x" min="-10" max="10" low="-1" high="1" optimum="0" value="0" hidden></meter></span><span><b>Y</b><meter id="ml-phone-meter-y" min="-10" max="10" low="-1" high="1" optimum="0" value="0" hidden></meter></span></div>
    <div class="ml-not">Düz, sabit yüzeyde kullan. Ölçümler sertifikalı değildir; telefon kılıfı ve sensör sapması etkiler.</div>
    <b>İvmeölçer · m/s²</b><div class="ml-phone-axis" id="ml-phone-acc"></div>
    <b>Jiroskop · °/s</b><div class="ml-phone-axis" id="ml-phone-gyro"></div>
    <b>Manyetik alan · µT</b><div class="ml-phone-axis" id="ml-phone-mag"></div>
    <div class="ml-satir"><span>Pil</span><b id="ml-phone-battery">—</b></div>
    <div class="ml-not" id="ml-phone-info"></div>
    <div class="ml-not ml-wear-status" id="ml-phone-status" role="status">Başlatmak için sensör düğmesine bas.</div>
    <details class="ml-det" id="ml-phone-log"><summary>Yerel günlük</summary><ul class="ml-liste"></ul></details>`;
  const q=id=>element.querySelector('#ml-phone-'+id);
  const button=a=>element.querySelector('[data-phone-action="'+a+'"]');
  const plugin=()=>window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.getPlatform?.()==='android'?window.Capacitor?.Plugins?.TelefonSensor:null;
  let running=false, timer=null, generation=0, pendingStart=false, cad=false, watchdog=null, lastGood=0, rawAt=0, calibrationAt=null;
  const engine=new OrientationEngine('phone');
  const fmt=x=>Number.isFinite(x)?x.toFixed(1)+'°':'—';
  function blank(){for(const k of ['angle','tilt','level'])q(k).textContent='—';for(const k of ['meter-x','meter-y'])q(k).hidden=true;}
  function endCad(){if(cad){cad=false;engine.rebase();onCad(false);}}
  function orientation(d){
    const result=engine.feed(phoneSample(d));
    if(!result){if(performance.now()-lastGood>400){const was=cad||!!engine.samples;endCad();engine.reset();calibrationAt=null;blank();controls();if(was)say('Yönelim verisi kesildi; yeniden kalibre et.');}return;}
    lastGood=performance.now();const sampleT=engine.t; // zaman aşımı sensörün kendi saatiyle: yavaş çizim süreyi yemez
    if(result.calibration==='moving'){calibrationAt=null;say('Kalibrasyon reddedildi: cihazı sabit tut.');}
    if(result.calibration==='restarted')say('Sensör örnekleri kesintili; sabit kal, kalibrasyon yeniden ölçülüyor.');
    if(result.calibration==='ok'){calibrationAt=null;say('Referans kalibrasyonu tamamlandı.');}
    if(calibrationAt!==null&&sampleT-calibrationAt>5000){engine.cancelCalibration();calibrationAt=null;say('Kalibrasyon zaman aşımı.');}
    const m=result.measure;
    q('angle').textContent=fmt(m.relative);
    q('tilt').textContent=result.stable?fmt(m.x)+' / '+fmt(m.y):'Hareket var';
    q('level').textContent=result.stable?(m.level?'Düz (±1° deneysel)':fmt(m.tilt)+' eğim'):'Sabit tut';
    for(const k of ['x','y']){const meter=q('meter-'+k);meter.hidden=!result.stable;meter.value=Math.max(-10,Math.min(10,m[k]));}
    if(cad){if(!result.calibrated||!canCad()){endCad();say('3B kontrol durdu: diğer kontrol veya sensör öncelikli.');}else{const delta=engine.delta();if(delta&&!rotate(delta)){endCad();say('3B görünüm kullanılamıyor.');}}}
    controls();
  }
  function say(s){q('status').textContent=s;const li=document.createElement('li');li.textContent=s;const ul=q('log').querySelector('ul');ul.prepend(li);while(ul.children.length>20)ul.lastElementChild.remove();}
  function axis(id,values){q(id).replaceChildren();for(const [i,k] of ['X','Y','Z'].entries()){const span=document.createElement('span'),b=document.createElement('b');b.textContent=k;span.append(b,Number.isFinite(values?.[i])?values[i].toFixed(2):'—');q(id).append(span);}}
  function clear(){for(const k of ['acc','gyro','mag'])axis(k,null);}
  function controls(){button('start').disabled=running||pendingStart;button('stop').disabled=!running&&!pendingStart;q('state').textContent=running?'Veri okunuyor':pendingStart?'Başlatılıyor':'Kapalı';button('calibrate').disabled=!running||!engine.q||!!engine.samples||cad;button('cad').disabled=!running||!engine.reference||cad;}
  function stop(){endCad();engine.reset();calibrationAt=null;lastGood=0;blank();generation++;running=false;pendingStart=false;clearTimeout(timer);timer=null;clearInterval(watchdog);watchdog=null;controls();clear();const p=plugin();if(p)p.durdur().catch(()=>{});}
  async function tick(g){if(!running||g!==generation)return;try{const p=plugin();if(!p)throw Error('Yerel sensör köprüsü yok');const d=await p.oku();if(!running||g!==generation)return;if(!d.aktif)throw Error('Sensör oturumu kapandı');if(performance.now()-rawAt>=250){rawAt=performance.now();axis('acc',d.ivme);axis('gyro',d.jiroskop);axis('mag',d.manyetik);}orientation(d);q('state').textContent=(d.ivme||d.jiroskop||d.manyetik)?'Canlı veri':'Örnek bekleniyor';timer=setTimeout(()=>tick(g),50);}catch(e){if(g===generation){stop();say('Sensör okuma durdu: '+(e.message||e));}}}
  element.addEventListener('click',async e=>{const b=e.target.closest('[data-phone-action]');if(!b||b.disabled)return;const a=b.dataset.phoneAction;
    if(a==='log'){q('log').open=!q('log').open;return;}
    if(a==='stop'){stop();say('Sensörler durduruldu.');return;}
    if(a==='calibrate'){engine.calibrate();calibrationAt=engine.t;controls();say('Telefonu en az 1 saniye sabit tut.');return;}
    if(a==='cad'){if(!canCad()){say('Diğer kontrolleri kapat ve 3B görünümü aç.');return;}cad=true;engine.rebase();onCad(true);controls();say('3B kamera kontrolü açık.');return;}
    const p=plugin();if(!p){say('Gerçek sensörler için yeni Çizim Atölyesi Android paketi gerekir. Tarayıcıda sahte değer gösterilmez.');return;}
    try{
      if(a==='start'){const g=++generation;pendingStart=true;controls();let d;try{d=await p.baslat();}catch(e){if(g===generation){stop();say('Sensör başlatılamadı: '+(e.message||e));}return;}if(g!==generation){if(!pendingStart&&!running)p.durdur().catch(()=>{});return;}pendingStart=false;if(!d.aktif){stop();say('Kullanılabilir sensör bulunamadı.');return;}running=true;lastGood=performance.now();watchdog=setInterval(()=>{if(cad&&performance.now()-lastGood>400){stop();say('Yönelim zaman aşımı; 3B kontrol durduruldu.');}},100);controls();say('Yerel sensör okuma başladı. Model kendiliğinden hareket etmez.');tick(g);}
      else if(a==='battery'){const d=await p.bilgi();q('battery').textContent=Number.isFinite(d.pil)?'%'+d.pil:'Okunamadı';say('Pil bilgisi cihazdan sorgulandı.');}
      else if(a==='vibrate'){const d=await p.titret();say(d.ok?'Titreşim isteği cihaza verildi.':'Titreşim donanımı kullanılamıyor.');}
      else if(a==='info'){const d=await p.bilgi();q('info').textContent=[d.model,'Android '+d.android,'İvme: '+(d.ivme?'var':'yok'),'Jiroskop: '+(d.jiroskop?'var':'yok'),'Manyetik: '+(d.manyetik?'var':'yok')].join(' · ');say('Cihaz bilgisi okundu.');}
    }catch(e){say('İşlem yapılamadı: '+(e.message||e));}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  clear();blank();controls();return {element,stop,get cad(){return cad;}};
}
