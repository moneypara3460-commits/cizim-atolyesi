// Plastik enjeksiyon kalıbı: çıkma açısı (draft) analizi, ters açı (undercut) bulma, izdüşüm alanı, kapama kuvveti,
// çekme (büzülme) payı ve erkek / dişi kalıp ayırma için gereken "gölge prizmaları".
// Girdi: dünya koordinatında üçgen dizisi (Float32Array, üçgen başına 9 sayı). Çekme yönü eksenlerden biri: '+y', '-x' …
// Saf modül (DOM / three.js yok): Node testleriyle doğrulanır.
import { Mesh } from './mfgcheck.js?v=20261205c';

// Tipik değerler — malzeme üreticisinin veri sayfası esastır. cekme: doğrusal büzülme % [en az, en çok, önerilen başlangıç],
// yog: g/cm³, kuvvet: kapama kuvveti kaba kuralı (ton-kuvvet / inç² izdüşüm alanı) [en az, en çok].
export const PLASTIKLER = {
  pp: { ad: 'PP (polipropilen)', cekme: [1.0, 2.5, 1.6], yog: 0.90, kuvvet: [1.5, 2.5] },
  hdpe: { ad: 'HDPE (yüksek yoğunluklu PE)', cekme: [1.5, 4.0, 2.5], yog: 0.95, kuvvet: [1.5, 2.5] },
  ldpe: { ad: 'LDPE (alçak yoğunluklu PE)', cekme: [1.5, 5.0, 2.0], yog: 0.92, kuvvet: [1.0, 2.0] },
  abs: { ad: 'ABS', cekme: [0.4, 0.7, 0.55], yog: 1.05, kuvvet: [2.5, 4.0] },
  ps: { ad: 'PS (kristal polistiren)', cekme: [0.2, 0.6, 0.45], yog: 1.05, kuvvet: [1.0, 2.0] },
  pc: { ad: 'PC (polikarbonat)', cekme: [0.5, 0.7, 0.6], yog: 1.20, kuvvet: [3.0, 5.0] },
  pa6: { ad: 'PA6 (naylon 6)', cekme: [0.7, 1.5, 1.2], yog: 1.13, kuvvet: [4.0, 5.0] },
  pa66: { ad: 'PA66 (naylon 66)', cekme: [0.8, 1.5, 1.2], yog: 1.14, kuvvet: [4.0, 5.0] },
  pom: { ad: 'POM (asetal)', cekme: [1.8, 2.5, 2.0], yog: 1.41, kuvvet: [3.0, 5.0] },
  pmma: { ad: 'PMMA (akrilik)', cekme: [0.2, 0.8, 0.5], yog: 1.18, kuvvet: [3.0, 4.0] },
};
export const TON_INC2_MPA = 13.7895;   // 1 ton-kuvvet (2000 lbf) / inç² = 13,79 MPa

export function eksenCoz(e) {
  const m = /^([+-]?)([xyz])$/.exec(String(e || '+y').toLowerCase());
  if (!m) throw new Error('çekme ekseni geçersiz: ' + e);
  return { k: 'xyz'.indexOf(m[2]), sg: m[1] === '-' ? -1 : 1 };
}

function normal(t, o) {
  const ax = t[o + 3] - t[o], ay = t[o + 4] - t[o + 1], az = t[o + 5] - t[o + 2];
  const bx = t[o + 6] - t[o], by = t[o + 7] - t[o + 1], bz = t[o + 8] - t[o + 2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const L = Math.hypot(nx, ny, nz);
  const cx = bx - ax, cy = by - ay, cz = bz - az;
  const E2 = Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz);
  // iğne (neredeyse doğru parçası) üçgenin normali anlamsızdır: CSG çıktısında sık görülür, sınıflanmaz
  return { n: L > 0 ? [nx / L, ny / L, nz / L] : [0, 0, 0], alan: L / 2, igne: !(L > E2 * 1e-6) };
}
export function sinirKutu(t) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const v = t[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
  return { min: mn, max: mx };
}

// Yüz sınıfları
export const SINIF = { DISI: 1, ERKEK: 2, YETERSIZ: 3, TERS: 4 };
const DIK = 1e-6;   // |n·d| bundan küçükse yüz tam dik sayılır

// Çıkma açısı + ters açı analizi.
// o: { eksen: '+y', minAci: 1 (°), seviye: ayırma düzleminin eksen üzerindeki konumu (mm; yoksa parçanın erkek taraftaki ucu) }
export function analiz(tris, o = {}) {
  const t = tris, n = Math.floor(t.length / 9);
  const { k, sg } = eksenCoz(o.eksen);
  const minAci = Math.max(0, Number(o.minAci) || 0);
  const sinMin = Math.sin(minAci * Math.PI / 180);
  const kutu = sinirKutu(t);
  const seviye = Number.isFinite(o.seviye) ? o.seviye : (sg > 0 ? kutu.min[k] : kutu.max[k]);
  const boy = Math.hypot(kutu.max[0] - kutu.min[0], kutu.max[1] - kutu.min[1], kutu.max[2] - kutu.min[2]) || 1;
  const M = new Mesh(t);
  // değen gövdeler / CSG'nin bıraktığı temas yüzleri (ör. flanşa oturan göbeğin altı): dışa bakan noktası katının
  // içinde kalan yüz dış yüzey değildir, analize girmez
  const eps = boy * 1e-5 + 1e-4;
  const d = [0, 0, 0]; d[k] = sg;
  const dm = [0, 0, 0]; dm[k] = -sg;
  let topA = 0; for (let i = 0; i < n; i++) topA += normal(t, i * 9).alan;
  const ufak = topA * 1e-7;   // bundan küçük üçgen (CSG kırıntısı) sınıflanmaz
  const sinif = new Uint8Array(n), aci = new Float32Array(n);
  const alan = { disi: 0, erkek: 0, yetersiz: 0, ters: 0, toplam: 0 };
  let tersSay = 0, enKucuk = Infinity;
  const ornek = [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]];
  for (let i = 0; i < n; i++) {
    const b = i * 9, { n: nv, alan: A, igne } = normal(t, b);
    if (!(A > 0)) continue;
    alan.toplam += A;
    if (igne || A < ufak) continue;
    const nd = nv[k] * sg;   // >0: dişi (boşluk) tarafına bakar, <0: erkek (maça) tarafına
    aci[i] = Math.asin(Math.max(-1, Math.min(1, nd))) * 180 / Math.PI;
    // tam dik yüz iki yarıdan biri çekilince serbest kalır: ters açı ancak iki yön de kapalıysa
    const yonler = nd > DIK ? [d] : nd < -DIK ? [dm] : [d, dm];
    let tik = false, ic = 0;
    for (const w of ornek) {
      const p = [0, 1, 2].map((j) => w[0] * t[b + j] + w[1] * t[b + 3 + j] + w[2] * t[b + 6 + j] + nv[j] * eps);
      if (M.contains(p)) { ic++; continue; }   // nokta katının içinde: temas (iç) yüzü
      if (yonler.every((yon) => M.hit(p, yon, boy * 4))) { tik = true; break; }
    }
    if (ic === ornek.length) { alan.toplam -= A; alan.ic = (alan.ic || 0) + A; continue; }
    const Ad = A * (1 - ic / ornek.length);   // kısmen temas altında kalan üçgen: dışta kalan payı
    alan.toplam += Ad - A;
    let s;
    if (tik) { s = SINIF.TERS; alan.ters += Ad; tersSay++; }
    else if (Math.abs(nd) < sinMin - 1e-12) { s = SINIF.YETERSIZ; alan.yetersiz += Ad; }
    else if (nd > 0) { s = SINIF.DISI; alan.disi += Ad; }
    else { s = SINIF.ERKEK; alan.erkek += Ad; }
    sinif[i] = s;
    if (s !== SINIF.TERS && Math.abs(nd) > DIK) enKucuk = Math.min(enKucuk, Math.abs(aci[i]));
  }
  return { sinif, aci, alan, tersSay, enKucukAci: Number.isFinite(enKucuk) ? enKucuk : null, kutu, seviye, k, sg, n };
}

// Çekme yönüne dik düzleme izdüşüm alanı (mm²): ızgarada tarama (yaklaşık; ızgara 'izgara' hücre)
export function izdusumAlani(tris, eksen, izgara = 256) {
  const { k } = eksenCoz(eksen);
  const i0 = (k + 1) % 3, j0 = (k + 2) % 3;
  const kutu = sinirKutu(tris);
  const W = kutu.max[i0] - kutu.min[i0], H = kutu.max[j0] - kutu.min[j0];
  if (!(W > 0 && H > 0)) return 0;
  const s = Math.max(W, H) / izgara, nx = Math.ceil(W / s) + 1, ny = Math.ceil(H / s) + 1;
  const dolu = new Uint8Array(nx * ny);
  const t = tris;
  for (let b = 0; b + 8 < t.length; b += 9) {
    const ax = (t[b + i0] - kutu.min[i0]) / s, ay = (t[b + j0] - kutu.min[j0]) / s;
    const bx = (t[b + 3 + i0] - kutu.min[i0]) / s, by = (t[b + 3 + j0] - kutu.min[j0]) / s;
    const cx = (t[b + 6 + i0] - kutu.min[i0]) / s, cy = (t[b + 6 + j0] - kutu.min[j0]) / s;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-12) continue;   // çekme yönüne dik (yan) yüz: izdüşümü çizgi
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(nx - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(ny - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den;
      const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
      if (l1 >= -1e-9 && l2 >= -1e-9 && l1 + l2 <= 1 + 1e-9) dolu[y * nx + x] = 1;
    }
  }
  let c = 0; for (let i = 0; i < dolu.length; i++) c += dolu[i];
  return c * s * s;
}

// Kapama kuvveti (kaba kural): F = izdüşüm alanı × malzeme katsayısı. Dönüş: ton (metrik ton-kuvvet) aralığı
export function kapamaKuvveti(alanMm2, plastik) {
  const P = PLASTIKLER[plastik] || PLASTIKLER.pp;
  const inc2 = alanMm2 / 645.16;
  const tf = (x) => x * inc2 * 0.907185;   // kısa ton → metrik ton
  return { min: tf(P.kuvvet[0]), max: tf(P.kuvvet[1]), kN: [tf(P.kuvvet[0]) * 9.80665, tf(P.kuvvet[1]) * 9.80665] };
}

// Çekme payı: parça, merkezi etrafında (1 + %/100) büyütülür (kalıp boşluğu soğuyunca parça ölçüsüne iner)
export function olcekle(tris, yuzde, merkez) {
  const s = 1 + (Number(yuzde) || 0) / 100;
  const c = merkez || (() => { const b = sinirKutu(tris); return [0, 1, 2].map((k) => (b.min[k] + b.max[k]) / 2); })();
  const out = new Float32Array(tris.length);
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = c[k] + (tris[i + k] - c[k]) * s;
  return out;
}

// Gölge prizması: parçanın bir tarafa bakan yüzlerinden, ayırma düzlemine kadar inen kapalı katı.
// taraf 'erkek': erkek tarafa bakan (n·d<0) ve düzlemin dişi tarafındaki yüzler → düzleme (biraz aşarak) iner;
// bu bölge (ör. bardağın içi) erkek kalıba aittir. taraf 'disi': tersi. Ters açı yoksa prizmalar parçayla kesişmez.
export function golgePrizma(tris, eksen, seviye, taraf, asma = 0.05, icAyikla = false) {
  const { k, sg } = eksenCoz(eksen);
  const yuzIsr = taraf === 'erkek' ? -1 : 1;   // seçilen yüzlerin sg*n[k] işareti
  const r = -yuzIsr;                           // tutulan bölge: r*sg*(p[k]-seviye) > 0
  const hedef = seviye - r * sg * asma;
  const kb0 = sinirKutu(tris);
  const tol = 1e-6 * Math.max(kb0.max[0] - kb0.min[0], kb0.max[1] - kb0.min[1], kb0.max[2] - kb0.min[2], 1);   // düzlem üstü sayılan uzaklık (float32 yuvarlaması)
  const f0 = (p) => r * sg * (p[k] - seviye);
  const f = (p) => { const v = f0(p); return Math.abs(v) <= tol ? 0 : v; };
  const ust = [];   // seçilen (kırpılmış) üçgenler, özgün yönleriyle
  const t = tris;
  // temas (iç) yüzleri: dışa bakan noktası katının içinde kalan yüz gölge atmaz (modelin birleşiminde kalabilen artık yüz)
  const M = icAyikla ? new Mesh(t) : null, epsI = tol * 20 + 1e-4;
  for (let b = 0; b + 8 < t.length; b += 9) {
    const { n: nv, alan, igne } = normal(t, b);
    if (!(alan > 0) || igne || !(sg * nv[k] * yuzIsr > DIK)) continue;
    if (M && M.contains([0, 1, 2].map((j) => (t[b + j] + t[b + 3 + j] + t[b + 6 + j]) / 3 + nv[j] * epsI))) continue;
    const P = [[t[b], t[b + 1], t[b + 2]], [t[b + 3], t[b + 4], t[b + 5]], [t[b + 6], t[b + 7], t[b + 8]]];
    const F = P.map(f);
    if (F.every((v) => v <= 0)) continue;
    let poly;
    if (F.every((v) => v >= 0)) poly = P;
    else {
      poly = [];
      for (let i = 0; i < 3; i++) {
        const a = P[i], c = P[(i + 1) % 3], fa = F[i], fc = F[(i + 1) % 3];
        if (fa >= 0) poly.push(a);
        if ((fa > 0 && fc < 0) || (fa < 0 && fc > 0)) { const u = fa / (fa - fc); const q = [0, 1, 2].map((j) => a[j] + (c[j] - a[j]) * u); q[k] = seviye; poly.push(q); }
      }
    }
    for (let i = 1; i + 1 < poly.length; i++) {
      const tr = [poly[0], poly[i], poly[i + 1]];
      const { alan: A2 } = normal(tr.flat(), 0);
      if (A2 > 1e-12) ust.push(tr);
    }
  }
  if (!ust.length) return new Float32Array(0);
  // T kavşaklarını çöz: bir üçgenin kenarı üstünde başka bir seçili köşe varsa kenar bölünür (sınır kenarları doğru bulunsun)
  const q = (p) => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4) + ',' + Math.round(p[2] * 1e4);
  const koseler = new Map();
  for (const tr of ust) for (const p of tr) koseler.set(q(p), p);
  const KL = [...koseler.values()];
  const kb = sinirKutu(Float64Array.from(KL.flat()));
  const hucre = Math.max(kb.max[0] - kb.min[0], kb.max[1] - kb.min[1], kb.max[2] - kb.min[2]) / 64 || 1;
  const hk = (x, y, z) => x + ',' + y + ',' + z;
  const izg = new Map();
  for (const p of KL) { const key = hk(...p.map((v, j) => Math.floor((v - kb.min[j]) / hucre))); if (!izg.has(key)) izg.set(key, []); izg.get(key).push(p); }
  const kenarUstu = (a, c) => {
    const lo = [0, 1, 2].map((j) => Math.floor((Math.min(a[j], c[j]) - kb.min[j]) / hucre)), hi = [0, 1, 2].map((j) => Math.floor((Math.max(a[j], c[j]) - kb.min[j]) / hucre));
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], L2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], tol = Math.max(1e-4, Math.sqrt(L2) * 1e-6);
    const out = [];
    if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 4096) return out;
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const p of izg.get(hk(x, y, z)) || []) {
      const w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], u = (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / L2;
      if (u <= 1e-6 || u >= 1 - 1e-6) continue;
      const dx = w[0] - v[0] * u, dy = w[1] - v[1] * u, dz = w[2] - v[2] * u;
      if (Math.hypot(dx, dy, dz) < tol) out.push([u, p]);
    }
    return out.sort((m, n2) => m[0] - n2[0]).map((m) => m[1]);
  };
  const yonlu = new Map();   // "a|b" yönlü kenar → sayı
  const kenarlar = [];
  for (const tr of ust) {
    for (let e = 0; e < 3; e++) {
      const a = tr[e], c = tr[(e + 1) % 3];
      const zincir = [a, ...kenarUstu(a, c), c];
      for (let i = 0; i + 1 < zincir.length; i++) {
        const ka = q(zincir[i]), kc = q(zincir[i + 1]);
        if (ka === kc) continue;
        const key = ka + '|' + kc;
        yonlu.set(key, (yonlu.get(key) || 0) + 1);
        kenarlar.push([zincir[i], zincir[i + 1], ka, kc]);
      }
    }
  }
  const out = [];
  const izd = (p) => { const z = p.slice(); z[k] = hedef; return z; };
  for (const [a, b, c] of ust) {
    out.push(a, c, b);                       // üst yüz: ters çevrilir (prizmanın dışı parçaya doğru)
    out.push(izd(a), izd(b), izd(c));        // taban: özgün yönde
  }
  for (const [a, c, ka, kc] of kenarlar) {
    if (yonlu.has(kc + '|' + ka)) continue;  // iç kenar (komşusu da seçili)
    // üst yüz ters çevrildiği için kenar c→a yönünde dolaşılır; yan yüz a→c, c→c', a' sırasıyla
    const a2 = izd(a), c2 = izd(c);
    out.push(a, c, c2, a, c2, a2);
  }
  return Float32Array.from(out.flat());
}

// Kalıp bloğu ölçüleri: parça sınır kutusu + her yandan pay; ayırma düzleminde iki yarıya bölünür
export function kalipBlogu(kutu, eksen, seviye, pay) {
  const { k, sg } = eksenCoz(eksen);
  const mn = kutu.min.map((v) => v - pay), mx = kutu.max.map((v) => v + pay);
  const alt = { min: mn.slice(), max: mx.slice() }, ust = { min: mn.slice(), max: mx.slice() };
  alt.max[k] = seviye; ust.min[k] = seviye;
  const lo = Math.min(seviye, mn[k]), hi = Math.max(seviye, mx[k]);
  alt.min[k] = Math.min(alt.min[k], lo); ust.max[k] = Math.max(ust.max[k], hi);
  // sg>0: dişi (boşluk) üstte (+eksen), erkek altta
  return sg > 0 ? { disi: ust, erkek: alt } : { disi: alt, erkek: ust };
}

export function hacim(tris) {
  let v = 0;
  for (let b = 0; b + 8 < tris.length; b += 9) {
    const ax = tris[b], ay = tris[b + 1], az = tris[b + 2], bx = tris[b + 3], by = tris[b + 4], bz = tris[b + 5], cx = tris[b + 6], cy = tris[b + 7], cz = tris[b + 8];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

// Parçayı yüzey normalleri boyunca çok az (delta mm) şişirir: kalıp boşluğu oyulurken parça yüzleri, gölge prizmaları ve
// blok yüzleriyle tam çakışmasın (CSG'de çakışan yüzler hatalı sonuç verir). Köşeler aynı konumdakilerle birleştirilip
// alan ağırlıklı normal boyunca kaydırılır; her yüz dışa doğru 0 < kayma ≤ delta kadar ilerler.
export function sisir(tris, delta) {
  const t = tris, n = Math.floor(t.length / 9);
  const key = (i) => Math.round(t[i] * 1e4) + ',' + Math.round(t[i + 1] * 1e4) + ',' + Math.round(t[i + 2] * 1e4);
  const idx = new Map(), kim = new Int32Array(n * 3);
  for (let v = 0; v < n * 3; v++) { const k = key(v * 3); let j = idx.get(k); if (j === undefined) { j = idx.size; idx.set(k, j); } kim[v] = j; }
  const N = new Float64Array(idx.size * 3);
  for (let i = 0; i < n; i++) {
    const { n: nv, alan } = normal(t, i * 9);
    for (let c = 0; c < 3; c++) { const j = kim[i * 3 + c] * 3; N[j] += nv[0] * alan; N[j + 1] += nv[1] * alan; N[j + 2] += nv[2] * alan; }
  }
  const out = new Float32Array(n * 9);
  for (let v = 0; v < n * 3; v++) {
    const j = kim[v] * 3, L = Math.hypot(N[j], N[j + 1], N[j + 2]) || 1;
    for (let c = 0; c < 3; c++) out[v * 3 + c] = t[v * 3 + c] + N[j + c] / L * delta;
  }
  return out;
}

// Üçgen yığınını bağlı gövdelere ayırır (aynı konumdaki köşeler birleşik sayılır). Model, birbirine yalnız değen
// ayrı gövdelerden oluşabilir (ör. flanşın üstüne oturan göbek): aralarındaki temas yüzleri dış yüzey değildir.
export function govdeler(tris) {
  const t = tris, n = Math.floor(t.length / 9);
  const key = (i) => Math.round(t[i] * 1e3) + ',' + Math.round(t[i + 1] * 1e3) + ',' + Math.round(t[i + 2] * 1e3);
  const id = new Map(), ata = [];
  const bul = (x) => { while (ata[x] !== x) { ata[x] = ata[ata[x]]; x = ata[x]; } return x; };
  const tv = new Int32Array(n * 3);
  for (let v = 0; v < n * 3; v++) { const k = key(v * 3); let j = id.get(k); if (j === undefined) { j = ata.length; ata.push(j); id.set(k, j); } tv[v] = j; }
  for (let i = 0; i < n; i++) { const a = bul(tv[i * 3]); for (const c of [tv[i * 3 + 1], tv[i * 3 + 2]]) { const b = bul(c); if (a !== b) ata[b] = a; } }
  const grup = new Map();
  for (let i = 0; i < n; i++) { const r = bul(tv[i * 3]); if (!grup.has(r)) grup.set(r, []); grup.get(r).push(i); }
  return [...grup.values()].map((ix) => { const o = new Float32Array(ix.length * 9); ix.forEach((i, w) => o.set(t.subarray(i * 9, i * 9 + 9), w * 9)); return o; });
}
