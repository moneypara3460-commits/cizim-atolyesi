// Mekatronik Mühendisliği — Montaj kolaylığı (DFA) sekmesi (hesap: meka/dfa.js). Veri: P.dfa; giriş data-mkd, eylem mk-d-*.
import { dfaSanitize, dfaHesap, dfaRapor, iyilestirilmis, montajdan, satirYeni, DFA_ORNEK, SIMETRI, BOYUT, YERLESIM, BAGLAMA, YON } from './dfa.js?v=20261128a';
import { pdfDoc } from '../tx/pdf.js?v=20261112u';

export function createDfaUI(h) {
  const { api, esc } = h;
  const Q = () => { const P = h.getP(); if (!P.dfa || !Array.isArray(P.dfa.satirlar)) P.dfa = dfaSanitize(P.dfa); return P.dfa; };
  const tr = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');
  const sel = (attr, cur, opts) => `<select data-mkd="${attr}">${opts.map(([o, t]) => `<option value="${esc(o)}"${String(o) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const fld = (label, inner) => `<label class="mk-f"><span>${esc(label)}</span>${inner}</label>`;
  const evet = (i, k, v, soru) => `<button data-act="mk-d-q-${i}-${k}" style="${v ? 'background:#065f46' : ''}">${esc(soru)} <b>${v ? 'EVET' : 'hayır'}</b></button>`;
  let acik = -1;

  function html() {
    const G = Q();
    let s = '<div class="mk-card"><b>🧩 Montaj kolaylığı (DFA)</b> — Montaj neden uzun sürer? Dört kural: parça sayısını azalt, bağlantı elemanını azalt, parça yanlış takılamasın, montaj tek yönden olsun.'
      + '<div class="mk-n">Her parçaya üç soru: diğerlerine göre hareket ediyor mu, farklı malzemeden mi olmalı, bakım için sökülmesi gerekiyor mu? Üçü de "hayır" ise o parça komşusuyla birleştirilebilir.</div>'
      + '<div class="mk-btns"><button data-act="mk-d-model">⬇ Modelden al (montaj planı)</button><button data-act="mk-d-ornek">📋 Şablon: Kapaklı kutu</button></div></div>';
    s += '<div class="mk-card"><b>Parçalar (montaj sırasıyla)</b>';
    G.satirlar.forEach((r, i) => {
      const bag = r.tur === 'baglanti';
      s += `<div class="mk-card" style="margin:6px 0"><div class="mk-grid">${fld((i + 1) + '. parça', `<input type="text" data-mkd="s.${i}.ad" value="${esc(r.ad)}">`)}${fld('Adet', `<input type="number" inputmode="numeric" step="1" data-mkd="s.${i}.adet" value="${r.adet}">`)}${fld('Tür', sel(`s.${i}.tur`, r.tur, [['parca', 'Parça'], ['baglanti', 'Bağlantı elemanı (cıvata, pul, somun…)']]))}</div>`;
      if (r.taban) s += '<div class="mk-n">🏠 Taban parçası (montaj bunun üstüne yapılır)</div>';
      else if (!bag) s += `<div class="mk-btns">${evet(i, 'hareket', r.hareket, 'Hareket ediyor mu?')}${evet(i, 'malzeme', r.malzeme, 'Farklı malzeme mi?')}${evet(i, 'bakim', r.bakim, 'Bakımda sökülür mü?')}</div>`;
      s += `<div class="mk-btns"><button data-act="mk-d-ac-${i}">${acik === i ? '▲ Ayrıntıyı kapat' : '▼ Tutma, yerleştirme, yön'}</button>${!r.taban && !bag ? `<button data-act="mk-d-taban-${i}">🏠 Taban yap</button>` : ''}<button data-act="mk-d-del-${i}">🗑</button></div>`;
      if (acik === i) s += `<div class="mk-grid">${fld('Simetri', sel(`s.${i}.simetri`, r.simetri, SIMETRI))}${fld('Boyut', sel(`s.${i}.boyut`, r.boyut, BOYUT))}${fld('Yerleştirme', sel(`s.${i}.yerlesim`, r.yerlesim, YERLESIM))}${fld('Bağlama', sel(`s.${i}.baglama`, r.baglama, BAGLAMA))}${r.taban ? '' : fld('Takma yönü', sel(`s.${i}.yon`, r.yon, YON))}</div>`;
      s += '</div>';
    });
    s += '<div class="mk-btns"><button data-act="mk-d-add">＋ Parça ekle</button></div></div>';
    const r = dfaHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c uyari">${esc(r.hata)}</div></div>`;
    const iy = iyilestirilmis(r), renk = r.E >= 0.25 ? '#86efac' : r.E >= 0.1 ? '#fde68a' : '#fca5a5';
    s += `<div class="mk-card"><b>Sonuç</b><div class="mk-s" style="font-size:1.15em">DFA verimi <b style="color:${renk}">%${tr(r.E * 100, 1)}</b> · montaj ≈ <b>${tr(r.T, 0)} s</b></div>`
      + `<div class="mk-s">${r.N} parça (en az <b>${r.Nmin}</b> olabilir) · ${r.bagAdet} bağlantı elemanı · ${r.yonler.length} montaj yönü</div>`;
    const K = (n, baslik) => { const c = r.kontroller.find((k) => k.kural === n); return `<div class="mk-c ${c.ok ? 'ok' : 'uyari'}">${c.ok ? '✓' : '⚠'} <b>${n}. ${baslik}:</b> ${esc(c.metin)}</div>`; };
    s += K(1, 'Parça sayısını azalt') + K(2, 'Bağlantı elemanlarını azalt') + K(3, 'Parça yanlış takılamasın') + K(4, 'Montaj tek yönden') + `<div class="mk-c i">ℹ ${esc(r.kontroller.find((k) => k.kural === 0).metin)}</div>`;
    s += `<div class="mk-card" style="background:#052e2b"><b>Dört kural uygulanırsa</b><div class="mk-tbl"><table><tr><th></th><th>Şimdi</th><th>Sonra</th></tr><tr><td>Parça</td><td>${r.N}</td><td><b>${iy.N}</b></td></tr><tr><td>Montaj süresi</td><td>${tr(r.T, 0)} s</td><td><b>${tr(iy.T, 0)} s</b></td></tr><tr><td>DFA verimi</td><td>%${tr(r.E * 100, 0)}</td><td><b>%${tr(iy.E * 100, 0)}</b></td></tr></table></div><div class="mk-n">Daha az parça: daha az stok, daha kısa montaj, daha az hata. "Sonra" sütunu birleştirme adayları birleşmiş, bağlantı elemanlarının yerine geçmeli tırnak, kılavuz ve tek yön varsayımıyla yaklaşıktır.</div></div>`;
    s += '<div class="mk-btns"><button data-act="mk-d-pdf">📄 Rapor (PDF)</button></div><div class="mk-n">Süreler Boothroyd–Dewhurst el ile montaj yaklaşımına dayanan yuvarlak yaklaşık değerlerdir; tasarım seçeneklerini karşılaştırmak içindir.</div></div>';
    return s;
  }
  function input(el) {
    const G = Q(), k = el.dataset.mkd; let m;
    if (!(m = /^s\.(\d+)\.(ad|adet|tur|simetri|boyut|yerlesim|baglama|yon)$/.exec(k))) return;
    const r = G.satirlar[+m[1]]; if (!r) return;
    r[m[2]] = m[2] === 'adet' ? Number(el.value) || 1 : el.value;
    Object.assign(G, dfaSanitize(G)); h.changed();
  }
  function act(a) {
    const G = Q(); let m;
    if (a === 'mk-d-ornek') { h.getP().dfa = DFA_ORNEK(); acik = -1; h.changed(); api.toast('Şablon yüklendi (temsilî)'); return true; }
    if (a === 'mk-d-model') {
      let mm = null; try { mm = api.montaj ? api.montaj() : null; } catch (e) { mm = null; }
      const S = montajdan(mm);
      if (!S || !S.length) { api.toast('Modelde montaj planı çıkarılabilecek parça yok'); return true; }
      h.getP().dfa = dfaSanitize({ satirlar: S }); acik = -1; h.changed(); api.toast(S.length + ' parça alındı: her birine üç soruyu yanıtla'); return true;
    }
    if (a === 'mk-d-add') { G.satirlar.push(satirYeni({ ad: (G.satirlar.length + 1) + '. parça', taban: !G.satirlar.length })); h.changed(); return true; }
    if ((m = /^mk-d-del-(\d+)$/.exec(a))) { G.satirlar.splice(+m[1], 1); acik = -1; Object.assign(G, dfaSanitize(G)); h.changed(); return true; }
    if ((m = /^mk-d-ac-(\d+)$/.exec(a))) { acik = acik === +m[1] ? -1 : +m[1]; api.render(); return true; }
    if ((m = /^mk-d-taban-(\d+)$/.exec(a))) { G.satirlar.forEach((r, i) => { r.taban = i === +m[1]; }); h.changed(); return true; }
    if ((m = /^mk-d-q-(\d+)-(hareket|malzeme|bakim)$/.exec(a))) { const r = G.satirlar[+m[1]]; if (r) { r[m[2]] = !r[m[2]]; h.changed(); } return true; }
    if (a === 'mk-d-pdf') {
      const r = dfaHesap(G); if (r.hata) { api.toast(r.hata); return true; }
      const lines = dfaRapor(r, api.name() || ''), doc = pdfDoc(), T = h.pdfText; let p = doc.page(210, 297), y = 283;
      for (const raw of lines) { const s = T(raw), size = /^[A-ZÇĞİÖŞÜ ()—–-]+$/.test(s.trim()) && s.trim() ? 10 : 8.5; for (let k = 0; k < Math.max(1, s.length); k += 120) { if (y < 16) { p = doc.page(210, 297); y = 283; } p.text(14, y, size, (k ? '     ' : '') + s.slice(k, k + 120)); y -= size * 0.5; } }
      api.saveBlob(new Blob([doc.build()], { type: 'application/pdf' }), (api.name() || 'proje') + '_montaj_kolayligi.pdf'); api.toast('İndirildi'); return true;
    }
    return false;
  }
  return { html, input, act };
}
