// 〰 Rezonans avcısı: telefonun ivme sensörüyle makine titreşimi. Saf hesap (tests/titresim.test.mjs).
// Darbe testi: makine dururken telefon gövdeye konur, gövdeye bir kez vurulur; sönen titreşimin spektrumundaki tepe doğal frekanstır,
//   yarım güç bant genişliği sönüm oranını verir. Çalışırken ölçüm: spektrum tepeleri devir katlarıyla (1× dengesizlik, 2× hizasızlık /
//   gevşeklik — olası nedenler) eşleştirilir. Sonra doğal frekans çalışma devirleriyle ve modeldeki (Geleceğimi Göster) frekanslarla karşılaştırılır.
// Tarayıcı sensörü saniyede ~60 ölçüm verir (Chrome üst sınırı): ölçülebilen bant fs/2'ye (~30 Hz = 1800 d/dk) kadardır;
//   daha hızlı titreşim katlanarak (yanlış frekansta) görünebilir — sonuçta açıkça yazılır.
import { spektrum, birlestir, tepeler, yarimGuc, katlanma, egilimsiz, ortanca } from './spektrum.js?v=20261211a';

// Geçerlilik sınırları (gerçek telefonda elde tutulan ölçüm sonuç üretmesin diye):
//  hareket: yerçekimi yönü 1 sn'lik pencereler arasında bundan çok değişirse telefon elde ya da kayıyor demektir (°)
//  donme: jiroskop varsa dönme hızının RMS'i bundan büyükse telefon elde / sabit değil (°/sn; gövdeye bantlı telefonda ~0)
//  sonum: darbeden sonraki ilk saniyenin titreşimi, darbe öncesi düzeyin en az bu katı olmalı (yoksa sönen salınım yok)
//  belirgin: tepe spektrumun ortanca (gürültü) düzeyinin en az bu katı olmalı
//  sessiz: çalışırken toplam titreşim bundan azsa telefon sensörünün gürültüsü düzeyindedir (m/s², RMS)
export const GECERLI = { hareket: 2, donme: 6, belirgin: 6, sessiz: 0.03, sonum: 3 };

// fea.js resonance() ile aynı sınırlar (test eşitliği denetler): r = f_uyarı / f_n
export const SINIR = { kritik: [0.85, 1.15], uyari: [0.7, 1.4] };
export const seviye = (r) => (r > SINIR.kritik[0] && r < SINIR.kritik[1] ? 'kritik' : r > SINIR.uyari[0] && r < SINIR.uyari[1] ? 'uyari' : 'ok');
const tf = (v, d = 1) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '—');

// örnekler: [{ t (ms), x, y, z (m/s²) }] → düzgün aralıklı kabul (sensör sabit hızda üretir, teslim gecikmesi değişkendir)
export function hazirla(ornekler) {
  const n = ornekler.length;
  if (n < 32) return { hata: 'Yeterli ölçüm yok (' + n + ' örnek). Sensör veri vermiyor olabilir.' };
  if (!((ornekler[n - 1].t - ornekler[0].t) / 1000 > 0.5)) return { hata: 'Ölçüm süresi çok kısa' };
  // örnekleme hızı: zaman damgası ~ sıra doğrusunun eğimi (en küçük kareler). Olaylar sayfaya topluca / gecikmeli teslim
  // edilebildiği için (yoğun işlemci, ilk ve son olayın gecikmesi) yalnız ilk ve son damgadan hesaplamak frekansı kaydırır
  let si = 0, st = 0; for (let i = 0; i < n; i++) { si += i; st += ornekler[i].t; }
  const mi = si / n, mt = st / n; let sit = 0, sii = 0;
  for (let i = 0; i < n; i++) { sit += (i - mi) * (ornekler[i].t - mt); sii += (i - mi) ** 2; }
  const adim = sit / sii;   // ms / örnek
  if (!(adim > 0)) return { hata: 'Ölçüm süresi çok kısa' };
  const fs = 1000 / adim, sure = (n - 1) / fs, E = ['x', 'y', 'z'].map((k) => Float64Array.from(ornekler, (o) => +o[k] || 0));
  // jiroskop (dönme hızı, °/sn): her örnekte varsa
  const W = ornekler.every((o) => Array.isArray(o.r) && o.r.every(Number.isFinite)) ? [0, 1, 2].map((k) => Float64Array.from(ornekler, (o) => o.r[k])) : null;
  return { fs, sure, n, E, W };
}

// telefon ölçüm sırasında hareket etti mi: 1 sn'lik pencerelerde ivmenin (yerçekiminin) yönü ortanca yönden en çok kaç derece
// saptı. Pencere değeri eksen başına ortancadır: makine titreşimi (3 Hz ve üstü) ve darbe sonrası salınım ortancayı kaydırmaz, elin
// yavaş hareketi kaydırır. haric: [i0, i1) aralığına değen pencereler atlanır (darbe anı). Yerçekimsiz veri denetlenemez → null
export function egimDegisimi(o, haric = null) {
  const w = Math.max(4, Math.round(o.fs * 1)), V = [];
  const ort = (a) => { const b = Array.from(a).sort((p, q) => p - q); return b[b.length >> 1]; };
  for (let i = 0; i + w <= o.n; i += w) {
    if (haric && i < haric[1] && i + w > haric[0]) continue;
    V.push([0, 1, 2].map((k) => ort(o.E[k].subarray(i, i + w))));
  }
  if (V.length < 2) return null;
  const ref = [0, 1, 2].map((k) => ort(V.map((v) => v[k]))), rg = Math.hypot(...ref);
  if (!(rg > 5)) return null;
  let mx = 0;
  for (const v of V) { const g = Math.hypot(...v); if (!(g > 0)) continue; const c = (v[0] * ref[0] + v[1] * ref[1] + v[2] * ref[2]) / (g * rg); mx = Math.max(mx, Math.acos(Math.min(1, Math.max(-1, c))) * 180 / Math.PI); }
  return mx;
}
// jiroskop: dönme hızının RMS'i (°/sn), haric aralığı dışında; jiroskop yoksa null
export function donmeHizi(o, haric = null) {
  if (!o.W) return null;
  let s = 0, m = 0;
  for (let i = 0; i < o.n; i++) { if (haric && i >= haric[0] && i < haric[1]) continue; s += o.W[0][i] ** 2 + o.W[1][i] ** 2 + o.W[2][i] ** 2; m++; }
  return m ? Math.sqrt(s / m) : null;
}
function hareketVar(o, haric) {
  const d = donmeHizi(o, haric);
  if (d != null && d > GECERLI.donme) return `dönme hızı ${tf(d, 1)}°/sn`;
  const a = egimDegisimi(o, haric);
  if (a != null && a > GECERLI.hareket) return `eğimi ${tf(a, 1)}° değişti`;
  return null;
}
const hareketHata = (ne, darbeMi) => `Telefon ölçüm sırasında hareket etti (${ne}): elde tutarak ölçülmez, elin titremesi makinenin titreşimi sanılır. Telefonu makinenin gövdesine düz koy, gerekirse bantla; ${darbeMi ? 'vurduktan sonra' : 'ölçüm boyunca'} telefona dokunma.`;

// darbe testi: en büyük sapma darbe anı; öncesi gürültü düzeyi; sonrası sönen titreşim
export function darbe(o, { fmin = 1 } = {}) {
  if (o.hata) return o;
  const n = o.n, D = o.E.map(egilimsiz), mag = new Float64Array(n);
  for (let i = 0; i < n; i++) mag[i] = Math.hypot(D[0][i], D[1][i], D[2][i]);
  let ip = 0; for (let i = 1; i < n; i++) if (mag[i] > mag[ip]) ip = i;
  const once = Array.from(mag.slice(0, Math.max(0, ip - 3))).sort((a, b) => a - b), gurultu = once.length >= 10 ? once[Math.floor(once.length * 0.9)] : null;
  const hv = hareketVar(o, [ip - Math.round(0.25 * o.fs), ip + Math.round(0.5 * o.fs)]);
  if (hv) return { ...o, hata: hareketHata(hv, true), hareket: true };
  if (gurultu == null) return { ...o, hata: 'Darbe ölçümün başına çok yakın: "Ölç"e bastıktan sonra 1–2 saniye bekleyip vur' };
  if (mag[ip] < 5 * gurultu + 0.05) return { ...o, hata: 'Darbe algılanamadı: telefonu gövdeye sıkıca koy, tokmakla ya da avuçla bir kez sertçe vur' };
  const bas = ip + 1, kalan = n - bas;
  if (kalan / o.fs < 1) return { ...o, hata: 'Darbeden sonra en az 1 saniye ölçüm gerekiyor: daha erken vur ya da süreyi uzat' };
  // sönen salınım: darbeden sonraki ilk saniye, darbe öncesinin belirgin üstünde olmalı (elde tutulan telefonda el hareketi sürer)
  const rmsAra = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += mag[i] * mag[i]; return Math.sqrt(t / Math.max(1, b - a)); };
  const onceR = rmsAra(0, Math.max(1, ip - 3)), sonraR = rmsAra(bas + 1, Math.min(n, bas + 1 + Math.round(o.fs)));
  if (sonraR < GECERLI.sonum * onceR + 0.02) return { ...o, hata: `Darbeden sonra sönen bir titreşim yok (darbeden önceki düzeyin yalnız ${tf(sonraR / Math.max(onceR, 1e-9), 1)} katı): doğal frekans bulunamadı. Telefon elde ya da gövdeye sıkı oturmamış olabilir; telefonu makinenin gövdesine koy ya da bantla, tokmakla sertçe vur.` };
  const sp = birlestir(D.map((x) => spektrum(x.slice(bas), o.fs, { pencere: 'yok', pad: 8 })));
  const T = tepeler(sp, { fmin, fmax: 0.45 * o.fs, n: 4, ayrik: 1 });
  if (!T.length) return { ...o, hata: 'Spektrumda tepe bulunamadı' };
  // sönen titreşim yoksa (telefon masada, gövde çok rijit ya da doğal frekans ölçülebilen bandın üstünde) tepe gürültüden ibarettir
  const zemin = ortanca(sp, fmin, 0.45 * o.fs), oran = zemin > 0 ? T[0].A / zemin : Infinity;
  if (oran < GECERLI.belirgin) return { ...o, hata: `Darbeden sonra belirgin bir titreşim kalmadı (en güçlü tepe gürültünün yalnız ${tf(oran, 1)} katı): doğal frekans bulunamadı. Telefon gövdeye sıkı oturmamış olabilir ya da gövdenin doğal frekansı ${tf(o.fs / 2, 0)} Hz'in üstünde (telefonla ölçülemez). Telefonu gövdeye bantla, tokmakla daha sert vur.`, oran };
  const yg = yarimGuc(sp, T[0]);
  return { ...o, tur: 'darbe', sp, tepeler: T, fn: T[0].f, zeta: yg ? yg.zeta : null, darbeT: ip / o.fs, tepeA: mag[ip] };
}

// çalışırken: spektrum (Hann), RMS ivme; tepeler devir katlarıyla eşleştirilir
export function calisma(o, { devirler = [], fmin = 1 } = {}) {
  if (o.hata) return o;
  const hv = hareketVar(o, null);
  if (hv) return { ...o, hata: hareketHata(hv, false), hareket: true };
  const D = o.E.map(egilimsiz);
  let s = 0; for (const x of D) for (const v of x) s += v * v;
  const rms = Math.sqrt(s / o.n);
  const sp = birlestir(D.map((x) => spektrum(x, o.fs, { pencere: 'hann', pad: 4 })));
  // sensör gürültüsü düzeyinde titreşimde tepe aranmaz; aranınca da yalnız gürültünün belirgin üstündekiler
  const zemin = ortanca(sp, fmin, 0.48 * o.fs), sessiz = rms < GECERLI.sessiz;
  const T = sessiz ? [] : tepeler(sp, { fmin, fmax: 0.48 * o.fs, n: 6, ayrik: 0.5 }).filter((t) => t.A >= GECERLI.belirgin * zemin);
  const tol = (f) => Math.max(2 * sp.df, 0.03 * f);
  for (const t of T) {
    t.esles = [];
    for (const rpm of devirler) for (const [k, ne] of [[1, 'dengesizlik'], [2, 'hizasızlık / gevşeklik'], [3, 'gevşeklik']]) {
      const fe = k * rpm / 60, gor = fe < o.fs / 2 ? fe : katlanma(fe, o.fs);
      if (Math.abs(t.f - gor) <= tol(gor)) t.esles.push({ rpm, k, ne, katlanmis: fe >= o.fs / 2 });
    }
  }
  return { ...o, tur: 'calisma', sp, tepeler: T, rms, sessiz };
}

// doğal frekans(lar)ın çalışma devirleri ve model frekanslarıyla karşılaştırılması
export function degerlendir(r, { devirler = [], model = [] } = {}) {
  const K = [], ok = (gecti, duzey, metin) => K.push({ ok: gecti, duzey, metin });
  if (!r || r.hata) return K;
  const nyq = r.fs / 2;
  ok(true, 'bilgi', `Sensör saniyede ${tf(r.fs, 0)} ölçüm verdi (${tf(r.sure, 1)} sn): ${tf(nyq, 0)} Hz'e (${tf(nyq * 60, 0)} d/dk) kadar ölçülebilir; frekans çözünürlüğü ${tf(1 / r.sure, 2)} Hz.`);
  if (r.tur === 'darbe') {
    ok(true, 'bilgi', `Ölçülen doğal frekans ${tf(r.fn, 1)} Hz (${tf(r.fn * 60, 0)} d/dk)` + (r.zeta != null ? `, sönüm oranı yaklaşık %${tf(r.zeta * 100, 1)}` : '') + (r.tepeler.length > 1 ? `. Diğer tepeler: ${r.tepeler.slice(1).map((t) => tf(t.f, 1) + ' Hz').join(', ')}` : '') + '.');
    const fns = r.tepeler.slice(0, 3).map((t) => t.f);
    for (const rpm of devirler) for (const k of [1, 2]) {
      const fe = k * rpm / 60;
      for (const fn of fns) {
        const sv = seviye(fe / fn); if (sv === 'ok') continue;
        const ne = `${tf(rpm, 0)} d/dk${k === 2 ? ' (2×)' : ''} = ${tf(fe, 1)} Hz, doğal frekans ${tf(fn, 1)} Hz'e`;
        ok(false, sv === 'kritik' ? 'hata' : 'uyari', sv === 'kritik' ? `${ne} %15'ten yakın: REZONANS. Bu devirde titreşim katlanarak büyür; devri değiştir ya da gövdeyi rijitleştir / kütle ekle (frekans kayar).` : `${ne} yakın (%30 içinde): titreşim büyüyebilir. Devri uzaklaştırmak ya da gövdeyi rijitleştirmek iyi olur.`);
      }
    }
    if (devirler.length && !K.some((c) => !c.ok)) ok(true, 'ok', `Çalışma devirleri (${devirler.map((d) => tf(d, 0)).join(', ')} d/dk) ölçülen doğal frekanslardan yeterince uzak.`);
    if (!devirler.length) ok(true, 'bilgi', 'Çalışma devrini yazarsan rezonans riski hesaplanır.');
    for (const m of model) {
      const fark = (r.fn - m) / m;
      if (Math.abs(fark) <= 0.5) ok(true, Math.abs(fark) <= 0.15 ? 'ok' : 'uyari', `Modelde hesaplanan ${tf(m, 1)} Hz ile ölçülen ${tf(r.fn, 1)} Hz arasındaki fark %${tf(fark * 100, 0)}` + (Math.abs(fark) <= 0.15 ? ': model gerçeğe uyuyor.' : ': bağlantılar (cıvata, kaynak, zemin) modeldekinden ' + (fark < 0 ? 'daha esnek' : 'daha rijit') + ' olabilir.'));
    }
  } else {
    ok(true, 'bilgi', `Toplam titreşim (RMS ivme, 0–${tf(nyq, 0)} Hz): ${tf(r.rms, 2)} m/s².`);
    if (r.sessiz) ok(true, 'bilgi', `Belirgin titreşim yok: ölçülen düzey telefon sensörünün kendi gürültüsü kadar (${tf(GECERLI.sessiz, 2)} m/s² altı). Makine çalışmıyor olabilir ya da titreşimi telefonun ölçebileceğinden düşük; telefonun gövdeye sıkı oturduğunu kontrol et.`);
    else if (!r.tepeler.length) ok(true, 'bilgi', 'Spektrumda gürültünün belirgin üstünde bir tepe yok: titreşim tek bir frekansta yoğunlaşmıyor.');
    for (const t of r.tepeler.slice(0, 4)) {
      if (t.esles.length) { const e = t.esles[0]; ok(true, 'bilgi', `${tf(t.f, 1)} Hz tepe: ${tf(e.rpm, 0)} d/dk'nın ${e.k}× katı${e.katlanmis ? ' (katlanmış görünüyor)' : ''} — olası neden: ${e.ne}.`); }
      else ok(false, 'uyari', `${tf(t.f, 1)} Hz tepe hiçbir devrin katına uymuyor: yapısal rezonans ya da başka bir kaynak olabilir; makine dururken darbe testiyle doğal frekansa bak.`);
    }
    for (const rpm of devirler) if (rpm / 60 >= nyq) ok(true, 'uyari', `${tf(rpm, 0)} d/dk (${tf(rpm / 60, 1)} Hz) ölçülebilen bandın üstünde: 1× titreşimi ${tf(katlanma(rpm / 60, r.fs), 1)} Hz'te katlanmış görünebilir.`);
  }
  return K;
}
