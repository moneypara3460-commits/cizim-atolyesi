// Serbest yüzey (NURBS) — OCCT tarafı. Girdi SurfaceCraft'tan gelir (vendor/surfacecraft: bölgenin düzenli ızgarası,
// bölge noktaları, kırpma sınırı); yüzey, yüz, kırpma, kalınlık, sapma ve STEP uygulamanın OCCT çekirdeğinde yapılır.
//
// Adımlar:
//  1. Izgara → en küçük kareler B-spline (scan/bspline-ls.js: toleransa uyan en küçük kontrol ağı, sınırlı süre) →
//     OCCT Geom_BSplineSurface. (OCCT GeomAPI_PointsToBSplineSurface gürültülü veride dakikalarca sürebildiği için kullanılmadı.)
//  2. Yüz → kırpma: bölgenin dış sınırı (ve delikleri) yükseklik doğrultusunda prizmaya çevrilir, yüzle ortak alınır.
//  3. Sapma: bölgenin GERÇEK tarama noktaları (ızgara değil) yüzeye izdüşürülür (GeomAPI_ProjectPointOnSurf).
//  4. İstenirse kalınlık: kırpılmış yüz BRepOffsetAPI_MakeThickSolid ile katıya; hacim işareti denetlenir.
// Sonuç bir eleme / yaklaştırma ölçüsüdür: fiziksel tarama doğruluğu değildir (tarayıcının kendi hatası dahil değil).

import { bsplineUydur, katlar } from './bspline-ls.js?v=20261217c';

const fin = (v) => typeof v === 'number' && Number.isFinite(v);

// parca: occt-ops asPart (uygulamaya eklenecek katı: yerel üçgenler + B-Rep metni)
export function serbestYuzey(K, a, { parca = null } = {}) {
  const oc = K.oc, gc = [];
  const T = (o) => { gc.push(o); return o; };
  try {
    const nu = a.nu | 0, nv = a.nv | 0, G = a.izgara;
    if (!(nu >= 4 && nv >= 4) || !G || G.length !== nu * nv * 3) throw new Error('Izgara geçersiz');
    for (let i = 0; i < G.length; i++) if (!fin(G[i])) throw new Error('Izgarada geçersiz sayı');
    const tol = fin(a.tol) && a.tol > 0 ? a.tol : 0.05;
    // 1. B-spline (en küçük kareler) → OCCT yüzeyi
    const ls = bsplineUydur(G, nu, nv, { derece: 3, tol, enCok: Math.min(60, Math.max(4, a.enCok | 0 || 48)) });
    const kut = T(new oc.NCollection_Array2_gp_Pnt(1, ls.ncu, 1, ls.ncv));
    for (let i = 0; i < ls.ncu; i++) for (let j = 0; j < ls.ncv; j++) { const k = (i * ls.ncv + j) * 3; kut.SetValue(i + 1, j + 1, T(new oc.gp_Pnt(ls.kutuplar[k], ls.kutuplar[k + 1], ls.kutuplar[k + 2]))); }
    const dz = (k) => { const { u, m } = katlar(k), A = T(new oc.NCollection_Array1_double(1, u.length)), M = T(new oc.NCollection_Array1_int(1, m.length)); u.forEach((x, i) => A.SetValue(i + 1, x)); m.forEach((x, i) => M.SetValue(i + 1, x)); return [A, M]; };
    const [uk, um] = dz(ls.uDugum), [vk, vm] = dz(ls.vDugum);
    const S = T(new oc.Geom_BSplineSurface(kut, uk, vk, um, vm, ls.p, ls.p, false, false));
    const kontrol = [ls.ncu, ls.ncv], derece = [ls.p, ls.p];
    const yuz0 = T(new oc.BRepBuilderAPI_MakeFace(S, 1e-6)).Face();
    // 2. kırpma (bölge sınırı varsa)
    let yuz = yuz0, kirpildi = false;
    const n = a.n, sinir = a.sinir;
    if (sinir && Array.isArray(sinir.dis) && sinir.dis.length >= 3 && Array.isArray(n) && n.length === 3) {
      const b = K.props(yuz0).bbox, boy = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) * 2 + 10;
      // sınır köşeleri, ızgara düzlemine (orijin, n) indirilip düzlemin boy/2 altına taşınır: düzlemsel taban
      const o = Array.isArray(a.orijin) ? a.orijin : [0, 0, 0];
      const ind = (p) => { const h = (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1] + (p[2] - o[2]) * n[2] + boy / 2; return [p[0] - n[0] * h, p[1] - n[1] * h, p[2] - n[2] * h]; };
      const prizma = (loop) => {
        const mw = T(new oc.BRepBuilderAPI_MakeWire());
        for (let i = 0; i < loop.length; i++) {
          const p = ind(loop[i]), q = ind(loop[(i + 1) % loop.length]);
          const P1 = T(new oc.gp_Pnt(p[0], p[1], p[2])), P2 = T(new oc.gp_Pnt(q[0], q[1], q[2]));
          if (P1.Distance(P2) < 1e-7) continue;
          mw.Add(T(T(new oc.BRepBuilderAPI_MakeEdge(P1, P2)).Edge()));
        }
        const f = T(T(new oc.BRepBuilderAPI_MakeFace(mw.Wire(), true)).Face());
        return T(T(new oc.BRepPrimAPI_MakePrism(f, T(new oc.gp_Vec(n[0] * boy, n[1] * boy, n[2] * boy)), false, true)).Shape());
      };
      try {
        let kes = prizma(sinir.dis);
        for (const h of sinir.delikler || []) if (h.length >= 3) kes = K.cut(kes, prizma(h));
        const ort = K.common(yuz0, kes);
        if (K.props(ort).area > 1e-6) { yuz = ort; kirpildi = true; }
      } catch (e) { if (a.hataAyikla) console.log("kirpma", e.message || e); }
    }
    // 3. sapma: bölgenin tarama noktaları → yüzey (izdüşüm uzaklığı)
    // en çok 4000 nokta (belirlenimci adım): telefonda izdüşüm başına ~3 ms
    const P0 = a.noktalar || [], n0 = Math.floor(P0.length / 3), adim = Math.max(1, Math.ceil(n0 / 4000));
    const P = adim === 1 ? P0 : Float64Array.from({ length: Math.floor(n0 / adim) * 3 }, (_, i) => P0[Math.floor(i / 3) * adim * 3 + (i % 3)]);
    const np = Math.floor(P.length / 3), d = new Float64Array(np);
    let sq = 0, mx = 0, gecersiz = 0;
    for (let i = 0; i < np; i++) {
      const pr = new oc.GeomAPI_ProjectPointOnSurf(new oc.gp_Pnt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), S, oc.Extrema_ExtAlgo.Extrema_ExtAlgo_Grad);
      if (pr.NbPoints() > 0) { const v = pr.LowerDistance(); d[i] = v; sq += v * v; if (v > mx) mx = v; } else { d[i] = NaN; gecersiz++; }
      pr.delete();
    }
    const sirali = Array.from(d).filter(fin).sort((x, y) => x - y);
    const yuzde = (q) => (sirali.length ? sirali[Math.min(sirali.length - 1, Math.floor(q * (sirali.length - 1)))] : NaN);
    const sapma = { n: np - gecersiz, toplam: n0, gecersiz, rms: Math.sqrt(sq / Math.max(1, np - gecersiz)), max: mx, p95: yuzde(0.95), p99: yuzde(0.99) };
    // 4. kalınlık
    let govde = null, kalinlikNot = '';
    const t = +a.kalinlik;
    if (fin(t) && t > 0) {
      const yap = (f, off) => { const mk = T(new oc.BRepOffsetAPI_MakeThickSolid()); mk.MakeThickSolidBySimple(f, off); mk.Build(T(new oc.Message_ProgressRange())); return mk.Shape(); };
      let s = yap(yuz, (a.yon === -1 ? -1 : 1) * t);
      let v = K.volume(s);
      if (v < 0) { s = T(s.Reversed()); v = K.volume(s); }
      const c = K.check(s);
      if (!(v > 0) || !c.valid) kalinlikNot = 'Kalınlık verilemedi: OCCT geçerli katı üretmedi (' + (c.problems || []).join(', ') + ')';
      else govde = s;
    }
    const gor = (s) => { const m = K.mesh(s, Math.max(0.02, tol / 2), 0.2); return { positions: m.positions, index: m.index }; };
    return {
      kontrol, derece, tol, kirpildi, sapma, izgara: { max: ls.izgaraMax, rms: ls.izgaraRms }, alan: K.props(yuz).area,
      yuzey: gor(yuz),
      step: K.toSTEP(govde || yuz),
      govde: govde ? { hacim: K.volume(govde), kontrol: K.check(govde), part: parca ? parca(K, govde) : null } : null,
      kalinlikNot,
    };
  } finally {
    while (gc.length) { const o = gc.pop(); try { o.delete(); } catch (e) { /* */ } }
    K.free();
  }
}
