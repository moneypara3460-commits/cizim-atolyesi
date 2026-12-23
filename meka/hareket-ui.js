// Mekatronik Mühendisliği — "Hareketi anlat" görünümü. Hesap meka/hareket.js'te; bu dosya yalnız gösterir.
// h: { api (ekle(tarif) varsa 3B taslak çizilir), getP() → proje (P.hareket), changed(), esc, pdfText, aktar(yer, deger) }
import { dilKodu } from '../dil/cikti.js?v=20261225a';
import { cozumle, oner, taslak, hareketRapor, ORNEKLER as ORN_TR, ORNEKLER_EN } from './hareket.js?v=20261225a';
import { pdfDoc } from '../tx/pdf.js?v=20261225a';
const orn = () => (dilKodu() === 'tr' ? ORN_TR : ORNEKLER_EN);

const ALANLAR = ['tip', 'H', 'aci', 'n', 'tUst', 'tAlt', 'F', 'm', 'Dt', 'dikey', 'esnek', 'beklemeVar'];
export function hareketSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  const out = { metin: typeof x.metin === 'string' ? x.metin.slice(0, 500) : '', s: null };
  if (x.s && typeof x.s === 'object') {
    const s = {};
    for (const k of ALANLAR) {
      const v = x.s[k];
      if (k === 'tip') s.tip = v === 'doner' ? 'doner' : 'dogrusal';
      else if (['dikey', 'esnek', 'beklemeVar'].includes(k)) s[k] = !!v;
      else s[k] = Number.isFinite(+v) && v !== null && v !== '' ? +v : (['F', 'm'].includes(k) ? 0 : null);
    }
    out.s = s;
  }
  return out;
}

export function createHareketUI(h) {
  const { api, esc } = h;
  const Q = () => { const P = h.getP(); if (!P.hareket || typeof P.hareket.metin !== 'string') P.hareket = hareketSanitize(P.hareket); return P.hareket; };
  const tr = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '');
  const num = (k, v, step = 'any') => `<input type="number" inputmode="decimal" step="${step}" data-mkw="s.${k}" value="${v == null || !Number.isFinite(v) ? '' : v}">`;
  const fld = (label, inner, birim = '') => `<label class="mk-f"><span>${esc(label)}</span>${inner}${birim ? `<i>${esc(birim)}</i>` : ''}</label>`;
  const chk = (k, v, t) => `<label class="mk-f"><span>${esc(t)}</span><input type="checkbox" data-mkw="s.${k}"${v ? ' checked' : ''}></label>`;
  let son = null;

  function sonuc() { const H = Q(); son = H.s ? oner(H.s) : null; return son; }

  function html() {
    const H = Q();
    let s = '<div class="mk-card"><b>💡 Hareketi anlat, makineyi uygulama düşünsün</b><div class="mk-n">İstediğin hareketi atölyede anlattığın gibi yaz: ne kadar gidecek, ne kadar bekleyecek, dakikada kaç kez, ne kadar kuvvet. Uygulama bu hareketi yapabilen mekanizmaları kendi hesap motorlarıyla boyutlandırır, karşılaştırır ve en uygununu önerir.</div>';
    s += `<textarea data-mkw="metin" rows="3" style="width:100%;box-sizing:border-box;margin-top:8px;font:inherit;font-size:16px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:10px" placeholder="Örn: 40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet">${esc(H.metin)}</textarea>`;
    s += '<div class="mk-btns"><button data-act="mk-w-dusun">🧠 Düşün</button></div>';
    s += '<div class="mk-n">Örnekler:</div><div class="mk-btns">' + orn().map((o, i) => `<button data-act="mk-w-ornek-${i}">${esc(o)}</button>`).join('') + '</div></div>';
    if (!H.s) return s;
    const S = H.s;
    s += '<div class="mk-card"><b>Anladığım</b>';
    const c = cozumle(H.metin);
    if (c.anlasilan.length) s += '<ul style="margin:6px 0 0 18px;padding:0">' + c.anlasilan.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
    s += '<div class="mk-n" style="margin-top:6px">Yanlış anladıysam aşağıdan düzelt; hesap hemen yenilenir.</div>';
    s += '<div class="mk-grid">' + fld('Hareket', `<select data-mkw="s.tip"><option value="dogrusal"${S.tip !== 'doner' ? ' selected' : ''}>Doğrusal (it / çek / kaldır)</option><option value="doner"${S.tip === 'doner' ? ' selected' : ''}>Döner bölüntü (tabla)</option></select>`);
    s += S.tip === 'doner' ? fld('Her adımda dönme', num('aci', S.aci, 1), '°') + fld('Tabla çapı', num('Dt', S.Dt, 10), 'mm') : fld('Strok', num('H', S.H, 1), 'mm');
    s += fld('Hız', num('n', S.n, 1), 'çevrim/dk') + fld(S.tip === 'doner' ? 'Durakta bekleme' : 'İleride bekleme', num('tUst', S.tUst, 0.05), 'sn');
    if (S.tip !== 'doner') s += fld('Geride bekleme (boş: çevrimin %15\'i)', num('tAlt', S.tAlt, 0.05), 'sn') + fld('İşlem kuvveti', num('F', S.F, 10), 'N');
    s += fld(S.tip === 'doner' ? 'Tabla + yük kütlesi' : 'Hareket eden kütle', num('m', S.m, 0.1), 'kg');
    if (S.tip !== 'doner') s += chk('dikey', S.dikey, 'Düşey (yükü kaldırır)');
    s += chk('esnek', S.esnek, 'Strok / açı ayarlanabilir olmalı') + '</div></div>';
    const o = sonuc();
    if (o.hata) return s + `<div class="mk-card mk-err">⚠ ${esc(o.hata)}</div>`;
    s += `<div class="mk-card mk-n">Bir çevrim ${tr(o.plan.T, 2)} sn` + (S.tip === 'doner' ? ` · dönme ${tr(o.plan.tHar, 2)} sn, durak ${tr(o.plan.tUst, 2)} sn` : ` · ileri ${tr(o.plan.tIt, 2)} sn, ileride bekleme ${tr(o.plan.tUst, 2)} sn, geri ${tr(o.plan.tGeri, 2)} sn, geride bekleme ${tr(o.plan.tAlt, 2)} sn`) + '</div>';
    o.adaylar.forEach((a) => {
      const en = o.en && a.id === o.en.id;
      s += `<div class="mk-card"${en ? ' style="border-color:#16a34a"' : ''}><div class="mk-ih"><b>${a.ikon} ${esc(a.ad)}</b> ${en ? '<span class="mk-v ok" style="display:inline-block;padding:2px 8px">⭐ Önerilen</span>' : ''}</div>`;
      if (a.uygun) s += `<div style="height:8px;background:#1e293b;border-radius:4px;margin:6px 0"><div style="height:8px;width:${a.puan}%;background:${a.puan >= 60 ? '#16a34a' : a.puan >= 40 ? '#eab308' : '#f97316'};border-radius:4px"></div></div><div class="mk-n">Uygunluk puanı ${a.puan} / 100</div>`;
      if (a.hata) s += `<div class="mk-c ${a.uygun ? 'uyari' : 'hata'}">${a.uygun ? '⚠' : '✗'} ${esc(a.hata)}</div>`;
      s += a.satirlar.map(([k, v]) => `<div class="mk-r"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
      if (a.uygun) {
        s += a.artilar.map((x) => `<div class="mk-c ok">✓ ${esc(x)}</div>`).join('') + a.eksiler.map((x) => `<div class="mk-c uyari">⚠ ${esc(x)}</div>`).join('');
        s += `<details class="mk-s"><summary>Puan neden böyle?</summary>${a.neden.map((x) => esc(x)).join('<br>')}</details>`;
        s += '<div class="mk-btns">' + (api.ekle ? `<button data-act="mk-w-ciz-${a.id}">🧊 3B taslak çiz</button>` : '') + (a.aktar ? `<button data-act="mk-w-aktar-${a.id}">➜ Ayrıntılı hesaba aktar</button>` : '') + '</div>';
      }
      s += '</div>';
    });
    s += '<div class="mk-btns"><button data-act="mk-w-pdf">📄 Karşılaştırma raporu (PDF)</button></div>';
    s += '<div class="mk-card mk-n">Puanlar genel mühendislik kurallarıyla verilir (bekleme, hız, ayarlanabilirlik, kuvvet, göreli maliyet); fiyat kullanılmaz. Ölçüler ön tasarımdır: motor, silindir ve vidayı üreticinin kataloğuyla doğrula. 3B taslak yerleşim fikri verir; ayrıntılı parça için "Ayrıntılı hesaba aktar".</div>';
    return s;
  }

  function input(el) {
    const H = Q(), k = el.dataset.mkw;
    if (k === 'metin') { H.metin = String(el.value).slice(0, 500); return; }   // yazarken yeniden çizme (klavye kapanmasın)
    if (!H.s || !/^s\.\w+$/.test(k)) return;
    const f = k.slice(2);
    if (el.type === 'checkbox') H.s[f] = el.checked;
    else if (f === 'tip') H.s.tip = el.value === 'doner' ? 'doner' : 'dogrusal';
    else { const v = String(el.value).trim(); H.s[f] = v === '' ? (['F', 'm'].includes(f) ? 0 : null) : Number(v.replace(',', '.')); }
    h.changed();
  }

  function pdf(o) {
    const doc = pdfDoc(), T = h.pdfText;
    let p = doc.page(210, 297), y = 283;
    for (const raw of hareketRapor(o, Q().metin)) {
      const s = T(raw), size = /^[A-ZÇĞİÖŞÜ ()—-]+$/.test(s.trim()) && s.trim() ? 11 : 8.5;
      for (let k = 0; k < Math.max(1, s.length); k += 110) { if (y < 16) { p = doc.page(210, 297); y = 283; } p.text(14, y, size, s.slice(k, k + 110)); y -= size === 11 ? 7 : 4.6; }
    }
    return new Blob([doc.build()], { type: 'application/pdf' });
  }

  function act(a) {
    const H = Q();
    let m;
    if (a === 'mk-w-dusun' || (m = /^mk-w-ornek-(\d+)$/.exec(a))) {
      if (m) H.metin = orn()[+m[1]] || '';
      else { const ta = document.querySelector('[data-mkw="metin"]'); if (ta) H.metin = String(ta.value).slice(0, 500); }
      if (!H.metin.trim()) { api.toast('Önce hareketi yaz'); return true; }
      const c = cozumle(H.metin);
      H.s = hareketSanitize({ s: c }).s;
      h.changed();
      if (c.eksik.length) api.toast('Eksik: ' + c.eksik.join(', ') + ' — aşağıdan gir');
      return true;
    }
    if ((m = /^mk-w-ciz-(\w+)$/.exec(a))) {
      const o = son || sonuc(), x = o && o.adaylar && o.adaylar.find((q) => q.id === m[1]);
      const t = x && taslak(x, o.s);
      if (!t) { api.toast('Bu seçenek için taslak çizilemedi'); return true; }
      api.ekle(t);
      return true;
    }
    if ((m = /^mk-w-aktar-(\w+)$/.exec(a))) {
      const o = son || sonuc(), x = o && o.adaylar && o.adaylar.find((q) => q.id === m[1]);
      if (x && x.aktar) h.aktar(x.aktar.yer, x.aktar.deger);
      return true;
    }
    if (a === 'mk-w-pdf') {
      const o = son || sonuc(); if (!o || o.hata) { api.toast('Önce hesap yapılmalı'); return true; }
      api.saveBlob(pdf(o), (api.name() || 'proje') + '_hareket.pdf'); api.toast('Rapor indirildi');
      return true;
    }
    return false;
  }
  return { html, input, act };
}
