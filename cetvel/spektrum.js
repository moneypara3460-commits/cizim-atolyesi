// Telefon sensörlerinden ölçüm: ortak sinyal işleme (FFT, genlik spektrumu, tepe bulma). Saf hesap (tests/spektrum.test.mjs).

// yerinde radix-2 FFT (re, im: Float64Array, uzunluk 2'nin kuvveti)
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
export const ikiKuvvet = (n) => { let p = 1; while (p < n) p <<= 1; return p; };

// doğrusal eğilim ve ortalama çıkarılır (yer çekimi ve sensör kayması)
export function egilimsiz(x) {
  const n = x.length; if (n < 2) return Float64Array.from(x);
  let st = 0, sx = 0, stt = 0, stx = 0;
  for (let i = 0; i < n; i++) { st += i; sx += x[i]; stt += i * i; stx += i * x[i]; }
  const b = (n * stx - st * sx) / (n * stt - st * st || 1), a = (sx - b * st) / n, y = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = x[i] - a - b * i;
  return y;
}

// tek taraflı genlik spektrumu. pencere: 'hann' (sürekli titreşim) ya da 'yok' (sönen darbe sinyali). pad: sıfır doldurma katı
// A[k]: o frekanstaki sinüsün genliği (pencere kazancı düzeltilmiş). f[k] = k·fs/N
export function spektrum(x0, fs, { pencere = 'hann', pad = 4 } = {}) {
  const x = egilimsiz(x0), n = x.length, N = ikiKuvvet(Math.max(8, n * pad));
  const re = new Float64Array(N), im = new Float64Array(N);
  let sw = 0;
  for (let i = 0; i < n; i++) { const w = pencere === 'hann' ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)) : 1; re[i] = x[i] * w; sw += w; }
  fft(re, im);
  const m = N / 2 + 1, f = new Float64Array(m), A = new Float64Array(m);
  for (let k = 0; k < m; k++) { f[k] = k * fs / N; A[k] = (k === 0 || k === N / 2 ? 1 : 2) * Math.hypot(re[k], im[k]) / (sw || 1); }
  return { f, A, df: fs / N, fs, n };
}
// birkaç eksenin spektrumu tek spektrumda (vektör toplamı): A = √(ΣA²)
export function birlestir(sp) {
  const A = new Float64Array(sp[0].A.length);
  for (const s of sp) for (let k = 0; k < A.length; k++) A[k] += s.A[k] * s.A[k];
  for (let k = 0; k < A.length; k++) A[k] = Math.sqrt(A[k]);
  return { ...sp[0], A };
}

// tepeler: yerel en büyükler, parabolik ara değer; büyükten küçüğe. fmin/fmax aralık, ayrik: iki tepe arası en az (Hz)
export function tepeler(sp, { fmin = 0, fmax = Infinity, n = 5, ayrik = 0, esik = 0 } = {}) {
  const { f, A, df } = sp, out = [];
  for (let k = 1; k < A.length - 1; k++) {
    if (f[k] < fmin || f[k] > fmax || !(A[k] > A[k - 1] && A[k] >= A[k + 1]) || A[k] <= esik) continue;
    const a = A[k - 1], b = A[k], c = A[k + 1], den = a - 2 * b + c, p = den ? 0.5 * (a - c) / den : 0;
    out.push({ f: f[k] + p * df, A: b - 0.25 * (a - c) * p, k });
  }
  out.sort((x, y) => y.A - x.A);
  const sec = [];
  for (const t of out) { if (sec.length >= n) break; if (sec.every((s) => Math.abs(s.f - t.f) >= ayrik)) sec.push(t); }
  return sec;
}
// yarım güç bant genişliği (A/√2 noktaları, doğrusal ara değer): sönüm oranı ζ ≈ (f2 − f1) / (2 f0). Bulunamazsa null
export function yarimGuc(sp, tepe) {
  const { f, A } = sp, h = tepe.A / Math.SQRT2;
  let i = tepe.k, j = tepe.k;
  while (i > 0 && A[i] > h) i--;
  while (j < A.length - 1 && A[j] > h) j++;
  if (i === 0 || j === A.length - 1 || A[i] > h || A[j] > h) return null;
  const f1 = f[i] + (h - A[i]) / (A[i + 1] - A[i]) * (f[i + 1] - f[i]), f2 = f[j - 1] + (A[j - 1] - h) / (A[j - 1] - A[j]) * (f[j] - f[j - 1]);
  return { f1, f2, zeta: (f2 - f1) / (2 * tepe.f) };
}
// fs ile örneklenen f frekansının görüneceği frekans (katlanma)
export const katlanma = (f, fs) => Math.abs(f - fs * Math.round(f / fs));
// spektrumun ortanca (gürültü) düzeyi, aralıkta
export function ortanca(sp, fmin = 0, fmax = Infinity) {
  const v = []; for (let k = 0; k < sp.A.length; k++) if (sp.f[k] >= fmin && sp.f[k] <= fmax) v.push(sp.A[k]);
  v.sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0;
}
