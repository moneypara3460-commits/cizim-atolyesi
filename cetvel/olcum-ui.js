// Telefon cetveli penceresinin iki ölçüm sekmesi: 〰 Titreşim (rezonans avcısı, ivme sensörü) ve 🎤 Tırlama (CNC kesim sesi, mikrofon).
// Ölçüm cihazda işlenir; ses ve sensör verisi kaydedilmez, gönderilmez.
// h: { api: { toast(m), modelFrekanslari()? → [Hz] }, ic() → içerik kutusu, yenile() → pencereyi yeniden çiz }
import { hazirla, darbe, calisma, degerlendir } from './titresim.js?v=20261211c';
import { cozumle, rapor, aralikHata } from './tirlama.js?v=20261211c';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tf = (v, d = 1) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '—');
// "1450 900", "1450, 900", "1.450" (binlik nokta) → [1450, 900]
export const sayilar = (s) => String(s || '').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').split(/[\s;,]+/).map(Number).filter((x) => x > 0 && x < 100000);
const KAYIT = 'cizim:olcum';
const oku = () => { try { const j = JSON.parse(localStorage.getItem(KAYIT) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } };
const yaz = (o) => { try { localStorage.setItem(KAYIT, JSON.stringify(o)); } catch (e) { /* */ } };

// pencere kapanıp açılınca kalan son sonuçlar
const D = { ti: { mod: 'darbe', sure: 10, sonuc: null, K: null }, tr: { sonuc: null, K: null, bos: null } };

const kont = (K) => K.map((c) => `<div class="kart" style="margin:6px 0;padding:9px;border-color:${c.ok ? (c.duzey === 'bilgi' ? '#334155' : '#166534') : c.duzey === 'hata' ? '#991b1b' : '#a16207'}">${c.ok ? (c.duzey === 'bilgi' ? 'ℹ' : '✓') : c.duzey === 'hata' ? '⛔' : '⚠'} ${esc(c.metin)}</div>`).join('');

// spektrum çizimi: çizgiler [{ f, renk, yazi }]
function spektrumCiz(cv, f, A, { fmax, cizgiler = [], log = false, tepe = null } = {}) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 340, H = cv.clientHeight || 170;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = '#0f172a'; g.fillRect(0, 0, W, H);
  const L = 6, R = W - 6, T = 8, B = H - 18;
  let k1 = f.length; while (k1 > 1 && f[k1 - 1] > fmax) k1--;
  const val = (a) => (log ? Math.max(-120, a) : a);
  let mx = -Infinity, mn = Infinity; for (let k = 1; k < k1; k++) { mx = Math.max(mx, val(A[k])); mn = Math.min(mn, val(A[k])); }
  if (!log) mn = 0; if (!(mx > mn)) mx = mn + 1;
  const X = (x) => L + x / fmax * (R - L), Y = (a) => B - (val(a) - mn) / (mx - mn) * (B - T);
  g.strokeStyle = '#1e293b'; g.lineWidth = 1; g.fillStyle = '#64748b'; g.font = '10px system-ui'; g.textAlign = 'center';
  const adim = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((s) => fmax / s <= 8) || 5000;
  for (let x = 0; x <= fmax + 1e-9; x += adim) { g.beginPath(); g.moveTo(X(x), T); g.lineTo(X(x), B); g.stroke(); g.fillText(x + (x + adim > fmax ? ' Hz' : ''), Math.min(R - 12, X(x)), H - 5); }
  for (const c of cizgiler) { if (c.f > fmax) continue; g.strokeStyle = c.renk; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(c.f), T); g.lineTo(X(c.f), B); g.stroke(); g.setLineDash([]); }
  g.strokeStyle = '#38bdf8'; g.lineWidth = 1.4; g.beginPath();
  for (let k = 0; k < k1; k++) { const x = X(f[k]), y = Y(A[k]); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke();
  if (tepe) { g.fillStyle = '#f97316'; g.beginPath(); g.arc(X(tepe.f), Y(tepe.a), 4, 0, 7); g.fill(); g.textAlign = tepe.f > fmax * 0.7 ? 'right' : 'left'; g.font = 'bold 12px system-ui'; g.fillText(tf(tepe.f, tepe.f > 100 ? 0 : 1) + ' Hz', X(tepe.f) + (tepe.f > fmax * 0.7 ? -7 : 7), Math.max(T + 10, Y(tepe.a) + 4)); }
}

export function createOlcumUI(h) {
  const { api } = h;
  const ayar = oku();
  let olcum = null;   // { tur: 'ti' | 'tr', bitir(), ... } — sürüyor

  /* ---------------- 〰 titreşim ---------------- */
  function tiHtml() {
    const S = D.ti, model = api.modelFrekanslari ? api.modelFrekanslari() : [];
    let s = `<div class="kart"><b>〰 Rezonans avcısı</b><div class="muted">Telefonun ivme sensörüyle makinenin titreşimini ölçer; doğal frekansı çalışma devriyle${model.length ? ' ve modeldeki hesapla' : ''} karşılaştırır. Telefonu makinenin gövdesine düz ve sıkıca koy (gerekirse bantla).</div></div>
<div class="r"><button style="flex:1" data-a="ti-mod" data-v="darbe" class="${S.mod === 'darbe' ? 'on' : 'yil'}">🔨 Darbe testi</button><button style="flex:1" data-a="ti-mod" data-v="calisma" class="${S.mod === 'calisma' ? 'on' : 'yil'}">⚙ Çalışırken</button></div>
<div class="kart"><div class="muted" style="margin-bottom:8px">${S.mod === 'darbe' ? 'Makine dururken: "Ölç"e bas, 1–2 saniye bekle, gövdeye tokmakla ya da avuçla <b>bir kez</b> sertçe vur. Sönen titreşimden doğal frekans bulunur.' : 'Makine çalışırken: "Ölç"e bas, telefona dokunmadan bekle. Titreşimdeki tepeler devir katlarıyla eşleştirilir.'}</div>
<div class="r"><span>Çalışma devirleri</span><input id="ti-devir" type="text" inputmode="decimal" style="flex:1;min-width:120px;font:inherit;font-size:16px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:8px" placeholder="ör. 1450 900" value="${esc(ayar.devir || '')}"><span class="muted">d/dk</span></div>
<div class="r"><span>Süre</span><select id="ti-sure">${[5, 10, 20].map((x) => `<option value="${x}"${x === S.sure ? ' selected' : ''}>${x} sn</option>`).join('')}</select>
${olcum && olcum.tur === 'ti' ? '<button data-a="ti-dur">■ Durdur</button>' : '<button class="ok" data-a="ti-olc">▶ Ölç</button>'}</div>
${model.length ? `<div class="muted">Modeldeki doğal frekanslar (Analiz sekmesi, son hesap): ${model.slice(0, 4).map((x) => tf(x, 1) + ' Hz').join(', ')}</div>` : ''}</div>
<div id="ti-canli"></div>`;
    if (S.sonuc && S.sonuc.hata) s += `<div class="kart" style="border-color:#a16207">⚠ ${esc(S.sonuc.hata)}</div>`;
    else if (S.sonuc) s += `<div class="kart"><b>${S.sonuc.tur === 'darbe' ? 'Doğal frekans' : 'Titreşim spektrumu'}</b>${S.sonuc.tur === 'darbe' ? `<div class="sonuc">${tf(S.sonuc.fn, 1)} Hz <span class="muted">(${tf(S.sonuc.fn * 60, 0)} d/dk)</span></div>` : ''}<canvas id="ti-sp" style="width:100%;height:170px;border-radius:8px"></canvas><div class="muted">Mavi: spektrum · turuncu kesik: çalışma devirleri (1×) · camgöbeği kesik: modeldeki doğal frekanslar</div></div>` + kont(S.K || []);
    s += '<div class="muted">Tarayıcı ivme sensörünü saniyede ~60 kez okur: yaklaşık 30 Hz\'e (1800 d/dk) kadar titreşim ölçülür. Gövde, şase ve konveyör rezonansları çoğunlukla bu banttadır; hızlı dönen mil ve rulman titreşimi ölçülemez.</div>';
    return s;
  }
  function tiSonra(ic) {
    const S = D.ti, cv = ic.querySelector('#ti-sp');
    if (cv && S.sonuc && S.sonuc.sp) {
      const sp = S.sonuc.sp, devir = sayilar(ayar.devir), model = api.modelFrekanslari ? api.modelFrekanslari() : [];
      const t = S.sonuc.tepeler && S.sonuc.tepeler[0];
      spektrumCiz(cv, sp.f, sp.A, { fmax: sp.fs / 2, cizgiler: [...devir.map((d) => ({ f: d / 60, renk: '#f97316' })), ...model.map((m) => ({ f: m, renk: '#22d3ee' }))], tepe: t ? { f: t.f, a: t.A } : null });
    }
  }
  function tiBaslat() {
    const S = D.ti, orn = [], t0 = performance.now(), sure = S.sure * 1000;
    let son = 0, zaman = null;
    const dinle = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration; if (!a || a.x == null) return;
      const o = { t: performance.now(), x: a.x, y: a.y, z: a.z }, w = e.rotationRate;   // jiroskop (°/sn): telefon elde mi
      if (w && [w.alpha, w.beta, w.gamma].every((v) => typeof v === 'number' && Number.isFinite(v))) o.r = [w.alpha, w.beta, w.gamma];
      orn.push(o);
    };
    const canli = () => {
      const k = h.ic().querySelector('#ti-canli'); if (!k) return;
      const t = (performance.now() - t0) / 1000, fs = orn.length > 2 ? (orn.length - 1) / ((orn[orn.length - 1].t - orn[0].t) / 1000) : 0;
      k.innerHTML = `<div class="kart"><b>Ölçülüyor… ${tf(t, 1)} / ${S.sure} sn</b> <span class="muted">· ${orn.length} ölçüm${fs ? ' · ' + tf(fs, 0) + '/sn' : ''}</span>${S.mod === 'darbe' && t > 1.5 && t < 4 ? '<div class="sonuc" style="color:#fbbf24">Şimdi vur!</div>' : ''}<div style="height:6px;background:#1e293b;border-radius:3px;margin-top:6px"><div style="height:100%;width:${Math.min(100, t / S.sure * 100)}%;background:#22c55e;border-radius:3px"></div></div></div>`;
    };
    const bitir = (iptal) => {
      window.removeEventListener('devicemotion', dinle); clearInterval(zaman); olcum = null;
      if (iptal) { h.yenile(); return; }
      if (!orn.length) S.sonuc = { hata: 'İvme sensörü okunamadı: bu cihaz titreşim bilgisi vermiyor (bilgisayarda olmaz). Telefonda aç.' };
      else {
        const o = hazirla(orn), devirler = sayilar(ayar.devir), model = api.modelFrekanslari ? api.modelFrekanslari() : [];
        S.sonuc = S.mod === 'darbe' ? darbe(o) : calisma(o, { devirler });
        S.K = degerlendir(S.sonuc, { devirler, model });
      }
      h.yenile();
    };
    window.addEventListener('devicemotion', dinle);
    olcum = { tur: 'ti', bitir };
    S.sonuc = null; S.K = null;
    h.yenile();
    zaman = setInterval(() => {
      const t = performance.now() - t0;
      if (t > 2500 && !orn.length) { bitir(false); return; }
      if (t >= sure) { bitir(false); return; }
      if (performance.now() - son > 200) { son = performance.now(); canli(); }
    }, 50);
  }

  /* ---------------- 🎤 tırlama ---------------- */
  function trHtml() {
    const S = D.tr;
    const n = ayar.trN || '', z = ayar.trZ || '', nmin = ayar.trMin || '', nmax = ayar.trMax || '';
    const inp = (id, v, ph, w = 90) => `<input id="${id}" type="number" inputmode="decimal" style="width:${w}px" placeholder="${ph}" value="${esc(v)}">`;
    let s = `<div class="kart"><b>🎤 Tırlama dinleyici</b><div class="muted">CNC frezede kesim sesini dinler. Devrin katlarına uymayan güçlü bir ses tırlamadır (yüzeyde dalga izi, uç kırılması); kararlı devri önerir. Telefonu makinenin yanına, talaş ve sıvıdan uzak koy.</div></div>
<div class="kart"><div class="r"><span style="flex:1">İş mili devri</span>${inp('tr-n', n, '6000')}<span class="muted">d/dk</span></div>
<div class="r"><span style="flex:1">Takımın ağız (diş) sayısı</span>${inp('tr-z', z, '4', 70)}</div>
<div class="r"><span style="flex:1">Makinenin devir aralığı</span>${inp('tr-min', nmin, 'en az', 80)}<span>–</span>${inp('tr-max', nmax, 'en çok', 80)}</div>
<div class="r">${olcum && olcum.tur === 'tr' ? '<b>🎧 Dinleniyor…</b>' : `<button data-a="tr-bos" class="yil">🎧 Boşta dinle${S.bos ? ' ✓' : ''}</button><button class="ok" data-a="tr-dinle" style="flex:1">🎤 Kesimi dinle (3 sn)</button>`}</div>
<div class="muted">Boşta dinle (isteğe bağlı): iş mili dönerken, kesmeden. Makinenin ve ortamın kendi sesleri ayıklanır, sonuç daha güvenilir olur.</div></div><div id="tr-canli"></div>`;
    if (S.sonuc && S.sonuc.hata) s += `<div class="kart" style="border-color:#a16207">⚠ ${esc(S.sonuc.hata)}</div>`;
    else if (S.sonuc) {
      const r = S.sonuc;
      s += `<div class="kart"><b>${r.durum === 'tirlama' ? '⛔ Tırlama var' : r.durum === 'supheli' ? '⚠ Olası tırlama' : r.durum === 'sessiz' ? '⚠ Kesim sesi algılanmadı' : '✓ Tırlama yok'}</b>${r.aday ? `<div class="sonuc">${tf(r.aday.f, 0)} Hz</div>` : ''}<canvas id="tr-sp" style="width:100%;height:170px;border-radius:8px"></canvas><div class="muted">Turuncu kesik: diş geçiş frekansı ve katları · turuncu nokta: tırlama sesi</div></div>`;
      if (r.oneriler && r.oneriler.length) s += `<div class="kart"><b>Önerilen devir</b>${r.oneriler.map((o) => `<div class="sonuc" style="font-size:22px">${o.n.toLocaleString('tr-TR')} d/dk <span class="muted">(${o.yuzde >= 0 ? '+' : ''}${tf(o.yuzde, 0)}%)</span></div>`).join('')}</div>`;
      s += kont(S.K || []);
    }
    return s;
  }
  function trSonra(ic) {
    const r = D.tr.sonuc, cv = ic.querySelector('#tr-sp');
    if (!cv || !r || r.hata || !D.tr.sp) return;
    const sp = D.tr.sp, fmax = Math.min(sp.f[sp.f.length - 1], Math.max(2000, r.aday ? r.aday.f * 1.6 : r.ftp * 6));
    const cz = []; for (let k = 1; k * r.ftp <= fmax && k < 40; k++) cz.push({ f: k * r.ftp, renk: '#f97316' });
    spektrumCiz(cv, sp.f, sp.dB, { fmax, log: true, cizgiler: cz, tepe: r.aday ? { f: r.aday.f, a: r.aday.dB } : null });
  }
  async function trDinle(bos) {
    const S = D.tr;
    if (!bos) {
      const n = +ayar.trN, z = +ayar.trZ;
      if (!(n > 0) || !(z >= 1)) { api.toast('İş mili devrini ve takımın ağız sayısını yaz'); return; }
      const ah = aralikHata(n, +ayar.trMin || 0, +ayar.trMax || Infinity);
      if (ah) { S.sonuc = { hata: ah }; S.K = null; h.yenile(); return; }
    }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { S.sonuc = { hata: 'Bu tarayıcı mikrofona erişemiyor' }; h.yenile(); return; }
    let akis = null, ac = null;
    try {
      akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { S.sonuc = { hata: 'Mikrofon izni verilmedi ya da mikrofon açılamadı' }; h.yenile(); return; }
    olcum = { tur: 'tr', bitir: () => {} };
    h.yenile();
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') await ac.resume();
      const kaynak = ac.createMediaStreamSource(akis), an = ac.createAnalyser();
      an.fftSize = 32768; an.smoothingTimeConstant = 0; kaynak.connect(an);
      const N = an.frequencyBinCount, buf = new Float32Array(N), top = new Float64Array(N);
      let say = 0; const t0 = performance.now();
      await new Promise((bitti) => {
        const adim = () => {
          an.getFloatFrequencyData(buf);
          if (Number.isFinite(buf[10])) { for (let k = 0; k < N; k++) top[k] += 10 ** (buf[k] / 10); say++; }
          const t = (performance.now() - t0) / 1000, k2 = h.ic().querySelector('#tr-canli');
          if (k2) k2.innerHTML = `<div class="kart"><b>${bos ? 'Boşta' : 'Kesim'} dinleniyor… ${tf(t, 1)} / 3 sn</b><div style="height:6px;background:#1e293b;border-radius:3px;margin-top:6px"><div style="height:100%;width:${Math.min(100, t / 3 * 100)}%;background:#22c55e;border-radius:3px"></div></div></div>`;
          if (t >= 3) bitti(); else setTimeout(adim, 120);
        };
        setTimeout(adim, 300);
      });
      if (!say) throw new Error('ses gelmedi');
      const f = Float64Array.from({ length: N }, (_, k) => k * ac.sampleRate / an.fftSize), dB = Float64Array.from(top, (p) => 10 * Math.log10(p / say + 1e-30));
      if (bos) { S.bos = { f, dB }; api.toast('Boşta ses kaydedildi; şimdi kesimi dinlet'); }
      else {
        D.tr.sp = { f, dB };
        S.sonuc = cozumle({ f, dB }, { n: +ayar.trN, z: +ayar.trZ, nmin: +ayar.trMin || 0, nmax: +ayar.trMax || Infinity, bos: S.bos });
        S.K = rapor(S.sonuc);
      }
    } catch (e) { S.sonuc = { hata: 'Ses işlenemedi: ' + e.message }; }
    finally { try { akis.getTracks().forEach((t) => t.stop()); } catch (e) { /* */ } try { ac && ac.close(); } catch (e) { /* */ } olcum = null; h.yenile(); }
  }

  return {
    html(sekme) { return sekme === 'titresim' ? tiHtml() : trHtml(); },
    sonra(sekme, ic) { if (sekme === 'titresim') tiSonra(ic); else trSonra(ic); },
    async act(a, v) {
      if (a === 'ti-mod') { D.ti.mod = v; D.ti.sonuc = null; D.ti.K = null; h.yenile(); return true; }
      if (a === 'ti-olc') {
        if (olcum) return true;
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
          try { if ((await DeviceMotionEvent.requestPermission()) !== 'granted') { api.toast('Hareket sensörü izni verilmedi'); return true; } } catch (e) { api.toast('Sensör izni alınamadı'); return true; }
        }
        tiBaslat(); return true;
      }
      if (a === 'ti-dur') { if (olcum && olcum.tur === 'ti') olcum.bitir(false); return true; }
      if (a === 'tr-dinle' || a === 'tr-bos') { if (!olcum) await trDinle(a === 'tr-bos'); return true; }
      return false;
    },
    input(el) {
      if (el.id === 'ti-devir') { ayar.devir = el.value.slice(0, 80); yaz(ayar); return true; }
      if (el.id === 'ti-sure') { D.ti.sure = +el.value || 10; return true; }
      const k = { 'tr-n': 'trN', 'tr-z': 'trZ', 'tr-min': 'trMin', 'tr-max': 'trMax' }[el.id];
      if (k) { ayar[k] = el.value; yaz(ayar); return true; }
      return false;
    },
    kapat() { if (olcum && olcum.tur === 'ti') olcum.bitir(true); },
    get olcuyor() { return !!olcum; },
  };
}
