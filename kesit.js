// Açık profil kesitleri (köşebent L, U / UPN, I / IPE, lama) ve uçları kesilmiş çubuk ağı. Saf hesap modülü; ölçüler mm.
// Kesit, eksene göre ortalanmış dış kontur (saat yönü tersi) olarak verilir; kök yarıçapları çizilmez (ağırlık için
// standart tablodaki kesit alanı kullanılır: logic.js PROFILES içinde A).

export const ACIK = new Set(['L', 'U', 'I', 'flat']);

const alan2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

// pr: { kind, w (kanat / genişlik), h (yükseklik), t (L, lama), tw, tf (U, I) }; u ekseni w, v ekseni h boyunca
export function kesitKontur(pr) {
  const a = pr.w / 2, b = pr.h / 2;
  let P;
  if (pr.kind === 'L') {   // köşe (−a, −b); kanatlar +u ve +v yönünde
    const t = pr.t;
    P = [[-a, -b], [a, -b], [a, -b + t], [-a + t, -b + t], [-a + t, b], [-a, b]];
  } else if (pr.kind === 'U') {   // gövde −u tarafında (dikey), kanatlar +u yönüne açık
    const tw = pr.tw, tf = pr.tf;
    P = [[-a, -b], [a, -b], [a, -b + tf], [-a + tw, -b + tf], [-a + tw, b - tf], [a, b - tf], [a, b], [-a, b]];
  } else if (pr.kind === 'I') {
    const w = pr.tw / 2, tf = pr.tf;
    P = [[-a, -b], [a, -b], [a, -b + tf], [w, -b + tf], [w, b - tf], [a, b - tf], [a, b], [-a, b], [-a, b - tf], [-w, b - tf], [-w, -b + tf], [-a, -b + tf]];
  } else {   // lama: dolu dikdörtgen
    P = [[-a, -b], [a, -b], [a, b], [-a, b]];
  }
  return alan2(P) < 0 ? P.reverse() : P;
}
export const konturAlani = (P) => Math.abs(alan2(P));

// kulak kesme: basit (kendini kesmeyen) saat yönü tersi çokgen → üçgen indeksleri
export function kulakKes(P) {
  const n = P.length, idx = Array.from({ length: n }, (_, i) => i), out = [];
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const icinde = (p, a, b, c) => cr(a, b, p) >= -1e-12 && cr(b, c, p) >= -1e-12 && cr(c, a, p) >= -1e-12;
  let g = 0;
  while (idx.length > 3 && g++ < 10 * n) {
    let kesildi = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = P[i0], b = P[i1], c = P[i2];
      if (cr(a, b, c) <= 1e-12) continue;   // içbükey köşe
      if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && icinde(P[j], a, b, c))) continue;
      out.push([i0, i1, i2]); idx.splice(k, 1); kesildi = true; break;
    }
    if (!kesildi) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// uçları ayrı konumlanmış açık kesitli çubuk: atA(q) / atB(q) → kesit noktası q'nun A / B ucundaki 3B konumu.
// Yan yüzler + iki uç kapağı (kapalı katı). Dönüş: düz üçgen dizisi [x,y,z × 3 × n]
export function acikCubukTris(pr, atA, atB) {
  const P = kesitKontur(pr), T = kulakKes(P), n = P.length, out = [];
  const A = P.map(atA), B = P.map(atB);
  const tri = (a, b, c) => out.push(...a, ...b, ...c);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); }
  for (const [i, j, k] of T) { tri(B[i], B[j], B[k]); tri(A[i], A[k], A[j]); }
  return out;
}
