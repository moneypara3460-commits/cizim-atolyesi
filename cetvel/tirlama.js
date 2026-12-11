// 🎤 Tırlama dinleyici: CNC frezede kesim sesinden tırlama (chatter) frekansını bulur, kararlı iş mili devri önerir. Saf hesap
// (tests/tirlama.test.mjs). Yöntem: kesim sesindeki tepeler iş mili frekansının (n/60) katlarına (diş geçiş frekansı n·z/60 ve
// katları dahil) uyuyorsa normaldir; bunlara uymayan, gürültünün çok üstünde güçlü bir tepe tırlamadır (kendi kendini besleyen
// titreşim, takım–iş parçası sisteminin doğal frekansına yakın). Kararlı devir: diş geçiş frekansı tırlama frekansının tam
// bölenine getirilir, n = 60·f_c / (z·(k+1)) (Smith–Tlusty kuralı; kararlılık loblarının tepeleri). Sesten tahmindir.
import { tepeler } from './spektrum.js?v=20261211a';

const tf = (v, d = 0) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '—');
// dB: belirgin = gürültü tabanının en az bu kadar üstü; tirlama = en güçlü uyumlu tepeden en çok bu kadar aşağıda;
// zayif = en güçlü sesten en çok bu kadar aşağıda (daha zayıfı pencere sızıntısı / uzak yan bant sayılır)
// sesli: bir kesim sesinin en az bu seviyede (dB, AnalyserNode ölçeği) olması gerekir. Tam ölçekli bir sinüs yaklaşık −15 dB,
// sessiz bir odada telefon mikrofonunun kendi gürültüsü bunun çok altındadır; bu eşiğin altındaki tepeler (pencere sızıntısı,
// ses kartı kırpıntısı) kesim sesi sayılmaz — yoksa neredeyse sessiz bir kayıttan "tırlama var" sonucu çıkabilir
export const ESIK = { belirgin: 15, tirlama: 6, zayif: 30, sesli: -70 };

// devir aralığı yazımı: iş mili devri aralığın dışındaysa (ör. 5000 – 6000 yerine 5 – 6 yazılmış) uyarı metni, değilse null
export function aralikHata(n, nmin = 0, nmax = Infinity) {
  const a = nmin > 0 ? nmin : 0, b = nmax > 0 && Number.isFinite(nmax) ? nmax : Infinity;
  if (!(n > 0) || (a === 0 && b === Infinity)) return null;
  if (b <= a || n < a || n > b) return `İş mili devri (${tf(n)} d/dk) makinenin devir aralığının (${a ? tf(a) : '—'} – ${b < Infinity ? tf(b) : '—'}) dışında: aralığı d/dk olarak yaz (ör. 5000 – 12000) ya da boş bırak.`;
  return null;
}

// ses spektrumu: f (Hz), dB (her kutu, güç ortalaması). fmin/fmax: incelenen bant
export function cozumle(sp, { n, z, nmin = 0, nmax = Infinity, bos = null, fmin = 50, fmax = 8000 } = {}) {
  if (!(n > 0) || !(z >= 1)) return { hata: 'İş mili devrini ve takımın diş (ağız) sayısını gir' };
  const ah = aralikHata(n, nmin, nmax); if (ah) return { hata: ah };
  if (!sp || !sp.f || sp.f.length < 16) return { hata: 'Ses kaydı yok' };
  const df = sp.f[1] - sp.f[0], fmx = Math.min(fmax, sp.f[sp.f.length - 1]);
  const A = Float64Array.from(sp.dB, (d) => 10 ** (d / 20));
  const bant = []; for (let k = 0; k < sp.f.length; k++) if (sp.f[k] >= fmin && sp.f[k] <= fmx) bant.push(sp.dB[k]);
  bant.sort((a, b) => a - b);
  const taban = bant[bant.length >> 1];
  const T = tepeler({ f: sp.f, A, df }, { fmin, fmax: fmx, n: 24, ayrik: 2 * df })
    .map((t) => ({ f: t.f, dB: 20 * Math.log10(Math.max(t.A, 1e-12)), k: t.k }));
  const fSp = n / 60, ftp = fSp * z, tol = (f) => Math.min(Math.max(2.5 * df, 0.005 * f), 0.3 * fSp);   // yüksek katlarda bile iki kat arasının yarısından dar
  const bosDB = (f) => { if (!bos) return -Infinity; let k = Math.round((f - bos.f[0]) / (bos.f[1] - bos.f[0])); k = Math.max(0, Math.min(bos.f.length - 1, k)); let m = -Infinity; for (let j = Math.max(0, k - 2); j <= Math.min(bos.f.length - 1, k + 2); j++) m = Math.max(m, bos.dB[j]); return m; };
  for (const t of T) {
    const h = Math.round(t.f / fSp);
    t.uyumlu = h >= 1 && Math.abs(t.f - h * fSp) <= tol(t.f);
    t.dis = t.uyumlu && h % z === 0 ? h / z : 0;     // diş geçiş frekansının katı
    t.arka = !t.uyumlu && bosDB(t.f) >= t.dB - 6;   // boşta da var: makinenin / ortamın sesi
    t.ust = t.dB - taban;
  }
  // pencere sızıntısı / yan bant: çok daha güçlü bir tepenin hemen yanındaki küçük tepe ayrı bir ses değildir
  for (const t of T) t.sizinti = T.some((u) => u !== t && Math.abs(u.f - t.f) <= 12 * df && u.dB - t.dB >= 20);
  const uy = T.filter((t) => t.uyumlu), enUy = uy.length ? Math.max(...uy.map((t) => t.dB)) : -Infinity;
  const enG = T.length ? Math.max(...T.map((t) => t.dB)) : -Infinity;
  const aday = T.filter((t) => !t.uyumlu && !t.arka && !t.sizinti && t.ust >= ESIK.belirgin && t.dB >= enG - ESIK.zayif).sort((a, b) => b.dB - a.dB)[0] || null;
  // kesim sesi var mı: kesim, diş geçiş frekansında (ya da katlarında) gürültünün belirgin üstünde bir ses çıkarır; boşta da olan
  // ses (ortam, şebeke uğultusu) sayılmaz. Yoksa sessiz ortam ya da yanlış devir / ağız sayısı: tırlama hakkında bir şey söylenemez
  const kesimVar = T.some((t) => t.dis >= 1 && t.ust >= ESIK.belirgin && t.dB >= ESIK.sesli && !(bos && bosDB(t.f) >= t.dB - 6));
  if (!kesimVar) return { n, z, fSp, ftp, taban, tepeler: T, aday: null, durum: 'sessiz', oneriler: [], nmin, nmax, df, bosVar: !!bos };
  const durum = !aday ? 'yok' : aday.dB >= enUy - ESIK.tirlama ? 'tirlama' : 'supheli';
  let oneriler = [];
  if (aday) {
    const fc = aday.f, L = [];
    for (let k = 0; k < 400; k++) { const nk = 60 * fc / (z * (k + 1)); if (nk < nmin) break; if (nk <= nmax) L.push({ n: nk, k: k + 1 }); }
    const ust = L.filter((x) => x.n > n).sort((a, b) => a.n - b.n)[0], alt = L.filter((x) => x.n < n).sort((a, b) => b.n - a.n)[0];
    oneriler = [ust, alt].filter(Boolean).map((x) => ({ ...x, n: Math.round(x.n), ftp: x.n * z / 60, yuzde: (x.n - n) / n * 100 }));
    if (L.length && L[0].n > n && !oneriler.some((o) => o.k === L[0].k)) oneriler.push({ ...L[0], n: Math.round(L[0].n), ftp: L[0].n * z / 60, yuzde: (L[0].n - n) / n * 100, enYuksek: true });
  }
  return { n, z, fSp, ftp, taban, tepeler: T, aday, durum, oneriler, nmin, nmax, df };
}

export function rapor(r) {
  const K = [], ok = (gecti, duzey, metin) => K.push({ ok: gecti, duzey, metin });
  if (!r || r.hata) return K;
  ok(true, 'bilgi', `İş mili ${tf(r.n)} d/dk = ${tf(r.fSp, 1)} Hz; diş geçiş frekansı ${tf(r.ftp, 1)} Hz (${r.z} ağız). Çözünürlük ${tf(r.df, 1)} Hz.`);
  if (r.durum === 'sessiz') { ok(false, 'uyari', `Kesim sesi algılanmadı: diş geçiş frekansında (${tf(r.ftp)} Hz) ve katlarında belirgin ses yok${r.bosVar ? ', kesim sesi boştaki sesten ayırt edilemedi' : ''}. Tırlama değerlendirilemez. Makine keserken dinlet, telefonu tezgâha yaklaştır (talaş ve sıvıdan uzak); iş mili devrinin ve ağız sayısının doğru yazıldığını kontrol et.`); return K; }
  if (r.durum === 'yok') { ok(true, 'ok', 'Tırlama izi yok: güçlü tepeler iş mili ve diş geçiş frekansının katlarında (normal kesim sesi).'); return K; }
  const a = r.aday;
  if (r.durum === 'tirlama') ok(false, 'hata', `TIRLAMA: ${tf(a.f)} Hz'te devir katlarına uymayan güçlü ses (gürültünün ${tf(a.ust)} dB üstünde). Takım yüzeyi dalgalı bırakır, kesici ucu çabuk kırar.`);
  else ok(false, 'uyari', `Olası tırlama başlangıcı: ${tf(a.f)} Hz'te devir katlarına uymayan ses (gürültünün ${tf(a.ust)} dB üstünde, kesim sesinden zayıf). Yüzeyde dalga izi varsa tırlamadır.`);
  if (r.oneriler.length) for (const o of r.oneriler) ok(true, 'ok', `Önerilen devir ${tf(o.n)} d/dk (${o.yuzde >= 0 ? '+' : ''}${tf(o.yuzde)}%)${o.enYuksek ? ' — aralıktaki en yüksek kararlı lob, genelde en sağlamı' : ''}: diş geçişi ${tf(o.ftp, 1)} Hz = tırlama frekansı / ${o.k}. İlerlemeyi (mm/dk) aynı diş başı talaşı koruyacak şekilde orantılı değiştir.`);
  else ok(false, 'uyari', 'Makinenin devir aralığında kararlı devir bulunamadı: paso derinliğini azalt, takımı daha kısa bağla (sarkma) ya da daha rijit takım kullan.');
  ok(true, 'bilgi', 'Öneri sesten tahmindir: önerilen devirde kısa bir deneme kesimi yapıp yeniden dinlet. Yeni devirde de tırlarsa paso derinliğini azalt.');
  return K;
}
