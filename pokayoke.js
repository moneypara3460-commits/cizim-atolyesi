// Ters takılamaz kontrolü (poka-yoke): montajda yanlış yönde takılabilen parçaları bulur. Saf hesap; DOM ve three.js
// gerektirmez (tests/pokayoke.test.mjs).
//
// Bir parça yanlış yönde takılabilir, eğer parçayı kendi merkezinden 180° (kare tabanda 90°) çevirdiğimizde
//   1) dış zarfı (sınır kutusu) aynı kalıyorsa — aynı yere sığar,
//   2) bağlantı deliklerinin deseni kendi üstüne düşüyorsa — cıvatalar yine takılır,
//   3) ama parçanın kendisi simetrik değilse — işlev bozulur (pah, cep, kulak, yuva ters yöne bakar).
// Parçanın şekli hacimsel ızgarayla (her sütunda ışın kesişimi; içerisi tek-çift kuralı) karşılaştırılır: üçgen ağındaki
// köşe dağılımından bağımsızdır. Delik deseni, parçayla kesişen delik gövdelerinin (op: 'sub') kutularından çıkar.
// Bağlantı deliği olmayan (kaynaklı, yapıştırılan) parçalar yalnız bilgi olarak listelenir: yönü başka yolla tutulur.
// Standart parçalar (cıvata, pul, rulman…) denetlenmez.

const r1 = (v) => Math.round(v * 10) / 10;
const tf = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');

// tris: tek üçgen dizisi ya da birden çok gövdenin dizileri (birleşik parça: kaynaklı / sabit bağlı alt parçalar)
const liste = (tris) => (Array.isArray(tris) ? tris : [tris]);
export function kutu(tris) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const T of liste(tris)) for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const v = T[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
  return { mn, mx, c: [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2), d: [0, 1, 2].map((k) => mx[k] - mn[k]) };
}

// Hacimsel ızgara: hücre merkezlerinden y yönünde ışın; kesişen üçgenlerin y değerleri sıralanır, çiftler arası "içeride".
// Hücre boyu her eksende aynı (küp); ızgara kutunun ortasına hizalı: 180° dönüş hücreyi hücreye götürür.
export function izgara(trisL, B, nMax = 40) {
  const h = Math.max(...B.d) / nMax || 1;
  const n = B.d.map((d) => Math.max(1, Math.round(d / h)));
  const x0 = B.c[0] - (n[0] * h) / 2, y0 = B.c[1] - (n[1] * h) / 2, z0 = B.c[2] - (n[2] * h) / 2;
  const G = new Uint8Array(n[0] * n[1] * n[2]);
  // her gövde ayrı doldurulur (iç içe gövdelerde tek-çift kuralı bozulmasın), sonuç birleşimdir
  for (const tris of liste(trisL)) dolgu(tris, G, n, h, x0, y0, z0);
  return { G, n, h, o: [x0, y0, z0] };
}
function dolgu(tris, G, n, h, x0, y0, z0) {
  // üçgenleri sütunlara dağıt (xz kutusuna göre)
  const kova = new Map(), T = tris.length / 9;
  for (let t = 0; t < T; t++) {
    const o = t * 9, xs = [tris[o], tris[o + 3], tris[o + 6]], zs = [tris[o + 2], tris[o + 5], tris[o + 8]];
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / h - 0.5)), i1 = Math.min(n[0] - 1, Math.ceil((Math.max(...xs) - x0) / h - 0.5));
    const k0 = Math.max(0, Math.floor((Math.min(...zs) - z0) / h - 0.5)), k1 = Math.min(n[2] - 1, Math.ceil((Math.max(...zs) - z0) / h - 0.5));
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const key = i * n[2] + k; let a = kova.get(key); if (!a) kova.set(key, (a = [])); a.push(t); }
  }
  const e = 1e-7 * h;
  for (const [key, list] of kova) {
    const i = Math.floor(key / n[2]), k = key % n[2];
    // ışın kenar / köşe üstünden geçmesin diye çok küçük kaydırma
    const px = x0 + (i + 0.5) * h + 1.37e-4 * h, pz = z0 + (k + 0.5) * h + 2.11e-4 * h;
    const ys = [];
    for (const t of list) {
      const o = t * 9;
      const ax = tris[o], az = tris[o + 2], bx = tris[o + 3], bz = tris[o + 5], cx = tris[o + 6], cz = tris[o + 8];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < e * e) continue;
      const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det, l3 = 1 - l1 - l2;
      if (l1 < 0 || l2 < 0 || l3 < 0) continue;
      ys.push(l1 * tris[o + 1] + l2 * tris[o + 4] + l3 * tris[o + 7]);
    }
    if (ys.length < 2) continue;
    ys.sort((a, b) => a - b);
    for (let q = 0; q + 1 < ys.length; q += 2) {
      const j0 = Math.max(0, Math.ceil((ys[q] - y0) / h - 0.5)), j1 = Math.min(n[1] - 1, Math.floor((ys[q + 1] - y0) / h - 0.5));
      for (let j = j0; j <= j1; j++) G[(i * n[1] + j) * n[2] + k] = 1;
    }
  }
}

// Dönüşler: kutu merkezinden geçen eksen etrafında. 90° yalnız o eksene dik iki boyut eşitse denenir.
const DONUSLER = [
  { id: 'y180', eksen: 1, aci: 180, ad: 'yatayda 180° döndürülmüş (önü arkaya, sağı sola)' },
  { id: 'x180', eksen: 0, aci: 180, ad: 'alt üst çevrilmiş (öne devrilmiş)' },
  { id: 'z180', eksen: 2, aci: 180, ad: 'alt üst çevrilmiş (yana devrilmiş)' },
  { id: 'y90', eksen: 1, aci: 90, ad: 'yatayda 90° döndürülmüş' },
  { id: 'x90', eksen: 0, aci: 90, ad: '90° devrilmiş (öne)' },
  { id: 'z90', eksen: 2, aci: 90, ad: '90° devrilmiş (yana)' },
];
// merkeze göre vektör döndür
function dondur(v, R) {
  const [x, y, z] = v;
  if (R.aci === 180) return R.eksen === 0 ? [x, -y, -z] : R.eksen === 1 ? [-x, y, -z] : [-x, -y, z];
  return R.eksen === 0 ? [x, -z, y] : R.eksen === 1 ? [z, y, -x] : [-y, x, z];
}
function zarfUyar(B, R, tol) {
  if (R.aci === 180) return true;
  const [a, b] = [0, 1, 2].filter((k) => k !== R.eksen);
  return Math.abs(B.d[a] - B.d[b]) <= tol;
}
// ızgarada dönüş eşleşmesi: uyuşmayan dolu hücrelerin, dolu hücrelere oranı
export function farkOrani(Z, R) {
  const { G, n } = Z;
  if (R.aci === 90) { const [a, b] = [0, 1, 2].filter((k) => k !== R.eksen); if (n[a] !== n[b]) return 1; }
  let dolu = 0, fark = 0;
  const m = n.map((v) => v - 1);
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
    const v = G[(i * n[1] + j) * n[2] + k];
    if (!v) continue;
    dolu++;
    // hücre indeksleri merkeze göre simetrik: i ↔ m−i
    const c = [i - m[0] / 2, j - m[1] / 2, k - m[2] / 2], d = dondur(c, R);
    const ii = Math.round(d[0] + m[0] / 2), jj = Math.round(d[1] + m[1] / 2), kk = Math.round(d[2] + m[2] / 2);
    if (ii < 0 || jj < 0 || kk < 0 || ii > m[0] || jj > m[1] || kk > m[2] || !G[(ii * n[1] + jj) * n[2] + kk]) fark++;
  }
  return dolu ? fark / dolu : 0;
}

// parçayla kesişen delikler: delik kutusu ∩ parça kutusu (delik gövdesi parçadan uzun çizilir). Deliğin ekseni kendi
// (kırpılmamış) kutusundan bulunur: iki eşit boyut çaptır, öbürü eksen. Desen karşılaştırmasında eksen boyunca konum
// önemsenmez (parça ters çevrilince boydan boya delik yine aynı eksende kalır).
export function delikler(B, holes, tol) {
  const out = [];
  for (const H of holes) {
    const K = H.kutu || kutu(H.tris);
    const mn = [0, 1, 2].map((k) => Math.max(K.mn[k], B.mn[k])), mx = [0, 1, 2].map((k) => Math.min(K.mx[k], B.mx[k]));
    if (mx.some((v, k) => v - mn[k] <= tol)) continue;
    const d = K.d;
    let eksen = 1;
    if (Math.abs(d[0] - d[2]) <= tol) eksen = 1; else if (Math.abs(d[1] - d[2]) <= tol) eksen = 0; else if (Math.abs(d[0] - d[1]) <= tol) eksen = 2;
    else eksen = d.indexOf(Math.max(...d));
    out.push({ id: H.id, ad: H.ad, eksen, c: [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2), d: [0, 1, 2].map((k) => (k === eksen ? 0 : d[k])) });
  }
  return out;
}
// Deliğin geçtiği malzemenin eksen boyunca aralıkları (flanş): delik çevresinin hemen dışından ızgarada eksen boyunca okunur
export function flans(Z, h) {
  const { G, n, h: c, o } = Z, ax = h.eksen, dik = [0, 1, 2].filter((k) => k !== ax);
  const p = h.c.slice(); p[dik[0]] += Math.max(...h.d) / 2 + 1.5 * c;
  const idx = [0, 1, 2].map((k) => Math.min(n[k] - 1, Math.max(0, Math.floor((p[k] - o[k]) / c))));
  const L = [];
  let bas = null;
  for (let t = 0; t <= n[ax]; t++) {
    let dolu = 0;
    if (t < n[ax]) { const q = idx.slice(); q[ax] = t; dolu = G[(q[0] * n[1] + q[1]) * n[2] + q[2]]; }
    if (dolu && bas == null) bas = t;
    if (!dolu && bas != null) { L.push([o[ax] + bas * c, o[ax] + t * c]); bas = null; }
  }
  return L;
}
const EKSEN_DON = (k, R) => (R.aci === 180 || k === R.eksen ? k : [0, 1, 2].find((q) => q !== k && q !== R.eksen));
function desenUyar(D, B, R, tol, Z) {
  // devirmede (dönüş ekseni delik eksenine dik) delikli flanş eksen boyunca yer değiştirir: kendi üstüne düşmüyorsa
  // parça ters çevrilince bağlantı yüzeyi aynı yere gelmez (çıkıntı tabana çarpar) — takılamaz, risk değildir
  if (Z) for (const h of D) {
    if (R.eksen === h.eksen) continue;
    const F = flans(Z, h), c = B.c[h.eksen], ay = F.map(([a, b]) => [2 * c - b, 2 * c - a]).sort((x, y) => x[0] - y[0]);
    const t2 = tol + Z.h * 1.5;
    if (F.length !== ay.length || F.some(([a, b], i) => Math.abs(a - ay[i][0]) > t2 || Math.abs(b - ay[i][1]) > t2)) return false;
  }
  return D.every((h) => {
    const v = dondur([0, 1, 2].map((k) => h.c[k] - B.c[k]), R).map((x, k) => x + B.c[k]);
    const e2 = EKSEN_DON(h.eksen, R);
    const dd = R.aci === 180 ? h.d : dondur(h.d, R).map(Math.abs);
    return D.some((g) => g.eksen === e2 && g.c.every((x, k) => k === e2 || Math.abs(x - v[k]) <= tol) && g.d.every((x, k) => Math.abs(x - dd[k]) <= tol * 2));
  });
}

// Farklı kalan bölgenin yeri (kullanıcıya "nerede" demek için): uyuşmayan hücrelerin ortalaması → kutu yönü
function farkYeri(Z, R) {
  const { G, n } = Z, m = n.map((v) => v - 1);
  let s = [0, 0, 0], c0 = 0;
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
    if (!G[(i * n[1] + j) * n[2] + k]) continue;
    const c = [i - m[0] / 2, j - m[1] / 2, k - m[2] / 2], d = dondur(c, R);
    const ii = Math.round(d[0] + m[0] / 2), jj = Math.round(d[1] + m[1] / 2), kk = Math.round(d[2] + m[2] / 2);
    if (ii < 0 || jj < 0 || kk < 0 || ii > m[0] || jj > m[1] || kk > m[2] || !G[(ii * n[1] + jj) * n[2] + kk]) { s = [s[0] + c[0] / (m[0] || 1), s[1] + c[1] / (m[1] || 1), s[2] + c[2] / (m[2] || 1)]; c0++; }
  }
  if (!c0) return '';
  const o = s.map((v) => v / c0), parca = [];
  if (Math.abs(o[1]) > 0.12) parca.push(o[1] > 0 ? 'üst' : 'alt');
  if (Math.abs(o[0]) > 0.12) parca.push(o[0] > 0 ? 'sağ' : 'sol');
  if (Math.abs(o[2]) > 0.12) parca.push(o[2] > 0 ? 'ön' : 'arka');
  return parca.length ? parca.join(' ') + ' tarafta' : 'ortada';
}

// Çözüm önerisi: bir deliği kaydırınca desen artık dönüşle kendi üstüne düşmüyor mu? (en küçük kayma)
function delikKaydir(D, B, riskler, tol, Z) {
  if (D.length < 2) return null;
  // kutunun köşesine en yakın delik
  const sirali = D.slice().sort((a, b) => Math.hypot(...[0, 2].map((k) => Math.abs(a.c[k] - B.c[k]))) - Math.hypot(...[0, 2].map((k) => Math.abs(b.c[k] - B.c[k])))).reverse();
  for (const h of sirali) for (const k of [0, 2, 1].filter((q) => q !== h.eksen)) for (const s of [3, 5, 8]) for (const yon of [1, -1]) {
    const c = h.c.slice(); c[k] += yon * s;
    if (c[k] - h.d[k] / 2 < B.mn[k] + 2 || c[k] + h.d[k] / 2 > B.mx[k] - 2) continue;
    const D2 = D.map((g) => (g === h ? { ...g, c } : g));
    if (riskler.every((R) => !desenUyar(D2, B, R, tol, Z))) return { delik: h.ad, eksen: 'XYZ'[k], mm: yon * s };
  }
  return null;
}

/**
 * items: [{ id, ad, tris (Float32Array), std?: bool }], holes: [{ id, ad, tris }]
 * Dönen: { parcalar: [{ id, ad, durum: 'risk'|'simetrik'|'tekyon'|'deliksiz'|'std', riskler: [{ id, ad, fark }], delikSay, yer, oneriler: [] }], risk: n }
 */
export function pokaYoke(items, holes = [], opt = {}) {
  const holesK = holes.map((H) => ({ ...H, kutu: kutu(H.tris) }));
  const out = [];
  for (const it of items) {
    if (!it.tris || !liste(it.tris).some((T) => T.length >= 36)) continue;
    if (it.std) { out.push({ id: it.id, ad: it.ad, durum: 'std', riskler: [], delikSay: 0, oneriler: [] }); continue; }
    const B = kutu(it.tris), diag = Math.hypot(...B.d), tol = Math.max(0.3, diag * 0.004);
    const D = delikler(B, holesK, tol);
    const Z = izgara(it.tris, B, opt.n || 40);
    const sim = [], risk = [];
    for (const R of DONUSLER) {
      if (!zarfUyar(B, R, tol)) continue;
      const fark = farkOrani(Z, R);
      if (fark <= 0.02) { sim.push(R); continue; }
      if (D.length && desenUyar(D, B, R, tol, Z)) risk.push({ ...R, fark });
    }
    // 90°'lik risk 180°'lik riskin "yarısı"dır; ikisi birden varsa ikisi de yazılır. Simetrik olduğu dönüşler sorun değildir.
    const sonuc = { id: it.id, ad: it.ad, riskler: risk.map((R) => ({ id: R.id, ad: R.ad, fark: R.fark })), delikSay: D.length, oneriler: [] };
    const uyan = DONUSLER.filter((R) => zarfUyar(B, R, tol) && R.aci === 180);
    const tamSimetrik = uyan.every((R) => sim.includes(R));
    sonuc.durum = risk.length ? 'risk' : tamSimetrik ? 'simetrik' : D.length ? 'tekyon' : 'deliksiz';
    if (risk.length) {
      sonuc.yer = farkYeri(Z, risk[0]);
      const k = delikKaydir(D, B, risk, tol, Z);
      if (k) sonuc.oneriler.push(`"${k.delik}" deliğini ${k.eksen} yönünde ${k.mm > 0 ? '+' : ''}${k.mm} mm kaydır: delik deseni artık yalnız doğru yönde denk gelir (karşı parçadaki deliği de aynı kaydır).`);
      const w = [0, 2].map((q) => B.d[q]);
      const px = r1(B.c[0] + w[0] * 0.3), pz = r1(B.c[2] - w[1] * 0.2);
      sonuc.oneriler.push(`Konum pimi ekle: merkezden kaçık bir yere (ör. X ${tf(px)} / Z ${tf(pz)} mm) tek bir Ø6 silindirik pim (ISO 8734 / DIN 6325), karşı parçada aynı yerde pim deliği. Pim tek ve merkez dışında olunca parça ters takılamaz.`);
      sonuc.oneriler.push('Ya da parçayı simetrik yap: ' + (sonuc.yer ? sonuc.yer + ' ' : '') + 'farklı olan biçimi (pah, cep, kulak) öbür tarafa da koy; o zaman yönün önemi kalmaz.');
    }
    out.push(sonuc);
  }
  const sira = { risk: 0, deliksiz: 1, tekyon: 2, simetrik: 3, std: 4 };
  out.sort((a, b) => sira[a.durum] - sira[b.durum]);
  return { parcalar: out, risk: out.filter((p) => p.durum === 'risk').length };
}

export function pokaYokeRapor(r, ad = '') {
  const L = ['TERS TAKILAMAZ KONTROLÜ (POKA-YOKE)' + (ad ? ' — ' + ad : ''), ''];
  L.push(r.risk ? `${r.risk} parça yanlış yönde takılabilir.` : 'Yanlış yönde takılabilen parça bulunmadı.', '');
  const AD = { risk: '⚠ TERS TAKILABİLİR', deliksiz: 'ℹ Bağlantı deliği yok (kaynak / yapıştırma ya da başka yolla konumlanıyor)', tekyon: '✓ Delik deseni yalnız doğru yönde denk geliyor', simetrik: '✓ Simetrik: yönü fark etmez', std: '— Standart parça (denetlenmedi)' };
  for (const p of r.parcalar) {
    L.push(`${p.ad}: ${AD[p.durum]}`);
    for (const R of p.riskler) L.push(`   ${R.ad} hâlde de delikler denk geliyor (şeklin %${Math.round(R.fark * 100)}'i farklı${p.yer ? ', fark ' + p.yer : ''}).`);
    for (const o of p.oneriler) L.push('   Öneri: ' + o);
  }
  L.push('', 'Kontrol: parça kendi merkezinden 180° (kare tabanda 90°) çevrildiğinde dış ölçüsü ve delik deseni aynı kalıyor ama şekli değişiyorsa "ters takılabilir" denir. Delik dışındaki konumlama (dayama yüzeyi, kaynak) dikkate alınmaz.');
  return L;
}
