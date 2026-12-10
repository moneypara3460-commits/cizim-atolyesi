// Çalıştır: node tests/titresim.test.mjs — telefon sensörüyle titreşim (rezonans avcısı) ve tırlama dinleyici
import assert from 'node:assert/strict';
import { fft, spektrum, tepeler, yarimGuc, katlanma, egilimsiz } from '../cetvel/spektrum.js';
import { hazirla, darbe, calisma, degerlendir, SINIR, seviye } from '../cetvel/titresim.js';
import { cozumle, rapor } from '../cetvel/tirlama.js';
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
  const dar = cozumle(sesSp([[400, 0.2], [1730, 0.25]]), { n: 6000, z: 4, nmin: 6100, nmax: 6300 });
  assert.equal(dar.oneriler.length, 0); assert.ok(rapor(dar).some((c) => /kararlı devir bulunamadı/.test(c.metin)));
});
t('Devir yazısı: boşluk, virgül, binlik nokta', () => {
  assert.deepEqual(sayilar('1450 900'), [1450, 900]); assert.deepEqual(sayilar('1450, 900;300'), [1450, 900, 300]); assert.deepEqual(sayilar('1.450'), [1450]); assert.deepEqual(sayilar(''), []);
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nHepsi geçti');
process.exit(fail ? 1 : 0);
