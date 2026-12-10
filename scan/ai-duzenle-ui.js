// Yazıyla düzenle: alttan açılan pencere. Komut yazılır, yapay zekâ değişiklik listesini döner, model hemen değişir;
// "Geri al" tek adımda eski hâline döndürür. api: { ozet(), uygula(sonuc) → { yazi, ok }, geriAl(), toast }
import { aiHata, AG_HATASI } from '../ai-hata.js?v=20261202a';
import { aiOnayZorunlu } from '../ai-onay.js?v=20261210a';

const ENDPOINT = 'https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/model-duzenle';
const PUB_KEY = 'sb_publishable_urzQtn-1lE1-obSXF_ivQg_wZbQMRDr';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ORNEKLER = ['Üstüne kapak ekle', 'Ortasından Ø8 delik aç', 'Tabanına 4 köşeye M6 delik aç', 'Yüksekliği 20 mm artır', 'Yanına kulp ekle', 'Kenarlarına 2 mm pah kır'];

async function basliklar() {
  let session;
  try { session = await (await import('../hesap/session.js')).validSession(); } catch (_) { /* giriş yok */ }
  if (!session?.access_token) throw new Error('Yapay zekâ için önce Google ile giriş yap.');
  return { 'content-type': 'application/json', apikey: PUB_KEY, authorization: 'Bearer ' + session.access_token };
}

export function openAiDuzenle(api) {
  document.getElementById('aid')?.remove();
  if (!document.getElementById('aid-css')) {
    const st = document.createElement('style'); st.id = 'aid-css';
    st.textContent = `#aid{position:fixed;left:0;right:0;bottom:0;z-index:46;max-height:62vh;overflow:auto;background:#0b1220;color:#fff;border-top:1px solid #334155;border-radius:14px 14px 0 0;box-shadow:0 -8px 30px #0008;font:14px system-ui;padding:10px 12px calc(12px + env(safe-area-inset-bottom))}
#aid .r{display:flex;gap:7px;align-items:center;flex-wrap:wrap}#aid .ttl{flex:1;font-weight:700}
#aid button{flex:none;width:auto;min-width:0;min-height:0;height:auto;margin:0;white-space:nowrap;font:inherit;color:#fff;background:#1e293b;border:0;border-radius:8px;padding:9px 11px;font-weight:600}
#aid button.ok{background:#7c3aed}#aid button:disabled{opacity:.45}#aid .chs{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}#aid .ch{background:#172036;font-weight:500;padding:6px 9px;font-size:13px}
#aid textarea{width:100%;box-sizing:border-box;min-height:64px;margin:8px 0;font:inherit;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:9px}
#aid .muted{color:#94a3b8;font-size:12px;line-height:1.45}#aid .res{margin-top:8px;line-height:1.5;white-space:pre-line}#aid .err{color:#fca5a5}#aid .okr{color:#4ade80}`;
    document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.id = 'aid';
  root.innerHTML = `<div class="r"><div class="ttl">✨ Yazıyla düzenle</div><button data-a="kapat">✕</button></div>
<div class="muted">Modelde ne değişsin, yaz. Ölçü verirsen o ölçüyle yapar; vermezsen modele göre oranlar.</div>
<textarea id="aid-k" maxlength="300" placeholder="ör. Üstüne 3 mm kalınlıkta kapak ekle"></textarea>
<div class="r chs">${ORNEKLER.map((o) => `<button class="ch" data-a="ornek" data-t="${esc(o)}">${esc(o)}</button>`).join('')}</div>
<div class="r" style="margin-top:8px"><button class="ok" data-a="uygula" style="flex:1 1 auto">✨ Uygula</button><button data-a="geri" id="aid-geri" style="display:none">↶ Geri al</button></div>
<div class="res" id="aid-res"></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);
  let mesgul = false;
  root.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a;
    if (a === 'kapat') { root.remove(); return; }
    if (a === 'ornek') { $('aid-k').value = el.dataset.t; $('aid-k').focus(); return; }
    if (a === 'geri') { api.geriAl(); $('aid-geri').style.display = 'none'; $('aid-res').innerHTML = '<span class="muted">Değişiklik geri alındı.</span>'; return; }
    if (a !== 'uygula' || mesgul) return;
    const komut = $('aid-k').value.trim();
    if (komut.length < 3) { api.toast('Ne yapılacağını yaz'); return; }
    const parcalar = api.ozet();
    if (!parcalar.length) { api.toast('Önce bir parça ekle'); return; }
    mesgul = true; el.disabled = true; $('aid-geri').style.display = 'none';
    $('aid-res').innerHTML = '<span class="muted">Yapay zekâ modeli düzenliyor…</span>';
    try {
      const h = await basliklar();
      await aiOnayZorunlu();
      let r;
      try { r = await fetch(ENDPOINT, { method: 'POST', headers: h, body: JSON.stringify({ komut, parcalar }) }); } catch (_) { throw new Error(AG_HATASI); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(aiHata(r.status, j));
      const notlar = j.result.notes ? '\n' + esc(j.result.notes) : '';
      if (!j.result.ops.length) { $('aid-res').innerHTML = '<span class="err">Değişiklik yapılmadı.</span>' + notlar; return; }
      const u = api.uygula(j.result);
      $('aid-res').innerHTML = (u.ok ? '<b class="okr">✓ ' + esc(u.yazi) + '</b>' : '<span class="err">' + esc(u.yazi) + '</span>') + notlar +
        (u.ok ? '\n<span class="muted">Yapay zekâ ölçüleri tahmin eder; Ölçüler sekmesinden kontrol et.</span>' : '');
      if (u.ok) $('aid-geri').style.display = '';
    } catch (e) {
      $('aid-res').innerHTML = '<span class="err">' + esc(e.message || String(e)) + '</span>';
    } finally { mesgul = false; el.disabled = false; }
  });
  setTimeout(() => $('aid-k').focus(), 50);
}
