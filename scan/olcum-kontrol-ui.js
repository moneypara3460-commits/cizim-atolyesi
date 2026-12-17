// Tarama penceresinde "📏 Ölçüm kontrolü": CAD'e çevrilen modeli taramayla karşılaştırır (OCCT kesin sapma haritası,
// kapsama), ölçülen / tahmini ayrımını gösterir, kullanıcının bağımsız ölçümleriyle Precision Gate V1 kararı verir.
// Kullanım: olcumKontrolu(kok, { parts, mesh, olcu, api, dosyaAdi }) → { durum() } (eklemede projeye yazılacak özet)
// api: { occt(op, args) → Promise, saveBlob(blob, name), toast(m) }
import * as OK from './olcum-kontrol.js?v=20261217b';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (v, d = 3) => (v == null || !Number.isFinite(v) ? '—' : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('tr-TR', { maximumFractionDigits: d }));
const sayi = (el) => { const v = Number(String(el?.value ?? '').replace(',', '.')); return el && String(el.value).trim() !== '' && Number.isFinite(v) ? v : null; };
const KARAR = { accept: ['kabul', 'ok'], reject: ['red', 'err'], indeterminate: ['belirsiz', 'warn'], insufficient: ['alet yetersiz', 'warn'], invalid: ['geçersiz', 'err'] };
const NOKTA_HEDEF = 20000;

const CSS = `
#sc .ok-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 6px; }
#sc .ok-tbl td, #sc .ok-tbl th { border-bottom: 1px solid #1f2d47; padding: 4px 3px; text-align: left; vertical-align: top; }
#sc .ok-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
#sc .ok-grid label { flex-direction: column; align-items: stretch; gap: 2px; font-size: 12.5px; color: #cbd5e1; }
#sc .ok-badge { display: inline-block; border-radius: 6px; padding: 2px 7px; font-weight: 700; }
#sc .ok-durum { font-size: 16px; font-weight: 800; }
#sc canvas.ok-isi { width: 100%; height: 260px; background: #020617; border-radius: 8px; touch-action: none; display: block; margin-top: 6px; }
#sc .ok-lej { display: flex; align-items: center; gap: 6px; font-size: 12px; margin-top: 4px; }
#sc .ok-lej i { flex: 1; height: 10px; border-radius: 5px; background: linear-gradient(90deg, rgb(59,130,246), rgb(34,197,94), rgb(239,68,68)); }
#sc .ok-liste { margin: 4px 0 0; padding-left: 18px; }
`;

export function olcumKontrolu(kok, { parts, mesh, olcu, api, dosyaAdi = 'tarama' }) {
  if (!document.getElementById('ok-css')) { const st = document.createElement('style'); st.id = 'ok-css'; st.textContent = CSS; document.head.appendChild(st); }
  const params = OK.parametreler(parts);
  const S = { rapor: null, perPoint: null, points: null, karar: null, checks: [], sayac: 0, mesgul: false, aci: [0.6, -0.5] };
  kok.innerHTML = `
    <div class="card">
      <b>📏 Ölçüm kontrolü</b> <span class="muted">· taramadan çıkan CAD gerçekten taramaya uyuyor mu, ölçüler kanıtlı mı?</span>
      <div class="muted" style="margin-top:4px">1) Sapma haritası: tarama yüzeyinden ${NOKTA_HEDEF.toLocaleString('tr-TR')} nokta, CAD katısına kesin (OCCT) uzaklık. 2) Kumpas / mikrometre ölçülerinle kanıt değerlendirmesi. İnternetsiz çalışır.</div>
      <div class="r" style="padding:6px 0 0"><button data-ok="sapma" class="on grow">🌡 Sapma haritasını çıkar</button></div>
      <div id="ok-sapma" class="res" style="margin-top:6px"></div>
    </div>
    <div class="card" id="ok-ayrim"></div>
    <div class="card" id="ok-kanit">
      <b>Kanıt</b>
      <div class="ok-grid">
        <label>Tarayıcı doğruluğu (± mm, k=2)<input data-k="tdog" type="number" inputmode="decimal" min="0" step="0.001" placeholder="ör. 0,05"></label>
        <label>Dayanağı<select data-k="tday"><option value="estimate">Üretici beyanı / bilinmiyor</option><option value="calibration">Kalibrasyon belgesi</option></select></label>
        <label>Tarayıcı belge no<input data-k="tbelge" maxlength="60" placeholder="kalibrasyon belgesi"></label>
        <label>Yüzey toleransı (± mm)<input data-k="ytol" type="number" inputmode="decimal" min="0" step="0.01" placeholder="ör. 0,1"></label>
        <label>Ölçeği doğrulayan<select data-k="okay"><option value="kumpas">Kumpas / mikrometre</option><option value="tarayici">Tarayıcının kendi ölçeği</option><option value="charuco">ChArUco tahtası</option></select></label>
        <label>Ölçek hata sınırı (ppm)<input data-k="osin" type="number" inputmode="decimal" min="1" step="1" value="1000"></label>
      </div>
      <div style="margin-top:10px"><b>Bağımsız ölçüler</b> <span class="muted">(kumpas, mikrometre; taramada ya da "bilinen ölçü" ölçeklemesinde KULLANILMAMIŞ olmalı)</span></div>
      <table class="ok-tbl" id="ok-tbl"></table>
      <div class="ok-grid">
        <label style="grid-column:1/3">Özellik<select data-k="kpar">${params.map((p) => `<option value="${esc(p.id)}">${esc(p.label)} = ${nf(p.value, 2)} mm</option>`).join('')}</select></label>
        <label>Ölçtüğün değer (mm)<input data-k="kolc" type="number" inputmode="decimal" step="0.001"></label>
        <label>Tolerans (± mm)<input data-k="ktol" type="number" inputmode="decimal" min="0" step="0.001" placeholder="ör. 0,05"></label>
        <label>Alet<input data-k="kalet" maxlength="60" placeholder="ör. dijital kumpas 0,01"></label>
        <label>Aletin belirsizliği U (mm, k=2)<input data-k="ku" type="number" inputmode="decimal" min="0" step="0.001" placeholder="ör. 0,02"></label>
        <label>Kalibrasyon belge no<input data-k="kbelge" maxlength="60"></label>
        <label style="flex-direction:row;align-items:center"><input data-k="kbag" type="checkbox"> Ölçeklemede kullanılmadı</label>
      </div>
      <div class="r" style="padding:6px 0 0"><button data-ok="ekle" class="grow">＋ Ölçüyü ekle</button><button data-ok="degerlendir" class="on grow">⚖ Kanıtı değerlendir</button></div>
      <div id="ok-karar" class="res" style="margin-top:8px"></div>
      <div class="r" style="padding:6px 0 0"><button data-ok="indir" class="grow" disabled>⬇ Ölçüm raporu (JSON)</button></div>
    </div>`;
  const $ = (s) => kok.querySelector(s);
  const k = (n) => kok.querySelector(`[data-k="${n}"]`);

  // ---- girdi → kanıt ----
  function taramaU() { return OK.taramaBelirsizligi({ dogrulukMm: sayi(k('tdog')), dayanak: k('tday').value, belge: k('tbelge').value }); }
  function yuzeyTol() { const t = sayi(k('ytol')); return t && t > 0 ? { lowerMm: -t, upperMm: t } : null; }

  function ayrimCiz() {
    const a = OK.ayrim(parts, { taramaU: taramaU(), sapmaRmsMm: S.rapor?.stats?.abs?.rms });
    const l = (x) => (x.length ? '<ul class="ok-liste">' + x.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : ' <span class="muted">yok</span>');
    $('#ok-ayrim').innerHTML = `<b>Ölçülen ve tahmini geometri</b>
      <div style="margin-top:4px"><span class="ok-badge" style="background:#14532d">Ölçülen / türetilen</span>${l([...a.measured, ...a.derived])}</div>
      <div style="margin-top:6px"><span class="ok-badge" style="background:#78350f">Tahmini</span>${l(a.estimated)}</div>
      <div class="muted" style="margin-top:4px">Taramadan uydurulan bir ölçü ancak tarayıcı doğruluğu kalibrasyon belgesine dayanıyorsa ve sapma haritası çıkarıldıysa "türetilmiş" sayılır. Aksi halde tahmindir: kumpasla doğrula.</div>`;
  }

  // ---- sapma haritası ----
  async function sapma() {
    if (S.mesgul) return;
    S.mesgul = true; const btn = $('[data-ok="sapma"]'); btn.disabled = true;
    const out = $('#ok-sapma');
    try {
      const s = OK.taramaNoktalari(mesh, NOKTA_HEDEF);
      if (!s.points.length) throw new Error('Taramada yüzey yok');
      const yaricap = Math.max(1, 1.5 * s.spacingMm);
      out.innerHTML = `3B çekirdek (OCCT) hesaplıyor: ${(s.points.length / 3).toLocaleString('tr-TR')} nokta… (telefonda 10–60 sn)`;
      const t0 = performance.now();
      const r = await api.occt('deviation', { descs: api.descs(parts), points: s.points, exact: 'auto', meshToleranceMm: 0.01, budgetMs: 90000, coverageRadiusMm: yaricap });
      S.rapor = r.report; S.perPoint = r.perPoint; S.points = s.points;
      const R = S.rapor, st = R.stats, c = R.coverage;
      const sinir = yuzeyTol()?.upperMm || Math.max(st.abs.p99, 0.01);
      const enKotu = [...R.perFace].filter((f) => f.n).sort((a, b) => b.abs.max - a.abs.max).slice(0, 4);
      const azKapsanan = [...R.perFace].filter((f) => f.coverage != null && f.coverage < 0.9).sort((a, b) => a.coverage - b.coverage).slice(0, 4);
      const degerlenmedi = R.unmatched + R.exactFailed + R.exactSkipped;
      out.innerHTML = `<canvas class="ok-isi" id="ok-isi"></canvas>
        <div class="ok-lej"><span>−${nf(sinir, 3)}</span><i></i><span>+${nf(sinir, 3)} mm</span></div>
        <div class="muted">Mavi: tarama modelin içinde (eksik malzeme) · kırmızı: dışında (fazla malzeme). Döndürmek için sürükle.</div>
        <div style="margin-top:6px">Sapma (mutlak): RMS <b>${nf(st.abs.rms)}</b> · %99 <b>${nf(st.abs.p99)}</b> · en çok <b>${nf(st.abs.max)} mm</b>
        <br>İşaretli: ${nf(st.signed.min)} … +${nf(st.signed.max)} mm · ${R.n.toLocaleString('tr-TR')} nokta · ${R.method === 'mesh+occt-exact' ? 'kesin OCCT' : 'ağ'} hesabı · ${Math.round(performance.now() - t0)} ms
        <br>Kapsama: <b>%${nf(c.ratio * 100, 1)}</b> <span class="muted">(model yüzeyinin ${nf(c.radiusMm, 2)} mm içinde tarama noktası olan kısmı)</span>
        ${degerlenmedi ? `<br><span class="warn">${degerlenmedi} nokta değerlendirilemedi (eşleşmeyen ${R.unmatched}, başarısız ${R.exactFailed}, süre aşımı ${R.exactSkipped})</span>` : ''}
        ${R.ambiguousSign ? `<br><span class="muted">${R.ambiguousSign.toLocaleString('tr-TR')} nokta yüzeye CAD ağ hatası (${nf(R.reference.meshDeviation?.boundMm ?? R.reference.meshToleranceMm, 4)} mm) kadar yakın: içeride mi dışarıda mı ayırt edilemez, haritada yeşil gösterilir, kararda iki yöne de sayılır.</span>` : ''}
        ${R.reference.quality && !R.reference.quality.signReliable ? '<br><span class="warn">CAD ağının yönü güvenilir değil: işaretler yanlış olabilir.</span>' : ''}</div>
        ${enKotu.length ? `<div style="margin-top:6px">En çok sapan yüzler: ${enKotu.map((f) => `yüz ${f.face + 1}: en çok ${nf(f.abs.max)} mm`).join(' · ')}</div>` : ''}
        ${azKapsanan.length ? `<div class="warn" style="margin-top:4px">Az taranan yüzler: ${azKapsanan.map((f) => `yüz ${f.face + 1} %${nf(f.coverage * 100, 0)}`).join(' · ')}</div>` : ''}`;
      isiHaritasi(sinir);
      ayrimCiz();
      $('[data-ok="indir"]').disabled = false;
    } catch (e) {
      out.innerHTML = '<span class="err">Sapma hesaplanamadı: ' + esc(e.message || e) + '</span>';
    } finally { S.mesgul = false; btn.disabled = false; }
  }

  function isiHaritasi(sinir) {
    const cv = $('#ok-isi'); if (!cv || !S.points) return;
    const P = S.points, d = S.perPoint?.d, amb = S.perPoint?.ambiguous, n = P.length / 3;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], P[i * 3 + j]); mx[j] = Math.max(mx[j], P[i * 3 + j]); }
    const c = mn.map((v, j) => (v + mx[j]) / 2), R = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 || 1;
    const renk = new Array(n);
    // işareti belirsiz noktalar (CAD ağ hatası kadar yüzeye yakın) işaretsiz gösterilir: sıfır rengi
    for (let i = 0; i < n; i++) { const [r, g, b] = OK.sapmaRengi(d ? (amb && amb[i] ? 0 : d[i]) : NaN, sinir); renk[i] = `rgb(${r},${g},${b})`; }
    const sira = new Int32Array(n), z = new Float64Array(n), sx = new Float64Array(n), sy = new Float64Array(n);
    function ciz() {
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const [ya, pi] = S.aci, cy = Math.cos(ya), sy0 = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi), s = (Math.min(W, H) / 2 - 8) / R;
      for (let i = 0; i < n; i++) {
        const px = P[i * 3] - c[0], py = P[i * 3 + 1] - c[1], pz = P[i * 3 + 2] - c[2];
        const x1 = cy * px + sy0 * pz, z1 = -sy0 * px + cy * pz;
        const y2 = cp * py - sp * z1, z2 = sp * py + cp * z1;
        sx[i] = W / 2 + x1 * s; sy[i] = H / 2 - y2 * s; z[i] = z2; sira[i] = i;
      }
      sira.sort((a, b) => z[a] - z[b]);
      const r = Math.max(1.5, Math.min(3, 900 / Math.sqrt(n)));
      for (const i of sira) { x.fillStyle = renk[i]; x.fillRect(sx[i] - r / 2, sy[i] - r / 2, r, r); }
    }
    let son = null;
    cv.onpointerdown = (e) => { son = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!son) return; S.aci[0] += (e.clientX - son[0]) * 0.01; S.aci[1] = Math.max(-1.5, Math.min(1.5, S.aci[1] + (e.clientY - son[1]) * 0.01)); son = [e.clientX, e.clientY]; ciz(); };
    cv.onpointerup = cv.onpointercancel = () => { son = null; };
    ciz();
  }

  // ---- kontrol ölçüleri ----
  function tabloCiz() {
    const sonuc = new Map((S.karar?.results || []).map((r) => [r.id, r]));
    $('#ok-tbl').innerHTML = S.checks.length
      ? '<tr><th>Özellik</th><th>Model</th><th>Ölçülen</th><th>Hata</th><th>Karar</th><th></th></tr>' + S.checks.map((c) => {
        const p = params.find((x) => x.id === c.feature), r = sonuc.get(c.id), kk = r && KARAR[r.decision];
        return `<tr><td>${esc(p ? p.label : c.feature)}<div class="muted">±${nf(c.tolerance.upperMm)} · U ${nf(c.uncertainty.expandedMm)} · ${esc(c.traceability.instrument || '—')}</div></td><td>${nf(c.modelMm, 3)}</td><td>${nf(c.measuredMm, 3)}</td><td>${r ? nf(r.errorMm, 3) : '—'}</td><td>${kk ? `<span class="${kk[1]}">${kk[0]}</span>` : '—'}</td><td><button data-ok="sil" data-id="${esc(c.id)}" style="padding:4px 8px">✕</button></td></tr>`;
      }).join('')
      : '<tr><td class="muted">Henüz ölçü yok. Kanıt değerlendirmesi için en az 3 ölçü gerekli: 2 farklı özellik, 2 farklı tür (ör. dış çap, iç çap, boy).</td></tr>';
  }
  function ekle() {
    const p = params.find((x) => x.id === k('kpar').value), olc = sayi(k('kolc')), tol = sayi(k('ktol')), U = sayi(k('ku'));
    if (!p) { api.toast('Özellik seç'); return; }
    if (olc == null || !(olc > 0 || p.quantity === 'position')) { api.toast('Ölçtüğün değeri mm olarak yaz'); return; }
    if (tol == null || !(tol > 0)) { api.toast('Toleransı ± mm olarak yaz (ör. 0,05)'); return; }
    if (U == null || !(U > 0)) { api.toast('Aletin belirsizliğini yaz (ör. kumpas için 0,02 mm)'); return; }
    S.checks.push(OK.kontrol({ id: 'k' + (++S.sayac), param: p, olculenMm: olc, tolAltMm: -tol, tolUstMm: tol, alet: k('kalet').value, belge: k('kbelge').value, aletUMm: U, bagimsiz: k('kbag').checked }));
    k('kolc').value = '';
    S.karar = null; $('#ok-karar').innerHTML = '';
    tabloCiz();
  }

  function girdi() {
    const checks = S.checks;
    return OK.kapiGirdisi({
      parts, rapor: S.rapor, checks, taramaU: taramaU(), yuzeyTol: yuzeyTol(), kapsamaAlt: 0.9,
      olcek: OK.olcekKaniti(checks, { kaynak: k('okay').value, sinirPpm: sayi(k('osin')) || 1000 }),
      topo: OK.topoloji(olcu),
    });
  }
  function degerlendir() {
    const g = girdi();
    S.karar = OK.kapiDegerlendir(g);
    const renk = { EVIDENCE_PASS: '#15803d', REJECTED: '#b91c1c', INDETERMINATE: '#b45309', NOT_MEASURED: '#475569' }[S.karar.status] || '#475569';
    const nedenler = S.karar.nedenler.filter((x) => x.code !== 'CHECK_ACCEPT');
    $('#ok-karar').innerHTML = `<span class="ok-badge ok-durum" style="background:${renk}">${esc(S.karar.baslik)}</span>
      <div style="margin-top:4px">${esc(S.karar.aciklama)}</div>
      ${S.karar.surface ? `<div style="margin-top:4px">Yüzey: <b>${esc((KARAR[S.karar.surface.decision] || [S.karar.surface.decision])[0])}</b> (en çok ${nf(S.karar.surface.maxMm)} mm, kapsama %${nf(S.karar.surface.coverage * 100, 1)})</div>` : ''}
      ${nedenler.length ? '<ul class="ok-liste">' + nedenler.map((x) => `<li>${x.kontrol ? '<b>' + esc(x.kontrol) + ':</b> ' : ''}${esc(x.metin)}</li>`).join('') + '</ul>' : ''}
      <div class="muted" style="margin-top:4px">Üretim onayı: yok. Bu değerlendirme kanıtın yeterliliğini söyler; seri üretim kararı mühendisindir.</div>`;
    tabloCiz(); ayrimCiz();
    $('[data-ok="indir"]').disabled = false;
  }
  function indir() {
    const g = girdi();
    const json = { araç: 'Çizim Atölyesi · Ölçüm kontrolü', dosya: dosyaAdi, tarih: new Date().toISOString(), girdi: g, karar: S.karar ? { status: S.karar.status, productionAuthorized: false, reasons: S.karar.reasons, results: S.karar.results, surface: S.karar.surface || null } : null };
    api.saveBlob(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), dosyaAdi.replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '-olcum-raporu.json');
  }

  kok.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ok]'); if (!b) return;
    const a = b.dataset.ok;
    if (a === 'sapma') sapma();
    else if (a === 'ekle') ekle();
    else if (a === 'sil') { S.checks = S.checks.filter((c) => c.id !== b.dataset.id); S.karar = null; $('#ok-karar').innerHTML = ''; tabloCiz(); }
    else if (a === 'degerlendir') degerlendir();
    else if (a === 'indir') indir();
  });
  kok.addEventListener('change', (e) => { if (['tdog', 'tday', 'tbelge'].includes(e.target.dataset.k)) ayrimCiz(); });
  tabloCiz(); ayrimCiz();
  return { durum: () => OK.ozet({ rapor: S.rapor, karar: S.karar, checks: S.checks }), rapor: () => S.rapor, karar: () => S.karar };
}
