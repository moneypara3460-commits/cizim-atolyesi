// Sapma haritası — OCCT kesin katmanı. scan/sapma.js'in ağ tabanlı uzaklığını gerçek B-Rep üzerinde kesinleştirir.
// Kullanım (Web Worker içinde ya da Node testinde): K = initOCCT(...) çekirdeği, shape = K.model(...).shape.
//
// Yöntem: her nokta için BRepExtrema_DistShapeShape(köşe, katı) → yüzeye kesin uzaklık (işaretsiz).
// İşaret ağ katmanından gelir (OCCT derlemesinde katı içi/dışı sınıflandırıcı yok: BRepClass3d_SolidClassifier
// bağlanmamış). Kesin uzaklık ağın kiriş sapmasından küçükse ağ yanlış tarafta olabilir → 'ambiguous' işaretlenir.
// Ölçülen hız (bu çalışma ortamı, Node 22, tek iş parçacığı): ~0,13–0,2 ms / nokta (12 yüzlü delikli kutu).
// Telefonda ayrıca ölçülmeli.

// Tek nokta → şekle (katı, yüz…) kesin uzaklık. Döner { d, q:[x,y,z] } ya da null (başarısız). İstisna fırlatmaz.
export function occtUzaklik(oc, shape, x, y, z) {
  let p = null, mv = null, v = null, ex = null, pr = null;
  try {
    p = new oc.gp_Pnt(x, y, z); mv = new oc.BRepBuilderAPI_MakeVertex(p); v = mv.Vertex();
    ex = new oc.BRepExtrema_DistShapeShape(); ex.LoadS1(v); ex.LoadS2(shape);
    pr = new oc.Message_ProgressRange(); ex.Perform(pr);
    if (!ex.IsDone() || ex.NbSolution() < 1) return null;
    const val = ex.Value();
    if (!Number.isFinite(val) || val < 0) return null;
    const q = ex.PointOnShape2(1), out = { d: val, q: [q.X(), q.Y(), q.Z()] }; q.delete();
    return out;
  } catch (e) { return null; }
  finally { for (const o of [pr, ex, v, mv, p]) if (o) try { o.delete(); } catch (e) { /* zaten serbest */ } }
}

export function kesinUzakliklar(K, shape, points, { meshToleranceMm = null, signed = null, budgetMs = Infinity } = {}) {
  const oc = K.oc;
  const n = Math.floor((points?.length || 0) / 3);
  // status: 0 hesaplandı, 1 başarısız (geçersiz nokta / OCCT hatası / çözüm yok), 2 atlandı (süre bütçesi)
  const abs = new Float64Array(n).fill(NaN), ambiguous = new Uint8Array(n), closest = new Float64Array(n * 3).fill(NaN), status = new Uint8Array(n).fill(2);
  if (!shape || typeof shape.IsNull !== 'function' || shape.IsNull()) { status.fill(1); return { abs, ambiguous, closest, status, done: 0, failed: n, skipped: 0, ms: 0, error: 'geçersiz şekil' }; }
  const t0 = Date.now();
  let done = 0, failed = 0;
  for (let i = 0; i < n; i++) {
    if (Date.now() - t0 > budgetMs) break;   // süre bütçesi: kalanlar NaN kalır ve sayılır (sessiz kesme yok)
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    if (!Number.isFinite(x + y + z)) { failed++; status[i] = 1; continue; }
    let p = null, mv = null, v = null, ex = null, pr = null;
    try {
      p = new oc.gp_Pnt(x, y, z);
      mv = new oc.BRepBuilderAPI_MakeVertex(p);
      v = mv.Vertex();
      ex = new oc.BRepExtrema_DistShapeShape();
      ex.LoadS1(v); ex.LoadS2(shape);
      pr = new oc.Message_ProgressRange();
      ex.Perform(pr);
      if (!ex.IsDone() || ex.NbSolution() < 1) { failed++; status[i] = 1; continue; }
      const val = ex.Value();
      if (!Number.isFinite(val) || val < 0) { failed++; status[i] = 1; continue; }
      abs[i] = val;
      const q = ex.PointOnShape2(1);
      closest[i * 3] = q.X(); closest[i * 3 + 1] = q.Y(); closest[i * 3 + 2] = q.Z();
      q.delete();
      if (meshToleranceMm !== null && abs[i] <= meshToleranceMm) ambiguous[i] = 1;
      if (signed && Number.isFinite(signed[i]) && meshToleranceMm !== null && Math.abs(Math.abs(signed[i]) - abs[i]) > meshToleranceMm * 1.0001 + 1e-9) ambiguous[i] = 1;
      status[i] = 0; done++;
    } catch (e) { failed++; status[i] = 1; abs[i] = NaN; }
    finally { for (const o of [pr, ex, v, mv, p]) if (o) try { o.delete(); } catch (e) { /* zaten serbest */ } }
  }
  return { abs, ambiguous, closest, status, done, failed, skipped: n - done - failed, ms: Date.now() - t0 };
}
