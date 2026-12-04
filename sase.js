// Serbest şase (kaynaklı konstrüksiyon): kullanıcı ön görünüşte çizgi çizer, çizgiler profile dönüşür, köşeler kendiliğinden
// kesilip birleşir. Saf hesap; DOM ve logic.js gerektirmez (tests/sase.test.mjs).
//
// Veri (parçada): dg = düğümler [[x, y], …] (ön görünüş, mm, çizgi = profilin orta ekseni), ck = çubuklar [[i, j], …],
//   fd = derinlik (0 = tek düzlem; > 0 ise ön ve arka düzlem + aradaki bağlantı çubukları), fb = bağlantı: 'kose' (birden çok
//   çubuğun buluştuğu düğümler), 'hepsi' (serbest uçlar dahil), 'yok'; fj = birleşim 'butt' (alın) | 'miter' (iki çubuklu köşede gönye).
// Birleşim kuralı (atölye alışkanlığı): bir düğümde tam boy giden çubuk önce içinden geçen çubuk, yoksa dikme, sonra yatay, en son
//   derinlik bağlantısı; eşitlikte uzun olan. Diğerleri onun yüzüne alınla (gerekirse açılı) kesilir; tam boy giden çubuk köşede
//   diğerlerini örtecek kadar uzatılır. Aynı doğrultudaki çizgiler tek çubuk sayılır; çapraz geçen ikinci çubuk ikiye bölünür.
import * as KS from './kesit.js?v=20261204a';

const EPS = 1e-6;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > EPS ? mul(a, 1 / l) : [0, 0, 0]; };
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

export const SASE_HAZIR = {
  masa: { ad: 'Masa (önden: iki ayak + tabla kuşağı)', dg: [[-560, 0], [-560, 730], [560, 730], [560, 0]], ck: [[0, 1], [1, 2], [2, 3]], fd: 620 },
  cerceve: { ad: 'Dikdörtgen çerçeve', dg: [[-500, 0], [-500, 600], [500, 600], [500, 0]], ck: [[0, 1], [1, 2], [2, 3], [3, 0]], fd: 0 },
  dikmeli: { ad: 'Ortası dikmeli çerçeve', dg: [[-600, 0], [-600, 800], [0, 800], [600, 800], [600, 0], [0, 0]], ck: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 5]], fd: 0 },
  capraz: { ad: 'Çaprazlı çerçeve', dg: [[-500, 0], [-500, 1000], [500, 1000], [500, 0]], ck: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]], fd: 0 },
  raf: { ad: 'Raf (3 kat)', dg: [[-450, 0], [-450, 350], [-450, 900], [-450, 1450], [450, 1450], [450, 900], [450, 350], [450, 0]], ck: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [1, 6], [2, 5]], fd: 400 },
  makine: { ad: 'Makine şasesi (alt ve üst kat)', dg: [[-700, 0], [-700, 150], [-700, 850], [700, 850], [700, 150], [700, 0]], ck: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 4]], fd: 600 },
};

export function saseSanitize(p) {
  const dg = (Array.isArray(p && p.dg) ? p.dg : []).slice(0, 400).filter((q) => Array.isArray(q) && fin(q[0]) && fin(q[1])).map((q) => [q[0], q[1]]);
  const ck = [], gor = new Set();
  for (const c of Array.isArray(p && p.ck) ? p.ck.slice(0, 800) : []) {
    if (!Array.isArray(c)) continue;
    const [i, j] = c;
    if (!(Number.isInteger(i) && Number.isInteger(j) && i !== j && i >= 0 && j >= 0 && i < dg.length && j < dg.length)) continue;
    if (Math.hypot(dg[i][0] - dg[j][0], dg[i][1] - dg[j][1]) < 1) continue;
    const k = Math.min(i, j) + '-' + Math.max(i, j); if (gor.has(k)) continue; gor.add(k);
    ck.push(typeof c[2] === 'string' && /^[a-z0-9]{1,12}$/.test(c[2]) ? [i, j, c[2]] : [i, j]);   // 3. öğe: bu çubuğun profili (yoksa ana profil)
  }
  const fd = fin(+(p && p.fd)) && +p.fd >= 0 ? Math.min(+p.fd, 20000) : 0;
  return { dg, ck, fd, fb: ['kose', 'hepsi', 'yok'].includes(p && p.fb) ? p.fb : 'kose', fj: p && p.fj === 'miter' ? 'miter' : 'butt' };
}

// aynı doğrultudaki ardışık çizgileri birleştirip düz çubuklar (düğüm dizileri) yap
function zincirler(N, E, P = []) {
  const kom = N.map(() => []);
  E.forEach(([i, j], k) => { kom[i].push(k); kom[j].push(k); });
  const yon = (k, from) => { const [i, j] = E[k], o = i === from ? j : i; return norm(sub(N[o], N[from])); };
  const es = E.map(() => [null, null]);   // her çizginin iki ucunda devam eden çizgi
  for (let n = 0; n < N.length; n++) {
    const L = kom[n], kul = new Set();
    for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) {
      if (kul.has(x) || kul.has(y)) continue;
      if ((P[L[x]] || '') === (P[L[y]] || '') && dot(yon(L[x], n), yon(L[y], n)) < -0.9998) {   // ~1°, aynı profil
        kul.add(x); kul.add(y);
        const a = L[x], b = L[y];
        es[a][E[a][0] === n ? 0 : 1] = b; es[b][E[b][0] === n ? 0 : 1] = a;
      }
    }
  }
  const gez = new Set(), Z = [];
  E.forEach((_, k0) => {
    if (gez.has(k0)) return;
    // zincirin başına git
    let k = k0, n = E[k][0];
    for (let g = 0; g < E.length && es[k][E[k][0] === n ? 0 : 1] != null; g++) { const p2 = es[k][E[k][0] === n ? 0 : 1]; n = E[p2][0] === n ? E[p2][1] : E[p2][0]; k = p2; }
    const dz = [n]; let cur = k, at = n;
    for (let g = 0; g <= E.length && cur != null && !gez.has(cur); g++) {
      gez.add(cur); const o = E[cur][0] === at ? E[cur][1] : E[cur][0]; dz.push(o);
      const nx = es[cur][E[cur][0] === o ? 0 : 1]; at = o; cur = nx;
    }
    Z.push(dz);
  });
  return Z;
}

// kesit çerçevesi: d eksen, u (kesitin w yönü), v = d × u
function cerceve(d, u0) { const u = norm(sub(u0, mul(d, dot(u0, d)))), v = cross(d, u); return { u, v }; }
function kesitNoktalari(pr, w, h) {
  if (pr.kind === 'round') { const n = 28, r = pr.w / 2; return Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]); }
  return dikdortgen(w / 2, h / 2);
}
// dikdörtgen kesit kenarları bölünür: V kesimde kesişme çizgisi yüzün ortasından geçebilir
function dikdortgen(a, b, n = 6) {
  const K = [[-a, -b], [a, -b], [a, b], [-a, b]], out = [];
  for (let i = 0; i < 4; i++) { const p = K[i], q = K[(i + 1) % 4]; for (let k = 0; k < n; k++) out.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }
  return out;
}
// uç düzlemleri: kesit noktası q için eksen boyunca konum (uç noktasına göre). Birden çok düzlemde (köşeye oturan çapraz: V kesim)
// gövde hepsinin dışında kalır: A ucunda en büyük, B ucunda en küçük konum.
function ucT(E, d, u, v, q, caps, A) {
  if (!caps || !caps.length) return 0;
  const base = add(E, add(mul(u, q[0]), mul(v, q[1])));
  let t = null;
  for (const cap of caps) {
    const nd = dot(cap.n, d);
    if (Math.abs(nd) < 0.17) continue;   // ~80°'den sığ kesim yok sayılır
    const ti = dot(cap.n, sub(cap.p, base)) / nd;
    t = t == null ? ti : A ? Math.max(t, ti) : Math.min(t, ti);
  }
  return t == null ? 0 : t;
}

// pr: profil { kind: 'rect' | 'round', w, h, t }. Dönüş: { members: [{ a, b, u, w, h, role, capA, capB, L, Lc, kesim }], W, D, H, uyarilar }
export function saseUyeler(p, pr0, profiller = {}) {
  const prOf = (k) => (k && profiller[k]) || pr0;
  const S = saseSanitize(p), uyarilar = [];
  if (!S.ck.length) return { members: [], W: 0, D: 0, H: 0, uyarilar: ['Çizimde çubuk yok'] };
  const iki = S.fd >= 1, z0 = iki ? S.fd / 2 : 0;
  // 3B düğümler: ön (ve arka) düzlem
  const N = [], E = [], kat = [], PK = [];   // kat: çubuk türü 'on' | 'derin'; PK: çubuğun profil anahtarı
  S.dg.forEach((q) => N.push([q[0], q[1], z0]));
  S.ck.forEach((c) => { E.push([c[0], c[1]]); kat.push('on'); PK.push(c[2] && profiller[c[2]] ? c[2] : ''); });
  if (iki) {
    const n0 = S.dg.length;
    S.dg.forEach((q) => N.push([q[0], q[1], -z0]));
    S.ck.forEach(([i, j, k]) => { E.push([n0 + i, n0 + j]); kat.push('on'); PK.push(k && profiller[k] ? k : ''); });
    const der = S.dg.map(() => 0); S.ck.forEach(([i, j]) => { der[i]++; der[j]++; });
    S.dg.forEach((_, i) => { if (der[i] && (S.fb === 'hepsi' || (S.fb === 'kose' && der[i] >= 2))) { E.push([i, n0 + i]); kat.push('derin'); PK.push(''); } });
  }
  // zincirler → çubuklar
  const kenarPk = new Map(E.map(([i, j], k) => [Math.min(i, j) + '-' + Math.max(i, j), PK[k]]));
  let Z = zincirler(N, E, PK).map((dz) => ({ dz, derin: Math.abs(N[dz[0]][2] - N[dz[dz.length - 1]][2]) > EPS, pk: kenarPk.get(Math.min(dz[0], dz[1]) + '-' + Math.max(dz[0], dz[1])) || '' }));
  const yonu = (c) => norm(sub(N[c.dz[c.dz.length - 1]], N[c.dz[0]]));
  const oncelik = (c) => { const d = yonu(c); return c.derin ? 1 : Math.abs(d[1]) > 0.99 ? 3 : Math.abs(d[1]) < 0.01 ? 2 : 1.5; };   // dikme > yatay > çapraz > derinlik
  const boy = (c) => len(sub(N[c.dz[c.dz.length - 1]], N[c.dz[0]]));
  const once = (a, b) => oncelik(b) - oncelik(a) || boy(b) - boy(a);
  // aynı düğümden geçen iki çubuk: düşük öncelikli olan bölünür
  for (let tur = 0; tur < 4; tur++) {
    let degisti = false;
    for (let n = 0; n < N.length && !degisti; n++) {
      const gecen = Z.filter((c) => c.dz.indexOf(n) > 0 && c.dz.indexOf(n) < c.dz.length - 1).sort(once);
      for (const c of gecen.slice(1)) { const k = c.dz.indexOf(n); Z = Z.filter((x) => x !== c); Z.push({ dz: c.dz.slice(0, k + 1), derin: c.derin, pk: c.pk }, { dz: c.dz.slice(k), derin: c.derin, pk: c.pk }); degisti = true; }
    }
    if (!degisti) break;
  }
  const U = Z.map((c) => {
    const a = N[c.dz[0]], b = N[c.dz[c.dz.length - 1]], d = norm(sub(b, a));
    const u0 = c.derin ? [1, 0, 0] : [0, 0, 1];
    const { u, v } = cerceve(d, u0);
    const dikey = !c.derin && Math.abs(d[1]) > 0.99, yatay = !c.derin && Math.abs(d[1]) < 0.01;
    const pr = prOf(c.pk);
    return { c, a, b, d, u, v, w: pr.w, h: pr.h, pr, pk: c.pk, uzA: 0, uzB: 0, capA: null, capB: null, role: c.derin ? 'Derinlik bağlantısı' : dikey ? 'Dikme' : yatay ? 'Yatay' : 'Çapraz' };
  });
  const yuzKapagi = (T, n0, eM) => {   // M çubuğunun T'ye dayandığı yüz düzlemi
    const q = sub(eM, mul(T.d, dot(eM, T.d)));
    if (len(q) < 1e-3) return null;
    if (T.pr.kind === 'round') { const n = norm(q); return { p: add(n0, mul(n, T.pr.w / 2)), n }; }
    const ad = [[T.u, T.w / 2], [mul(T.u, -1), T.w / 2], [T.v, T.h / 2], [mul(T.v, -1), T.h / 2]];
    let best = ad[0], bv = -Infinity;
    for (const f of ad) { const s = dot(f[0], q); if (s > bv) { bv = s; best = f; } }
    return { p: add(n0, mul(best[0], best[1])), n: best[0] };
  };
  // her düğümde birleşim
  const uzat = [];   // [çubuk, uç ('A' | 'B'), düğüm, içe doğru birim yön]
  for (let n = 0; n < N.length; n++) {
    const gec = U.filter((m) => m.c.dz.indexOf(n) > 0 && m.c.dz.indexOf(n) < m.c.dz.length - 1);
    const uc = U.filter((m) => m.c.dz[0] === n || m.c.dz[m.c.dz.length - 1] === n).map((m) => ({ m, A: m.c.dz[0] === n, e: m.c.dz[0] === n ? m.d : mul(m.d, -1) }));
    if (!uc.length) continue;
    const P = N[n];
    if (!gec.length && uc.length === 1) continue;   // serbest uç: düz kesim
    if (!gec.length && uc.length === 2 && S.fj === 'miter' && uc[0].m.pr === uc[1].m.pr && !KS.ACIK.has(uc[0].m.pr.kind) && (uc[0].m.pr.kind === 'round' || uc[0].m.pr.w === uc[0].m.pr.h) && dot(uc[0].e, uc[1].e) > -0.9998) {
      const [x, y] = uc;
      const nx = norm(sub(x.e, y.e)), ny = mul(nx, -1);
      if (x.A) x.m.capA = [{ p: P, n: nx }]; else x.m.capB = [{ p: P, n: nx }];
      if (y.A) y.m.capA = [{ p: P, n: ny }]; else y.m.capB = [{ p: P, n: ny }];
      x.m.gonye = y.m.gonye = true;
      continue;
    }
    const T = gec.length ? gec[0] : uc.map((q) => q.m).sort((a, b) => once(a.c, b.c))[0];
    const tUc = uc.find((q) => q.m === T);
    const kesilen = uc.filter((q) => q.m !== T);
    for (const q of kesilen) {
      const cap = yuzKapagi(T, P, q.e);
      if (!cap) { uyarilar.push('Aynı doğrultuda birleşemeyen çubuk var (düğüm ' + (n % S.dg.length + 1) + ')'); continue; }
      const caps = [cap];
      // köşeye oturan çapraz: kendisinden öncelikli öbür kesilen çubuğun yüzüne de dayanır (V kesim)
      for (const K of kesilen) if (K !== q && once(K.m.c, q.m.c) < 0 && !q.m.c.derin) { const c2 = yuzKapagi(K.m, P, q.e); if (c2 && dot(q.e, K.e) > 0.05) caps.push(c2); }
      if (q.A) q.m.capA = caps; else q.m.capB = caps;
    }
    if (tUc) uzat.push([T, tUc.A ? 'A' : 'B', n, tUc.e, uc.filter((q) => q.m !== T)]);
  }
  // tam boy giden çubuğun ucu: diğerlerinin kesit köşelerini örtecek kadar uzat
  const ucNoktalari = (m, A) => {
    const E0 = A ? m.a : m.b, cap = A ? m.capA : m.capB;
    return kesitNoktalari(m.pr, m.w, m.h).map((q) => add(add(E0, add(mul(m.u, q[0]), mul(m.v, q[1]))), mul(m.d, ucT(E0, m.d, m.u, m.v, q, cap, A))));
  };
  for (const [T, uc0, n, e, digerleri] of uzat) {
    const P = N[n], out = mul(e, -1);
    let ext = 0;
    for (const q of digerleri) for (const X of ucNoktalari(q.m, q.A)) ext = Math.max(ext, dot(sub(X, P), out));
    if (uc0 === 'A') T.a = add(T.a, mul(T.d, -ext)); else T.b = add(T.b, mul(T.d, ext));
  }
  // kesim boyu, açılar
  const members = U.map((m) => {
    const kes = kesitNoktalari(m.pr, m.w, m.h);
    const tA = kes.map((q) => ucT(m.a, m.d, m.u, m.v, q, m.capA, true)), tB = kes.map((q) => ucT(m.b, m.d, m.u, m.v, q, m.capB, false));
    const Lc0 = len(sub(m.b, m.a)), L = Math.max(...kes.map((_, i) => Lc0 + tB[i] - tA[i])), Lc = Lc0 + ucT(m.b, m.d, m.u, m.v, [0, 0], m.capB, false) - ucT(m.a, m.d, m.u, m.v, [0, 0], m.capA, true);
    const aci = (caps) => (caps && caps.length ? caps.map((cap) => Math.round(Math.acos(Math.min(1, Math.abs(dot(cap.n, m.d)))) * 180 / Math.PI * 10) / 10) : [0]);
    const yaz = (a) => a.map((x) => (x < 0.5 ? 'düz' : x + '°')).join('+');
    const kA = aci(m.capA), kB = aci(m.capB);
    return { a: m.a, b: m.b, u: m.u, w: m.w, h: m.h, role: m.role, capA: m.capA, capB: m.capB, L, Lc, kesim: yaz(kA) + '/' + yaz(kB), gonye: !!m.gonye, pr: m.pr, pk: m.pk };
  });
  // sınırlar ve yerleştirme: x, z ortada, y tabanda 0
  const tum = [];
  for (const m of members) {
    const d = norm(sub(m.b, m.a)), { u, v } = cerceve(d, m.u);
    for (const q of kesitNoktalari(m.pr, m.w, m.h)) {
      tum.push(add(add(m.a, add(mul(u, q[0]), mul(v, q[1]))), mul(d, ucT(m.a, d, u, v, q, m.capA, true))));
      tum.push(add(add(m.b, add(mul(u, q[0]), mul(v, q[1]))), mul(d, ucT(m.b, d, u, v, q, m.capB, false))));
    }
  }
  const mn = [0, 1, 2].map((k) => Math.min(...tum.map((x) => x[k]))), mx = [0, 1, 2].map((k) => Math.max(...tum.map((x) => x[k])));
  const kay = [-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2];
  for (const m of members) {
    m.a = add(m.a, kay); m.b = add(m.b, kay);
    for (const cs of [m.capA, m.capB]) for (const c of cs || []) c.p = add(c.p, kay);
  }
  for (const m of members) if (m.L > 6000) uyarilar.push(`${m.role} ${Math.round(m.L)} mm: 6 m stok boydan uzun, ek gerekir`);
  return { members, W: mx[0] - mn[0], D: mx[2] - mn[2], H: mx[1] - mn[1], uyarilar };
}

// Uç düzlemli çubuğun üçgenleri (dış ve iç kabuk, iki uç halkası)
export function saseUyeTris(m, pr0) {
  const pr = m.pr || pr0;
  const d = norm(sub(m.b, m.a)), { u, v } = cerceve(d, m.u);
  if (KS.ACIK.has(pr.kind)) {   // açık kesit: dolu kontur, uçlar düzlemlerle kesilir
    const at = (E, cap) => (q) => add(add(E, add(mul(u, q[0]), mul(v, q[1]))), mul(d, ucT(E, d, u, v, q, cap, E === m.a)));
    return KS.acikCubukTris(pr, at(m.a, m.capA), at(m.b, m.capB));
  }
  let outer, inner;
  if (pr.kind === 'round') {
    const n = 28, r = pr.w / 2, ri = Math.max(r - pr.t, 0.01);
    outer = Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]);
    inner = outer.map(([x, y]) => [x * ri / r, y * ri / r]);
  } else {
    const a = m.w / 2, b = m.h / 2, ai = Math.max(a - pr.t, 0.01), bi = Math.max(b - pr.t, 0.01);
    outer = dikdortgen(a, b);
    inner = dikdortgen(ai, bi);
  }
  const at = (E, cap, q) => add(add(E, add(mul(u, q[0]), mul(v, q[1]))), mul(d, ucT(E, d, u, v, q, cap, E === m.a)));
  const P = [], tri = (a, b, c) => P.push(...a, ...b, ...c), n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const o0 = at(m.a, m.capA, outer[i]), o1 = at(m.a, m.capA, outer[j]), O0 = at(m.b, m.capB, outer[i]), O1 = at(m.b, m.capB, outer[j]);
    const i0 = at(m.a, m.capA, inner[i]), i1 = at(m.a, m.capA, inner[j]), I0 = at(m.b, m.capB, inner[i]), I1 = at(m.b, m.capB, inner[j]);
    tri(o0, o1, O1); tri(o0, O1, O0); tri(i0, I1, i1); tri(i0, I0, I1); tri(o0, i1, o1); tri(o0, i0, i1); tri(O0, O1, I1); tri(O0, I1, I0);
  }
  return P;
}
