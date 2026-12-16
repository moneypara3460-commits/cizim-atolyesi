// Makine elemanları kütüphanesi penceresi: tür → ölçü → (varyant) seç, ölçü kartını gör, modele ekle.
// api: { ekle(o) → void, toast }
import * as E from './elemanlar.js?v=20261213c';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SIMGE = { motor: '⚙️', ucp: '🛞', ucf: '🔲', nmrv: '🧱', ayak: '🦶', teker: '🛒', sigma: '📏', imbus: '🔩', kama: '▬', zincir: '⛓️', servo: '🤖', planet: '🪐', kaplin: '🔗' };
// üreticilerin ücretsiz CAD indirme yerleri (tür başına) — yalnız yönlendirme metni
const KAYNAK = {
  motor: 'Motor üreticilerinin sitelerinde (ör. WEG, Siemens, ABB, Gamak) ürün sayfasında "CAD / 3D" bölümünde STEP vardır.',
  ucp: 'Rulman üreticileri (SKF, NSK, FYH, NTN) ve TraceParts / 3Dfindit kataloglarında UCP modelleri vardır.',
  ucf: 'Rulman üreticileri (SKF, NSK, FYH, NTN) ve TraceParts / 3Dfindit kataloglarında UCF modelleri vardır.',
  nmrv: 'Redüktör üreticileri (Motovario, Bonfiglioli, Yılmaz Redüktör) ürün seçicilerinde STEP indirilebilir.',
  ayak: 'Elesa-Ganter, Norelem gibi makine elemanı üreticileri ayak modellerini STEP olarak verir.',
  teker: 'Tekerlek üreticileri (Blickle, Tente, Kaiser) ürün sayfalarında STEP verir.',
  sigma: 'Profil üreticileri (Bosch Rexroth, item, Misumi) profil modellerini STEP olarak verir.',
  imbus: 'Bağlantı elemanı üreticileri (Würth, Fabory, Misumi) ve TraceParts / 3Dfindit kataloglarında STEP vardır.',
  servo: 'Servo üreticileri (Siemens, Delta, Omron, Beckhoff) ürün sayfalarında motor modellerini STEP olarak verir.',
  planet: 'Redüktör üreticileri (Neugart, Wittenstein, Apex) ürün seçicilerinde motor adaptörlü STEP indirilebilir.',
  kaplin: 'Kaplin üreticileri (KTR, Giflex, Misumi) ürün sayfalarında STEP verir.',
  kama: 'Makine elemanı katalogları (Misumi, Norelem, TraceParts) kama modellerini STEP olarak verir.',
};
let son = { tur: 'motor', olcu: '80M', varyant: 'b3', boy: 500, sac: 0 };

export function openElemanlar(api) {
  document.getElementById('elm')?.remove();
  if (!document.getElementById('elm-css')) {
    const st = document.createElement('style'); st.id = 'elm-css';
    st.textContent = `#elm{position:fixed;left:0;right:0;bottom:0;z-index:46;max-height:70vh;overflow:auto;background:#0b1220;color:#fff;border-top:1px solid #334155;border-radius:14px 14px 0 0;box-shadow:0 -8px 30px #0008;font:14px system-ui;padding:10px 12px calc(12px + env(safe-area-inset-bottom))}
#elm .r{display:flex;gap:7px;align-items:center;flex-wrap:wrap}#elm .ttl{flex:1;font-weight:700}
#elm button{flex:none;width:auto;min-width:0;min-height:0;height:auto;margin:0;white-space:nowrap;font:inherit;color:#fff;background:#1e293b;border:0;border-radius:8px;padding:8px 10px;font-weight:600}
#elm button.on{background:#2563eb}#elm button.ok{background:#16a34a;flex:1 1 auto;padding:11px}
#elm .chs{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;margin-top:6px}
#elm select,#elm input{font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:8px}
#elm table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px}#elm td{padding:4px 6px;border-bottom:1px solid #1e293b}#elm td:last-child{text-align:right;font-variant-numeric:tabular-nums}
#elm .muted{color:#94a3b8;font-size:12px;line-height:1.45}`;
    document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.id = 'elm';
  document.body.appendChild(root);
  const ciz = () => {
    const tur = son.tur, olcular = E.OLCULER[tur];
    if (!olcular.includes(String(son.olcu))) son.olcu = olcular[Math.min(2, olcular.length - 1)];
    const v = E.VARYANT[tur];
    if (v && !v.some((x) => x[0] === son.varyant)) son.varyant = v[0][0];
    let b = null;
    try { b = E.eleman(son).bilgi; } catch (e) { b = null; }
    root.innerHTML = `<div class="r"><div class="ttl">🧰 Makine elemanları</div><button data-a="kapat" aria-label="Kapat">✕</button></div>
<div class="muted">Standart ölçülü hazır parçalar. Modelin yanına eklenir; Konum ve Döndür ile yerine oturt.</div>
<div class="r chs">${Object.keys(E.TURLER).map((k) => `<button data-a="tur" data-v="${k}" class="${k === tur ? 'on' : ''}">${SIMGE[k]} ${esc(E.TURLER[k].split(' (')[0])}</button>`).join('')}</div>
<div class="r" style="margin-top:8px"><label class="muted">Ölçü</label><select id="elm-olcu">${olcular.map((o) => `<option${String(o) === String(son.olcu) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
${v ? `<select id="elm-var">${v.map(([k, ad]) => `<option value="${k}"${k === son.varyant ? ' selected' : ''}>${esc(ad)}</option>`).join('')}</select>` : ''}
${E.BOY[tur] ? `<label class="muted">Boy</label><input id="elm-boy" type="text" inputmode="decimal" size="6" value="${Number(son.boy)}"> mm` : ''}
${tur === 'ucf' ? `<label class="muted">Bağlantı cıvataları: bağlandığı sac</label><input id="elm-sac" type="text" inputmode="decimal" size="4" value="${Number(son.sac) || 0}"> mm <span class="muted">(0 = cıvatasız)</span>` : ''}</div>
${b ? `<table>${b.olcu.map(([k, x]) => `<tr><td>${esc(k)}</td><td>${esc(x)}</td></tr>`).join('')}</table>
<div class="muted">Kaynak: ${esc(b.kaynak)}${b.not ? '<br>' + esc(b.not) : ''}</div>` : ''}
<div class="r" style="margin-top:10px"><button class="ok" data-a="ekle">＋ ${esc(b ? b.ad : 'Ekle')} ekle</button></div>
<div style="margin-top:12px;border-top:1px solid #1e293b;padding-top:10px"><div class="r"><div class="ttl" style="font-size:13px">📥 Birebir aynısı: üreticinin STEP modeli</div><button data-a="step">STEP dosyası seç</button></div>
<div class="muted">Markanın kendi 3B modeli en doğrusudur. ${esc(KAYNAK[tur])} Dosyayı (.step / .stp) indirip seç: modelin yanına konur, Montaj sekmesinde yüzü yüze ya da eş merkezli oturt.</div></div>`;
  };
  ciz();
  root.addEventListener('change', (ev) => {
    if (ev.target.id === 'elm-olcu') son.olcu = ev.target.value;
    else if (ev.target.id === 'elm-var') son.varyant = ev.target.value;
    else if (ev.target.id === 'elm-sac') { const n = parseFloat(String(ev.target.value).replace(',', '.')); son.sac = Number.isFinite(n) && n > 0 ? Math.min(50, n) : 0; }
    else if (ev.target.id === 'elm-boy') son.boy = E.boyOku(son.tur, parseFloat(String(ev.target.value).replace(',', '.')));
    ciz();
  });
  root.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a;
    if (a === 'kapat') { root.remove(); return; }
    if (a === 'tur') { son.tur = el.dataset.v; if (E.BOY[son.tur]) son.boy = E.BOY[son.tur][0]; ciz(); return; }
    if (a === 'step') { if (api.stepAl) api.stepAl(); return; }
    if (a === 'ekle') {
      const boy = root.querySelector('#elm-boy');
      if (boy) son.boy = E.boyOku(son.tur, parseFloat(String(boy.value).replace(',', '.')));
      const sac = root.querySelector('#elm-sac');
      if (sac) { const n = parseFloat(String(sac.value).replace(',', '.')); son.sac = Number.isFinite(n) && n > 0 ? Math.min(50, n) : 0; }
      api.ekle(son.tur === 'ucf' ? { ...son } : { ...son, sac: 0 });
    }
  });
}
