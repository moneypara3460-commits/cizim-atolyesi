// Sapma haritası — OCCT işi (sözleşme 'olcum/1' r2). OCCT işçisinde (occt-worker.js → occt-ops.js 'deviation')
// ya da Node testinde çalışır. Tek giriş noktası: sapmaIsi(K, args).
//
// Akış: katı (uygulama parça tanımları ya da BREP metni) → OCCT ağı (kiriş toleransı) → ağ hatası ÖLÇÜMÜ →
// ağ katmanı (scan/sapma.js) → kesin katman (OCCT, aday yüzler) → sözleşmeye uygun rapor.
//
// 1) Ağ hatası sınırı (B): OCCT'nin kiriş toleransı kesin bir üst sınır değildir (ölçüldü: 0,01 istenen ağda 0,0133 mm).
//    Bu yüzden eğri yüz üçgenlerinin çevrel merkezleri (içerdeyse), ağırlık merkezleri ve kenar ortaları OCCT ile kendi
//    B-Rep yüzlerine ölçülür
//    (tahmini kiriş hatası en büyük üçgenlerden başlayarak, en çok deviationSamples nokta). Tahmin, OCCT'nin köşelerde
//    verdiği gerçek yüzey normalleriyle kenar başına e ≈ |(n_a − n_b)·(b − a)| / 8 (çemberde tam R·θ²/8; silindirin
//    boyuna kenarında yalnız kesit bileşeni). Alan ya da L·θ sıralaması yanıltıcıydı: küre ekvatorundaki 0,0206 mm'lik
//    hatayı kaçırıp 0,0086 ölçüyordu. B = max(istenen, gözlenen) × 1,2.
//    B; 'none' kipinde belirsizlik katkısı, kesin kiplerde aday yüz yarıçapı ve işaret belirsizliği eşiği olarak kullanılır.
//    Kesin hesap sırasında ağ ile kesin uzaklık arasında B'yi aşan bir fark görülürse 'boundExceeded' sayılır ve
//    gözlenen en büyük fark rapora yazılır (sınırın örneklemle bulunduğu gizlenmez).
//
// 2) Kesinlik kipi (exact):
//   'none' : yalnız ağ katmanı.
//   'auto' : her nokta için aday yüzler = ağda, nokta çevresinde |d_ağ| + 3B yarıçapında üçgeni bulunan B-Rep yüzleri.
//            Gerçek uzaklık her yüz için ağ uzaklığından en çok B farklı olduğundan en yakın gerçek yüz bu kümededir.
//            Adayların hepsi düzlemse ağ sonucu kesindir (düzlem yüzün ağı = yüzey); değilse aday yüzlere OCCT sorgusu
//            yapılır ve en küçüğü alınır (8'den fazla aday → bütün katıya tek sorgu).
//   'all'  : her nokta bütün katıya OCCT sorgusu (yavaş; kaba kuvvet referansı).
//   Bütünleşik test 'auto' ile 'all'un aynı sonucu verdiğini karmaşık parçalarda denetler.
//
// İşaret: ağdan (açı ağırlıklı sözde normal). Kesin uzaklık ≤ B ise ağ ile gerçek yüzey noktanın iki yanında
// olabileceğinden 'ambiguous' işaretlenir; sözleşmenin yüzey kararı bu noktaları iki yöne de sayar.

import { referansHazirla, sapmaHesapla, sapmaRaporu, raporJSON, enYakinUcgen, kutuUz2 } from './sapma.js?v=20261217a';
import { occtUzaklik } from './sapma-occt.js?v=20261217a';

const simdi = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const ADAY_MAX = 8;

// Ağdan düzlem yüz tespiti: grup içindeki bütün üçgen normalleri aynı ve bütün köşeler aynı düzlemde (göreli 1e-9).
export function duzlemYuzler(R) {
  const out = new Map(), ref = new Map();
  let ext = 1; for (let i = 0; i < R.P.length; i++) ext = Math.max(ext, Math.abs(R.P[i]));
  const eps = 1e-9 * ext;
  for (let t = 0; t < R.nT; t++) {
    const f = R.face[t];
    if (out.get(f) === false || !(R.A[t] > 0)) continue;
    const n = [R.FN[t * 3], R.FN[t * 3 + 1], R.FN[t * 3 + 2]];
    const v = R.T[t * 3] * 3;
    const r = ref.get(f);
    if (!r) { ref.set(f, { n, d: n[0] * R.P[v] + n[1] * R.P[v + 1] + n[2] * R.P[v + 2] }); out.set(f, true); continue; }
    let ok = n[0] * r.n[0] + n[1] * r.n[1] + n[2] * r.n[2] > 1 - 1e-12;
    for (let k = 0; ok && k < 3; k++) { const w = R.T[t * 3 + k] * 3; ok = Math.abs(r.n[0] * R.P[w] + r.n[1] * R.P[w + 1] + r.n[2] * R.P[w + 2] - r.d) <= eps; }
    if (!ok) out.set(f, false);
  }
  return out;
}

// Nokta çevresinde yarıçap içinde üçgeni olan yüzler (BVH aralık sorgusu). sinir aşılınca erken döner.
export function adayYuzler(R, x, y, z, r, sinir = Infinity) {
  const r2 = r * r, out = new Set(), tmp = [0, 0, 0, 0], { nodes, order } = R.bvh, st = [0];
  while (st.length) {
    const n = nodes[st.pop()];
    if (kutuUz2(n.b, x, y, z) > r2) continue;
    if (n.l >= 0) { st.push(n.l, n.r); continue; }
    for (let i = n.s; i < n.e; i++) {
      const t = order[i], f = R.face[t];
      if (out.has(f)) continue;
      enYakinUcgen(R.P, R.T[t * 3] * 3, R.T[t * 3 + 1] * 3, R.T[t * 3 + 2] * 3, x, y, z, tmp);
      if ((tmp[0] - x) ** 2 + (tmp[1] - y) ** 2 + (tmp[2] - z) ** 2 <= r2) { out.add(f); if (out.size > sinir) return out; }
    }
  }
  return out;
}

function yuzListesi(oc, shape) {
  const faces = [], ex = new oc.TopExp_Explorer(shape, oc.TopAbs_ShapeEnum.TopAbs_FACE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  try { for (; ex.More(); ex.Next()) { const c = ex.Current(); faces.push(oc.TopoDS.Face(c)); c.delete(); } } finally { ex.delete(); }
  return faces;
}

// Üçgenin çevrel çember merkezi (üçgen düzleminde), içerideyse; değilse null (en uzak nokta o zaman en uzun kenardadır)
function cevrelMerkez(P, a, b, c) {
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
  const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, den = 2 * (uu * vv - uv * uv);
  if (!(den > 0)) return null;
  const s = (vv * (uu - uv)) / den, t = (uu * (vv - uv)) / den;   // merkez = a + s·u + t·v
  if (s < 0 || t < 0 || s + t > 1) return null;
  return [P[a] + s * ux + t * vx, P[a + 1] + s * uy + t * vy, P[a + 2] + s * uz + t * vz];
}

// Ağ hatası ölçümü: eğri yüz üçgenlerinde örnek noktaların (içerdeyse çevrel merkez, ağırlık merkezi, kenar ortaları) kendi B-Rep yüzlerine
// kesin uzaklığı. Sıra: tahmini kiriş hatası (normals: OCCT ağının köşe normalleri, index: özgün üçgen dizini).
export function agSapmasiOlc(oc, faces, R, duzlem, { samples = 3000, normals = null, index = null } = {}) {
  const tris = [], est = new Float64Array(R.nT);
  for (let t = 0; t < R.nT; t++) {
    const f = R.face[t]; if (!(f >= 0 && duzlem.get(f) !== true && faces[f] && R.A[t] > 0)) continue;
    tris.push(t);
    if (normals && index) {
      let e = 0;
      for (let k = 0; k < 3; k++) {
        const a = index[t * 3 + k], b = index[t * 3 + (k + 1) % 3], va = R.T[t * 3 + k] * 3, vb = R.T[t * 3 + (k + 1) % 3] * 3;
        // kiriş sarkması ≈ |(n_a − n_b)·(b − a)| / 8 : çemberde R·θ²/8; silindirin boyuna kenarında yalnız kesit bileşeni sayılır
        e = Math.max(e, Math.abs((normals[a * 3] - normals[b * 3]) * (R.P[vb] - R.P[va]) + (normals[a * 3 + 1] - normals[b * 3 + 1]) * (R.P[vb + 1] - R.P[va + 1]) + (normals[a * 3 + 2] - normals[b * 3 + 2]) * (R.P[vb + 2] - R.P[va + 2])) / 8);
      }
      est[t] = e;
    } else est[t] = R.A[t];
  }
  tris.sort((a, b) => est[b] - est[a]);
  let max = 0, n = 0, failed = 0;
  const P = R.P;
  for (const t of tris) {
    if (n >= samples) break;
    const v = [R.T[t * 3] * 3, R.T[t * 3 + 1] * 3, R.T[t * 3 + 2] * 3];
    const pts = [[0, 1, 2], [0, 1], [1, 2], [2, 0]].map((ks) => [0, 1, 2].map((j) => ks.reduce((s, k) => s + P[v[k] + j], 0) / ks.length));
    // çevrel çember merkezi üçgenin içindeyse: içten çizilmiş üçgende eğri yüzeyden en uzak nokta odur (dar açılı üçgen)
    const cc = cevrelMerkez(P, v[0], v[1], v[2]);
    if (cc) pts.unshift(cc);
    for (const q of pts) {
      if (n >= samples) break;
      const r = occtUzaklik(oc, faces[R.face[t]], q[0], q[1], q[2]); n++;
      if (r) max = Math.max(max, r.d); else failed++;
    }
  }
  return { observedMaxMm: max, samples: n, failed, curvedTriangles: tris.length };
}

// args: { descs?: [parça tanımı] | brep?: string, points: Float32Array|Float64Array|number[] (mm, x,y,z…),
//         meshToleranceMm = 0.01, angularToleranceRad = 0.2, exact = 'auto', budgetMs = 30000, deviationSamples = 3000,
//         maxDistanceMm = Infinity, coverageRadiusMm = 1, coverageMaxSamples = 200000, perPoint = true }
// Döner: { report (JSON, sözleşmeye uygun; reference.meshDeviation eklidir), perPoint?: { d, face, ambiguous },
//          exactSelection, faces, mesh, timing }
export function sapmaIsi(K, a = {}) {
  const oc = K.oc, t = {}; let t0 = simdi();
  const exact = a.exact === undefined ? 'auto' : a.exact;
  if (!['none', 'auto', 'all'].includes(exact)) throw new Error("sapma: exact 'none' | 'auto' | 'all' olmalı");
  const pts = a.points;
  if (!pts || typeof pts.length !== 'number' || !pts.length || pts.length % 3) throw new Error('sapma: points (x,y,z…) dizisi gerekli');
  const tol = a.meshToleranceMm === undefined ? 0.01 : +a.meshToleranceMm;
  if (!(tol > 0)) throw new Error('sapma: meshToleranceMm > 0 olmalı');
  const budget = a.budgetMs === undefined ? 30000 : +a.budgetMs;
  const maxD = a.maxDistanceMm === undefined ? Infinity : a.maxDistanceMm;
  // 1) katı ve yüzleri
  let shape;
  if (typeof a.brep === 'string') shape = K.fromBREP(a.brep);
  else if (Array.isArray(a.descs) && a.descs.length) shape = K.model(a.descs).shape;
  else throw new Error('sapma: descs ya da brep gerekli');
  if (!shape || shape.IsNull()) throw new Error('sapma: katı oluşturulamadı');
  const faces = yuzListesi(oc, shape);
  try {
    t.shapeMs = simdi() - t0; t0 = simdi();
    // 2) ağ
    const m = K.mesh(shape, tol, a.angularToleranceRad === undefined ? 0.2 : +a.angularToleranceRad);
    t.meshMs = simdi() - t0; t0 = simdi();
    if (m.groups.length !== faces.length) throw new Error(`sapma: ağ yüz grupları (${m.groups.length}) B-Rep yüz sayısıyla (${faces.length}) uyuşmuyor`);
    const R = referansHazirla({ positions: m.positions, index: m.index, groups: m.groups, meshToleranceMm: tol });
    const duzlem = duzlemYuzler(R);
    t.prepareMs = simdi() - t0; t0 = simdi();
    // 3) ağ hatası ölçümü → B
    const olc = agSapmasiOlc(oc, faces, R, duzlem, { samples: a.deviationSamples === undefined ? 3000 : a.deviationSamples, normals: m.normals, index: m.index });
    const B = Math.max(tol, olc.observedMaxMm) * 1.2;
    R.meshToleranceMm = B;
    t.meshDeviationMs = simdi() - t0; t0 = simdi();
    // 4) ağ katmanı
    const ag = sapmaHesapla(R, pts, { maxDistanceMm: maxD });
    t.meshLayerMs = simdi() - t0; t0 = simdi();
    const n = ag.d.length;
    let ex = null;
    const sec = { mode: exact, occtPoints: 0, occtQueries: 0, planarOnly: 0, wholeShape: 0, of: n };
    let maxFark = 0, sinirAsimi = 0;
    if (exact !== 'none') {
      const abs = new Float64Array(n).fill(NaN), amb = new Uint8Array(n), st = new Uint8Array(n).fill(2);
      const bas = simdi();
      for (let i = 0; i < n; i++) {
        const dm = ag.d[i];
        if (!Number.isFinite(dm)) { st[i] = 1; continue; }   // eşleşmeyen: sapmaRaporu bunu 'unmatched' sayar
        if (simdi() - bas > budget) break;                    // kalanlar status 2 (atlandı)
        const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
        let d = null;
        if (exact === 'auto') {
          const F = adayYuzler(R, x, y, z, Math.abs(dm) + 3 * B, ADAY_MAX);
          if (F.size && [...F].every((f) => duzlem.get(f) === true)) { d = Math.abs(dm); sec.planarOnly++; }
          else if (!F.size || F.size > ADAY_MAX) { const r = occtUzaklik(oc, shape, x, y, z); sec.occtQueries++; sec.wholeShape++; sec.occtPoints++; d = r ? r.d : null; }
          else {
            sec.occtPoints++;
            for (const f of F) { const r = occtUzaklik(oc, faces[f], x, y, z); sec.occtQueries++; if (!r) { d = null; break; } d = d === null ? r.d : Math.min(d, r.d); }
          }
        } else { const r = occtUzaklik(oc, shape, x, y, z); sec.occtQueries++; sec.occtPoints++; d = r ? r.d : null; }
        if (d === null) { st[i] = 1; continue; }
        abs[i] = d; st[i] = 0;
        const fark = Math.abs(Math.abs(dm) - d);
        maxFark = Math.max(maxFark, fark);
        if (fark > B * 1.0001) { sinirAsimi++; amb[i] = 1; }
        if (d <= B) amb[i] = 1;
      }
      ex = { abs, ambiguous: amb, status: st };
      t.exactMs = simdi() - t0; t0 = simdi();
    }
    // 5) rapor (ağ katmanı sonucu yeniden hesaplanmaz)
    const rap = sapmaRaporu(R, pts, { meshResult: ag, maxDistanceMm: maxD, coverageRadiusMm: a.coverageRadiusMm === undefined ? 1 : a.coverageRadiusMm, coverageMaxSamples: a.coverageMaxSamples === undefined ? 200000 : a.coverageMaxSamples, exact: ex });
    t.reportMs = simdi() - t0;
    const report = raporJSON(rap);
    report.reference.meshDeviation = { requestedMm: tol, observedMaxMm: olc.observedMaxMm, samples: olc.samples, failedSamples: olc.failed, boundMm: B, observedDuringExactMm: exact === 'none' ? null : maxFark, boundExceeded: sinirAsimi };
    const out = {
      report,
      exactSelection: sec,
      faces: { total: faces.length, planar: [...duzlem.values()].filter(Boolean).length },
      mesh: { triangles: R.nT, vertices: R.nV, requestedToleranceMm: tol, boundMm: B },
      timing: t,
    };
    if (a.perPoint !== false) out.perPoint = { d: Float32Array.from(rap.perPoint.d), face: rap.perPoint.face, ambiguous: rap.perPoint.ambiguous };
    return out;
  } finally {
    for (const f of faces) try { f.delete(); } catch (e) { /* zaten serbest */ }
  }
}
