// Düzenli ızgaradan en küçük kareler B-spline yüzey (tensör çarpımı, kıskaçlı düzgün düğümler).
// SurfaceCraft'ın yaklaşımı (kernel::nurbs::fit_grid + "toleransa uyan en küçük kontrol ağı") JS'te: sınırlı ve belirlenimci
// (OCCT GeomAPI_PointsToBSplineSurface gürültülü veride dakikalarca sürebiliyor; telefonda kabul edilemez).
// Saf hesap; OCCT yüzeyi bu kutuplardan kurar (scan/serbest-occt.js). Birimler mm.

// kıskaçlı düzgün düğüm vektörü (tam): n kontrol noktası, derece p
export function dugumler(n, p) {
  const k = [];
  for (let i = 0; i <= p; i++) k.push(0);
  for (let i = 1; i < n - p; i++) k.push(i / (n - p));
  for (let i = 0; i <= p; i++) k.push(1);
  return k;
}
// Cox–de Boor: t'deki n temel fonksiyonun değerleri
export function temel(t, n, p, k) {
  const N = new Float64Array(n);
  let s = p; while (s < n - 1 && t >= k[s + 1]) s++;   // t ∈ [k_s, k_{s+1})  (t = 1 → son açıklık)
  const loc = new Float64Array(p + 1); loc[0] = 1;
  const sol = new Float64Array(p + 1), sag = new Float64Array(p + 1);
  for (let j = 1; j <= p; j++) {
    sol[j] = t - k[s + 1 - j]; sag[j] = k[s + j] - t;
    let kalan = 0;
    for (let r = 0; r < j; r++) { const d = sag[r + 1] + sol[j - r]; const tmp = d ? loc[r] / d : 0; loc[r] = kalan + sag[r + 1] * tmp; kalan = sol[j - r] * tmp; }
    loc[j] = kalan;
  }
  for (let j = 0; j <= p; j++) N[s - p + j] = loc[j];
  return N;
}
// m parametrede (düzgün, 0..1) n×… en küçük kareler izdüşüm matrisi X (n×m): kutup = X · veri
function izdusum(m, n, p) {
  const k = dugumler(n, p), B = [];
  for (let i = 0; i < m; i++) B.push(temel(m === 1 ? 0 : i / (m - 1), n, p, k));
  const A = new Float64Array(n * n);
  for (const r of B) for (let a = 0; a < n; a++) if (r[a]) for (let b = 0; b < n; b++) A[a * n + b] += r[a] * r[b];
  let iz = 0; for (let a = 0; a < n; a++) iz += A[a * n + a];
  for (let a = 0; a < n; a++) A[a * n + a] += 1e-10 * (iz / n);   // sayısal kararlılık (Tikhonov, ihmal edilebilir)
  // Cholesky
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j]; for (let q = 0; q < j; q++) s -= L[i * n + q] * L[j * n + q];
    if (i === j) { if (!(s > 0)) throw new Error('B-spline denklem sistemi tekil'); L[i * n + i] = Math.sqrt(s); } else L[i * n + j] = s / L[j * n + j];
  }
  const X = new Float64Array(n * m);
  const y = new Float64Array(n), x = new Float64Array(n);
  for (let c = 0; c < m; c++) {
    for (let i = 0; i < n; i++) { let s = B[c][i]; for (let q = 0; q < i; q++) s -= L[i * n + q] * y[q]; y[i] = s / L[i * n + i]; }
    for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let q = i + 1; q < n; q++) s -= L[q * n + i] * x[q]; x[i] = s / L[i * n + i]; }
    for (let i = 0; i < n; i++) X[i * m + c] = x[i];
  }
  return { X, B, k };
}

// G: düz dizi (nu × nv × 3, i u yönünde). Döner { ncu, ncv, p, kutuplar (ncu×ncv×3), uDugum, vDugum, izgaraMax, izgaraRms }
export function bsplineUydur(G, nu, nv, { derece = 3, tol = 0.05, enCok = 40 } = {}) {
  const p = Math.max(1, Math.min(5, derece | 0));
  if (!(nu >= p + 1 && nv >= p + 1) || G.length !== nu * nv * 3) throw new Error('Izgara B-spline için çok küçük');
  // kontrol noktası, ızgara düğümünün en çok %60'ı: ızgarayı enterpolasyonla geçen ağ düğümler arasında dalgalanır
  const sinir = [Math.max(p + 1, Math.min(Math.floor(nu * 0.6), enCok)), Math.max(p + 1, Math.min(Math.floor(nv * 0.6), enCok))];
  const adimlar = [4, 6, 8, 11, 15, 20, 26, 33, 40, 50, 60].map((n) => Math.max(n, p + 1));
  let son = null;
  for (const n0 of adimlar) {
    const ncu = Math.min(n0, sinir[0]), ncv = Math.min(n0, sinir[1]);
    if (son && son.ncu === ncu && son.ncv === ncv) break;
    const U = izdusum(nu, ncu, p), V = izdusum(nv, ncv, p);
    // kutuplar = Xu · G · Xvᵀ (her koordinat)
    const ara = new Float64Array(ncu * nv * 3);
    for (let a = 0; a < ncu; a++) for (let j = 0; j < nv; j++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let i = 0; i < nu; i++) s += U.X[a * nu + i] * G[(i * nv + j) * 3 + c]; ara[(a * nv + j) * 3 + c] = s;
    }
    const P = new Float64Array(ncu * ncv * 3);
    for (let a = 0; a < ncu; a++) for (let b = 0; b < ncv; b++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let j = 0; j < nv; j++) s += V.X[b * nv + j] * ara[(a * nv + j) * 3 + c]; P[(a * ncv + b) * 3 + c] = s;
    }
    // ızgara düğümlerinde hata
    let mx = 0, sq = 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [0, 0, 0];
      for (let a = 0; a < ncu; a++) { const ba = U.B[i][a]; if (!ba) continue; for (let b = 0; b < ncv; b++) { const w = ba * V.B[j][b]; if (!w) continue; for (let c = 0; c < 3; c++) q[c] += w * P[(a * ncv + b) * 3 + c]; } }
      const k = (i * nv + j) * 3, d = Math.hypot(q[0] - G[k], q[1] - G[k + 1], q[2] - G[k + 2]);
      if (d > mx) mx = d; sq += d * d;
    }
    son = { ncu, ncv, p, kutuplar: P, uDugum: U.k, vDugum: V.k, izgaraMax: mx, izgaraRms: Math.sqrt(sq / (nu * nv)) };
    if (mx <= tol * 0.5) break;   // yeniden örnekleme (MLS) hatası da noktalara eklenir: ızgarada payın yarısı
  }
  return son;
}

// tam düğüm vektörü → (tekil düğümler, katlar)
export function katlar(k) {
  const u = [], m = [];
  for (const x of k) { if (u.length && Math.abs(x - u[u.length - 1]) < 1e-14) m[m.length - 1]++; else { u.push(x); m.push(1); } }
  return { u, m };
}
