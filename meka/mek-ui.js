// Mekatronik Mühendisliği — Mekanizmalar sekmesi: Malta haçı, krank–biyel, dört çubuk, dişli mukavemeti, basma yayı; makine elemanları: kayış–kasnak, kama, cıvata. Hesaplar meka/*.js.
// h: { api, getP() → proje (P.mek), changed(), esc, pdfText }
import { csvDil, dxfDil, metinDil } from '../dil/cikti.js?v=20261226a';
import { maltaSanitize, maltaHesap, maltaDXF, maltaCSV, maltaRapor, MALTA_ORNEK, beta } from './malta.js?v=20261128a';
import { krankSanitize, krankHesap, krankCSV, krankRapor, KRANK_ORNEK, konum, stroktanR } from './krank.js?v=20261128a';
import { dortSanitize, dortHesap, dortCSV, dortRapor, DORT_ORNEK, salinimdanTasarla } from './dortcubuk.js?v=20261128a';
import { disliSanitize, disliHesap, disliRapor, DISLI_ORNEK, MALZEME, KALITE, DARBE } from './disli.js?v=20261128a';
import { yaySanitize, yayHesap, yayRapor, YAY_ORNEK, MALZEME as YAY_MAT, UCLAR, sarimdanR } from './yay.js?v=20261128a';
import { kasnakSanitize, kasnakHesap, kasnakRapor, KASNAK_ORNEK, SERVIS } from './kasnak.js?v=20261128a';
import { kamaSanitize, kamaHesap, kamaRapor, KAMA_ORNEK, GOBEK, kamaOlcu } from './kama.js?v=20261128a';
import { civataSanitize, civataHesap, civataRapor, CIVATA_ORNEK, DISLER, SINIF, YONTEM, SURTUNME } from './civata.js?v=20261128a';
import { tolSanitize, tolHesap, tolRapor, TOL_ORNEK, SINIFLAR as TOL_SINIF, halkaYeni } from './tolerans.js?v=20261128a';
import { kaynakSanitize, kaynakHesap, kaynakRapor, KAYNAK_ORNEK, CELIK, DESEN } from './kaynak.js?v=20261128a';
import { muhendislikOlayi } from '../motion-link/olay.js?v=20261219a';
import { toleransOlayi } from '../motion-link/kurallar.js?v=20261219a';
import { pnoSanitize, pnoHesap, pnoRapor, PNO_ORNEK, silYeni, ROD as PNO_ROD, HORTUM } from './pnodevre.js?v=20261128a';
import { kasnaktanMile, dislidenMile, konveyordenMile, uygula, valflerdenYukler, yukAktar } from './aktarim.js?v=20261128c';
import { konvSanitize, konvHesap, konvRapor, KONV_ORNEK, TABLA } from './konveyor.js?v=20261128a';
import { cyaySanitize, cyayHesap, cyayRapor, CYAY_ORNEK } from './cekmeyay.js?v=20261129a';
import { gecmeSanitize, gecmeHesap, gecmeRapor, GECME_ORNEK, durumEkle, MALZ_SEC as GECME_MALZ, MIL_SEC, DELIK_SEC, TUR_AD } from './gecme.js?v=20261210a';
import { yukEkle, elekSanitize } from './elec.js?v=20261226a';
import { gearOutline } from '../mech.js?v=20261112u';
import { pdfDoc } from '../tx/pdf.js?v=20261226a';

const PI = Math.PI;
export function mekSanitize(o) { const x = o && typeof o === 'object' ? o : {}; return { tur: ['krank', 'dort', 'disli', 'yay', 'kasnak', 'kama', 'civata', 'tol', 'kaynak', 'pno', 'konv', 'cyay', 'gecme'].includes(x.tur) ? x.tur : 'malta', malta: maltaSanitize(x.malta), krank: krankSanitize(x.krank), dort: dortSanitize(x.dort), disli: disliSanitize(x.disli), yay: yaySanitize(x.yay), kasnak: kasnakSanitize(x.kasnak), kama: kamaSanitize(x.kama), civata: civataSanitize(x.civata), tol: tolSanitize(x.tol), kaynak: kaynakSanitize(x.kaynak), pno: pnoSanitize(x.pno), konv: konvSanitize(x.konv), cyay: cyaySanitize(x.cyay), gecme: gecmeSanitize(x.gecme) }; }

export function createMekUI(h) {
  const { api, esc } = h;
  let aci = 30, hedefStrok = '', hedefPsi = '', hedefR = '';
  const Q = () => { const P = h.getP(); if (!P.mek || !P.mek.malta || !P.mek.dort || !P.mek.disli || !P.mek.yay || !P.mek.kasnak || !P.mek.kama || !P.mek.civata || !P.mek.tol || !P.mek.kaynak || !P.mek.pno || !P.mek.konv || !P.mek.cyay || !P.mek.gecme) P.mek = mekSanitize(P.mek); return P.mek; };
  const tr = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');
  const num = (attr, v, step = 'any') => `<input type="number" inputmode="decimal" step="${step}" data-mkm="${attr}" value="${Number.isFinite(v) ? v : ''}">`;
  const fld = (label, inner, birim = '') => `<label class="mk-f"><span>${esc(label)}</span>${inner}${birim ? `<i>${esc(birim)}</i>` : ''}</label>`;
  const sel = (attr, cur, opts) => `<select data-mkm="${attr}">${opts.map(([o, t]) => `<option value="${esc(o)}"${String(o) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const kont = (ks) => ks.map((c) => `<div class="mk-c ${c.ok ? (c.duzey === 'bilgi' ? 'i' : 'ok') : c.duzey}">${c.ok ? (c.duzey === 'bilgi' ? 'ℹ' : '✓') : c.duzey === 'hata' ? '✗' : '⚠'} ${esc(c.metin)}</div>`).join('');
  const rot = (p, t) => [p[0] * Math.cos(t) - p[1] * Math.sin(t), p[0] * Math.sin(t) + p[1] * Math.cos(t)];
  const pth = (pts, f = (p) => p, k0 = 1) => pts.filter((_, k) => k % k0 === 0).map((p, k) => { const q = f(p); return (k ? 'L' : 'M') + q[0].toFixed(2) + ' ' + (-q[1]).toFixed(2); }).join('') + 'Z';
  function grafik(rows, key, ad, birim, renk, xkey = 'deg', sifir = true) {
    const ys = rows.map((q) => q[key]), mx = Math.max(...ys), mn = sifir ? Math.min(...ys, 0) : Math.min(...ys), span = mx - mn || 1, W = 330, H = 62;
    const pts = rows.filter((_, k) => k % 3 === 0).map((q) => `${(q[xkey] / 360 * W).toFixed(1)},${(H - (q[key] - mn) / span * H).toFixed(1)}`).join(' ');
    const y0 = sifir ? H - (0 - mn) / span * H : H, xa = aci / 360 * W;
    return `<div class="mk-s"><b>${esc(ad)}</b> <i>en büyük ${tr(mx, 2)} · en küçük ${tr(Math.min(...ys), 2)} ${esc(birim)}</i><svg viewBox="-2 -4 ${W + 4} ${H + 8}" style="width:100%;display:block"><line x1="0" y1="${y0}" x2="${W}" y2="${y0}" stroke="#334155"/><polyline points="${pts}" fill="none" stroke="${renk}" stroke-width="1.5"/><line x1="${xa}" y1="0" x2="${xa}" y2="${H}" stroke="#f59e0b"/></svg></div>`;
  }

  const grafikX = (rows, key, ad, birim, renk, ax) => { const save = aci; aci = ax; const out = grafik(rows, key, ad, birim, renk, 'x'); aci = save; return out; };
  /* ---------------- Malta haçı ---------------- */
  function maltaSvg(r) {
    const g = r.g, phi = ((aci + 180) % 360 - 180) * PI / 180, ic = Math.abs(phi) <= r.alfa, th = ic ? -beta(phi, r.lam) : (phi > 0 ? -PI / r.z : PI / r.z);
    const pin = [g.a - r.r * Math.cos(phi), -r.r * Math.sin(phi)], W = r.Ro + g.a + r.Rd + 10, sw = (W / 300).toFixed(2);
    const x0 = -r.Ro - 6, x1 = g.a + Math.max(r.Rd, r.r + r.rp) + 6, y = Math.max(r.Ro, r.r + r.rp) + 6;
    let s = `<path d="${pth(r.tek, (p) => rot(p, th))}" fill="#0ea5e9" fill-opacity="0.25" stroke="#7dd3fc" stroke-width="${sw}"/>`;
    if (g.delik > 0) s += `<circle r="${g.delik / 2}" fill="#0f172a" stroke="#7dd3fc" stroke-width="${sw}"/>`;
    s += `<path d="${pth(r.disk, (p) => { const q = rot(p, PI + phi); return [q[0] + g.a, q[1]]; }, 3)}" fill="#a855f7" fill-opacity="0.25" stroke="#c4b5fd" stroke-width="${sw}"/>`;
    s += `<line x1="${g.a}" y1="0" x2="${pin[0].toFixed(2)}" y2="${(-pin[1]).toFixed(2)}" stroke="#64748b" stroke-width="${(r.rp * 0.9).toFixed(2)}" stroke-linecap="round"/>`;
    s += `<circle cx="${pin[0].toFixed(2)}" cy="${(-pin[1]).toFixed(2)}" r="${r.rp}" fill="#f59e0b"/><circle cx="${g.a}" cy="0" r="${(W / 90).toFixed(2)}" fill="#e2e8f0"/><circle r="${(W / 90).toFixed(2)}" fill="#e2e8f0"/>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${(-y).toFixed(1)} ${(x1 - x0).toFixed(1)} ${(2 * y).toFixed(1)}" style="width:100%;max-width:360px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Mavi: teker · mor: kilit diski · turuncu: pim. Krank ${ic ? '<b>tekeri çeviriyor</b>' : 'boşta, teker <b>kilitli bekliyor</b>'} (teker ${tr(-th * 180 / PI, 1)}°).</div>`;
  }
  function maltaHtml(M) {
    let s = '<div class="mk-card"><b>✚ Malta haçı (Geneva)</b> — Sürekli dönen milden adım adım dönme: döner tabla, dolum ve montaj makineleri.<div class="mk-n">Krank her turda tekeri bir yuva kadar çevirir, sonra kilit diski tekeri tutar. Yuva sayısını ve mil arası mesafeyi gir, teker ve kilit diskinin şeklini uygulama çizsin.</div><div class="mk-btns"><button data-act="mk-mornek">📋 Şablon: Döner dolum tablası</button></div></div>';
    s += '<div class="mk-card"><b>Ölçüler</b><div class="mk-grid">' + fld('Yuva sayısı (istasyon)', num('malta.z', M.z, 1), 'adet') + fld('Mil merkezleri arası', num('malta.a', M.a, 1), 'mm') + fld('Pim çapı', num('malta.dp', M.dp, 1), 'mm') + fld('Yuva boşluğu', num('malta.bosluk', M.bosluk, 0.05), 'mm')
      + fld('Kilit payı (pim ile kilit diski arası et)', num('malta.kilit', M.kilit, 0.5), 'mm') + fld('Teker mil deliği', num('malta.delik', M.delik, 1), 'mm') + fld('Krank mil deliği', num('malta.kDelik', M.kDelik, 1), 'mm') + fld('Kalınlık', num('malta.kalinlik', M.kalinlik, 1), 'mm')
      + fld('Krank devri', num('malta.n', M.n, 1), 'd/dk') + fld('Teker + yük ataleti (isteğe bağlı)', num('malta.J', M.J, 0.01), 'kg·m²') + '</div></div>';
    const r = maltaHesap(M);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + maltaSvg(r);
    s += `<label class="mk-f"><span>Krank açısı: ${Math.round(aci)}°</span><input type="range" min="0" max="359" step="1" data-mkm="aci" value="${Math.round(aci)}"></label>`;
    s += `<div class="mk-s">Adım <b>${tr(360 / r.z, 1)}°</b> · döndürme <b>${tr(r.adimSn * 1000, 0)} ms</b> · bekleme <b>${tr(r.bekleSn * 1000, 0)} ms</b> · krank yarıçapı <b>${tr(r.r, 2)} mm</b> · teker dış çapı <b>Ø${tr(2 * r.Ro, 1)} mm</b> · en büyük teker hızı <b>${tr(r.w2max, 2)} rad/s</b>${r.g.J > 0 ? ` · krank torku en çok <b>${tr(r.Tmax, 2)} N·m</b>` : ''}</div>`;
    s += kont(r.kontroller);
    // grafikler krankın bekleme ortasından (pim tekerin tam karşısında) başlar: teker açısı tek bir adım gibi okunur
    const rows = r.rows.map((q) => { const x = q.phi * 180 / PI + 180, b = q.ic ? (q.beta + PI / r.z) * 180 / PI : q.phi > 0 ? 360 / r.z : 0; return { ...q, x, b }; }).sort((p, q) => p.x - q.x);
    const ax = (aci + 180) % 360;
    s += grafikX(rows, 'b', 'Teker açısı (bu adımda)', '°', '#7dd3fc', ax) + grafikX(rows, 'w2', 'Teker hızı', 'rad/s', '#86efac', ax) + grafikX(rows, 'a2', 'Teker ivmesi', 'rad/s²', '#fca5a5', ax);
    s += '<div class="mk-n">Grafiklerde yatay eksen krank açısıdır; ortadaki 180° pimin yuvada en derinde olduğu an.</div></div>';
    s += '<div class="mk-card"><b>Üret</b><div class="mk-btns"><button data-act="mk-mdxf">⬇ DXF indir (lazer / tel erozyon)</button><button data-act="mk-mpdf">📄 Teknik resim ve rapor (PDF)</button><button data-act="mk-mcsv">⬇ Açı tablosu (CSV)</button></div>';
    s += '<div class="mk-n">DXF\'te teker, kilit diski ve pim birlikte, gerçek mil arası mesafede çizilir. Yuva ve kilit yayı iç köşeler içerir: tel erozyon ya da lazer önerilir, frezede takım çapı yuva genişliğinden küçük olmalı. Kilit diski ve krank kolu aynı mile, pim kilit diskinin oyuğuna bakacak şekilde takılır.</div></div>';
    return s;
  }
  function maltaPdf(r) {
    const doc = pdfDoc(), T = h.pdfText, g = r.g, ad = api.name() || '';
    const pg = doc.page(297, 210), span = r.Ro + g.a + Math.max(r.Rd, r.r + r.rp), sc = Math.min(1, 250 / span, 160 / (2 * r.Ro)), cx = 20 + r.Ro * sc, cy = 100;
    pg.text(14, 200, 12, T('MALTA HAÇI (GENEVA) — TEKNİK RESİM' + (ad ? ' · ' + ad : '')));
    pg.text(14, 194, 8, T(`Ölçek ${sc === 1 ? '1:1' : '1:' + (1 / sc).toFixed(2).replace('.', ',')} · z = ${r.z} · mil arası ${g.a} mm · pim Ø${g.dp} · teker Ø${(2 * r.Ro).toFixed(2)} · krank yarıçapı ${r.r.toFixed(2)} · kalınlık ${g.kalinlik} mm`));
    const L = (a, b) => pg.line(cx + a[0] * sc, cy + a[1] * sc, cx + b[0] * sc, cy + b[1] * sc);
    const poly = (pts, f = (p) => p) => { for (let i = 0; i < pts.length; i++) L(f(pts[i]), f(pts[(i + 1) % pts.length])); };
    const circ = (x, y, R) => { const pts = []; for (let i = 0; i < 72; i++) pts.push([x + R * Math.cos(i * PI / 36), y + R * Math.sin(i * PI / 36)]); poly(pts); };
    pg.lineWidth(0.35); poly(r.tek); if (g.delik > 0) circ(0, 0, g.delik / 2);
    poly(r.disk, (p) => { const q = rot(p, PI); return [q[0] + g.a, q[1]]; }); if (g.kDelik > 0) circ(g.a, 0, g.kDelik / 2); circ(g.a - r.r, 0, r.rp);
    pg.lineWidth(0.15); L([-r.Ro - 5, 0], [g.a + r.Rd + 5, 0]); L([0, -r.Ro - 5], [0, r.Ro + 5]); L([g.a, -r.Rd - 5], [g.a, r.Rd + 5]);
    pg.text(cx - 6, cy - r.Ro * sc - 8, 7, T('Teker')); pg.text(cx + g.a * sc - 8, cy - Math.max(r.Rd, r.r) * sc - 8, 7, T('Kilit diski + pim'));
    let p2 = doc.page(210, 297), y = 283;
    for (const raw of maltaRapor(r, ad)) { const s = T(raw), size = /^[A-ZÇĞİÖŞÜ ()—-]+$/.test(s.trim()) && s.trim() ? 10 : 8.5; for (let k = 0; k < Math.max(1, s.length); k += 120) { if (y < 16) { p2 = doc.page(210, 297); y = 283; } p2.text(14, y, size, (k ? '     ' : '') + s.slice(k, k + 120)); y -= size * 0.5; } }
    return new Blob([doc.build()], { type: 'application/pdf' });
  }

  /* ---------------- Krank–biyel ---------------- */
  function krankSvg(r) {
    const g = r.g, sg = g.yon === 'cw' ? -1 : 1, th = sg * aci * PI / 180, k = konum(th, g.r, g.l, g.e);
    const C = [g.r * Math.cos(th), g.r * Math.sin(th)], S = [k.x, g.e], bw = Math.max(12, g.r * 0.5), sw = ((r.xOn + g.r) / 300).toFixed(2);
    const x0 = -g.r - 10, x1 = r.xOn + bw + 10, y0 = Math.min(-g.r, g.e - bw) - 10, y1 = Math.max(g.r, g.e + bw) + 10;
    let s = `<line x1="${x0}" y1="${(-(g.e - bw / 2)).toFixed(2)}" x2="${x1}" y2="${(-(g.e - bw / 2)).toFixed(2)}" stroke="#334155"/><line x1="${x0}" y1="${(-(g.e + bw / 2)).toFixed(2)}" x2="${x1}" y2="${(-(g.e + bw / 2)).toFixed(2)}" stroke="#334155"/>`;
    s += `<circle r="${g.r}" fill="none" stroke="#334155" stroke-dasharray="3 3"/>`;
    s += `<line x1="0" y1="0" x2="${C[0].toFixed(2)}" y2="${(-C[1]).toFixed(2)}" stroke="#a855f7" stroke-width="${(bw * 0.35).toFixed(2)}" stroke-linecap="round"/>`;
    s += `<line x1="${C[0].toFixed(2)}" y1="${(-C[1]).toFixed(2)}" x2="${S[0].toFixed(2)}" y2="${(-S[1]).toFixed(2)}" stroke="#64748b" stroke-width="${(bw * 0.3).toFixed(2)}" stroke-linecap="round"/>`;
    s += `<rect x="${(S[0] - bw / 2).toFixed(2)}" y="${(-S[1] - bw / 2).toFixed(2)}" width="${bw}" height="${bw}" fill="#0ea5e9" fill-opacity="0.4" stroke="#7dd3fc" stroke-width="${sw}"/>`;
    s += `<circle r="${(bw * 0.18).toFixed(2)}" fill="#e2e8f0"/><circle cx="${C[0].toFixed(2)}" cy="${(-C[1]).toFixed(2)}" r="${(bw * 0.15).toFixed(2)}" fill="#f59e0b"/>`;
    s += `<line x1="${r.xArka.toFixed(2)}" y1="${(-(g.e + bw / 2 + 4)).toFixed(2)}" x2="${r.xOn.toFixed(2)}" y2="${(-(g.e + bw / 2 + 4)).toFixed(2)}" stroke="#f59e0b" stroke-width="${sw}"/>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${(-y1).toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}" style="width:100%;display:block">${s}</svg></div>`;
  }
  function krankHtml(K) {
    let s = '<div class="mk-card"><b>⟳ Krank–biyel</b> — Dönen milden ileri–geri doğrusal hareket: itici, pres, pompa, kesme kolu.<div class="mk-n">Krank döner, biyel sürgüyü iter ve çeker. Ölçüleri gir; strok, hız, ivme, biyel kuvveti ve gereken motor torku çıksın.</div><div class="mk-btns"><button data-act="mk-mkornek">📋 Şablon: Kutu itici</button></div></div>';
    s += '<div class="mk-card"><b>Ölçüler</b><div class="mk-grid">' + fld('Krank yarıçapı', num('krank.r', K.r, 0.5), 'mm') + fld('Biyel boyu (iki pim merkezi arası)', num('krank.l', K.l, 1), 'mm') + fld('Kaçıklık (kızak ekseni ile krank mili arası)', num('krank.e', K.e, 0.5), 'mm')
      + fld('Devir', num('krank.n', K.n, 1), 'd/dk') + fld('Dönüş yönü', sel('krank.yon', K.yon, [['ccw', 'Saat yönünün tersi'], ['cw', 'Saat yönü']])) + '</div>';
    s += '<div class="mk-grid">' + fld('İstenen strok (krank yarıçapını bul)', `<input type="number" inputmode="decimal" step="1" data-mkm="hedef" value="${esc(String(hedefStrok))}">`, 'mm') + '<div class="mk-f"><span>&nbsp;</span><button data-act="mk-mstrok">Krank yarıçapını hesapla</button></div></div></div>';
    s += '<div class="mk-card"><b>Yük (isteğe bağlı)</b><div class="mk-n">Girersen biyel kuvveti, kızağa yan yük ve gereken krank torku hesaplanır.</div><div class="mk-grid">' + fld('Sürgü + yük kütlesi', num('krank.m', K.m, 0.1), 'kg') + fld('Dış kuvvet (harekete ters)', num('krank.F', K.F, 1), 'N') + fld('Kuvvet ne zaman', sel('krank.yuk', K.yuk, [['ileri', 'Yalnız ileri giderken (itme)'], ['geri', 'Yalnız geri gelirken'], ['hep', 'İki yönde (sürtünme gibi)']])) + '</div></div>';
    const r = krankHesap(K);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    const q = r.rows[Math.round(aci * 2) % r.rows.length];
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + krankSvg(r);
    s += `<label class="mk-f"><span>Krank açısı: ${Math.round(aci)}° · sürgü ${tr(q.xs, 1)} mm</span><input type="range" min="0" max="359" step="1" data-mkm="aci" value="${Math.round(aci)}"></label>`;
    s += `<div class="mk-s">Strok <b>${tr(r.H, 2)} mm</b> · en yüksek hız <b>${tr(r.vMax, 3)} m/s</b> · ivme <b>+${tr(r.aMax, 2)} / ${tr(r.aMin, 2)} m/s²</b> · biyel açısı en çok <b>${tr(r.phiMax, 1)}°</b>${r.g.m > 0 || r.g.F > 0 ? ` · krank torku en çok <b>${tr(r.Tmax, 2)} N·m</b> · ortalama güç <b>${tr(r.Port, 1)} W</b> · biyel kuvveti en çok <b>${tr(r.Fbiy, 0)} N</b>` : ''}</div>`;
    s += kont(r.kontroller);
    s += grafik(r.rows, 'xs', 'Sürgü konumu (arka ölü noktadan)', 'mm', '#7dd3fc') + grafik(r.rows, 'v', 'Hız', 'm/s', '#86efac') + grafik(r.rows, 'a', 'İvme', 'm/s²', '#fca5a5');
    if (r.g.m > 0 || r.g.F > 0) s += grafik(r.rows, 'T', 'Krank torku', 'N·m', '#fde68a');
    s += '<div class="mk-btns"><button data-act="mk-mkpdf">📄 Rapor (PDF)</button><button data-act="mk-mkcsv">⬇ Açı tablosu (CSV)</button></div></div>';
    return s;
  }

  /* ---------------- Dört çubuk ---------------- */
  function dortSvg(r) {
    const g = r.g, q = r.rows[Math.round(aci * 2) % r.rows.length];
    let x0 = Math.min(0, g.d), x1 = Math.max(0, g.d), y0 = 0, y1 = 0;
    for (const z of r.rows) for (const p of [z.A, z.B, z.P]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const m = Math.max(x1 - x0, y1 - y0) * 0.06 + 4, sw = ((x1 - x0) / 300).toFixed(2), bw = Math.max(4, Math.min(g.a, g.c) * 0.18);
    const P = (p) => `${p[0].toFixed(2)} ${(-p[1]).toFixed(2)}`;
    let s = `<path d="${r.rows.filter((_, k) => k % 3 === 0).map((z, k) => (k ? 'L' : 'M') + P(z.P)).join('')}Z" fill="none" stroke="#f59e0b" stroke-opacity="0.6" stroke-dasharray="3 2" stroke-width="${sw}"/>`;
    if (!r.sinif.ciftKrank) { const R = g.c, t0 = r.th4Min * PI / 180, t1 = r.th4Max * PI / 180; s += `<path d="M${P([g.d + R * Math.cos(t0), R * Math.sin(t0)])}A${R} ${R} 0 0 0 ${P([g.d + R * Math.cos(t1), R * Math.sin(t1)])}" fill="none" stroke="#7dd3fc" stroke-opacity="0.5" stroke-dasharray="2 2" stroke-width="${sw}"/>`; }
    s += `<circle r="${g.a}" fill="none" stroke="#a855f7" stroke-opacity="0.45" stroke-dasharray="3 3" stroke-width="${sw}"/>`;
    s += `<line x1="0" y1="0" x2="${g.d}" y2="0" stroke="#334155" stroke-width="${(bw * 0.4).toFixed(2)}" stroke-dasharray="4 3"/>`;
    s += `<path d="M${P(q.A)}L${P(q.B)}L${P(q.P)}Z" fill="#64748b" fill-opacity="0.35" stroke="#94a3b8" stroke-width="${(bw * 0.5).toFixed(2)}" stroke-linejoin="round"/>`;
    s += `<line x1="0" y1="0" x2="${q.A[0].toFixed(2)}" y2="${(-q.A[1]).toFixed(2)}" stroke="#a855f7" stroke-width="${bw.toFixed(2)}" stroke-linecap="round"/>`;
    s += `<line x1="${g.d}" y1="0" x2="${q.B[0].toFixed(2)}" y2="${(-q.B[1]).toFixed(2)}" stroke="#0ea5e9" stroke-width="${bw.toFixed(2)}" stroke-linecap="round"/>`;
    for (const p of [[0, 0], [g.d, 0], q.A, q.B]) s += `<circle cx="${p[0].toFixed(2)}" cy="${(-p[1]).toFixed(2)}" r="${(bw * 0.35).toFixed(2)}" fill="#e2e8f0"/>`;
    s += `<circle cx="${q.P[0].toFixed(2)}" cy="${(-q.P[1]).toFixed(2)}" r="${(bw * 0.5).toFixed(2)}" fill="#f59e0b"/>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${(x0 - m).toFixed(1)} ${(-y1 - m).toFixed(1)} ${(x1 - x0 + 2 * m).toFixed(1)} ${(y1 - y0 + 2 * m).toFixed(1)}" style="width:100%;max-width:380px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Mor: krank · gri: biyel · mavi: sarkaç · turuncu: biyel üstündeki nokta ve izlediği yol. Geçiş açısı şu an ${tr(q.mu, 1)}°.</div>`;
  }
  function dortHtml(D) {
    let s = '<div class="mk-card"><b>⧖ Dört çubuk</b> — Dönen milden salınım ya da özel bir yol: poşet açma kolu, tutucu, besleme parmağı, silecek.<div class="mk-n">Krank döner, biyel sarkacı ileri–geri sallar. Biyelin üstündeki bir nokta da kapalı bir yol çizer; makinede parça taşımak için o yol kullanılır.</div><div class="mk-btns"><button data-act="mk-mdornek">📋 Şablon: Poşet açma kolu</button></div></div>';
    s += '<div class="mk-card"><b>Çubuklar</b><div class="mk-grid">' + fld('Krank (döner kol)', num('dort.a', D.a, 0.5), 'mm') + fld('Biyel (ara kol)', num('dort.b', D.b, 0.5), 'mm') + fld('Sarkaç (sallanan kol)', num('dort.c', D.c, 0.5), 'mm') + fld('Sabit (iki mil arası)', num('dort.d', D.d, 0.5), 'mm')
      + fld('Biyel noktası: krank piminden uzaklık', num('dort.p', D.p, 1), 'mm') + fld('Biyel noktası: biyele göre açı', num('dort.q', D.q, 1), '°')
      + fld('Devir', num('dort.n', D.n, 1), 'd/dk') + fld('Dönüş yönü', sel('dort.yon', D.yon, [['ccw', 'Saat yönünün tersi'], ['cw', 'Saat yönü']])) + fld('Montaj', sel('dort.montaj', D.montaj, [['acik', 'Açık'], ['capraz', 'Çapraz']])) + '</div>';
    s += '<div class="mk-grid">' + fld('İstenen sarkaç salınımı (krank ve biyeli bul)', `<input type="number" inputmode="decimal" step="1" data-mkm="hedefPsi" value="${esc(String(hedefPsi))}">`, '°') + '<div class="mk-f"><span>&nbsp;</span><button data-act="mk-mdtasar">Krank ve biyeli hesapla</button></div></div><div class="mk-n">Sarkaç ve sabit ölçüsü kalır; gidiş ve dönüş eşit sürer.</div></div>';
    s += '<div class="mk-card"><b>Yük (isteğe bağlı)</b><div class="mk-n">Girersen gereken krank torku hesaplanır.</div><div class="mk-grid">' + fld('Sarkaç + yük ataleti (sarkaç miline göre)', num('dort.J', D.J, 0.001), 'kg·m²') + fld('Sarkaca ters yük torku', num('dort.M', D.M, 0.1), 'N·m') + '</div></div>';
    const r = dortHesap(D);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    const q = r.rows[Math.round(aci * 2) % r.rows.length];
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + dortSvg(r);
    s += `<label class="mk-f"><span>Krank açısı: ${Math.round(aci)}° · sarkaç ${tr(q.th4, 1)}°</span><input type="range" min="0" max="359" step="1" data-mkm="aci" value="${Math.round(aci)}"></label>`;
    s += `<div class="mk-s">${r.sinif.ciftKrank ? 'Sarkaç tam döner' : `Salınım <b>${tr(r.salinim, 1)}°</b> · zaman oranı <b>${tr(r.oran, 3)}</b>`} · geçiş açısı <b>${tr(r.muMin, 1)}°–${tr(r.muMax, 1)}°</b> · sarkaç hızı en çok <b>${tr(r.w4Max, 2)} rad/s</b> · nokta hızı en çok <b>${tr(r.vPMax, 3)} m/s</b>${r.g.J > 0 || r.g.M > 0 ? ` · krank torku en çok <b>${tr(r.Tmax, 2)} N·m</b> · ortalama güç <b>${tr(r.Port, 1)} W</b>` : ''}</div>`;
    s += kont(r.kontroller);
    s += grafik(r.rows, 'th4', 'Sarkaç açısı', '°', '#7dd3fc', 'deg', false) + grafik(r.rows, 'w4', 'Sarkaç hızı', 'rad/s', '#86efac') + grafik(r.rows, 'a4', 'Sarkaç ivmesi', 'rad/s²', '#fca5a5') + grafik(r.rows, 'mu', 'Geçiş açısı', '°', '#c4b5fd', 'deg', false);
    if (r.g.J > 0 || r.g.M > 0) s += grafik(r.rows, 'T', 'Krank torku', 'N·m', '#fde68a');
    s += '<div class="mk-btns"><button data-act="mk-mdpdf">📄 Rapor (PDF)</button><button data-act="mk-mdcsv">⬇ Açı tablosu (CSV)</button><button data-act="mk-mddxf">⬇ Nokta yolu (DXF)</button></div><div class="mk-n">DXF\'te mil merkezleri ve biyel noktasının yolu gerçek ölçüde çizilir; kılavuz, kam ya da çarpışma kontrolü için çizimine alabilirsin.</div></div>';
    return s;
  }
  function dortDXF(r) {
    const g = r.g, f = (v) => (Math.round(v * 1e4) / 1e4).toString(), L = ['0', 'SECTION', '2', 'ENTITIES'];
    for (const [x, y] of [[0, 0], [g.d, 0]]) L.push('0', 'CIRCLE', '8', 'MIL', '10', f(x), '20', f(y), '30', '0', '40', f(Math.max(2, g.a * 0.1)));
    L.push('0', 'LWPOLYLINE', '8', 'NOKTA_YOLU', '90', String(r.rows.length), '70', '1');
    for (const q of r.rows) L.push('10', f(q.Px), '20', f(q.Py));
    L.push('0', 'ENDSEC', '0', 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  /* ---------------- Dişli mukavemeti ---------------- */
  function disliSvg(r) {
    const g = r.g, o1 = gearOutline(g.m, g.z1), o2 = gearOutline(g.m, g.z2), a = r.a, R2 = r.d2 / 2 + g.m, R1 = r.d1 / 2 + g.m;
    // küçük çarkın dişi +x'e bakar; büyük çark yarım adım döndürülür ki ona bakan yerde diş boşluğu olsun
    const t2 = PI + PI / g.z2, sw = ((a + R1 + R2) / 300).toFixed(2);
    const p1 = pth(o1), p2 = pth(o2, (p) => { const q = rot(p, t2); return [q[0] + a, q[1]]; });
    const x0 = -R1 - 4, w = a + R1 + R2 + 8, y = Math.max(R1, R2) + 4;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${(-y).toFixed(1)} ${w.toFixed(1)} ${(2 * y).toFixed(1)}" style="width:100%;max-width:380px;display:block;margin:auto"><path d="${p2}" fill="#0ea5e9" fill-opacity="0.25" stroke="#7dd3fc" stroke-width="${sw}"/><path d="${p1}" fill="#a855f7" fill-opacity="0.3" stroke="#c4b5fd" stroke-width="${sw}"/><circle r="${(r.d1 / 2).toFixed(2)}" fill="none" stroke="#f59e0b" stroke-opacity="0.5" stroke-dasharray="2 2" stroke-width="${sw}"/><circle cx="${a.toFixed(2)}" r="${(r.d2 / 2).toFixed(2)}" fill="none" stroke="#f59e0b" stroke-opacity="0.5" stroke-dasharray="2 2" stroke-width="${sw}"/></svg></div><div class="mk-n">Mor: küçük çark (pinyon, z ${g.z1}) · mavi: büyük çark (z ${g.z2}) · kesikli: bölüm daireleri. Eksen mesafesi ${tr(a, 1)} mm.</div>`;
  }
  const bar = (ad, sig, lim, S, Smin, birim = 'MPa', bas = 0) => { const oran = Math.min(1, sig / lim), renk = S >= Smin ? '#86efac' : S >= 1 ? '#fde68a' : '#fca5a5';
    return `<div class="mk-s"><b>${esc(ad)}</b> <i>${tr(sig, bas)} / ${tr(lim, bas)} ${birim} · emniyet <b style="color:${renk}">${tr(S, 2)}</b></i><div style="height:8px;background:#1e293b;border-radius:4px;overflow:hidden"><div style="width:${(oran * 100).toFixed(1)}%;height:100%;background:${renk}"></div></div></div>`; };
  function disliHtml(G) {
    const mats = Object.entries(MALZEME).map(([k, v]) => [k, v.ad]);
    let s = '<div class="mk-card"><b>⚙ Dişli mukavemeti</b> — Düz dişli çiftinin yüke dayanıp dayanmadığı: diş kırılması ve yüzey ezilmesi (pitting).<div class="mk-n">Modülü, diş sayılarını, genişliği ve yükü gir. Emniyet düşükse uygulama yeten en küçük standart modülü önerir.</div><div class="mk-btns"><button data-act="mk-mgornek">📋 Şablon: Konveyör redüktörü 1. kademe</button></div></div>';
    s += '<div class="mk-card"><b>Dişliler</b><div class="mk-grid">' + fld('Modül', num('disli.m', G.m, 0.25), 'mm') + fld('Diş genişliği', num('disli.b', G.b, 1), 'mm') + fld('Küçük çark diş sayısı', num('disli.z1', G.z1, 1), 'adet') + fld('Büyük çark diş sayısı', num('disli.z2', G.z2, 1), 'adet')
      + fld('Küçük çark malzemesi', sel('disli.mat1', G.mat1, mats)) + fld('Büyük çark malzemesi', sel('disli.mat2', G.mat2, mats)) + '</div>';
    if (G.mat1 === 'ozel' || G.mat2 === 'ozel') s += '<div class="mk-grid">' + (G.mat1 === 'ozel' ? fld('Küçük çark σHlim', num('disli.H1', G.H1, 10), 'MPa') + fld('Küçük çark σFlim', num('disli.F1', G.F1, 10), 'MPa') : '') + (G.mat2 === 'ozel' ? fld('Büyük çark σHlim', num('disli.H2', G.H2, 10), 'MPa') + fld('Büyük çark σFlim', num('disli.F2', G.F2, 10), 'MPa') : '') + '</div>';
    s += '<div class="mk-n">Malzeme değerleri tipiktir; sertifikadaki değer farklıysa "Elle gir"i seç.</div></div>';
    s += '<div class="mk-card"><b>Yük</b><div class="mk-grid">' + fld('Küçük çark torku', num('disli.T1', G.T1, 0.1), 'N·m') + fld('Küçük çark devri', num('disli.n1', G.n1, 10), 'd/dk')
      + fld('ya da güç gir (torku hesaplar)', '<input type="number" inputmode="decimal" step="0.1" data-mkm="gucKW" value="">', 'kW')
      + fld('Çalışma şekli (darbe)', sel('disli.KA', G.KA, DARBE)) + fld('Dişli kalitesi', sel('disli.Qv', G.Qv, KALITE.map(([q, t]) => [q, `${t} (Qv ${q})`]))) + fld('Yük dağılım katsayısı', num('disli.KB', G.KB, 0.05))
      + fld('İstenen yüzey emniyeti', num('disli.SHmin', G.SHmin, 0.05)) + fld('İstenen kırılma emniyeti', num('disli.SFmin', G.SFmin, 0.05)) + '</div></div>';
    const r = disliHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + disliSvg(r);
    s += bar('Yüzey ezilmesi (iki çark)', r.sH, r.Hlim, r.SH, G.SHmin) + bar('Diş kırılması — küçük çark', r.sF1, 2 * r.F1lim, r.SF1, G.SFmin) + bar('Diş kırılması — büyük çark', r.sF2, 2 * r.F2lim, r.SF2, G.SFmin);
    s += `<div class="mk-s">Güç <b>${tr(r.P, 2)} kW</b> · oran <b>1:${tr(r.u, 2)}</b> · çıkış <b>${tr(r.n2, 0)} d/dk, ${tr(r.T2, 1)} N·m</b> · çevre kuvveti <b>${tr(r.Ft, 0)} N</b> · çevre hızı <b>${tr(r.v, 2)} m/s</b> · kavrama oranı <b>${tr(r.ea, 2)}</b> · taşınabilecek tork <b>${tr(r.Tmax, 1)} N·m</b></div>`;
    s += kont(r.kontroller);
    s += '<div class="mk-btns">' + (r.mOner != null && r.mOner !== G.m ? `<button data-act="mk-mgmod">Modülü ${tr(r.mOner, 2)} yap</button>` : '') + '<button data-act="mk-mgmil">→ Mil hesabına aktar (diş kuvveti, tork)</button><button data-act="mk-mgpdf">📄 Hesap raporu (PDF)</button></div>';
    s += '<div class="mk-n">Düz dişli, 20° basınç açısı, profil kaydırmasız, çelik–çelik; ISO 6336\'nın sadeleştirilmiş biçimi, uzun ömür için. Ön boyutlandırmadır: üretimden önce tam hesap ya da dişli üreticisinin onayı gerekir.</div></div>';
    return s;
  }

  /* ---------------- Basma yayı ---------------- */
  function yaySvg(r) {
    const g = r.g, H = 150, sk = (H - 26) / g.L0, W = g.D * sk + g.d * sk, cw = Math.max(W, 40) + 34;
    const bir = (L, x, ad, F) => {
      const h = L * sk, y0 = H - 6, xs = x + (cw - W) / 2, tw = Math.max(1, g.d * sk), N = Math.max(2, Math.round(g.nt * 2));
      let p = `M${xs.toFixed(1)} ${y0.toFixed(1)}`;
      for (let i = 1; i <= N; i++) { const yy = y0 - (h - tw) * i / N - tw / 2 * (i === N ? 1 : 0); p += `L${(i % 2 ? xs + W : xs).toFixed(1)} ${yy.toFixed(1)}`; }
      return `<line x1="${x + 6}" y1="${y0 + 3}" x2="${x + cw - 6}" y2="${y0 + 3}" stroke="#475569" stroke-width="3"/><line x1="${x + 6}" y1="${(y0 - h - 3).toFixed(1)}" x2="${x + cw - 6}" y2="${(y0 - h - 3).toFixed(1)}" stroke="#475569" stroke-width="3"/><path d="${p}" fill="none" stroke="#7dd3fc" stroke-width="${tw.toFixed(1)}" stroke-linejoin="round"/><text x="${x + cw / 2}" y="12" fill="#e2e8f0" font-size="10" text-anchor="middle">${ad}</text><text x="${x + cw / 2}" y="${H + 8}" fill="#94a3b8" font-size="9" text-anchor="middle">${tr(L, 1)} mm${F != null ? ' · ' + tr(F, 0) + ' N' : ''}</text>`;
    };
    const sv = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${3 * cw} ${H + 12}" style="width:100%;max-width:380px;display:block;margin:auto">${bir(g.L0, 0, 'Serbest', null)}${bir(g.L1, cw, 'Montaj', r.F1)}${bir(g.L2, 2 * cw, 'En kısa', r.F2)}</svg>`;
    // kuvvet–boy doğrusu
    const X = (L) => 30 + (g.L0 - L) / (g.L0 - r.Lc) * 310, Y = (F) => 110 - F / r.Fc * 95, pt = (L, F, c, ad) => `<circle cx="${X(L).toFixed(1)}" cy="${Y(F).toFixed(1)}" r="3.5" fill="${c}"/><text x="${X(L).toFixed(1)}" y="${(Y(F) - 7).toFixed(1)}" fill="${c}" font-size="9" text-anchor="middle">${ad}</text>`;
    const gr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 128" style="width:100%;max-width:380px;display:block;margin:auto"><line x1="30" y1="110" x2="345" y2="110" stroke="#475569"/><line x1="30" y1="10" x2="30" y2="110" stroke="#475569"/><rect x="${X(r.Ln).toFixed(1)}" y="10" width="${(X(r.Lc) - X(r.Ln)).toFixed(1)}" height="100" fill="#fca5a5" fill-opacity="0.15"/><line x1="${X(g.L0)}" y1="${Y(0)}" x2="${X(r.Lc).toFixed(1)}" y2="${Y(r.Fc).toFixed(1)}" stroke="#86efac" stroke-width="2"/>${pt(g.L1, r.F1, '#fde68a', 'F₁')}${pt(g.L2, r.F2, '#fdba74', 'F₂')}${pt(r.Lc, r.Fc, '#fca5a5', 'blok')}<text x="32" y="124" fill="#94a3b8" font-size="9">boy ${tr(g.L0, 0)} mm → ${tr(r.Lc, 1)} mm</text><text x="34" y="18" fill="#94a3b8" font-size="9">${tr(r.Fc, 0)} N</text></svg>`;
    return `<div class="mk-tbl">${sv}</div><div class="mk-tbl">${gr}</div><div class="mk-n">Grafik: kuvvet–boy doğrusu. Kırmızı bant sarımların birbirine çok yaklaştığı bölge; yay oraya kadar sıkıştırılmamalı.</div>`;
  }
  function yayHtml(Y) {
    const mats = Object.entries(YAY_MAT).map(([k, v]) => [k, v.ad]);
    let s = '<div class="mk-card"><b>🌀 Basma yayı</b> — Helisel basma yayı seçimi: yay sabiti, kuvvetler, gerilme, yorulma, burkulma.<div class="mk-n">Tel çapını, sarım çapını, sarım sayısını ve üç boyu gir: serbest boy, takılınca kaldığı boy (montaj) ve en çok sıkıştığı boy.</div><div class="mk-btns"><button data-act="mk-myornek">📋 Şablon: Ambalaj makinesi kapak yayı</button></div></div>';
    s += '<div class="mk-card"><b>Yay</b><div class="mk-grid">' + fld('Tel çapı', num('yay.d', Y.d, 0.1), 'mm') + fld('Ortalama sarım çapı', num('yay.D', Y.D, 0.5), 'mm') + fld('Aktif sarım', num('yay.n', Y.n, 0.5), 'adet') + fld('Toplam sarım', num('yay.nt', Y.nt, 0.5), 'adet')
      + fld('Serbest boy', num('yay.L0', Y.L0, 0.5), 'mm') + fld('Montaj boyu', num('yay.L1', Y.L1, 0.5), 'mm') + fld('En kısa çalışma boyu', num('yay.L2', Y.L2, 0.5), 'mm') + fld('Malzeme', sel('yay.mat', Y.mat, mats)) + '</div>';
    if (Y.mat === 'ozel') s += '<div class="mk-grid">' + fld('Çekme dayanımı R_m', num('yay.Rm', Y.Rm, 10), 'MPa') + fld('Kayma modülü G', num('yay.G', Y.G, 500), 'MPa') + '</div>';
    s += '<div class="mk-n">Uçları kapalı ve taşlanmış yay varsayılır (toplam sarım ≈ aktif + 2). Ortalama çap = dış çap − tel çapı.</div>';
    s += '<div class="mk-grid">' + fld('İstenen yay sabiti (aktif sarımı bul)', `<input type="number" inputmode="decimal" step="0.1" data-mkm="hedefR" value="${esc(String(hedefR))}">`, 'N/mm') + '<div class="mk-f"><span>&nbsp;</span><button data-act="mk-mydn">Sarım sayısını hesapla</button></div></div></div>';
    s += '<div class="mk-card"><b>Çalışma</b><div class="mk-grid">' + fld('Uçların oturuşu', sel('yay.uc', Y.uc, UCLAR)) + fld('Yük şekli', sel('yay.dinamik', Y.dinamik, [['evet', 'Sürekli ileri–geri (yorulma)'], ['hayir', 'Statik / az tekrarlı']]))
      + (Y.dinamik === 'evet' ? fld('Çalışma hızı', num('yay.f', Y.f, 1), 'çevrim/dk') + fld('Tel yüzeyi', sel('yay.bilye', Y.bilye, [['hayir', 'Bilyesiz'], ['evet', 'Bilyeli dövülmüş (shot peened)']])) : '') + '</div></div>';
    const r = yayHesap(Y);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + yaySvg(r);
    s += `<div class="mk-s">Yay sabiti <b>${tr(r.R, 2)} N/mm</b> · montajda <b>${tr(r.F1, 1)} N</b> · en kısa boyda <b>${tr(r.F2, 1)} N</b> · dış çap <b>${tr(r.Da, 1)} mm</b>, iç çap <b>${tr(r.Di, 1)} mm</b> · blok boyu <b>${tr(r.Lc, 1)} mm</b> · R_m <b>${tr(r.Rm, 0)} MPa</b> · kütle <b>${tr(r.kutle, 1)} g</b></div>`;
    s += bar('Statik gerilme (en kısa boy)', r.t2, r.tzul, r.ns, 1) + (Y.dinamik === 'evet' && Number.isFinite(r.nf) ? bar('Yorulma (gerilme genliği)', r.ta, r.ta * r.nf, r.nf, 1.3) : '');
    s += kont(r.kontroller);
    s += '<div class="mk-btns"><button data-act="mk-mypdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">EN 13906-1 ve Shigley yöntemleri. R_m tel çapına göre yaklaşık en düşük değerdir, tel sertifikasından doğrula. Ön boyutlandırmadır; seri üretimden önce yay üreticisinin onayı gerekir.</div></div>';
    return s;
  }

  /* ---------------- Makine elemanları: kayış–kasnak ---------------- */
  function kasnakSvg(r) {
    const R1 = r.d1 / 2, R2 = r.d2 / 2, a = r.a, ters = R2 < R1, rk = Math.min(R1, R2), rb = Math.max(R1, R2);
    const g = Math.asin((rb - rk) / a), x0 = -rk - 6, w = a + rk + rb + 12, y = rb + 6, sw = (w / 300).toFixed(2);
    // küçük kasnak solda (0,0), büyük sağda (a,0); teğet noktaları
    const t1 = [-rk * Math.sin(g), rk * Math.cos(g)], t2 = [a - rb * Math.sin(g), rb * Math.cos(g)];
    const P = (p) => `${p[0].toFixed(2)} ${(-p[1]).toFixed(2)}`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${(-y).toFixed(1)} ${w.toFixed(1)} ${(2 * y).toFixed(1)}" style="width:100%;max-width:380px;display:block;margin:auto"><circle r="${rk}" fill="#a855f7" fill-opacity="0.25" stroke="#c4b5fd" stroke-width="${sw}"/><circle cx="${a}" r="${rb}" fill="#0ea5e9" fill-opacity="0.2" stroke="#7dd3fc" stroke-width="${sw}"/><path d="M${P(t1)}L${P(t2)}M${P([t1[0], -t1[1]])}L${P([t2[0], -t2[1]])}" stroke="#fbbf24" stroke-width="${(sw * 3).toFixed(2)}"/><circle r="${(rk * 0.12).toFixed(2)}" fill="#e2e8f0"/><circle cx="${a}" r="${(rb * 0.12).toFixed(2)}" fill="#e2e8f0"/></svg></div><div class="mk-n">${ters ? 'Mavi: tahrik eden (büyük) kasnak · mor: küçük kasnak' : 'Mor: motor kasnağı · mavi: tahrik edilen kasnak'} · sarı: kayış. Eksen mesafesi ${tr(a, 1)} mm.</div>`;
  }
  function kasnakHtml(G) {
    const trg = G.tip === 'triger';
    let s = '<div class="mk-card"><b>➰ Kayış–kasnak</b> — Motordan mile güç aktarımı: kayış boyu, eksen mesafesi, kuvvetler ve mile gelen yük.<div class="mk-btns"><button data-act="mk-mnkornek">📋 Şablon: Konveyör tahriki (V kayışı)</button></div></div>';
    s += '<div class="mk-card"><b>Kasnaklar</b><div class="mk-grid">' + fld('Kayış tipi', sel('kasnak.tip', G.tip, [['v', 'V kayışı'], ['triger', 'Triger (dişli) kayış']]));
    s += trg ? fld('Hatve', num('kasnak.p', G.p, 0.5), 'mm') + fld('Motor kasnağı diş sayısı', num('kasnak.z1', G.z1, 1), 'adet') + fld('Tahrik edilen kasnak diş sayısı', num('kasnak.z2', G.z2, 1), 'adet')
      : fld('Motor kasnağı çapı', num('kasnak.d1', G.d1, 1), 'mm') + fld('Tahrik edilen kasnak çapı', num('kasnak.d2', G.d2, 1), 'mm') + fld('Sürtünme katsayısı', num('kasnak.mu', G.mu, 0.05)) + fld('Bir kayışın gücü (katalog)', num('kasnak.Pk', G.Pk, 0.1), 'kW');
    s += fld('Eksen mesafesi', num('kasnak.a', G.a, 5), 'mm') + fld('Kayış boyu (girersen eksen bundan bulunur)', num('kasnak.L', G.L, 5), 'mm') + '</div><div class="mk-n">Kayış boyunu boş (0) bırakırsan girilen eksen mesafesinden boy hesaplanır; kataloğdaki en yakın standart boyu yazınca gerçek eksen mesafesi bulunur.</div></div>';
    s += '<div class="mk-card"><b>Yük</b><div class="mk-grid">' + fld('Güç', num('kasnak.P', G.P, 0.1), 'kW') + fld('Motor devri', num('kasnak.n1', G.n1, 10), 'd/dk') + fld('Çalışma şekli', sel('kasnak.KA', G.KA, SERVIS)) + '</div></div>';
    const r = kasnakHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + kasnakSvg(r);
    s += `<div class="mk-s">Oran <b>1:${tr(r.i, 2)}</b> · çıkış <b>${tr(r.n2, 0)} d/dk, ${tr(r.T2, 1)} N·m</b> · kayış boyu <b>${tr(r.L, 1)} mm</b>${r.dis != null ? ` (${tr(r.dis, 1)} diş)` : ''} · eksen <b>${tr(r.a, 1)} mm</b> · sarım <b>${tr(r.beta, 1)}°</b> · kayış hızı <b>${tr(r.v, 2)} m/s</b> · çevre kuvveti <b>${tr(r.Ft, 0)} N</b> · mile gelen yük <b>${tr(r.Fw, 0)} N</b></div>`;
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mnkmil">→ Mil hesabına aktar (yük, tork)</button><button data-act="mk-mnkpdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">Kayışın taşıdığı güç, boy katsayısı ve ön gerilme kayış üreticisinin kataloğundan alınmalı.</div></div>';
    return s;
  }
  /* ---------------- Makine elemanları: kama ---------------- */
  function kamaSvg(r) {
    const d = r.g.d, R = d / 2, b = r.b, h = r.h, t1 = r.t1, Rg = R * 1.7, sw = (Rg / 60).toFixed(2), m = Rg + 4;
    // kesit: mil dairesi, üstte kanal; kama mil kanalında t₁, göbekte h − t₁
    const kx = -b / 2, ky = R - t1;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${2 * m} ${2 * m}" style="width:100%;max-width:220px;display:block;margin:auto"><circle r="${Rg}" fill="#0ea5e9" fill-opacity="0.18" stroke="#7dd3fc" stroke-width="${sw}"/><circle r="${R}" fill="#64748b" fill-opacity="0.5" stroke="#cbd5e1" stroke-width="${sw}"/><rect x="${kx}" y="${(-(ky + h)).toFixed(2)}" width="${b}" height="${h}" fill="#f59e0b" stroke="#fde68a" stroke-width="${sw}"/></svg></div><div class="mk-n">Kesit: gri mil Ø${tr(d, 0)}, mavi göbek, turuncu kama ${b} × ${h} (milde ${tr(t1, 1)} mm, göbekte ${tr(h - t1, 1)} mm).</div>`;
  }
  function kamaHtml(G) {
    const o = kamaOlcu(G.d);
    let s = '<div class="mk-card"><b>🔑 Kama</b> — Mil–göbek bağlantısı (dişli, kasnak, kaplin): DIN 6885 paralel kama ölçüsü ve göbek ezilmesi.<div class="mk-btns"><button data-act="mk-mnaornek">📋 Şablon: Redüktör çıkışı – zincir dişlisi</button></div></div>';
    s += '<div class="mk-card"><b>Bağlantı</b><div class="mk-grid">' + fld('Mil çapı', num('kama.d', G.d, 1), 'mm') + fld('İletilen tork', num('kama.T', G.T, 1), 'N·m') + fld('Kama boyu', num('kama.L', G.L, 1), 'mm') + fld('Kama sayısı', sel('kama.adet', G.adet, [[1, '1 kama'], [2, '2 kama (karşılıklı)']]))
      + fld('Göbek malzemesi', sel('kama.gobek', G.gobek, Object.entries(GOBEK).map(([k, v]) => [k, v.ad + (v.p ? ` (${v.p} MPa)` : '')]))) + (G.gobek === 'ozel' ? fld('İzin verilen yüzey basıncı', num('kama.pizin', G.pizin, 5), 'MPa') : '') + fld('Çalışma şekli', sel('kama.KA', G.KA, SERVIS)) + '</div>';
    if (G._kaynak) s += `<div class="mk-c i">↳ ${esc(G._kaynak)}</div>`;
    s += `<div class="mk-n">${o ? `Bu mil için kama: <b>${o.b} × ${o.h}</b>, mil kanalı derinliği <b>${tr(o.t1, 1)} mm</b> (DIN 6885-1).` : 'Mil çapı 6–150 mm arasında olmalı.'}</div></div>`;
    const r = kamaHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + kamaSvg(r);
    s += bar('Göbekte yüzey basıncı', r.p, r.pizin, r.Sp, 1);
    s += `<div class="mk-s">Kama <b>DIN 6885 A ${r.b} × ${r.h} × ${tr(G.L, 0)}</b> · taşıyan boy <b>${tr(r.lt, 1)} mm</b> · gereken en kısa kama <b>${tr(Math.ceil(r.Lmin), 0)} mm</b></div>`;
    s += kont(r.kontroller) + '<div class="mk-btns">' + (r.Sp < 1 && r.Lmin <= 1.6 * G.d ? `<button data-act="mk-mnaboy">Kamayı ${tr(Math.ceil(r.Lmin), 0)} mm yap</button>` : '') + '<button data-act="mk-mnapdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">İzin verilen basınçlar darbesiz yük için yaklaşıktır. Kama kanalının mildeki çentik etkisini mil hesabında dikkate al.</div></div>';
    return s;
  }
  /* ---------------- Makine elemanları: cıvata ---------------- */
  function civataHtml(G) {
    let s = '<div class="mk-card"><b>🔩 Cıvata</b> — Sıkma torku, ön gerilme ve bağlantının kayıp kaymadığı / açılıp açılmadığı.<div class="mk-btns"><button data-act="mk-mncornek">📋 Şablon: Motor konsolu (4 cıvata)</button></div></div>';
    s += '<div class="mk-card"><b>Cıvata</b><div class="mk-grid">' + fld('Boyut', sel('civata.boyut', G.boyut, DISLER.map((x) => [x[0], x[0]]))) + fld('Sınıf', sel('civata.sinif', G.sinif, Object.keys(SINIF).map((k) => [k, k]))) + fld('Cıvata sayısı', num('civata.adet', G.adet, 1), 'adet')
      + fld('Diş ve baş sürtünmesi', sel('civata.mu', G.mu, SURTUNME)) + fld('Sıkma yöntemi', sel('civata.aA', G.aA, YONTEM)) + '</div></div>';
    s += '<div class="mk-card"><b>Yük (bütün cıvatalara toplam)</b><div class="mk-grid">' + fld('Çekme yükü (ekseni boyunca)', num('civata.FA', G.FA, 100), 'N') + fld('Yan yük (kaydırmaya çalışan)', num('civata.FQ', G.FQ, 100), 'N')
      + fld('Parçalar arası sürtünme', num('civata.muT', G.muT, 0.05)) + fld('Kayma yüzeyi sayısı', num('civata.q', G.q, 1), 'adet') + '</div><div class="mk-n">Yük cıvatalara eşit bölünür. Kuru, temiz çelik yüzeyler için sürtünme 0,15 civarıdır; boyalı yüzeyde daha düşüktür.</div></div>';
    const r = civataHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}`;
    s += `<div class="mk-s" style="font-size:1.15em">Sıkma torku <b>${tr(r.MA, 1)} N·m</b></div>`;
    s += bar('Cıvata gerilmesi (çalışmada)', r.sred, r.Rp, r.Sak, 1) + (r.FKQ > 0 ? bar('Kaymaya karşı: gereken / kalan sıkma', r.FKQ / 1000, r.FKR / 1000, r.Skay, 1, 'kN', 2) : '');
    s += `<div class="mk-s">Ön gerilme <b>${tr(r.FMmin / 1000, 2)}–${tr(r.FMzul / 1000, 2)} kN</b> · kalan sıkma <b>${tr(r.FKR / 1000, 2)} kN</b> · cıvata başına çekme <b>${tr(r.FA, 0)} N</b>, yan yük <b>${tr(r.FQ, 0)} N</b></div>`;
    s += kont(r.kontroller) + '<div class="mk-btns">' + (r.oner && r.oner !== G.boyut ? `<button data-act="mk-mncboy">Boyutu ${r.oner} yap</button>` : '') + '<button data-act="mk-mncpdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">VDI 2230\'un sade biçimi (yük oranı ve oturma kaybı yaklaşık). Yorulma ve diş sıyrılması hesaplanmaz; kritik bağlantıda tam VDI 2230 hesabı gerekir.</div></div>';
    return s;
  }

  /* ---------------- Makine elemanları: tolerans zinciri ---------------- */
  function tolSvg(r) {
    const H = r.H, n = H.length, rowH = 16, W = 340;
    let x = 0, lo = 0, hi = 0; for (const h of H) { x += h.s * h.N; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    const sk = (W - 20) / Math.max(1e-9, hi - lo), X = (v) => 10 + (v - lo) * sk;
    let s = '', c = 0;
    H.forEach((h, i) => {
      const y = 10 + i * rowH, x2 = c + h.s * h.N, renk = h.s > 0 ? '#86efac' : '#fca5a5';
      s += `<line x1="${X(c).toFixed(1)}" y1="${y}" x2="${X(x2).toFixed(1)}" y2="${y}" stroke="${renk}" stroke-width="3"/><path d="M${X(x2).toFixed(1)} ${y}l${h.s > 0 ? -6 : 6} -4v8z" fill="${renk}"/><text x="${Math.min(W - 55, Math.max(55, (X(c) + X(x2)) / 2)).toFixed(1)}" y="${y - 3}" fill="#cbd5e1" font-size="8" text-anchor="middle">${esc(metinDil(h.ad).slice(0, 22))}</text>`;
      c = x2;
    });
    const y = 14 + n * rowH;
    s += `<line x1="${X(0).toFixed(1)}" y1="${y}" x2="${X(c).toFixed(1)}" y2="${y}" stroke="#fbbf24" stroke-width="4"/><text x="${Math.min(W - 70, Math.max(70, (X(0) + X(c)) / 2)).toFixed(1)}" y="${y + 12}" fill="#fbbf24" font-size="9" text-anchor="middle">kapanan ölçü ${tr(r.nom, 3)} mm</text>`;
    s += `<line x1="${X(0).toFixed(1)}" y1="2" x2="${X(0).toFixed(1)}" y2="${y + 4}" stroke="#475569" stroke-dasharray="2 2"/>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${y + 18}" style="width:100%;max-width:380px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Yeşil: kapanan ölçüyü büyüten (+), kırmızı: küçülten (−) halkalar. Sarı: sonuç (boşluk ya da taşma).</div>`;
  }
  function tolHtml(G) {
    let s = '<div class="mk-card"><b>📏 Tolerans zinciri</b> — Parçaların ölçü toleransları üst üste binince montajda boşluk mu kalır, sıkışma mı olur?<div class="mk-n">Zincirdeki her ölçüyü (halkayı) sırayla gir. Kapanan ölçüyü büyütenler <b>+</b>, küçültenler <b>−</b> yönlü. Sonuç en kötü durum ve gerçekçi (istatistiksel) olarak hesaplanır.</div><div class="mk-btns"><button data-act="mk-mntornek">📋 Şablon: Mil üzerinde dizilen parçalar</button></div></div>';
    s += '<div class="mk-card"><b>Halkalar</b>';
    G.halkalar.forEach((h, i) => {
      s += `<div class="mk-card" style="margin:6px 0"><div class="mk-grid">${fld((i + 1) + '. ad', `<input type="text" data-mkm="tol.h.${i}.ad" value="${esc(h.ad)}">`)}${fld('Nominal', num(`tol.h.${i}.N`, h.N, 0.01), 'mm')}${fld('Tolerans', sel(`tol.h.${i}.sinif`, h.sinif, TOL_SINIF))}`
        + (h.sinif === 'elle' ? fld('Üst sapma', num(`tol.h.${i}.u`, h.u, 0.01), 'mm') + fld('Alt sapma', num(`tol.h.${i}.l`, h.l, 0.01), 'mm') : '')
        + `</div><div class="mk-btns"><button data-act="mk-mntyon-${i}">${h.s > 0 ? '＋ büyütür' : '－ küçültür'} (değiştir)</button><button data-act="mk-mntdel-${i}">🗑 Sil</button></div></div>`;
    });
    s += '<div class="mk-btns"><button data-act="mk-mntadd">＋ Halka ekle</button></div></div>';
    s += '<div class="mk-card"><b>İstenen sonuç (isteğe bağlı)</b><div class="mk-grid">' + fld('En az', num('tol.alt', G.alt, 0.01), 'mm') + fld('En çok', num('tol.ust', G.ust, 0.01), 'mm') + '</div><div class="mk-n">Örneğin eksenel boşluk 0,2–2 mm olsun. Boş (0–0) bırakırsan yalnız aralık hesaplanır.</div></div>';
    const r = tolHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    { const o = toleransOlayi(r, r.g); if (o) muhendislikOlayi(o.tur, o.veri); }   // Motion Link: tolerans zinciri taşıyor
    s += `<div class="mk-card"><b>Sonuç</b> ${G.ust > G.alt ? (r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>') : ''}` + tolSvg(r);
    s += `<div class="mk-s">Nominal <b>${tr(r.nom, 3)} mm</b> · en kötü durum <b>${tr(r.wcMin, 3)} … ${tr(r.wcMax, 3)} mm</b> · gerçekçi (±3σ) <b>${tr(r.rssMin, 3)} … ${tr(r.rssMax, 3)} mm</b></div>`;
    s += '<div class="mk-tbl"><table><tr><th>Halka</th><th>±</th><th>Katkı</th></tr>' + r.H.map((h) => `<tr><td>${esc(h.ad)}</td><td>${tr(h.T, 3)}</td><td>%${tr(h.pay * 100, 0)}</td></tr>`).join('') + '</table></div>';
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mntpdf">📄 Rapor (PDF)</button></div><div class="mk-n">En kötü durum: bütün parçalar aynı anda sınırda. Gerçekçi: her toleransın üretimde ortalanmış normal dağıldığı varsayımıyla (RSS).</div></div>';
    return s;
  }

  /* ---------------- Makine elemanları: sıcakta geçme ---------------- */
  function gecmeSvg(r) {
    const S = [{ ad: '20 °C (çizim)', min: r.c0.min, max: r.c0.max }, ...r.durumlar], rowH = 22, W = 340, L = 100, n = S.length;
    let lo = Math.min(0, ...S.map((q) => q.min)), hi = Math.max(0, ...S.map((q) => q.max)); const pad = (hi - lo) * 0.08 || 5; lo -= pad; hi += pad;
    const X = (v) => L + (v - lo) / (hi - lo) * (W - L - 6), H = n * rowH + 22;
    let s = `<rect x="${X(lo).toFixed(1)}" y="0" width="${(X(0) - X(lo)).toFixed(1)}" height="${n * rowH}" fill="#ef4444" fill-opacity="0.08"/><rect x="${X(0).toFixed(1)}" y="0" width="${(X(hi) - X(0)).toFixed(1)}" height="${n * rowH}" fill="#22c55e" fill-opacity="0.08"/>`;
    S.forEach((q, i) => {
      const y = i * rowH + rowH / 2, renk = q.max <= 0 ? '#f87171' : q.min >= 0 ? '#4ade80' : '#fbbf24';
      s += `<text x="${L - 4}" y="${y + 3}" fill="#cbd5e1" font-size="8" text-anchor="end">${esc(metinDil(String(q.ad)).slice(0, 20))}</text><rect x="${X(q.min).toFixed(1)}" y="${y - 5}" width="${Math.max(1.5, X(q.max) - X(q.min)).toFixed(1)}" height="10" rx="2" fill="${renk}"/>`;
    });
    s += `<line x1="${X(0).toFixed(1)}" y1="0" x2="${X(0).toFixed(1)}" y2="${n * rowH + 2}" stroke="#e2e8f0" stroke-width="1"/><text x="${X(0).toFixed(1)}" y="${n * rowH + 12}" fill="#e2e8f0" font-size="8" text-anchor="middle">0</text>`
      + `<text x="${(X(lo) + 2).toFixed(1)}" y="${n * rowH + 20}" fill="#fca5a5" font-size="8">← sıkılık</text><text x="${(X(hi) - 2).toFixed(1)}" y="${n * rowH + 20}" fill="#86efac" font-size="8" text-anchor="end">boşluk →</text>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:380px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Her çubuk bir durumda olabilecek en gevşek ile en sıkı parça arasıdır (µm). Yeşil: hep boşluk, kırmızı: hep sıkı, sarı: ikisi de olabilir.</div>`;
  }
  function gecmeHtml(G) {
    let s = '<div class="mk-card"><b>🌡 Sıcakta geçme</b> — Delik ile mil 20 °C\'de çizilir; makine çalışırken ısınır. Farklı malzemeler farklı genleşir: boşluklu geçme sıkışabilir, sıkı geçme gevşeyebilir.<div class="mk-n">Geçmeyi ve iki parçanın malzemesini seç, sonra makinenin karşılaşacağı sıcaklıkları yaz (delik ve mil ayrı ayrı).</div><div class="mk-btns"><button data-act="mk-mngornek">📋 Şablon: Alüminyum kasnak, çelik mil</button></div></div>';
    s += '<div class="mk-card"><b>Geçme</b><div class="mk-grid">' + fld('Bağlantı adı', `<input type="text" data-mkm="gecme.ad" value="${esc(G.ad)}">`) + fld('Nominal çap', num('gecme.D', G.D, 0.1), 'mm')
      + fld('Delik toleransı', sel('gecme.delik', G.delik, DELIK_SEC)) + (G.delik === 'elle' ? fld('Delik üst sapma', num('gecme.ES', G.ES, 0.5), 'µm') + fld('Delik alt sapma', num('gecme.EI', G.EI, 0.5), 'µm') : '')
      + fld('Mil toleransı', sel('gecme.mil', G.mil, MIL_SEC)) + (G.mil === 'elle' ? fld('Mil üst sapma', num('gecme.es', G.es, 0.5), 'µm') + fld('Mil alt sapma', num('gecme.ei', G.ei, 0.5), 'µm') : '')
      + fld('Delikli parça (göbek) malzemesi', sel('gecme.mDelik', G.mDelik, GECME_MALZ)) + (G.mDelik === 'ozel' ? fld('Göbek α', num('gecme.aDelik', G.aDelik, 0.1), '×10⁻⁶ 1/°C') : '')
      + fld('Mil malzemesi', sel('gecme.mMil', G.mMil, GECME_MALZ)) + (G.mMil === 'ozel' ? fld('Mil α', num('gecme.aMil', G.aMil, 0.1), '×10⁻⁶ 1/°C') : '') + '</div></div>';
    s += '<div class="mk-card"><b>Çalışma durumları</b>';
    G.durumlar.forEach((d, i) => {
      s += `<div class="mk-card" style="margin:6px 0"><div class="mk-grid">${fld((i + 1) + '. durum', `<input type="text" data-mkm="gecme.d.${i}.ad" value="${esc(d.ad)}">`)}${fld('Delikli parça sıcaklığı', num(`gecme.d.${i}.Td`, d.Td, 1), '°C')}${fld('Mil sıcaklığı', num(`gecme.d.${i}.Tm`, d.Tm, 1), '°C')}</div><div class="mk-btns"><button data-act="mk-mngdel-${i}">🗑 Sil</button></div></div>`;
    });
    s += '<div class="mk-btns"><button data-act="mk-mngadd">＋ Durum ekle</button></div><div class="mk-n">Motor ve rulman milleri çoğu zaman göbekten sıcaktır. Soğuk depo, kış ilk çalıştırma, yıkama gibi durumları da ekle.</div></div>';
    const r = gecmeHesap(G), sp = (v) => { const u = Math.round(v * 1e4) / 10; return (u > 0 ? '+' : '') + String(u).replace('.', ','); };
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}<div class="mk-s">20 °C: <b>${esc(TUR_AD[r.tur0])} geçme</b> · delik ${sp(r.dl.es)} / ${sp(r.dl.ei)} µm · mil ${sp(r.ml.es)} / ${sp(r.ml.ei)} µm</div>` + gecmeSvg(r);
    s += '<div class="mk-tbl"><table><tr><th>Durum</th><th>Değişim</th><th>Geçme</th></tr>' + `<tr><td>20 °C</td><td>—</td><td>${esc(TUR_AD[r.tur0])}</td></tr>` + r.durumlar.map((d) => `<tr><td>${esc(d.ad)}</td><td>${d.delta >= 0 ? '+' : ''}${tr(d.delta, 1)} µm</td><td>${esc(TUR_AD[d.tur])}</td></tr>`).join('') + '</table></div>';
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mngpdf">📄 Rapor (PDF)</button></div><div class="mk-n">Isıl genleşme katsayıları tipik değerlerdir; kesin sonuç için malzemenin üretici verisini kullan.</div></div>';
    return s;
  }

  /* ---------------- Makine elemanları: köşe kaynağı ---------------- */
  function kaynakSvg(r) {
    const g = r.g, W = 300, H = 170, cx = 110, cy = 85, k = 110 / Math.max(g.desen === 'boru' ? g.D : g.d, g.desen === 'dikdortgen' ? g.b : 0, 1);
    const wl = (x1, y1, x2, y2) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#f97316" stroke-width="5" stroke-linecap="round"/>`;
    let s = '', w = 0;
    if (g.desen === 'boru') { const R = g.D * k / 2; s += `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="#64748b" fill-opacity="0.4" stroke="#f97316" stroke-width="5"/>`; w = R; }
    else {
      const d = g.d * k, b = g.desen === 'dikdortgen' ? g.b * k : Math.max(8, Math.min(g.t1 * k, 30)); w = b / 2;
      s += `<rect x="${(cx - b / 2).toFixed(1)}" y="${(cy - d / 2).toFixed(1)}" width="${b.toFixed(1)}" height="${d.toFixed(1)}" fill="#64748b" fill-opacity="0.4" stroke="#94a3b8"/>`;
      s += wl(cx - b / 2 - 3, cy - d / 2, cx - b / 2 - 3, cy + d / 2);
      if (g.desen !== 'tek') s += wl(cx + b / 2 + 3, cy - d / 2, cx + b / 2 + 3, cy + d / 2);
      if (g.desen === 'dikdortgen') s += wl(cx - b / 2, cy - d / 2 - 3, cx + b / 2, cy - d / 2 - 3) + wl(cx - b / 2, cy + d / 2 + 3, cx + b / 2, cy + d / 2 + 3);
    }
    if (g.F > 0) { const fx = Math.min(W - 20, cx + w + 20 + Math.min(130, g.e * k * 0.6)); s += `<line x1="${cx}" y1="${cy}" x2="${fx}" y2="${cy}" stroke="#475569" stroke-dasharray="3 3"/><line x1="${fx}" y1="${cy - 40}" x2="${fx}" y2="${cy + 10}" stroke="#fbbf24" stroke-width="3"/><path d="M${fx} ${cy + 16}l-6 -10h12z" fill="#fbbf24"/><text x="${fx}" y="${cy - 45}" fill="#fbbf24" font-size="10" text-anchor="middle">F ${tr(g.F / 1000, 1)} kN</text><text x="${((cx + fx) / 2).toFixed(1)}" y="${cy + 14}" fill="#94a3b8" font-size="9" text-anchor="middle">e ${tr(g.e, 0)}</text>`; }
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:340px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Turuncu: kaynak dikişleri (kaynaklı yüzeye karşıdan bakış). Sarı: kuvvet ve kaçıklığı.</div>`;
  }
  function kaynakHtml(G) {
    const boru = G.desen === 'boru';
    let s = '<div class="mk-card"><b>🔥 Köşe kaynağı</b> — Konsol, braket, şase bağlantısı: dikiş yükü taşır mı, kaç mm dikiş gerekir?<div class="mk-btns"><button data-act="mk-mnwornek">📋 Şablon: Konsol braket (iki kenar kaynaklı)</button></div></div>';
    s += '<div class="mk-card"><b>Dikiş</b><div class="mk-grid">' + fld('Dikiş deseni', sel('kaynak.desen', G.desen, DESEN))
      + (boru ? fld('Boru / mil çapı', num('kaynak.D', G.D, 1), 'mm') : fld('Dikiş boyu (yük yönünde)', num('kaynak.d', G.d, 1), 'mm') + (G.desen === 'dikdortgen' ? fld('Genişlik', num('kaynak.b', G.b, 1), 'mm') : ''))
      + fld('Boğaz kalınlığı a', num('kaynak.a', G.a, 0.5), 'mm') + fld('Çelik', sel('kaynak.celik', G.celik, Object.keys(CELIK).map((k) => [k, k]))) + fld('Sac kalınlığı 1', num('kaynak.t1', G.t1, 1), 'mm') + fld('Sac kalınlığı 2', num('kaynak.t2', G.t2, 1), 'mm') + '</div>'
      + `<div class="mk-n">Boğaz kalınlığı a, dikiş kesitindeki üçgenin yüksekliğidir; bacak boyu ≈ 1,41·a (a = ${tr(G.a, 1)} → bacak ${tr(G.a * Math.SQRT2, 1)} mm).</div></div>`;
    s += '<div class="mk-card"><b>Yük (çalışma yükü)</b><div class="mk-grid">' + fld('Kesme kuvveti F', num('kaynak.F', G.F, 100), 'N') + fld('Kuvvetin dikişe uzaklığı (kaçıklık)', num('kaynak.e', G.e, 5), 'mm') + fld('Çekme kuvveti (dikişe dik)', num('kaynak.N', G.N, 100), 'N')
      + (boru ? fld('Burulma torku', num('kaynak.T', G.T, 1), 'N·m') : '') + fld('Yük katsayısı', num('kaynak.gF', G.gF, 0.05)) + '</div><div class="mk-n">Yük katsayısı çalışma yükünü tasarım yüküne çevirir (genelde 1,35–1,5).</div></div>';
    const r = kaynakHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + kaynakSvg(r);
    s += bar('Dikişte bileşke gerilme', r.f, r.fv, r.S, 1);
    s += `<div class="mk-s">Dikiş boyu <b>${tr(r.Lw, 0)} mm</b> · kesme <b>${tr(r.tF, 1)}</b> · eğilme <b>${tr(r.sM, 1)}</b>${r.sN ? ` · çekme <b>${tr(r.sN, 1)}</b>` : ''}${r.tT ? ` · burulma <b>${tr(r.tT, 1)}</b>` : ''} MPa · gereken en ince dikiş <b>a ${tr(r.aGer, 1)} mm</b></div>`;
    s += kont(r.kontroller) + '<div class="mk-btns">' + (r.S < 1 ? `<button data-act="mk-mnwa">Dikişi a = ${tr(r.aGer, 1)} mm yap</button>` : '') + '<button data-act="mk-mnwpdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">EN 1993-1-8 basit yöntem, statik yük. Titreşimli yükte yorulma ayrıca değerlendirilmeli.</div></div>';
    return s;
  }

  /* ---------------- Makine elemanları: pnömatik devre ---------------- */
  function pnoHtml(G) {
    let s = '<div class="mk-card"><b>💨 Pnömatik devre</b> — Makinedeki bütün silindirler: toplam hava, valf debisi, hortum çapı ve kompresör büyüklüğü.<div class="mk-btns"><button data-act="mk-mnpornek">📋 Şablon: Poşet makinesi (4 silindir)</button><button data-act="mk-mnphes">＋ Hesaplar\'daki silindiri ekle</button></div></div>';
    s += '<div class="mk-card"><b>Hava hattı</b><div class="mk-grid">' + fld('Çalışma basıncı', num('pno.p', G.p, 0.5), 'bar') + fld('Valfte izin verilen basınç düşümü', num('pno.dp', G.dp, 0.1), 'bar') + fld('Kaçak payı', num('pno.kacak', G.kacak, 1), '%') + fld('Yedek (ileride ekleme)', num('pno.yedek', G.yedek, 5), '%') + fld('Kompresör özgül gücü', num('pno.ozgul', G.ozgul, 0.5), 'kW/(m³/dk)') + '</div><div class="mk-n">Özgül güç katalogda yazar: vidalı kompresörde yaklaşık 6–7, pistonluda 8–10 kW/(m³/dk).</div></div>';
    s += '<div class="mk-card"><b>Silindirler</b>';
    G.silindirler.forEach((c, i) => {
      s += `<div class="mk-card" style="margin:6px 0"><div class="mk-grid">${fld((i + 1) + '. ad', `<input type="text" data-mkm="pno.s.${i}.ad" value="${esc(c.ad)}">`)}${fld('Çap', sel(`pno.s.${i}.D`, c.D, Object.keys(PNO_ROD).map((k) => [k, 'Ø' + k + ' (mil Ø' + PNO_ROD[k] + ')'])))}${fld('Strok', num(`pno.s.${i}.strok`, c.strok, 5), 'mm')}${fld('Çevrim', num(`pno.s.${i}.cevrim`, c.cevrim, 1), '/dk')}${fld('Adet', num(`pno.s.${i}.adet`, c.adet, 1))}${fld('İtme süresi', num(`pno.s.${i}.t`, c.t, 0.05), 's')}${fld('Hortum', sel(`pno.s.${i}.hD`, c.hD, HORTUM.map((h) => [h, 'Ø' + h])))}${fld('Hortum boyu (valf–silindir)', num(`pno.s.${i}.hL`, c.hL, 0.1), 'm')}</div><div class="mk-btns"><button data-act="mk-mnpdel-${i}">🗑 Sil</button></div></div>`;
    });
    s += '<div class="mk-btns"><button data-act="mk-mnpadd">＋ Silindir ekle</button></div></div>';
    const r = pnoHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}`;
    s += `<div class="mk-s" style="font-size:1.1em">Kompresör en az <b>${tr(r.Qk, 0)} NL/dk</b> · motor ≈ <b>${tr(r.P, 1)} kW</b></div><div class="mk-n">Ortalama tüketim ${tr(r.Q, 0)} NL/dk; kaçak %${tr(G.kacak, 0)} ve yedek %${tr(G.yedek, 0)} eklendi.</div>`;
    s += '<div class="mk-tbl"><table><tr><th>Silindir</th><th>NL/dk</th><th>Valf ≥</th><th>Hortum</th></tr>' + r.S.map((c) => `<tr><td>${esc(c.ad)} <i>Ø${c.D}×${c.strok}</i></td><td>${tr(c.q, 0)}</td><td>${tr(c.Qn, 0)} NL/dk</td><td class="${c.vH > 20 ? 'bad' : 'ok'}">Ø${c.hD} · ${tr(c.vH, 0)} m/s</td></tr>`).join('') + '</table></div>';
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mnpelek">→ Valf bobinlerini Elektrik\'e ekle</button><button data-act="mk-mnppdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">Valf debisi katalogdaki anma debisiyle (6 → 5 bar) karşılaştırılır. Yaklaşık ön boyutlandırmadır; üreticinin debi verisiyle doğrula.</div></div>';
    return s;
  }

  /* ---------------- Çekme yayı ---------------- */
  function cyaySvg(r) {
    const W = 340, H = 70, g = r.g, n = Math.max(6, Math.min(22, Math.round(g.Nb))), x0 = 70, x1 = W - 70, yc = 34, rr = 14;
    let p = `M${x0} ${yc - rr}`;
    for (let k = 0; k < n; k++) { const x = x0 + (k + 0.5) * (x1 - x0) / n; p += ` L${x.toFixed(1)} ${yc + rr} L${(x0 + (k + 1) * (x1 - x0) / n).toFixed(1)} ${yc - rr}`; }
    const kanca = (x, yon) => `<path d="M${x} ${yc - rr} A ${rr} ${rr} 0 1 ${yon > 0 ? 1 : 0} ${x} ${yc + rr}" fill="none" stroke="#fbbf24" stroke-width="2.5" transform="translate(${yon * rr} 0)"/>`;
    const s = `<path d="${p}" fill="none" stroke="#fbbf24" stroke-width="2.5"/>${kanca(x0 - rr, -1)}${kanca(x1 + rr, 1)}<text x="${W / 2}" y="${H - 2}" fill="#94a3b8" font-size="9" text-anchor="middle">L0 ${tr(r.L0, 1)} mm · montaj ${tr(g.L1, 1)} → en uzun ${tr(g.L2, 1)} mm</text>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:380px;display:block;margin:auto">${s}</svg></div>`;
  }
  function cyayHtml(Y) {
    const mats = [['dh', 'Patentli yay teli (EN 10270-1 DH)'], ['ns', 'Paslanmaz yay teli 1.4310 (NS)'], ['ozel', 'Elle gir']];
    let s = '<div class="mk-card"><b>〰 Çekme yayı</b> — Kancalı helisel çekme yayı: yay sabiti, ön gerilme, kuvvetler, gövde ve kanca gerilmeleri, yorulma.<div class="mk-n">Boylar kancanın içinden içine ölçülür. Serbest boy tel ve sarımdan hesaplanır; montaj boyu en az serbest boy kadar olmalı.</div><div class="mk-btns"><button data-act="mk-mcyornek">📋 Şablon: Gerdirme kolu yayı</button></div></div>';
    s += '<div class="mk-card"><b>Yay</b><div class="mk-grid">' + fld('Tel çapı', num('cyay.d', Y.d, 0.1), 'mm') + fld('Ortalama sarım çapı', num('cyay.D', Y.D, 0.5), 'mm') + fld('Gövde sarım sayısı', num('cyay.Nb', Y.Nb, 1), 'adet') + fld('Malzeme', sel('cyay.mat', Y.mat, mats))
      + fld('Ön gerilme (0 = aralığın ortası)', num('cyay.Fi', Y.Fi, 0.5), 'N') + fld('Kanca dönüş yarıçapı (0 = 2·d)', num('cyay.r2', Y.r2, 0.5), 'mm') + '</div>';
    if (Y.mat === 'ozel') s += '<div class="mk-grid">' + fld('Çekme dayanımı R_m', num('cyay.Rm', Y.Rm, 10), 'MPa') + fld('Kayma modülü G', num('cyay.G', Y.G, 500), 'MPa') + fld('Elastisite modülü E', num('cyay.E', Y.E, 1000), 'MPa') + '</div>';
    s += '</div><div class="mk-card"><b>Çalışma</b><div class="mk-grid">' + fld('Montaj boyu', num('cyay.L1', Y.L1, 0.5), 'mm') + fld('En uzun çalışma boyu', num('cyay.L2', Y.L2, 0.5), 'mm')
      + fld('Yük şekli', sel('cyay.dinamik', Y.dinamik, [['evet', 'Sürekli ileri–geri (yorulma)'], ['hayir', 'Statik / az tekrarlı']])) + (Y.dinamik === 'evet' ? fld('Tel yüzeyi', sel('cyay.bilye', Y.bilye, [['hayir', 'Bilyesiz'], ['evet', 'Bilyeli dövülmüş (shot peened)']])) : '') + '</div></div>';
    const r = cyayHesap(Y);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + cyaySvg(r);
    s += `<div class="mk-s" style="font-size:1.1em">Yay sabiti <b>${tr(r.R, 3)} N/mm</b> · serbest boy <b>${tr(r.L0, 1)} mm</b> · ön gerilme <b>${tr(r.Fi, 1)} N</b></div>`;
    s += `<div class="mk-s">Montajda <b>${tr(r.F1, 1)} N</b> · en uzunda <b>${tr(r.F2, 1)} N</b> · gövde ${tr(r.tau2, 0)} / ${tr(r.izG, 0)} MPa · kanca A ${tr(r.sA2, 0)} / ${tr(r.izA, 0)} MPa · kanca B ${tr(r.tB2, 0)} / ${tr(r.izB, 0)} MPa${r.nf != null ? ` · yorulma güvenliği gövde <b>${tr(r.nf, 2)}</b>, kanca B <b>${tr(r.nfB, 2)}</b>` : ''}</div>`;
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mcypdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">Shigley yöntemi. R_m tel çapına göre yaklaşık en düşük değerdir, tel sertifikasından doğrula. Ön boyutlandırmadır; seri üretimden önce yay üreticisinin onayı gerekir.</div></div>';
    return s;
  }
  /* ---------------- Bant konveyör ---------------- */
  function konvSvg(r) {
    const g = r.g, W = 340, Hh = 120, R = 12, x1 = 30, x2 = W - 30, aci = Math.max(-20, Math.min(20, r.aci)) * Math.PI / 180, y1 = 80, y2 = y1 - Math.tan(aci) * (x2 - x1);
    const nU = Math.max(2, Math.min(8, Math.round(g.L * 1.6)));
    let s = `<circle cx="${x1}" cy="${y1}" r="${R}" fill="#334155" stroke="#94a3b8"/><circle cx="${x2}" cy="${y2.toFixed(1)}" r="${R}" fill="#a855f7" fill-opacity="0.4" stroke="#c4b5fd"/>`;
    s += `<line x1="${x1}" y1="${y1 - R}" x2="${x2}" y2="${(y2 - R).toFixed(1)}" stroke="#fbbf24" stroke-width="3"/><line x1="${x1}" y1="${y1 + R}" x2="${x2}" y2="${(y2 + R).toFixed(1)}" stroke="#fbbf24" stroke-width="2" stroke-opacity="0.6"/>`;
    for (let k = 0; k < nU; k++) { const t = (k + 0.5) / nU, x = x1 + t * (x2 - x1), y = y1 - R + t * (y2 - y1); s += `<rect x="${(x - 9).toFixed(1)}" y="${(y - 16).toFixed(1)}" width="18" height="15" fill="${g.Lb && t > 1 - g.Lb / g.L ? '#075985' : '#38bdf8'}" fill-opacity="0.8" stroke="#7dd3fc" transform="rotate(${(-aci * 180 / Math.PI).toFixed(1)} ${x.toFixed(1)} ${(y - 8).toFixed(1)})"/>`; }
    s += `<path d="M${(x1 + x2) / 2 - 20} ${(y1 + y2) / 2 + 30}h40l-6 -4m6 4l-6 4" stroke="#86efac" fill="none" stroke-width="2"/><text x="${x2}" y="${(y2 + R + 14).toFixed(1)}" fill="#c4b5fd" font-size="9" text-anchor="middle">tahrik</text>`;
    return `<div class="mk-tbl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" style="width:100%;max-width:380px;display:block;margin:auto">${s}</svg></div><div class="mk-n">Mor: tahrik tamburu · sarı: bant · mavi: ürün${g.Lb ? ' (koyu: biriken)' : ''}.</div>`;
  }
  function konvHtml(G) {
    let s = '<div class="mk-card"><b>🛤 Bant konveyör</b> — Paket / ürün taşıyan hafif konveyör: motor gücü, redüktör oranı, bant gerilmesi, tambur.<div class="mk-btns"><button data-act="mk-mnvornek">📋 Şablon: Ambalaj çıkış konveyörü</button></div></div>';
    s += '<div class="mk-card"><b>Konveyör</b><div class="mk-grid">' + fld('Boy (tambur merkezleri)', num('konv.L', G.L, 0.1), 'm') + fld('Yükseklik farkı (çıkış − giriş)', num('konv.H', G.H, 0.05), 'm') + fld('Bant hızı', num('konv.v', G.v, 0.05), 'm/s')
      + fld('Ürün yükü (metre başına)', num('konv.qu', G.qu, 0.5), 'kg/m') + fld('Bant kütlesi (metre başına)', num('konv.qb', G.qb, 0.1), 'kg/m') + fld('Taşıyan kol', sel('konv.mut', G.mut, TABLA))
      + fld('Biriken ürün boyu (ürün durur, bant kayar)', num('konv.Lb', G.Lb, 0.1), 'm') + fld('Ürün–bant sürtünmesi', num('konv.muu', G.muu, 0.05)) + '</div><div class="mk-n">Ürün yükü: bir metredeki paketlerin toplam kütlesi (ör. 30 cm arayla 3 kg paket → 10 kg/m).</div></div>';
    s += '<div class="mk-card"><b>Bant ve tahrik</b><div class="mk-grid">' + fld('Bant genişliği', num('konv.b', G.b, 10), 'mm') + fld('Bantın izin verilen çekmesi (katalog)', num('konv.kN', G.kN, 0.5), 'N/mm') + fld('Tahrik tamburu çapı', num('konv.D', G.D, 5), 'mm')
      + fld('Bant–tambur sürtünmesi', num('konv.muT', G.muT, 0.05)) + fld('Sarım açısı', num('konv.phi', G.phi, 5), '°') + fld('Motor devri', num('konv.nm', G.nm, 10), 'd/dk') + fld('Redüktör + tahrik verimi', num('konv.eta', G.eta, 0.01))
      + fld('Kalkış süresi', num('konv.tk', G.tk, 0.1), 's') + fld('Tambur + rulo kütlesi', num('konv.mT', G.mT, 0.5), 'kg') + fld('Servis katsayısı', num('konv.KA', G.KA, 0.05)) + '</div></div>';
    const r = konvHesap(G);
    if (r.hata) return s + `<div class="mk-card"><div class="mk-c hata">✗ ${esc(r.hata)}</div></div>`;
    s += `<div class="mk-card"><b>Sonuç</b> ${r.uygun ? '<span class="mk-c ok">✓ Uygun</span>' : '<span class="mk-c hata">✗ Düzeltilmeli</span>'}` + konvSvg(r);
    s += `<div class="mk-s" style="font-size:1.1em">Motor en az <b>${tr(r.Pmot, 0)} W</b> · redüktör oranı ≈ <b>${tr(r.i, 1)}</b> · tambur <b>${tr(r.n, 1)} d/dk</b></div>`;
    s += `<div class="mk-s">Çevre kuvveti <b>${tr(r.Te, 0)} N</b> (kalkışta ${tr(r.Tk, 0)}) · tambur torku <b>${tr(r.M, 2)} N·m</b> · bant <b>${tr(r.kBant, 2)} N/mm</b> · gevşek kol en az <b>${tr(r.T2, 0)} N</b> · tambur miline <b>${tr(r.Fw, 0)} N</b></div>`;
    s += bar('Bant çekmesi', r.kBant, r.g.kN, r.g.kN / Math.max(r.kBant, 1e-9), 1, 'N/mm', 2);
    s += kont(r.kontroller) + '<div class="mk-btns"><button data-act="mk-mnvmil">→ Tambur milini hesapla (yük, tork)</button><button data-act="mk-mnvpdf">📄 Hesap raporu (PDF)</button></div><div class="mk-n">Bant dayanımı, sürtünme katsayıları ve en küçük tambur çapı bant üreticisinin kataloğundan alınmalı.</div></div>';
    return s;
  }
  function raporPdf(lines) {
    const doc = pdfDoc(), T = h.pdfText; let p = doc.page(210, 297), y = 283;
    for (const raw of lines) { const s = T(raw), size = /^[A-ZÇĞİÖŞÜ ()—–-]+$/.test(s.trim()) && s.trim() ? 10 : 8.5; for (let k = 0; k < Math.max(1, s.length); k += 120) { if (y < 16) { p = doc.page(210, 297); y = 283; } p.text(14, y, size, (k ? '     ' : '') + s.slice(k, k + 120)); y -= size * 0.5; } }
    return new Blob([doc.build()], { type: 'application/pdf' });
  }

  function html() {
    const M = Q();
    const tb = (k, t) => `<button data-act="mk-mtur-${k}" class="${M.tur === k ? 'on' : ''}">${t}</button>`;
    let s = `<div class="mk-tabs">${tb('malta', '✚ Malta haçı')}${tb('krank', '⟳ Krank–biyel')}${tb('dort', '⧖ Dört çubuk')}${tb('disli', '⚙ Dişli')}${tb('yay', '🌀 Basma yayı')}${tb('cyay', '〰 Çekme yayı')}${tb('konv', '🛤 Konveyör')}</div><div class="mk-n">Makine elemanları:</div><div class="mk-tabs">${tb('kasnak', '➰ Kayış–kasnak')}${tb('kama', '🔑 Kama')}${tb('civata', '🔩 Cıvata')}${tb('tol', '📏 Tolerans zinciri')}${tb('gecme', '🌡 Sıcakta geçme')}${tb('kaynak', '🔥 Kaynak')}${tb('pno', '💨 Pnömatik devre')}</div>`;
    const H = { krank: () => krankHtml(M.krank), dort: () => dortHtml(M.dort), disli: () => disliHtml(M.disli), yay: () => yayHtml(M.yay), kasnak: () => kasnakHtml(M.kasnak), kama: () => kamaHtml(M.kama), civata: () => civataHtml(M.civata), tol: () => tolHtml(M.tol), gecme: () => gecmeHtml(M.gecme), kaynak: () => kaynakHtml(M.kaynak), pno: () => pnoHtml(M.pno), konv: () => konvHtml(M.konv), cyay: () => cyayHtml(M.cyay) };
    return s + (H[M.tur] ? H[M.tur]() : maltaHtml(M.malta));
  }
  function input(el) {
    const M = Q(), k = el.dataset.mkm, v = Number(String(el.value).replace(',', '.'));
    if (k === 'aci') { aci = Number.isFinite(v) ? v : 0; api.render(); return; }
    if (k === 'hedef') { hedefStrok = el.value; return; }
    if (k === 'hedefPsi') { hedefPsi = el.value; return; }
    if (k === 'hedefR') { hedefR = el.value; return; }
    if (k === 'gucKW') { if (v > 0 && M.disli.n1 > 0) { M.disli.T1 = Math.round(v * 60000 / (2 * PI * M.disli.n1) * 100) / 100; h.changed(); } return; }
    let mt;
    if ((mt = /^pno\.s\.(\d+)\.(ad|D|strok|cevrim|adet|t|hD|hL)$/.exec(k))) {
      const c = M.pno.silindirler[+mt[1]]; if (!c) return;
      if (mt[2] === 'ad') c.ad = el.value; else if (Number.isFinite(v)) c[mt[2]] = v;
      M.pno = pnoSanitize(M.pno); h.changed(); return;
    }
    if ((mt = /^tol\.h\.(\d+)\.(ad|N|u|l|sinif)$/.exec(k))) {
      const hh = M.tol.halkalar[+mt[1]]; if (!hh) return;
      if (mt[2] === 'ad' || mt[2] === 'sinif') hh[mt[2]] = el.value; else if (Number.isFinite(v)) hh[mt[2]] = v;
      M.tol = tolSanitize(M.tol); h.changed(); return;
    }
    if ((mt = /^gecme\.d\.(\d+)\.(ad|Td|Tm)$/.exec(k))) {
      const d = M.gecme.durumlar[+mt[1]]; if (!d) return;
      if (mt[2] === 'ad') d.ad = el.value; else if (Number.isFinite(v)) d[mt[2]] = v;
      M.gecme = gecmeSanitize(M.gecme); h.changed(); return;
    }
    const [grp, f] = k.split('.');
    if (!M[grp] || !(f in M[grp])) return;
    if (typeof M[grp][f] === 'string') M[grp][f] = el.value; else if (Number.isFinite(v)) M[grp][f] = v;
    Object.assign(M, mekSanitize(M));
    h.changed();
  }
  function act(a) {
    let m;
    const M = Q(), ad = (x) => (api.name() || 'proje') + x;
    if ((m = /^mk-mtur-(malta|krank|dort|disli|yay|kasnak|kama|civata|tol|kaynak|pno|konv|cyay|gecme)$/.exec(a))) { M.tur = m[1]; aci = 30; h.changed(); return true; }
    if (a === 'mk-mornek') { M.malta = MALTA_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mkornek') { M.krank = KRANK_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mstrok') {
      const H = Number(String(hedefStrok).replace(',', '.')), R = stroktanR(H, M.krank.l, M.krank.e);
      if (R == null) { api.toast('Bu biyel boyu ve kaçıklıkla bu strok olmaz: biyeli uzat'); return true; }
      M.krank.r = Math.round(R * 1000) / 1000; h.changed(); api.toast('Krank yarıçapı ' + tr(M.krank.r, 3) + ' mm'); return true;
    }
    if (a === 'mk-mcyornek') { M.cyay = CYAY_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mcypdf') { const r = cyayHesap(M.cyay); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(cyayRapor(r, api.name() || '')), ad('_cekme_yayi.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mnvornek') { M.konv = KONV_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mnvpdf') { const r = konvHesap(M.konv); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(konvRapor(r, api.name() || '')), ad('_konveyor.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mnpornek') { M.pno = PNO_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mnpadd') { M.pno.silindirler.push(silYeni({ ad: (M.pno.silindirler.length + 1) + '. silindir' })); h.changed(); return true; }
    if ((m = /^mk-mnpdel-(\d+)$/.exec(a))) { M.pno.silindirler.splice(+m[1], 1); h.changed(); return true; }
    if (a === 'mk-mnphes') {
      const c = h.getP().calc && h.getP().calc.pnomatik; if (!c) { api.toast('Hesaplar sekmesinde silindir yok'); return true; }
      M.pno.silindirler.push(silYeni({ ad: 'Hesaplar: Ø' + c.D, D: c.D, strok: c.strok, cevrim: c.cevrim })); if (c.p > 0) M.pno.p = c.p;
      M.pno = pnoSanitize(M.pno); h.changed(); api.toast('Silindir eklendi; itme süresini ve hortumu gir'); return true;
    }
    if (a === 'mk-mnpelek') {
      const P = h.getP(), r = pnoHesap(M.pno); if (r.hata) { api.toast(r.hata); return true; }
      if (!P.elek || !Array.isArray(P.elek.yukler)) P.elek = elekSanitize(P.elek);
      const o = yukAktar(P.elek, valflerdenYukler(r), yukEkle); h.changed();
      api.toast(`${o.eklenen} valf bobini Elektrik sekmesine eklendi${o.guncellenen ? ', ' + o.guncellenen + ' zaten vardı' : ''}; bobin gücünü katalogdan gir`); return true;
    }
    if (a === 'mk-mnppdf') { const r = pnoHesap(M.pno); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(pnoRapor(r, api.name() || '')), ad('_pnomatik_devre.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mnwornek') { M.kaynak = KAYNAK_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mnwa') { const r = kaynakHesap(M.kaynak); if (!r.hata) { M.kaynak.a = r.aGer; h.changed(); api.toast('Dikiş a = ' + tr(r.aGer, 1) + ' mm'); } return true; }
    if (a === 'mk-mnwpdf') { const r = kaynakHesap(M.kaynak); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(kaynakRapor(r, api.name() || '')), ad('_kaynak.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mngornek') { M.gecme = GECME_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mngadd') { if (M.gecme.durumlar.length >= 6) { api.toast('En çok 6 durum'); return true; } M.gecme.durumlar.push(durumEkle({ ad: (M.gecme.durumlar.length + 1) + '. durum', Td: 40, Tm: 40 })); h.changed(); return true; }
    if ((m = /^mk-mngdel-(\d+)$/.exec(a))) { if (M.gecme.durumlar.length > 1) { M.gecme.durumlar.splice(+m[1], 1); h.changed(); } else api.toast('En az bir çalışma durumu kalmalı'); return true; }
    if (a === 'mk-mngpdf') { const r = gecmeHesap(M.gecme); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(gecmeRapor(r, api.name() || '')), ad('_sicakta_gecme.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mntornek') { M.tol = TOL_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mntadd') { M.tol.halkalar.push(halkaYeni({ ad: (M.tol.halkalar.length + 1) + '. halka' })); h.changed(); return true; }
    if ((m = /^mk-mntdel-(\d+)$/.exec(a))) { M.tol.halkalar.splice(+m[1], 1); h.changed(); return true; }
    if ((m = /^mk-mntyon-(\d+)$/.exec(a))) { const hh = M.tol.halkalar[+m[1]]; if (hh) { hh.s = -hh.s; h.changed(); } return true; }
    if (a === 'mk-mntpdf') { const r = tolHesap(M.tol); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(tolRapor(r, api.name() || '')), ad('_tolerans_zinciri.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mnkmil' || a === 'mk-mgmil' || a === 'mk-mnvmil') {
      const P = h.getP(), y = a === 'mk-mnkmil' ? kasnaktanMile(kasnakHesap(M.kasnak)) : a === 'mk-mnvmil' ? konveyordenMile(konvHesap(M.konv)) : dislidenMile(disliHesap(M.disli));
      if (!y || !P.calc || !P.calc.mil) { api.toast('Önce hesabı düzelt'); return true; }
      uygula(P.calc.mil, y.mil); uygula(P.calc.rulman, y.rulman);
      P.calc.mil._kaynak = `Kuvvet (${tr(y.mil.F, 0)} N) ve tork (${tr(y.mil.T, 2)} N·m) ${y.kaynak.toLocaleLowerCase('tr')} hesabından aktarıldı; rulman devri ${tr(y.rulman.n, 0)} d/dk. Yatak aralığını ve ${y.kaynak === 'Dişli' ? 'dişlinin' : y.kaynak === 'Konveyör' ? 'tamburun' : 'kasnağın'} mil üzerindeki yerini kendin gir.`;
      P.calc.kart = 'mil'; if (h.toHesap) h.toHesap(); h.changed(); api.toast('Mil hesabına aktarıldı'); return true;
    }
    if (a === 'mk-mnkornek') { M.kasnak = KASNAK_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mnaornek') { M.kama = KAMA_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mncornek') { M.civata = CIVATA_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mnaboy') { const r = kamaHesap(M.kama); if (!r.hata) { M.kama.L = Math.ceil(r.Lmin); h.changed(); api.toast('Kama ' + M.kama.L + ' mm'); } return true; }
    if (a === 'mk-mncboy') { const r = civataHesap(M.civata); if (r.oner) { M.civata.boyut = r.oner; h.changed(); api.toast(r.oner + ' · sıkma torku ' + tr(civataHesap(M.civata).MA, 1) + ' N·m'); } return true; }
    if (/^mk-mn[kac]pdf$/.test(a)) {
      const [hs, rp, son] = a === 'mk-mnkpdf' ? [kasnakHesap(M.kasnak), kasnakRapor, '_kayis_kasnak.pdf'] : a === 'mk-mnapdf' ? [kamaHesap(M.kama), kamaRapor, '_kama.pdf'] : [civataHesap(M.civata), civataRapor, '_civata.pdf'];
      if (hs.hata) { api.toast(hs.hata); return true; }
      api.saveBlob(raporPdf(rp(hs, api.name() || '')), ad(son)); api.toast('İndirildi'); return true;
    }
    if (a === 'mk-myornek') { M.yay = YAY_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mydn') {
      const Rh = Number(String(hedefR).replace(',', '.')), Y = M.yay, G = Y.mat === 'ozel' ? Y.G : YAY_MAT[Y.mat].G;
      if (!(Rh > 0 && Y.d > 0 && Y.D > Y.d)) { api.toast('Yay sabitini, tel ve sarım çapını gir'); return true; }
      const n = Math.max(2, Math.round(sarimdanR(G, Y.d, Y.D, Rh) * 2) / 2); Y.n = n; Y.nt = n + 2; h.changed();
      api.toast(tr(n, 1) + ' aktif sarım · yay sabiti ' + tr(G * Y.d ** 4 / (8 * Y.D ** 3 * n), 2) + ' N/mm'); return true;
    }
    if (a === 'mk-mypdf') { const r = yayHesap(M.yay); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(yayRapor(r, api.name() || '')), ad('_yay.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mgornek') { M.disli = DISLI_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mgmod') { const r = disliHesap(M.disli); if (r.mOner != null) { M.disli.m = r.mOner; h.changed(); api.toast('Modül ' + tr(r.mOner, 2)); } else api.toast('Standart modüllerle yetmiyor: genişliği ya da malzemeyi değiştir'); return true; }
    if (a === 'mk-mgpdf') { const r = disliHesap(M.disli); if (r.hata) { api.toast(r.hata); return true; } api.saveBlob(raporPdf(disliRapor(r, api.name() || '')), ad('_disli.pdf')); api.toast('İndirildi'); return true; }
    if (a === 'mk-mdornek') { M.dort = DORT_ORNEK(); h.changed(); api.toast('Şablon yüklendi (temsilî değerler)'); return true; }
    if (a === 'mk-mdtasar') {
      const t = salinimdanTasarla(Number(String(hedefPsi).replace(',', '.')), M.dort.c, M.dort.d);
      if (!t) { api.toast('Salınım 0° ile 180° arasında, sabit ölçü de sarkaçtan uzun olmalı'); return true; }
      M.dort.a = Math.round(t.a * 1000) / 1000; M.dort.b = Math.round(t.b * 1000) / 1000; h.changed(); api.toast('Krank ' + tr(M.dort.a, 2) + ' mm · biyel ' + tr(M.dort.b, 2) + ' mm'); return true;
    }
    if (/^mk-md(pdf|csv|dxf)$/.test(a)) {
      const r = dortHesap(M.dort); if (r.hata) { api.toast(r.hata); return true; }
      if (a === 'mk-mdpdf') api.saveBlob(raporPdf(dortRapor(r, api.name() || '')), ad('_dort_cubuk.pdf'));
      else if (a === 'mk-mdcsv') api.saveBlob(new Blob([csvDil(dortCSV(r))], { type: 'text/csv;charset=utf-8' }), ad('_dort_cubuk.csv'));
      else api.saveBlob(new Blob([dxfDil(dortDXF(r))], { type: 'application/dxf' }), ad('_dort_cubuk.dxf'));
      api.toast('İndirildi'); return true;
    }
    if (/^mk-m(dxf|pdf|csv)$/.test(a)) {
      const r = maltaHesap(M.malta); if (r.hata) { api.toast(r.hata); return true; }
      if (a === 'mk-mdxf') api.saveBlob(new Blob([dxfDil(maltaDXF(r, api.name() || 'MALTA'))], { type: 'application/dxf' }), ad('_malta.dxf'));
      if (a === 'mk-mpdf') api.saveBlob(maltaPdf(r), ad('_malta.pdf'));
      if (a === 'mk-mcsv') api.saveBlob(new Blob([csvDil(maltaCSV(r))], { type: 'text/csv;charset=utf-8' }), ad('_malta.csv'));
      api.toast('İndirildi'); return true;
    }
    if (/^mk-mk(pdf|csv)$/.test(a)) {
      const r = krankHesap(M.krank); if (r.hata) { api.toast(r.hata); return true; }
      if (a === 'mk-mkpdf') api.saveBlob(raporPdf(krankRapor(r, api.name() || '')), ad('_krank_biyel.pdf'));
      else api.saveBlob(new Blob([csvDil(krankCSV(r))], { type: 'text/csv;charset=utf-8' }), ad('_krank_biyel.csv'));
      api.toast('İndirildi'); return true;
    }
    return false;
  }
  // proje raporu için bölümler (hesabı hatalı olan atlanır)
  function bolumler(ad = '') {
    const M = Q(), L = [
      ['malta', 'Malta haçı', maltaHesap, maltaRapor], ['krank', 'Krank–biyel', krankHesap, krankRapor], ['dort', 'Dört çubuk', dortHesap, dortRapor],
      ['disli', 'Dişli mukavemeti', disliHesap, disliRapor], ['yay', 'Basma yayı', yayHesap, yayRapor], ['kasnak', 'Kayış–kasnak', kasnakHesap, kasnakRapor],
      ['kama', 'Kama', kamaHesap, kamaRapor], ['civata', 'Cıvata', civataHesap, civataRapor], ['tol', 'Tolerans zinciri', tolHesap, tolRapor], ['gecme', 'Sıcakta geçme', gecmeHesap, gecmeRapor],
      ['kaynak', 'Köşe kaynağı', kaynakHesap, kaynakRapor], ['pno', 'Pnömatik devre', pnoHesap, pnoRapor], ['konv', 'Bant konveyör', konvHesap, konvRapor], ['cyay', 'Çekme yayı', cyayHesap, cyayRapor],
    ];
    return L.map(([k, baslik, hes, rap]) => ({ id: 'm-' + k, ad: baslik, satir: () => { try { const r = hes(M[k]); return r.hata ? null : rap(r, ad); } catch (e) { return null; } } }));
  }
  return { html, input, act, bolumler };
}
