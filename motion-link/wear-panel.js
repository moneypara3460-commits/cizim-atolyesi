// MOTION LINK Samsung: UI-only preview. No BLE, native calls, timers or network.
// Existing CELLY panel remains the default; Samsung preview never routes commands to it.
import { OrientationEngine, wearSample } from './yonelim.js?v=20261220q';
export function wearPanelKur(root, celly, phone) {
  root.innerHTML = `
    <div class="ml-wear-tabs" role="group" aria-label="Kontrol cihazı">
      <button type="button" data-wear-model="celly" class="on" aria-pressed="true">CELLY T-BEAT</button>
      <button type="button" data-wear-model="samsung" aria-pressed="false">Samsung Wear OS</button>
      <button type="button" data-wear-model="phone" aria-pressed="false">PHONE MODE</button>
    </div>
    <section id="ml-wear-panel" class="ml-kart" hidden aria-label="Samsung kontrol merkezi">
      <b class="ml-wear-head">MOTION LINK</b>
      <b>Galaxy Watch4 / Classic</b>
      <div class="ml-satir"><span>Bağlantı</span><b>Bağlı değil</b></div>
      <div class="ml-not">Wear OS telefon köprüsü henüz hazır değil. Gerçek saate komut gönderilmez. CELLY bağlantısı bu panelden yönetilmez.</div>
      <label class="ml-sec"><input id="ml-wear-sim" type="checkbox"> Arayüz simülasyonu (saat gerekmez)</label>
      <div class="ml-wear-grid">
        <button type="button" data-wear-action="connect">🔗 Saate bağlan<small>Kurulum bilgisi</small></button>
        <button type="button" data-wear-action="find" disabled>⌚ Saati bul</button>
        <button type="button" data-wear-action="vibrate" disabled>📳 Titreşim</button>
        <button type="button" data-wear-action="sound" disabled>🔊 Ses kontrolü<small>Geliştirilecek</small></button>
        <button type="button" data-wear-action="battery" disabled>🔋 Pil durumu</button>
        <button type="button" data-wear-action="sensors" disabled>📈 Canlı sensörler<small>Örnek veri</small></button>
        <button type="button" data-wear-action="cad" disabled>◈ 3B model kontrolü<small>Geliştirilecek</small></button>
        <button type="button" data-wear-action="calibrate" disabled>⊕ Kalibrasyon<small>Geliştirilecek</small></button>
        <button type="button" data-wear-action="gesture" disabled>✋ Hareket komutları<small>Geliştirilecek</small></button>
        <button type="button" data-wear-action="alerts" disabled>⚠ Mühendislik uyarıları</button>
        <button type="button" data-wear-action="settings">⚙ Cihaz bilgileri</button>
        <button type="button" data-wear-action="log">≡ Bağlantı günlüğü</button>
      </div>
      <b>Mesaj gönder</b>
      <div class="ml-mesaj"><input id="ml-wear-message" maxlength="120" placeholder="Saate mesaj" aria-label="Saate mesaj" disabled><button type="button" data-wear-action="message" disabled>Gönder</button></div>
      <div class="ml-wear-preview" id="ml-wear-preview">Saat ekranı önizlemesi</div>
      <div class="ml-not ml-wear-status" id="ml-wear-status" role="status">Bağlantı bekleniyor. Simülasyonu açarak arayüzü deneyebilirsin.</div>
      <details class="ml-det" id="ml-wear-log"><summary>Yerel önizleme günlüğü</summary><ul class="ml-liste"></ul></details>
    </section>`;
  root.appendChild(phone.element);
  const panel=root.querySelector('#ml-wear-panel'), sim=root.querySelector('#ml-wear-sim'), msg=root.querySelector('#ml-wear-message'), preview=root.querySelector('#ml-wear-preview'), status=root.querySelector('#ml-wear-status'), log=root.querySelector('#ml-wear-log');
  const demoEngine=new OrientationEngine('wear-sim');
  const demoActions=new Set(['find','vibrate','battery','sensors','alerts','message']);
  function record(text) {
    status.textContent=text;
    const li=document.createElement('li'); li.textContent=text;
    const list=log.querySelector('ul'); list.prepend(li);
    while(list.children.length>20) list.lastElementChild.remove();
  }
  function reset() {
    demoEngine.reset();sim.checked=false; msg.value=''; msg.disabled=true; preview.textContent='Saat ekranı önizlemesi';
    for(const b of panel.querySelectorAll('[data-wear-action]')) if(demoActions.has(b.dataset.wearAction)) b.disabled=true;
    status.textContent='Bağlantı bekleniyor. Simülasyonu açarak arayüzü deneyebilirsin.';
  }
  sim.addEventListener('change',()=>{
    for(const b of panel.querySelectorAll('[data-wear-action]')) if(demoActions.has(b.dataset.wearAction)) b.disabled=!sim.checked;
    msg.disabled=!sim.checked;
    preview.textContent=sim.checked?'SİMÜLASYON • Saat ekranı':'Saat ekranı önizlemesi';
    demoEngine.reset();if(!sim.checked) msg.value='';
    record(sim.checked?'SİMÜLASYON açık. Gerçek saate veri gitmez.':'Simülasyon kapalı.');
  });
  root.addEventListener('click', e=>{
    const b=e.target.closest('button'); if(!b||b.disabled)return;
    if(b.dataset.wearModel){
      const samsung=b.dataset.wearModel==='samsung';
      const telefon=b.dataset.wearModel==='phone';
      celly.hidden=samsung||telefon; panel.hidden=!samsung; phone.element.hidden=!telefon;
      if(!telefon)phone.stop();
      for(const tab of root.querySelectorAll('[data-wear-model]')){
        const on=tab===b; tab.classList.toggle('on',on);tab.setAttribute('aria-pressed',String(on));
      }
      if(!samsung)reset();
      return;
    }
    const a=b.dataset.wearAction;
    if(a==='connect'){record('Galaxy Wearable ile eşleştirme ve MOTION LINK saat APK kurulumu gerekiyor. Telefon köprüsü bekleniyor.');return;}
    if(a==='settings'){record('Hedef: Wear OS / Galaxy Watch4. Gerçek cihaz bilgisi henüz okunmadı.');return;}
    if(a==='log'){log.open=!log.open;return;}
    if(!sim.checked||!demoActions.has(a))return;
    const demo=demoEngine.feed(wearSample({t:performance.now(),q:[Math.sin(Math.PI/12),0,0,Math.cos(Math.PI/12)],acc:[0,4.905,8.496],gyro:[0,0,0]},true));
    const texts={find:'Saati bul: örnek titreşim isteği',vibrate:'Örnek kısa titreşim isteği',battery:'Örnek pil: %76 (sahte veri)',sensors:'Örnek ivme: X 0 / Y 4.9 / Z 8.5 m/s²; örnek eğim '+(demo?demo.measure.tilt.toFixed(1):'—')+'°',alerts:'Örnek uyarı: Analiz tamamlandı'};
    if(a==='message'&&!msg.value.trim()){record('Önce mesaj yaz.');return;}
    preview.textContent='SİMÜLASYON • '+(a==='message'?msg.value:texts[a]);
    record('SİMÜLASYON: '+(a==='message'?'Mesaj önizlendi':texts[a])+'; gerçek saate gönderilmedi.');
  });
}
