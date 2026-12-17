// Tarama penceresinde "🧩 Serbest yüzey" ve "＋ Tarama ekle (hizala)".
// SurfaceCraft (vendor/surfacecraft, işçide): otomatik bölgeleme, ilkel tanıma, düzenli ızgara, kırpma sınırı, iki taramanın
// hizalanması. OCCT (uygulamanın çekirdeği, occt-worker): NURBS (B-spline) yüzey, kırpma, sapma, kalınlık, STEP.
// Sonuçlar yaklaştırma ölçüsüdür (tarama noktaları ↔ yüzey): fiziksel tarama doğruluğu değildir.
import { simplify, measure, transform as agDonustur } from './mesh-tools.js?v=20261118b';
import { sapmaRengi } from './olcum-kontrol.js?v=20261217b';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (v, d = 3) => (v == null || !Number.isFinite(v) ? '—' : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('tr-TR', { maximumFractionDigits: d }));
const sayi = (el) => { const v = Number(String(el?.value ?? '').replace(',', '.')); return el && String(el.value).trim() !== '' && Number.isFinite(v) ? v : null; };
export const BOLGE_MAX = 30000;   // bölgeleme için en çok üçgen (telefonda ~1 dk); üstü sadeleştirilir
const HIZA_MAX = 20000;
const TUR = { plane: 'Düzlem', cylinder: 'Silindir', cone: 'Koni', sphere: 'Küre', torus: 'Simit (torus)' };
const RENK = ['#38bdf8', '#f472b6', '#a3e635', '#fbbf24', '#c084fc', '#34d399', '#fb7185', '#60a5fa', '#facc15', '#2dd4bf', '#f97316', '#a78bfa'];

let isci = null, sira = 0;
const bekleyen = new Map();
export function scCagir(op, args = {}, transfer = []) {
  if (!isci) {
    isci = new Worker(new URL('./serbest-worker.js?v=20261217c', import.meta.url), { type: 'module' });
    isci.onmessage = (e) => { const f = bekleyen.get(e.data.id); if (f) { bekleyen.delete(e.data.id); e.data.ok ? f.res(e.data.res) : f.rej(new Error(e.data.err)); } };
    isci.onerror = (e) => { const err = new Error('SurfaceCraft çekirdeği açılamadı' + (e && e.message ? ': ' + e.message : '')); for (const f of bekleyen.values()) f.rej(err); bekleyen.clear(); try { isci.terminate(); } catch (x) { /* */ } isci = null; };
  }
  return new Promise((res, rej) => { const id = ++sira; bekleyen.set(id, { res, rej }); isci.postMessage({ id, op, args }, transfer); });
}

const CSS = `
#sc canvas.sf-c { width: 100%; height: 260px; background: #020617; border-radius: 8px; touch-action: none; display: block; margin-top: 6px; }
#sc .sf-l { max-height: 220px; overflow: auto; margin-top: 6px; }
#sc .sf-l label { display: flex; gap: 8px; align-items: center; padding: 5px 2px; border-bottom: 1px solid #1f2d47; font-size: 13px; }
#sc .sf-l i { width: 12px; height: 12px; border-radius: 3px; flex: 0 0 auto; }
#sc .sf-g { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
#sc .sf-g label { flex-direction: column; align-items: stretch; gap: 2px; font-size: 12.5px; color: #cbd5e1; }
`;
function stil() { if (!document.getElementById('sf-css')) { const st = document.createElement('style'); st.id = 'sf-css'; st.textContent = CSS; document.head.appendChild(st); } }

// Basit 3B önizleme: üçgenleri derinliğe göre sıralayıp düz renk + ışıkla çizer; sürükleyince döner
function onizleme(cv, katmanlar) {
  const S = { aci: [0.7, -0.45] };
  const hepsi = []; for (const k of katmanlar) for (let i = 0; i < k.V.length; i += 3) hepsi.push(k.V[i], k.V[i + 1], k.V[i + 2]);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < hepsi.length; i += 3) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], hepsi[i + j]); mx[j] = Math.max(mx[j], hepsi[i + j]); }
  const c = mn.map((v, j) => (v + mx[j]) / 2), R = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 || 1;
  function ciz() {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const [ya, pi] = S.aci, cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi), s = (Math.min(W, H) / 2 - 8) / R;
    const pr = (V, i) => { const px = V[i] - c[0], py = V[i + 1] - c[1], pz = V[i + 2] - c[2]; const x1 = cy * px + sy * pz, z1 = -sy * px + cy * pz; return [W / 2 + x1 * s, H / 2 - (cp * py - sp * z1) * s, sp * py + cp * z1]; };
    const list = [];
    for (const k of katmanlar) {
      const { V, F } = k, n = F.length / 3;
      for (let t = 0; t < n; t++) {
        const a = pr(V, F[t * 3] * 3), b = pr(V, F[t * 3 + 1] * 3), d = pr(V, F[t * 3 + 2] * 3);
        const nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        list.push([(a[2] + b[2] + d[2]) / 3, a, b, d, k.renk(t), Math.min(1, 0.35 + 0.65 * Math.abs(nz) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - a[0], d[1] - a[1]) + 1e-9)), k.tel]);
      }
    }
    list.sort((p, q) => p[0] - q[0]);
    for (const [, a, b, d, renk, isik, tel] of list) {
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(d[0], d[1]); x.closePath();
      if (tel) { x.strokeStyle = renk; x.lineWidth = 0.6; x.stroke(); continue; }
      x.globalAlpha = 0.25 + 0.75 * isik; x.fillStyle = renk; x.fill(); x.globalAlpha = 1;
    }
  }
  let son = null;
  cv.onpointerdown = (e) => { son = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!son) return; S.aci[0] += (e.clientX - son[0]) * 0.01; S.aci[1] = Math.max(-1.5, Math.min(1.5, S.aci[1] + (e.clientY - son[1]) * 0.01)); son = [e.clientX, e.clientY]; ciz(); };
  cv.onpointerup = cv.onpointercancel = () => { son = null; };
  ciz();
  return ciz;
}

const ilkelYazi = (b) => {
  if (b.serbest) return 'Serbest yüzey' + (b.aday ? ` <span class="muted">(en yakın ilkel: ${TUR[b.aday.en_iyi?.type] || '?'}, RMS ${nf(b.aday.rms)} mm)</span>` : '');
  const p = b.ilkel || {}, t = TUR[p.type] || p.type;
  if (p.type === 'cylinder') return `${t} Ø${nf(2 * p.radius, 2)} mm`;
  if (p.type === 'sphere') return `${t} Ø${nf(2 * p.radius, 2)} mm`;
  if (p.type === 'cone') return `${t} yarı açı ${nf((p.half_angle * 180) / Math.PI, 2)}°`;
  if (p.type === 'torus') return `${t} R${nf(p.major_radius, 2)} / r${nf(p.minor_radius, 2)} mm`;
  return t;
};

// ---- Serbest yüzey paneli ----
// mesh: { V, F } (tarama penceresindeki hazırlanmış ağ, mm). api: { occt(op,a), saveBlob, toast, addSolid(part, name, ek) }
export function serbestYuzeyPaneli(kok, { mesh, api, dosyaAdi = 'tarama' }) {
  stil();
  const sade = mesh.F.length / 3 > BOLGE_MAX ? simplify(mesh, BOLGE_MAX) : { mesh, cell: 0 };
  const M = sade.mesh, nT = M.F.length / 3;
  const S = { etiket: null, bolgeler: [], secili: new Set(), sonuc: null, mesgul: false };
  kok.innerHTML = `<div class="card">
    <b>🧩 Serbest yüzey (NURBS)</b> <span class="muted">· SurfaceCraft bölgeler, OCCT yüzeyi kurar</span>
    <div class="muted" style="margin-top:4px">Tarama otomatik bölgelere ayrılır (düzlem, silindir, koni, küre, simit ya da serbest yüzey). Seçtiğin bölgelere NURBS yüzey uydurulur, bölge sınırına kırpılır; istersen kalınlık verip taramaya oturan yeni parça yaparsın. İnternetsiz.${sade.cell ? ` <span class="warn">Bölgeleme için ağ ${nT.toLocaleString('tr-TR')} üçgene sadeleştirildi.</span>` : ''}</div>
    <div class="r" style="padding:6px 0 0"><button data-sf="bolgele" class="on grow">🧩 Bölgelere ayır</button></div>
    <div id="sf-bolge"></div>
  </div>`;
  const $ = (s) => kok.querySelector(s);

  async function bolgele() {
    if (S.mesgul) return; S.mesgul = true;
    const b = $('[data-sf="bolgele"]'); b.disabled = true;
    const out = $('#sf-bolge'); out.innerHTML = `<div class="muted" style="margin-top:6px">SurfaceCraft bölgeliyor: ${nT.toLocaleString('tr-TR')} üçgen… (serbest yüzeyli taramada telefonda 1–2 dakika sürebilir)</div>`;
    const t0 = performance.now();
    try {
      const r = await scCagir('bolgele', { V: Float64Array.from(M.V), F: Uint32Array.from(M.F) });
      S.etiket = r.etiket; S.bolgeler = r.bolgeler; S.secili = new Set();
      const atanmamis = r.etiket.filter((e) => e < 0).length;
      out.innerHTML = `<canvas class="sf-c" id="sf-cv"></canvas>
        <div class="muted">${r.bolgeler.length} bölge · ${Math.round((performance.now() - t0) / 100) / 10} sn${atanmamis ? ` · ${atanmamis.toLocaleString('tr-TR')} üçgen hiçbir bölgeye girmedi (gri)` : ''}. NURBS için bölge seç (birden çok seçilebilir; birlikte tek yüzey olur).</div>
        <div class="sf-l" id="sf-liste">${r.bolgeler.map((x, i) => `<label><input type="checkbox" data-sfb="${i}"><i style="background:${RENK[i % RENK.length]}"></i><span><b>${i + 1}</b> · ${ilkelYazi(x)} · ${x.ucgen.toLocaleString('tr-TR')} üçgen${x.serbest ? '' : ` · RMS ${nf(x.rms)} mm`}</span></label>`).join('')}</div>
        <div class="sf-g">
          <label>Yüzey toleransı (mm)<input data-sfk="tol" type="number" inputmode="decimal" min="0.001" step="0.01" value="0.05"></label>
          <label>Kalınlık (mm, 0: yalnız yüzey)<input data-sfk="kal" type="number" inputmode="decimal" min="0" step="0.1" value="0"></label>
          <label>Kalınlık yönü<select data-sfk="yon"><option value="1">Yüzeyin dışına</option><option value="-1">Yüzeyin içine</option></select></label>
          <label>Izgara (düğüm / kenar)<select data-sfk="izg"><option value="60">60 (hızlı)</option><option value="80" selected>80</option><option value="100">100 (ayrıntılı)</option></select></label>
        </div>
        <div class="r" style="padding:6px 0 0"><button data-sf="uydur" class="on grow" disabled>〰 NURBS yüzey uydur</button></div>
        <div id="sf-sonuc" style="margin-top:6px"></div>`;
      ciz();
    } catch (e) {
      out.innerHTML = '<div class="err" style="margin-top:6px">Bölgelenemedi: ' + esc(e.message || e) + '</div>';
    } finally { S.mesgul = false; b.disabled = false; }
  }
  function ciz(ekKatman) {
    const cv = $('#sf-cv'); if (!cv) return;
    const renk = (t) => { const e = S.etiket[t]; if (e < 0) return '#475569'; return S.secili.size && !S.secili.has(e) ? '#334155' : RENK[e % RENK.length]; };
    onizleme(cv, [{ V: M.V, F: M.F, renk }, ...(ekKatman ? [ekKatman] : [])]);
  }
  const seciliUcgen = () => { const out = []; for (let t = 0; t < nT; t++) if (S.secili.has(S.etiket[t])) out.push(t); return Uint32Array.from(out); };

  async function uydur() {
    if (S.mesgul || !S.secili.size) return; S.mesgul = true;
    const b = $('[data-sf="uydur"]'); b.disabled = true;
    const out = $('#sf-sonuc');
    const tol = Math.max(0.001, sayi($('[data-sfk="tol"]')) || 0.05), kal = Math.max(0, sayi($('[data-sfk="kal"]')) || 0), yon = Number($('[data-sfk="yon"]').value), n = Number($('[data-sfk="izg"]').value);
    try {
      out.innerHTML = '<div class="muted">1/2 SurfaceCraft: bölge düzenli ızgaraya örnekleniyor…</div>';
      const bolge = seciliUcgen();
      const g = await scCagir('izgara', { V: Float64Array.from(M.V), F: Uint32Array.from(M.F), bolge, nu: n, nv: n, sinirTol: Math.max(tol, 0.05) });
      out.innerHTML = '<div class="muted">2/2 OCCT: B-spline yüzey, kırpma' + (kal ? ', kalınlık' : '') + ', sapma… (telefonda 5–30 sn)</div>';
      const r = await api.occt('serbest', { izgara: Float64Array.from(g.izgara), nu: g.nu, nv: g.nv, noktalar: Float64Array.from(g.noktalar), n: g.n, orijin: g.orijin, sinir: g.sinir, tol, kalinlik: kal, yon });
      S.sonuc = { ...r, tol, kal, bolgeler: [...S.secili].map((i) => i + 1) };
      const sp = r.sapma, icinde = sp.max <= tol;
      // önizleme: bölge renkleri + yüzey tel kafes (sapma rengi yerine tek renk)
      const yz = r.yuzey, yV = Float64Array.from(yz.positions), yF = Uint32Array.from(yz.index);
      ciz({ V: yV, F: yF, renk: () => '#e2e8f0', tel: true });
      out.innerHTML = `<div class="${icinde ? 'yes' : 'warn'}" style="font-weight:700">${icinde ? '✓ Yüzey tolerans içinde' : '✗ Yüzey toleransı aşıyor'}: en çok ${nf(sp.max)} mm (tolerans ${nf(tol)} mm)</div>
        <div>Tarama noktası → yüzey: RMS <b>${nf(sp.rms)}</b> · %95 ${nf(sp.p95)} · %99 ${nf(sp.p99)} · en çok ${nf(sp.max)} mm · ${sp.n.toLocaleString('tr-TR')} nokta${sp.toplam > sp.n + sp.gecersiz ? ' (' + sp.toplam.toLocaleString('tr-TR') + ' noktadan örneklem)' : ''}${sp.gecersiz ? ` <span class="warn">(${sp.gecersiz} nokta izdüşürülemedi)</span>` : ''}</div>
        <div>NURBS: ${r.kontrol[0]} × ${r.kontrol[1]} kontrol noktası, derece ${r.derece[0]} × ${r.derece[1]} · ${r.kirpildi ? 'bölge sınırına kırpıldı' : '<span class="warn">kırpılamadı: bölgeyi çevreleyen dikdörtgen yaprak</span>'} · alan ${nf(r.alan, 1)} mm²</div>
        ${g.sinir && (g.sinir.yok_sayilan_delik || g.sinir.yok_sayilan_ada) ? `<div class="muted">Sınır: ${g.sinir.yok_sayilan_delik} küçük delik, ${g.sinir.yok_sayilan_ada} kopuk ada yok sayıldı.</div>` : ''}
        ${r.govde ? `<div>Katı: hacim <b>${nf(r.govde.hacim / 1000, 3)} cm³</b>, kalınlık ${nf(kal, 2)} mm · ${r.govde.kontrol.valid ? '<span class="yes">geçerli katı</span>' : '<span class="err">geçersiz katı</span>'}</div>` : ''}
        ${r.kalinlikNot ? `<div class="err">${esc(r.kalinlikNot)}</div>` : ''}
        <div class="muted">Bu sayılar yüzeyin taramaya ne kadar uyduğudur; tarayıcının kendi hatası dahil değildir (fiziksel doğruluk için 📏 Ölçüm kontrolü ve kumpas ölçüsü).</div>
        <div class="r" style="padding:6px 0 0"><button data-sf="step" class="grow">⬇ STEP (${r.govde ? 'katı' : 'yüzey'})</button>${r.govde?.part ? '<button data-sf="ekle" class="ok grow">✓ Parça olarak ekle</button>' : ''}</div>`;
    } catch (e) {
      out.innerHTML = '<div class="err">Yüzey uydurulamadı: ' + esc(e.message || e) + '</div>';
    } finally { S.mesgul = false; b.disabled = !S.secili.size; }
  }

  kok.addEventListener('change', (e) => {
    const i = e.target.dataset.sfb; if (i == null) return;
    if (e.target.checked) S.secili.add(+i); else S.secili.delete(+i);
    const u = $('[data-sf="uydur"]'); if (u) u.disabled = !S.secili.size;
    ciz();
  });
  kok.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sf]'); if (!b) return;
    const a = b.dataset.sf;
    if (a === 'bolgele') bolgele();
    else if (a === 'uydur') uydur();
    else if (a === 'step' && S.sonuc) api.saveBlob(new Blob([S.sonuc.step], { type: 'application/step' }), dosyaAdi.replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '-serbest-yuzey.step');
    else if (a === 'ekle' && S.sonuc?.govde?.part) {
      const r = S.sonuc;
      api.addSolid(r.govde.part, dosyaAdi + ' · serbest yüzey', { kaynak: 'tarama', serbest: { tarih: new Date().toISOString(), bolgeler: r.bolgeler, tolMm: r.tol, kalinlikMm: r.kal, kontrol: r.kontrol, derece: r.derece, kirpildi: r.kirpildi, sapma: { rmsMm: r.sapma.rms, maxMm: r.sapma.max, p99Mm: r.sapma.p99, nokta: r.sapma.n } } });
      api.toast('Serbest yüzey parçası eklendi');
    }
  });
}

// ---- Çoklu tarama: ikinci taramayı birinciye hizala ve birleştir ----
// sabit, hareketli: { V, F } (aynı birimde, mm). Döner { karar, guven, ortusme, donusum (4x4 satır), mesh (hizalanmış hareketli) }
export async function taramaHizala(sabit, hareketli) {
  const a = hareketli.F.length / 3 > HIZA_MAX ? simplify(hareketli, HIZA_MAX).mesh : hareketli;
  const b = sabit.F.length / 3 > HIZA_MAX ? simplify(sabit, HIZA_MAX).mesh : sabit;
  const r = await scCagir('hizala', { hV: Float64Array.from(a.V), hF: Uint32Array.from(a.F), sV: Float64Array.from(b.V), sF: Uint32Array.from(b.F) });
  const T = r.donusum;
  const m = agDonustur(hareketli, (x, y, z) => [T[0][0] * x + T[0][1] * y + T[0][2] * z + T[0][3], T[1][0] * x + T[1][1] * y + T[1][2] * z + T[1][3], T[2][0] * x + T[2][1] * y + T[2][2] * z + T[2][3]]);
  return { ...r, mesh: m };
}
export const HIZA_KARAR = { tek: 'Tek ve güvenilir konum bulundu', belirsiz: 'Birden çok konum aynı derecede uyuyor (simetrik ya da özelliksiz örtüşme)', eslesme_yok: 'Örtüşme bulunamadı (farklı parça ya da çok az ortak bölge)' };
export { measure };
