// Sapma haritası motoru (ağ tabanlı katman) — sözleşme 'olcum/1'.
// Tarama noktalarının referans modele (OCCT'nin ürettiği üçgen ağ) işaretli uzaklığını, istatistiğini, B-Rep yüzü
// bazında dökümünü ve kapsama oranını hesaplar. Saf hesap: DOM / ağ / dosya yok; telefonda ve Web Worker'da çalışır.
//
// Doğruluk sınırı: referans, OCCT'nin üçgenlediği ağdır. Düzlem yüzlerde ağ = kesin yüzey; eğri yüzlerde ağ ile gerçek
// yüzey arasındaki fark en çok meshToleranceMm (OCCT kiriş sapması) kadardır ve rapora belirsizlik bileşeni olarak
// yazılır. Kesin değer gerektiğinde scan/sapma-occt.js uzaklığı gerçek B-Rep üzerinde yeniden hesaplar.
//
// İşaret kuralı: + = nokta modelin dışında (fazla malzeme / model küçük), − = içeride (eksik malzeme).
// İşaret açı ağırlıklı sözde normal ile bulunur (Bærentzen & Aanæs, 2005): kapalı, yönlü ağda kesin doğrudur.

import { CONTRACT, UNIT, dikdortgenU } from './olcum-sozlesmesi.js';

const LEAF = 8;

// ---------- referans ağın hazırlanması ----------
// positions: Float32Array|Float64Array (x,y,z...), index: Uint32Array (üçgen köşe dizinleri),
// groups?: [{start, count, face}] (OCCT mesh() çıktısı: index dizisinde start/count → B-Rep yüz numarası)
// meshToleranceMm: ağı üreten OCCT kiriş sapması (bilinmiyorsa null → rapor 'bilinmiyor' der)
export function referansHazirla({ positions, index, groups = null, meshToleranceMm = null } = {}) {
  if (!positions || !index || index.length < 3 || index.length % 3) throw new Error('referans ağ: positions ve index (üçgen) gerekli');
  const nT = index.length / 3;
  // 1) köşe kaynaştırma: OCCT her yüz için ayrı köşe üretir; sözde normaller için yüzler arası komşuluk gerekli
  const nV0 = positions.length / 3;
  let ext = 0;
  for (let i = 0; i < positions.length; i++) ext = Math.max(ext, Math.abs(positions[i]));
  const q = Math.max(ext, 1) * 1e-7;          // kaynaştırma ızgarası (göreli 1e-7)
  const map = new Map(), remap = new Int32Array(nV0), V = [];
  for (let i = 0; i < nV0; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const key = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q);
    let id = map.get(key);
    if (id === undefined) { id = V.length / 3; map.set(key, id); V.push(x, y, z); }
    remap[i] = id;
  }
  const P = Float64Array.from(V), nV = P.length / 3;
  const T = new Int32Array(nT * 3);
  for (let i = 0; i < nT * 3; i++) T[i] = remap[index[i]];
  // 2) yüz normalleri, alanlar, sözde normaller
  const FN = new Float64Array(nT * 3), A = new Float64Array(nT);
  const VN = new Float64Array(nV * 3), edgeN = new Map(), yonlu = new Map();
  let hacim6 = 0;
  const ek = (a, b) => (a < b ? a * nV + b : b * nV + a);
  let degenerate = 0;
  for (let t = 0; t < nT; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    A[t] = l / 2;
    // işaretli hacim (ıraksama teoremi): a · (b × c), toplam / 6
    hacim6 += P[a * 3] * (P[b * 3 + 1] * P[c * 3 + 2] - P[b * 3 + 2] * P[c * 3 + 1]) - P[a * 3 + 1] * (P[b * 3] * P[c * 3 + 2] - P[b * 3 + 2] * P[c * 3]) + P[a * 3 + 2] * (P[b * 3] * P[c * 3 + 1] - P[b * 3 + 1] * P[c * 3]);
    if (l < 1e-18) { degenerate++; continue; }
    nx /= l; ny /= l; nz /= l;
    FN[t * 3] = nx; FN[t * 3 + 1] = ny; FN[t * 3 + 2] = nz;
    const vs = [a, b, c];
    for (let k = 0; k < 3; k++) {
      const p = vs[k], p1 = vs[(k + 1) % 3], p2 = vs[(k + 2) % 3];
      const e1 = [P[p1 * 3] - P[p * 3], P[p1 * 3 + 1] - P[p * 3 + 1], P[p1 * 3 + 2] - P[p * 3 + 2]];
      const e2 = [P[p2 * 3] - P[p * 3], P[p2 * 3 + 1] - P[p * 3 + 1], P[p2 * 3 + 2] - P[p * 3 + 2]];
      const ang = Math.acos(Math.max(-1, Math.min(1, (e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2]) / (Math.hypot(...e1) * Math.hypot(...e2) || 1))));
      VN[p * 3] += ang * nx; VN[p * 3 + 1] += ang * ny; VN[p * 3 + 2] += ang * nz;
      const key = ek(p, p1);
      const e = edgeN.get(key) || [0, 0, 0, 0];
      e[0] += nx; e[1] += ny; e[2] += nz; e[3]++;
      edgeN.set(key, e);
      const dk = p * nV + p1; yonlu.set(dk, (yonlu.get(dk) || 0) + 1);   // yönlü kenar: tutarlı ağda her yön bir kez
    }
  }
  let openEdges = 0, nonManifold = 0, inconsistentEdges = 0;
  for (const e of edgeN.values()) { if (e[3] === 1) openEdges++; else if (e[3] > 2) nonManifold++; }
  for (const c of yonlu.values()) if (c > 1) inconsistentEdges++;
  const closed = openEdges === 0 && nonManifold === 0;
  const volume = hacim6 / 6;
  // Yön: kapalı + tutarlı ağda işaretli hacim > 0 → dışa dönük; < 0 → içe dönük (işaret ters çevrilerek düzeltilir).
  // Açık ya da tutarsız ağda içi / dışı tanımsızdır → signReliable = false (işaret raporlanır ama karar için kullanılmaz).
  const orientation = !closed ? 'open' : inconsistentEdges ? 'inconsistent' : volume > 0 ? 'outward' : volume < 0 ? 'inward' : 'degenerate';
  const signFactor = orientation === 'inward' ? -1 : 1;
  const signReliable = orientation === 'outward' || orientation === 'inward';
  // 3) üçgen → B-Rep yüz numarası
  const face = new Int32Array(nT).fill(-1);
  if (Array.isArray(groups)) for (const g of groups) for (let i = g.start / 3; i < (g.start + g.count) / 3 && i < nT; i++) face[i] = g.face;
  // 4) sınırlayıcı kutu ağacı (BVH)
  const bvh = bvhKur(P, T, nT);
  return {
    P, T, nT, nV, FN, A, VN, edgeN, ek, face, bvh, signFactor, meshToleranceMm: Number.isFinite(meshToleranceMm) && meshToleranceMm >= 0 ? meshToleranceMm : null,
    area: A.reduce((s, a) => s + a, 0),
    quality: { closed, openEdges, nonManifold, degenerate, inconsistentEdges, orientation, signedVolumeMm3: volume, signReliable, corrected: signFactor < 0 },
  };
}

function bvhKur(P, T, nT) {
  const box = new Float64Array(nT * 6), cen = new Float64Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) { const v = T[t * 3 + k] * 3; x0 = Math.min(x0, P[v]); x1 = Math.max(x1, P[v]); y0 = Math.min(y0, P[v + 1]); y1 = Math.max(y1, P[v + 1]); z0 = Math.min(z0, P[v + 2]); z1 = Math.max(z1, P[v + 2]); }
    box.set([x0, y0, z0, x1, y1, z1], t * 6);
    cen[t * 3] = (x0 + x1) / 2; cen[t * 3 + 1] = (y0 + y1) / 2; cen[t * 3 + 2] = (z0 + z1) / 2;
  }
  const order = new Int32Array(nT); for (let i = 0; i < nT; i++) order[i] = i;
  const nodes = [];   // {b:[6], l, r, s, e}
  const build = (s, e) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = s; i < e; i++) { const t = order[i] * 6; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], box[t + k]); b[k + 3] = Math.max(b[k + 3], box[t + k + 3]); } }
    const id = nodes.length; nodes.push({ b, l: -1, r: -1, s, e });
    if (e - s <= LEAF) return id;
    const ax = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].reduce((m, v, i, a) => (v > a[m] ? i : m), 0);
    const sub = Array.from(order.subarray(s, e)).sort((a, c) => cen[a * 3 + ax] - cen[c * 3 + ax]);
    order.set(sub, s);
    const m = (s + e) >> 1;
    nodes[id].l = build(s, m); nodes[id].r = build(m, e);
    return id;
  };
  build(0, nT);
  return { nodes, order };
}

export const kutuUz2 = (b, x, y, z) => {
  const dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z, 0, z - b[5]);
  return dx * dx + dy * dy + dz * dz;
};

// Noktaya en yakın üçgen noktası (Ericson, Real-Time Collision Detection 5.1.5). bolge: 0 yüz, 1..3 köşe a/b/c, 4..6 kenar ab/bc/ca
export function enYakinUcgen(P, ia, ib, ic, px, py, pz, out) {
  const ax = P[ia], ay = P[ia + 1], az = P[ia + 2], bx = P[ib], by = P[ib + 1], bz = P[ib + 2], cx = P[ic], cy = P[ic + 1], cz = P[ic + 2];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return set(out, ax, ay, az, 1);
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return set(out, bx, by, bz, 2);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return set(out, ax + v * abx, ay + v * aby, az + v * abz, 4); }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return set(out, cx, cy, cz, 3);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return set(out, ax + w * acx, ay + w * acy, az + w * acz, 6); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return set(out, bx + w * (cx - bx), by + w * (cy - by), bz + w * (cz - bz), 5); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return set(out, ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w, 0);
}
function set(o, x, y, z, r) { o[0] = x; o[1] = y; o[2] = z; o[3] = r; return o; }

// Tek noktanın en yakın üçgeni → { d2, t, q:[x,y,z], region }
function sorgu(R, x, y, z, maxD2) {
  const { nodes, order } = R.bvh, P = R.P, T = R.T;
  let best = maxD2, bt = -1;
  const bq = [0, 0, 0, 0], tmp = [0, 0, 0, 0];
  const st = [0];
  while (st.length) {
    const n = nodes[st.pop()];
    if (kutuUz2(n.b, x, y, z) >= best) continue;
    if (n.l < 0) {
      for (let i = n.s; i < n.e; i++) {
        const t = order[i];
        enYakinUcgen(P, T[t * 3] * 3, T[t * 3 + 1] * 3, T[t * 3 + 2] * 3, x, y, z, tmp);
        const d2 = (tmp[0] - x) ** 2 + (tmp[1] - y) ** 2 + (tmp[2] - z) ** 2;
        if (d2 < best) { best = d2; bt = t; bq[0] = tmp[0]; bq[1] = tmp[1]; bq[2] = tmp[2]; bq[3] = tmp[3]; }
      }
    } else {
      const L = nodes[n.l], Rr = nodes[n.r];
      const dl = kutuUz2(L.b, x, y, z), dr = kutuUz2(Rr.b, x, y, z);
      if (dl < dr) { st.push(n.r, n.l); } else { st.push(n.l, n.r); }
    }
  }
  return bt < 0 ? null : { d2: best, t: bt, q: [bq[0], bq[1], bq[2]], region: bq[3] };
}

function sozdeNormal(R, t, region) {
  const a = R.T[t * 3], b = R.T[t * 3 + 1], c = R.T[t * 3 + 2];
  if (region === 0) return [R.FN[t * 3], R.FN[t * 3 + 1], R.FN[t * 3 + 2]];
  if (region <= 3) { const v = [a, b, c][region - 1] * 3; return [R.VN[v], R.VN[v + 1], R.VN[v + 2]]; }
  const [p, q] = region === 4 ? [a, b] : region === 5 ? [b, c] : [c, a];
  const e = R.edgeN.get(R.ek(p, q));
  return e ? [e[0], e[1], e[2]] : [R.FN[t * 3], R.FN[t * 3 + 1], R.FN[t * 3 + 2]];
}

// ---------- sapma ----------
// points: Float32Array|Float64Array|number[] (x,y,z...). maxDistanceMm: daha uzaktaki noktalar "eşleşmedi" sayılır
// (istatistiğe girmez ama sayısı raporlanır; sessizce atılmaz).
// Döner: { d: Float64Array (işaretli mm, eşleşmeyen NaN), tri: Int32Array, face: Int32Array, closest: Float64Array, unmatched }
export function sapmaHesapla(R, points, { maxDistanceMm = Infinity } = {}) {
  const n = Math.floor((points?.length || 0) / 3);
  const d = new Float64Array(n), tri = new Int32Array(n), face = new Int32Array(n), closest = new Float64Array(n * 3);
  const max2 = Number.isFinite(maxDistanceMm) ? maxDistanceMm * maxDistanceMm : Infinity;
  let unmatched = 0;
  for (let i = 0; i < n; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    const r = Number.isFinite(x + y + z) ? sorgu(R, x, y, z, max2 === Infinity ? Infinity : max2 * (1 + 1e-12)) : null;
    if (!r) { d[i] = NaN; tri[i] = -1; face[i] = -1; closest.fill(NaN, i * 3, i * 3 + 3); unmatched++; continue; }
    const nrm = sozdeNormal(R, r.t, r.region);
    const s = (x - r.q[0]) * nrm[0] + (y - r.q[1]) * nrm[1] + (z - r.q[2]) * nrm[2];
    const dist = Math.sqrt(r.d2);
    d[i] = (s < 0 ? -dist : dist) * R.signFactor;
    tri[i] = r.t; face[i] = R.face[r.t];
    closest[i * 3] = r.q[0]; closest[i * 3 + 1] = r.q[1]; closest[i * 3 + 2] = r.q[2];
  }
  return { d, tri, face, closest, unmatched };
}

// ---------- istatistik ----------
// Yüzdelik: en yakın sıra yöntemi (nearest-rank): P_p = sıralı[ceil(p/100 · n) − 1]. Ara değerleme yok → her
// yüzdelik gerçekten ölçülmüş bir noktaya karşılık gelir.
export function yuzdelik(sorted, p) {
  if (!sorted.length) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}
export function istatistik(d) {
  const v = []; for (const x of d) if (Number.isFinite(x)) v.push(x);
  const n = v.length;
  if (!n) return { n: 0, signed: { min: NaN, max: NaN, mean: NaN, std: NaN, p1: NaN, p99: NaN }, abs: { mean: NaN, rms: NaN, p50: NaN, p95: NaN, p99: NaN, max: NaN } };
  let s = 0, s2 = 0, sa = 0, mn = Infinity, mx = -Infinity;
  for (const x of v) { s += x; s2 += x * x; sa += Math.abs(x); mn = Math.min(mn, x); mx = Math.max(mx, x); }
  const mean = s / n;
  const std = n > 1 ? Math.sqrt(Math.max(0, v.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1))) : 0;
  const a = v.map(Math.abs).sort((p, q) => p - q), g = v.slice().sort((p, q) => p - q);
  // ortalama ve rms, kayan nokta toplamı yüzünden min/max'ı çok az aşabilir: sınırlar içine kıstırılır
  const absMean = Math.min(sa / n, a[n - 1]), rms = Math.min(Math.max(Math.sqrt(s2 / n), absMean), a[n - 1]);
  return { n, signed: { min: mn, max: mx, mean: Math.min(Math.max(mean, mn), mx), std, p1: yuzdelik(g, 1), p99: yuzdelik(g, 99) }, abs: { mean: absMean, rms, p50: yuzdelik(a, 50), p95: yuzdelik(a, 95), p99: yuzdelik(a, 99), max: a[n - 1] } };
}

// ---------- kapsama ----------
// Referans yüzey ALAN ORANTILI, belirlenimci (rastgelesiz) örneklenir: toplam örnek sayısı
// S = min(maxSamples, ceil(alan / aralık²)) ve hiçbir koşulda maxSamples'ı aşmaz (denetim bulgusu #8). Örnekler birikimli
// alan üzerinde eşit aralıklıdır; üçgen içindeki konum R2 düşük tutarsızlık dizisiyle seçilir. Her örnek eşit alan temsil eder.
// Bir örnek, şu iki koşulu birlikte sağlayan bir tarama noktası varsa kapsanmış sayılır (denetim: yakın komşu yüzeyler):
//   1) nokta örneğe radiusMm'den yakın;
//   2) noktanın en yakın referans üçgeninin normali ile örneğin üçgen normali arasındaki açı ≤ normalAngleDeg (vars. 60°).
// Böylece ince bir duvarın arka yüzü ya da dik komşu yüz, öndeki noktalarla "kapsanmış" sayılmaz.
// points: tarama noktaları; tri (isteğe bağlı): her noktanın en yakın üçgeni (sapmaHesapla çıktısı; yoksa hesaplanır).
export function kapsamaHesapla(R, points, { radiusMm, spacingMm = null, maxSamples = 200000, normalAngleDeg = 60, tri = null } = {}) {
  if (!(radiusMm > 0)) throw new Error('kapsama: radiusMm > 0 gerekli');
  if (!(Number.isInteger(maxSamples) && maxSamples >= 1)) throw new Error('kapsama: maxSamples ≥ 1 tamsayı olmalı');
  const h0 = spacingMm > 0 ? spacingMm : radiusMm;
  const S = R.area > 0 ? Math.min(maxSamples, Math.max(1, Math.ceil(R.area / (h0 * h0)))) : 0;
  const cosMin = Math.cos((normalAngleDeg * Math.PI) / 180);
  const n = Math.floor((points?.length || 0) / 3);
  // her tarama noktasının en yakın üçgeni (normal uyumu için)
  let tr = tri;
  if (!tr || tr.length !== n) tr = sapmaHesapla(R, points).tri;
  const cell = radiusMm, grid = new Map();
  const key = (i, j, k) => i + ',' + j + ',' + k;
  for (let p = 0; p < n; p++) {
    const x = points[p * 3], y = points[p * 3 + 1], z = points[p * 3 + 2];
    if (!Number.isFinite(x + y + z) || tr[p] < 0) continue;
    const kk = key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell));
    let a = grid.get(kk); if (!a) grid.set(kk, (a = [])); a.push(p);
  }
  const r2 = radiusMm * radiusMm, FN = R.FN;
  const covered = (x, y, z, t) => {
    const i0 = Math.floor(x / cell), j0 = Math.floor(y / cell), k0 = Math.floor(z / cell);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let k = k0 - 1; k <= k0 + 1; k++) {
      const a = grid.get(key(i, j, k)); if (!a) continue;
      for (const p of a) {
        if ((points[p * 3] - x) ** 2 + (points[p * 3 + 1] - y) ** 2 + (points[p * 3 + 2] - z) ** 2 > r2) continue;
        const q = tr[p];
        if (FN[q * 3] * FN[t * 3] + FN[q * 3 + 1] * FN[t * 3 + 1] + FN[q * 3 + 2] * FN[t * 3 + 2] >= cosMin) return true;
      }
    }
    return false;
  };
  // birikimli alan
  const cum = new Float64Array(R.nT + 1);
  for (let t = 0; t < R.nT; t++) cum[t + 1] = cum[t] + (R.A[t] > 0 ? R.A[t] : 0);
  const perFace = new Map();
  let cov = 0, t = 0;
  for (let k = 0; k < S; k++) {
    const hedef = ((k + 0.5) / S) * cum[R.nT];
    while (t < R.nT - 1 && cum[t + 1] < hedef) t++;
    let u = (k * 0.7548776662466927) % 1, v = (k * 0.5698402909980532) % 1;   // R2 dizisi (Roberts)
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = R.T[t * 3] * 3, b = R.T[t * 3 + 1] * 3, c = R.T[t * 3 + 2] * 3, P = R.P, w = 1 - u - v;
    const ok = covered(w * P[a] + u * P[b] + v * P[c], w * P[a + 1] + u * P[b + 1] + v * P[c + 1], w * P[a + 2] + u * P[b + 2] + v * P[c + 2], t);
    const f = R.face[t], pf = perFace.get(f) || { samples: 0, covered: 0 };
    pf.samples++; if (ok) { pf.covered++; cov++; }
    perFace.set(f, pf);
  }
  return {
    ratio: S ? cov / S : 0, samples: S, radiusMm, spacingMm: S ? Math.sqrt(R.area / S) : null, normalAngleDeg,
    perFace: [...perFace.entries()].sort((p, q) => p[0] - q[0]).map(([f, x]) => ({ face: f, ratio: x.covered / x.samples, samples: x.samples })),
  };
}

// ---------- rapor ----------
// Tek çağrı: sapma + istatistik + yüz bazında döküm + kapsama → sözleşmeye uygun sapma raporu.
// Sayım (denetim bulgusu #7): points = n + unmatched + exactFailed + exactSkipped ; n = stats.n = Σ perFace.n.
//   unmatched   : sonlu olmayan nokta ya da maxDistanceMm dışında kalan (ağ katmanında eşleşmedi)
//   exactFailed : ağda eşleşti ama OCCT kesin hesabı başarısız (ya da kesin sonuç eksik / bozuk)
//   exactSkipped: OCCT süre bütçesi nedeniyle hesaplanmadı
// exact: scan/sapma-occt.js kesinUzakliklar() sonucu ({ abs, ambiguous, status }); status yoksa sonlu olmayan değer
// başarısız sayılır. Uzunluk nokta sayısıyla uyuşmazsa eksik girişler başarısız sayılır.
// meshResult (isteğe bağlı): aynı R, points ve maxDistanceMm ile daha önce alınmış sapmaHesapla sonucu (tekrar hesaplanmaz).
export function sapmaRaporu(R, points, { maxDistanceMm = Infinity, coverageRadiusMm = 1, coverageSpacingMm = null, coverageMaxSamples = 200000, exact = null, meshResult = null } = {}) {
  const nP = Math.floor((points?.length || 0) / 3);
  const s = meshResult && meshResult.d && meshResult.d.length === nP && meshResult.tri && meshResult.face && meshResult.closest ? meshResult : sapmaHesapla(R, points, { maxDistanceMm });
  const N = s.d.length;
  let d = s.d, method = 'mesh', ambiguousSign = 0, ambiguousAbsMaxMm = 0, exactFailed = 0, exactSkipped = 0;
  const amb = new Uint8Array(N);
  if (exact) {
    method = 'mesh+occt-exact';
    d = new Float64Array(N);
    const abs = exact.abs || [], st = exact.status || null, am = exact.ambiguous || [];
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(s.d[i])) { d[i] = NaN; continue; }                    // zaten eşleşmeyen
      const v = abs[i];
      if (st && st[i] === 2) { d[i] = NaN; exactSkipped++; continue; }
      if ((st && st[i] !== 0) || !(typeof v === 'number' && Number.isFinite(v) && v >= 0)) { d[i] = NaN; exactFailed++; continue; }
      d[i] = (s.d[i] < 0 ? -1 : 1) * v;
      if (am[i]) { amb[i] = 1; ambiguousSign++; ambiguousAbsMaxMm = Math.max(ambiguousAbsMaxMm, v); }
    }
  }
  // Ağ katmanında işaret ayrıca "belirsiz" sayılmaz: işaretli uzaklık süreklidir, ağın gerçek yüzeyden en çok
  // meshToleranceMm sapması işaretli değerde ±meshToleranceMm hata demektir ve belirsizlik katkısı olarak eklenir.
  // Kesin katmanda büyüklük OCCT'den, işaret ağdan gelir ve ağ katkısı eklenmez; orada |d| ≤ tolerans noktalar
  // ambiguous işaretlenir ve karar her iki yönü de hesaba katar (ambiguousAbsMaxMm).
  const faces = new Map();
  for (let i = 0; i < N; i++) if (Number.isFinite(d[i])) { const f = s.face[i]; let a = faces.get(f); if (!a) faces.set(f, (a = [])); a.push(d[i]); }
  const cov = kapsamaHesapla(R, points, { radiusMm: coverageRadiusMm, spacingMm: coverageSpacingMm, maxSamples: coverageMaxSamples, tri: s.tri });
  const covF = new Map(cov.perFace.map((x) => [x.face, x]));
  const unc = [];
  if (method === 'mesh') {
    if (R.meshToleranceMm === null) unc.push({ name: 'referans ağ kiriş sapması', uMm: null, type: 'B', basis: 'mesh', note: 'bilinmiyor: ağı üreten tolerans verilmedi' });
    else unc.push({ name: 'referans ağ kiriş sapması', uMm: dikdortgenU(R.meshToleranceMm), type: 'B', basis: 'mesh', note: `en çok ±${R.meshToleranceMm} mm (düzlem yüzlerde 0)` });
  }
  const stats = istatistik(d);
  return {
    contract: CONTRACT, unit: UNIT.LENGTH,
    signConvention: '+ = point outside the model (excess material)',
    method, points: N, n: stats.n, unmatched: s.unmatched, exactFailed, exactSkipped,
    maxDistanceMm: Number.isFinite(maxDistanceMm) ? maxDistanceMm : null,
    ambiguousSign, ambiguousAbsMaxMm,
    reference: { kind: 'brep-tessellation', meshToleranceMm: R.meshToleranceMm, triangles: R.nT, areaMm2: R.area, quality: R.quality },
    stats,
    perFace: [...faces.entries()].sort((p, q) => p[0] - q[0]).map(([f, a]) => ({ face: f, ...istatistik(a), coverage: covF.get(f)?.ratio ?? 0 })),
    coverage: { ratio: cov.ratio, radiusMm: cov.radiusMm, spacingMm: cov.spacingMm, samples: cov.samples, normalAngleDeg: cov.normalAngleDeg },
    uncertaintyContributions: unc,
    perPoint: { d, face: s.face, closest: s.closest, ambiguous: amb },
  };
}

// JSON'a yazılacak biçim (nokta başı diziler hariç; sonlu olmayan sayılar null)
export function raporJSON(r) { const { perPoint, ...rest } = r; return JSON.parse(JSON.stringify(rest, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? null : v))); }
