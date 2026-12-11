// Çalıştır: node tests/titresim.test.mjs — telefon sensörüyle titreşim (rezonans avcısı) ve tırlama dinleyici
import assert from 'node:assert/strict';
import { fft, spektrum, tepeler, yarimGuc, katlanma, egilimsiz } from '../cetvel/spektrum.js';
import { hazirla, darbe, calisma, degerlendir, SINIR, seviye, egimDegisimi, GECERLI } from '../cetvel/titresim.js';
import { cozumle, rapor, aralikHata } from '../cetvel/tirlama.js';
import { sayilar } from '../cetvel/olcum-ui.js';
import { resonance } from '../fea.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
// sabit tohumlu sözde rastgele (tekrarlanabilir gürültü)
const rnd = (() => { let s = 12345; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; }; })();

t('FFT: ayrık Fourier dönüşümüyle aynı; spektrum sinüs genliğini ve frekansını doğru verir', () => {
  const n = 16, re = Float64Array.from({ length: n }, (_, i) => Math.sin(i) + 0.3 * i), im = new Float64Array(n), r0 = Float64Array.from(re);
  fft(re, im);
  for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let j = 0; j < n; j++) { a += r0[j] * Math.cos(-2 * Math.PI * k * j / n); b += r0[j] * Math.sin(-2 * Math.PI * k * j / n); } near(re[k], a, 1e-9); near(im[k], b, 1e-9); }
  const fs = 60, x = Array.from({ length: 600 }, (_, i) => 9.81 + 0.4 * Math.sin(2 * Math.PI * 12.3 * i / fs));
  const sp = spektrum(x, fs), T = tepeler(sp, { fmin: 1 });
  near(T[0].f, 12.3, 0.02, 'frekans'); near(T[0].A, 0.4, 0.02, 'genlik');
  near(katlanma(50, 60), 10, 1e-9); near(katlanma(24.2, 60), 24.2, 1e-9); near(katlanma(130, 60), 10, 1e-9);
  const e = egilimsiz([1, 2, 3, 4]); assert.ok(e.every((v) => Math.abs(v) < 1e-12));
});
t('Rezonans sınırları fea.js resonance() ile aynı', () => {
  for (const r of [0.6, 0.71, 0.84, 0.86, 1, 1.14, 1.16, 1.39, 1.41]) assert.equal(seviye(r), { crit: 'kritik', warn: 'uyari', ok: 'ok' }[resonance(1, r).level], 'r=' + r);
  assert.deepEqual(SINIR, { kritik: [0.85, 1.15], uyari: [0.7, 1.4] });
});
// telefon ölçümü taklidi: düzensiz teslim zamanları, sabit sensör hızı
function olcum(fs, sure, sinyal) {
  const O = [], n = Math.round(fs * sure);
  for (let i = 0; i < n; i++) { const tt = i / fs, s = sinyal(tt); O.push({ t: 1000 * tt + (rnd() * 6), x: s[0] + 0.01 * rnd(), y: s[1] + 0.01 * rnd(), z: 9.81 + s[2] + 0.01 * rnd() }); }
  O[0].t = 0; O[n - 1].t = 1000 * (n - 1) / fs;
  return O;
}
t('Darbe testi: sönen titreşimden doğal frekans ve sönüm oranı (8 Hz, %3)', () => {
  const fn = 8, z = 0.03, w = 2 * Math.PI * fn, wd = w * Math.sqrt(1 - z * z);
  const O = olcum(60, 8, (tt) => { const u = tt - 2; if (u < 0) return [0, 0, 0]; const a = 6 * Math.exp(-z * w * u) * Math.sin(wd * u); return [0.3 * a, 0.1 * a, a]; });
  const o = hazirla(O); near(o.fs, 60, 0.01);
  const r = darbe(o); assert.ok(!r.hata, r.hata);
  near(r.fn, fn * Math.sqrt(1 - z * z), 0.08, 'fn'); near(r.zeta, z, 0.012, 'zeta'); near(r.darbeT, 2, 0.05);
  const K = degerlendir(r, { devirler: [490, 1450], model: [9.2] });
  assert.ok(K.some((c) => c.duzey === 'hata' && /490 d\/dk = 8,2 Hz/.test(c.metin) && /REZONANS/.test(c.metin)), K.map((c) => c.metin).join(' | '));
  assert.ok(K.some((c) => /Modelde hesaplanan 9,2 Hz/.test(c.metin) && /%-13/.test(c.metin) && /model gerçeğe uyuyor/.test(c.metin)));
  assert.ok(K.some((c) => /30 Hz'e \(1800 d\/dk\)/.test(c.metin)));
  const K2 = degerlendir(r, { devirler: [1450] }); assert.ok(K2.some((c) => c.ok && c.duzey === 'ok' && /yeterince uzak/.test(c.metin)));
});
t('Örnekleme hızı: olaylar topluca / gecikmeli teslim edilse de (ilk ve son olay geç) frekans kaymaz', () => {
  const O = olcum(60, 8, (tt) => [0.5 * Math.sin(2 * Math.PI * 8.17 * tt), 0, 0]);
  // teslim: 6'şarlı demetler, ilk olay 150 ms, son olay 120 ms gecikmeli
  const T = O.map((o, i) => ({ ...o, t: 1000 * (Math.ceil((i + 1) / 6) * 6) / 60 + (i === 0 ? 150 : 0) + (i === O.length - 1 ? 120 : 0) }));
  T[0].t = Math.max(T[0].t, 0);
  const o = hazirla(T); near(o.fs, 60, 0.3, 'fs');
  const r = calisma(o, { devirler: [490] }); near(r.tepeler[0].f, 8.17, 0.05, 'tepe'); assert.equal(r.tepeler[0].esles[0].k, 1);
});
t('Darbe testi hataları: darbe yok, çok erken, sensör yok', () => {
  assert.ok(/Darbe algılanamadı/.test(darbe(hazirla(olcum(60, 5, () => [0, 0, 0]))).hata));
  assert.ok(/başına çok yakın/.test(darbe(hazirla(olcum(60, 5, (tt) => (tt < 0.05 ? [0, 0, 30] : [0, 0, 0])))).hata));
  assert.ok(/Yeterli ölçüm yok/.test(hazirla([{ t: 0, x: 0, y: 0, z: 0 }]).hata));
});
t('Çalışırken: tepeler devir katlarıyla eşleşir (1× dengesizlik, 2×), bant üstü devir katlanma uyarısı, bilinmeyen tepe', () => {
  // 900 d/dk = 15 Hz (1×); 2500 d/dk bant dışı (katlanınca 20,3 Hz); ayrıca 22 Hz yapısal tepe
  const O = olcum(62, 10, (tt) => [0.5 * Math.sin(2 * Math.PI * 15 * tt), 0.2 * Math.sin(2 * Math.PI * 22 * tt + 1), 0.05 * Math.sin(2 * Math.PI * 7.5 * tt)]);
  const r = calisma(hazirla(O), { devirler: [900, 2500] });
  near(r.tepeler[0].f, 15, 0.1); assert.equal(r.tepeler[0].esles[0].k, 1);
  const K = degerlendir(r, { devirler: [900, 2500] });
  const m = K.map((c) => c.metin).join(' | ');
  assert.ok(/15,0 Hz tepe: 900 d\/dk'nın 1× katı — olası neden: dengesizlik/.test(m), m);
  assert.ok(/22,0 Hz tepe hiçbir devrin katına uymuyor/.test(m), m);
  assert.ok(/2500 d\/dk \(41,7 Hz\) ölçülebilen bandın üstünde: 1× titreşimi 20,3 Hz'te katlanmış/.test(m), m);
  assert.ok(r.rms > 0.3 && r.rms < 0.5, 'rms ' + r.rms);
});
// mikrofon spektrumu taklidi (AnalyserNode: f, dB)
function sesSp(parcalar, fs = 48000, sure = 0.7) {
  const n = Math.round(fs * sure), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { let v = 0.002 * rnd(); for (const [f, a] of parcalar) v += a * Math.sin(2 * Math.PI * f * i / fs); x[i] = v; }
  const sp = spektrum(x, fs, { pad: 1 });
  return { f: sp.f, dB: Float64Array.from(sp.A, (a) => 20 * Math.log10(a + 1e-9)) };
}
t('Tırlama: devir katlarına uymayan güçlü ses bulunur, Smith–Tlusty kararlı devirleri önerilir', () => {
  // 6000 d/dk, 4 ağız: iş mili 100 Hz, diş geçişi 400 Hz; tırlama 1730 Hz
  const sp = sesSp([[400, 0.2], [800, 0.1], [1200, 0.05], [100, 0.03], [1730, 0.25]]);
  const r = cozumle(sp, { n: 6000, z: 4, nmin: 1000, nmax: 12000 });
  assert.equal(r.durum, 'tirlama'); near(r.aday.f, 1730, 3);
  // n = 60·fc / (z·k): k=4 → 6487, k=5 → 5190; 12000'e kadar aralıktaki en yüksek lob k=3 → 8650
  const ns = r.oneriler.map((o) => o.n);
  near(ns[0], 60 * r.aday.f / (4 * 4), 1); near(ns[1], 60 * r.aday.f / (4 * 5), 1);
  assert.ok(r.oneriler.some((o) => o.enYuksek && Math.abs(o.n - 60 * r.aday.f / 12) < 1 && o.k === 3), JSON.stringify(r.oneriler));
  const K = rapor(r).map((c) => c.metin).join(' | ');
  assert.ok(/TIRLAMA: 1730 Hz/.test(K) && /Önerilen devir 6487 d\/dk \(\+8%\)/.test(K), K);
});
t('Tırlama yok: yalnız diş geçişi ve katları; boşta da olan ses ayıklanır; zayıf tepe "olası"', () => {
  const r = cozumle(sesSp([[400, 0.2], [800, 0.1], [1200, 0.05]]), { n: 6000, z: 4 });
  assert.equal(r.durum, 'yok'); assert.ok(rapor(r).some((c) => /Tırlama izi yok/.test(c.metin)));
  const bos = sesSp([[1730, 0.25]]), kesim = sesSp([[400, 0.2], [1730, 0.25]]);
  assert.equal(cozumle(kesim, { n: 6000, z: 4, bos }).durum, 'yok', 'boşta da olan ses tırlama sayılmaz');
  const zayif = cozumle(sesSp([[400, 0.2], [1730, 0.03]]), { n: 6000, z: 4 });
  assert.equal(zayif.durum, 'supheli');
  assert.ok(/Takımın|ağız/.test(cozumle(sesSp([[400, 0.2]]), { n: 0, z: 4 }).hata));
  const dar = cozumle(sesSp([[400, 0.2], [1730, 0.25]]), { n: 6000, z: 4, nmin: 5900, nmax: 6100 });
  assert.equal(dar.oneriler.length, 0); assert.ok(rapor(dar).some((c) => /kararlı devir bulunamadı/.test(c.metin)));
});
t('Neredeyse sessiz kayıt (bütün tepeler −70 dB altında): aynı biçimde olsa bile kesim sesi sayılmaz, tırlama uydurulmaz', () => {
  const yuksek = sesSp([[400, 0.2], [800, 0.1], [1730, 0.25]]);
  assert.equal(cozumle(yuksek, { n: 6000, z: 4 }).durum, 'tirlama');
  const kis = (sp, d) => ({ f: sp.f, dB: Float64Array.from(sp.dB, (v) => v - d) });
  const r = cozumle(kis(yuksek, 75), { n: 6000, z: 4 });
  assert.equal(r.durum, 'sessiz', JSON.stringify(r.tepeler.slice(0, 3)));
  assert.ok(rapor(r).some((c) => /Kesim sesi algılanmadı/.test(c.metin)));
  // eşiğin üstünde kalan (biraz kısık) kayıt yine değerlendirilir
  assert.equal(cozumle(kis(yuksek, 20), { n: 6000, z: 4 }).durum, 'tirlama');
});
// gerçek telefonda görülen yanlış sonuçlar (11.12.2026, Poco X7 Pro): makine yokken, telefon elde
// elde tutulan telefon: yerçekimi yönü elin hareketiyle birkaç derece salınır (1–3 Hz), üstüne tırnakla vuruş
// (yavaş kayma 0,3 Hz + titreme 1,3 / 2,9 Hz); jiro: dönme hızı da verilir (°/sn)
function elde(fs, sure, { vurus = null, gurultu = 0.02, jiro = false } = {}) {
  const O = [], n = Math.round(fs * sure);
  const aci = (tt) => 2.5 * Math.sin(2 * Math.PI * 0.3 * tt) + 1.5 * Math.sin(2 * Math.PI * 1.3 * tt) + 1 * Math.sin(2 * Math.PI * 2.9 * tt + 1);
  for (let i = 0; i < n; i++) {
    const tt = i / fs, th = aci(tt) * Math.PI / 180;
    const v = vurus != null && tt >= vurus && tt < vurus + 0.05 ? 4 : 0;
    const o = { t: 1000 * tt, x: 9.81 * Math.sin(th) + v + gurultu * rnd(), y: 0.3 + gurultu * rnd(), z: 9.81 * Math.cos(th) + gurultu * rnd() };
    if (jiro) o.r = [0, (aci(tt + 1e-3) - aci(tt)) / 1e-3, 0.3 * rnd()];
    O.push(o);
  }
  return O;
}
// masadaki telefon: sabit yerçekimi, sensör gürültüsü; isteğe bağlı tek kısa vuruş (sönen titreşim yok)
function masada(fs, sure, { vurus = null, gurultu = 0.03 } = {}) {
  const O = [], n = Math.round(fs * sure);
  for (let i = 0; i < n; i++) { const tt = i / fs, v = vurus != null && Math.abs(tt - vurus) < 0.5 / fs ? 3 : 0; O.push({ t: 1000 * tt, x: 0.05 + gurultu * rnd(), y: 0.1 + gurultu * rnd(), z: 9.81 + v + gurultu * rnd() }); }
  return O;
}
t('Elde tutulan telefon: darbe testi ve çalışırken ölçüm sonuç üretmez, "hareket etti" der; makineye konan telefon geçer', () => {
  const d = darbe(hazirla(elde(60, 10, { vurus: 3 })));
  assert.ok(/hareket etti \(eğimi/.test(d.hata || '') && d.hareket, JSON.stringify({ hata: d.hata, fn: d.fn }));
  const dj = darbe(hazirla(elde(60, 10, { vurus: 3, jiro: true })));
  assert.ok(/hareket etti \(dönme hızı/.test(dj.hata || ''), dj.hata);
  const c = calisma(hazirla(elde(60, 10)), { devirler: [1200] });
  assert.ok(/hareket etti/.test(c.hata || '') && /elde tutarak ölçülmez/.test(c.hata), c.hata);
  assert.deepEqual(degerlendir(c, { devirler: [1200] }), []);
  // sabit duran telefonda eğim değişimi küçük; yerçekimsiz veride denetlenemez (null)
  assert.ok(egimDegisimi(hazirla(masada(60, 5))) < 0.5);
  assert.equal(egimDegisimi(hazirla(masada(60, 5).map((o) => ({ ...o, z: o.z - 9.81 })))), null);
});
t('Masadaki telefona tırnakla vuruş: sönen titreşim yok → doğal frekans uydurulmaz', () => {
  const d = darbe(hazirla(masada(60, 10, { vurus: 3 })));
  assert.ok(/sönen bir titreşim yok|belirgin bir titreşim kalmadı/.test(d.hata || ''), JSON.stringify({ hata: d.hata, fn: d.fn }));
  // gerçek makinede düşük frekanslı titreşim (3–6 Hz, 1–3 m/s²) ve sönen salınım "hareket" sayılmaz
  const mk = (f) => { const O = []; for (let i = 0; i < 600; i++) { const tt = i / 60, s = f(tt); O.push({ t: 1000 * tt, x: s[0], y: 0.1, z: 9.81 + s[1], r: [0.2 * s[0], 0.1, 0] }); } return hazirla(O); };
  for (const f of [3, 5, 8]) for (const A of [1, 3]) assert.ok(!calisma(mk((tt) => [A * Math.sin(2 * Math.PI * f * tt), 0.5 * A * Math.sin(2 * Math.PI * f * tt + 1)]), {}).hata, f + ' Hz ' + A);
  for (const f of [3, 4, 6, 10]) { const w = 2 * Math.PI * f; const r = darbe(mk((tt) => { const u = tt - 2, a = u < 0 ? 0 : 8 * Math.exp(-0.03 * w * u) * Math.sin(w * u); return [0.6 * a, a]; })); assert.ok(!r.hata && Math.abs(r.fn - f) < 0.2, f + ' Hz darbe: ' + (r.hata || r.fn)); }
});
t('Makine çalışmıyorken "çalışırken" ölçüm: tepe listelenmez, "belirgin titreşim yok"; bilinmeyen tepe ✓ değil ⚠', () => {
  const r = calisma(hazirla(masada(60, 10, { gurultu: 0.02 })), { devirler: [1200] });
  assert.ok(!r.hata && r.sessiz && r.tepeler.length === 0, JSON.stringify({ hata: r.hata, rms: r.rms }));
  const K = degerlendir(r, { devirler: [1200] }), m = K.map((c) => c.metin).join(' | ');
  assert.ok(/Belirgin titreşim yok/.test(m) && !/tepe/.test(m), m);
  const O = olcum(60, 10, (tt) => [0.3 * Math.sin(2 * Math.PI * 22 * tt), 0, 0]);
  const K2 = degerlendir(calisma(hazirla(O), { devirler: [900] }), { devirler: [900] });
  const u = K2.find((c) => /uymuyor/.test(c.metin)); assert.ok(u && u.ok === false && u.duzey === 'uyari', JSON.stringify(u));
});
t('Tırlama: sessiz ortamda "kesim sesi algılanmadı" (tırlama yok denmez); boştaki sesle aynıysa da; devir aralığı yanlış yazılırsa uyarı', () => {
  const sessiz = cozumle(sesSp([]), { n: 6000, z: 4 });
  assert.equal(sessiz.durum, 'sessiz'); assert.equal(sessiz.oneriler.length, 0);
  const m = rapor(sessiz).map((c) => c.metin).join(' | ');
  assert.ok(/Kesim sesi algılanmadı/.test(m) && !/Tırlama izi yok/.test(m), m);
  // şebeke uğultusu 400 Hz'te (50 Hz'in katı) boşta da var: kesim sesi sayılmaz
  const ugul = sesSp([[400, 0.05], [150, 0.05]]);
  const r2 = cozumle(sesSp([[400, 0.05], [150, 0.05]]), { n: 6000, z: 4, bos: ugul });
  assert.equal(r2.durum, 'sessiz'); assert.ok(rapor(r2).some((c) => /boştaki sesten ayırt edilemedi/.test(c.metin)));
  assert.ok(/devir aralığının \(5 – 6\) dışında/.test(cozumle(sesSp([[400, 0.2]]), { n: 6000, z: 4, nmin: 5, nmax: 6 }).hata || ''));
  assert.equal(aralikHata(6000, 5000, 12000), null); assert.equal(aralikHata(6000, 0, Infinity), null); assert.ok(aralikHata(6000, 7000, Infinity));
});
t('Devir yazısı: boşluk, virgül, binlik nokta', () => {
  assert.deepEqual(sayilar('1450 900'), [1450, 900]); assert.deepEqual(sayilar('1450, 900;300'), [1450, 900, 300]); assert.deepEqual(sayilar('1.450'), [1450]); assert.deepEqual(sayilar(''), []);
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nHepsi geçti');
process.exit(fail ? 1 : 0);
