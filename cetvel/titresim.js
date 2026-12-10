// 〰 Rezonans avcısı: telefonun ivme sensörüyle makine titreşimi. Saf hesap (tests/titresim.test.mjs).
// Darbe testi: makine dururken telefon gövdeye konur, gövdeye bir kez vurulur; sönen titreşimin spektrumundaki tepe doğal frekanstır,
//   yarım güç bant genişliği sönüm oranını verir. Çalışırken ölçüm: spektrum tepeleri devir katlarıyla (1× dengesizlik, 2× hizasızlık /
//   gevşeklik — olası nedenler) eşleştirilir. Sonra doğal frekans çalışma devirleriyle ve modeldeki (Geleceğimi Göster) frekanslarla karşılaştırılır.
// Tarayıcı sensörü saniyede ~60 ölçüm verir (Chrome üst sınırı): ölçülebilen bant fs/2'ye (~30 Hz = 1800 d/dk) kadardır;
//   daha hızlı titreşim katlanarak (yanlış frekansta) görünebilir — sonuçta açıkça yazılır.
import { spektrum, birlestir, tepeler, yarimGuc, katlanma, egilimsiz } from './spektrum.js?v=20261210a';

// fea.js resonance() ile aynı sınırlar (test eşitliği denetler): r = f_uyarı / f_n
export const SINIR = { kritik: [0.85, 1.15], uyari: [0.7, 1.4] };
export const seviye = (r) => (r > SINIR.kritik[0] && r < SINIR.kritik[1] ? 'kritik' : r > SINIR.uyari[0] && r < SINIR.uyari[1] ? 'uyari' : 'ok');
const tf = (v, d = 1) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '—');

// örnekler: [{ t (ms), x, y, z (m/s²) }] → düzgün aralıklı kabul (sensör sabit hızda üretir, teslim gecikmesi değişkendir)
export function hazirla(ornekler) {
  const n = ornekler.length;
  if (n < 32) return { hata: 'Yeterli ölçüm yok (' + n + ' örnek). Sensör veri vermiyor olabilir.' };
  const sure = (ornekler[n - 1].t - ornekler[0].t) / 1000;
  if (!(sure > 0.5)) return { hata: 'Ölçüm süresi çok kısa' };
  const fs = (n - 1) / sure, E = ['x', 'y', 'z'].map((k) => Float64Array.from(ornekler, (o) => +o[k] || 0));
  return { fs, sure, n, E };
}

// darbe testi: en büyük sapma darbe anı; öncesi gürültü düzeyi; sonrası sönen titreşim
export function darbe(o, { fmin = 1 } = {}) {
  if (o.hata) return o;
  const n = o.n, D = o.E.map(egilimsiz), mag = new Float64Array(n);
  for (let i = 0; i < n; i++) mag[i] = Math.hypot(D[0][i], D[1][i], D[2][i]);
  let ip = 0; for (let i = 1; i < n; i++) if (mag[i] > mag[ip]) ip = i;
  const once = Array.from(mag.slice(0, Math.max(0, ip - 3))).sort((a, b) => a - b), gurultu = once.length >= 10 ? once[Math.floor(once.length * 0.9)] : null;
  if (gurultu == null) return { ...o, hata: 'Darbe ölçümün başına çok yakın: "Ölç"e bastıktan sonra 1–2 saniye bekleyip vur' };
  if (mag[ip] < 5 * gurultu + 0.05) return { ...o, hata: 'Darbe algılanamadı: telefonu gövdeye sıkıca koy, tokmakla ya da avuçla bir kez sertçe vur' };
  const bas = ip + 1, kalan = n - bas;
  if (kalan / o.fs < 1) return { ...o, hata: 'Darbeden sonra en az 1 saniye ölçüm gerekiyor: daha erken vur ya da süreyi uzat' };
  const sp = birlestir(D.map((x) => spektrum(x.slice(bas), o.fs, { pencere: 'yok', pad: 8 })));
  const T = tepeler(sp, { fmin, fmax: 0.45 * o.fs, n: 4, ayrik: 1 });
  if (!T.length) return { ...o, hata: 'Spektrumda tepe bulunamadı' };
  const yg = yarimGuc(sp, T[0]);
  return { ...o, tur: 'darbe', sp, tepeler: T, fn: T[0].f, zeta: yg ? yg.zeta : null, darbeT: ip / o.fs, tepeA: mag[ip] };
}

// çalışırken: spektrum (Hann), RMS ivme; tepeler devir katlarıyla eşleştirilir
export function calisma(o, { devirler = [], fmin = 1 } = {}) {
  if (o.hata) return o;
  const D = o.E.map(egilimsiz);
  let s = 0; for (const x of D) for (const v of x) s += v * v;
  const rms = Math.sqrt(s / o.n);
  const sp = birlestir(D.map((x) => spektrum(x, o.fs, { pencere: 'hann', pad: 4 })));
  const T = tepeler(sp, { fmin, fmax: 0.48 * o.fs, n: 6, ayrik: 0.5 });
  const tol = (f) => Math.max(2 * sp.df, 0.03 * f);
  for (const t of T) {
    t.esles = [];
    for (const rpm of devirler) for (const [k, ne] of [[1, 'dengesizlik'], [2, 'hizasızlık / gevşeklik'], [3, 'gevşeklik']]) {
      const fe = k * rpm / 60, gor = fe < o.fs / 2 ? fe : katlanma(fe, o.fs);
      if (Math.abs(t.f - gor) <= tol(gor)) t.esles.push({ rpm, k, ne, katlanmis: fe >= o.fs / 2 });
    }
  }
  return { ...o, tur: 'calisma', sp, tepeler: T, rms };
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
    for (const t of r.tepeler.slice(0, 4)) {
      if (t.esles.length) { const e = t.esles[0]; ok(true, 'bilgi', `${tf(t.f, 1)} Hz tepe: ${tf(e.rpm, 0)} d/dk'nın ${e.k}× katı${e.katlanmis ? ' (katlanmış görünüyor)' : ''} — olası neden: ${e.ne}.`); }
      else ok(true, 'uyari', `${tf(t.f, 1)} Hz tepe hiçbir devrin katına uymuyor: yapısal rezonans ya da başka bir kaynak olabilir; makine dururken darbe testiyle doğal frekansa bak.`);
    }
    for (const rpm of devirler) if (rpm / 60 >= nyq) ok(true, 'uyari', `${tf(rpm, 0)} d/dk (${tf(rpm / 60, 1)} Hz) ölçülebilen bandın üstünde: 1× titreşimi ${tf(katlanma(rpm / 60, r.fs), 1)} Hz'te katlanmış görünebilir.`);
  }
  return K;
}
