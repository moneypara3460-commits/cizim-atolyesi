// Serbest şase çizimi: tam ekran 2B düzenleyici. Parmakla çizgi çekilir; uygulama yamukları düzeltir (yatay / dikey / 45°'ye
// oturtur, ızgaraya ve var olan uçlara / çizgilere yapıştırır). Çizgi profilin orta eksenidir. Hesap sase.js'te.
// openSase({ dg, ck, adim, onDone({ dg, ck }), onCancel() })
import { SASE_HAZIR, saseSanitize } from './sase.js?v=20261204a';

const CSS = `#sase{position:fixed;inset:0;z-index:60;background:#0b1220;color:#e2e8f0;display:flex;flex-direction:column;font:14px system-ui,sans-serif}
#sase .r{display:flex;gap:6px;padding:6px 8px;flex-wrap:wrap;align-items:center}#sase button,#sase select,#sase input{font:inherit;padding:9px 10px;border-radius:9px;border:1px solid #334155;background:#0f172a;color:inherit}
#sase button.on{background:#0284c7;border-color:#0284c7;color:#fff}#sase button.ok{background:#15803d;border-color:#15803d}#sase button.dg{background:#7f1d1d;border-color:#7f1d1d}
#sase .ttl{flex:2;text-align:center;font-weight:800}#sase .cv{position:relative;flex:1;min-height:0;touch-action:none}#sase canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#sase .hint{padding:2px 10px;font-size:13px;color:#94a3b8;min-height:18px}#sase .zoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px}#sase .zoom button{width:44px;padding:8px 0}
#sase .f{display:flex;flex-direction:column;gap:2px;font-size:12px;color:#94a3b8;flex:1;min-width:90px}#sase .f input{font-size:15px;color:#e2e8f0}#sase .bot{border-top:1px solid #1e293b;min-height:52px}`;
let cssDone = false;
const tr = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');

export function openSase(opts = {}) {
  if (!cssDone) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
  const S0 = saseSanitize(opts);
  let dg = S0.dg.map((q) => q.slice()), ck = S0.ck.map((c) => c.slice());
  let adim = [10, 25, 50, 100].includes(opts.adim) ? opts.adim : 50, arac = dg.length ? 'sec' : 'ciz', secim = null, hint = '', gecmis = [], fdSec = null;
  const V = { s: 0.3, ox: 0, oy: 0 };
  const root = document.createElement('div');
  root.id = 'sase';
  root.innerHTML = `<div class="r"><button data-a="iptal" class="dg" style="flex:1">✕ İptal</button><div class="ttl">Şase çiz</div><button data-a="tamam" class="ok" style="flex:1">✓ Profile çevir</button></div>
    <div class="r"><button data-a="t-ciz">✏ Çiz</button><button data-a="t-sec">☝ Seç / taşı</button><button data-a="geri">↶ Geri</button>
    <select data-a="hazir"><option value="">Hazır şekil…</option>${Object.entries(SASE_HAZIR).map(([k, v]) => `<option value="${k}">${v.ad}</option>`).join('')}</select>
    <label class="f" style="flex:0 0 96px"><span>Yapışma</span><select data-a="adim">${[10, 25, 50, 100].map((v) => `<option value="${v}"${v === adim ? ' selected' : ''}>${v} mm</option>`).join('')}</select></label>
    <button data-a="temizle" class="dg">Temizle</button></div>
    <div class="hint" id="sase-hint"></div>
    <div class="cv"><canvas></canvas><div class="zoom"><button data-a="zin">+</button><button data-a="zout">−</button><button data-a="zfit">⌖</button></div></div>
    <div class="r bot" id="sase-alt"></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), wrap = root.querySelector('.cv'), hintEl = root.querySelector('#sase-hint'), alt = root.querySelector('#sase-alt');
  const W2S = (p) => [V.ox + p[0] * V.s, V.oy - p[1] * V.s], S2W = (x, y) => [(x - V.ox) / V.s, (V.oy - y) / V.s];
  const kaydet = () => { gecmis.push(JSON.stringify([dg, ck])); if (gecmis.length > 80) gecmis.shift(); };
  const derece = (i) => ck.filter((c) => c[0] === i || c[1] === i).length;
  function sigdir() {
    const r = wrap.getBoundingClientRect(), w = r.width || 360, h = r.height || 400;
    const xs = dg.map((q) => q[0]), ys = dg.map((q) => q[1]);
    const x0 = xs.length ? Math.min(...xs, -100) : -600, x1 = xs.length ? Math.max(...xs, 100) : 600, y0 = ys.length ? Math.min(...ys, 0) : 0, y1 = ys.length ? Math.max(...ys, 100) : 1000;
    V.s = Math.min((w - 70) / Math.max(x1 - x0, 1), (h - 60) / Math.max(y1 - y0, 1));
    V.ox = w / 2 - (x0 + x1) / 2 * V.s; V.oy = h / 2 + (y0 + y1) / 2 * V.s;
  }
  function yuzey() { const r = wrap.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); return r; }
  let onizleme = null;
  function ciz() {
    const r = yuzey(); g.clearRect(0, 0, r.width, r.height);
    // ızgara
    let st = adim; while (st * V.s < 14) st *= 2;
    const [wx0, wy1] = S2W(0, 0), [wx1, wy0] = S2W(r.width, r.height);
    g.lineWidth = 1;
    for (let x = Math.floor(wx0 / st) * st; x <= wx1; x += st) { const [sx] = W2S([x, 0]); g.strokeStyle = x === 0 ? '#334155' : '#16213a'; g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, r.height); g.stroke(); }
    for (let y = Math.floor(wy0 / st) * st; y <= wy1; y += st) { const [, sy] = W2S([0, y]); g.strokeStyle = y === 0 ? '#475569' : '#16213a'; g.beginPath(); g.moveTo(0, sy); g.lineTo(r.width, sy); g.stroke(); }
    const [, zy] = W2S([0, 0]); g.fillStyle = '#64748b'; g.font = '11px system-ui'; g.fillText('zemin', 4, zy - 4);
    // çubuklar
    ck.forEach((c, k) => {
      const a = W2S(dg[c[0]]), b = W2S(dg[c[1]]), on = secim && secim.tur === 'c' && secim.i === k;
      g.strokeStyle = on ? '#38bdf8' : c[2] ? '#c084fc' : '#fbbf24'; g.lineWidth = on ? 6 : 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      const L = Math.hypot(dg[c[1]][0] - dg[c[0]][0], dg[c[1]][1] - dg[c[0]][1]);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 50) { g.fillStyle = c[2] ? '#e9d5ff' : '#e2e8f0'; g.font = '12px system-ui'; g.fillText(tr(L) + (c[2] && opts.profiller && opts.profiller[c[2]] ? ' · ' + opts.profiller[c[2]] : ''), (a[0] + b[0]) / 2 + 5, (a[1] + b[1]) / 2 - 5); }
    });
    dg.forEach((q, i) => { if (!derece(i)) return; const p = W2S(q), on = secim && secim.tur === 'd' && secim.i === i; g.fillStyle = on ? '#38bdf8' : '#e2e8f0'; g.beginPath(); g.arc(p[0], p[1], on ? 7 : 4.5, 0, Math.PI * 2); g.fill(); });
    if (onizleme) {
      const a = W2S(onizleme.a), b = W2S(onizleme.b);
      g.strokeStyle = '#86efac'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#86efac'; g.font = 'bold 14px system-ui'; g.fillText(tr(Math.hypot(onizleme.b[0] - onizleme.a[0], onizleme.b[1] - onizleme.a[1])) + ' mm' + (onizleme.not ? ' · ' + onizleme.not : ''), b[0] + 8, b[1] - 8);
    }
  }
  // yapışma: var olan uç (ekranda 16 px) > var olan çizgi üstü (10 px, ızgara adımında) > ızgara
  function yapis(w, dahil = true) {
    const P = W2S(w);
    let best = null, bd = 16;
    dg.forEach((q, i) => { if (!derece(i) && dahil) return; const s = W2S(q), d = Math.hypot(s[0] - P[0], s[1] - P[1]); if (d < bd) { bd = d; best = { nok: q.slice(), dugum: i }; } });
    if (best) return best;
    let bc = null, bcd = 10;
    ck.forEach((c, k) => {
      const a = dg[c[0]], b = dg[c[1]], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) return;
      let t = ((w[0] - a[0]) * dx + (w[1] - a[1]) * dy) / L2; const L = Math.sqrt(L2);
      t = Math.round(t * L / adim) * adim / L; if (t <= 1e-6 || t >= 1 - 1e-6) return;
      const q = [a[0] + dx * t, a[1] + dy * t], s = W2S(q), d = Math.hypot(s[0] - P[0], s[1] - P[1]);
      if (d < bcd) { bcd = d; bc = { nok: q, cubuk: k }; }
    });
    if (bc) return bc;
    return { nok: [Math.round(w[0] / adim) * adim, Math.round(w[1] / adim) * adim] };
  }
  // açı kilidi: 45°'nin katlarına 7° içinde ise oturt, boyu adıma yuvarla
  function aciKilit(a, w) {
    const dx = w[0] - a[0], dy = w[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) return { nok: a.slice() };
    const ang = Math.atan2(dy, dx), k = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
    if (Math.abs(ang - k) < 7 * Math.PI / 180) { const Lr = Math.max(adim, Math.round(L / adim) * adim); return { nok: [a[0] + Math.cos(k) * Lr, a[1] + Math.sin(k) * Lr], not: ['yatay', '45°', 'dikey', '45°', 'yatay', '45°', 'dikey', '45°'][((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8] }; }
    return yapis(w);
  }
  const dugumAl = (y) => {   // yapışma sonucundan düğüm numarası (gerekirse çubuğu böler)
    if (y.dugum != null) return y.dugum;
    const v = dg.findIndex((q, i) => derece(i) && Math.hypot(q[0] - y.nok[0], q[1] - y.nok[1]) < 0.5); if (v >= 0) return v;
    dg.push(y.nok.slice()); const n = dg.length - 1;
    if (y.cubuk != null) { const [i, j, k] = ck[y.cubuk], ek = k ? [k] : []; ck.splice(y.cubuk, 1, [i, n, ...ek], [n, j, ...ek]); }
    return n;
  };
  function temizle() {   // bağlantısız düğümleri at, numaraları sıkıştır
    const yeni = [], harita = new Map();
    dg.forEach((q, i) => { if (derece(i)) { harita.set(i, yeni.length); yeni.push(q); } });
    ck = ck.map(([i, j]) => [harita.get(i), harita.get(j)]); dg = yeni;
  }
  function altPanel() {
    let h = '';
    if (secim && secim.tur === 'd' && dg[secim.i]) {
      const q = dg[secim.i];
      h = `<label class="f"><span>X (mm)</span><input type="number" inputmode="decimal" data-g="x" value="${tr(q[0], 1).replace(',', '.')}"></label><label class="f"><span>Y, zeminden (mm)</span><input type="number" inputmode="decimal" data-g="y" value="${tr(q[1], 1).replace(',', '.')}"></label><button data-a="sil" class="dg">🗑 Noktayı sil</button>`;
    } else if (secim && secim.tur === 'c' && ck[secim.i]) {
      const [i, j] = ck[secim.i], L = Math.hypot(dg[j][0] - dg[i][0], dg[j][1] - dg[i][1]);
      const P = opts.profiller || {}, cur = ck[secim.i][2] || '';
      h = `<label class="f"><span>Boy, eksenden (mm)</span><input type="number" inputmode="decimal" data-g="L" value="${tr(L, 1).replace(',', '.')}"></label>`
        + (Object.keys(P).length ? `<label class="f" style="flex:2"><span>Bu çubuğun profili</span><select data-g="pf"><option value="">Ana profil${opts.anaProfil ? ' (' + opts.anaProfil + ')' : ''}</option>${Object.entries(P).map(([k, n]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : '')
        + '<button data-a="sil" class="dg">🗑 Çubuğu sil</button>';
    } else {
      const xs = dg.map((q) => q[0]), ys = dg.map((q) => q[1]);
      h = `<div style="font-size:13px;color:#94a3b8;flex:1">${ck.length} çubuk${dg.length ? ` · eksenler arası ${tr(Math.max(...xs) - Math.min(...xs))} × ${tr(Math.max(...ys) - Math.min(...ys))} mm` : ''}. Çizgi profilin ortasından geçer; dış ölçü profil kadar büyük olur.</div>`;
    }
    alt.innerHTML = h;
  }
  function yenile() {
    root.querySelectorAll('[data-a^="t-"]').forEach((b) => b.classList.toggle('on', b.dataset.a === 't-' + arac));
    hintEl.textContent = hint || (arac === 'ciz' ? 'Parmağını bir noktadan ötekine sürükle: çizgi yatay, dikey ve 45°\'ye kendiliğinden oturur, uçlar birbirine yapışır.' : 'Bir noktaya ya da çizgiye dokun: ölçüsünü yaz ya da sil. Noktayı sürükleyerek taşı; boş yeri sürükleyerek kaydır.');
    altPanel(); ciz();
  }
  // ---- dokunma ----
  let bas = null, hareket = false;
  const nokta = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const isabet = (P) => {
    let best = null, bd = 18;
    dg.forEach((q, i) => { if (!derece(i)) return; const s = W2S(q), d = Math.hypot(s[0] - P[0], s[1] - P[1]); if (d < bd) { bd = d; best = { tur: 'd', i }; } });
    if (best) return best;
    let bc = null, bcd = 14;
    ck.forEach((c, k) => { const a = W2S(dg[c[0]]), b = W2S(dg[c[1]]), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) return; const t = Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + dx * t - P[0], a[1] + dy * t - P[1]); if (d < bcd) { bcd = d; bc = { tur: 'c', i: k }; } });
    return bc;
  };
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); const P = nokta(e), w = S2W(...P); hareket = false;
    if (arac === 'ciz') { const y = yapis(w); bas = { tur: 'ciz', y }; onizleme = { a: y.nok, b: y.nok }; }
    else { const h = isabet(P); bas = { tur: h && h.tur === 'd' ? 'tasi' : 'kaydir', h, P, ox: V.ox, oy: V.oy, ilk: true }; secim = h; }
    yenile();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!bas) return; const P = nokta(e), w = S2W(...P); hareket = true;
    if (bas.tur === 'ciz') { const y = aciKilit(bas.y.nok, w); onizleme = { a: bas.y.nok, b: y.nok, not: y.not || (y.dugum != null ? 'uca yapıştı' : y.cubuk != null ? 'çizgiye yapıştı' : '') }; bas.son = y; ciz(); }
    else if (bas.tur === 'tasi') { if (bas.ilk) { kaydet(); bas.ilk = false; } dg[bas.h.i] = [Math.round(w[0] / adim) * adim, Math.round(w[1] / adim) * adim]; altPanel(); ciz(); }
    else if (Math.hypot(P[0] - bas.P[0], P[1] - bas.P[1]) > 6) { V.ox = bas.ox + P[0] - bas.P[0]; V.oy = bas.oy + P[1] - bas.P[1]; ciz(); }
  });
  const bitir = () => {
    if (bas && bas.tur === 'ciz' && bas.son) {
      const a = bas.y.nok, b = bas.son.nok;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= Math.min(adim, 10)) {
        kaydet();
        const i = dugumAl(bas.y), j = dugumAl(bas.son);
        if (i !== j && !ck.some(([p, q]) => (p === i && q === j) || (p === j && q === i))) ck.push([i, j]);
        hint = '';
      }
    }
    bas = null; onizleme = null; yenile();
  };
  cv.addEventListener('pointerup', bitir); cv.addEventListener('pointercancel', bitir);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const P = nokta(e), w = S2W(...P), k = e.deltaY < 0 ? 1.15 : 1 / 1.15; V.s *= k; V.ox = P[0] - w[0] * V.s; V.oy = P[1] + w[1] * V.s; ciz(); }, { passive: false });
  // ---- düğmeler ve alanlar ----
  const kapat = () => { root.remove(); window.removeEventListener('resize', ciz); };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return;
    const a = b.dataset.a;
    if (a === 'iptal') { kapat(); opts.onCancel && opts.onCancel(); return; }
    if (a === 'tamam') {
      temizle();
      if (!ck.length) { hint = 'En az bir çizgi çiz.'; yenile(); return; }
      kapat(); opts.onDone && opts.onDone({ dg: dg.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), ck, fd: fdSec }); return;
    }
    if (a === 't-ciz' || a === 't-sec') { arac = a.slice(2); secim = null; hint = ''; yenile(); return; }
    if (a === 'geri') { const s = gecmis.pop(); if (s) { [dg, ck] = JSON.parse(s); secim = null; } yenile(); return; }
    if (a === 'temizle') { kaydet(); fdSec = null; dg = []; ck = []; secim = null; arac = 'ciz'; yenile(); return; }
    if (a === 'zin' || a === 'zout') { const r = wrap.getBoundingClientRect(), P = [r.width / 2, r.height / 2], w = S2W(...P), k = a === 'zin' ? 1.3 : 1 / 1.3; V.s *= k; V.ox = P[0] - w[0] * V.s; V.oy = P[1] + w[1] * V.s; ciz(); return; }
    if (a === 'zfit') { sigdir(); ciz(); return; }
    if (a === 'sil' && secim) {
      kaydet();
      if (secim.tur === 'd') ck = ck.filter(([i, j]) => i !== secim.i && j !== secim.i); else ck.splice(secim.i, 1);
      temizle(); secim = null; yenile();
    }
  });
  root.addEventListener('change', (e) => {
    const el = e.target, a = el.dataset.a, gk = el.dataset.g;
    if (a === 'hazir' && el.value) { const H = SASE_HAZIR[el.value]; kaydet(); fdSec = H.fd; dg = H.dg.map((q) => q.slice()); ck = H.ck.map((c) => c.slice()); secim = null; arac = 'sec'; hint = H.ad + ' yüklendi: ölçüleri değiştirmek için çizgiye ya da noktaya dokun.'; el.value = ''; sigdir(); yenile(); return; }
    if (a === 'adim') { adim = Number(el.value) || 50; yenile(); return; }
    if (gk === 'pf' && secim && secim.tur === 'c' && ck[secim.i]) { kaydet(); const c = ck[secim.i].slice(0, 2); if (el.value) c.push(el.value); ck[secim.i] = c; yenile(); return; }
    const v = Number(String(el.value).replace(',', '.'));
    if (!gk || !Number.isFinite(v) || !secim) return;
    kaydet();
    if (secim.tur === 'd') { dg[secim.i][gk === 'x' ? 0 : 1] = v; }
    else if (gk === 'L' && v > 0) {
      const [i, j] = ck[secim.i], dx = dg[j][0] - dg[i][0], dy = dg[j][1] - dg[i][1], L = Math.hypot(dx, dy);
      const tasi = derece(j) <= derece(i) ? j : i, sabit = tasi === j ? i : j, ux = (dg[tasi][0] - dg[sabit][0]) / L, uy = (dg[tasi][1] - dg[sabit][1]) / L;
      dg[tasi] = [dg[sabit][0] + ux * v, dg[sabit][1] + uy * v];
    }
    yenile();
  });
  window.addEventListener('resize', ciz);
  requestAnimationFrame(() => { sigdir(); yenile(); });
  return { kapat, get durum() { return { dg, ck }; } };
}
