// Mekatronik Mühendisliği — Bakım planı sekmesi (hesap: meka/bakim.js). Veri: P.bakim; giriş data-mkh, eylem mk-h-*.
// h.kanit() → projeden tahmin edilen bileşen bayrakları ve rulman ömrü: { var: {rulman, vida, reduktor, motor, kasnak, pno, konv, elek}, rulmanSaat, guvFonk }
import { bakimSanitize, bakimPlan, bakimRapor, aralikYazi, BIRIM } from './bakim.js?v=20261128a';
import { pdfDoc } from '../tx/pdf.js?v=20261112u';

export const VAR_AD = [['rulman', 'Rulmanlar'], ['vida', 'Bilyalı vida'], ['reduktor', 'Redüktör'], ['motor', 'Motor / sürücü'], ['kasnak', 'Kayış–kasnak'], ['pno', 'Pnömatik'], ['konv', 'Konveyör bandı'], ['elek', 'Elektrik panosu'], ['guv', 'Güvenlik işlevleri']];
export function createBakimUI(h) {
  const { api, esc } = h;
  const Q = () => { const P = h.getP(); if (!P.bakim || !P.bakim.duzelt) P.bakim = { ...bakimSanitize(P.bakim), var: (P.bakim && P.bakim.var) || {} }; if (!P.bakim.var) P.bakim.var = {}; return P.bakim; };
  const sel = (attr, cur, opts) => `<select data-mkh="${attr}">${opts.map(([o, t]) => `<option value="${esc(o)}"${String(o) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const num = (attr, v, step = 1) => `<input type="number" inputmode="decimal" step="${step}" data-mkh="${attr}" value="${Number.isFinite(v) ? v : ''}">`;
  const fld = (label, inner) => `<label class="mk-f"><span>${esc(label)}</span>${inner}</label>`;
  const ETK = { hesap: ['hesap', '#86efac'], tipik: ['tipik başlangıç', '#fde68a'], kilavuz: ['kılavuza göre', '#fca5a5'], kullanici: ['senin değerin', '#7dd3fc'] };
  let acik = null;
  // bayraklar: kullanıcı seçimi yoksa projeden tahmin
  function girdi() {
    const B = Q(), k = h.kanit(), on = (n) => (typeof B.var[n] === 'boolean' ? B.var[n] : !!k.var[n]);
    const kinds = new Set(['rulman', 'vida', 'reduktor', 'motor'].filter(on));
    return { on, k: { rulmanSaat: on('rulman') ? k.rulmanSaat : NaN, kinds, kasnak: on('kasnak'), pno: on('pno') ? 1 : 0, konv: on('konv'), elek: on('elek'), vida: on('vida'), guvFonk: on('guv') ? k.guvFonk : [] } };
  }
  const plan = () => bakimPlan(Q(), girdi().k);
  function html() {
    const B = Q(), { on } = girdi(), p = plan();
    let s = '<div class="mk-card"><b>🛠 Bakım planı</b> — Projedeki hesaplardan ve bileşenlerden bakım çizelgesi. Makineyle birlikte verilir.<div class="mk-n">Rulman değişimi rulman ömrü hesabından gelir. Diğer aralıklar genel uygulamadır (tipik başlangıç); üretici kılavuzu her zaman önce gelir. Yağ, gres ve filtre aralıkları üreticiye bağlı olduğu için uydurulmaz.</div></div>';
    s += '<div class="mk-card"><b>Makinede neler var?</b><div class="mk-n">Projeden tahmin edildi; değiştirebilirsin.</div><div class="mk-btns">' + VAR_AD.map(([k, a]) => `<button data-act="mk-h-var-${k}" style="${on(k) ? 'background:#065f46' : ''}">${on(k) ? '☑' : '☐'} ${esc(a)}</button>`).join('') + '</div>';
    s += '<div class="mk-grid">' + fld('Günde çalışma', num('saatGun', B.saatGun, 1) + '<i>saat</i>') + fld('Haftada çalışma', num('gunHafta', B.gunHafta, 1) + '<i>gün</i>') + '</div></div>';
    for (const g of p.gruplar) {
      s += `<div class="mk-card"><b>${esc(g.periyot)}</b>`;
      for (const r of g.kalemler) {
        const [et, renk] = ETK[r.kaynak];
        s += `<div class="mk-card" style="margin:6px 0"><div><b>${esc(r.ad)}</b> <span style="color:${renk};font-size:12px">[${et}]</span></div><div class="mk-s">${esc(aralikYazi(r))}${r.gun && r.birim === 'saat' ? ` · senin çalışma düzeninle ≈ ${(r.gun / 30.44).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} ayda bir` : ''}</div><div class="mk-n">${esc(r.is)}${r.not ? ' ' + esc(r.not) : ''}</div>`;
        if (acik === r.id) {
          if (r.id.startsWith('ek-')) { const i = +r.id.slice(3), e = B.ekler[i]; s += `<div class="mk-grid">${fld('Ad', `<input type="text" data-mkh="ek.${i}.ad" value="${esc(e.ad)}">`)}${fld('Yapılacak iş', `<input type="text" data-mkh="ek.${i}.is" value="${esc(e.is)}">`)}${fld('Aralık', num(`ek.${i}.aralik`, e.aralik ?? NaN))}${fld('Birim', sel(`ek.${i}.birim`, e.birim, BIRIM))}</div><div class="mk-btns"><button data-act="mk-h-eksil-${i}">🗑 Sil</button></div>`; }
          else { const d = B.duzelt[r.id] || {}; s += `<div class="mk-grid">${fld('Aralık (boş = öneri)', num(`d.${r.id}.aralik`, d.aralik ?? NaN))}${fld('Birim', sel(`d.${r.id}.birim`, d.birim || r.birim || 'saat', BIRIM))}</div><div class="mk-btns"><button data-act="mk-h-kapat-${r.id}">🚫 Bu kalemi çıkar</button></div>`; }
        }
        s += `<div class="mk-btns"><button data-act="mk-h-ac-${r.id}">${acik === r.id ? '▲ Kapat' : '✎ Aralığı değiştir'}</button></div></div>`;
      }
      s += '</div>';
    }
    if (p.kapali.length) s += `<div class="mk-card mk-n">Çıkarılan kalemler: ${p.kapali.length} · <button data-act="mk-h-geri">↺ Geri getir</button></div>`;
    s += `<div class="mk-card"><div class="mk-btns"><button data-act="mk-h-ekle">＋ Kendi bakım kalemini ekle</button><button data-act="mk-h-pdf">📄 Bakım planı (PDF)</button></div>${p.eksik ? `<div class="mk-c uyari">⚠ ${p.eksik} kalemin aralığı üretici kılavuzundan girilmeli.</div>` : ''}<div class="mk-n">PDF'in sonunda bakım kayıt formu vardır; makineyle birlikte verilir.</div></div>`;
    return s;
  }
  function input(el) {
    const B = Q(), k = el.dataset.mkh, v = Number(String(el.value).replace(',', '.')); let m;
    if (k === 'saatGun' || k === 'gunHafta') { if (Number.isFinite(v)) B[k] = v; }
    else if ((m = /^d\.([\w-]+)\.(aralik|birim)$/.exec(k))) { const d = B.duzelt[m[1]] || (B.duzelt[m[1]] = {}); if (m[2] === 'aralik') d.aralik = el.value === '' || !(v > 0) ? null : v; else d.birim = el.value; }
    else if ((m = /^ek\.(\d+)\.(ad|is|aralik|birim)$/.exec(k))) { const e = B.ekler[+m[1]]; if (!e) return; if (m[2] === 'aralik') e.aralik = v > 0 ? v : null; else e[m[2]] = el.value; }
    else return;
    Object.assign(B, bakimSanitize(B)); h.changed();
  }
  function act(a) {
    const B = Q(); let m;
    if ((m = /^mk-h-var-(\w+)$/.exec(a))) { B.var[m[1]] = !girdi().on(m[1]); h.changed(); return true; }
    if ((m = /^mk-h-ac-([\w-]+)$/.exec(a))) { acik = acik === m[1] ? null : m[1]; api.render(); return true; }
    if ((m = /^mk-h-kapat-([\w-]+)$/.exec(a))) { B.duzelt[m[1]] = { ...(B.duzelt[m[1]] || {}), kapali: true }; acik = null; h.changed(); return true; }
    if (a === 'mk-h-geri') { for (const d of Object.values(B.duzelt)) d.kapali = false; h.changed(); return true; }
    if (a === 'mk-h-ekle') { B.ekler.push({ ad: 'Bakım kalemi ' + (B.ekler.length + 1), is: '', aralik: 1, birim: 'ay' }); acik = 'ek-' + (B.ekler.length - 1); h.changed(); return true; }
    if ((m = /^mk-h-eksil-(\d+)$/.exec(a))) { B.ekler.splice(+m[1], 1); acik = null; h.changed(); return true; }
    if (a === 'mk-h-pdf') {
      const lines = bakimRapor(plan(), api.name() || ''), doc = pdfDoc(), T = h.pdfText; let p = doc.page(210, 297), y = 283;
      for (const raw of lines) { const s = T(raw), size = /^[A-ZÇĞİÖŞÜ0-9 ()–—-]+$/.test(s.trim()) && s.trim() ? 10 : 8.5; for (let k = 0; k < Math.max(1, s.length); k += 115) { if (y < 16) { p = doc.page(210, 297); y = 283; } p.text(14, y, size, (k ? '     ' : '') + s.slice(k, k + 115)); y -= size * 0.52; } }
      api.saveBlob(new Blob([doc.build()], { type: 'application/pdf' }), (api.name() || 'proje') + '_bakim_plani.pdf'); api.toast('İndirildi'); return true;
    }
    return false;
  }
  return { html, input, act, plan, rapor: () => bakimRapor(plan(), api.name() || '') };
}
