// Mekatronik Mühendisliği — Teklif sekmesi (hesap: meka/teklif.js). Veri: P.teklif; giriş data-mkf, eylem mk-f-*.
import { teklifSanitize, teklifHesap, teklifRapor, TEKLIF_ORNEK, kalemYeni, agactanEkle, fiyatlariAl, fiyatiYaz, TUR } from './teklif.js?v=20261128b';
import { pdfDoc } from '../tx/pdf.js?v=20261112u';

export function createTeklifUI(h) {
  const { api, esc } = h;
  const Q = () => { const P = h.getP(); if (!P.teklif || !Array.isArray(P.teklif.kalemler)) P.teklif = teklifSanitize(P.teklif); return P.teklif; };
  const tl = (v) => (Number.isFinite(v) ? v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL' : '—');
  const num = (attr, v, step = 'any') => `<input type="number" inputmode="decimal" step="${step}" data-mkf="${attr}" value="${Number.isFinite(v) ? v : ''}">`;
  const txt = (attr, v) => `<input type="text" data-mkf="${attr}" value="${esc(v || '')}">`;
  const sel = (attr, cur, opts) => `<select data-mkf="${attr}">${opts.map(([o, t]) => `<option value="${esc(o)}"${String(o) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const fld = (label, inner, birim = '') => `<label class="mk-f"><span>${esc(label)}</span>${inner}${birim ? `<i>${esc(birim)}</i>` : ''}</label>`;
  const model = () => { try { return api.maliyet ? api.maliyet() : null; } catch (e) { return null; } };

  function html() {
    const G = Q(), m = model(), r = teklifHesap(G, m);
    let s = '<div class="mk-card"><b>💰 Teklif</b> — Makinenin satış fiyatı: imalat + satın alınan parçalar + işçilik + genel gider + kâr + KDV.<div class="mk-n">Fiyatları sen girersin; uygulama piyasa fiyatı uydurmaz. Fiyatı boş kalan kalem "eksik" olarak gösterilir.</div><div class="mk-btns"><button data-act="mk-f-ornek">📋 Şablon: Poşet makinesi (fiyatlar boş)</button><button data-act="mk-f-agac">＋ Ürün ağacından ekle (' + (h.getP().items || []).length + ')</button></div></div>';
    s += '<div class="mk-card"><b>Müşteri ve koşullar</b><div class="mk-grid">' + fld('Müşteri', txt('musteri', G.musteri)) + fld('Makine adedi', num('makine', G.makine, 1)) + fld('Teklif geçerliliği', num('gecerlilik', G.gecerlilik, 1), 'gün') + fld('Teslim süresi', txt('teslim', G.teslim)) + '</div></div>';
    s += '<div class="mk-card"><b>İmalat (yapılan parçalar)</b><div class="mk-grid">' + fld('Kaynak', sel('imalatKaynak', G.imalatKaynak, [['model', 'Maliyet sekmesinden (3B model)'], ['elle', 'Elle gir']]))
      + (G.imalatKaynak === 'elle' ? fld('İmalat maliyeti (bir makine)', num('imalat', G.imalat, 100), 'TL') : '') + '</div>'
      + (G.imalatKaynak === 'model' ? `<div class="mk-n">${m && Number.isFinite(m.unit) ? `Maliyet sekmesi: birim <b>${tl(m.unit)}</b> (${m.adet} adetlik parti)${m.complete ? '' : ' — <b style="color:#fde68a">eksik fiyatlar var</b>'}` : 'Maliyet sekmesi hesaplanamadı: modelde parça yok ya da fiyatlar girilmedi.'}</div>` : '') + '</div>';
    s += '<div class="mk-card"><b>Satın alınan parçalar ve hizmetler</b>';
    G.kalemler.forEach((k, i) => {
      s += `<div class="mk-card" style="margin:6px 0"><div class="mk-grid">${fld((i + 1) + '. kalem', txt(`k.${i}.ad`, k.ad))}${fld('Kod / üretici', txt(`k.${i}.kod`, k.kod))}${fld('Adet', num(`k.${i}.adet`, k.adet, 1))}${fld('Birim fiyat', num(`k.${i}.birim`, k.birim, 1), 'TL')}${fld('Tür', sel(`k.${i}.tur`, k.tur, TUR))}</div>`
        + `<div class="mk-btns"><span class="mk-n" style="flex:1 1 auto;align-self:center">${k.itemId != null ? '🔗 ' : ''}${k.birim > 0 ? 'Tutar: <b>' + tl(k.adet * k.birim) + '</b>' : '<b style="color:#fde68a">⚠ fiyat yok</b>'}</span><button data-act="mk-f-del-${i}">🗑 Sil</button></div></div>`;
    });
    s += '<div class="mk-btns"><button data-act="mk-f-add">＋ Kalem ekle</button></div></div>';
    s += '<div class="mk-card"><b>İşçilik ve oranlar</b><div class="mk-grid">' + fld('Montaj süresi', num('montajSaat', G.montajSaat, 1), 'saat') + fld('Devreye alma süresi', num('devreyeSaat', G.devreyeSaat, 1), 'saat') + fld('Saat ücreti', num('saatUcret', G.saatUcret, 10), 'TL')
      + fld('Ek giderler (nakliye, kurulum…)', num('ekGider', G.ekGider, 100), 'TL') + fld('Genel gider', num('genel', G.genel, 1), '%') + fld('Kâr', num('kar', G.kar, 1), '%') + fld('KDV', num('kdv', G.kdv, 1), '%') + '</div></div>';
    s += `<div class="mk-card"><b>Teklif</b> ${r.tamam ? '<span class="mk-c ok">✓ Tam</span>' : '<span class="mk-c uyari">⚠ Eksik</span>'}`;
    s += `<div class="mk-s" style="font-size:1.15em">Birim satış (KDV hariç) <b>${tl(r.satis)}</b></div><div class="mk-s">${G.makine} makine: <b>${tl(r.toplam)}</b> + KDV ${tl(r.kdv)} = <b>${tl(r.genelToplam)}</b></div>`;
    const sat = [['Satın alma', r.T.satin, '#38bdf8'], ['Dış hizmet', r.T.hizmet, '#a78bfa'], ['İmalat', r.T.imalat, '#f59e0b'], ['İşçilik', r.T.iscilik, '#86efac'], ['Ek gider', r.T.ek, '#94a3b8']].filter((x) => x[1] > 0);
    if (r.dogrudan > 0) s += `<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:8px 0">${sat.map(([, v, c]) => `<div style="width:${(v / r.dogrudan * 100).toFixed(2)}%;background:${c}"></div>`).join('')}</div><div class="mk-n">${sat.map(([a, v, c]) => `<span style="color:${c}">■</span> ${esc(a)} ${tl(v)} (%${(v / r.dogrudan * 100).toFixed(0)})`).join(' · ')}</div>`;
    s += `<div class="mk-tbl"><table><tr><td>Doğrudan maliyet</td><td>${tl(r.dogrudan)}</td></tr><tr><td>Genel gider %${G.genel}</td><td>${tl(r.genel)}</td></tr><tr><td>Maliyet</td><td>${tl(r.maliyet)}</td></tr><tr><td>Kâr %${G.kar}</td><td>${tl(r.kar)}</td></tr></table></div>`;
    if (!r.tamam) s += `<div class="mk-c uyari">⚠ Eksik: ${esc(r.eksik.slice(0, 8).join('; '))}${r.eksik.length > 8 ? ` ve ${r.eksik.length - 8} kalem daha` : ''}. Teklif bunlar olmadan eksik hesaplandı.</div>`;
    s += '<div class="mk-btns"><button data-act="mk-f-pdf">📄 Teklif (PDF)</button></div><div class="mk-n">Fiyatlar senin girdiğin değerlerdir. Göndermeden önce tedarikçi fiyatlarını ve süreleri doğrula.</div></div>';
    return s;
  }
  function input(el) {
    const G = Q(), k = el.dataset.mkf, v = Number(String(el.value).replace(',', '.'));
    let m;
    if ((m = /^k\.(\d+)\.(ad|kod|adet|birim|tur)$/.exec(k))) {
      const x = G.kalemler[+m[1]]; if (!x) return;
      if (['ad', 'kod', 'tur'].includes(m[2])) x[m[2]] = el.value; else x[m[2]] = Number.isFinite(v) ? v : 0;
      if (m[2] === 'birim') fiyatiYaz(x, h.getP().items);
    } else if (k in G && k !== 'kalemler') { if (typeof G[k] === 'string') G[k] = el.value; else if (Number.isFinite(v)) G[k] = v; else if (el.value === '') G[k] = 0; }
    else return;
    Object.assign(G, teklifSanitize(G)); h.changed();
  }
  function act(a) {
    const G = Q(); let m;
    if (a === 'mk-f-ornek') { h.getP().teklif = TEKLIF_ORNEK(); h.changed(); api.toast('Şablon yüklendi: fiyatları gir'); return true; }
    if (a === 'mk-f-add') { G.kalemler.push(kalemYeni({ ad: (G.kalemler.length + 1) + '. kalem' })); h.changed(); return true; }
    if ((m = /^mk-f-del-(\d+)$/.exec(a))) { G.kalemler.splice(+m[1], 1); h.changed(); return true; }
    if (a === 'mk-f-agac') { const n = agactanEkle(G, h.getP().items || []); h.changed(); api.toast(n ? n + ' bileşen eklendi; fiyatlarını gir' : 'Eklenecek yeni bileşen yok (ürün ağacı boş ya da hepsi ekli)'); return true; }
    if (a === 'mk-f-fiyat') { const n = fiyatlariAl(G, h.getP().items); h.changed(); api.toast(n ? n + ' kalemin fiyatı ürün ağacından güncellendi' : 'Güncellenecek fiyat yok'); return true; }
    if (a === 'mk-f-pdf') {
      const r = teklifHesap(G, model()), lines = teklifRapor(r, api.name() || ''), doc = pdfDoc(), T = h.pdfText; let p = doc.page(210, 297), y = 283;
      for (const raw of lines) { const s = T(raw), size = /^[A-ZÇĞİÖŞÜ ()—–-]+$/.test(s.trim()) && s.trim() ? 11 : 9; for (let k = 0; k < Math.max(1, s.length); k += 110) { if (y < 16) { p = doc.page(210, 297); y = 283; } p.text(14, y, size, (k ? '     ' : '') + s.slice(k, k + 110)); y -= size * 0.5; } }
      api.saveBlob(new Blob([doc.build()], { type: 'application/pdf' }), (api.name() || 'proje') + '_teklif.pdf'); api.toast('İndirildi'); return true;
    }
    return false;
  }
  return { html, input, act };
}
